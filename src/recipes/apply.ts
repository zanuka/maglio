import { createStarterBlueprint } from "../blueprint/starter.js";
import type { DetectedProject } from "../core/project.js";
import { MaglioError } from "../core/errors.js";
import type { FactoryBlueprint, StageConfig } from "../schema/factory-schema.js";
import { parseFactoryBlueprint } from "../schema/parse.js";
import { insertProofStage } from "../stages/proof.js";
import type { RecipeManifest } from "./schema.js";

export interface AppliedRecipe {
  blueprint: FactoryBlueprint;
  verificationSkillTemplate: string | undefined;
  evals: ReadonlyArray<{ filename: string; content: string }>;
}

function applyOptInStages(
  stages: readonly StageConfig[],
  optInStages: readonly string[]
): StageConfig[] {
  let next = stages.map((stage) => ({ ...stage }));
  if (optInStages.includes("proof")) {
    next = insertProofStage(next);
  }
  return next;
}

export function applyRecipe(project: DetectedProject, recipe: RecipeManifest): AppliedRecipe {
  const base = createStarterBlueprint(project);

  const workers = recipe.defaults.workers !== undefined
    ? { ...base.workers, ...recipe.defaults.workers }
    : base.workers;

  const profiles = recipe.defaults.profiles !== undefined
    ? { ...base.profiles, ...recipe.defaults.profiles }
    : base.profiles;

  const candidate = {
    ...base,
    name: `${project.name}-${recipe.id}`,
    description:
      recipe.defaults.description ??
      `${recipe.name} factory for ${project.name} (${recipe.assumptions.stack}; ${recipe.assumptions.teamSize})`,
    defaultProfile: recipe.defaults.defaultProfile ?? base.defaultProfile,
    entryStage: recipe.defaults.entryStage ?? base.entryStage,
    workers,
    profiles,
    stopConditions: recipe.defaults.stopConditions ?? base.stopConditions,
    stages: applyOptInStages(recipe.stages ?? base.stages, recipe.optInStages)
  };

  const blueprint = parseFactoryBlueprint(candidate);

  return {
    blueprint,
    verificationSkillTemplate: recipe.verificationSkillTemplate,
    evals: recipe.evals
  };
}

export function listRecipeIds(recipes: readonly RecipeManifest[]): string[] {
  return recipes.map((recipe) => recipe.id).sort();
}

export function findRecipe(
  recipes: readonly RecipeManifest[],
  recipeId: string
): RecipeManifest {
  const match = recipes.find((recipe) => recipe.id === recipeId);
  if (match === undefined) {
    const available = listRecipeIds(recipes).join(", ");
    throw new MaglioError({
      code: "UNKNOWN_RECIPE",
      kind: "user",
      message: `Recipe '${recipeId}' was not found.`,
      details: available.length > 0 ? [`Available recipes: ${available}`] : ["No recipes are currently registered."],
      nextAction:
        available.length > 0
          ? `Pass one of: ${available}`
          : "Add a recipe under recipes/ or .maglio/recipes/ and retry."
    });
  }
  return match;
}
