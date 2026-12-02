# Stage: tests

Define explicit verification and test cases from the plan and spec before the execution loop runs.

## Contract
- Worker: `foreman` (role: `foreman`, model: `claude-opus`)
- Human gate: no

## Inputs
- `engineering-plan` [required]

## Outputs
- `test-plan` -> `.maglio/artifacts/test-plan.md`

## Responsibilities
- Specify unit, integration, and regression tests covering every acceptance criterion.
- Name the exact test, lint, and typecheck commands the execution loop must pass.
- Document edge cases and failure modes that must be proven.

## Routing
- Next stage: `handoff`

## Stop Conditions
- Max iterations: 3
- Max consecutive failures: 2
- Fail closed: yes (stop and escalate when limits or requirements are unclear)
- Stop on: `missing-spec`
- Stop on: `failing-tests`
- Stop on: `unclear-autonomy-limit`
- Stop if no repeatable verification command exists for the planned change.
