import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { runDoctor } from "../src/commands/doctor.js";
import { runEval } from "../src/commands/eval.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const examples = ["light-hitl", "overnight", "fullstack-web"] as const;

describe("example factory configs", () => {
  for (const example of examples) {
    it(`${example} passes maglio doctor`, () => {
      const result = runDoctor({ cwd: path.join(repoRoot, "examples", example) });
      expect(result.ok).toBe(true);
    });

    it(`${example} passes maglio eval`, () => {
      const result = runEval({ cwd: path.join(repoRoot, "examples", example) });
      expect(result.ok).toBe(true);
    });
  }
});
