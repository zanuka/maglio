export type DryRunOperation = "create" | "update" | "skip" | "delete";

export interface DryRunAction {
  operation: DryRunOperation;
  target: string;
  reason?: string;
}

export interface DryRunPlan {
  command: string;
  actions: readonly DryRunAction[];
}

export interface DryRunRecorder {
  record(action: DryRunAction): void;
  plan(): DryRunPlan;
  format(): string;
}

export function formatDryRunPlan(plan: DryRunPlan): string {
  const header = `[dry-run] ${plan.command}: no files were modified.`;
  if (plan.actions.length === 0) {
    return `${header}\n  (no planned changes)`;
  }

  const lines: string[] = [header];
  for (const action of plan.actions) {
    const suffix = action.reason !== undefined ? ` (${action.reason})` : "";
    lines.push(`  ${action.operation.toUpperCase()} ${action.target}${suffix}`);
  }
  return lines.join("\n");
}

export function createDryRunRecorder(command: string): DryRunRecorder {
  const actions: DryRunAction[] = [];

  return {
    record(action: DryRunAction): void {
      actions.push(action);
    },
    plan(): DryRunPlan {
      return {
        command,
        actions: [...actions]
      };
    },
    format(): string {
      return formatDryRunPlan({
        command,
        actions: [...actions]
      });
    }
  };
}
