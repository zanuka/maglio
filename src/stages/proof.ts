import type { StageConfig } from "../schema/factory-schema.js";
import {
  PROOF_DEMO_FILE_PATH,
  renderProofDemoTemplate
} from "../scaffold/proof-demo.js";
import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export const PROOF_DEMO_DEFAULT_PATH = PROOF_DEMO_FILE_PATH;

export const PROOF_CONTRACT_REQUIRED_PHRASES = [
  "browser walkthrough",
  "screenshot",
  "cli demo",
  "do not fold",
  "proof-demo"
] as const;

export function createProofStageConfig(options?: {
  to?: string;
}): StageConfig {
  return {
    id: "proof",
    prompt: ".maglio/stages/proof.md",
    worker: "builder",
    humanGate: false,
    inputs: [
      { name: "work-order", required: true },
      {
        name: "verification-proof",
        path: ".maglio/artifacts/verification-proof.md",
        required: true
      }
    ],
    outputs: [
      {
        name: "proof-demo",
        path: PROOF_DEMO_DEFAULT_PATH,
        required: true,
        description: "Local browser/CLI demo walkthrough for reviewers"
      }
    ],
    to: options?.to ?? "review",
    stopConditions: {
      failClosed: true,
      stopOn: ["missing-demo-artifact", "unreproducible-walkthrough"]
    }
  };
}

export function insertProofStage(stages: readonly StageConfig[]): StageConfig[] {
  if (stages.some((stage) => stage.id === "proof")) {
    return stages.map((stage) => ({ ...stage }));
  }

  const verifyIndex = stages.findIndex((stage) => stage.id === "verify");
  if (verifyIndex < 0) {
    return [...stages, createProofStageConfig()];
  }

  const next = stages.map((stage) => ({ ...stage }));
  const verify = next[verifyIndex];
  if (verify === undefined) {
    return next;
  }

  const previousTarget = typeof verify.to === "string" ? verify.to : "review";
  verify.to = "proof";

  const review = next.find((stage) => stage.id === "review");
  if (review !== undefined && !review.inputs.some((input) => input.name === "proof-demo")) {
    review.inputs = [
      ...review.inputs,
      {
        name: "proof-demo",
        path: PROOF_DEMO_DEFAULT_PATH,
        required: false,
        description: "Optional local demo package when UI/CLI walkthrough proof was captured"
      }
    ];
  }

  const proof = createProofStageConfig({ to: previousTarget });
  next.splice(verifyIndex + 1, 0, proof);
  return next;
}

export function emitProofStage(context: StageEmitterContext): EmittedStageFile {
  const outputPath =
    context.stage.outputs.find((item) => item.name === "proof-demo")?.path ??
    PROOF_DEMO_DEFAULT_PATH;

  const base = renderStageMarkdown({
    context,
    summary:
      "Produce a local, reviewable demo/proof artifact (browser walkthrough, screenshots/logs, or CLI recording) without cloud services.",
    responsibilities: [
      `Write \`${outputPath}\` with enough detail for a fresh reviewer to re-run the demo.`,
      "Choose the applicable template: browser walkthrough, screenshot/log capture, or CLI demo recording.",
      "Keep this stage separate from loop execution and from automated verify checks.",
      "Prefer local artifacts under `.maglio/artifacts/`; do not require a hosted recording service."
    ],
    extraStopConditions: [
      "Do not fold demo capture into the builder loop.",
      "Do not treat automated verification-proof alone as a substitute when UI or operator-facing behavior changed.",
      `Do not continue without writing \`${outputPath}\` when this stage is in the graph.`,
      "Stop if the walkthrough cannot be reproduced locally."
    ]
  });

  const templates = [
    "## Proof / Demo Stage Contract",
    "",
    "This stage is optional and pluggable.",
    "Recipes for UI-heavy stacks may insert it between `verify` and `review`.",
    "CLI/library factories may omit it entirely.",
    "",
    "### Browser walkthrough",
    "- Document the entry URL/route and ordered steps a reviewer can follow locally.",
    "- Capture expected UI state after each critical step.",
    "- Note environment assumptions (seed data, feature flags, auth).",
    "",
    "### Screenshot / log capture",
    "- Store screenshots or console/network excerpts under `.maglio/artifacts/`.",
    "- Link those paths from the proof-demo package.",
    "- Describe what a broken state looks like so reviewers can compare.",
    "",
    "### CLI demo recording",
    "- List exact commands, expected exit codes, and key stdout/stderr.",
    "- Attach a local transcript or recording path when useful (asciinema, `script`, or plain logs).",
    "- Keep capture local-first; no cloud control plane is required.",
    "",
    "### Starter template",
    "```markdown",
    renderProofDemoTemplate(context.blueprint.name).trimEnd(),
    "```",
    ""
  ].join("\n");

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content: `${base}\n${templates}`
  };
}
