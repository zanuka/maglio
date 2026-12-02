export const EVIDENCE_PACKAGE_FILE_PATH = ".maglio/artifacts/evidence-package.md";

export const EVIDENCE_PACKAGE_REQUIRED_SECTIONS = [
  "Attempted work",
  "Verification proof",
  "Merge-risk summary",
  "Review outcome",
  "Deferred items"
] as const;

export const EVIDENCE_READINESS_REQUIRED_INPUTS = [
  "verification-proof",
  "merge-risk-summary",
  "review-report",
  "owner-manual"
] as const;

export function renderEvidencePackageTemplate(factoryName: string): string {
  return [
    `# Evidence Package (${factoryName})`,
    "",
    "Local readiness artifact for PR descriptions and human review.",
    "Do not mark a PR ready until every required section is complete and linked evidence exists.",
    "",
    "## Attempted work",
    "- Work order / spec links:",
    "- Summary of intended change:",
    "",
    "## Verification proof",
    "- Path: `.maglio/artifacts/verification-proof.md`",
    "- What was proven:",
    "- What failed:",
    "",
    "## Merge-risk summary",
    "- Path: `.maglio/artifacts/merge-risk.md`",
    "- Overall risk:",
    "- Mitigations applied:",
    "",
    "## Review outcome",
    "- Fresh-session review report:",
    "- Accept / reject:",
    "- Defects or missing coverage:",
    "",
    "## Deferred items",
    "- Known gaps / follow-ups:",
    "",
    "## PR-ready checklist",
    "- [ ] verification-proof attached",
    "- [ ] merge-risk-summary attached",
    "- [ ] review outcome recorded",
    "- [ ] owner-manual updated (or explicitly N/A with rationale)",
    "- [ ] deferred items listed",
    "",
    "Copy the completed sections into the PR description. Keep this file version-controlled and local.",
    ""
  ].join("\n");
}
