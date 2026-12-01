export {
  CLI_VERSION,
  createProgram,
  runCli,
  type CliGlobalOptions,
  type RunCliOptions
} from "./cli/program.js";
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
