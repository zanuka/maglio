# Stage: review

Independent review executed by a fresh agent that did not build the work, grading the diff against the original plan and re-running verification.

## Contract
- Worker: `reviewer` (role: `reviewer`, model: `claude-opus`, fresh session required)
- Human gate: no

## Inputs
- `work-order` [required]
- `verified-diff` [required]
- `verification-proof` [required] (`.maglio/artifacts/verification-proof.md`)

## Outputs
- `review-report`

## Responsibilities
- Start in a fresh session with no shared implementation bias from the builder.
- Compare the diff against the approved spec, work order, and repository standards.
- Re-run tests and checks independently and report defects, regressions, or missing coverage.

## Routing
- Next stage: `merge-risk`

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
- Reject handoff if tests fail, requirements are unmet, or the diff introduces unverified behavior.
