import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCli } from "../src/cli/program.js";
import { runInit } from "../src/commands/init.js";

const tempDirs: string[] = [];

function createTempProject(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "maglio-graph-test-"));
  tempDirs.push(dir);
  for (const [relPath, content] of Object.entries(files)) {
    writeFileSync(path.join(dir, relPath), content, "utf8");
  }
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("maglio graph", () => {
  it("renders a Mermaid flowchart by default with worker subgraphs, conditional edges, and human gates", async () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "graph-demo" })
    });
    runInit({ cwd: dir });

    let stdout = "";
    let stderr = "";
    const code = await runCli({
      argv: ["graph"],
      cwd: dir,
      stdout: (chunk) => {
        stdout += chunk;
      },
      stderr: (chunk) => {
        stderr += chunk;
      }
    });

    expect(code).toBe(0);
    expect(stderr).toBe("");
    expect(stdout).toContain("flowchart TD");
    expect(stdout).toContain("subgraph worker_foreman");
    expect(stdout).toContain("subgraph worker_builder");
    expect(stdout).toContain("subgraph worker_reviewer");
    expect(stdout).toContain('stage_spec{{"spec [HUMAN GATE]"}}');
    expect(stdout).toContain('stage_triage -. "ambiguous product decision" .-> stage_spec');
    expect(stdout).toContain("class stage_spec humanGate");
  });

  it("renders a terminal ASCII diagram when --format ascii is passed", async () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "graph-demo" })
    });
    runInit({ cwd: dir });

    let stdout = "";
    const code = await runCli({
      argv: ["graph", "--format", "ascii"],
      cwd: dir,
      stdout: (chunk) => {
        stdout += chunk;
      },
      stderr: () => {}
    });

    expect(code).toBe(0);
    expect(stdout).toContain("Factory: graph-demo-factory");
    expect(stdout).toContain("[triage] [worker: foreman (foreman)] [ENTRY]");
    expect(stdout).toContain("├──? [ambiguous product decision] ──> spec");
    expect(stdout).toContain("[spec] [worker: foreman (foreman)] [HUMAN GATE]");
    expect(stdout).toContain("[review] [worker: reviewer (reviewer, fresh)]");
  });

  it("returns an actionable error on unsupported format", async () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "graph-demo" })
    });
    runInit({ cwd: dir });

    let stderr = "";
    const code = await runCli({
      argv: ["graph", "--format", "svg"],
      cwd: dir,
      stdout: () => {},
      stderr: (chunk) => {
        stderr += chunk;
      }
    });

    expect(code).toBe(1);
    expect(stderr).toContain("INVALID_FORMAT");
    expect(stderr).toContain("--format mermaid");
  });

  it("returns an actionable error when .maglio/factory.yaml is missing", async () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "empty-demo" })
    });

    let stderr = "";
    const code = await runCli({
      argv: ["graph"],
      cwd: dir,
      stdout: () => {},
      stderr: (chunk) => {
        stderr += chunk;
      }
    });

    expect(code).toBe(1);
    expect(stderr).toContain("BLUEPRINT_MISSING");
    expect(stderr).toContain("maglio init");
  });
});
