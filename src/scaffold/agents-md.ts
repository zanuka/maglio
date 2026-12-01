import type { FactoryBlueprint } from "../schema/factory-schema.js";

export const MAGLIO_SECTION_START = "<!-- maglio:start -->";
export const MAGLIO_SECTION_END = "<!-- maglio:end -->";

export function renderAgentsFactorySection(blueprint: FactoryBlueprint, profileName: string): string {
  const profile = blueprint.profiles[profileName];
  const stops = profile?.stopConditions ?? blueprint.stopConditions;

  const stageLines = blueprint.stages.map((stage) => {
    const gate = stage.humanGate ? " (human gate)" : "";
    return `- \`${stage.id}\` -> \`${stage.prompt}\` [worker: \`${stage.worker}\`]${gate}`;
  });

  const workerLines = Object.entries(blueprint.workers).map(([key, worker]) => {
    const fresh = worker.freshSession ? ", fresh session required" : "";
    return `- \`${key}\`: role \`${worker.role}\`, model \`${worker.model}\`${fresh}`;
  });

  return [
    MAGLIO_SECTION_START,
    `## Maglio Factory Contract (${blueprint.name})`,
    "",
    `Active profile: \`${profileName}\` (${profile?.autonomy ?? "human-in-the-loop"})`,
    `Entry stage: \`${blueprint.entryStage}\``,
    "Source of truth: `.maglio/factory.yaml`",
    "",
    "### Workers",
    ...workerLines,
    "",
    "### Stages",
    ...stageLines,
    "",
    "### Safety Rails & Stop Conditions",
    `- Fail closed: ${stops.failClosed ? "yes" : "no"}`,
    `- Max iterations: ${stops.maxIterations}`,
    `- Max consecutive failures: ${stops.maxConsecutiveFailures}`,
    `- Require human approval before PR: ${profile?.requireHumanApprovalBeforePr !== false ? "yes" : "no"}`,
    `- Allow auto-merge: ${profile?.allowAutoMerge === true ? "yes" : "no"}`,
    `- Stop on: ${stops.stopOn.map((item) => `\`${item}\``).join(", ")}`,
    MAGLIO_SECTION_END
  ].join("\n");
}

export function mergeAgentsMd(existingContent: string | undefined, managedSection: string): string {
  if (existingContent === undefined) {
    return `# AGENTS.md\n\n${managedSection}\n`;
  }

  const startIndex = existingContent.indexOf(MAGLIO_SECTION_START);
  const endIndex = existingContent.indexOf(MAGLIO_SECTION_END);

  if (startIndex !== -1 && endIndex !== -1 && endIndex > startIndex) {
    const before = existingContent.slice(0, startIndex);
    const after = existingContent.slice(endIndex + MAGLIO_SECTION_END.length);
    return `${before}${managedSection}${after}`;
  }

  const trimmedEnd = existingContent.trimEnd();
  if (trimmedEnd.length === 0) {
    return `${managedSection}\n`;
  }

  return `${trimmedEnd}\n\n${managedSection}\n`;
}
