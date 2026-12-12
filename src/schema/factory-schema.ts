import { z } from "zod";
import { CURRENT_SCHEMA_VERSION } from "./version.js";

export const TERMINAL_STAGE_ID = "end" as const;

export const WorkerRoleSchema = z.enum(["foreman", "builder", "reviewer"]);

export const WorkerConfigSchema = z.object({
  role: WorkerRoleSchema,
  model: z.string().min(1, "Worker model must be a non-empty string"),
  freshSession: z.boolean().default(false),
  description: z.string().min(1).optional()
});

export const StopConditionsSchema = z.object({
  maxIterations: z.number().int().positive("maxIterations must be a positive integer"),
  maxConsecutiveFailures: z.number().int().positive("maxConsecutiveFailures must be a positive integer"),
  maxDurationMinutes: z.number().int().positive("maxDurationMinutes must be a positive integer").optional(),
  maxFilesChanged: z.number().int().positive("maxFilesChanged must be a positive integer").optional(),
  failClosed: z.boolean().default(true),
  stopOn: z.array(z.string().min(1)).min(1, "At least one explicit stop condition is required")
});

export const StageStopConditionOverridesSchema = StopConditionsSchema.partial();

export const ProfileAutonomySchema = z.enum(["human-in-the-loop", "overnight"]);

export const ProfileSchema = z.object({
  autonomy: ProfileAutonomySchema,
  requireHumanApprovalBeforePr: z.boolean().default(true),
  allowAutoMerge: z.boolean().default(false),
  stopConditions: StopConditionsSchema
});

export const StageArtifactSchema = z.object({
  name: z.string().min(1, "Artifact name must be a non-empty string"),
  path: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
  required: z.boolean().default(true)
});

export const ConditionalTransitionSchema = z.object({
  to: z.string().min(1, "Transition target must be a non-empty stage id or 'end'"),
  when: z.string().min(1).optional(),
  description: z.string().min(1).optional()
});

export const StageTransitionSchema = z.union([
  z.string().min(1, "Transition target must be a non-empty stage id or 'end'"),
  z.array(ConditionalTransitionSchema).min(1, "Conditional transitions must contain at least one branch")
]);

export const StageSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-_]*$/, "Stage id must be lowercase alphanumeric with hyphens or underscores"),
  prompt: z.string().min(1, "Stage prompt path must be a non-empty string"),
  worker: z.string().min(1, "Stage worker must reference a defined worker key"),
  humanGate: z.boolean().default(false),
  inputs: z.array(StageArtifactSchema).default([]),
  outputs: z.array(StageArtifactSchema).default([]),
  to: StageTransitionSchema,
  stopConditions: StageStopConditionOverridesSchema.optional()
});

export const FactoryBlueprintSchema = z
  .object({
    version: z.literal(CURRENT_SCHEMA_VERSION),
    name: z.string().min(1, "Factory name must be a non-empty string"),
    description: z.string().min(1).optional(),
    defaultProfile: z.string().min(1, "defaultProfile must reference a defined profile"),
    entryStage: z.string().min(1, "entryStage must reference a defined stage id"),
    workers: z.record(z.string().min(1), WorkerConfigSchema).refine(
      (workers) => Object.keys(workers).length > 0,
      "At least one worker role must be defined"
    ),
    profiles: z.record(z.string().min(1), ProfileSchema).refine(
      (profiles) => Object.keys(profiles).length > 0,
      "At least one profile (for example 'light' or 'overnight') must be defined"
    ),
    stopConditions: StopConditionsSchema,
    stages: z.array(StageSchema).min(1, "At least one stage must be defined")
  })
  .superRefine((blueprint, ctx) => {
    const stageIds = new Set<string>();

    for (const [index, stage] of blueprint.stages.entries()) {
      if (stageIds.has(stage.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["stages", index, "id"],
          message: `Duplicate stage id '${stage.id}'`
        });
      }
      stageIds.add(stage.id);
    }

    if (!stageIds.has(blueprint.entryStage)) {
      ctx.addIssue({
        code: "custom",
        path: ["entryStage"],
        message: `entryStage '${blueprint.entryStage}' does not match any defined stage id`
      });
    }

    if (!(blueprint.defaultProfile in blueprint.profiles)) {
      ctx.addIssue({
        code: "custom",
        path: ["defaultProfile"],
        message: `defaultProfile '${blueprint.defaultProfile}' does not match any defined profile`
      });
    }

    for (const [workerKey, worker] of Object.entries(blueprint.workers)) {
      if (worker.role === "reviewer" && !worker.freshSession) {
        ctx.addIssue({
          code: "custom",
          path: ["workers", workerKey, "freshSession"],
          message: `Reviewer worker '${workerKey}' must set freshSession: true so review runs in an independent session`
        });
      }
    }

    for (const [index, stage] of blueprint.stages.entries()) {
      if (!(stage.worker in blueprint.workers)) {
        ctx.addIssue({
          code: "custom",
          path: ["stages", index, "worker"],
          message: `Stage '${stage.id}' references unknown worker '${stage.worker}'`
        });
      }

      if (typeof stage.to === "string") {
        if (stage.to !== TERMINAL_STAGE_ID && !stageIds.has(stage.to)) {
          ctx.addIssue({
            code: "custom",
            path: ["stages", index, "to"],
            message: `Stage '${stage.id}' transitions to unknown stage '${stage.to}'`
          });
        }
      } else {
        const hasCondition = stage.to.some((branch) => branch.when !== undefined);
        if (stage.to.length > 1 && !hasCondition) {
          ctx.addIssue({
            code: "custom",
            path: ["stages", index, "to"],
            message: `Stage '${stage.id}' has multiple transitions without any 'when' condition`
          });
        }

        for (const [branchIndex, branch] of stage.to.entries()) {
          if (branch.to !== TERMINAL_STAGE_ID && !stageIds.has(branch.to)) {
            ctx.addIssue({
              code: "custom",
              path: ["stages", index, "to", branchIndex, "to"],
              message: `Stage '${stage.id}' conditional branch transitions to unknown stage '${branch.to}'`
            });
          }
        }
      }
    }
  });

export type WorkerRole = z.infer<typeof WorkerRoleSchema>;
export type WorkerConfig = z.infer<typeof WorkerConfigSchema>;
export type StopConditions = z.infer<typeof StopConditionsSchema>;
export type ProfileAutonomy = z.infer<typeof ProfileAutonomySchema>;
export type ProfileConfig = z.infer<typeof ProfileSchema>;
export type StageArtifact = z.infer<typeof StageArtifactSchema>;
export type ConditionalTransition = z.infer<typeof ConditionalTransitionSchema>;
export type StageTransition = z.infer<typeof StageTransitionSchema>;
export type StageConfig = z.infer<typeof StageSchema>;
export type FactoryBlueprint = z.infer<typeof FactoryBlueprintSchema>;
