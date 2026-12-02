# Stage: proof

Produce a local, reviewable demo/proof artifact (browser walkthrough, screenshots/logs, or CLI recording) without cloud services.

## Contract
- Worker: `builder` (role: `builder`, model: `claude-sonnet`)
- Human gate: no

## Inputs
- `work-order` [required]
- `verification-proof` [required] (`.maglio/artifacts/verification-proof.md`)

## Outputs
- `proof-demo` -> `.maglio/artifacts/proof-demo.md` - Local browser/CLI demo walkthrough for reviewers

## Responsibilities
- Write `.maglio/artifacts/proof-demo.md` with enough detail for a fresh reviewer to re-run the demo.
- Choose the applicable template: browser walkthrough, screenshot/log capture, or CLI demo recording.
- Keep this stage separate from loop execution and from automated verify checks.
- Prefer local artifacts under `.maglio/artifacts/`; do not require a hosted recording service.

## Routing
- Next stage: `review`

## Stop Conditions
- Max iterations: 3
- Max consecutive failures: 2
- Fail closed: yes (stop and escalate when limits or requirements are unclear)
- Stop on: `missing-demo-artifact`
- Stop on: `unreproducible-walkthrough`
- Do not fold demo capture into the builder loop.
- Do not treat automated verification-proof alone as a substitute when UI or operator-facing behavior changed.
- Do not continue without writing `.maglio/artifacts/proof-demo.md` when this stage is in the graph.
- Stop if the walkthrough cannot be reproduced locally.

## Proof / Demo Stage Contract

This stage is optional and pluggable.
Recipes for UI-heavy stacks may insert it between `verify` and `review`.
CLI/library factories may omit it entirely.

### Browser walkthrough
- Document the entry URL/route and ordered steps a reviewer can follow locally.
- Capture expected UI state after each critical step.
- Note environment assumptions (seed data, feature flags, auth).

### Screenshot / log capture
- Store screenshots or console/network excerpts under `.maglio/artifacts/`.
- Link those paths from the proof-demo package.
- Describe what a broken state looks like so reviewers can compare.

### CLI demo recording
- List exact commands, expected exit codes, and key stdout/stderr.
- Attach a local transcript or recording path when useful (asciinema, `script`, or plain logs).
- Keep capture local-first; no cloud control plane is required.

### Starter template
```markdown
# Proof / Demo Package (fullstack-web-demo-fullstack-web)

Local, harness-neutral walkthrough artifact for reviewers.
Choose the template that matches the change. Do not require a cloud service.

## Context
- Work order / change summary:
- Why a demo is needed (UI flow, CLI UX, or operator path):

## Selected template
- [ ] Browser walkthrough
- [ ] Screenshot / log capture
- [ ] CLI demo recording

## Browser walkthrough
- Entry URL / route:
- Steps:
  1.
  2.
- Expected UI state:
- Local notes / gotchas:

## Screenshot / log capture
- Screenshot paths under `.maglio/artifacts/`:
- Console / network notes:
- What failure looks like if broken:

## CLI demo recording
- Commands:
- Exit codes / key output:
- Transcript or recording path (local only):

## Reviewer replay
- How a fresh reviewer re-runs this demo locally:
- Linked verification-proof:

Keep this file version-controlled and local. Attach or paste into the PR when useful.
```
