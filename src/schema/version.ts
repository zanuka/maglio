import { parse as parseYaml } from "yaml";

/** Current `.maglio/factory.yaml` schema version. Bump together with a new entry in `src/migrations/registry.ts`. */
export const CURRENT_SCHEMA_VERSION = 1 as const;

export type SchemaVersionDetection =
  | { kind: "version"; version: number }
  | { kind: "missing" }
  | { kind: "invalid"; found: string };

/** Detect the declared schema version of a parsed blueprint document without validating the rest of it. */
export function detectSchemaVersion(input: unknown): SchemaVersionDetection {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { kind: "invalid", found: "a document that is not a YAML mapping" };
  }
  const version = (input as Record<string, unknown>)["version"];
  if (version === undefined) {
    return { kind: "missing" };
  }
  if (typeof version === "number" && Number.isInteger(version) && version >= 0) {
    return { kind: "version", version };
  }
  return { kind: "invalid", found: JSON.stringify(version) };
}

/** Like {@link detectSchemaVersion} for raw YAML text; throws the underlying YAML error if it cannot be parsed. */
export function detectSchemaVersionFromYaml(yamlContent: string): SchemaVersionDetection {
  return detectSchemaVersion(parseYaml(yamlContent));
}
