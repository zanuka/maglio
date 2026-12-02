# Stage: handoff

Package a self-contained work order that separates high-capability planning from lower-cost execution.

## Contract
- Worker: `foreman` (role: `foreman`, model: `claude-opus`)
- Human gate: no

## Inputs
- `engineering-plan` [required]
- `test-plan` [required]

## Outputs
- `work-order` -> `.maglio/artifacts/work-order.md`

## Responsibilities
- Assemble the approved spec, engineering plan, test plan, and target file list into a single work order.
- State explicit scope boundaries, coding standards, and forbidden changes.
- Include exact verification commands and circuit-breaker stop conditions for the execution worker.

## Routing
- Next stage: `loop`

## Stop Conditions
- Max iterations: 3
- Max consecutive failures: 2
- Fail closed: yes (stop and escalate when limits or requirements are unclear)
- Stop on: `missing-spec`
- Stop on: `failing-tests`
- Stop on: `unclear-autonomy-limit`
- Do not hand off incomplete plans or missing verification commands.
