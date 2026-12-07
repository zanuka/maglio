export {
  CLI_VERSION,
  createProgram,
  runCli,
  type CliGlobalOptions,
  type RunCliOptions
} from "./cli/program.js";
export {
  formatDoctorResult,
  runDoctor,
  type DoctorCheck,
  type DoctorCheckStatus,
  type DoctorOptions,
  type DoctorResult
} from "./commands/doctor.js";
export {
  createStarterEvalSuite,
  runEval,
  type EvalCommandResult,
  type EvalOptions
} from "./commands/eval.js";
export {
  compareWithBaseline,
  evaluateScenario,
  evaluateSuite,
  formatEvalScorecard,
  toEvalBaseline,
  type AssertionResult,
  type AssertionStatus,
  type BaselineDiff,
  type EvalBaseline,
  type EvalReport,
  type ScenarioResult,
  type SuiteResult
} from "./evals/runner.js";
export {
  EvalAssertionSchema,
  EvalScenarioSchema,
  EvalSuiteSchema,
  EvidenceRequiredAssertionSchema,
  LlmRubricAssertionSchema,
  PromptContainsAssertionSchema,
  RoutingAssertionSchema,
  StageContractAssertionSchema,
  parseEvalSuiteYaml,
  type EvalAssertion,
  type EvalScenario,
  type EvalSuite
} from "./evals/schema.js";
export {
  parseGraphFormat,
  renderAsciiGraph,
  renderMermaidGraph,
  runGraph,
  type GraphFormat,
  type GraphOptions,
  type GraphResult
} from "./commands/graph.js";
export {
  createStarterBlueprint,
  runInit,
  type InitOptions,
  type InitResult
} from "./commands/init.js";
export { applyRecipe, findRecipe, listRecipeIds, type AppliedRecipe } from "./recipes/apply.js";
export {
  loadAllRecipes,
  loadBuiltInRecipes,
  loadProjectRecipes,
  parseRecipeManifest,
  parseRecipeYaml
} from "./recipes/loader.js";
export {
  RecipeAssumptionsSchema,
  RecipeDefaultsSchema,
  RecipeEvalFileSchema,
  RecipeManifestSchema,
  RecipeOptInStageSchema,
  type RecipeAssumptions,
  type RecipeDefaults,
  type RecipeEvalFile,
  type RecipeManifest,
  type RecipeOptInStage
} from "./recipes/schema.js";
export {
  runScaffold,
  type ScaffoldOptions,
  type ScaffoldResult
} from "./commands/scaffold.js";
export {
  MAGLIO_SECTION_END,
  MAGLIO_SECTION_START,
  mergeAgentsMd,
  renderAgentsFactorySection
} from "./scaffold/agents-md.js";
export {
  EVIDENCE_PACKAGE_FILE_PATH,
  EVIDENCE_PACKAGE_REQUIRED_SECTIONS,
  EVIDENCE_READINESS_REQUIRED_INPUTS,
  renderEvidencePackageTemplate
} from "./scaffold/evidence-package.js";
export { GOTCHAS_FILE_PATH, renderGotchasTemplate } from "./scaffold/gotchas.js";
export {
  OWNER_MANUAL_FILE_PATH,
  renderOwnerManualTemplate
} from "./scaffold/owner-manual.js";
export {
  PROOF_DEMO_FILE_PATH,
  renderProofDemoTemplate
} from "./scaffold/proof-demo.js";
export {
  emitSkillsForBlueprint,
  type EmittedSkillFile,
  type HarnessTarget
} from "./scaffold/skills.js";
export {
  createDryRunRecorder,
  formatDryRunPlan,
  type DryRunAction,
  type DryRunOperation,
  type DryRunPlan,
  type DryRunRecorder
} from "./core/dry-run.js";
export {
  MaglioError,
  formatError,
  isMaglioError,
  type MaglioErrorKind,
  type MaglioErrorOptions
} from "./core/errors.js";
export {
  detectProject,
  findProjectRoot,
  type DetectedProject,
  type PackageManager,
  type ProjectStack
} from "./core/project.js";
export {
  ConditionalTransitionSchema,
  FactoryBlueprintSchema,
  ProfileAutonomySchema,
  ProfileSchema,
  StageArtifactSchema,
  StageSchema,
  StageStopConditionOverridesSchema,
  StageTransitionSchema,
  StopConditionsSchema,
  TERMINAL_STAGE_ID,
  WorkerConfigSchema,
  WorkerRoleSchema,
  type ConditionalTransition,
  type FactoryBlueprint,
  type ProfileAutonomy,
  type ProfileConfig,
  type StageArtifact,
  type StageConfig,
  type StageTransition,
  type StopConditions,
  type WorkerConfig,
  type WorkerRole
} from "./schema/factory-schema.js";
export { exportFactoryJsonSchema } from "./schema/json-schema.js";
export { parseFactoryBlueprint, parseFactoryYaml } from "./schema/parse.js";
export { emitExplainStage } from "./stages/explain.js";
export { emitGenericStage } from "./stages/generic.js";
export { emitHandoffStage } from "./stages/handoff.js";
export { emitLoopStage } from "./stages/loop.js";
export {
  MERGE_RISK_AXES,
  computeOverallRisk,
  emitMergeRiskStage,
  formatMergeRiskSummary,
  type MergeRiskAssessment,
  type MergeRiskAxis,
  type MergeRiskAxisScore,
  type RiskLevel
} from "./stages/merge-risk.js";
export {
  OWNER_MANUAL_DEFAULT_PATH,
  emitOwnerManualStage
} from "./stages/owner-manual.js";
export { emitPlanStage } from "./stages/plan.js";
export {
  PROOF_CONTRACT_REQUIRED_PHRASES,
  PROOF_DEMO_DEFAULT_PATH,
  createProofStageConfig,
  emitProofStage,
  insertProofStage
} from "./stages/proof.js";
export {
  CORE_STAGE_EMITTERS,
  emitAllStagePrompts,
  emitStagePrompt,
  getStageEmitter
} from "./stages/registry.js";
export { emitReviewStage, REVIEW_CONTRACT_REQUIRED_PHRASES } from "./stages/review.js";
export { emitSpecStage } from "./stages/spec.js";
export { emitTestsStage } from "./stages/tests.js";
export { emitTriageStage } from "./stages/triage.js";
export { emitVerifyStage } from "./stages/verify.js";
export {
  renderStageMarkdown,
  type EmittedStageFile,
  type StageDocumentOptions,
  type StageEmitter,
  type StageEmitterContext
} from "./stages/types.js";
