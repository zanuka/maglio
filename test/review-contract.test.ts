import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { stringify as stringifyYaml } from "yaml";
import { afterEach, describe, expect, it } from "vitest";
import { runDoctor } from "../src/commands/doctor.js";
import { createStarterBlueprint, runInit } from "../src/commands/init.js";
import { emitReviewStage, REVIEW_CONTRACT_REQUIRED_PHRASES } from "../src/stages/review.js";

const tempDirs: string[] = [];

function createTempProject(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "maglio-review-contract-test-"));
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

describe("review stage contract", () => {
  it("emits a review prompt that mandates fresh session, plan re-check, verification re-run, and accept/reject", () => {
    const blueprint = createStarterBlueprint({
      name: "demo",
      rootDir: "/tmp/demo",
      stack: "typescript",
      packageManager: "npm"
    });
    const stage = blueprint.stages.find((item) => item.id === "review");
    if (stage === undefined) {
      throw new Error("Expected review stage");
    }

    const emitted = emitReviewStage({ blueprint, stage });
    expect(emitted.path).toBe(".maglio/stages/review.md");
    for (const phrase of REVIEW_CONTRACT_REQUIRED_PHRASES) {
      expect(emitted.content.toLowerCase()).toContain(phrase);
    }
    expect(emitted.content).toContain("Independent Review Contract");
    expect(emitted.content).toContain("distinct stage after `verify`");
    expect(emitted.content).toContain("Do not fold it into `loop`");
  });

  it("passes doctor review-contract checks on a default init factory", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "review-demo" })
    });
    runInit({ cwd: dir });

    const result = runDoctor({ cwd: dir });
    expect(result.ok).toBe(true);
    expect(result.checks.find((check) => check.id === "review-gate")?.status).toBe("pass");
    expect(result.checks.find((check) => check.id === "review-contract")?.status).toBe("pass");
  });

  it("fails doctor when review prompt lacks the independent contract text", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "review-demo" })
    });
    runInit({ cwd: dir });
    writeFileSync(
      path.join(dir, ".maglio", "stages", "review.md"),
      "# Stage: review\n\nDo a quick look and approve.\n",
      "utf8"
    );

    const result = runDoctor({ cwd: dir });
    expect(result.ok).toBe(false);
    const contract = result.checks.find((check) => check.id === "review-contract");
    expect(contract?.status).toBe("fail");
    expect(contract?.details?.some((detail) => detail.includes("fresh session"))).toBe(true);
  });

  it("fails doctor when review stage drops required work-order input", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "review-demo" })
    });
    runInit({ cwd: dir });

    const blueprint = createStarterBlueprint({
      name: "review-demo",
      rootDir: dir,
      stack: "node",
      packageManager: "npm"
    });
    const review = blueprint.stages.find((stage) => stage.id === "review");
    if (review === undefined) {
      throw new Error("Expected review stage");
    }
    review.inputs = review.inputs.filter((input) => input.name !== "work-order");
    writeFileSync(path.join(dir, ".maglio", "factory.yaml"), stringifyYaml(blueprint), "utf8");

    const result = runDoctor({ cwd: dir });
    expect(result.ok).toBe(false);
    const contract = result.checks.find((check) => check.id === "review-contract");
    expect(contract?.status).toBe("fail");
    expect(contract?.details).toContain("stage 'review' missing required input 'work-order'");
    expect(readFileSync(path.join(dir, ".maglio", "factory.yaml"), "utf8")).toContain("review");
  });
});
