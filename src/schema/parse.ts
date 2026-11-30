import { parse as parseYaml } from "yaml";
import type { z } from "zod";
import { MaglioError } from "../core/errors.js";
import { FactoryBlueprintSchema, type FactoryBlueprint } from "./factory-schema.js";

function formatZodIssues(issues: readonly z.core.$ZodIssue[]): string[] {
  return issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join(".") : "(root)";
    return `${path}: ${issue.message}`;
  });
}

export function parseFactoryBlueprint(input: unknown): FactoryBlueprint {
  const result = FactoryBlueprintSchema.safeParse(input);
  if (!result.success) {
    throw new MaglioError({
      code: "INVALID_BLUEPRINT",
      kind: "user",
      message: "Factory blueprint validation failed.",
      details: formatZodIssues(result.error.issues),
      nextAction: "Fix the reported fields in .maglio/factory.yaml and re-run `maglio doctor`."
    });
  }
  return result.data;
}

export function parseFactoryYaml(yamlContent: string): FactoryBlueprint {
  let parsed: unknown;
  try {
    parsed = parseYaml(yamlContent);
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new MaglioError({
      code: "INVALID_YAML",
      kind: "user",
      message: "Could not parse .maglio/factory.yaml as valid YAML.",
      details: [reason],
      nextAction: "Fix the YAML syntax error in .maglio/factory.yaml and retry.",
      cause: error
    });
  }

  return parseFactoryBlueprint(parsed);
}
