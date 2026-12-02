# Stage: plan

Translate a well-defined request or approved spec into an explicit engineering plan with small, verifiable steps.

## Contract
- Worker: `foreman` (role: `foreman`, model: `claude-opus`)
- Human gate: no

## Inputs
- `spec-doc` [optional]

## Outputs
- `engineering-plan` -> `.maglio/artifacts/plan.md`

## Responsibilities
- Identify exact files, modules, and boundaries to create or modify.
- Break the work into small, ordered tasks with clear verification criteria.
- Call out risks, invariants, and rollback considerations before implementation begins.

## Routing
- Next stage: `tests`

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
- Stop and route back to `spec` if planning uncovers unresolved product ambiguity.
