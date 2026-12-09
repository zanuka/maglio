# Schema versions, migration, and doctor safety checks

`.maglio/factory.yaml` carries a `version` field. Maglio only ever moves a blueprint forward, locally, and only when you ask.

## Migrating an older blueprint

```bash
maglio doctor                # outdated blueprints fail with: "uses schema vN; this Maglio expects vM"
maglio migrate --dry-run     # preview: planned file changes plus one line per field-level change
maglio migrate               # apply
maglio doctor                # confirm the migrated blueprint is valid and safe
```

Behavior you can rely on:

- **Dry run writes nothing.** It prints the backup it would create, the blueprint update, and each step's changes.
- **Backup first.** A real run copies the old file to `.maglio/factory.v<N>.yaml.bak` (N = the version you migrated *from*) before rewriting `factory.yaml`. Comments and key order in your file are preserved.
- **Idempotent.** A blueprint already at the current version is a clean no-op (exit 0, no files touched), so it is safe in scripts.
- **No silent overwrite.** If the backup already exists, `maglio migrate` stops and tells you to review it; `--force` overwrites that backup and proceeds.
- **Fail closed.** The migrated output is validated against the current schema *before* anything is written. If it would be invalid, nothing changes and the validation errors are printed.
- **Explicit errors.** Missing or non-integer `version`, a version newer than this Maglio supports, or a version with no registered migration path each fail with a concrete next step.
- **Local only.** No network or cloud service is involved.

### Which migrations exist today

Schema **v1** is the first and current version, so there are **no concrete migrations yet**. The framework, version detection, and the no-op path ship now so the first schema change has a reviewed path. `maglio status` and `maglio doctor` report outdated blueprints with a pointer to `maglio migrate`.

## Adding a migration (contributors)

When a change to `src/schema/factory-schema.ts` would break existing blueprints:

1. Bump `CURRENT_SCHEMA_VERSION` in `src/schema/version.ts`.
2. Add one step to `MIGRATIONS` in `src/migrations/registry.ts`:

   ```ts
   {
     from: 1,
     to: 2,
     description: "rename `stopConditions.stopOn` to `stopConditions.haltOn`",
     apply(doc) {
       // mutate the yaml `Document` in place (keeps comments); do NOT set `version`
       return ["renamed stopConditions.stopOn -> haltOn"]; // one line per change, shown by --dry-run
     }
   }
   ```

   Steps are adjacent (`to === from + 1`), pure, deterministic, and must never loosen safety (for example, never default `failClosed` to `false` or drop a review gate). If a field cannot be migrated safely, leave it and let validation fail with an actionable message instead of guessing.
3. Update the starter blueprint, recipes, and `examples/` to the new version.
4. Add tests in `test/migrate.test.ts`: dry-run output, real run, idempotent re-run, and that the result passes `maglio doctor`.
5. Update this page and the roadmap.

Module boundaries: schema and version detection live in `src/schema/`, migration logic in `src/migrations/`, the CLI wrapper in `src/commands/migrate.ts`. Keep them separate.

## Doctor safety checks

`maglio doctor` fails (non-zero exit) on these unsafe configurations, each with a `Next step:`:

| Check id | Fails when | Fix |
| --- | --- | --- |
| `stop-conditions` | `failClosed: false` on the factory or any profile | set `failClosed: true` |
| `review-gate` / `review-contract` | no fresh-session `review` stage, or its inputs/prompt drop the contract | restore the reviewer stage and contract |
| `evidence-readiness` | `explain` lacks required evidence inputs or an `evidence-package` output | require verification-proof, merge-risk-summary, review-report, owner-manual |
| `routing-ambiguity` | a multi-branch `to` has more than one unconditional branch, a default that is not last, or duplicate `when` text (the schema already rejects multi-branch routing with no `when` at all) | give each branch a distinct `when`; keep at most one default last |
| `gate-reachability` | `review` or `explain` exists but cannot be reached from `entryStage` | route a path through the gate |
| `autonomy-gates` | a profile sets `allowAutoMerge: true` with `requireHumanApprovalBeforePr: false` | require human approval or disable auto-merge |
