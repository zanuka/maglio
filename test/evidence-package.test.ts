import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { stringify as stringifyYaml } from "yaml";
import { afterEach, describe, expect, it } from "vitest";
import { runDoctor } from "../src/commands/doctor.js";
import { createStarterBlueprint, runInit } from "../src/commands/init.js";
import { runScaffold } from "../src/commands/scaffold.js";
import {
  EVIDENCE_PACKAGE_FILE_PATH,
  EVIDENCE_PACKAGE_REQUIRED_SECTIONS,
  EVIDENCE_READINESS_REQUIRED_INPUTS
} from "../src/scaffold/evidence-package.js";
import { emitExplainStage } from "../src/stages/explain.js";

const tempDirs: string[] = [];

function createTempProject(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "maglio-evidence-test-"));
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

describe("evidence package hooks and readiness", () => {
  it("emits explain prompt with structured evidence package contract and fail-closed readiness", () => {
    const blueprint = createStarterBlueprint({
      name: "demo",
      rootDir: "/tmp/demo",
      stack: "typescript",
      packageManager: "npm"
    });
    const stage = blueprint.stages.find((item) => item.id === "explain");
    if (stage === undefined) {
      throw new Error("Expected explain stage");
    }

    for (const inputName of EVIDENCE_READINESS_REQUIRED_INPUTS) {
      expect(
        stage.inputs.some((input) => input.name === inputName && input.required)
      ).toBe(true);
    }
    expect(stage.outputs[0]?.path).toBe(EVIDENCE_PACKAGE_FILE_PATH);

    const emitted = emitExplainStage({ blueprint, stage });
    expect(emitted.content).toContain("## Evidence Package Contract");
    for (const section of EVIDENCE_PACKAGE_REQUIRED_SECTIONS) {
      expect(emitted.content).toContain(section);
    }
    expect(emitted.content.toLowerCase()).toContain("not ready");
    expect(emitted.content).toContain("Missing `verification-proof`");
    expect(emitted.content).toContain("Missing `merge-risk-summary`");
  });

  it("scaffolds create-only evidence package template and passes doctor readiness check", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "evidence-demo" })
    });
    runInit({ cwd: dir });
    runScaffold({ cwd: dir });

    const evidencePath = path.join(dir, EVIDENCE_PACKAGE_FILE_PATH);
    expect(existsSync(evidencePath)).toBe(true);
    expect(readFileSync(evidencePath, "utf8")).toContain("## Attempted work");
    expect(readFileSync(evidencePath, "utf8")).toContain("## PR-ready checklist");

    const doctor = runDoctor({ cwd: dir });
    expect(doctor.ok).toBe(true);
    expect(doctor.checks.find((check) => check.id === "evidence-readiness")?.status).toBe("pass");

    const custom = `${readFileSync(evidencePath, "utf8")}\nKeep this filled section.\n`;
    writeFileSync(evidencePath, custom, "utf8");
    const second = runScaffold({ cwd: dir });
    const action = second.plan.actions.find((item) => item.target === EVIDENCE_PACKAGE_FILE_PATH);
    expect(action?.operation).toBe("skip");
    expect(readFileSync(evidencePath, "utf8")).toContain("Keep this filled section.");
  });

  it("fails doctor when explain drops verification-proof readiness input", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "evidence-demo" })
    });
    runInit({ cwd: dir });

    const blueprint = createStarterBlueprint({
      name: "evidence-demo",
      rootDir: dir,
      stack: "node",
      packageManager: "npm"
    });
    const explain = blueprint.stages.find((stage) => stage.id === "explain");
    if (explain === undefined) {
      throw new Error("Expected explain stage");
    }
    explain.inputs = explain.inputs.filter((input) => input.name !== "verification-proof");
    writeFileSync(path.join(dir, ".maglio", "factory.yaml"), stringifyYaml(blueprint), "utf8");

    const result = runDoctor({ cwd: dir });
    expect(result.ok).toBe(false);
    const readiness = result.checks.find((check) => check.id === "evidence-readiness");
    expect(readiness?.status).toBe("fail");
    expect(readiness?.details).toContain(
      "stage 'explain' missing required evidence input 'verification-proof'"
    );
  });
});
