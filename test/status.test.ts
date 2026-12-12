import type { StatusReport } from "../src/commands/status.js";
import { mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCli } from "../src/cli/program.js";
import { runInit } from "../src/commands/init.js";
import { runScaffold } from "../src/commands/scaffold.js";

const tempDirs: string[] = [];

function createTempProject(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "maglio-status-test-"));
  tempDirs.push(dir);
  writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "status-demo" }), "utf8");
  return dir;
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

describe("maglio status", () => {
  it("reports a scaffolded factory as text", async () => {
    const dir = createTempProject();
    runInit({ cwd: dir });
    runScaffold({ cwd: dir });

    const { code, stdout, stderr } = await cli(dir, ["status"]);
    expect(code).toBe(0);
    expect(stderr).toBe("");
    expect(stdout).toContain("Entry stage:");
    expect(stdout).toContain("Active profile:");
    expect(stdout).toContain("fresh-session review: yes");
    expect(stdout).toContain("failClosed: yes");
    expect(stdout).toContain("AGENTS.md managed section: present");
  });

  it("emits a stable JSON shape and supports the inspect alias", async () => {
    const dir = createTempProject();
    runInit({ cwd: dir });
    runScaffold({ cwd: dir });

    const { code, stdout } = await cli(dir, ["inspect", "--format", "json"]);
    expect(code).toBe(0);
    const report = JSON.parse(stdout) as StatusReport;
    expect(report.schemaVersion).toBe(1);
    expect(report.blueprint.entryStage).toEqual(expect.any(String));
    expect(report.activeProfile.name).toBe(report.blueprint.defaultProfile);
    expect(report.activeProfile.stopConditions.failClosed).toBe(true);
    expect(report.freshSessionReview.configured).toBe(true);
    expect(report.artifacts.agentsMdManagedSection).toBe(true);
    expect(report.artifacts.missingStagePrompts).toEqual([]);
    expect(Array.isArray(report.stages)).toBe(true);
  });

  it("is read-only and reports missing artifacts before scaffold", async () => {
    const dir = createTempProject();
    runInit({ cwd: dir });
    const { code, stdout } = await cli(dir, ["status", "--format", "json"]);
    expect(code).toBe(0);
    const report = JSON.parse(stdout) as StatusReport;
    expect(report.artifacts.agentsMdManagedSection).toBe(false);
  });

  it("fails with guidance when the blueprint is missing", async () => {
    const dir = createTempProject();
    const { code, stderr } = await cli(dir, ["status"]);
    expect(code).toBe(1);
    expect(stderr).toContain("BLUEPRINT_MISSING");
    expect(stderr).toContain("maglio init");
  });

  it("fails with guidance when the blueprint is invalid", async () => {
    const dir = createTempProject();
    mkdirSync(path.join(dir, ".maglio"));
    writeFileSync(path.join(dir, ".maglio", "factory.yaml"), "version: 1\nname: broken\n", "utf8");
    const { code, stderr } = await cli(dir, ["status"]);
    expect(code).toBe(1);
    expect(stderr).toContain("Next step:");
  });

  it("rejects unknown formats and profiles", async () => {
    const dir = createTempProject();
    runInit({ cwd: dir });
    expect((await cli(dir, ["status", "--format", "xml"])).stderr).toContain("--format json");
    expect((await cli(dir, ["status", "--profile", "nope"])).stderr).toContain("PROFILE_UNKNOWN");
  });

  it("points an outdated blueprint at `maglio migrate`", async () => {
    const dir = createTempProject();
    runInit({ cwd: dir });
    const file = path.join(dir, ".maglio", "factory.yaml");
    writeFileSync(file, readFileSync(file, "utf8").replace("version: 1", "version: 0"), "utf8");

    const { code, stderr } = await cli(dir, ["status"]);
    expect(code).toBe(1);
    expect(stderr).toContain("BLUEPRINT_OUTDATED");
    expect(stderr).toContain("maglio migrate --dry-run");
  });
});
