# Stage: explain

Produce a comprehension-first explanation, owner's manual updates, and an evidence package so humans understand and trust what was built.

## Contract
- Worker: `foreman` (role: `foreman`, model: `claude-opus`)
- Human gate: no

## Inputs
- `review-report` [required]
- `verification-proof` [required] (`.maglio/artifacts/verification-proof.md`)
- `merge-risk-summary` [required] (`.maglio/artifacts/merge-risk.md`)

## Outputs
- `evidence-package`

## Responsibilities
- Summarize what changed and why in plain language without hiding trade-offs.
- Update owner's manual or architecture docs when system behavior changes.
- Attach the `verification-proof` artifact (tests, smoke checks, and UI proof if applicable) to the evidence package.
- Compile an evidence package detailing what was proven, what failed, and what was deferred before marking a PR ready.

## Routing
- Next stage: end (factory run complete)

## Stop Conditions
- Max iterations: 8
- Max consecutive failures: 3
- Fail closed: yes (stop and escalate when limits or requirements are unclear)
- Max duration: 90 minutes
- Max files changed: 25
- Stop on: `missing-spec`
- Stop on: `failing-tests`
- Stop on: `high-merge-risk`
- Stop on: `unclear-autonomy-limit`
- Never mark a run or PR ready without attaching verification proof to the evidence package.
