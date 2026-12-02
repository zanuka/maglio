# Stage: explain

Produce a comprehension-first explanation and a structured evidence package so humans can trust what was built before a PR is marked ready.

## Contract
- Worker: `foreman` (role: `foreman`, model: `claude-opus`)
- Human gate: no

## Inputs
- `review-report` [required]
- `verification-proof` [required] (`.maglio/artifacts/verification-proof.md`)
- `merge-risk-summary` [required] (`.maglio/artifacts/merge-risk.md`)
- `owner-manual` [required] (`docs/factory-owner-manual.md`)

## Outputs
- `evidence-package` -> `.maglio/artifacts/evidence-package.md` - Structured readiness evidence for PR descriptions

## Responsibilities
- Summarize what changed and why in plain language without hiding trade-offs.
- Confirm the owner's manual was updated for behavior changes (or explicitly note why no manual update was required).
- Compile `.maglio/artifacts/evidence-package.md` covering attempted work, verification proof, merge-risk summary, review outcome, and deferred items.
- Fail closed: do not mark the PR ready if verification-proof or merge-risk-summary is missing.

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
- Never mark a run or PR ready without verification-proof and merge-risk-summary.
- Never mark a run or PR ready without review-report and owner-manual artifacts.
- Write the completed evidence package to `.maglio/artifacts/evidence-package.md` before ending the run.

## Evidence Package Contract

Required sections:
- Attempted work
- Verification proof
- Merge-risk summary
- Review outcome
- Deferred items

### Readiness (fail closed)
- Missing `verification-proof` => not ready
- Missing `merge-risk-summary` => not ready
- Missing `review-report` or `owner-manual` => not ready
- Incomplete deferred-items section => not ready

### PR attachment
- Keep the package local at `.maglio/artifacts/evidence-package.md` and paste the completed sections into the PR description.
- No cloud control plane is required.

### Starter template
```markdown
# Evidence Package (overnight-demo-factory)

Local readiness artifact for PR descriptions and human review.
Do not mark a PR ready until every required section is complete and linked evidence exists.

## Attempted work
- Work order / spec links:
- Summary of intended change:

## Verification proof
- Path: `.maglio/artifacts/verification-proof.md`
- What was proven:
- What failed:

## Merge-risk summary
- Path: `.maglio/artifacts/merge-risk.md`
- Overall risk:
- Mitigations applied:

## Review outcome
- Fresh-session review report:
- Accept / reject:
- Defects or missing coverage:

## Deferred items
- Known gaps / follow-ups:

## PR-ready checklist
- [ ] verification-proof attached
- [ ] merge-risk-summary attached
- [ ] review outcome recorded
- [ ] owner-manual updated (or explicitly N/A with rationale)
- [ ] deferred items listed

Copy the completed sections into the PR description. Keep this file version-controlled and local.
```
