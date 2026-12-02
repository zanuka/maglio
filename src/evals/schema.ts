import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { MaglioError } from "../core/errors.js";
import { WorkerRoleSchema } from "../schema/factory-schema.js";

export const RoutingAssertionSchema = z.object({
  type: z.literal("routing"),
  stage: z.string().min(1),
  expectedTarget: z.string().min(1),
  whenIncludes: z.string().min(1).optional()
});

export const StageContractAssertionSchema = z.object({
  type: z.literal("stage-contract"),
  stage: z.string().min(1),
  requireInputs: z.array(z.string().min(1)).optional(),
  requireOutputs: z.array(z.string().min(1)).optional(),
  requireHumanGate: z.boolean().optional(),
  requireWorkerRole: WorkerRoleSchema.optional()
});

export const PromptContainsAssertionSchema = z.object({
  type: z.literal("prompt-contains"),
  stage: z.string().min(1),
  includes: z.array(z.string().min(1)).min(1)
});

export const EvidenceRequiredAssertionSchema = z.object({
  type: z.literal("evidence-required"),
  stage: z.string().min(1),
  artifacts: z.array(z.string().min(1)).min(1)
});

export const LlmRubricAssertionSchema = z.object({
  type: z.literal("llm-rubric"),
  rubric: z.string().min(1),
  passThreshold: z.number().min(0).max(1).default(0.8)
});

export const EvalAssertionSchema = z.discriminatedUnion("type", [
  RoutingAssertionSchema,
  StageContractAssertionSchema,
  PromptContainsAssertionSchema,
  EvidenceRequiredAssertionSchema,
  LlmRubricAssertionSchema
]);

export const EvalScenarioSchema = z.object({
  id: z.string().min(1),
  description: z.string().min(1),
  assertions: z.array(EvalAssertionSchema).min(1)
});

export const EvalSuiteSchema = z.object({
  version: z.literal(1),
  name: z.string().min(1),
  passThreshold: z.number().min(0).max(1).default(1),
  scenarios: z.array(EvalScenarioSchema).min(1)
});

export type EvalAssertion = z.infer<typeof EvalAssertionSchema>;
export type EvalScenario = z.infer<typeof EvalScenarioSchema>;
export type EvalSuite = z.infer<typeof EvalSuiteSchema>;

export function parseEvalSuiteYaml(yamlContent: string, filePath: string): EvalSuite {
  let raw: unknown;
  try {
    raw = parseYaml(yamlContent);
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new MaglioError({
      code: "INVALID_EVAL_YAML",
      kind: "user",
      message: `Could not parse eval suite ${filePath} as valid YAML.`,
      details: [reason],
      nextAction: `Fix the YAML syntax in ${filePath} and re-run \`maglio eval\`.`,
      cause: error
    });
  }

  const parsed = EvalSuiteSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => {
      const loc = issue.path.length > 0 ? issue.path.join(".") : "(root)";
      return `${loc}: ${issue.message}`;
    });
    throw new MaglioError({
      code: "INVALID_EVAL_SUITE",
      kind: "user",
      message: `Eval suite ${filePath} failed schema validation.`,
      details,
      nextAction: `Fix the reported fields in ${filePath} and re-run \`maglio eval\`.`
    });
  }

  return parsed.data;
}
