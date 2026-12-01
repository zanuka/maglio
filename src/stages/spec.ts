import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export function emitSpecStage(context: StageEmitterContext): EmittedStageFile {
  const content = renderStageMarkdown({
    context,
    summary:
      "Human judgment gate that resolves product, UX, and scope ambiguity through interactive Q&A and produces a committed spec and validation checklist.",
    responsibilities: [
      "Ask focused, high-leverage questions to resolve every ambiguity identified during triage.",
      "Record explicit decisions, non-goals, edge cases, and acceptance criteria in the spec artifact.",
      "Produce a concrete validation checklist that downstream `tests` and `review` stages can grade against.",
      "Wait for explicit human approval before transitioning to `plan`."
    ],
    extraStopConditions: [
      "Never proceed past `spec` without human sign-off on open product decisions."
    ]
  });

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content
  };
}
