import { describe, expect, it } from "vitest";
import { createStarterBlueprint } from "../src/commands/init.js";
import {
  CORE_STAGE_EMITTERS,
  emitAllStagePrompts,
  emitStagePrompt,
  getStageEmitter
} from "../src/stages/registry.js";
import { emitGenericStage } from "../src/stages/generic.js";
import { emitSpecStage } from "../src/stages/spec.js";
import { emitTriageStage } from "../src/stages/triage.js";

function createDemoBlueprint() {
  return createStarterBlueprint({
    name: "demo",
    rootDir: "/tmp/demo",
    stack: "typescript",
    packageManager: "npm"
  });
}

describe("core stage emitters", () => {
  it("registers core emitters including optional proof while starter stays lean", () => {
    expect(Object.keys(CORE_STAGE_EMITTERS)).toEqual([
      "triage",
      "spec",
      "plan",
      "tests",
      "handoff",
      "loop",
      "verify",
      "proof",
      "review",
      "merge-risk",
      "owner-manual",
      "explain"
    ]);
    expect(createDemoBlueprint().stages.map((stage) => stage.id)).not.toContain("proof");
    expect(createDemoBlueprint().stages).toHaveLength(11);
  });

  it("emits triage stage with conditional routing and no-code guardrail", () => {
    const blueprint = createDemoBlueprint();
    const triageStage = blueprint.stages.find((stage) => stage.id === "triage");
    if (triageStage === undefined) {
      throw new Error("Expected triage stage");
    }

    const emitted = emitTriageStage({ blueprint, stage: triageStage });
    expect(emitted.path).toBe(".maglio/stages/triage.md");
    expect(emitted.content).toContain("# Stage: triage");
    expect(emitted.content).toContain("## Inputs");
    expect(emitted.content).toContain("## Outputs");
    expect(emitted.content).toContain("## Routing");
    expect(emitted.content).toContain("When ambiguous product decision -> `spec`");
    expect(emitted.content).toContain("When well-defined task -> `plan`");
    expect(emitted.content).toContain("When question only -> end (factory run complete)");
    expect(emitted.content).toContain("## Stop Conditions");
    expect(emitted.content).toContain("Do not write production code during triage.");
  });

  it("emits spec stage as a human judgment gate requiring sign-off", () => {
    const blueprint = createDemoBlueprint();
    const specStage = blueprint.stages.find((stage) => stage.id === "spec");
    if (specStage === undefined) {
      throw new Error("Expected spec stage");
    }

    const emitted = emitSpecStage({ blueprint, stage: specStage });
    expect(emitted.path).toBe(".maglio/stages/spec.md");
    expect(emitted.content).toContain("Human gate: required");
    expect(emitted.content).toContain("validation checklist");
    expect(emitted.content).toContain("Never proceed past `spec` without human sign-off");
  });

  it("emits all stages in the starter blueprint with explicit inputs, outputs, and stop conditions", () => {
    const blueprint = createDemoBlueprint();
    const emittedFiles = emitAllStagePrompts(blueprint);

    expect(emittedFiles).toHaveLength(11);
    for (const file of emittedFiles) {
      expect(file.path).toMatch(/^\.maglio\/stages\/[a-z-]+\.md$/);
      expect(file.content).toContain("## Inputs");
      expect(file.content).toContain("## Outputs");
      expect(file.content).toContain("## Routing");
      expect(file.content).toContain("## Stop Conditions");
      expect(file.content).toContain("Fail closed: yes");
    }
  });

  it("applies profile-specific stop conditions when profileName is provided", () => {
    const blueprint = createDemoBlueprint();
    const loopStage = blueprint.stages.find((stage) => stage.id === "loop");
    if (loopStage === undefined) {
      throw new Error("Expected loop stage");
    }

    const light = emitStagePrompt(blueprint, loopStage, "light");
    const overnight = emitStagePrompt(blueprint, loopStage, "overnight");

    expect(light.content).toContain("Max iterations: 3");
    expect(overnight.content).toContain("Max iterations: 8");
    expect(overnight.content).toContain("Max duration: 90 minutes");
    expect(overnight.content).toContain("Max files changed: 25");
  });

  it("falls back to emitGenericStage for custom stage ids", () => {
    expect(getStageEmitter("custom-audit")).toBe(emitGenericStage);
  });
});
