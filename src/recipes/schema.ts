import { z } from "zod";
import {
  ProfileSchema,
  StageSchema,
  StopConditionsSchema,
  WorkerConfigSchema
} from "../schema/factory-schema.js";

export const RecipeAssumptionsSchema = z.object({
  stack: z.string().min(1),
  teamSize: z.string().min(1),
  autonomy: z.string().min(1),
  notes: z.string().min(1).optional()
});

export const RecipeEvalFileSchema = z.object({
  filename: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-_.]*\.(yaml|yml)$/, "Eval filename must be a lowercase yaml file name"),
  content: z.string().min(1)
});

export const RecipeOptInStageSchema = z.enum(["proof"]);

export const RecipeDefaultsSchema = z.object({
  defaultProfile: z.string().min(1).optional(),
  entryStage: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
  workers: z.record(z.string().min(1), WorkerConfigSchema).optional(),
  profiles: z.record(z.string().min(1), ProfileSchema).optional(),
  stopConditions: StopConditionsSchema.optional()
});

export const RecipeManifestSchema = z.object({
  version: z.literal(1),
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "Recipe id must be lowercase alphanumeric with hyphens"),
  name: z.string().min(1),
  description: z.string().min(1),
  assumptions: RecipeAssumptionsSchema,
  defaults: RecipeDefaultsSchema.default({}),
  stages: z.array(StageSchema).min(1).optional(),
  optInStages: z.array(RecipeOptInStageSchema).default([]),
  verificationSkillTemplate: z.string().min(1).optional(),
  evals: z.array(RecipeEvalFileSchema).default([])
});

export type RecipeAssumptions = z.infer<typeof RecipeAssumptionsSchema>;
export type RecipeEvalFile = z.infer<typeof RecipeEvalFileSchema>;
export type RecipeDefaults = z.infer<typeof RecipeDefaultsSchema>;
export type RecipeOptInStage = z.infer<typeof RecipeOptInStageSchema>;
export type RecipeManifest = z.infer<typeof RecipeManifestSchema>;
