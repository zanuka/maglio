import { describe, expect, it } from "vitest";
import { MaglioError, formatError, isMaglioError } from "../src/core/errors.js";

describe("MaglioError and formatError", () => {
  it("formats a user error with details and next action", () => {
    const error = new MaglioError({
      code: "CONFIG_MISSING",
      message: "Could not find .maglio/factory.yaml",
      details: ["Searched from /repo"],
      nextAction: "Run `maglio init` to create a starter blueprint."
    });

    expect(isMaglioError(error)).toBe(true);
    expect(error.kind).toBe("user");
    expect(formatError(error)).toBe(
      [
        "Error [CONFIG_MISSING]: Could not find .maglio/factory.yaml",
        "  - Searched from /repo",
        "Next step: Run `maglio init` to create a starter blueprint."
      ].join("\n")
    );
  });

  it("formats a system error distinctly from a user error", () => {
    const error = new MaglioError({
      code: "IO_FAILURE",
      kind: "system",
      message: "Failed to write file",
      nextAction: "Check filesystem permissions and retry."
    });

    expect(formatError(error)).toContain("System Error [IO_FAILURE]: Failed to write file");
    expect(formatError(error)).toContain("Next step: Check filesystem permissions and retry.");
  });

  it("formats unknown errors with an actionable fallback", () => {
    const formatted = formatError(new Error("boom"));
    expect(formatted).toContain("System Error [UNEXPECTED]: boom");
    expect(formatted).toContain("Next step:");
  });
});
