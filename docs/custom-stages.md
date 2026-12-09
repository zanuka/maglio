# Custom Stages and Extension Points

Maglio’s primary contribution surface is **recipes and stages**.
Stages are declarative contracts in `.maglio/factory.yaml`.
Stage emitters turn those contracts into human-reviewable Markdown prompts under `.maglio/stages/`.

Maglio scaffolds and validates factories.
It does **not** run agents, own the execution loop, or act as a memory backend.
See [STRATEGY.md](../STRATEGY.md).

## Stage contract

Every stage in `factory.yaml` must declare:

| Field | Purpose |
|-------|---------|
| `id` | Lowercase id (`[a-z0-9][a-z0-9-_]*`). Used to select an emitter. |
| `prompt` | Path to the emitted Markdown prompt (usually `.maglio/stages/<id>.md`). |
| `worker` | Key into `workers` (`foreman`, `builder`, `reviewer`, or a custom key). |
| `humanGate` | When `true`, the stage must pause for human approval before routing onward. |
| `inputs` / `outputs` | Named artifacts (`name`, optional `path` / `description`, `required`). |
| `to` | Next stage id, `end`, or a conditional branch list with `when`. |
| `stopConditions` | Optional overrides of factory/profile fail-closed limits. |

Validation rules that matter for extensions:

- Multi-branch `to` lists need at least one `when` condition.
- Unknown `to` targets fail schema validation.
- Reviewer workers must set `freshSession: true`.
- Factory and profile stop conditions should remain `failClosed: true`.

Inspect a blueprint with `maglio doctor`, `maglio graph`, and `maglio status` after you change stages.

## How emitters register

Core emitters live under `src/stages/` and register in `src/stages/registry.ts`:

```ts
export const CORE_STAGE_EMITTERS: Readonly<Record<string, StageEmitter>> = {
  triage: emitTriageStage,
  spec: emitSpecStage,
  plan: emitPlanStage,
  // ...
};
```

`getStageEmitter(stageId)` returns a registered emitter, or falls back to `emitGenericStage`.

A first-class emitter is a pure function:

```ts
type StageEmitter = (context: StageEmitterContext) => EmittedStageFile;
```

Prefer `renderStageMarkdown()` from `src/stages/types.ts` so prompts always include:

- Contract (worker, human gate)
- Inputs / Outputs
- Responsibilities
- Routing
- Stop conditions (factory + profile + stage overrides)

`maglio init` and `maglio scaffold` call `emitStagePrompt()` / `emitAllStagePrompts()` so every stage in the blueprint gets a prompt file.

## Generic fallback vs first-class module

| Approach | When to use | What you get |
|----------|-------------|--------------|
| **Recipe / blueprint-only custom id** | Project-specific or experimental stage | `emitGenericStage` writes a contract-faithful prompt from `inputs` / `outputs` / `to` / stop conditions |
| **First-class `src/stages/<id>.ts` module** | Reusable pattern others should adopt | Custom summary, responsibilities, checklists, and registry entry |

Do not fork Maglio just to add a one-off stage.
Declare it in `.maglio/factory.yaml` or a recipe’s `stages` list and let the generic emitter scaffold the prompt.
Promote it into `src/stages/` only when the pattern is broadly useful.

## Keep planning, execution, and review separate

Resist stages that blend:

- product decisions + coding
- builder loop + independent review
- verification proof + “just trust the diff”

STRATEGY.md expects progressive autonomy with explicit gates:

- Ambiguous work → `spec` (human gate) before code
- Planning → packaged work order → execution (`loop`)
- Verification proof in `verify` before independent `review`
- Optional pluggable `proof` / demo stage (browser walkthrough, screenshots/logs, or CLI recording) may sit between `verify` and `review` for UI-heavy recipes; it must not fold into `loop`
- Review by a **fresh-session** agent that did not build the work (plan/work-order re-check, verification re-run, accept/reject rationale)
- `review` stays distinct after `verify` and must not fold into `loop`

A custom stage should have **one job** and clear stop conditions.
If autonomy limits are unclear, fail closed and escalate.

## Optional `proof` / demo stage

`proof` is a first-class optional stage for local demo walkthroughs.
It is registered in `src/stages/registry.ts` but **not** part of the default starter line.
CLI/library factories omit it; UI-heavy recipes can opt in.

Opt in from a recipe:

```yaml
optInStages:
  - proof
```

`applyRecipe()` inserts `proof` between `verify` and `review`, writes `.maglio/artifacts/proof-demo.md` on scaffold, and keeps the stage outside the builder loop.
Doctor only enforces the proof contract when the stage is present.

Templates covered by the emitter:

- Browser walkthrough
- Screenshot / log capture
- CLI demo recording

Keep `verification-proof` (automated checks from `verify`) separate from `proof-demo` (human-replayable demo).

## Example: custom `api-contract` stage (scaffold/config only)

This example inserts a focused API-contract check **after** `tests` and **before** `handoff`.
It does not run HTTP calls inside Maglio; it emits a reviewable prompt agents follow later.

### 1. Declare the stage in `factory.yaml` (or a recipe)

```yaml
stages:
  # ... triage → spec → plan → tests ...
  - id: tests
    prompt: .maglio/stages/tests.md
    worker: foreman
    inputs:
      - name: engineering-plan
        required: true
    outputs:
      - name: test-plan
        path: .maglio/artifacts/test-plan.md
        required: true
    to: api-contract

  - id: api-contract
    prompt: .maglio/stages/api-contract.md
    worker: foreman
    humanGate: false
    inputs:
      - name: engineering-plan
        required: true
      - name: test-plan
        required: true
    outputs:
      - name: api-contract-checklist
        path: .maglio/artifacts/api-contract.md
        required: true
    to: handoff
    stopConditions:
      failClosed: true
      stopOn:
        - missing-openapi-change
        - breaking-api-without-migration

  - id: handoff
    prompt: .maglio/stages/handoff.md
    worker: foreman
    inputs:
      - name: engineering-plan
        required: true
      - name: test-plan
        required: true
      - name: api-contract-checklist
        required: true
    outputs:
      - name: work-order
        path: .maglio/artifacts/work-order.md
        required: true
    to: loop
  # ... loop → verify → review → merge-risk → explain ...
```

Typed inputs/outputs, explicit routing (`tests` → `api-contract` → `handoff`), and fail-closed stop conditions are all present.
`maglio scaffold` will emit `.maglio/stages/api-contract.md` via the generic emitter.

### 2. Optional: promote to a first-class emitter

When the pattern is reusable, add `src/stages/api-contract.ts`:

```ts
import { renderStageMarkdown, type EmittedStageFile, type StageEmitterContext } from "./types.js";

export function emitApiContractStage(context: StageEmitterContext): EmittedStageFile {
  const content = renderStageMarkdown({
    context,
    summary:
      "Produce an API contract checklist for OpenAPI/schema changes before packaging the work order.",
    responsibilities: [
      "Diff declared API surfaces against the engineering plan.",
      "Require migration or version notes for breaking changes.",
      "Write `.maglio/artifacts/api-contract.md` for handoff and review."
    ],
    extraStopConditions: [
      "Stop if a breaking API change lacks a migration or version strategy."
    ]
  });

  return {
    stageId: context.stage.id,
    path: context.stage.prompt,
    content
  };
}
```

Register it in `src/stages/registry.ts`:

```ts
import { emitApiContractStage } from "./api-contract.js";

export const CORE_STAGE_EMITTERS = {
  // ...
  "api-contract": emitApiContractStage
};
```

Export from `src/index.ts` when it is part of the public contributor surface, and add a unit test that the emitted prompt contains inputs, outputs, routing, and stop conditions.

### 3. Reference the stage from a recipe

```yaml
version: 1
id: api-heavy-service
name: API-heavy service
description: Core line plus an api-contract gate before handoff
assumptions:
  stack: typescript-api
  teamSize: solo-to-small-team
  autonomy: progressive
defaults:
  defaultProfile: light
stages:
  # full stage list including api-contract as above
```

Keep recipe assumptions documented.
Preserve independent `review` with `freshSession: true`.
Add an eval assertion that `handoff` (or `explain`) requires `api-contract-checklist` when that artifact matters for readiness.

## Contributor checklist

1. Decide generic fallback vs first-class `src/stages/` module.
2. Give the stage one job; do not merge plan + loop + review.
3. Declare typed `inputs` / `outputs`, routing, and fail-closed `stopConditions`.
4. Run `maglio doctor` and `maglio graph` on the updated blueprint.
5. Prefer `--dry-run` when changing scaffold output.
6. Add tests for new first-class emitters and recipe wiring.
7. Update ROADMAP.md when a phase item lands.

## Related docs

- [STRATEGY.md](../STRATEGY.md) — accept/resist criteria
- [CONTRIBUTING.md](../CONTRIBUTING.md) — recipes and PR expectations
- [ROADMAP.md](../ROADMAP.md) — contribution surface phases
- `.cursor/rules/factory-scaffold.mdc` — stage and safety-rail conventions for Maglio itself
