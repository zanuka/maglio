import { Document, parseDocument } from "yaml";
import { MaglioError } from "../core/errors.js";
import { CURRENT_SCHEMA_VERSION, detectSchemaVersion } from "../schema/version.js";
import { MIGRATIONS, type Migration } from "./registry.js";

export interface MigrationStepResult {
  from: number;
  to: number;
  description: string;
  changes: readonly string[];
}

export interface MigrationPlan {
  fromVersion: number;
  toVersion: number;
  /** True when the blueprint is already at the target version (clean no-op). */
  upToDate: boolean;
  steps: readonly MigrationStepResult[];
  /** Migrated YAML text; equals the input when `upToDate`. */
  output: string;
}

export interface PlanMigrationOptions {
  migrations?: readonly Migration[];
  targetVersion?: number;
}

/** Resolve the ordered chain of migrations from `from` to `target`, or throw an actionable error. */
export function resolveMigrationChain(
  from: number,
  target: number,
  migrations: readonly Migration[]
): readonly Migration[] {
  const chain: Migration[] = [];
  let version = from;
  while (version < target) {
    const step = migrations.find((m) => m.from === version);
    if (step === undefined) {
      throw new MaglioError({
        code: "MIGRATION_PATH_MISSING",
        kind: "user",
        message: `No migration is registered from schema v${version} toward v${target}.`,
        nextAction:
          "Upgrade the blueprint by hand to the documented schema (see docs/schema-migrations.md), or open an issue with your factory.yaml version."
      });
    }
    chain.push(step);
    version = step.to;
  }
  return chain;
}

/** Pure planner: parses `yamlContent`, applies the chain in memory, and reports what would change. */
export function planMigration(yamlContent: string, options: PlanMigrationOptions = {}): MigrationPlan {
  const migrations = options.migrations ?? MIGRATIONS;
  const target = options.targetVersion ?? CURRENT_SCHEMA_VERSION;

  const doc = parseDocument(yamlContent);
  if (doc.errors.length > 0) {
    throw new MaglioError({
      code: "INVALID_YAML",
      kind: "user",
      message: "Could not parse .maglio/factory.yaml as valid YAML.",
      details: doc.errors.map((e) => e.message),
      nextAction: "Fix the YAML syntax error in .maglio/factory.yaml and retry."
    });
  }

  const detected = detectSchemaVersion(doc.toJS());
  if (detected.kind === "missing") {
    throw new MaglioError({
      code: "BLUEPRINT_VERSION_MISSING",
      kind: "user",
      message: ".maglio/factory.yaml has no `version` field, so Maglio cannot tell which schema it uses.",
      nextAction: `Add \`version: <n>\` at the top of .maglio/factory.yaml (the current schema is v${target}), then re-run \`maglio migrate --dry-run\`.`
    });
  }
  if (detected.kind === "invalid") {
    throw new MaglioError({
      code: "BLUEPRINT_VERSION_INVALID",
      kind: "user",
      message: `.maglio/factory.yaml has an unusable \`version\` (found ${detected.found}).`,
      nextAction: "Set `version` to a non-negative integer schema version (for example `version: 1`)."
    });
  }

  const fromVersion = detected.version;
  if (fromVersion > target) {
    throw new MaglioError({
      code: "BLUEPRINT_TOO_NEW",
      kind: "user",
      message: `.maglio/factory.yaml uses schema v${fromVersion}, newer than the v${target} this Maglio supports.`,
      nextAction: "Upgrade Maglio; migrations only move blueprints forward."
    });
  }
  if (fromVersion === target) {
    return { fromVersion, toVersion: target, upToDate: true, steps: [], output: yamlContent };
  }

  const chain = resolveMigrationChain(fromVersion, target, migrations);
  const steps: MigrationStepResult[] = [];
  for (const migration of chain) {
    const changes = migration.apply(doc as Document);
    doc.set("version", migration.to);
    steps.push({ from: migration.from, to: migration.to, description: migration.description, changes });
  }

  return { fromVersion, toVersion: target, upToDate: false, steps, output: String(doc) };
}
