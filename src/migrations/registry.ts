import type { Document } from "yaml";
import { CURRENT_SCHEMA_VERSION } from "../schema/version.js";

/**
 * One explicit, local upgrade step between adjacent schema versions.
 * `apply` mutates the YAML document in place (preserving comments) and returns
 * one human-readable line per change so `--dry-run` can preview it.
 * The runner sets `version` itself; steps must not.
 */
export interface Migration {
  from: number;
  to: number;
  description: string;
  apply(doc: Document): readonly string[];
}

/**
 * Ordered list of concrete migrations. Schema v1 is the first and current
 * version, so there are no concrete migrations yet; see
 * docs/schema-migrations.md ("Adding a migration") to add one.
 */
export const MIGRATIONS: readonly Migration[] = [];

export { CURRENT_SCHEMA_VERSION };
