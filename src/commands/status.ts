import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { MaglioError } from "../core/errors.js";
import { findProjectRoot } from "../core/project.js";
import { MAGLIO_SECTION_END, MAGLIO_SECTION_START } from "../scaffold/agents-md.js";
import { GOTCHAS_FILE_PATH } from "../scaffold/gotchas.js";
import type { FactoryBlueprint } from "../schema/factory-schema.js";
import { parseFactoryYaml } from "../schema/parse.js";

export type StatusFormat = "text" | "json";

export interface StatusOptions {
  cwd: string;
  /** Profile to report as active. Defaults to the blueprint's defaultProfile. */
  profile?: string;
}

export interface StatusStopConditions {
  failClosed: boolean;
  maxIterations: number;
  maxConsecutiveFailures: number;
  maxDurationMinutes: number | null;
  maxFilesChanged: number | null;
  stopOn: readonly string[];
}

/**
 * Stable machine-readable shape emitted by `maglio status --format json`.
 * Additive changes only; bump `schemaVersion` on breaking changes.
 */
export interface StatusReport {
  schemaVersion: 1;
  rootDir: string;
  blueprint: {
    path: string;
    name: string;
    version: number;
    entryStage: string;
    defaultProfile: string;
  };
  activeProfile: {
    name: string;
    autonomy: string;
    requireHumanApprovalBeforePr: boolean;
    allowAutoMerge: boolean;
    stopConditions: StatusStopConditions;
  };
  profiles: readonly string[];
  workers: ReadonlyArray<{ key: string; role: string; model: string; freshSession: boolean }>;
  freshSessionReview: { configured: boolean; reviewers: readonly string[] };
  factoryStopConditions: StatusStopConditions;
  stages: ReadonlyArray<{
    id: string;
    worker: string;
    prompt: string;
    humanGate: boolean;
    promptPresent: boolean;
  }>;
  humanGates: readonly string[];
  artifacts: {
    stagePromptsPresent: number;
    stagePromptsTotal: number;
    missingStagePrompts: readonly string[];
    agentsMdManagedSection: boolean;
    gotchas: boolean;
    evalSuites: number;
  };
}

function toStopConditions(stop: FactoryBlueprint["stopConditions"]): StatusStopConditions {
  return {
    failClosed: stop.failClosed,
    maxIterations: stop.maxIterations,
    maxConsecutiveFailures: stop.maxConsecutiveFailures,
    maxDurationMinutes: stop.maxDurationMinutes ?? null,
    maxFilesChanged: stop.maxFilesChanged ?? null,
    stopOn: stop.stopOn
  };
}

function hasManagedAgentsSection(rootDir: string): boolean {
  const agentsPath = path.join(rootDir, "AGENTS.md");
  if (!existsSync(agentsPath)) {
    return false;
  }
  const content = readFileSync(agentsPath, "utf8");
  return content.includes(MAGLIO_SECTION_START) && content.includes(MAGLIO_SECTION_END);
}

function countEvalSuites(rootDir: string): number {
  const evalsDir = path.join(rootDir, ".maglio", "evals");
  if (!existsSync(evalsDir)) {
    return 0;
  }
  return readdirSync(evalsDir).filter((name) => /\.ya?ml$/.test(name)).length;
}

export function runStatus(options: StatusOptions): StatusReport {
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

  // parseFactoryYaml throws an actionable MaglioError for invalid blueprints.
  const blueprint = parseFactoryYaml(readFileSync(blueprintPath, "utf8"));

  const profileName = options.profile ?? blueprint.defaultProfile;
  const profile = blueprint.profiles[profileName];
  if (profile === undefined) {
    const available = Object.keys(blueprint.profiles).join(", ");
    throw new MaglioError({
      code: "PROFILE_UNKNOWN",
      kind: "user",
      message: `Profile '${profileName}' is not defined in .maglio/factory.yaml.`,
      details: [`Available profiles: ${available}`],
      nextAction: `Pass one of the defined profiles with \`--profile <name>\` (available: ${available}).`
    });
  }

  const workers = Object.entries(blueprint.workers).map(([key, worker]) => ({
    key,
    role: worker.role,
    model: worker.model,
    freshSession: worker.freshSession
  }));
  const reviewers = workers.filter((w) => w.role === "reviewer" && w.freshSession).map((w) => w.key);

  const stages = blueprint.stages.map((stage) => ({
    id: stage.id,
    worker: stage.worker,
    prompt: stage.prompt,
    humanGate: stage.humanGate,
    promptPresent: existsSync(path.join(rootDir, stage.prompt))
  }));
  const missingStagePrompts = stages.filter((s) => !s.promptPresent).map((s) => s.id);

  return {
    schemaVersion: 1,
    rootDir,
    blueprint: {
      path: blueprintPath,
      name: blueprint.name,
      version: blueprint.version,
      entryStage: blueprint.entryStage,
      defaultProfile: blueprint.defaultProfile
    },
    activeProfile: {
      name: profileName,
      autonomy: profile.autonomy,
      requireHumanApprovalBeforePr: profile.requireHumanApprovalBeforePr,
      allowAutoMerge: profile.allowAutoMerge,
      stopConditions: toStopConditions(profile.stopConditions)
    },
    profiles: Object.keys(blueprint.profiles),
    workers,
    freshSessionReview: { configured: reviewers.length > 0, reviewers },
    factoryStopConditions: toStopConditions(blueprint.stopConditions),
    stages,
    humanGates: stages.filter((s) => s.humanGate).map((s) => s.id),
    artifacts: {
      stagePromptsPresent: stages.length - missingStagePrompts.length,
      stagePromptsTotal: stages.length,
      missingStagePrompts,
      agentsMdManagedSection: hasManagedAgentsSection(rootDir),
      gotchas: existsSync(path.join(rootDir, GOTCHAS_FILE_PATH)),
      evalSuites: countEvalSuites(rootDir)
    }
  };
}

export function parseStatusFormat(value: string): StatusFormat {
  if (value === "text" || value === "json") {
    return value;
  }
  throw new MaglioError({
    code: "INVALID_FORMAT",
    kind: "user",
    message: `Unsupported status format '${value}'.`,
    nextAction: "Use `--format text` or `--format json`."
  });
}

function formatStop(stop: StatusStopConditions): string[] {
  const limits = [
    `maxIterations=${stop.maxIterations}`,
    `maxConsecutiveFailures=${stop.maxConsecutiveFailures}`,
    ...(stop.maxDurationMinutes !== null ? [`maxDurationMinutes=${stop.maxDurationMinutes}`] : []),
    ...(stop.maxFilesChanged !== null ? [`maxFilesChanged=${stop.maxFilesChanged}`] : [])
  ];
  return [
    `  failClosed: ${stop.failClosed ? "yes" : "NO (unsafe - run `maglio doctor`)"}`,
    `  limits: ${limits.join(", ")}`,
    `  stopOn: ${stop.stopOn.join("; ")}`
  ];
}

export function formatStatusText(report: StatusReport): string {
  const { blueprint, activeProfile, artifacts } = report;
  const yesNo = (value: boolean): string => (value ? "present" : "missing");
  const lines: string[] = [
    `Factory: ${blueprint.name} (schema v${blueprint.version})`,
    `Blueprint: ${blueprint.path}`,
    `Entry stage: ${blueprint.entryStage}`,
    `Default profile: ${blueprint.defaultProfile}`,
    `Active profile: ${activeProfile.name} (${activeProfile.autonomy}; profiles: ${report.profiles.join(", ")})`,
    "",
    "Gates:",
    `  human approval before PR: ${activeProfile.requireHumanApprovalBeforePr ? "required" : "not required"}`,
    `  auto-merge: ${activeProfile.allowAutoMerge ? "allowed" : "disallowed"}`,
    `  human gate stages: ${report.humanGates.length > 0 ? report.humanGates.join(", ") : "none"}`,
    `  fresh-session review: ${
      report.freshSessionReview.configured ? `yes (${report.freshSessionReview.reviewers.join(", ")})` : "NO"
    }`,
    "",
    "Workers:",
    ...report.workers.map(
      (w) => `  ${w.key}: ${w.role}, ${w.model}${w.freshSession ? ", fresh session" : ""}`
    ),
    "",
    `Stop conditions (profile '${activeProfile.name}'):`,
    ...formatStop(activeProfile.stopConditions),
    "Stop conditions (factory):",
    ...formatStop(report.factoryStopConditions),
    "",
    "Artifacts:",
    `  stage prompts: ${artifacts.stagePromptsPresent}/${artifacts.stagePromptsTotal} present`,
    ...artifacts.missingStagePrompts.map((id) => `    missing: ${id}`),
    `  AGENTS.md managed section: ${yesNo(artifacts.agentsMdManagedSection)}`,
    `  gotchas (.maglio/gotchas.md): ${yesNo(artifacts.gotchas)}`,
    `  eval suites (.maglio/evals): ${artifacts.evalSuites}`
  ];

  if (artifacts.missingStagePrompts.length > 0 || !artifacts.agentsMdManagedSection) {
    lines.push("", "Next step: run `maglio scaffold` to emit missing artifacts, then `maglio doctor`.");
  }
  return lines.join("\n");
}
