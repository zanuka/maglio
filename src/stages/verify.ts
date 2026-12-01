import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export function emitVerifyStage(context: StageEmitterContext): EmittedStageFile {
  const base = renderStageMarkdown({
    context,
    summary:
      "Execute repo-specific verification checks, capture concrete proof artifacts, and record discovered environment or test quirks in `.maglio/gotchas.md`.",
    responsibilities: [
      "Read `.maglio/gotchas.md` before running checks so known environment and test quirks are handled upfront.",
      "Run unit and integration test suites, typecheck, and lint commands and capture pass/fail outputs.",
      "Run CLI or API smoke checks against realistic inputs and record exit codes or response summaries.",
      "Capture UI, browser, or DevTools proof (screenshots, console/network logs, or walkthroughs) when UI behavior changed.",
      "Append any newly discovered environment or test quirks to `.maglio/gotchas.md` under `## Gotchas`.",
      "Write the structured verification proof artifact so downstream `review` and `explain` stages can attach it to the evidence package."
    ],
    extraStopConditions: [
      "Do not mark verification complete without concrete proof artifacts for every changed surface.",
      "Stop and return to `loop` if any required check fails or cannot be reproduced cleanly."
    ]
  });

  const templates = [
    "## Verification Proof Templates",
    "",
    "### 1. Unit & Integration Tests",
    "- Command(s) run:",
    "- Result summary (passed / failed / skipped):",
    "",
    "### 2. CLI / API Smoke Checks",
    "- Invocation(s) or endpoint(s) tested:",
    "- Observed output / status code:",
    "",
    "### 3. UI / Browser / DevTools Proof (when applicable)",
    "- Route or flow verified:",
    "- Artifacts attached (screenshots, console logs, network traces, walkthrough):",
    "",
    "## Gotchas Feedback Loop",
    "- Check `.maglio/gotchas.md` before troubleshooting.",
    "- Record new environment, fixture, or test quirks under `## Gotchas` in `.maglio/gotchas.md` with symptom, root cause, and workaround.",
    ""
  ].join("\n");

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content: `${base}\n${templates}`
  };
}
