import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createStarterBlueprint, runInit } from "../src/commands/init.js";
import { runScaffold } from "../src/commands/scaffold.js";
import {
  MERGE_RISK_AXES,
  computeOverallRisk,
  emitMergeRiskStage,
  formatMergeRiskSummary
} from "../src/stages/merge-risk.js";

const tempDirs: string[] = [];

function createTempProject(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "maglio-merge-risk-test-"));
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

describe("merge-risk stage and rubric", () => {
  it("emits merge-risk stage with all 5 axes and deterministic PR output format", () => {
    const blueprint = createStarterBlueprint({
      name: "demo",
      rootDir: "/tmp/demo",
      stack: "typescript",
      packageManager: "npm"
    });
    const stage = blueprint.stages.find((item) => item.id === "merge-risk");
    if (stage === undefined) {
      throw new Error("Expected merge-risk stage");
    }

    const emitted = emitMergeRiskStage({ blueprint, stage });
    expect(emitted.path).toBe(".maglio/stages/merge-risk.md");
    for (const axis of MERGE_RISK_AXES) {
      expect(emitted.content).toContain(axis);
    }
    expect(emitted.content).toContain("## Deterministic PR Output Format");
    expect(emitted.content).toContain("Self-mitigate actionable gaps before handoff");
  });

  it("computes overall risk deterministically and formats a PR-ready Markdown table", () => {
    const scores = [
      { axis: "Alignment" as const, level: "low" as const, rationale: "Matches approved spec" },
      { axis: "Impact / blast radius" as const, level: "medium" as const, rationale: "Touches CLI parser" },
      { axis: "Verification" as const, level: "low" as const, rationale: "Unit and CLI tests pass" },
      { axis: "Rollback cost" as const, level: "low" as const, rationale: "Pure code revert" },
      { axis: "Error detection / observability" as const, level: "low" as const, rationale: "Actionable MaglioError" }
    ];

    expect(computeOverallRisk(scores)).toBe("medium");

    const summary = formatMergeRiskSummary({
      scores,
      mitigations: ["Added missing error-path test for unknown flags"]
    });

    expect(summary).toContain("## Merge Risk Assessment");
    expect(summary).toContain("**Overall Risk:** `MEDIUM`");
    expect(summary).toContain("| Impact / blast radius | `medium` | Touches CLI parser |");
    expect(summary).toContain("### Mitigations Applied Pre-PR");
    expect(summary).toContain("- Added missing error-path test for unknown flags");
  });

  it("scaffolds merge-risk skills for Cursor and Claude Code in the default pipeline", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "risk-demo" })
    });

    runInit({ cwd: dir });
    runScaffold({ cwd: dir });

    expect(existsSync(path.join(dir, ".maglio/stages/merge-risk.md"))).toBe(true);
    expect(existsSync(path.join(dir, ".cursor/skills/maglio-merge-risk/SKILL.md"))).toBe(true);
    expect(existsSync(path.join(dir, ".claude/commands/maglio-merge-risk.md"))).toBe(true);
  });
});
