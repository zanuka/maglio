import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCli } from "../src/cli/program.js";
import { runInit } from "../src/commands/init.js";
import { runScaffold } from "../src/commands/scaffold.js";
import { MAGLIO_SECTION_END, MAGLIO_SECTION_START } from "../src/scaffold/agents-md.js";

const tempDirs: string[] = [];

function createTempProject(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "maglio-scaffold-test-"));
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

describe("maglio scaffold", () => {
  it("previews all files on --dry-run without modifying the workspace", async () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "scaffold-demo" })
    });
    runInit({ cwd: dir });

    let stdout = "";
    let stderr = "";
    const code = await runCli({
      argv: ["scaffold", "--dry-run"],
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
    expect(stdout).toContain("[dry-run] maglio scaffold --profile light: no files were modified.");
    expect(stdout).toContain("CREATE .cursor/skills/maglio-factory/SKILL.md");
    expect(stdout).toContain("CREATE .claude/commands/maglio-factory.md");
    expect(stdout).toContain("CREATE AGENTS.md");
    expect(existsSync(path.join(dir, "AGENTS.md"))).toBe(false);
    expect(existsSync(path.join(dir, ".cursor/skills/maglio-factory/SKILL.md"))).toBe(false);
  });

  it("emits Cursor skills, Claude Code commands, stage prompts, and is idempotent on re-run", () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "scaffold-demo" })
    });
    runInit({ cwd: dir });

    const first = runScaffold({ cwd: dir });
    expect(first.created).toBeGreaterThan(0);
    expect(existsSync(path.join(dir, ".cursor/skills/maglio-factory/SKILL.md"))).toBe(true);
    expect(existsSync(path.join(dir, ".cursor/skills/maglio-triage/SKILL.md"))).toBe(true);
    expect(existsSync(path.join(dir, ".claude/commands/maglio-factory.md"))).toBe(true);
    expect(existsSync(path.join(dir, ".claude/commands/maglio-spec.md"))).toBe(true);
    expect(existsSync(path.join(dir, "AGENTS.md"))).toBe(true);

    const second = runScaffold({ cwd: dir });
    expect(second.created).toBe(0);
    expect(second.updated).toBe(0);
    expect(second.skipped).toBe(second.plan.actions.length);
  });

  it("safely merges managed section in AGENTS.md while preserving custom user content", () => {
    const customTop = "# AGENTS.md\n\nCustom team rule: never skip unit tests.\n";
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "scaffold-demo" }),
      "AGENTS.md": customTop
    });
    runInit({ cwd: dir });

    runScaffold({ cwd: dir, profile: "light" });
    const afterLight = readFileSync(path.join(dir, "AGENTS.md"), "utf8");
    expect(afterLight).toContain("Custom team rule: never skip unit tests.");
    expect(afterLight).toContain(MAGLIO_SECTION_START);
    expect(afterLight).toContain("Active profile: `light`");
    expect(afterLight).toContain(MAGLIO_SECTION_END);

    const withFooter = `${afterLight}\nCustom footer rule: keep PRs small.\n`;
    writeFileSync(path.join(dir, "AGENTS.md"), withFooter, "utf8");

    runScaffold({ cwd: dir, profile: "overnight" });
    const afterOvernight = readFileSync(path.join(dir, "AGENTS.md"), "utf8");
    expect(afterOvernight).toContain("Custom team rule: never skip unit tests.");
    expect(afterOvernight).toContain("Custom footer rule: keep PRs small.");
    expect(afterOvernight).toContain("Active profile: `overnight`");
    expect(afterOvernight).not.toContain("Active profile: `light`");
  });

  it("returns an actionable error for an unknown profile", async () => {
    const dir = createTempProject({
      "package.json": JSON.stringify({ name: "scaffold-demo" })
    });
    runInit({ cwd: dir });

    let stderr = "";
    const code = await runCli({
      argv: ["scaffold", "--profile", "turbo"],
      cwd: dir,
      stdout: () => {},
      stderr: (chunk) => {
        stderr += chunk;
      }
    });

    expect(code).toBe(1);
    expect(stderr).toContain("UNKNOWN_PROFILE");
    expect(stderr).toContain("light, overnight");
  });
});
