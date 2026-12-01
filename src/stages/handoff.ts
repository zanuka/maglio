import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export function emitHandoffStage(context: StageEmitterContext): EmittedStageFile {
  const content = renderStageMarkdown({
    context,
    summary:
      "Package a self-contained work order that separates high-capability planning from lower-cost execution.",
    responsibilities: [
      "Assemble the approved spec, engineering plan, test plan, and target file list into a single work order.",
      "State explicit scope boundaries, coding standards, and forbidden changes.",
      "Include exact verification commands and circuit-breaker stop conditions for the execution worker."
    ],
    extraStopConditions: [
      "Do not hand off incomplete plans or missing verification commands."
    ]
  });

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content
  };
}
