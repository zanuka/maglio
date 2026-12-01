import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export function emitLoopStage(context: StageEmitterContext): EmittedStageFile {
  const content = renderStageMarkdown({
    context,
    summary:
      "Execute the packaged work order iteratively under explicit circuit breakers until all planned tests and checks pass.",
    responsibilities: [
      "Implement only the changes authorized by the work order.",
      "Run all required typecheck, lint, build, and test commands after each iteration.",
      "Record verification outputs and any discovered environment gotchas for downstream review."
    ],
    extraStopConditions: [
      "Trip the circuit breaker immediately when maxIterations or maxConsecutiveFailures is reached.",
      "Stop and escalate if the work order contradicts repository reality or requires out-of-scope changes."
    ]
  });

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content
  };
}
