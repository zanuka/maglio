import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export function emitGenericStage(context: StageEmitterContext): EmittedStageFile {
  const content = renderStageMarkdown({
    context,
    summary: `Execute custom stage '${context.stage.id}' according to its declared inputs, outputs, and stop conditions.`,
    responsibilities: [
      "Consume the declared inputs and produce the declared outputs.",
      "Respect repository standards and stop conditions before transitioning."
    ]
  });

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content
  };
}
