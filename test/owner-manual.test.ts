import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createStarterBlueprint, runInit } from "../src/commands/init.js";
import { runScaffold } from "../src/commands/scaffold.js";
import { OWNER_MANUAL_FILE_PATH } from "../src/scaffold/owner-manual.js";
import { emitOwnerManualStage } from "../src/stages/owner-manual.js";

const tempDirs: string[] = [];

function createTempProject(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "maglio-owner-manual-test-"));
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

describe("owner-manual stage", () => {
  it("emits owner-manual stage with required evidence inputs and concrete output path", () => {
    const blueprint = createStarterBlueprint({
      name: "demo",
      rootDir: "/tmp/demo",
      stack: "typescript",
      packageManager: "npm"
    });
    const stage = blueprint.stages.find((item) => item.id === "owner-manual");
    if (stage === undefined) {
      throw new Error("Expected owner-manual stage");
    }

    expect(stage.inputs.map((item) => item.name)).toEqual([
      "review-report",
      "verification-proof",
      "merge-risk-summary"
    ]);
    expect(stage.outputs[0]?.path).toBe("docs/factory-owner-manual.md");

    const emitted = emitOwnerManualStage({ blueprint, stage });
    expect(emitted.path).toBe(".maglio/stages/owner-manual.md");
    expect(emitted.content).toContain("docs/factory-owner-manual.md");
    expect(emitted.content).toContain("**Invariants**");
    expect(emitted.content).toContain("**How to verify**");
    expect(emitted.content).toContain("Never overwrite unrelated owner's manual sections");
  });

  it("scaffolds docs/factory-owner-manual.md create-only without clobbering human notes", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "manual-demo" })
    });
    runInit({ cwd: dir });
    runScaffold({ cwd: dir });

    const manualPath = path.join(dir, OWNER_MANUAL_FILE_PATH);
    expect(existsSync(manualPath)).toBe(true);
    expect(existsSync(path.join(dir, ".maglio", "stages", "owner-manual.md"))).toBe(true);

    const custom = `${readFileSync(manualPath, "utf8")}\nKeep this human note forever.\n`;
    writeFileSync(manualPath, custom, "utf8");

    const second = runScaffold({ cwd: dir, profile: "overnight" });
    const manualAction = second.plan.actions.find((action) => action.target === OWNER_MANUAL_FILE_PATH);
    expect(manualAction?.operation).toBe("skip");
    expect(readFileSync(manualPath, "utf8")).toContain("Keep this human note forever.");
  });
});
