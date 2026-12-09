import { parse as parseYaml } from "yaml";
import type { z } from "zod";
import { MaglioError } from "../core/errors.js";
import { FactoryBlueprintSchema, type FactoryBlueprint } from "./factory-schema.js";
import { CURRENT_SCHEMA_VERSION, detectSchemaVersion } from "./version.js";

function formatZodIssues(issues: readonly z.core.$ZodIssue[]): string[] {
  return issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join(".") : "(root)";
    return `${path}: ${issue.message}`;
  });
}

function assertSupportedVersion(input: unknown): void {
  const detected = detectSchemaVersion(input);
  if (detected.kind === "version" && detected.version < CURRENT_SCHEMA_VERSION) {
    throw new MaglioError({
      code: "BLUEPRINT_OUTDATED",
      kind: "user",
      message: `.maglio/factory.yaml uses schema v${detected.version}; this Maglio expects v${CURRENT_SCHEMA_VERSION}.`,
      nextAction: "Run `maglio migrate --dry-run` to preview the upgrade, then `maglio migrate` to apply it."
    });
  }
  if (detected.kind === "version" && detected.version > CURRENT_SCHEMA_VERSION) {
    throw new MaglioError({
      code: "BLUEPRINT_TOO_NEW",
      kind: "user",
      message: `.maglio/factory.yaml uses schema v${detected.version}, newer than the v${CURRENT_SCHEMA_VERSION} this Maglio supports.`,
      nextAction: "Upgrade Maglio, or set `version` back to a supported value only if the file really is that schema."
    });
  }
}

export function parseFactoryBlueprint(input: unknown): FactoryBlueprint {
  assertSupportedVersion(input);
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
