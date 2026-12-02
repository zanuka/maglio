# Maglio Example Factories

Local, version-controlled factory configs you can inspect without a hosted runtime.

Each example is a mini project with `.maglio/factory.yaml`, stage prompts, and starter evals.
They highlight **triage → spec (human gate) → plan → tests → handoff → loop → verify → (optional proof) → review (fresh-session, after verify) → merge-risk → explain**, not a linear unsupervised loop.

`review` stays a distinct independent gate after `verify`: plan/work-order re-check, verification re-run, and written accept/reject rationale.
`fullstack-web` opts into the pluggable `proof` demo stage; `light-hitl` / `overnight` omit it.

## Examples

| Example | Teaches | Default profile |
|---------|---------|-----------------|
| [`light-hitl`](./light-hitl/) | Daytime human-in-the-loop autonomy, triage/spec gates, verify + fresh-session review + merge-risk | `light` |
| [`overnight`](./overnight/) | Same stage line with stricter overnight stop conditions (`maxDurationMinutes`, `maxFilesChanged`, `high-merge-risk`) | `overnight` |
| [`fullstack-web`](./fullstack-web/) | Recipe-derived factory from `maglio init --recipe fullstack-web` (UI/browser verification skill, optional `proof` demo stage, recipe evals) | `light` |

## Inspect locally

From the Maglio repo root (after `pnpm build`):

```bash
# Validate blueprint, stage prompts, fail-closed stops, and review gate
node dist/bin/maglio.js doctor --cwd examples/light-hitl
node dist/bin/maglio.js doctor --cwd examples/overnight
node dist/bin/maglio.js doctor --cwd examples/fullstack-web

# Visualize routing (Mermaid by default; try --format ascii)
node dist/bin/maglio.js graph --cwd examples/light-hitl
node dist/bin/maglio.js graph --cwd examples/overnight --format ascii

# Run offline deterministic eval suites
node dist/bin/maglio.js eval --cwd examples/light-hitl
node dist/bin/maglio.js eval --cwd examples/overnight
node dist/bin/maglio.js eval --cwd examples/fullstack-web
```

If Maglio is on your `PATH` after install, the same commands work as `maglio doctor --cwd examples/...`.

## What to look at first

1. `.maglio/factory.yaml` — workers, profiles, conditional triage routing, `spec.humanGate`, verify/review/merge-risk evidence wiring.
2. `.maglio/stages/*.md` — human-reviewable stage contracts (inputs, outputs, stop conditions).
3. `.maglio/evals/*.yaml` — local graders for routing, evidence requirements, and rubric completeness.
4. `fullstack-web/.maglio/skills/verify.md` — recipe-specific verification guidance (UI/browser proof).

## Notes

- Examples are **scaffold/config artifacts**, not a Maglio-owned agent runtime.
- Harness skill dumps (Cursor/Claude command trees) are omitted here on purpose; run `maglio scaffold` in a real repo to emit those.
- Progressive autonomy is expressed as shared stages with different profile stop conditions (`light` vs `overnight`), matching STRATEGY.md.
