import { Command, CommanderError } from "commander";
import { createRequire } from "node:module";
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
  stdout?: (chunk: string) => void;
  stderr?: (chunk: string) => void;
}

const require = createRequire(import.meta.url);
const pkg = require("../../package.json") as PackageMetadata;

export const CLI_VERSION = pkg.version;

export function createProgram(options?: Pick<RunCliOptions, "stdout" | "stderr">): Command {
  const program = new Command();

  program
    .name("maglio")
    .description(pkg.description)
    .version(CLI_VERSION, "-v, --version", "Output the current Maglio version")
    .option("--dry-run", "Preview planned workspace changes without writing files", false)
    .showHelpAfterError("Run `maglio --help` for usage.")
    .exitOverride();

  if (options?.stdout !== undefined || options?.stderr !== undefined) {
    program.configureOutput({
      writeOut: (str: string) => {
        if (options.stdout !== undefined) {
          options.stdout(str);
        } else {
          process.stdout.write(str);
        }
      },
      writeErr: (str: string) => {
        if (options.stderr !== undefined) {
          options.stderr(str);
        } else {
          process.stderr.write(str);
        }
      }
    });
  }

  return program;
}

export async function runCli(options: RunCliOptions = {}): Promise<number> {
  const argv = options.argv ?? process.argv.slice(2);
  const stderr = options.stderr ?? ((chunk: string) => {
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
