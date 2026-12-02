# Stage: loop

Execute the packaged work order iteratively under explicit circuit breakers until all planned tests and checks pass.

## Contract
- Worker: `builder` (role: `builder`, model: `claude-sonnet`)
- Human gate: no

## Inputs
- `work-order` [required]

## Outputs
- `verified-diff`

## Responsibilities
- Implement only the changes authorized by the work order.
- Run all required typecheck, lint, build, and test commands after each iteration.
- Record verification outputs and any discovered environment gotchas for downstream review.

## Routing
- Next stage: `verify`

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
- Trip the circuit breaker immediately when maxIterations or maxConsecutiveFailures is reached.
- Stop and escalate if the work order contradicts repository reality or requires out-of-scope changes.
