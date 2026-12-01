import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export type RiskLevel = "low" | "medium" | "high";

export const MERGE_RISK_AXES = [
  "Alignment",
  "Impact / blast radius",
  "Verification",
  "Rollback cost",
  "Error detection / observability"
] as const;

export type MergeRiskAxis = (typeof MERGE_RISK_AXES)[number];

export interface MergeRiskAxisScore {
  axis: MergeRiskAxis;
  level: RiskLevel;
  rationale: string;
}

export interface MergeRiskAssessment {
  scores: readonly MergeRiskAxisScore[];
  mitigations?: readonly string[];
}

export function computeOverallRisk(scores: readonly MergeRiskAxisScore[]): RiskLevel {
  if (scores.some((score) => score.level === "high")) {
    return "high";
  }
  if (scores.some((score) => score.level === "medium")) {
    return "medium";
  }
  return "low";
}

export function formatMergeRiskSummary(assessment: MergeRiskAssessment): string {
  const overall = computeOverallRisk(assessment.scores);
  const scoreMap = new Map<MergeRiskAxis, MergeRiskAxisScore>();
  for (const score of assessment.scores) {
    scoreMap.set(score.axis, score);
  }

  const lines: string[] = [
    "## Merge Risk Assessment",
    "",
    `**Overall Risk:** \`${overall.toUpperCase()}\``,
    "",
    "| Axis | Risk | Rationale |",
    "|------|------|-----------|"
  ];

  for (const axis of MERGE_RISK_AXES) {
    const entry = scoreMap.get(axis);
    const level = entry !== undefined ? entry.level : "high";
    const rationale = entry !== undefined ? entry.rationale : "Not assessed (fail closed)";
    lines.push(`| ${axis} | \`${level}\` | ${rationale} |`);
  }

  if (assessment.mitigations !== undefined && assessment.mitigations.length > 0) {
    lines.push("", "### Mitigations Applied Pre-PR");
    for (const mitigation of assessment.mitigations) {
      lines.push(`- ${mitigation}`);
    }
  }

  return `${lines.join("\n")}\n`;
}

export function emitMergeRiskStage(context: StageEmitterContext): EmittedStageFile {
  const base = renderStageMarkdown({
    context,
    summary:
      "Score the pending PR across 5 risk axes pre-PR so the implementer can self-mitigate gaps before handoff and reviewers can triage PRs at a glance.",
    responsibilities: [
      "Score the change as `low`, `medium`, or `high` across all 5 axes: Alignment, Impact / blast radius, Verification, Rollback cost, and Error detection / observability.",
      "Self-mitigate actionable gaps before handoff (for example, add missing tests, error logging, or rollback notes).",
      "Write a deterministic Markdown summary to the merge-risk artifact so it can be pasted directly into the PR description or evidence package."
    ],
    extraStopConditions: [
      "Overall risk is `high` if any single axis is `high`; halt and require explicit human review before merging.",
      "Fail closed: any unassessed axis defaults to `high`."
    ]
  });

  const rubric = [
    "## 5-Axis Merge Risk Rubric",
    "",
    "1. **Alignment** - Does the change match the approved spec, `STRATEGY.md`, and repo conventions?",
    "2. **Impact / blast radius** - How many modules, users, or critical paths are affected if this breaks?",
    "3. **Verification** - How strongly do automated tests, smoke checks, and proof artifacts cover the diff?",
    "4. **Rollback cost** - Can this change be reverted cleanly without data loss or migration pain?",
    "5. **Error detection / observability** - Will failures surface quickly through clear errors, logs, or alerts?",
    "",
    "## Deterministic PR Output Format",
    "",
    "```markdown",
    "## Merge Risk Assessment",
    "",
    "**Overall Risk:** `LOW | MEDIUM | HIGH`",
    "",
    "| Axis | Risk | Rationale |",
    "|------|------|-----------|",
    "| Alignment | `low` | ... |",
    "| Impact / blast radius | `low` | ... |",
    "| Verification | `low` | ... |",
    "| Rollback cost | `low` | ... |",
    "| Error detection / observability | `low` | ... |",
    "```",
    ""
  ].join("\n");

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content: `${base}\n${rubric}`
  };
}
