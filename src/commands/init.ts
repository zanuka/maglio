import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { stringify as stringifyYaml } from "yaml";
import { createStarterBlueprint } from "../blueprint/starter.js";
import { createDryRunRecorder, type DryRunPlan } from "../core/dry-run.js";
import { MaglioError } from "../core/errors.js";
import { detectProject, type DetectedProject } from "../core/project.js";
import { applyRecipe, findRecipe } from "../recipes/apply.js";
import { loadAllRecipes } from "../recipes/loader.js";
import { emitStagePrompt } from "../stages/registry.js";

export interface InitOptions {
  cwd: string;
  dryRun?: boolean;
  force?: boolean;
  recipe?: string;
}

export interface InitResult {
  project: DetectedProject;
  blueprintPath: string;
  recipeId: string | undefined;
  dryRun: boolean;
  plan: DryRunPlan;
  formattedPlan: string;
}

export { createStarterBlueprint };

export function runInit(options: InitOptions): InitResult {
  const dryRun = options.dryRun ?? false;
  const force = options.force ?? false;
  const project = detectProject(options.cwd);
  const blueprintRelPath = ".maglio/factory.yaml";
  const blueprintPath = path.join(project.rootDir, blueprintRelPath);
  const blueprintExists = existsSync(blueprintPath);

  if (blueprintExists && !force) {
    throw new MaglioError({
      code: "BLUEPRINT_EXISTS",
      kind: "user",
      message: `${blueprintRelPath} already exists in ${project.rootDir}.`,
      nextAction: "Re-run `maglio init --force` to overwrite it, or edit .maglio/factory.yaml directly."
    });
  }

  const recipes = loadAllRecipes(project.rootDir);
  const recipe =
    options.recipe !== undefined ? findRecipe(recipes, options.recipe) : undefined;
  const applied =
    recipe !== undefined
      ? applyRecipe(project, recipe)
      : {
          blueprint: createStarterBlueprint(project),
          verificationSkillTemplate: undefined,
          evals: []
        };
  const blueprint = applied.blueprint;

  const commandLabel =
    recipe !== undefined ? `maglio init --recipe ${recipe.id}` : "maglio init";
  const recorder = createDryRunRecorder(commandLabel);

  recorder.record({
    operation: blueprintExists ? "update" : "create",
    target: blueprintRelPath,
    reason:
      recipe !== undefined
        ? `recipe '${recipe.id}' (${recipe.assumptions.stack})`
        : `starter blueprint (${project.stack})`
  });

  const stageFiles: Array<{ relPath: string; absPath: string; content: string; write: boolean }> = [];

  for (const stage of blueprint.stages) {
    const absPath = path.join(project.rootDir, stage.prompt);
    const exists = existsSync(absPath);

    if (exists && !force) {
      recorder.record({
        operation: "skip",
        target: stage.prompt,
        reason: "already exists"
      });
      stageFiles.push({
        relPath: stage.prompt,
        absPath,
        content: "",
        write: false
      });
    } else {
      recorder.record({
        operation: exists ? "update" : "create",
        target: stage.prompt,
        reason: `starter prompt for stage '${stage.id}'`
      });
      stageFiles.push({
        relPath: stage.prompt,
        absPath,
        content: emitStagePrompt(blueprint, stage).content,
        write: true
      });
    }
  }

  const extraFiles: Array<{ relPath: string; absPath: string; content: string; write: boolean }> = [];

  if (applied.verificationSkillTemplate !== undefined) {
    const relPath = ".maglio/skills/verify.md";
    const absPath = path.join(project.rootDir, relPath);
    const exists = existsSync(absPath);
    if (exists && !force) {
      recorder.record({
        operation: "skip",
        target: relPath,
        reason: "already exists"
      });
      extraFiles.push({ relPath, absPath, content: "", write: false });
    } else {
      recorder.record({
        operation: exists ? "update" : "create",
        target: relPath,
        reason: "recipe verification skill template"
      });
      extraFiles.push({
        relPath,
        absPath,
        content: applied.verificationSkillTemplate,
        write: true
      });
    }
  }

  for (const evalFile of applied.evals) {
    const relPath = path.posix.join(".maglio/evals", evalFile.filename);
    const absPath = path.join(project.rootDir, ".maglio", "evals", evalFile.filename);
    const exists = existsSync(absPath);
    if (exists && !force) {
      recorder.record({
        operation: "skip",
        target: relPath,
        reason: "already exists"
      });
      extraFiles.push({ relPath, absPath, content: "", write: false });
    } else {
      recorder.record({
        operation: exists ? "update" : "create",
        target: relPath,
        reason: "recipe starter eval suite"
      });
      extraFiles.push({
        relPath,
        absPath,
        content: evalFile.content.endsWith("\n") ? evalFile.content : `${evalFile.content}\n`,
        write: true
      });
    }
  }

  const plan = recorder.plan();
  const formattedPlan = recorder.format();

  if (!dryRun) {
    mkdirSync(path.dirname(blueprintPath), { recursive: true });
    writeFileSync(blueprintPath, stringifyYaml(blueprint), "utf8");

    for (const file of [...stageFiles, ...extraFiles]) {
      if (file.write) {
        mkdirSync(path.dirname(file.absPath), { recursive: true });
        writeFileSync(file.absPath, file.content, "utf8");
      }
    }
  }

  return {
    project,
    blueprintPath,
    recipeId: recipe?.id,
    dryRun,
    plan,
    formattedPlan
  };
}
