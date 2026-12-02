# Stage: triage

Classify incoming work before any code is written so ambiguous product decisions are gated by a human instead of guessed by an agent.

## Contract
- Worker: `foreman` (role: `foreman`, model: `claude-opus`)
- Human gate: no

## Inputs
- `request` [required] - Incoming issue, brief, or task

## Outputs
- `triage-decision`

## Responsibilities
- Inspect the incoming request, repository context, and acceptance criteria.
- Route well-defined engineering tasks directly to planning (`plan` / `loop`).
- Route ambiguous product or architecture decisions to the `spec` human judgment gate.
- Answer question-only requests directly without modifying code and terminate at `end`.

## Routing
- When ambiguous product decision -> `spec`
- When well-defined task -> `plan`
- When question only -> end (factory run complete)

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
- Do not write production code during triage.
- Escalate to `spec` whenever product intent or acceptance criteria are ambiguous.
