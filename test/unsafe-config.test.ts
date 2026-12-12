import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import { afterEach, describe, expect, it } from "vitest";
import { runDoctor } from "../src/commands/doctor.js";
import { runInit } from "../src/commands/init.js";

const tempDirs: string[] = [];

type Blueprint = {
  profiles: Record<string, { allowAutoMerge: boolean; requireHumanApprovalBeforePr: boolean }>;
  stages: Array<{ id: string; to: string | Array<{ to: string; when?: string }> }>;
};

function projectWith(mutate?: (bp: Blueprint) => void) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "maglio-unsafe-test-"));
  tempDirs.push(dir);
  writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "unsafe-demo" }), "utf8");
  runInit({ cwd: dir });
  if (mutate !== undefined) {
    const file = path.join(dir, ".maglio", "factory.yaml");
    const bp = parseYaml(readFileSync(file, "utf8")) as Blueprint;
    mutate(bp);
    writeFileSync(file, stringifyYaml(bp), "utf8");
  }
  return runDoctor({ cwd: dir });
}

function check(result: ReturnType<typeof runDoctor>, id: string) {
  return result.checks.find((c) => c.id === id);
}

function stage(bp: Blueprint, id: string) {
  const found = bp.stages.find((s) => s.id === id);
  if (found === undefined) {
    throw new Error(`no stage ${id}`);
  }
  return found;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("doctor unsafe-config checks", () => {
  it("passes all new checks on the starter blueprint", () => {
    const result = projectWith();
    expect(result.ok).toBe(true);
    for (const id of ["routing-ambiguity", "gate-reachability", "autonomy-gates"]) {
      expect(check(result, id)?.status).toBe("pass");
    }
  });

  it("flags a multi-branch stage with more than one default branch", () => {
    const result = projectWith((bp) => {
      stage(bp, "triage").to = [
        { to: "spec", when: "ambiguous product decision" },
        { to: "plan" },
        { to: "end" }
      ];
    });
    const found = check(result, "routing-ambiguity");
    expect(found?.status).toBe("fail");
    expect(found?.details?.join("\n")).toContain("only one default branch");
    expect(found?.nextAction).toContain("`when`");
  });

  it("flags a default branch that is not last and duplicate conditions", () => {
    const result = projectWith((bp) => {
      stage(bp, "triage").to = [
        { to: "plan" },
        { to: "spec", when: "same" },
        { to: "end", when: "Same" }
      ];
    });
    const details = check(result, "routing-ambiguity")?.details?.join("\n") ?? "";
    expect(details).toContain("not last");
    expect(details).toContain("routes 'Same'");
  });

  it("flags a review stage that nothing routes to", () => {
    const result = projectWith((bp) => {
      stage(bp, "verify").to = "explain";
    });
    const found = check(result, "gate-reachability");
    expect(found?.status).toBe("fail");
    expect(found?.details?.join("\n")).toContain("stage 'review' is not reachable");
    expect(found?.nextAction).toContain("`review`");
  });

  it("flags profiles that auto-merge without human approval", () => {
    const result = projectWith((bp) => {
      const overnight = bp.profiles["overnight"];
      if (overnight === undefined) {
        throw new Error("no overnight profile");
      }
      overnight.allowAutoMerge = true;
      overnight.requireHumanApprovalBeforePr = false;
    });
    const found = check(result, "autonomy-gates");
    expect(found?.status).toBe("fail");
    expect(found?.details?.join("\n")).toContain("profiles.overnight");
    expect(result.ok).toBe(false);
  });

  it("still reports failClosed: false and a missing review gate with next steps", () => {
    const result = projectWith((bp) => {
      (bp as unknown as { stopConditions: { failClosed: boolean } }).stopConditions.failClosed = false;
      bp.stages = bp.stages.filter((s) => s.id !== "review");
      stage(bp, "verify").to = "explain";
    });
    expect(check(result, "stop-conditions")?.nextAction).toContain("failClosed: true");
    expect(check(result, "review-gate")?.status).toBe("fail");
  });

  it("flags an explain stage without evidence requirements", () => {
    const result = projectWith((bp) => {
      const explain = stage(bp, "explain") as unknown as { inputs: unknown[]; outputs: unknown[] };
      explain.inputs = [];
      explain.outputs = [];
    });
    const found = check(result, "evidence-readiness");
    expect(found?.status).toBe("fail");
    expect(found?.details?.join("\n")).toContain("missing required evidence input");
  });
});
