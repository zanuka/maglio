import type { DoctorCheck } from "../commands/doctor.js";
import { TERMINAL_STAGE_ID, type FactoryBlueprint, type StageConfig } from "../schema/factory-schema.js";

/** Stages that must stay reachable so the review and evidence gates cannot be silently routed around. */
export const REACHABLE_GATE_STAGES = ["review", "explain"] as const;

function branchesOf(stage: StageConfig): ReadonlyArray<{ to: string; when?: string | undefined }> {
  return typeof stage.to === "string" ? [{ to: stage.to }] : stage.to;
}

/**
 * Multi-branch routing must be unambiguous: every branch except at most one trailing
 * default carries a distinct `when`. (The schema already rejects "no `when` at all".)
 */
export function checkRoutingAmbiguity(blueprint: FactoryBlueprint): DoctorCheck {
  const problems: string[] = [];

  for (const stage of blueprint.stages) {
    if (typeof stage.to === "string" || stage.to.length < 2) {
      continue;
    }
    const unconditional = stage.to.map((branch, index) => ({ branch, index })).filter(({ branch }) => branch.when === undefined);
    const onlyDefault = unconditional.length === 1 ? unconditional[0] : undefined;
    if (unconditional.length > 1) {
      problems.push(
        `stage '${stage.id}' has ${unconditional.length} branches without a 'when' (${unconditional
          .map(({ branch }) => branch.to)
          .join(", ")}); only one default branch is allowed`
      );
    } else if (onlyDefault !== undefined && onlyDefault.index !== stage.to.length - 1) {
      problems.push(
        `stage '${stage.id}' has a default branch to '${onlyDefault.branch.to}' that is not last; it would shadow later branches`
      );
    }

    const seen = new Map<string, string>();
    for (const branch of stage.to) {
      if (branch.when === undefined) {
        continue;
      }
      const key = branch.when.trim().toLowerCase();
      const previous = seen.get(key);
      if (previous !== undefined) {
        problems.push(`stage '${stage.id}' routes '${branch.when}' to both '${previous}' and '${branch.to}'`);
      } else {
        seen.set(key, branch.to);
      }
    }
  }

  if (problems.length > 0) {
    return {
      id: "routing-ambiguity",
      status: "fail",
      message: "Multi-branch stage routing is ambiguous.",
      details: problems,
      nextAction:
        "Give every branch of a multi-branch `to` a distinct `when` condition, keeping at most one unconditional default branch last."
    };
  }
  return { id: "routing-ambiguity", status: "pass", message: "Multi-branch routing is unambiguous" };
}

function reachableStages(blueprint: FactoryBlueprint): ReadonlySet<string> {
  const byId = new Map(blueprint.stages.map((stage) => [stage.id, stage] as const));
  const seen = new Set<string>();
  const queue = [blueprint.entryStage];
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
    if (seen.has(id) || id === TERMINAL_STAGE_ID) {
      continue;
    }
    seen.add(id);
    const stage = byId.get(id);
    if (stage !== undefined) {
      for (const branch of branchesOf(stage)) {
        queue.push(branch.to);
      }
    }
  }
  return seen;
}

/** A review or explain stage that nothing routes to is a gate in name only. */
export function checkGateReachability(blueprint: FactoryBlueprint): DoctorCheck {
  const reachable = reachableStages(blueprint);
  const unreachable = REACHABLE_GATE_STAGES.filter(
    (id) => blueprint.stages.some((stage) => stage.id === id) && !reachable.has(id)
  ).map((id) => `stage '${id}' is not reachable from entryStage '${blueprint.entryStage}'`);

  if (unreachable.length > 0) {
    return {
      id: "gate-reachability",
      status: "fail",
      message: "A review or evidence gate stage is unreachable, so it would never run.",
      details: unreachable,
      nextAction: "Route a path from entryStage through `review` and `explain` using each stage's `to` field, then re-run `maglio doctor`."
    };
  }
  return { id: "gate-reachability", status: "pass", message: "Review and explain gates are reachable from the entry stage" };
}

/** Auto-merge without a human approval before PR removes the last human gate. */
export function checkAutonomyGates(blueprint: FactoryBlueprint): DoctorCheck {
  const problems = Object.entries(blueprint.profiles)
    .filter(([, profile]) => profile.allowAutoMerge && !profile.requireHumanApprovalBeforePr)
    .map(([name]) => `profiles.${name} sets allowAutoMerge: true and requireHumanApprovalBeforePr: false`);

  if (problems.length > 0) {
    return {
      id: "autonomy-gates",
      status: "fail",
      message: "A profile removes every human gate before merge.",
      details: problems,
      nextAction:
        "Set `requireHumanApprovalBeforePr: true` or `allowAutoMerge: false` on the listed profiles; autonomy should expand only after review gates are trusted."
    };
  }
  return { id: "autonomy-gates", status: "pass", message: "Every profile keeps a human gate before merge" };
}

export function runUnsafeConfigChecks(blueprint: FactoryBlueprint): DoctorCheck[] {
  return [checkRoutingAmbiguity(blueprint), checkGateReachability(blueprint), checkAutonomyGates(blueprint)];
}
