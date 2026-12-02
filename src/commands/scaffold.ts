import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createDryRunRecorder, type DryRunPlan } from "../core/dry-run.js";
import { MaglioError } from "../core/errors.js";
import { findProjectRoot } from "../core/project.js";
import { mergeAgentsMd, renderAgentsFactorySection } from "../scaffold/agents-md.js";
import {
  EVIDENCE_PACKAGE_FILE_PATH,
  renderEvidencePackageTemplate
} from "../scaffold/evidence-package.js";
import { GOTCHAS_FILE_PATH, renderGotchasTemplate } from "../scaffold/gotchas.js";
import { OWNER_MANUAL_FILE_PATH, renderOwnerManualTemplate } from "../scaffold/owner-manual.js";
import {
  PROOF_DEMO_FILE_PATH,
  renderProofDemoTemplate
} from "../scaffold/proof-demo.js";
import { emitSkillsForBlueprint, type HarnessTarget } from "../scaffold/skills.js";
import { parseFactoryYaml } from "../schema/parse.js";
import { emitAllStagePrompts } from "../stages/registry.js";

export interface ScaffoldOptions {
  cwd: string;
  profile?: string;
  dryRun?: boolean;
  harnesses?: readonly HarnessTarget[];
}

export interface ScaffoldResult {
  rootDir: string;
  blueprintPath: string;
  profileName: string;
  dryRun: boolean;
  plan: DryRunPlan;
  formattedPlan: string;
  created: number;
  updated: number;
  skipped: number;
}

interface PlannedWrite {
  relPath: string;
  absPath: string;
  content: string;
  operation: "create" | "update" | "skip";
  reason: string;
}

export function runScaffold(options: ScaffoldOptions): ScaffoldResult {
  const dryRun = options.dryRun ?? false;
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

  const blueprint = parseFactoryYaml(readFileSync(blueprintPath, "utf8"));
  const profileName = options.profile ?? blueprint.defaultProfile;

  if (!(profileName in blueprint.profiles)) {
    const available = Object.keys(blueprint.profiles).join(", ");
    throw new MaglioError({
      code: "UNKNOWN_PROFILE",
      kind: "user",
      message: `Profile '${profileName}' is not defined in .maglio/factory.yaml.`,
      details: [`Available profiles: ${available}`],
      nextAction: `Pass one of the defined profiles with \`--profile <name>\` (available: ${available}).`
    });
  }

  const targets: Array<{ relPath: string; content: string; reason: string; createOnly?: boolean }> = [];

  for (const stageFile of emitAllStagePrompts(blueprint, profileName)) {
    targets.push({
      relPath: stageFile.path,
      content: stageFile.content,
      reason: `stage '${stageFile.stageId}' (${profileName} profile)`
    });
  }

  for (const skillFile of emitSkillsForBlueprint(blueprint, profileName, options.harnesses)) {
    targets.push({
      relPath: skillFile.path,
      content: skillFile.content,
      reason: `${skillFile.harness} skill`
    });
  }

  targets.push({
    relPath: GOTCHAS_FILE_PATH,
    content: renderGotchasTemplate(blueprint.name),
    reason: "verification gotchas log",
    createOnly: true
  });

  targets.push({
    relPath: OWNER_MANUAL_FILE_PATH,
    content: renderOwnerManualTemplate(blueprint.name),
    reason: "owner's manual starter",
    createOnly: true
  });

  targets.push({
    relPath: EVIDENCE_PACKAGE_FILE_PATH,
    content: renderEvidencePackageTemplate(blueprint.name),
    reason: "evidence package template",
    createOnly: true
  });

  if (blueprint.stages.some((stage) => stage.id === "proof")) {
    targets.push({
      relPath: PROOF_DEMO_FILE_PATH,
      content: renderProofDemoTemplate(blueprint.name),
      reason: "proof/demo package template",
      createOnly: true
    });
  }

  const agentsRelPath = "AGENTS.md";
  const agentsAbsPath = path.join(rootDir, agentsRelPath);
  const existingAgents = existsSync(agentsAbsPath) ? readFileSync(agentsAbsPath, "utf8") : undefined;
  const mergedAgents = mergeAgentsMd(existingAgents, renderAgentsFactorySection(blueprint, profileName));
  targets.push({
    relPath: agentsRelPath,
    content: mergedAgents,
    reason: "managed Maglio section"
  });

  const recorder = createDryRunRecorder(`maglio scaffold --profile ${profileName}`);
  const plannedWrites: PlannedWrite[] = [];
  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const target of targets) {
    const absPath = path.join(rootDir, target.relPath);
    if (!existsSync(absPath)) {
      created += 1;
      recorder.record({ operation: "create", target: target.relPath, reason: target.reason });
      plannedWrites.push({
        relPath: target.relPath,
        absPath,
        content: target.content,
        operation: "create",
        reason: target.reason
      });
    } else if (target.createOnly) {
      skipped += 1;
      recorder.record({
        operation: "skip",
        target: target.relPath,
        reason: "preserving existing file"
      });
      plannedWrites.push({
        relPath: target.relPath,
        absPath,
        content: target.content,
        operation: "skip",
        reason: "preserving existing file"
      });
    } else {
      const current = readFileSync(absPath, "utf8");
      if (current === target.content) {
        skipped += 1;
        recorder.record({ operation: "skip", target: target.relPath, reason: "up to date" });
        plannedWrites.push({
          relPath: target.relPath,
          absPath,
          content: target.content,
          operation: "skip",
          reason: "up to date"
        });
      } else {
        updated += 1;
        recorder.record({ operation: "update", target: target.relPath, reason: target.reason });
        plannedWrites.push({
          relPath: target.relPath,
          absPath,
          content: target.content,
          operation: "update",
          reason: target.reason
        });
      }
    }
  }

  const plan = recorder.plan();
  const formattedPlan = recorder.format();

  if (!dryRun) {
    for (const item of plannedWrites) {
      if (item.operation === "create" || item.operation === "update") {
        mkdirSync(path.dirname(item.absPath), { recursive: true });
        writeFileSync(item.absPath, item.content, "utf8");
      }
    }
  }

  return {
    rootDir,
    blueprintPath,
    profileName,
    dryRun,
    plan,
    formattedPlan,
    created,
    updated,
    skipped
  };
}
