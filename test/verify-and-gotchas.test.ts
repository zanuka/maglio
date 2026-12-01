import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createStarterBlueprint, runInit } from "../src/commands/init.js";
import { runScaffold } from "../src/commands/scaffold.js";
import { GOTCHAS_FILE_PATH } from "../src/scaffold/gotchas.js";
import { emitExplainStage } from "../src/stages/explain.js";
import { emitVerifyStage } from "../src/stages/verify.js";

const tempDirs: string[] = [];

function createTempProject(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "maglio-verify-test-"));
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

describe("verify stage and gotchas feedback loop", () => {
  it("emits verify stage with unit, CLI/API, UI proof templates and gotchas convention", () => {
    const blueprint = createStarterBlueprint({
      name: "demo",
      rootDir: "/tmp/demo",
      stack: "typescript",
      packageManager: "npm"
    });
    const verifyStage = blueprint.stages.find((stage) => stage.id === "verify");
    if (verifyStage === undefined) {
      throw new Error("Expected verify stage");
    }

    const emitted = emitVerifyStage({ blueprint, stage: verifyStage });
    expect(emitted.path).toBe(".maglio/stages/verify.md");
    expect(emitted.content).toContain("### 1. Unit & Integration Tests");
    expect(emitted.content).toContain("### 2. CLI / API Smoke Checks");
    expect(emitted.content).toContain("### 3. UI / Browser / DevTools Proof");
    expect(emitted.content).toContain("## Gotchas Feedback Loop");
    expect(emitted.content).toContain(".maglio/gotchas.md");
  });

  it("requires verification-proof in explain stage evidence package contract", () => {
    const blueprint = createStarterBlueprint({
      name: "demo",
      rootDir: "/tmp/demo",
      stack: "typescript",
      packageManager: "npm"
    });
    const explainStage = blueprint.stages.find((stage) => stage.id === "explain");
    if (explainStage === undefined) {
      throw new Error("Expected explain stage");
    }

    const emitted = emitExplainStage({ blueprint, stage: explainStage });
    expect(emitted.content).toContain("`verification-proof` [required]");
    expect(emitted.content).toContain("Attach the `verification-proof` artifact");
    expect(emitted.content).toContain("Never mark a run or PR ready without attaching verification proof");
  });

  it("creates .maglio/gotchas.md during scaffold and preserves agent-recorded entries on re-run", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "verify-demo" })
    });
    runInit({ cwd: dir });
    runScaffold({ cwd: dir });

    const gotchasPath = path.join(dir, GOTCHAS_FILE_PATH);
    expect(existsSync(gotchasPath)).toBe(true);
    expect(readFileSync(gotchasPath, "utf8")).toContain("## Gotchas");

    const customEntry = "\n### Flaky port binding\n- **Symptom:** EADDRINUSE on port 3000\n";
    writeFileSync(gotchasPath, `${readFileSync(gotchasPath, "utf8")}${customEntry}`, "utf8");

    const second = runScaffold({ cwd: dir, profile: "overnight" });
    const gotchasAction = second.plan.actions.find((action) => action.target === GOTCHAS_FILE_PATH);
    expect(gotchasAction?.operation).toBe("skip");
    expect(readFileSync(gotchasPath, "utf8")).toContain("Flaky port binding");
  });
});
