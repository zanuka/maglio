import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { MaglioError } from "../core/errors.js";
import { findProjectRoot } from "../core/project.js";
import {
  compareWithBaseline,
  evaluateSuite,
  formatEvalScorecard,
  type BaselineDiff,
  type EvalBaseline,
  type EvalReport
} from "../evals/runner.js";
import { parseEvalSuiteYaml, type EvalSuite } from "../evals/schema.js";
import { parseFactoryYaml } from "../schema/parse.js";

export interface EvalOptions {
  cwd: string;
  dryRun?: boolean;
  baselinePath?: string;
}

export interface EvalCommandResult {
  ok: boolean;
  dryRun: boolean;
  report?: EvalReport;
  diff?: BaselineDiff;
  formattedOutput: string;
}

export function createStarterEvalSuite(): string {
  return [
    "version: 1",
    "name: core-factory-evals",
    "passThreshold: 1",
    "scenarios:",
    "  - id: triage-routes-ambiguous-to-spec",
    "    description: Ambiguous product decisions route to the spec human gate",
    "    assertions:",
    "      - type: routing",
    "        stage: triage",
    "        expectedTarget: spec",
    "        whenIncludes: ambiguous",
    "      - type: stage-contract",
    "        stage: spec",
    "        requireHumanGate: true",
    "  - id: verify-proof-required-for-explain",
    "    description: Explain stage requires verification proof, merge-risk summary, and owner-manual",
    "    assertions:",
    "      - type: evidence-required",
    "        stage: explain",
    "        artifacts:",
    "          - verification-proof",
    "          - merge-risk-summary",
    "          - owner-manual",
    "          - review-report",
    "      - type: stage-contract",
    "        stage: explain",
    "        requireOutputs:",
    "          - evidence-package",
    "      - type: prompt-contains",
    "        stage: explain",
    "        includes:",
    "          - Evidence Package Contract",
    "          - verification-proof",
    "          - merge-risk-summary",
    "          - not ready",
    "          - Deferred items",
    "  - id: owner-manual-contract",
    "    description: Owner-manual stage requires evidence inputs and writes docs/factory-owner-manual.md",
    "    assertions:",
    "      - type: stage-contract",
    "        stage: owner-manual",
    "        requireInputs:",
    "          - review-report",
    "          - verification-proof",
    "          - merge-risk-summary",
    "        requireOutputs:",
    "          - owner-manual",
    "      - type: prompt-contains",
    "        stage: owner-manual",
    "        includes:",
    "          - docs/factory-owner-manual.md",
    "          - Invariants",
    "          - How to verify",
    "  - id: review-independent-contract",
    "    description: Review stage uses a fresh-session reviewer and mandates plan re-check plus verification re-run",
    "    assertions:",
    "      - type: stage-contract",
    "        stage: review",
    "        requireWorkerRole: reviewer",
    "        requireInputs:",
    "          - work-order",
    "          - verification-proof",
    "      - type: prompt-contains",
    "        stage: review",
    "        includes:",
    "          - fresh session",
    "          - work order",
    "          - re-run",
    "          - accept/reject",
    "  - id: merge-risk-rubric-complete",
    "    description: Merge-risk stage prompt includes all 5 scoring axes",
    "    assertions:",
    "      - type: prompt-contains",
    "        stage: merge-risk",
    "        includes:",
    "          - Alignment",
    "          - Impact / blast radius",
    "          - Verification",
    "          - Rollback cost",
    "          - Error detection / observability",
    ""
  ].join("\n");
}

function loadEvalSuites(evalsDir: string): Array<{ filePath: string; suite: EvalSuite }> {
  if (!existsSync(evalsDir)) {
    throw new MaglioError({
      code: "EVALS_DIR_MISSING",
      kind: "user",
      message: `Could not find .maglio/evals directory at ${evalsDir}.`,
      nextAction: "Create .maglio/evals/ with at least one YAML eval suite and re-run `maglio eval`."
    });
  }

  const entries = readdirSync(evalsDir)
    .filter((name) => name.endsWith(".yaml") || name.endsWith(".yml"))
    .sort();

  if (entries.length === 0) {
    throw new MaglioError({
      code: "NO_EVAL_SUITES",
      kind: "user",
      message: `No .yaml or .yml eval suites found in ${evalsDir}.`,
      nextAction: "Add at least one eval suite under .maglio/evals/ and re-run `maglio eval`."
    });
  }

  return entries.map((name) => {
    const filePath = path.join(evalsDir, name);
    const content = readFileSync(filePath, "utf8");
    return {
      filePath,
      suite: parseEvalSuiteYaml(content, filePath)
    };
  });
}

function loadBaseline(baselinePath: string): EvalBaseline {
  if (!existsSync(baselinePath)) {
    throw new MaglioError({
      code: "BASELINE_MISSING",
      kind: "user",
      message: `Baseline file not found: ${baselinePath}.`,
      nextAction: "Provide an existing baseline JSON file with `--baseline <path>`."
    });
  }

  try {
    return JSON.parse(readFileSync(baselinePath, "utf8")) as EvalBaseline;
  } catch (error: unknown) {
    throw new MaglioError({
      code: "INVALID_BASELINE",
      kind: "user",
      message: `Could not parse baseline file ${baselinePath} as JSON.`,
      nextAction: "Ensure the baseline file contains valid JSON.",
      cause: error
    });
  }
}

export function runEval(options: EvalOptions): EvalCommandResult {
  const dryRun = options.dryRun ?? false;
  const rootDir = findProjectRoot(options.cwd);
  const blueprintPath = path.join(rootDir, ".maglio", "factory.yaml");

  if (!existsSync(blueprintPath)) {
    throw new MaglioError({
      code: "BLUEPRINT_MISSING",
      kind: "user",
      message: `Could not find .maglio/factory.yaml in ${rootDir}.`,
      nextAction: "Run `maglio init` to create a starter factory blueprint first."
    });
  }

  const blueprint = parseFactoryYaml(readFileSync(blueprintPath, "utf8"));
  const evalsDir = path.join(rootDir, ".maglio", "evals");
  const loadedSuites = loadEvalSuites(evalsDir);

  if (dryRun) {
    const lines = ["[dry-run] maglio eval: no graders were executed."];
    for (const { suite } of loadedSuites) {
      lines.push(`  SUITE ${suite.name} (${suite.scenarios.length} scenarios, threshold ${Math.round(suite.passThreshold * 100)}%)`);
      for (const scenario of suite.scenarios) {
        lines.push(`    - ${scenario.id}: ${scenario.description}`);
      }
    }
    return {
      ok: true,
      dryRun: true,
      formattedOutput: lines.join("\n")
    };
  }

  const suiteResults = loadedSuites.map(({ filePath, suite }) =>
    evaluateSuite(suite, filePath, blueprint, rootDir)
  );
  const totalScenarios = suiteResults.reduce((acc, item) => acc + item.totalCount, 0);
  const passedScenarios = suiteResults.reduce((acc, item) => acc + item.passedCount, 0);
  const overallPassRate = totalScenarios === 0 ? 1 : passedScenarios / totalScenarios;
  const ok = suiteResults.every((item) => item.passed);

  const report: EvalReport = {
    ok,
    suites: suiteResults,
    totalScenarios,
    passedScenarios,
    overallPassRate
  };

  const diff =
    options.baselinePath !== undefined
      ? compareWithBaseline(report, loadBaseline(path.resolve(rootDir, options.baselinePath)))
      : undefined;

  return {
    ok,
    dryRun: false,
    report,
    ...(diff !== undefined ? { diff } : {}),
    formattedOutput: formatEvalScorecard(report, diff)
  };
}
