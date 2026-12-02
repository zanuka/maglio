import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCli } from "../src/cli/program.js";
import { runDoctor } from "../src/commands/doctor.js";
import { runInit } from "../src/commands/init.js";
import { applyRecipe, findRecipe } from "../src/recipes/apply.js";
import { loadBuiltInRecipes, parseRecipeYaml } from "../src/recipes/loader.js";

const tempDirs: string[] = [];

function createTempProject(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "maglio-recipe-test-"));
  tempDirs.push(dir);
  for (const [relPath, content] of Object.entries(files)) {
    const abs = path.join(dir, relPath);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, content, "utf8");
  }
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("recipes", () => {
  it("loads built-in fullstack-web and ts-cli-library recipes", () => {
    const recipes = loadBuiltInRecipes();
    const ids = recipes.map((recipe) => recipe.id).sort();
    expect(ids).toEqual(["fullstack-web", "ts-cli-library"]);
  });

  it("scaffolds fullstack-web with verification skill and evals that pass doctor", async () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "web-demo" }),
      "tsconfig.json": "{}"
    });

    let stdout = "";
    const initCode = await runCli({
      argv: ["init", "--recipe", "fullstack-web"],
      cwd: dir,
      stdout: (chunk) => {
        stdout += chunk;
      },
      stderr: () => {}
    });

    expect(initCode).toBe(0);
    expect(stdout).toContain("Recipe: fullstack-web");
    expect(existsSync(path.join(dir, ".maglio", "factory.yaml"))).toBe(true);
    expect(existsSync(path.join(dir, ".maglio", "skills", "verify.md"))).toBe(true);
    expect(existsSync(path.join(dir, ".maglio", "evals", "fullstack-web.yaml"))).toBe(true);
    expect(readFileSync(path.join(dir, ".maglio", "factory.yaml"), "utf8")).toContain("id: proof");
    expect(existsSync(path.join(dir, ".maglio", "stages", "proof.md"))).toBe(true);
    expect(readFileSync(path.join(dir, ".maglio", "skills", "verify.md"), "utf8")).toContain(
      "UI/browser proof"
    );

    const doctor = runDoctor({ cwd: dir });
    expect(doctor.ok).toBe(true);
    expect(doctor.checks.find((check) => check.id === "proof-contract")?.status).toBe("pass");
  });

  it("scaffolds ts-cli-library with CLI-focused verification that passes doctor", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "cli-demo" }),
      "tsconfig.json": "{}"
    });

    const result = runInit({ cwd: dir, recipe: "ts-cli-library" });
    expect(result.recipeId).toBe("ts-cli-library");
    expect(existsSync(path.join(dir, ".maglio", "skills", "verify.md"))).toBe(true);
    expect(existsSync(path.join(dir, ".maglio", "evals", "ts-cli-library.yaml"))).toBe(true);
    expect(readFileSync(path.join(dir, ".maglio", "skills", "verify.md"), "utf8")).toContain(
      "CLI smoke checks"
    );
    expect(readFileSync(path.join(dir, ".maglio", "factory.yaml"), "utf8")).toContain(
      "typecheck-failure"
    );
    expect(readFileSync(path.join(dir, ".maglio", "factory.yaml"), "utf8")).not.toContain(
      "id: proof"
    );

    expect(runDoctor({ cwd: dir }).ok).toBe(true);
  });

  it("returns an actionable error for unknown recipes", async () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "demo" })
    });

    let stderr = "";
    const code = await runCli({
      argv: ["init", "--recipe", "not-a-recipe"],
      cwd: dir,
      stdout: () => {},
      stderr: (chunk) => {
        stderr += chunk;
      }
    });

    expect(code).toBe(1);
    expect(stderr).toContain("UNKNOWN_RECIPE");
    expect(stderr).toContain("fullstack-web");
    expect(stderr).toContain("ts-cli-library");
  });

  it("lets project-local recipes override built-ins with the same id", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "override-demo" })
    });

    const customRecipe = [
      "version: 1",
      "id: fullstack-web",
      "name: Custom Full-stack",
      "description: Project-local override",
      "assumptions:",
      "  stack: custom-stack",
      "  teamSize: solo",
      "  autonomy: light",
      "defaults:",
      "  description: Overridden full-stack factory",
      "verificationSkillTemplate: |",
      "  # Custom Verify",
      "evals: []",
      ""
    ].join("\n");

    mkdirSync(path.join(dir, ".maglio", "recipes", "fullstack-web"), { recursive: true });
    writeFileSync(
      path.join(dir, ".maglio", "recipes", "fullstack-web", "recipe.yaml"),
      customRecipe,
      "utf8"
    );

    const result = runInit({ cwd: dir, recipe: "fullstack-web" });
    expect(readFileSync(result.blueprintPath, "utf8")).toContain("Overridden full-stack factory");
    expect(readFileSync(path.join(dir, ".maglio", "skills", "verify.md"), "utf8")).toContain(
      "# Custom Verify"
    );
  });

  it("validates recipe manifests and applies them onto the starter blueprint", () => {
    const recipes = loadBuiltInRecipes();
    const recipe = findRecipe(recipes, "ts-cli-library");
    const applied = applyRecipe(
      {
        name: "pkg",
        rootDir: "/tmp/pkg",
        stack: "typescript",
        packageManager: "npm"
      },
      recipe
    );

    expect(applied.blueprint.name).toBe("pkg-ts-cli-library");
    expect(applied.blueprint.stopConditions.stopOn).toContain("typecheck-failure");
    expect(applied.verificationSkillTemplate).toContain("TypeScript CLI / Library Verification Skill");
    expect(applied.evals[0]?.filename).toBe("ts-cli-library.yaml");

    expect(() => parseRecipeYaml("version: 1\nid: bad", "inline")).toThrowError(
      /Recipe manifest validation failed/
    );
  });
});
