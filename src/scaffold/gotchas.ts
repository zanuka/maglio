export const GOTCHAS_FILE_PATH = ".maglio/gotchas.md";

export function renderGotchasTemplate(projectName: string): string {
  return [
    `# Verification Gotchas (${projectName})`,
    "",
    "Record environment, test, build, or tooling quirks discovered during factory runs so future agents do not hit them repeatedly.",
    "",
    "## Gotchas",
    "",
    "### Example: Document real quirks here",
    "- **Symptom:** Describe what failed or behaved unexpectedly.",
    "- **Root cause:** Note the underlying environment, fixture, or tooling reason.",
    "- **Workaround / fix:** State the exact command, flag, or setup step that resolves it.",
    ""
  ].join("\n");
}
