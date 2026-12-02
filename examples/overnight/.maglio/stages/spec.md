# Stage: spec

Human judgment gate that resolves product, UX, and scope ambiguity through interactive Q&A and produces a committed spec and validation checklist.

## Contract
- Worker: `foreman` (role: `foreman`, model: `claude-opus`)
- Human gate: required

## Inputs
- `triage-decision` [required]

## Outputs
- `spec-doc` -> `.maglio/artifacts/spec.md`

## Responsibilities
- Ask focused, high-leverage questions to resolve every ambiguity identified during triage.
- Record explicit decisions, non-goals, edge cases, and acceptance criteria in the spec artifact.
- Produce a concrete validation checklist that downstream `tests` and `review` stages can grade against.
- Wait for explicit human approval before transitioning to `plan`.

## Routing
- Next stage: `plan`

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
- Never proceed past `spec` without human sign-off on open product decisions.
