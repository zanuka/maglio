export type MaglioErrorKind = "user" | "system";

export interface MaglioErrorOptions {
  code: string;
  message: string;
  kind?: MaglioErrorKind;
  nextAction?: string;
  details?: readonly string[];
  cause?: unknown;
}

export class MaglioError extends Error {
  readonly code: string;
  readonly kind: MaglioErrorKind;
  readonly nextAction: string | undefined;
  readonly details: readonly string[];

  constructor(options: MaglioErrorOptions) {
    super(options.message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "MaglioError";
    this.code = options.code;
    this.kind = options.kind ?? "user";
    this.nextAction = options.nextAction;
    this.details = options.details ?? [];
  }
}

export function isMaglioError(value: unknown): value is MaglioError {
  return value instanceof MaglioError;
}

export function formatError(error: unknown): string {
  if (isMaglioError(error)) {
    const label = error.kind === "user" ? "Error" : "System Error";
    const lines: string[] = [`${label} [${error.code}]: ${error.message}`];
    for (const detail of error.details) {
      lines.push(`  - ${detail}`);
    }
    if (error.nextAction !== undefined) {
      lines.push(`Next step: ${error.nextAction}`);
    }
    return lines.join("\n");
  }

  if (error instanceof Error) {
    return [
      `System Error [UNEXPECTED]: ${error.message}`,
      "Next step: Re-run with valid inputs or open an issue with the full error output."
    ].join("\n");
  }

  return [
    `System Error [UNEXPECTED]: ${String(error)}`,
    "Next step: Re-run with valid inputs or open an issue with the full error output."
  ].join("\n");
}
