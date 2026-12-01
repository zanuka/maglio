import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCli } from "../src/cli/program.js";
import { runDoctor } from "../src/commands/doctor.js";
import { runInit } from "../src/commands/init.js";

const tempDirs: string[] = [];

function createTempProject(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "maglio-test-"));
  tempDirs.push(dir);
  for (const [relPath, content] of Object.entries(files)) {
    writeFileSync(path.join(dir, relPath), content, "utf8");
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

describe("maglio init and doctor", () => {
  it("previews changes without writing files when --dry-run is passed", async () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "demo-app" }),
      "tsconfig.json": "{}"
    });

    let stdout = "";
    let stderr = "";

    const code = await runCli({
      argv: ["init", "--dry-run"],
      cwd: dir,
      stdout: (chunk) => {
        stdout += chunk;
      },
      stderr: (chunk) => {
        stderr += chunk;
      }
    });

    expect(code).toBe(0);
    expect(stderr).toBe("");
    expect(stdout).toContain("[dry-run] maglio init: no files were modified.");
    expect(stdout).toContain("CREATE .maglio/factory.yaml");
    expect(existsSync(path.join(dir, ".maglio", "factory.yaml"))).toBe(false);
  });

  it("scaffolds a valid starter factory that passes maglio doctor", async () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "demo-app" }),
      "tsconfig.json": "{}"
    });

    let initOut = "";
    const initCode = await runCli({
      argv: ["init"],
      cwd: dir,
      stdout: (chunk) => {
        initOut += chunk;
      },
      stderr: () => {}
    });

    expect(initCode).toBe(0);
    expect(initOut).toContain("demo-app (typescript)");
    expect(existsSync(path.join(dir, ".maglio", "factory.yaml"))).toBe(true);
    expect(existsSync(path.join(dir, ".maglio", "stages", "triage.md"))).toBe(true);

    let doctorOut = "";
    const doctorCode = await runCli({
      argv: ["doctor"],
      cwd: dir,
      stdout: (chunk) => {
        doctorOut += chunk;
      },
      stderr: () => {}
    });

    expect(doctorCode).toBe(0);
    expect(doctorOut).toContain("[PASS] blueprint-exists");
    expect(doctorOut).toContain("[PASS] schema-valid");
    expect(doctorOut).toContain("[PASS] stage-prompts");
    expect(doctorOut).toContain("[PASS] stop-conditions");
    expect(doctorOut).toContain("[PASS] review-gate");
    expect(doctorOut).toContain("Factory doctor passed.");
  });

  it("refuses to overwrite existing factory.yaml without --force", async () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "demo-app" })
    });

    runInit({ cwd: dir });

    let stderr = "";
    const code = await runCli({
      argv: ["init"],
      cwd: dir,
      stdout: () => {},
      stderr: (chunk) => {
        stderr += chunk;
      }
    });

    expect(code).toBe(1);
    expect(stderr).toContain("BLUEPRINT_EXISTS");
    expect(stderr).toContain("--force");
  });

  it("overwrites factory.yaml when --force is passed", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "demo-app" })
    });

    runInit({ cwd: dir });
    writeFileSync(path.join(dir, ".maglio", "factory.yaml"), "corrupted", "utf8");

    const result = runInit({ cwd: dir, force: true });
    expect(result.plan.actions[0]?.operation).toBe("update");
    expect(readFileSync(path.join(dir, ".maglio", "factory.yaml"), "utf8")).toContain("demo-app-factory");
  });

  it("exits non-zero with remediation steps when .maglio/factory.yaml is missing", async () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "empty-app" })
    });

    let stdout = "";
    const code = await runCli({
      argv: ["doctor"],
      cwd: dir,
      stdout: (chunk) => {
        stdout += chunk;
      },
      stderr: () => {}
    });

    expect(code).toBe(1);
    expect(stdout).toContain("[FAIL] blueprint-exists");
    expect(stdout).toContain("Run `maglio init`");
  });

  it("detects missing stage prompt files in maglio doctor", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "demo-app" })
    });

    runInit({ cwd: dir });
    rmSync(path.join(dir, ".maglio", "stages", "review.md"));

    const result = runDoctor({ cwd: dir });
    expect(result.ok).toBe(false);
    const promptCheck = result.checks.find((c) => c.id === "stage-prompts");
    expect(promptCheck?.status).toBe("fail");
    expect(promptCheck?.details).toContain("review: .maglio/stages/review.md");
  });
});
