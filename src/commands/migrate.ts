import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createDryRunRecorder, type DryRunPlan } from "../core/dry-run.js";
import { MaglioError } from "../core/errors.js";
import { findProjectRoot } from "../core/project.js";
import { planMigration, type MigrationPlan } from "../migrations/plan.js";
import type { Migration } from "../migrations/registry.js";
import { parseFactoryYaml } from "../schema/parse.js";

export interface MigrateOptions {
  cwd: string;
  dryRun?: boolean;
  /** Overwrite an existing migration backup. Never needed for a clean first run. */
  force?: boolean;
  /** Test seam: override the registered migrations. */
  migrations?: readonly Migration[];
}

export interface MigrateResult {
  rootDir: string;
  blueprintPath: string;
  backupPath: string | undefined;
  dryRun: boolean;
  /** True when nothing needed (or was allowed) to change. */
  noop: boolean;
  plan: MigrationPlan;
  dryRunPlan: DryRunPlan;
  formattedOutput: string;
}

const BLUEPRINT_REL_PATH = ".maglio/factory.yaml";

export function backupRelPath(fromVersion: number): string {
  return `.maglio/factory.v${fromVersion}.yaml.bak`;
}

function formatSteps(plan: MigrationPlan): string[] {
  const lines: string[] = [];
  for (const step of plan.steps) {
    lines.push(`  v${step.from} -> v${step.to}: ${step.description}`);
    for (const change of step.changes) {
      lines.push(`    - ${change}`);
    }
  }
  return lines;
}

export function runMigrate(options: MigrateOptions): MigrateResult {
  const dryRun = options.dryRun ?? false;
  const force = options.force ?? false;
  const rootDir = findProjectRoot(options.cwd);
  const blueprintPath = path.join(rootDir, BLUEPRINT_REL_PATH);

  if (!existsSync(blueprintPath)) {
    throw new MaglioError({
      code: "BLUEPRINT_MISSING",
      kind: "user",
      message: `Could not find ${BLUEPRINT_REL_PATH} in ${rootDir}.`,
      nextAction: "Run `maglio init` to create a starter factory blueprint, or pass --cwd <project>."
    });
  }

  const original = readFileSync(blueprintPath, "utf8");
  const plan = planMigration(original, options.migrations !== undefined ? { migrations: options.migrations } : {});
  const recorder = createDryRunRecorder("maglio migrate");

  if (plan.upToDate) {
    recorder.record({
      operation: "skip",
      target: BLUEPRINT_REL_PATH,
      reason: `already at schema v${plan.toVersion}`
    });
    return {
      rootDir,
      blueprintPath,
      backupPath: undefined,
      dryRun,
      noop: true,
      plan,
      dryRunPlan: recorder.plan(),
      formattedOutput: `${BLUEPRINT_REL_PATH} is already at schema v${plan.toVersion}; nothing to migrate.`
    };
  }

  // Never write a blueprint that the current schema would reject.
  parseFactoryYaml(plan.output);

  const backupRel = backupRelPath(plan.fromVersion);
  const backupPath = path.join(rootDir, backupRel);
  const backupExists = existsSync(backupPath);

  if (backupExists && !force && !dryRun) {
    throw new MaglioError({
      code: "MIGRATION_BACKUP_EXISTS",
      kind: "user",
      message: `${backupRel} already exists, so a previous migration may not have been reviewed.`,
      nextAction: `Review or remove ${backupRel}, or re-run \`maglio migrate --force\` to overwrite the backup and migrate.`
    });
  }

  recorder.record({
    operation: backupExists ? "update" : "create",
    target: backupRel,
    reason: backupExists ? "backup exists; overwritten only with --force" : `copy of the v${plan.fromVersion} blueprint`
  });
  recorder.record({
    operation: "update",
    target: BLUEPRINT_REL_PATH,
    reason: `schema v${plan.fromVersion} -> v${plan.toVersion}`
  });

  const stepLines = formatSteps(plan);

  if (dryRun) {
    const blocked = backupExists && !force;
    return {
      rootDir,
      blueprintPath,
      backupPath: undefined,
      dryRun,
      noop: false,
      plan,
      dryRunPlan: recorder.plan(),
      formattedOutput: [
        recorder.format(),
        ...stepLines,
        blocked
          ? `Note: ${backupRel} already exists; a real run needs --force to overwrite it.`
          : "Next step: run `maglio migrate` to apply, then `maglio doctor`."
      ].join("\n")
    };
  }

  copyFileSync(blueprintPath, backupPath);
  writeFileSync(blueprintPath, plan.output, "utf8");

  return {
    rootDir,
    blueprintPath,
    backupPath,
    dryRun,
    noop: false,
    plan,
    dryRunPlan: recorder.plan(),
    formattedOutput: [
      `Migrated ${BLUEPRINT_REL_PATH} from schema v${plan.fromVersion} to v${plan.toVersion}.`,
      ...stepLines,
      `Backup: ${backupRel}`,
      "Next step: review the diff, then run `maglio doctor`."
    ].join("\n")
  };
}
