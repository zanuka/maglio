import type { FactoryBlueprint, StageConfig } from "../schema/factory-schema.js";
import { emitExplainStage } from "./explain.js";
import { emitGenericStage } from "./generic.js";
import { emitHandoffStage } from "./handoff.js";
import { emitLoopStage } from "./loop.js";
import { emitMergeRiskStage } from "./merge-risk.js";
import { emitOwnerManualStage } from "./owner-manual.js";
import { emitPlanStage } from "./plan.js";
import { emitProofStage } from "./proof.js";
import { emitReviewStage } from "./review.js";
import { emitSpecStage } from "./spec.js";
import { emitTestsStage } from "./tests.js";
import { emitTriageStage } from "./triage.js";
import { emitVerifyStage } from "./verify.js";
import type { EmittedStageFile, StageEmitter } from "./types.js";

export const CORE_STAGE_EMITTERS: Readonly<Record<string, StageEmitter>> = {
  triage: emitTriageStage,
  spec: emitSpecStage,
  plan: emitPlanStage,
  tests: emitTestsStage,
  handoff: emitHandoffStage,
  loop: emitLoopStage,
  verify: emitVerifyStage,
  proof: emitProofStage,
  review: emitReviewStage,
  "merge-risk": emitMergeRiskStage,
  "owner-manual": emitOwnerManualStage,
  explain: emitExplainStage
};

export function getStageEmitter(stageId: string): StageEmitter {
  return CORE_STAGE_EMITTERS[stageId] ?? emitGenericStage;
}

export function emitStagePrompt(
  blueprint: FactoryBlueprint,
  stage: StageConfig,
  profileName?: string
): EmittedStageFile {
  const emitter = getStageEmitter(stage.id);
  return emitter(profileName !== undefined ? { blueprint, stage, profileName } : { blueprint, stage });
}

export function emitAllStagePrompts(
  blueprint: FactoryBlueprint,
  profileName?: string
): EmittedStageFile[] {
  return blueprint.stages.map((stage) => emitStagePrompt(blueprint, stage, profileName));
}
