import {
  TERMINAL_STAGE_ID,
  type FactoryBlueprint,
  type StageConfig,
  type StopConditions
} from "../schema/factory-schema.js";

export interface StageEmitterContext {
  blueprint: FactoryBlueprint;
  stage: StageConfig;
  profileName?: string;
}

export interface EmittedStageFile {
  stageId: string;
  path: string;
  content: string;
}

export type StageEmitter = (context: StageEmitterContext) => EmittedStageFile;

export interface StageDocumentOptions {
  context: StageEmitterContext;
  summary: string;
  responsibilities: readonly string[];
  extraStopConditions?: readonly string[];
}

function resolveStopConditions(context: StageEmitterContext): StopConditions {
  const profileKey = context.profileName ?? context.blueprint.defaultProfile;
  const profileStops = context.blueprint.profiles[profileKey]?.stopConditions;
  const base = profileStops ?? context.blueprint.stopConditions;
  const overrides = context.stage.stopConditions;

  if (overrides === undefined) {
    return base;
  }

  return {
    maxIterations: overrides.maxIterations ?? base.maxIterations,
    maxConsecutiveFailures: overrides.maxConsecutiveFailures ?? base.maxConsecutiveFailures,
    maxDurationMinutes: overrides.maxDurationMinutes ?? base.maxDurationMinutes,
    maxFilesChanged: overrides.maxFilesChanged ?? base.maxFilesChanged,
    failClosed: overrides.failClosed ?? base.failClosed,
    stopOn: overrides.stopOn ?? base.stopOn
  };
}

function renderRouting(stage: StageConfig): string[] {
  if (typeof stage.to === "string") {
    const target = stage.to === TERMINAL_STAGE_ID ? "end (factory run complete)" : `\`${stage.to}\``;
    return [`- Next stage: ${target}`];
  }

  return stage.to.map((branch) => {
    const target = branch.to === TERMINAL_STAGE_ID ? "end (factory run complete)" : `\`${branch.to}\``;
    const when = branch.when !== undefined ? `When ${branch.when}` : "Otherwise";
    return `- ${when} -> ${target}`;
  });
}

export function renderStageMarkdown(options: StageDocumentOptions): string {
  const { context, summary, responsibilities, extraStopConditions = [] } = options;
  const { blueprint, stage } = context;
  const worker = blueprint.workers[stage.worker];
  const stops = resolveStopConditions(context);

  const inputLines =
    stage.inputs.length > 0
      ? stage.inputs.map((item) => {
          const req = item.required ? "required" : "optional";
          const loc = item.path !== undefined ? ` (\`${item.path}\`)` : "";
          const desc = item.description !== undefined ? ` - ${item.description}` : "";
          return `- \`${item.name}\` [${req}]${loc}${desc}`;
        })
      : ["- None"];

  const outputLines =
    stage.outputs.length > 0
      ? stage.outputs.map((item) => {
          const loc = item.path !== undefined ? ` -> \`${item.path}\`` : "";
          const desc = item.description !== undefined ? ` - ${item.description}` : "";
          return `- \`${item.name}\`${loc}${desc}`;
        })
      : ["- None"];

  const stopLines: string[] = [
    `- Max iterations: ${stops.maxIterations}`,
    `- Max consecutive failures: ${stops.maxConsecutiveFailures}`,
    `- Fail closed: ${stops.failClosed ? "yes (stop and escalate when limits or requirements are unclear)" : "no"}`
  ];

  if (stops.maxDurationMinutes !== undefined) {
    stopLines.push(`- Max duration: ${stops.maxDurationMinutes} minutes`);
  }
  if (stops.maxFilesChanged !== undefined) {
    stopLines.push(`- Max files changed: ${stops.maxFilesChanged}`);
  }
  for (const trigger of stops.stopOn) {
    stopLines.push(`- Stop on: \`${trigger}\``);
  }
  for (const extra of extraStopConditions) {
    stopLines.push(`- ${extra}`);
  }

  const workerDetails =
    worker !== undefined
      ? `\`${stage.worker}\` (role: \`${worker.role}\`, model: \`${worker.model}\`${worker.freshSession ? ", fresh session required" : ""})`
      : `\`${stage.worker}\``;

  return [
    `# Stage: ${stage.id}`,
    "",
    summary,
    "",
    "## Contract",
    `- Worker: ${workerDetails}`,
    `- Human gate: ${stage.humanGate ? "required" : "no"}`,
    "",
    "## Inputs",
    ...inputLines,
    "",
    "## Outputs",
    ...outputLines,
    "",
    "## Responsibilities",
    ...responsibilities.map((item) => `- ${item}`),
    "",
    "## Routing",
    ...renderRouting(stage),
    "",
    "## Stop Conditions",
    ...stopLines,
    ""
  ].join("\n");
}
