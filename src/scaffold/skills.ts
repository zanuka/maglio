import type { FactoryBlueprint, StageConfig } from "../schema/factory-schema.js";

export type HarnessTarget = "cursor" | "claude";

export interface EmittedSkillFile {
  path: string;
  content: string;
  harness: HarnessTarget;
}

function renderFactoryOverviewBody(blueprint: FactoryBlueprint, profileName: string): string {
  const profile = blueprint.profiles[profileName];
  const stageList = blueprint.stages.map((stage) => `- \`${stage.id}\`: \`${stage.prompt}\``);

  return [
    `# Maglio Factory: ${blueprint.name}`,
    "",
    `Run the local production line defined in \`.maglio/factory.yaml\` using profile \`${profileName}\` (${profile?.autonomy ?? "human-in-the-loop"}).`,
    "",
    "## Entry Point",
    `- Start at stage \`${blueprint.entryStage}\`.`,
    "- Follow each stage's prompt, inputs, outputs, routing, and stop conditions.",
    "- Stop and escalate to a human whenever a human gate or stop condition is triggered.",
    "",
    "## Stages",
    ...stageList,
    ""
  ].join("\n");
}

function renderStageSkillBody(blueprint: FactoryBlueprint, stage: StageConfig, profileName: string): string {
  const worker = blueprint.workers[stage.worker];
  return [
    `# Maglio Stage: ${stage.id}`,
    "",
    `Execute stage \`${stage.id}\` of factory \`${blueprint.name}\` (profile: \`${profileName}\`).`,
    "",
    "## Instructions",
    `- Read and follow \`${stage.prompt}\` as the authoritative stage contract.`,
    `- Worker role: \`${stage.worker}\`${worker !== undefined ? ` (${worker.role}, model: \`${worker.model}\`)` : ""}.`,
    `- Human gate: ${stage.humanGate ? "required - pause for human approval before transitioning" : "not required"}.`,
    "- Respect all stop conditions in `.maglio/factory.yaml` and fail closed when limits are unclear.",
    ""
  ].join("\n");
}

export function emitSkillsForBlueprint(
  blueprint: FactoryBlueprint,
  profileName: string,
  harnesses: readonly HarnessTarget[] = ["cursor", "claude"]
): EmittedSkillFile[] {
  const files: EmittedSkillFile[] = [];

  for (const harness of harnesses) {
    if (harness === "cursor") {
      files.push({
        harness: "cursor",
        path: ".cursor/skills/maglio-factory/SKILL.md",
        content: [
          "---",
          "name: maglio-factory",
          `description: Run the ${blueprint.name} local factory (${profileName} profile) from .maglio/factory.yaml`,
          "---",
          "",
          renderFactoryOverviewBody(blueprint, profileName)
        ].join("\n")
      });

      for (const stage of blueprint.stages) {
        files.push({
          harness: "cursor",
          path: `.cursor/skills/maglio-${stage.id}/SKILL.md`,
          content: [
            "---",
            `name: maglio-${stage.id}`,
            `description: Run the '${stage.id}' stage of ${blueprint.name} (${profileName} profile)`,
            "---",
            "",
            renderStageSkillBody(blueprint, stage, profileName)
          ].join("\n")
        });
      }
    }

    if (harness === "claude") {
      files.push({
        harness: "claude",
        path: ".claude/commands/maglio-factory.md",
        content: renderFactoryOverviewBody(blueprint, profileName)
      });

      for (const stage of blueprint.stages) {
        files.push({
          harness: "claude",
          path: `.claude/commands/maglio-${stage.id}.md`,
          content: renderStageSkillBody(blueprint, stage, profileName)
        });
      }
    }
  }

  return files;
}
