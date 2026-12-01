import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export function emitTestsStage(context: StageEmitterContext): EmittedStageFile {
  const content = renderStageMarkdown({
    context,
    summary:
      "Define explicit verification and test cases from the plan and spec before the execution loop runs.",
    responsibilities: [
      "Specify unit, integration, and regression tests covering every acceptance criterion.",
      "Name the exact test, lint, and typecheck commands the execution loop must pass.",
      "Document edge cases and failure modes that must be proven."
    ],
    extraStopConditions: [
      "Stop if no repeatable verification command exists for the planned change."
    ]
  });

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content
  };
}
