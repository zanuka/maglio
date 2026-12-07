import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runDoctor } from "../src/commands/doctor.js";
import { createStarterBlueprint, runInit } from "../src/commands/init.js";
import { runScaffold } from "../src/commands/scaffold.js";
import { applyRecipe, findRecipe } from "../src/recipes/apply.js";
import { loadBuiltInRecipes } from "../src/recipes/loader.js";
import { PROOF_DEMO_FILE_PATH } from "../src/scaffold/proof-demo.js";
import {
  PROOF_CONTRACT_REQUIRED_PHRASES,
  PROOF_DEMO_DEFAULT_PATH,
  createProofStageConfig,
  emitProofStage,
  insertProofStage
} from "../src/stages/proof.js";

const tempDirs: string[] = [];

function createTempProject(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "maglio-proof-test-"));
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

describe("pluggable proof/demo stage", () => {
  it("emits browser, screenshot, and CLI demo templates with a reviewable artifact path", () => {
    const blueprint = createStarterBlueprint({
      name: "demo",
      rootDir: "/tmp/demo",
      stack: "typescript",
      packageManager: "npm"
    });
    const stage = createProofStageConfig();
    const emitted = emitProofStage({ blueprint, stage });

    expect(emitted.path).toBe(".maglio/stages/proof.md");
    expect(emitted.content).toContain(PROOF_DEMO_DEFAULT_PATH);
    expect(emitted.content).toContain("Browser walkthrough");
    expect(emitted.content).toContain("Screenshot / log capture");
    expect(emitted.content).toContain("CLI demo recording");
    expect(emitted.content).toContain("Do not fold demo capture into the builder loop.");
    for (const phrase of PROOF_CONTRACT_REQUIRED_PHRASES) {
      expect(emitted.content.toLowerCase()).toContain(phrase);
    }
  });

  it("inserts proof between verify and review without collapsing into loop", () => {
    const blueprint = createStarterBlueprint({
      name: "demo",
      rootDir: "/tmp/demo",
      stack: "typescript",
      packageManager: "npm"
    });
    const stages = insertProofStage(blueprint.stages);
    const ids = stages.map((stage) => stage.id);

    expect(ids).toContain("proof");
    expect(ids.indexOf("verify")).toBeLessThan(ids.indexOf("proof"));
    expect(ids.indexOf("proof")).toBeLessThan(ids.indexOf("review"));
    expect(stages.find((stage) => stage.id === "verify")?.to).toBe("proof");
    expect(stages.find((stage) => stage.id === "proof")?.to).toBe("review");
    expect(stages.find((stage) => stage.id === "loop")?.to).toBe("verify");
    expect(
      stages
        .find((stage) => stage.id === "review")
        ?.inputs.some((input) => input.name === "proof-demo" && input.required === false)
    ).toBe(true);
  });

  it("lets fullstack-web opt in while ts-cli-library omits proof", () => {
    const recipes = loadBuiltInRecipes();
    const web = applyRecipe(
      {
        name: "web",
        rootDir: "/tmp/web",
        stack: "typescript",
        packageManager: "pnpm"
      },
      findRecipe(recipes, "fullstack-web")
    );
    const cli = applyRecipe(
      {
        name: "cli",
        rootDir: "/tmp/cli",
        stack: "typescript",
        packageManager: "pnpm"
      },
      findRecipe(recipes, "ts-cli-library")
    );

    expect(web.blueprint.stages.some((stage) => stage.id === "proof")).toBe(true);
    expect(cli.blueprint.stages.some((stage) => stage.id === "proof")).toBe(false);
  });

  it("scaffolds create-only proof-demo when the stage is present and doctor checks the contract", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "proof-demo" }),
      "tsconfig.json": "{}"
    });
    runInit({ cwd: dir, recipe: "fullstack-web" });
    runScaffold({ cwd: dir });

    expect(existsSync(path.join(dir, ".maglio", "stages", "proof.md"))).toBe(true);
    expect(existsSync(path.join(dir, PROOF_DEMO_FILE_PATH))).toBe(true);
    expect(readFileSync(path.join(dir, PROOF_DEMO_FILE_PATH), "utf8")).toContain(
      "## Browser walkthrough"
    );

    const doctor = runDoctor({ cwd: dir });
    expect(doctor.ok).toBe(true);
    expect(doctor.checks.find((check) => check.id === "proof-contract")?.status).toBe("pass");

    const custom = `${readFileSync(path.join(dir, PROOF_DEMO_FILE_PATH), "utf8")}\nKeep filled demo.\n`;
    writeFileSync(path.join(dir, PROOF_DEMO_FILE_PATH), custom, "utf8");
    const second = runScaffold({ cwd: dir });
    const action = second.plan.actions.find((item) => item.target === PROOF_DEMO_FILE_PATH);
    expect(action?.operation).toBe("skip");
    expect(readFileSync(path.join(dir, PROOF_DEMO_FILE_PATH), "utf8")).toContain("Keep filled demo.");
  });

  it("does not require proof-contract on starter factories that omit the stage", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "lean-demo" })
    });
    runInit({ cwd: dir });
    const doctor = runDoctor({ cwd: dir });
    expect(doctor.ok).toBe(true);
    expect(doctor.checks.find((check) => check.id === "proof-contract")).toBeUndefined();
  });
});
