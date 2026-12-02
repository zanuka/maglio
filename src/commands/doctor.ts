import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { isMaglioError } from "../core/errors.js";
import { findProjectRoot } from "../core/project.js";
import { EVIDENCE_READINESS_REQUIRED_INPUTS } from "../scaffold/evidence-package.js";
import type { FactoryBlueprint } from "../schema/factory-schema.js";
import { parseFactoryYaml } from "../schema/parse.js";

export type DoctorCheckStatus = "pass" | "fail";

export interface DoctorCheck {
  id: string;
  status: DoctorCheckStatus;
  message: string;
  details?: readonly string[];
  nextAction?: string;
}

export interface DoctorOptions {
  cwd: string;
}

export interface DoctorResult {
  ok: boolean;
  rootDir: string;
  blueprintPath: string;
  checks: readonly DoctorCheck[];
}

export function runDoctor(options: DoctorOptions): DoctorResult {
  const rootDir = findProjectRoot(options.cwd);
  const blueprintPath = path.join(rootDir, ".maglio", "factory.yaml");
  const checks: DoctorCheck[] = [];

  if (!existsSync(blueprintPath)) {
    checks.push({
      id: "blueprint-exists",
      status: "fail",
      message: "Missing .maglio/factory.yaml",
      nextAction: "Run `maglio init` to create a starter factory blueprint."
    });

    return {
      ok: false,
      rootDir,
      blueprintPath,
      checks
    };
  }

  checks.push({
    id: "blueprint-exists",
    status: "pass",
    message: "Found .maglio/factory.yaml"
  });

  let blueprint: FactoryBlueprint;
  try {
    const raw = readFileSync(blueprintPath, "utf8");
    blueprint = parseFactoryYaml(raw);
    checks.push({
      id: "schema-valid",
      status: "pass",
      message: `Blueprint '${blueprint.name}' matches factory schema v${blueprint.version}`
    });
  } catch (error: unknown) {
    if (isMaglioError(error)) {
      checks.push({
        id: "schema-valid",
        status: "fail",
        message: error.message,
        details: error.details,
        nextAction: error.nextAction ?? "Fix .maglio/factory.yaml and re-run `maglio doctor`."
      });
    } else {
      checks.push({
        id: "schema-valid",
        status: "fail",
        message: error instanceof Error ? error.message : String(error),
        nextAction: "Fix .maglio/factory.yaml and re-run `maglio doctor`."
      });
    }

    return {
      ok: false,
      rootDir,
      blueprintPath,
      checks
    };
  }

  const missingPrompts: string[] = [];
  for (const stage of blueprint.stages) {
    const promptAbsPath = path.join(rootDir, stage.prompt);
    if (!existsSync(promptAbsPath)) {
      missingPrompts.push(`${stage.id}: ${stage.prompt}`);
    }
  }

  if (missingPrompts.length > 0) {
    checks.push({
      id: "stage-prompts",
      status: "fail",
      message: "One or more stage prompt files are missing.",
      details: missingPrompts,
      nextAction: "Create the missing stage prompt files or run `maglio init --force` to regenerate starter prompts."
    });
  } else {
    checks.push({
      id: "stage-prompts",
      status: "pass",
      message: `All ${blueprint.stages.length} stage prompt files exist`
    });
  }

  const unsafeStopConfigs: string[] = [];
  if (!blueprint.stopConditions.failClosed) {
    unsafeStopConfigs.push("stopConditions.failClosed is false");
  }
  for (const [profileName, profile] of Object.entries(blueprint.profiles)) {
    if (!profile.stopConditions.failClosed) {
      unsafeStopConfigs.push(`profiles.${profileName}.stopConditions.failClosed is false`);
    }
  }

  if (unsafeStopConfigs.length > 0) {
    checks.push({
      id: "stop-conditions",
      status: "fail",
      message: "Factory stop conditions must fail closed.",
      details: unsafeStopConfigs,
      nextAction: "Set `failClosed: true` on factory and profile stopConditions in .maglio/factory.yaml."
    });
  } else {
    checks.push({
      id: "stop-conditions",
      status: "pass",
      message: "Fail-closed stop conditions are configured"
    });
  }

  const reviewStage = blueprint.stages.find((stage) => stage.id === "review");
  const reviewWorker =
    reviewStage !== undefined ? blueprint.workers[reviewStage.worker] : undefined;

  if (
    reviewStage === undefined ||
    reviewWorker?.role !== "reviewer" ||
    !reviewWorker.freshSession
  ) {
    checks.push({
      id: "review-gate",
      status: "fail",
      message: "No independent review stage found.",
      nextAction:
        "Add a `review` stage assigned to a `reviewer` worker with `freshSession: true` after `verify`."
    });
  } else {
    checks.push({
      id: "review-gate",
      status: "pass",
      message: "Independent fresh-session review gate is configured"
    });

    const contractFailures: string[] = [];
    const requiredInputs = ["work-order", "verification-proof"] as const;
    for (const inputName of requiredInputs) {
      if (!reviewStage.inputs.some((input) => input.name === inputName && input.required)) {
        contractFailures.push(`stage 'review' missing required input '${inputName}'`);
      }
    }

    const promptAbsPath = path.join(rootDir, reviewStage.prompt);
    if (existsSync(promptAbsPath)) {
      const prompt = readFileSync(promptAbsPath, "utf8").toLowerCase();
      const requiredPhrases = [
        "fresh session",
        "work order",
        "re-run",
        "accept/reject"
      ] as const;
      for (const phrase of requiredPhrases) {
        if (!prompt.includes(phrase)) {
          contractFailures.push(`stage 'review' prompt missing required contract text '${phrase}'`);
        }
      }
    }

    if (contractFailures.length > 0) {
      checks.push({
        id: "review-contract",
        status: "fail",
        message: "Independent review contract is incomplete.",
        details: contractFailures,
        nextAction:
          "Ensure the `review` stage uses a fresh-session reviewer, requires work-order + verification-proof inputs, and emits a prompt that mandates plan re-check, verification re-run, and accept/reject rationale."
      });
    } else {
      checks.push({
        id: "review-contract",
        status: "pass",
        message: "Independent review contract requires plan re-check and verification re-run"
      });
    }
  }

  const explainStage = blueprint.stages.find((stage) => stage.id === "explain");
  if (explainStage === undefined) {
    checks.push({
      id: "evidence-readiness",
      status: "fail",
      message: "No explain/evidence readiness stage found.",
      nextAction: "Add an `explain` stage that requires verification-proof and merge-risk-summary before PR-ready."
    });
  } else {
    const evidenceFailures: string[] = [];
    for (const inputName of EVIDENCE_READINESS_REQUIRED_INPUTS) {
      if (!explainStage.inputs.some((input) => input.name === inputName && input.required)) {
        evidenceFailures.push(`stage 'explain' missing required evidence input '${inputName}'`);
      }
    }

    const evidenceOutput = explainStage.outputs.find((output) => output.name === "evidence-package");
    if (evidenceOutput === undefined || evidenceOutput.required !== true) {
      evidenceFailures.push("stage 'explain' must require an `evidence-package` output");
    } else if (evidenceOutput.path === undefined || evidenceOutput.path.length === 0) {
      evidenceFailures.push("stage 'explain' evidence-package output must declare a concrete path");
    }

    const promptAbsPath = path.join(rootDir, explainStage.prompt);
    if (existsSync(promptAbsPath)) {
      const prompt = readFileSync(promptAbsPath, "utf8").toLowerCase();
      const requiredPhrases = [
        "evidence package",
        "verification-proof",
        "merge-risk-summary",
        "not ready",
        "deferred"
      ] as const;
      for (const phrase of requiredPhrases) {
        if (!prompt.includes(phrase)) {
          evidenceFailures.push(`stage 'explain' prompt missing required readiness text '${phrase}'`);
        }
      }
    }

    if (evidenceFailures.length > 0) {
      checks.push({
        id: "evidence-readiness",
        status: "fail",
        message: "Evidence package readiness contract is incomplete.",
        details: evidenceFailures,
        nextAction:
          "Ensure `explain` requires verification-proof, merge-risk-summary, review-report, and owner-manual, emits an evidence-package path, and fails closed when evidence is missing."
      });
    } else {
      checks.push({
        id: "evidence-readiness",
        status: "pass",
        message: "Evidence package readiness contract fails closed without required proof"
      });
    }
  }

  const ok = checks.every((check) => check.status === "pass");

  return {
    ok,
    rootDir,
    blueprintPath,
    checks
  };
}

export function formatDoctorResult(result: DoctorResult): string {
  const lines: string[] = [];

  for (const check of result.checks) {
    const badge = check.status === "pass" ? "PASS" : "FAIL";
    lines.push(`[${badge}] ${check.id}: ${check.message}`);
    if (check.details !== undefined) {
      for (const detail of check.details) {
        lines.push(`  - ${detail}`);
      }
    }
    if (check.nextAction !== undefined) {
      lines.push(`  Next step: ${check.nextAction}`);
    }
  }

  lines.push(result.ok ? "Factory doctor passed." : "Factory doctor found issues.");
  return lines.join("\n");
}
