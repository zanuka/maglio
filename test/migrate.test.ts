import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { parse as parseYaml, stringify as stringifyYaml, type Document } from "yaml";
import { afterEach, describe, expect, it } from "vitest";
import { runCli } from "../src/cli/program.js";
import { runDoctor } from "../src/commands/doctor.js";
import { runInit } from "../src/commands/init.js";
import { runMigrate } from "../src/commands/migrate.js";
import { planMigration } from "../src/migrations/plan.js";
import type { Migration } from "../src/migrations/registry.js";
import { MaglioError } from "../src/core/errors.js";

const tempDirs: string[] = [];

/** Hypothetical v0 -> v1 step used to exercise the framework; v1 is the first real schema. */
const renameDescription: Migration = {
  from: 0,
  to: 1,
  description: "rename `summary` to `description`",
  apply(doc: Document): readonly string[] {
    if (!doc.has("summary")) {
      return [];
    }
    doc.set("description", doc.get("summary"));
    doc.delete("summary");
    return ["renamed `summary` -> `description`"];
  }
};

function createProject(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "maglio-migrate-test-"));
  tempDirs.push(dir);
  writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "migrate-demo" }), "utf8");
  runInit({ cwd: dir });
  return dir;
}

/** Rewrite the starter blueprint into a "v0" file with a comment that must survive migration. */
function downgradeToV0(dir: string): string {
  const file = path.join(dir, ".maglio", "factory.yaml");
  const bp = parseYaml(readFileSync(file, "utf8")) as Record<string, unknown>;
  bp["version"] = 0;
  bp["summary"] = bp["description"];
  delete bp["description"];
  const text = `# keep me: hand-written note\n${stringifyYaml(bp)}`;
  writeFileSync(file, text, "utf8");
  return text;
}

async function cli(dir: string, argv: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  let stdout = "";
  let stderr = "";
  const code = await runCli({
    argv,
    cwd: dir,
    stdout: (c) => {
      stdout += c;
    },
    stderr: (c) => {
      stderr += c;
    }
  });
  return { code, stdout, stderr };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("maglio migrate", () => {
  it("is a clean no-op on an already-current blueprint (idempotent)", async () => {
    const dir = createProject();
    const file = path.join(dir, ".maglio", "factory.yaml");
    const before = readFileSync(file, "utf8");

    const first = await cli(dir, ["migrate"]);
    const second = await cli(dir, ["migrate"]);

    expect(first.code).toBe(0);
    expect(first.stdout).toContain("already at schema v1");
    expect(second.stdout).toBe(first.stdout);
    expect(readFileSync(file, "utf8")).toBe(before);
    expect(existsSync(path.join(dir, ".maglio", "factory.v1.yaml.bak"))).toBe(false);
  });

  it("supports --dry-run on a current blueprint", async () => {
    const dir = createProject();
    const { code, stdout } = await cli(dir, ["migrate", "--dry-run"]);
    expect(code).toBe(0);
    expect(stdout).toContain("nothing to migrate");
  });

  it("previews planned changes with --dry-run and writes nothing", () => {
    const dir = createProject();
    const v0 = downgradeToV0(dir);

    const result = runMigrate({ cwd: dir, dryRun: true, migrations: [renameDescription] });

    expect(result.formattedOutput).toContain("[dry-run] maglio migrate: no files were modified.");
    expect(result.formattedOutput).toContain("UPDATE .maglio/factory.yaml");
    expect(result.formattedOutput).toContain("CREATE .maglio/factory.v0.yaml.bak");
    expect(result.formattedOutput).toContain("v0 -> v1: rename `summary` to `description`");
    expect(result.formattedOutput).toContain("renamed `summary` -> `description`");
    expect(readFileSync(path.join(dir, ".maglio", "factory.yaml"), "utf8")).toBe(v0);
    expect(existsSync(path.join(dir, ".maglio", "factory.v0.yaml.bak"))).toBe(false);
  });

  it("migrates for real, keeps comments, backs up the original, and then passes doctor", () => {
    const dir = createProject();
    const v0 = downgradeToV0(dir);

    const result = runMigrate({ cwd: dir, migrations: [renameDescription] });

    const migrated = readFileSync(path.join(dir, ".maglio", "factory.yaml"), "utf8");
    expect(migrated).toContain("# keep me: hand-written note");
    expect(migrated).toContain("version: 1");
    expect(migrated).toContain("description:");
    expect(migrated).not.toContain("summary:");
    expect(readFileSync(path.join(dir, ".maglio", "factory.v0.yaml.bak"), "utf8")).toBe(v0);
    expect(result.formattedOutput).toContain("Migrated .maglio/factory.yaml from schema v0 to v1.");
    expect(runDoctor({ cwd: dir }).ok).toBe(true);

    // Re-running is a clean no-op even with the migration still registered.
    const again = runMigrate({ cwd: dir, migrations: [renameDescription] });
    expect(again.noop).toBe(true);
    expect(readFileSync(path.join(dir, ".maglio", "factory.yaml"), "utf8")).toBe(migrated);
  });

  it("refuses to overwrite an existing backup without --force", () => {
    const dir = createProject();
    const v0 = downgradeToV0(dir);
    const backup = path.join(dir, ".maglio", "factory.v0.yaml.bak");
    writeFileSync(backup, "# earlier backup\n", "utf8");

    expect(() => runMigrate({ cwd: dir, migrations: [renameDescription] })).toThrow(MaglioError);
    try {
      runMigrate({ cwd: dir, migrations: [renameDescription] });
    } catch (error) {
      expect((error as MaglioError).code).toBe("MIGRATION_BACKUP_EXISTS");
      expect((error as MaglioError).nextAction).toContain("--force");
    }
    expect(readFileSync(path.join(dir, ".maglio", "factory.yaml"), "utf8")).toBe(v0);
    expect(readFileSync(backup, "utf8")).toBe("# earlier backup\n");

    runMigrate({ cwd: dir, force: true, migrations: [renameDescription] });
    expect(readFileSync(backup, "utf8")).toBe(v0);
    expect(readFileSync(path.join(dir, ".maglio", "factory.yaml"), "utf8")).toContain("version: 1");
  });

  it("does not write a blueprint the current schema would reject", () => {
    const dir = createProject();
    const v0 = downgradeToV0(dir);
    const broken: Migration = { ...renameDescription, apply: () => ["no-op"] };
    // `summary` stays, which is an unknown key (ignored), so break validity explicitly:
    const file = path.join(dir, ".maglio", "factory.yaml");
    writeFileSync(file, v0.replace(/^name: .*$/m, "name: ''"), "utf8");

    expect(() => runMigrate({ cwd: dir, migrations: [broken] })).toThrow(/validation failed/);
    expect(existsSync(path.join(dir, ".maglio", "factory.v0.yaml.bak"))).toBe(false);
  });

  it("fails with a next step when no migration path exists", async () => {
    const dir = createProject();
    downgradeToV0(dir);
    const { code, stderr } = await cli(dir, ["migrate"]);
    expect(code).toBe(1);
    expect(stderr).toContain("MIGRATION_PATH_MISSING");
    expect(stderr).toContain("Next step:");
  });

  it("rejects missing, invalid, and too-new versions with actionable errors", () => {
    expect(() => planMigration("name: x\n")).toThrow(/no `version` field/);
    expect(() => planMigration("version: banana\n")).toThrow(/unusable `version`/);
    expect(() => planMigration("version: 99\n")).toThrow(/newer than/);
  });

  it("makes doctor point outdated blueprints at `maglio migrate`", () => {
    const dir = createProject();
    downgradeToV0(dir);
    const result = runDoctor({ cwd: dir });
    const schema = result.checks.find((c) => c.id === "schema-valid");
    expect(schema?.status).toBe("fail");
    expect(schema?.message).toContain("schema v0");
    expect(schema?.nextAction).toContain("maglio migrate --dry-run");
  });

  it("errors with a next step when there is no blueprint", async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "maglio-migrate-empty-"));
    tempDirs.push(dir);
    mkdirSync(path.join(dir, ".maglio"));
    const { code, stderr } = await cli(dir, ["migrate"]);
    expect(code).toBe(1);
    expect(stderr).toContain("maglio init");
  });
});
