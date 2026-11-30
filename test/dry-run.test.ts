import { describe, expect, it } from "vitest";
import { createDryRunRecorder, formatDryRunPlan } from "../src/core/dry-run.js";

describe("dry-run helpers", () => {
  it("records actions and formats a readable preview", () => {
    const recorder = createDryRunRecorder("maglio init");
    recorder.record({
      operation: "create",
      target: ".maglio/factory.yaml",
      reason: "starter blueprint"
    });
    recorder.record({
      operation: "skip",
      target: "AGENTS.md",
      reason: "already exists"
    });

    expect(recorder.plan().actions).toHaveLength(2);
    expect(recorder.format()).toBe(
      [
        "[dry-run] maglio init: no files were modified.",
        "  CREATE .maglio/factory.yaml (starter blueprint)",
        "  SKIP AGENTS.md (already exists)"
      ].join("\n")
    );
  });

  it("handles an empty dry-run plan cleanly", () => {
    expect(formatDryRunPlan({ command: "maglio scaffold", actions: [] })).toBe(
      ["[dry-run] maglio scaffold: no files were modified.", "  (no planned changes)"].join("\n")
    );
  });
});
