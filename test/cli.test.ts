import { describe, expect, it } from "vitest";
import { CLI_VERSION, runCli } from "../src/cli/program.js";

describe("maglio CLI", () => {
  it("prints help and exits 0 on --help", async () => {
    let stdout = "";
    let stderr = "";

    const code = await runCli({
      argv: ["--help"],
      stdout: (chunk) => {
        stdout += chunk;
      },
      stderr: (chunk) => {
        stderr += chunk;
      }
    });

    expect(code).toBe(0);
    expect(stderr).toBe("");
    expect(stdout).toContain("Usage: maglio");
    expect(stdout).toContain("--dry-run");
    expect(stdout).toContain("--version");
  });

  it("prints version and exits 0 on --version", async () => {
    let stdout = "";

    const code = await runCli({
      argv: ["--version"],
      stdout: (chunk) => {
        stdout += chunk;
      },
      stderr: () => {}
    });

    expect(code).toBe(0);
    expect(stdout.trim()).toBe(CLI_VERSION);
  });

  it("prints help when invoked with no arguments", async () => {
    let stdout = "";

    const code = await runCli({
      argv: [],
      stdout: (chunk) => {
        stdout += chunk;
      },
      stderr: () => {}
    });

    expect(code).toBe(0);
    expect(stdout).toContain("Usage: maglio");
  });

  it("returns non-zero exit code on unknown options", async () => {
    let stderr = "";

    const code = await runCli({
      argv: ["--unknown-flag"],
      stdout: () => {},
      stderr: (chunk) => {
        stderr += chunk;
      }
    });

    expect(code).toBe(1);
    expect(stderr).toContain("unknown option");
  });
});
