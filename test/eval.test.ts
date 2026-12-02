import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCli } from "../src/cli/program.js";
import { createStarterEvalSuite, runEval } from "../src/commands/eval.js";
import { runInit } from "../src/commands/init.js";
import { toEvalBaseline } from "../src/evals/runner.js";

const tempDirs: string[] = [];

function createTempProject(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "maglio-eval-test-"));
  tempDirs.push(dir);
  for (const [relPath, content] of Object.entries(files)) {
    const abs = path.join(dir, relPath);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, content, "utf8");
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

describe("maglio eval harness", () => {
  it("runs offline deterministic graders and exits 0 when thresholds pass", async () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "eval-demo" })
    });
    runInit({ cwd: dir });
    mkdirSync(path.join(dir, ".maglio", "evals"), { recursive: true });
    writeFileSync(path.join(dir, ".maglio", "evals", "core.yaml"), createStarterEvalSuite(), "utf8");

    let stdout = "";
    let stderr = "";
    const code = await runCli({
      argv: ["eval"],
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
    expect(stdout).toContain("Maglio Eval Scorecard");
    expect(stdout).toContain("[PASS] core-factory-evals: 3/3 (100%, threshold 100%)");
    expect(stdout).toContain("Eval passed.");
  });

  it("exits non-zero when an assertion fails and threshold is not met", async () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "eval-demo" })
    });
    runInit({ cwd: dir });
    mkdirSync(path.join(dir, ".maglio", "evals"), { recursive: true });
    writeFileSync(
      path.join(dir, ".maglio", "evals", "failing.yaml"),
      [
        "version: 1",
        "name: failing-suite",
        "passThreshold: 1",
        "scenarios:",
        "  - id: bad-routing-expectation",
        "    description: Expects triage to route directly to deploy",
        "    assertions:",
        "      - type: routing",
        "        stage: triage",
        "        expectedTarget: deploy",
        ""
      ].join("\n"),
      "utf8"
    );

    let stdout = "";
    const code = await runCli({
      argv: ["eval"],
      cwd: dir,
      stdout: (chunk) => {
        stdout += chunk;
      },
      stderr: () => {}
    });

    expect(code).toBe(1);
    expect(stdout).toContain("[FAIL] failing-suite: 0/1 (0%, threshold 100%)");
    expect(stdout).toContain("Eval failed.");
  });

  it("supports --dry-run to list suites and scenarios without running graders", async () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "eval-demo" })
    });
    runInit({ cwd: dir });
    mkdirSync(path.join(dir, ".maglio", "evals"), { recursive: true });
    writeFileSync(path.join(dir, ".maglio", "evals", "core.yaml"), createStarterEvalSuite(), "utf8");

    let stdout = "";
    const code = await runCli({
      argv: ["eval", "--dry-run"],
      cwd: dir,
      stdout: (chunk) => {
        stdout += chunk;
      },
      stderr: () => {}
    });

    expect(code).toBe(0);
    expect(stdout).toContain("[dry-run] maglio eval: no graders were executed.");
    expect(stdout).toContain("SUITE core-factory-evals (3 scenarios");
  });

  it("compares results against a baseline JSON file and reports regressions", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "eval-demo" })
    });
    runInit({ cwd: dir });
    mkdirSync(path.join(dir, ".maglio", "evals"), { recursive: true });
    writeFileSync(path.join(dir, ".maglio", "evals", "core.yaml"), createStarterEvalSuite(), "utf8");

    const first = runEval({ cwd: dir });
    if (first.report === undefined) {
      throw new Error("Expected eval report");
    }

    const baselinePath = path.join(dir, ".maglio", "eval-baseline.json");
    writeFileSync(baselinePath, JSON.stringify(toEvalBaseline(first.report)), "utf8");

    rmSync(path.join(dir, ".maglio", "stages", "merge-risk.md"));

    const second = runEval({ cwd: dir, baselinePath: ".maglio/eval-baseline.json" });
    expect(second.ok).toBe(false);
    expect(second.diff?.regressions).toContain("core-factory-evals:merge-risk-rubric-complete");
    expect(second.formattedOutput).toContain("Regressions: core-factory-evals:merge-risk-rubric-complete");
  });
});
