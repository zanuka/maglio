# Stage: owner-manual

Create or update the project's human-readable owner's manual so operators understand behavior changes, invariants, and how to verify them after a factory run.

## Contract
- Worker: `foreman` (role: `foreman`, model: `claude-opus`)
- Human gate: no

## Inputs
- `review-report` [required]
- `verification-proof` [required] (`.maglio/artifacts/verification-proof.md`)
- `merge-risk-summary` [required] (`.maglio/artifacts/merge-risk.md`)

## Outputs
- `owner-manual` -> `docs/factory-owner-manual.md` - Human-readable owner's manual updated for this run

## Responsibilities
- Read the existing owner's manual at `docs/factory-owner-manual.md` when present; update it in place instead of rewriting unrelated sections.
- Document behavior changes introduced by this run in plain language.
- Record invariants, operational assumptions, and failure modes that humans must know.
- State how to verify each documented behavior (commands, checks, or manual steps).
- Cite verification-proof, review-report, and merge-risk-summary evidence; do not invent behavior the evidence does not support.

## Routing
- Next stage: `explain`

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
- Stop if required evidence inputs are missing.
- Never overwrite unrelated owner's manual sections or non-Maglio docs.
- Write the updated manual to `docs/factory-owner-manual.md` before transitioning.

## Owner's Manual Update Guide

Update only Maglio-managed comprehension sections for this change.
Preserve human-authored content outside those sections.

### Required sections to refresh
1. **What changed** - plain-language summary of behavior changes.
2. **Invariants** - rules that must remain true after this change.
3. **How to verify** - exact commands or checks operators can re-run.
4. **Risks & deferred work** - gaps called out by review or merge-risk.

### Output
- Path: `docs/factory-owner-manual.md`
- Keep the file local, reviewable, and version-controlled.
