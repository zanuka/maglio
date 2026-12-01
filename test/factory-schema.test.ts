import { describe, expect, it } from "vitest";
import { MaglioError, isMaglioError } from "../src/core/errors.js";
import { exportFactoryJsonSchema } from "../src/schema/json-schema.js";
import { parseFactoryBlueprint, parseFactoryYaml } from "../src/schema/parse.js";

function createValidBlueprint() {
  return {
    version: 1 as const,
    name: "web-app-factory",
    description: "Default local production line",
    defaultProfile: "light",
    entryStage: "triage",
    workers: {
      foreman: {
        role: "foreman" as const,
        model: "claude-opus"
      },
      builder: {
        role: "builder" as const,
        model: "claude-sonnet"
      },
      reviewer: {
        role: "reviewer" as const,
        model: "claude-opus",
        freshSession: true
      }
    },
    profiles: {
      light: {
        autonomy: "human-in-the-loop" as const,
        requireHumanApprovalBeforePr: true,
        allowAutoMerge: false,
        stopConditions: {
          maxIterations: 3,
          maxConsecutiveFailures: 2,
          failClosed: true,
          stopOn: ["missing-spec", "failing-tests"]
        }
      },
      overnight: {
        autonomy: "overnight" as const,
        requireHumanApprovalBeforePr: true,
        allowAutoMerge: false,
        stopConditions: {
          maxIterations: 8,
          maxConsecutiveFailures: 3,
          maxDurationMinutes: 90,
          maxFilesChanged: 25,
          failClosed: true,
          stopOn: ["missing-spec", "failing-tests", "high-merge-risk"]
        }
      }
    },
    stopConditions: {
      maxIterations: 5,
      maxConsecutiveFailures: 2,
      failClosed: true,
      stopOn: ["unclear-autonomy-limit", "failing-tests"]
    },
    stages: [
      {
        id: "triage",
        prompt: ".maglio/stages/triage.md",
        worker: "foreman",
        inputs: [{ name: "request", description: "Incoming issue or task" }],
        outputs: [{ name: "triage-decision" }],
        to: [
          { to: "spec", when: "ambiguous product decision" },
          { to: "plan", when: "well-defined task" },
          { to: "end", when: "question only" }
        ]
      },
      {
        id: "spec",
        prompt: ".maglio/stages/spec.md",
        worker: "foreman",
        humanGate: true,
        inputs: [{ name: "triage-decision" }],
        outputs: [{ name: "spec-doc", path: ".maglio/artifacts/spec.md" }],
        to: "plan"
      },
      {
        id: "plan",
        prompt: ".maglio/stages/plan.md",
        worker: "foreman",
        inputs: [{ name: "spec-doc", required: false }],
        outputs: [{ name: "work-order", path: ".maglio/artifacts/work-order.md" }],
        to: "loop"
      },
      {
        id: "loop",
        prompt: ".maglio/stages/loop.md",
        worker: "builder",
        inputs: [{ name: "work-order" }],
        outputs: [{ name: "code-diff" }],
        to: "review"
      },
      {
        id: "review",
        prompt: ".maglio/stages/review.md",
        worker: "reviewer",
        inputs: [{ name: "work-order" }, { name: "code-diff" }],
        outputs: [{ name: "review-report" }],
        to: "end"
      }
    ]
  };
}

describe("factory blueprint schema", () => {
  it("parses a valid blueprint with conditional routing and profiles", () => {
    const parsed = parseFactoryBlueprint(createValidBlueprint());

    expect(parsed.name).toBe("web-app-factory");
    expect(parsed.defaultProfile).toBe("light");
    expect(parsed.profiles["overnight"]?.autonomy).toBe("overnight");
    expect(parsed.stages).toHaveLength(5);
    expect(parsed.stages[1]?.humanGate).toBe(true);
    expect(Array.isArray(parsed.stages[0]?.to)).toBe(true);
  });

  it("parses valid YAML content into a typed blueprint", () => {
    const yaml = `
version: 1
name: cli-factory
defaultProfile: light
entryStage: plan
workers:
  foreman:
    role: foreman
    model: claude-opus
  reviewer:
    role: reviewer
    model: claude-opus
    freshSession: true
profiles:
  light:
    autonomy: human-in-the-loop
    stopConditions:
      maxIterations: 3
      maxConsecutiveFailures: 2
      stopOn:
        - failing-tests
stopConditions:
  maxIterations: 5
  maxConsecutiveFailures: 2
  stopOn:
    - failing-tests
stages:
  - id: plan
    prompt: .maglio/stages/plan.md
    worker: foreman
    outputs:
      - name: plan
    to: review
  - id: review
    prompt: .maglio/stages/review.md
    worker: reviewer
    inputs:
      - name: plan
    to: end
`;

    const parsed = parseFactoryYaml(yaml);
    expect(parsed.name).toBe("cli-factory");
    expect(parsed.stopConditions.failClosed).toBe(true);
    expect(parsed.profiles["light"]?.allowAutoMerge).toBe(false);
  });

  it("rejects blueprints with missing stopConditions", () => {
    const invalid = createValidBlueprint();
    const withoutStopConditions = { ...invalid, stopConditions: undefined };

    let caught: unknown;
    try {
      parseFactoryBlueprint(withoutStopConditions);
    } catch (error: unknown) {
      caught = error;
    }

    expect(isMaglioError(caught)).toBe(true);
    const maglioError = caught as MaglioError;
    expect(maglioError.code).toBe("INVALID_BLUEPRINT");
    expect(maglioError.details.some((d) => d.startsWith("stopConditions"))).toBe(true);
    expect(maglioError.nextAction).toContain("maglio doctor");
  });

  it("rejects blueprints with empty stopOn list", () => {
    const invalid = createValidBlueprint();
    invalid.stopConditions.stopOn = [];

    expect(() => parseFactoryBlueprint(invalid)).toThrowError(MaglioError);
  });

  it("rejects conditional transitions targeting an unknown stage", () => {
    const invalid = createValidBlueprint();
    const triage = invalid.stages[0];
    if (triage === undefined) {
      throw new Error("Expected triage stage");
    }
    triage.to = [{ to: "nonexistent", when: "always" }];

    let caught: unknown;
    try {
      parseFactoryBlueprint(invalid);
    } catch (error: unknown) {
      caught = error;
    }

    expect(isMaglioError(caught)).toBe(true);
    const maglioError = caught as MaglioError;
    expect(maglioError.details).toContain(
      "stages.0.to.0.to: Stage 'triage' conditional branch transitions to unknown stage 'nonexistent'"
    );
  });

  it("rejects reviewer workers that do not enforce a fresh session", () => {
    const invalid = createValidBlueprint();
    invalid.workers.reviewer.freshSession = false;

    let caught: unknown;
    try {
      parseFactoryBlueprint(invalid);
    } catch (error: unknown) {
      caught = error;
    }

    expect(isMaglioError(caught)).toBe(true);
    const maglioError = caught as MaglioError;
    expect(maglioError.details.some((d) => d.includes("workers.reviewer.freshSession"))).toBe(true);
  });

  it("rejects unknown entryStage, defaultProfile, and stage worker references", () => {
    const invalid = createValidBlueprint();
    invalid.entryStage = "missing-entry";
    invalid.defaultProfile = "missing-profile";
    const triage = invalid.stages[0];
    if (triage === undefined) {
      throw new Error("Expected triage stage");
    }
    triage.worker = "missing-worker";

    let caught: unknown;
    try {
      parseFactoryBlueprint(invalid);
    } catch (error: unknown) {
      caught = error;
    }

    expect(isMaglioError(caught)).toBe(true);
    const maglioError = caught as MaglioError;
    expect(maglioError.details.some((d) => d.startsWith("entryStage:"))).toBe(true);
    expect(maglioError.details.some((d) => d.startsWith("defaultProfile:"))).toBe(true);
    expect(maglioError.details.some((d) => d.startsWith("stages.0.worker:"))).toBe(true);
  });

  it("wraps YAML syntax errors in an actionable MaglioError", () => {
    let caught: unknown;
    try {
      parseFactoryYaml("version: 1\nstages: [unclosed");
    } catch (error: unknown) {
      caught = error;
    }

    expect(isMaglioError(caught)).toBe(true);
    const maglioError = caught as MaglioError;
    expect(maglioError.code).toBe("INVALID_YAML");
    expect(maglioError.nextAction).toContain("YAML syntax error");
  });

  it("exports a JSON Schema for editor autocomplete and validation", () => {
    const jsonSchema = exportFactoryJsonSchema();

    expect(jsonSchema["title"]).toBe("Maglio Factory Blueprint");
    expect(jsonSchema["$schema"]).toBe("https://json-schema.org/draft/2020-12/schema");
    expect(jsonSchema["type"]).toBe("object");
    const properties = jsonSchema["properties"] as Record<string, unknown>;
    expect(properties).toHaveProperty("stages");
    expect(properties).toHaveProperty("profiles");
    expect(properties).toHaveProperty("workers");
    expect(properties).toHaveProperty("stopConditions");
  });
});
