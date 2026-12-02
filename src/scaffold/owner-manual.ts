export const OWNER_MANUAL_FILE_PATH = "docs/factory-owner-manual.md";

export function renderOwnerManualTemplate(projectName: string): string {
  return [
    `# Owner's Manual (${projectName})`,
    "",
    "Human-readable operating notes for this repository.",
    "Factory runs should update Maglio-managed sections below when behavior changes.",
    "Preserve any human-authored notes outside those sections.",
    "",
    "## Maglio-managed",
    "",
    "### What changed",
    "- None yet.",
    "",
    "### Invariants",
    "- Factory stop conditions fail closed when autonomy limits are unclear.",
    "- Independent review runs in a fresh session that did not build the work.",
    "",
    "### How to verify",
    "- `maglio doctor`",
    "- Project typecheck, lint, and test commands defined in the work order.",
    "",
    "### Risks & deferred work",
    "- None yet.",
    "",
    "## Human notes",
    "",
    "Add team-specific operational context here. Scaffold will not overwrite this section when using create-only updates.",
    ""
  ].join("\n");
}
