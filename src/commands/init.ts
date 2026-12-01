import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { stringify as stringifyYaml } from "yaml";
import { createDryRunRecorder, type DryRunPlan } from "../core/dry-run.js";
import { MaglioError } from "../core/errors.js";
import { detectProject, type DetectedProject } from "../core/project.js";
import type { FactoryBlueprint } from "../schema/factory-schema.js";
import { emitStagePrompt } from "../stages/registry.js";

export interface InitOptions {
  cwd: string;
  dryRun?: boolean;
  force?: boolean;
}

export interface InitResult {
  project: DetectedProject;
  blueprintPath: string;
  dryRun: boolean;
  plan: DryRunPlan;
  formattedPlan: string;
}

export function createStarterBlueprint(project: DetectedProject): FactoryBlueprint {
  return {
    version: 1,
    name: `${project.name}-factory`,
    description: `Local agentic software factory for ${project.name} (${project.stack})`,
    defaultProfile: "light",
    entryStage: "triage",
    workers: {
      foreman: {
        role: "foreman",
        model: "claude-opus",
        freshSession: false,
        description: "Plans work, writes specs, and prepares work orders"
      },
      builder: {
        role: "builder",
        model: "claude-sonnet",
        freshSession: false,
        description: "Implements tasks and runs tests under circuit breakers"
      },
      reviewer: {
        role: "reviewer",
        model: "claude-opus",
        freshSession: true,
        description: "Independent fresh-session agent that grades changes against the plan and tests"
      }
    },
    profiles: {
      light: {
        autonomy: "human-in-the-loop",
        requireHumanApprovalBeforePr: true,
        allowAutoMerge: false,
        stopConditions: {
          maxIterations: 3,
          maxConsecutiveFailures: 2,
          failClosed: true,
          stopOn: ["missing-spec", "failing-tests", "unclear-autonomy-limit"]
        }
      },
      overnight: {
        autonomy: "overnight",
        requireHumanApprovalBeforePr: true,
        allowAutoMerge: false,
        stopConditions: {
          maxIterations: 8,
          maxConsecutiveFailures: 3,
          maxDurationMinutes: 90,
          maxFilesChanged: 25,
          failClosed: true,
          stopOn: ["missing-spec", "failing-tests", "high-merge-risk", "unclear-autonomy-limit"]
        }
      }
    },
    stopConditions: {
      maxIterations: 5,
      maxConsecutiveFailures: 2,
      failClosed: true,
      stopOn: ["missing-spec", "failing-tests", "unclear-autonomy-limit"]
    },
    stages: [
      {
        id: "triage",
        prompt: ".maglio/stages/triage.md",
        worker: "foreman",
        humanGate: false,
        inputs: [{ name: "request", description: "Incoming issue, brief, or task", required: true }],
        outputs: [{ name: "triage-decision", required: true }],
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
        inputs: [{ name: "triage-decision", required: true }],
        outputs: [{ name: "spec-doc", path: ".maglio/artifacts/spec.md", required: true }],
        to: "plan"
      },
      {
        id: "plan",
        prompt: ".maglio/stages/plan.md",
        worker: "foreman",
        humanGate: false,
        inputs: [{ name: "spec-doc", required: false }],
        outputs: [{ name: "engineering-plan", path: ".maglio/artifacts/plan.md", required: true }],
        to: "tests"
      },
      {
        id: "tests",
        prompt: ".maglio/stages/tests.md",
        worker: "foreman",
        humanGate: false,
        inputs: [{ name: "engineering-plan", required: true }],
        outputs: [{ name: "test-plan", path: ".maglio/artifacts/test-plan.md", required: true }],
        to: "handoff"
      },
      {
        id: "handoff",
        prompt: ".maglio/stages/handoff.md",
        worker: "foreman",
        humanGate: false,
        inputs: [
          { name: "engineering-plan", required: true },
          { name: "test-plan", required: true }
        ],
        outputs: [{ name: "work-order", path: ".maglio/artifacts/work-order.md", required: true }],
        to: "loop"
      },
      {
        id: "loop",
        prompt: ".maglio/stages/loop.md",
        worker: "builder",
        humanGate: false,
        inputs: [{ name: "work-order", required: true }],
        outputs: [{ name: "verified-diff", required: true }],
        to: "verify"
      },
      {
        id: "verify",
        prompt: ".maglio/stages/verify.md",
        worker: "builder",
        humanGate: false,
        inputs: [
          { name: "work-order", required: true },
          { name: "verified-diff", required: true }
        ],
        outputs: [
          {
            name: "verification-proof",
            path: ".maglio/artifacts/verification-proof.md",
            required: true
          }
        ],
        to: "review"
      },
      {
        id: "review",
        prompt: ".maglio/stages/review.md",
        worker: "reviewer",
        humanGate: false,
        inputs: [
          { name: "work-order", required: true },
          { name: "verified-diff", required: true },
          { name: "verification-proof", path: ".maglio/artifacts/verification-proof.md", required: true }
        ],
        outputs: [{ name: "review-report", required: true }],
        to: "merge-risk"
      },
      {
        id: "merge-risk",
        prompt: ".maglio/stages/merge-risk.md",
        worker: "reviewer",
        humanGate: false,
        inputs: [
          { name: "review-report", required: true },
          { name: "verification-proof", path: ".maglio/artifacts/verification-proof.md", required: true }
        ],
        outputs: [
          {
            name: "merge-risk-summary",
            path: ".maglio/artifacts/merge-risk.md",
            required: true
          }
        ],
        to: "explain"
      },
      {
        id: "explain",
        prompt: ".maglio/stages/explain.md",
        worker: "foreman",
        humanGate: false,
        inputs: [
          { name: "review-report", required: true },
          { name: "verification-proof", path: ".maglio/artifacts/verification-proof.md", required: true },
          { name: "merge-risk-summary", path: ".maglio/artifacts/merge-risk.md", required: true }
        ],
        outputs: [{ name: "evidence-package", required: true }],
        to: "end"
      }
    ]
  };
}

export function runInit(options: InitOptions): InitResult {
  const dryRun = options.dryRun ?? false;
  const force = options.force ?? false;
  const project = detectProject(options.cwd);
  const blueprintRelPath = ".maglio/factory.yaml";
  const blueprintPath = path.join(project.rootDir, blueprintRelPath);
  const blueprintExists = existsSync(blueprintPath);

  if (blueprintExists && !force) {
    throw new MaglioError({
      code: "BLUEPRINT_EXISTS",
      kind: "user",
      message: `${blueprintRelPath} already exists in ${project.rootDir}.`,
      nextAction: "Re-run `maglio init --force` to overwrite it, or edit .maglio/factory.yaml directly."
    });
  }

  const blueprint = createStarterBlueprint(project);
  const recorder = createDryRunRecorder("maglio init");

  recorder.record({
    operation: blueprintExists ? "update" : "create",
    target: blueprintRelPath,
    reason: `starter blueprint (${project.stack})`
  });

  const stageFiles: Array<{ relPath: string; absPath: string; content: string; write: boolean }> = [];

  for (const stage of blueprint.stages) {
    const absPath = path.join(project.rootDir, stage.prompt);
    const exists = existsSync(absPath);

    if (exists && !force) {
      recorder.record({
        operation: "skip",
        target: stage.prompt,
        reason: "already exists"
      });
      stageFiles.push({
        relPath: stage.prompt,
        absPath,
        content: "",
        write: false
      });
    } else {
      recorder.record({
        operation: exists ? "update" : "create",
        target: stage.prompt,
        reason: `starter prompt for stage '${stage.id}'`
      });
      stageFiles.push({
        relPath: stage.prompt,
        absPath,
        content: emitStagePrompt(blueprint, stage).content,
        write: true
      });
    }
  }

  const plan = recorder.plan();
  const formattedPlan = recorder.format();

  if (!dryRun) {
    mkdirSync(path.dirname(blueprintPath), { recursive: true });
    writeFileSync(blueprintPath, stringifyYaml(blueprint), "utf8");

    for (const file of stageFiles) {
      if (file.write) {
        mkdirSync(path.dirname(file.absPath), { recursive: true });
        writeFileSync(file.absPath, file.content, "utf8");
      }
    }
  }

  return {
    project,
    blueprintPath,
    dryRun,
    plan,
    formattedPlan
  };
}
