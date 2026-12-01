import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export function emitTriageStage(context: StageEmitterContext): EmittedStageFile {
  const content = renderStageMarkdown({
    context,
    summary:
      "Classify incoming work before any code is written so ambiguous product decisions are gated by a human instead of guessed by an agent.",
    responsibilities: [
      "Inspect the incoming request, repository context, and acceptance criteria.",
      "Route well-defined engineering tasks directly to planning (`plan` / `loop`).",
      "Route ambiguous product or architecture decisions to the `spec` human judgment gate.",
      "Answer question-only requests directly without modifying code and terminate at `end`."
    ],
    extraStopConditions: [
      "Do not write production code during triage.",
      "Escalate to `spec` whenever product intent or acceptance criteria are ambiguous."
    ]
  });

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content
  };
}
