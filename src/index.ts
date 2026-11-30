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
