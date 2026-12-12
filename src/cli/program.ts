import { Command, CommanderError } from "commander";
import { createRequire } from "node:module";
import { formatDoctorResult, runDoctor } from "../commands/doctor.js";
import { runEval } from "../commands/eval.js";
import { parseGraphFormat, runGraph } from "../commands/graph.js";
import { runInit } from "../commands/init.js";
import { runMigrate } from "../commands/migrate.js";
import { runScaffold } from "../commands/scaffold.js";
import { formatStatusText, parseStatusFormat, runStatus } from "../commands/status.js";
import { formatError } from "../core/errors.js";

interface PackageMetadata {
  version: string;
  description: string;
}

export interface CliGlobalOptions {
  dryRun: boolean;
}

export interface RunCliOptions {
  argv?: readonly string[];
  cwd?: string;
  stdout?: (chunk: string) => void;
  stderr?: (chunk: string) => void;
}

const require = createRequire(import.meta.url);
const pkg = require("../../package.json") as PackageMetadata;

export const CLI_VERSION = pkg.version;

export function createProgram(options?: Pick<RunCliOptions, "cwd" | "stdout" | "stderr">): Command {
  const defaultCwd = options?.cwd ?? process.cwd();
  const writeOut =
    options?.stdout ??
    ((str: string) => {
      process.stdout.write(str);
    });
  const writeErr =
    options?.stderr ??
    ((str: string) => {
      process.stderr.write(str);
    });

  const program = new Command();

  program
    .name("maglio")
    .description(pkg.description)
    .version(CLI_VERSION, "-v, --version", "Output the current Maglio version")
    .option("--dry-run", "Preview planned workspace changes without writing files", false)
    .showHelpAfterError("Run `maglio --help` for usage.")
    .exitOverride();

  program.configureOutput({
    writeOut,
    writeErr
  });

  program
    .command("init")
    .description("Detect project root and scaffold a starter .maglio/factory.yaml blueprint")
    .option("-r, --recipe <name>", "Built-in or project recipe to apply (for example fullstack-web)")
    .option("--dry-run", "Preview planned workspace changes without writing files")
    .option("--force", "Overwrite existing .maglio/factory.yaml and starter stage prompts", false)
    .option("--cwd <dir>", "Target project directory", defaultCwd)
    .action((cmdOptions: { recipe?: string; dryRun?: boolean; force?: boolean; cwd: string }) => {
      const globalOpts = program.opts<CliGlobalOptions>();
      const dryRun = Boolean(cmdOptions.dryRun ?? globalOpts.dryRun);
      const result = runInit({
        cwd: cmdOptions.cwd,
        dryRun,
        force: Boolean(cmdOptions.force),
        ...(cmdOptions.recipe !== undefined ? { recipe: cmdOptions.recipe } : {})
      });

      if (result.dryRun) {
        writeOut(`${result.formattedPlan}\n`);
      } else {
        writeOut(`Initialized Maglio factory at ${result.blueprintPath}\n`);
        writeOut(`Detected project: ${result.project.name} (${result.project.stack})\n`);
        if (result.recipeId !== undefined) {
          writeOut(`Recipe: ${result.recipeId}\n`);
        }
        writeOut("Next step: Review .maglio/factory.yaml and run `maglio doctor`.\n");
      }
    });

  program
    .command("doctor")
    .description("Validate .maglio/factory.yaml, stage prompts, stop conditions, review gates, routing, and autonomy safety")
    .option("--cwd <dir>", "Target project directory", defaultCwd)
    .action((cmdOptions: { cwd: string }) => {
      const result = runDoctor({ cwd: cmdOptions.cwd });
      writeOut(`${formatDoctorResult(result)}\n`);
      if (!result.ok) {
        throw new CommanderError(1, "maglio.doctor.failed", "Factory doctor found issues.");
      }
    });

  program
    .command("migrate")
    .description("Upgrade .maglio/factory.yaml to the current schema version (local, explicit; backs up the old file)")
    .option("--dry-run", "Preview the planned upgrade without writing files")
    .option("--force", "Overwrite an existing migration backup (.maglio/factory.v<N>.yaml.bak)", false)
    .option("--cwd <dir>", "Target project directory", defaultCwd)
    .action((cmdOptions: { dryRun?: boolean; force?: boolean; cwd: string }) => {
      const globalOpts = program.opts<CliGlobalOptions>();
      const dryRun = Boolean(cmdOptions.dryRun ?? globalOpts.dryRun);
      const result = runMigrate({ cwd: cmdOptions.cwd, dryRun, force: Boolean(cmdOptions.force) });
      writeOut(`${result.formattedOutput}\n`);
    });

  program
    .command("graph")
    .description("Visualize .maglio/factory.yaml as a Mermaid flowchart or terminal ASCII diagram")
    .option("-f, --format <format>", "Output format (mermaid or ascii)", "mermaid")
    .option("--cwd <dir>", "Target project directory", defaultCwd)
    .action((cmdOptions: { format: string; cwd: string }) => {
      const format = parseGraphFormat(cmdOptions.format);
      const result = runGraph({ cwd: cmdOptions.cwd, format });
      writeOut(`${result.output}\n`);
    });

  program
    .command("status")
    .alias("inspect")
    .description("Report blueprint, active profile, gates, stop conditions, and artifact presence (read-only)")
    .option("-f, --format <format>", "Output format (text or json)", "text")
    .option("-p, --profile <profile>", "Profile to report as active (defaults to the blueprint defaultProfile)")
    .option("--cwd <dir>", "Target project directory", defaultCwd)
    .action((cmdOptions: { format: string; profile?: string; cwd: string }) => {
      const format = parseStatusFormat(cmdOptions.format);
      const report = runStatus({
        cwd: cmdOptions.cwd,
        ...(cmdOptions.profile !== undefined ? { profile: cmdOptions.profile } : {})
      });
      writeOut(format === "json" ? `${JSON.stringify(report, null, 2)}\n` : `${formatStatusText(report)}\n`);
    });

  program
    .command("scaffold")
    .description("Emit multi-harness skills, stage prompts, and safely merge AGENTS.md from .maglio/factory.yaml")
    .option("-p, --profile <profile>", "Active blueprint profile (for example light or overnight)")
    .option("--dry-run", "Preview planned workspace changes without writing files")
    .option("--cwd <dir>", "Target project directory", defaultCwd)
    .action((cmdOptions: { profile?: string; dryRun?: boolean; cwd: string }) => {
      const globalOpts = program.opts<CliGlobalOptions>();
      const dryRun = Boolean(cmdOptions.dryRun ?? globalOpts.dryRun);
      const result = runScaffold({
        cwd: cmdOptions.cwd,
        ...(cmdOptions.profile !== undefined ? { profile: cmdOptions.profile } : {}),
        dryRun
      });

      if (result.dryRun) {
        writeOut(`${result.formattedPlan}\n`);
      } else {
        writeOut(
          `Scaffolded factory (profile: ${result.profileName}): ${result.created} created, ${result.updated} updated, ${result.skipped} skipped.\n`
        );
      }
    });

  program
    .command("eval")
    .description("Run local deterministic eval suites under .maglio/evals/ and print a scorecard")
    .option("--dry-run", "List discovered eval suites and scenarios without running graders")
    .option("--baseline <path>", "Compare current results against a saved baseline JSON file")
    .option("--cwd <dir>", "Target project directory", defaultCwd)
    .action((cmdOptions: { dryRun?: boolean; baseline?: string; cwd: string }) => {
      const globalOpts = program.opts<CliGlobalOptions>();
      const dryRun = Boolean(cmdOptions.dryRun ?? globalOpts.dryRun);
      const result = runEval({
        cwd: cmdOptions.cwd,
        dryRun,
        ...(cmdOptions.baseline !== undefined ? { baselinePath: cmdOptions.baseline } : {})
      });
      writeOut(`${result.formattedOutput}\n`);
      if (!result.ok) {
        throw new CommanderError(1, "maglio.eval.failed", "Factory eval failed.");
      }
    });

  return program;
}

export async function runCli(options: RunCliOptions = {}): Promise<number> {
  const argv = options.argv ?? process.argv.slice(2);
  const stderr =
    options.stderr ??
    ((chunk: string) => {
      process.stderr.write(chunk);
    });

  const program = createProgram(options);

  if (argv.length === 0) {
    program.outputHelp();
    return 0;
  }

  try {
    await program.parseAsync([...argv], { from: "user" });
    return 0;
  } catch (error: unknown) {
    if (error instanceof CommanderError) {
      if (error.exitCode === 0) {
        return 0;
      }
      return error.exitCode;
    }

    stderr(`${formatError(error)}\n`);
    return 1;
  }
}
