import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export function emitExplainStage(context: StageEmitterContext): EmittedStageFile {
  const content = renderStageMarkdown({
    context,
    summary:
      "Produce a comprehension-first explanation, owner's manual updates, and an evidence package so humans understand and trust what was built.",
    responsibilities: [
      "Summarize what changed and why in plain language without hiding trade-offs.",
      "Confirm the owner's manual was updated for behavior changes (or explicitly note why no manual update was required).",
      "Attach the `verification-proof` artifact (tests, smoke checks, and UI proof if applicable) to the evidence package.",
      "Compile an evidence package detailing what was proven, what failed, and what was deferred before marking a PR ready."
    ],
    extraStopConditions: [
      "Never mark a run or PR ready without attaching verification proof and the owner-manual artifact to the evidence package."
    ]
  });

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content
  };
}
