import {
  EVIDENCE_PACKAGE_FILE_PATH,
  EVIDENCE_PACKAGE_REQUIRED_SECTIONS,
  renderEvidencePackageTemplate
} from "../scaffold/evidence-package.js";
import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export function emitExplainStage(context: StageEmitterContext): EmittedStageFile {
  const outputPath =
    context.stage.outputs.find((item) => item.name === "evidence-package")?.path ??
    EVIDENCE_PACKAGE_FILE_PATH;

  const base = renderStageMarkdown({
    context,
    summary:
      "Produce a comprehension-first explanation and a structured evidence package so humans can trust what was built before a PR is marked ready.",
    responsibilities: [
      "Summarize what changed and why in plain language without hiding trade-offs.",
      "Confirm the owner's manual was updated for behavior changes (or explicitly note why no manual update was required).",
      `Compile \`${outputPath}\` covering attempted work, verification proof, merge-risk summary, review outcome, and deferred items.`,
      "Fail closed: do not mark the PR ready if verification-proof or merge-risk-summary is missing."
    ],
    extraStopConditions: [
      "Never mark a run or PR ready without verification-proof and merge-risk-summary.",
      "Never mark a run or PR ready without review-report and owner-manual artifacts.",
      `Write the completed evidence package to \`${outputPath}\` before ending the run.`
    ]
  });

  const contract = [
    "## Evidence Package Contract",
    "",
    "Required sections:",
    ...EVIDENCE_PACKAGE_REQUIRED_SECTIONS.map((section) => `- ${section}`),
    "",
    "### Readiness (fail closed)",
    "- Missing `verification-proof` => not ready",
    "- Missing `merge-risk-summary` => not ready",
    "- Missing `review-report` or `owner-manual` => not ready",
    "- Incomplete deferred-items section => not ready",
    "",
    "### PR attachment",
    `- Keep the package local at \`${outputPath}\` and paste the completed sections into the PR description.`,
    "- No cloud control plane is required.",
    "",
    "### Starter template",
    "```markdown",
    renderEvidencePackageTemplate(context.blueprint.name).trimEnd(),
    "```",
    ""
  ].join("\n");

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content: `${base}\n${contract}`
  };
}
