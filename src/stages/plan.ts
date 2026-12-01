import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export function emitPlanStage(context: StageEmitterContext): EmittedStageFile {
  const content = renderStageMarkdown({
    context,
    summary:
      "Translate a well-defined request or approved spec into an explicit engineering plan with small, verifiable steps.",
    responsibilities: [
      "Identify exact files, modules, and boundaries to create or modify.",
      "Break the work into small, ordered tasks with clear verification criteria.",
      "Call out risks, invariants, and rollback considerations before implementation begins."
    ],
    extraStopConditions: [
      "Stop and route back to `spec` if planning uncovers unresolved product ambiguity."
    ]
  });

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content
  };
}
