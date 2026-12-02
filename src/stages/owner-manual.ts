import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export const OWNER_MANUAL_DEFAULT_PATH = "docs/factory-owner-manual.md";

export function emitOwnerManualStage(context: StageEmitterContext): EmittedStageFile {
  const outputPath =
    context.stage.outputs.find((item) => item.name === "owner-manual")?.path ??
    OWNER_MANUAL_DEFAULT_PATH;

  const base = renderStageMarkdown({
    context,
    summary:
      "Create or update the project's human-readable owner's manual so operators understand behavior changes, invariants, and how to verify them after a factory run.",
    responsibilities: [
      `Read the existing owner's manual at \`${outputPath}\` when present; update it in place instead of rewriting unrelated sections.`,
      "Document behavior changes introduced by this run in plain language.",
      "Record invariants, operational assumptions, and failure modes that humans must know.",
      "State how to verify each documented behavior (commands, checks, or manual steps).",
      "Cite verification-proof, review-report, and merge-risk-summary evidence; do not invent behavior the evidence does not support."
    ],
    extraStopConditions: [
      "Stop if required evidence inputs are missing.",
      "Never overwrite unrelated owner's manual sections or non-Maglio docs.",
      `Write the updated manual to \`${outputPath}\` before transitioning.`
    ]
  });

  const guide = [
    "## Owner's Manual Update Guide",
    "",
    "Update only Maglio-managed comprehension sections for this change.",
    "Preserve human-authored content outside those sections.",
    "",
    "### Required sections to refresh",
    "1. **What changed** - plain-language summary of behavior changes.",
    "2. **Invariants** - rules that must remain true after this change.",
    "3. **How to verify** - exact commands or checks operators can re-run.",
    "4. **Risks & deferred work** - gaps called out by review or merge-risk.",
    "",
    "### Output",
    `- Path: \`${outputPath}\``,
    "- Keep the file local, reviewable, and version-controlled.",
    ""
  ].join("\n");

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content: `${base}\n${guide}`
  };
}
