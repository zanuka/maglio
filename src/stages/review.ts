import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export const REVIEW_CONTRACT_REQUIRED_PHRASES = [
  "fresh session",
  "work order",
  "re-run",
  "accept/reject"
] as const;

export function emitReviewStage(context: StageEmitterContext): EmittedStageFile {
  const base = renderStageMarkdown({
    context,
    summary:
      "Independent review executed by a fresh agent that did not build the work. Keep review separate from builder/loop execution.",
    responsibilities: [
      "Start in a fresh session with no shared implementation bias from the builder or loop worker.",
      "Re-check the approved plan / work order against the verified diff and reject scope drift.",
      "Independently re-run the verification commands declared in the work order and verification-proof artifact.",
      "Write an explicit accept/reject rationale covering defects, regressions, and missing coverage before handoff."
    ],
    extraStopConditions: [
      "Do not continue if this session also performed the build or loop work.",
      "Reject handoff if plan/work-order re-check fails, verification re-run fails, or coverage is missing.",
      "Never merge planning, execution, and review into one unsupervised pass."
    ]
  });

  const contract = [
    "## Independent Review Contract",
    "",
    "1. **Fresh session required** - reviewer worker must use `freshSession: true` and must not be the builder.",
    "2. **Plan / work-order re-check** - compare the diff to the approved work order (and spec when present).",
    "3. **Independent verification re-run** - re-run declared typecheck/lint/test/smoke commands yourself.",
    "4. **Accept/reject rationale** - document pass/fail, defects, regressions, and missing coverage in the review report.",
    "",
    "Review remains a distinct stage after `verify`. Do not fold it into `loop`.",
    ""
  ].join("\n");

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content: `${base}\n${contract}`
  };
}
