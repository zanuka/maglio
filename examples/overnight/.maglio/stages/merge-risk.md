# Stage: merge-risk

Score the pending PR across 5 risk axes pre-PR so the implementer can self-mitigate gaps before handoff and reviewers can triage PRs at a glance.

## Contract
- Worker: `reviewer` (role: `reviewer`, model: `claude-opus`, fresh session required)
- Human gate: no

## Inputs
- `review-report` [required]
- `verification-proof` [required] (`.maglio/artifacts/verification-proof.md`)

## Outputs
- `merge-risk-summary` -> `.maglio/artifacts/merge-risk.md`

## Responsibilities
- Score the change as `low`, `medium`, or `high` across all 5 axes: Alignment, Impact / blast radius, Verification, Rollback cost, and Error detection / observability.
- Self-mitigate actionable gaps before handoff (for example, add missing tests, error logging, or rollback notes).
- Write a deterministic Markdown summary to the merge-risk artifact so it can be pasted directly into the PR description or evidence package.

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
- Overall risk is `high` if any single axis is `high`; halt and require explicit human review before merging.
- Fail closed: any unassessed axis defaults to `high`.

## 5-Axis Merge Risk Rubric

1. **Alignment** - Does the change match the approved spec, `STRATEGY.md`, and repo conventions?
2. **Impact / blast radius** - How many modules, users, or critical paths are affected if this breaks?
3. **Verification** - How strongly do automated tests, smoke checks, and proof artifacts cover the diff?
4. **Rollback cost** - Can this change be reverted cleanly without data loss or migration pain?
5. **Error detection / observability** - Will failures surface quickly through clear errors, logs, or alerts?

## Deterministic PR Output Format

```markdown
## Merge Risk Assessment

**Overall Risk:** `LOW | MEDIUM | HIGH`

| Axis | Risk | Rationale |
|------|------|-----------|
| Alignment | `low` | ... |
| Impact / blast radius | `low` | ... |
| Verification | `low` | ... |
| Rollback cost | `low` | ... |
| Error detection / observability | `low` | ... |
```
