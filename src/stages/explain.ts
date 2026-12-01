import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export function emitExplainStage(context: StageEmitterContext): EmittedStageFile {
  const content = renderStageMarkdown({
    context,
    summary:
      "Produce a comprehension-first explanation, owner's manual updates, and an evidence package so humans understand and trust what was built.",
    responsibilities: [
      "Summarize what changed and why in plain language without hiding trade-offs.",
      "Update owner's manual or architecture docs when system behavior changes.",
      "Compile an evidence package detailing what was proven, what failed, and what was deferred."
    ],
    extraStopConditions: [
      "Never mark a run complete without attaching verification evidence."
    ]
  });

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content
  };
}
