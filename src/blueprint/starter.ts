import type { DetectedProject } from "../core/project.js";
import type { FactoryBlueprint } from "../schema/factory-schema.js";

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
        to: "owner-manual"
      },
      {
        id: "owner-manual",
        prompt: ".maglio/stages/owner-manual.md",
        worker: "foreman",
        humanGate: false,
        inputs: [
          { name: "review-report", required: true },
          { name: "verification-proof", path: ".maglio/artifacts/verification-proof.md", required: true },
          { name: "merge-risk-summary", path: ".maglio/artifacts/merge-risk.md", required: true }
        ],
        outputs: [
          {
            name: "owner-manual",
            path: "docs/factory-owner-manual.md",
            required: true,
            description: "Human-readable owner's manual updated for this run"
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
          { name: "merge-risk-summary", path: ".maglio/artifacts/merge-risk.md", required: true },
          { name: "owner-manual", path: "docs/factory-owner-manual.md", required: true }
        ],
        outputs: [
          {
            name: "evidence-package",
            path: ".maglio/artifacts/evidence-package.md",
            required: true,
            description: "Structured readiness evidence for PR descriptions"
          }
        ],
        to: "end"
      }
    ]
  };
}
