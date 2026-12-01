import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { MaglioError } from "../core/errors.js";
import { findProjectRoot } from "../core/project.js";
import { TERMINAL_STAGE_ID, type FactoryBlueprint, type StageConfig } from "../schema/factory-schema.js";
import { parseFactoryYaml } from "../schema/parse.js";

export type GraphFormat = "mermaid" | "ascii";

export interface GraphOptions {
  cwd: string;
  format?: GraphFormat;
}

export interface GraphResult {
  format: GraphFormat;
  blueprintPath: string;
  output: string;
}

function toNodeId(stageId: string): string {
  if (stageId === TERMINAL_STAGE_ID) {
    return "end_node";
  }
  return `stage_${stageId.replace(/[^a-zA-Z0-9_]/g, "_")}`;
}

function escapeMermaidLabel(text: string): string {
  return text.replace(/"/g, "'");
}

function formatMermaidNode(stage: StageConfig): string {
  const nodeId = toNodeId(stage.id);
  const label = stage.humanGate ? `${stage.id} [HUMAN GATE]` : stage.id;
  const escaped = escapeMermaidLabel(label);

  if (stage.humanGate) {
    return `${nodeId}{{"${escaped}"}}`;
  }
  if (Array.isArray(stage.to)) {
    return `${nodeId}{"${escaped}"}`;
  }
  return `${nodeId}["${escaped}"]`;
}

export function renderMermaidGraph(blueprint: FactoryBlueprint): string {
  const lines: string[] = ["flowchart TD"];
  const stagesByWorker = new Map<string, StageConfig[]>();

  for (const stage of blueprint.stages) {
    const list = stagesByWorker.get(stage.worker) ?? [];
    list.push(stage);
    stagesByWorker.set(stage.worker, list);
  }

  lines.push(`  start_node(("Start")) --> ${toNodeId(blueprint.entryStage)}`);

  for (const [workerKey, stages] of stagesByWorker.entries()) {
    const worker = blueprint.workers[workerKey];
    const roleSuffix =
      worker !== undefined
        ? `${worker.role} - ${worker.model}${worker.freshSession ? ", fresh session" : ""}`
        : workerKey;
    const subgraphId = `worker_${workerKey.replace(/[^a-zA-Z0-9_]/g, "_")}`;
    lines.push(`  subgraph ${subgraphId}["Worker: ${escapeMermaidLabel(workerKey)} (${escapeMermaidLabel(roleSuffix)})"]`);
    for (const stage of stages) {
      lines.push(`    ${formatMermaidNode(stage)}`);
    }
    lines.push("  end");
  }

  let hasTerminalEdge = false;
  const humanGateNodes: string[] = [];

  for (const stage of blueprint.stages) {
    const fromId = toNodeId(stage.id);
    if (stage.humanGate) {
      humanGateNodes.push(fromId);
    }

    if (typeof stage.to === "string") {
      if (stage.to === TERMINAL_STAGE_ID) {
        hasTerminalEdge = true;
      }
      lines.push(`  ${fromId} --> ${toNodeId(stage.to)}`);
    } else {
      for (const branch of stage.to) {
        if (branch.to === TERMINAL_STAGE_ID) {
          hasTerminalEdge = true;
        }
        const condition = branch.when !== undefined ? escapeMermaidLabel(branch.when) : "otherwise";
        lines.push(`  ${fromId} -. "${condition}" .-> ${toNodeId(branch.to)}`);
      }
    }
  }

  if (hasTerminalEdge) {
    lines.push('  end_node(("End"))');
  }

  if (humanGateNodes.length > 0) {
    lines.push("  classDef humanGate fill:#fff3cd,stroke:#d97706,stroke-width:2px");
    lines.push(`  class ${humanGateNodes.join(",")} humanGate`);
  }

  return lines.join("\n");
}

export function renderAsciiGraph(blueprint: FactoryBlueprint): string {
  const lines: string[] = [
    `Factory: ${blueprint.name}`,
    `Entry: ${blueprint.entryStage} | Default profile: ${blueprint.defaultProfile}`,
    ""
  ];

  for (const stage of blueprint.stages) {
    const worker = blueprint.workers[stage.worker];
    const workerTag =
      worker !== undefined
        ? `[worker: ${stage.worker} (${worker.role}${worker.freshSession ? ", fresh" : ""})]`
        : `[worker: ${stage.worker}]`;
    const gateTag = stage.humanGate ? " [HUMAN GATE]" : "";
    const entryTag = stage.id === blueprint.entryStage ? " [ENTRY]" : "";

    lines.push(`[${stage.id}] ${workerTag}${gateTag}${entryTag}`);

    if (typeof stage.to === "string") {
      const target = stage.to === TERMINAL_STAGE_ID ? "(end)" : stage.to;
      lines.push(`  └──> ${target}`);
    } else {
      for (const [index, branch] of stage.to.entries()) {
        const connector = index === stage.to.length - 1 ? "└──?" : "├──?";
        const condition = branch.when ?? "otherwise";
        const target = branch.to === TERMINAL_STAGE_ID ? "(end)" : branch.to;
        lines.push(`  ${connector} [${condition}] ──> ${target}`);
      }
    }
  }

  return lines.join("\n");
}

export function parseGraphFormat(value: string): GraphFormat {
  if (value === "mermaid" || value === "ascii") {
    return value;
  }
  throw new MaglioError({
    code: "INVALID_FORMAT",
    kind: "user",
    message: `Unsupported graph format '${value}'.`,
    nextAction: "Use `--format mermaid` or `--format ascii`."
  });
}

export function runGraph(options: GraphOptions): GraphResult {
  const format = options.format ?? "mermaid";
  const rootDir = findProjectRoot(options.cwd);
  const blueprintPath = path.join(rootDir, ".maglio", "factory.yaml");

  if (!existsSync(blueprintPath)) {
    throw new MaglioError({
      code: "BLUEPRINT_MISSING",
      kind: "user",
      message: `Could not find .maglio/factory.yaml in ${rootDir}.`,
      nextAction: "Run `maglio init` to create a starter factory blueprint first."
    });
  }

  const raw = readFileSync(blueprintPath, "utf8");
  const blueprint = parseFactoryYaml(raw);
  const output = format === "ascii" ? renderAsciiGraph(blueprint) : renderMermaidGraph(blueprint);

  return {
    format,
    blueprintPath,
    output
  };
}
