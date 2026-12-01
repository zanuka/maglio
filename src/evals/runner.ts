import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { FactoryBlueprint } from "../schema/factory-schema.js";
import type { EvalAssertion, EvalScenario, EvalSuite } from "./schema.js";

export type AssertionStatus = "pass" | "fail" | "skip";

export interface AssertionResult {
  type: EvalAssertion["type"];
  status: AssertionStatus;
  message: string;
}

export interface ScenarioResult {
  id: string;
  description: string;
  passed: boolean;
  assertions: readonly AssertionResult[];
}

export interface SuiteResult {
  name: string;
  filePath: string;
  passedCount: number;
  totalCount: number;
  passRate: number;
  passThreshold: number;
  passed: boolean;
  scenarios: readonly ScenarioResult[];
}

export interface EvalReport {
  ok: boolean;
  suites: readonly SuiteResult[];
  totalScenarios: number;
  passedScenarios: number;
  overallPassRate: number;
}

export interface EvalBaseline {
  overallPassRate: number;
  scenarios: Record<string, boolean>;
}

export interface BaselineDiff {
  passRateDelta: number;
  regressions: readonly string[];
  improvements: readonly string[];
}

function evaluateAssertion(
  assertion: EvalAssertion,
  blueprint: FactoryBlueprint,
  rootDir: string
): AssertionResult {
  if (assertion.type === "llm-rubric") {
    return {
      type: "llm-rubric",
      status: "skip",
      message: `Skipped offline LLM rubric: ${assertion.rubric}`
    };
  }

  const stage = blueprint.stages.find((item) => item.id === assertion.stage);
  if (stage === undefined) {
    return {
      type: assertion.type,
      status: "fail",
      message: `Stage '${assertion.stage}' not found in blueprint`
    };
  }

  if (assertion.type === "routing") {
    if (typeof stage.to === "string") {
      if (stage.to === assertion.expectedTarget && assertion.whenIncludes === undefined) {
        return {
          type: "routing",
          status: "pass",
          message: `Stage '${stage.id}' routes directly to '${assertion.expectedTarget}'`
        };
      }
      return {
        type: "routing",
        status: "fail",
        message: `Stage '${stage.id}' routes to '${stage.to}', expected '${assertion.expectedTarget}'`
      };
    }

    const matched = stage.to.some((branch) => {
      if (branch.to !== assertion.expectedTarget) {
        return false;
      }
      if (assertion.whenIncludes === undefined) {
        return true;
      }
      return (branch.when ?? "").toLowerCase().includes(assertion.whenIncludes.toLowerCase());
    });

    if (matched) {
      return {
        type: "routing",
        status: "pass",
        message: `Stage '${stage.id}' routes to '${assertion.expectedTarget}'${assertion.whenIncludes !== undefined ? ` when '${assertion.whenIncludes}'` : ""}`
      };
    }

    return {
      type: "routing",
      status: "fail",
      message: `Stage '${stage.id}' does not route to '${assertion.expectedTarget}'${assertion.whenIncludes !== undefined ? ` with condition '${assertion.whenIncludes}'` : ""}`
    };
  }

  if (assertion.type === "stage-contract") {
    const failures: string[] = [];

    if (assertion.requireHumanGate !== undefined && stage.humanGate !== assertion.requireHumanGate) {
      failures.push(`expected humanGate=${String(assertion.requireHumanGate)}, got ${String(stage.humanGate)}`);
    }

    if (assertion.requireWorkerRole !== undefined) {
      const worker = blueprint.workers[stage.worker];
      if (worker?.role !== assertion.requireWorkerRole) {
        failures.push(`expected worker role '${assertion.requireWorkerRole}', got '${worker?.role ?? "unknown"}'`);
      }
    }

    if (assertion.requireInputs !== undefined) {
      for (const reqInput of assertion.requireInputs) {
        if (!stage.inputs.some((item) => item.name === reqInput)) {
          failures.push(`missing input '${reqInput}'`);
        }
      }
    }

    if (assertion.requireOutputs !== undefined) {
      for (const reqOutput of assertion.requireOutputs) {
        if (!stage.outputs.some((item) => item.name === reqOutput)) {
          failures.push(`missing output '${reqOutput}'`);
        }
      }
    }

    if (failures.length > 0) {
      return {
        type: "stage-contract",
        status: "fail",
        message: `Stage '${stage.id}' contract failed: ${failures.join("; ")}`
      };
    }

    return {
      type: "stage-contract",
      status: "pass",
      message: `Stage '${stage.id}' satisfies contract assertions`
    };
  }

  if (assertion.type === "evidence-required") {
    const missing = assertion.artifacts.filter(
      (artifact) => !stage.inputs.some((input) => input.name === artifact && input.required)
    );
    if (missing.length > 0) {
      return {
        type: "evidence-required",
        status: "fail",
        message: `Stage '${stage.id}' missing required evidence input(s): ${missing.join(", ")}`
      };
    }
    return {
      type: "evidence-required",
      status: "pass",
      message: `Stage '${stage.id}' requires evidence: ${assertion.artifacts.join(", ")}`
    };
  }

  const promptPath = path.join(rootDir, stage.prompt);
  if (!existsSync(promptPath)) {
    return {
      type: "prompt-contains",
      status: "fail",
      message: `Stage prompt file '${stage.prompt}' does not exist`
    };
  }

  const content = readFileSync(promptPath, "utf8");
  const missingPhrases = assertion.includes.filter((phrase) => !content.includes(phrase));
  if (missingPhrases.length > 0) {
    return {
      type: "prompt-contains",
      status: "fail",
      message: `Prompt '${stage.prompt}' missing expected text: ${missingPhrases.join(", ")}`
    };
  }

  return {
    type: "prompt-contains",
    status: "pass",
    message: `Prompt '${stage.prompt}' contains all required sections`
  };
}

export function evaluateScenario(
  scenario: EvalScenario,
  blueprint: FactoryBlueprint,
  rootDir: string
): ScenarioResult {
  const assertions = scenario.assertions.map((assertion) =>
    evaluateAssertion(assertion, blueprint, rootDir)
  );
  const passed = assertions.every((item) => item.status !== "fail");

  return {
    id: scenario.id,
    description: scenario.description,
    passed,
    assertions
  };
}

export function evaluateSuite(
  suite: EvalSuite,
  filePath: string,
  blueprint: FactoryBlueprint,
  rootDir: string
): SuiteResult {
  const scenarios = suite.scenarios.map((scenario) => evaluateScenario(scenario, blueprint, rootDir));
  const passedCount = scenarios.filter((item) => item.passed).length;
  const totalCount = scenarios.length;
  const passRate = totalCount === 0 ? 1 : passedCount / totalCount;
  const passed = passRate >= suite.passThreshold;

  return {
    name: suite.name,
    filePath,
    passedCount,
    totalCount,
    passRate,
    passThreshold: suite.passThreshold,
    passed,
    scenarios
  };
}

export function toEvalBaseline(report: EvalReport): EvalBaseline {
  const scenarios: Record<string, boolean> = {};
  for (const suite of report.suites) {
    for (const scenario of suite.scenarios) {
      scenarios[`${suite.name}:${scenario.id}`] = scenario.passed;
    }
  }
  return {
    overallPassRate: report.overallPassRate,
    scenarios
  };
}

export function compareWithBaseline(report: EvalReport, baseline: EvalBaseline): BaselineDiff {
  const regressions: string[] = [];
  const improvements: string[] = [];

  for (const suite of report.suites) {
    for (const scenario of suite.scenarios) {
      const key = `${suite.name}:${scenario.id}`;
      const previous = baseline.scenarios[key];
      if (previous === true && !scenario.passed) {
        regressions.push(key);
      } else if (previous === false && scenario.passed) {
        improvements.push(key);
      }
    }
  }

  return {
    passRateDelta: report.overallPassRate - baseline.overallPassRate,
    regressions,
    improvements
  };
}

export function formatEvalScorecard(report: EvalReport, diff?: BaselineDiff): string {
  const lines: string[] = ["Maglio Eval Scorecard", ""];

  for (const suite of report.suites) {
    const badge = suite.passed ? "PASS" : "FAIL";
    const pct = Math.round(suite.passRate * 100);
    const thresholdPct = Math.round(suite.passThreshold * 100);
    lines.push(
      `[${badge}] ${suite.name}: ${suite.passedCount}/${suite.totalCount} (${pct}%, threshold ${thresholdPct}%)`
    );

    for (const scenario of suite.scenarios) {
      const sBadge = scenario.passed ? "PASS" : "FAIL";
      lines.push(`  [${sBadge}] ${scenario.id} - ${scenario.description}`);
      for (const assertion of scenario.assertions) {
        if (assertion.status === "fail") {
          lines.push(`    - FAIL (${assertion.type}): ${assertion.message}`);
        } else if (assertion.status === "skip") {
          lines.push(`    - SKIP (${assertion.type}): ${assertion.message}`);
        }
      }
    }
  }

  const overallPct = Math.round(report.overallPassRate * 100);
  lines.push("");
  lines.push(`Overall: ${report.passedScenarios}/${report.totalScenarios} scenarios passed (${overallPct}%)`);

  if (diff !== undefined) {
    const deltaPct = Math.round(diff.passRateDelta * 100);
    const sign = deltaPct >= 0 ? "+" : "";
    lines.push(`Baseline delta: ${sign}${deltaPct}%`);
    if (diff.regressions.length > 0) {
      lines.push(`Regressions: ${diff.regressions.join(", ")}`);
    }
    if (diff.improvements.length > 0) {
      lines.push(`Improvements: ${diff.improvements.join(", ")}`);
    }
  }

  lines.push(report.ok ? "Eval passed." : "Eval failed.");
  return lines.join("\n");
}
