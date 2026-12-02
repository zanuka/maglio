# Full-stack Web Verification Skill

Run this after the execution loop and before review.

## Required Checks
- Unit and integration tests for changed modules
- Typecheck and lint
- API smoke checks for modified endpoints
- UI/browser proof for changed user-facing flows (screenshot, console log, or short walkthrough)

## Proof Artifacts
- Write `.maglio/artifacts/verification-proof.md`
- Attach failing and passing command output summaries
- Record newly discovered quirks in `.maglio/gotchas.md`

## Stop Conditions
- Do not mark verification complete without UI/browser proof when UI behavior changed
- Return to `loop` if any required check fails
