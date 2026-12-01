import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export function emitReviewStage(context: StageEmitterContext): EmittedStageFile {
  const content = renderStageMarkdown({
    context,
    summary:
      "Independent review executed by a fresh agent that did not build the work, grading the diff against the original plan and re-running verification.",
    responsibilities: [
      "Start in a fresh session with no shared implementation bias from the builder.",
      "Compare the diff against the approved spec, work order, and repository standards.",
      "Re-run tests and checks independently and report defects, regressions, or missing coverage."
    ],
    extraStopConditions: [
      "Reject handoff if tests fail, requirements are unmet, or the diff introduces unverified behavior."
    ]
  });

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content
  };
}
