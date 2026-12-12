# Contributing to Maglio

Thanks for your interest in contributing. Maglio is being developed in public and we welcome thoughtful collaboration.

## Getting Started

1. Read the [README](./README.md), [STRATEGY.md](./STRATEGY.md), and [ROADMAP](./ROADMAP.md) to understand the current focus.
2. Review [AGENTS.md](./AGENTS.md) — it contains the project principles that apply to both human and AI contributors.
3. Look at open issues. Early-stage issues are the best place to start.

## Development Setup

```bash
git clone <repo-url>
cd maglio
pnpm install
pnpm typecheck
pnpm lint
pnpm build
pnpm test
```

After `pnpm build`, run the local CLI with:

```bash
pnpm maglio --help
pnpm maglio init
pnpm maglio scaffold
```

(`pnpm maglio` maps to `node ./dist/bin/maglio.js`. Use `pnpm dev -- --help` to run from TypeScript without a build.)

## How to Contribute

### Issues

- Search existing issues before opening a new one.
- Use clear titles and include reproduction steps or concrete examples when reporting bugs.
- For feature ideas, explain the problem you’re trying to solve and how it fits the current roadmap.

### Pull Requests

- Keep PRs focused. Small, reviewable changes are preferred over large ones.
- Update documentation (README, ROADMAP, AGENTS.md, STRATEGY.md) when behavior or public surface changes.
- Prefer adding tests for core domain logic (factory schema, stage emitters, recipe loading) when practical.
- Follow the coding standards outlined in `AGENTS.md` and the Cursor rules.

### High-leverage contribution areas

While the foundation is forming, the most useful contributions are:

- Feedback on the declarative factory schema and stage model
- Starter recipes for common project shapes
- Clear examples of stop conditions and circuit breakers
- Documentation that helps someone scaffold their first factory

### Commit Messages

Use clear, conventional messages:

```
feat: add factory.yaml schema validation
fix: make scaffold idempotent when AGENTS.md already exists
docs: clarify light vs overnight profiles
chore: update dependencies
```

## Authoring Recipes

Recipes are Maglio’s primary open-source contribution surface.
They package shareable factory defaults, stage sets, verification skill templates, and starter evals so teams can reuse battle-tested patterns without forking Maglio.

### Built-in recipes

Maglio ships these recipes under `recipes/`:

| Recipe id | Use when | Notes |
|-----------|----------|-------|
| `fullstack-web` | TypeScript full-stack web apps with UI/API/browser verification | Opts into the pluggable `proof` demo stage (`optInStages: [proof]`) between `verify` and `review` |
| `ts-cli-library` | TypeScript CLIs and libraries focused on typecheck, package exports, and CLI smoke checks | Omits `proof`; inherits the lean starter stage line |

Apply one with:

```bash
maglio init --recipe fullstack-web
maglio init --recipe ts-cli-library
```

Both commands write a complete `.maglio/factory.yaml`, stage prompts, a verification skill template (`.maglio/skills/verify.md`), and starter evals under `.maglio/evals/` that should pass `maglio doctor`.

### Recipe layout

Each recipe lives in its own directory:

```
recipes/<recipe-id>/
  recipe.yaml
```

Project-local recipes can also live under `.maglio/recipes/<recipe-id>/recipe.yaml`.
Project recipes override built-ins with the same `id`.

### `recipe.yaml` format

```yaml
version: 1
id: my-recipe                 # must match the directory name
name: Human-readable name
description: What this recipe optimizes for
assumptions:
  stack: typescript-web
  teamSize: solo-to-small-team
  autonomy: progressive
  notes: Optional context for adopters
defaults:                     # optional overrides merged onto the core starter blueprint
  defaultProfile: light
  description: Factory description written into factory.yaml
  stopConditions:             # optional; must remain fail-closed
    maxIterations: 5
    maxConsecutiveFailures: 2
    failClosed: true
    stopOn:
      - missing-spec
      - failing-tests
  # workers / profiles / entryStage / stages may also be provided
optInStages:                  # optional pluggable stages inserted onto the starter line
  - proof                     # verify → proof → review (UI-heavy recipes)
verificationSkillTemplate: |  # optional markdown written to .maglio/skills/verify.md
  # Verification Skill
  ...
evals:                        # optional starter suites written to .maglio/evals/
  - filename: my-recipe.yaml
    content: |
      version: 1
      name: my-recipe-evals
      passThreshold: 1
      scenarios:
        - id: example
          description: ...
          assertions:
            - type: routing
              stage: triage
              expectedTarget: spec
              whenIncludes: ambiguous
```

### Contribution checklist for a new recipe

1. Add `recipes/<id>/recipe.yaml` with `id` matching the directory name.
2. Document stack, team size, and autonomy assumptions.
3. Keep stop conditions fail-closed and include an independent fresh-session review stage (or inherit the core starter stages).
4. Include a verification skill template tailored to the project shape.
5. Include at least one starter eval suite that exercises triage/spec gating and evidence requirements.
6. Add or update tests proving `maglio init --recipe <id>` passes `maglio doctor`.
7. Mention the recipe in this guide’s built-in table when contributing to Maglio core.

Concrete, reviewable factory trees live under [examples/](./examples/) (`light-hitl`, `overnight`, and recipe-derived `fullstack-web`).
Use them as references when authoring recipes or documenting progressive autonomy.

### Custom stages

Custom stage ids fall back to Maglio’s generic stage emitter.
Prefer contributing focused stage modules under `src/stages/` when a pattern is broadly reusable; keep recipe-specific wording in the recipe’s verification skill template and evals.

The optional `proof` / demo stage is first-class and recipe-opt-in (`optInStages: [proof]`).
It stays outside the builder loop and writes a local `.maglio/artifacts/proof-demo.md` walkthrough package.

For the full stage contract, registry path, generic vs first-class guidance, optional proof docs, and a worked `api-contract` example (typed inputs/outputs, routing, fail-closed stop conditions), see [docs/custom-stages.md](./docs/custom-stages.md).

**Do not** add a custom stage that blends planning, execution, and independent review into one unsupervised loop.
Maglio scaffolds contracts; it does not become the agent runtime.

### Schema changes and migrations

Breaking changes to `src/schema/factory-schema.ts` need a version bump and a migration step in `src/migrations/registry.ts`, with tests, so existing blueprints can run `maglio migrate --dry-run` then `maglio migrate`.
Migrations must be local, explicit, idempotent, and must never loosen safety rails.
See [docs/schema-migrations.md](./docs/schema-migrations.md) for the step-by-step guide and the list of doctor safety checks.

## Code of Conduct

Please read and follow our [Code of Conduct](./CODE_OF_CONDUCT.md).

## Questions

Open a discussion or issue. Early feedback on architecture and DX is especially valuable while the foundation is still forming.
