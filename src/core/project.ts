import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export type ProjectStack = "typescript" | "node" | "python" | "rust" | "go" | "generic";
export type PackageManager = "npm" | "pnpm" | "yarn" | "unknown";

export interface DetectedProject {
  name: string;
  rootDir: string;
  stack: ProjectStack;
  packageManager: PackageManager;
}

export function findProjectRoot(startDir: string): string {
  let current = path.resolve(startDir);

  while (true) {
    if (
      existsSync(path.join(current, ".git")) ||
      existsSync(path.join(current, ".maglio")) ||
      existsSync(path.join(current, "package.json"))
    ) {
      return current;
    }

    const parent = path.dirname(current);
    if (parent === current) {
      return path.resolve(startDir);
    }
    current = parent;
  }
}

function readPackageName(rootDir: string): string | undefined {
  const pkgPath = path.join(rootDir, "package.json");
  if (!existsSync(pkgPath)) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(readFileSync(pkgPath, "utf8")) as { name?: unknown };
    if (typeof parsed.name === "string" && parsed.name.trim().length > 0) {
      return parsed.name.trim();
    }
  } catch {
    return undefined;
  }

  return undefined;
}

function detectPackageManager(rootDir: string): PackageManager {
  if (existsSync(path.join(rootDir, "pnpm-lock.yaml"))) {
    return "pnpm";
  }
  if (existsSync(path.join(rootDir, "yarn.lock"))) {
    return "yarn";
  }
  if (existsSync(path.join(rootDir, "package-lock.json")) || existsSync(path.join(rootDir, "package.json"))) {
    return "npm";
  }
  return "unknown";
}

function detectStack(rootDir: string): ProjectStack {
  if (existsSync(path.join(rootDir, "tsconfig.json"))) {
    return "typescript";
  }
  if (existsSync(path.join(rootDir, "package.json"))) {
    return "node";
  }
  if (existsSync(path.join(rootDir, "pyproject.toml")) || existsSync(path.join(rootDir, "requirements.txt"))) {
    return "python";
  }
  if (existsSync(path.join(rootDir, "Cargo.toml"))) {
    return "rust";
  }
  if (existsSync(path.join(rootDir, "go.mod"))) {
    return "go";
  }
  return "generic";
}

export function detectProject(startDir: string): DetectedProject {
  const rootDir = findProjectRoot(startDir);
  const name = readPackageName(rootDir) ?? path.basename(rootDir);

  return {
    name,
    rootDir,
    stack: detectStack(rootDir),
    packageManager: detectPackageManager(rootDir)
  };
}
