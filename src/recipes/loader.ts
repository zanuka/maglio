import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { MaglioError } from "../core/errors.js";
import { RecipeManifestSchema, type RecipeManifest } from "./schema.js";

function getPackageRoot(): string {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
}

function formatIssues(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>): string[] {
  return issues.map((issue) => {
    const loc = issue.path.length > 0 ? issue.path.map(String).join(".") : "(root)";
    return `${loc}: ${issue.message}`;
  });
}

export function parseRecipeManifest(input: unknown, source: string): RecipeManifest {
  const parsed = RecipeManifestSchema.safeParse(input);
  if (!parsed.success) {
    throw new MaglioError({
      code: "INVALID_RECIPE",
      kind: "user",
      message: `Recipe manifest validation failed for ${source}.`,
      details: formatIssues(parsed.error.issues),
      nextAction: `Fix the reported fields in ${source} and retry.`
    });
  }
  return parsed.data;
}

export function parseRecipeYaml(yamlContent: string, source: string): RecipeManifest {
  let raw: unknown;
  try {
    raw = parseYaml(yamlContent);
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new MaglioError({
      code: "INVALID_RECIPE_YAML",
      kind: "user",
      message: `Could not parse recipe YAML at ${source}.`,
      details: [reason],
      nextAction: `Fix the YAML syntax in ${source} and retry.`,
      cause: error
    });
  }
  return parseRecipeManifest(raw, source);
}

function loadRecipesFromDirectory(dir: string): RecipeManifest[] {
  if (!existsSync(dir)) {
    return [];
  }

  const recipes: RecipeManifest[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }
    const recipePath = path.join(dir, entry.name, "recipe.yaml");
    if (!existsSync(recipePath)) {
      continue;
    }
    const recipe = parseRecipeYaml(readFileSync(recipePath, "utf8"), recipePath);
    if (recipe.id !== entry.name) {
      throw new MaglioError({
        code: "RECIPE_ID_MISMATCH",
        kind: "user",
        message: `Recipe directory '${entry.name}' does not match manifest id '${recipe.id}'.`,
        nextAction: `Rename the directory to '${recipe.id}' or update the id in ${recipePath}.`
      });
    }
    recipes.push(recipe);
  }
  return recipes;
}

export function loadBuiltInRecipes(): RecipeManifest[] {
  return loadRecipesFromDirectory(path.join(getPackageRoot(), "recipes"));
}

export function loadProjectRecipes(projectRoot: string): RecipeManifest[] {
  return loadRecipesFromDirectory(path.join(projectRoot, ".maglio", "recipes"));
}

export function loadAllRecipes(projectRoot?: string): RecipeManifest[] {
  const byId = new Map<string, RecipeManifest>();
  for (const recipe of loadBuiltInRecipes()) {
    byId.set(recipe.id, recipe);
  }
  if (projectRoot !== undefined) {
    for (const recipe of loadProjectRecipes(projectRoot)) {
      byId.set(recipe.id, recipe);
    }
  }
  return [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
}
