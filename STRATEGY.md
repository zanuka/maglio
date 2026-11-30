# Maglio Strategy

## Vision

`maglio` exists so that every coding agent running structured work in a repository follows the same explicit, reviewable production line instead of ad-hoc prompt chasing or a hosted black box.
It serves the engineers and teams who maintain a codebase, and it turns a declarative factory blueprint in the repository into the skills, stage harnesses, agent contracts, safety rails, and handoff artifacts those agents already understand.
It owns exactly one thing: scaffolding and validating local, version-controlled agentic software factories from a declarative blueprint.

### Declarative and local first

The factory blueprint in `.maglio/factory.yaml` is the single source of truth for what gets generated, and every emitted skill, stage file, and contract lives in the user's repository under version control.
The default path runs locally with no account, no forced cloud runtime, and no vendor lock-in.
Scaffold output is human-readable, editable, and reviewable before any agent runs it at scale.
Re-running scaffold is idempotent and never silently overwrites careful user edits without intent.
Every command that mutates the workspace supports `--dry-run`, and errors name the next concrete action.

### Progressive autonomy with explicit gates

Daytime human-in-the-loop profiles and overnight autonomous profiles share the same blueprint and stage model, differing only in explicit autonomy limits and stop conditions.
Ambiguous work routes through a human judgment gate before code is written, so agents do not invent product decisions.
Every generated factory ships with circuit breakers and stop conditions by default, and fails closed when autonomy limits are unclear.
Planning and execution separate by default through explicit work orders, so high-capability models plan and lower-cost models execute.
Review assumes a fresh agent that did not build the work, grading the result against the original plan and tests.

### Comprehension over raw throughput

Every meaningful factory run leaves behind plain-language explanation and verification evidence, not only diffs.
Owner's manuals, pre-PR merge risk assessments, and evidence packages are first-class stages, not optional polish.
Maglio amplifies existing engineering craft - tests, reviews, ADRs, and architecture standards - and never replaces them.
A factory that ships unverified PRs nobody understands or trusts is a failure, regardless of speed.

### Recipes and stages as the extension surface

Stages have explicit contracts: typed inputs, outputs, conditional routing, stop conditions, and whether a human gate is required.
Planning, execution, review, and explanation stay separate stages rather than collapsing into one unsupervised loop.
Recipes bundle shareable stage sets and defaults with their assumptions documented, so teams and contributors can publish patterns without forking the core.
Generated artifacts target standards that existing tools already speak - `AGENTS.md`, common skill formats, and MCP-friendly configs - with Cursor, Claude Code, and other harnesses as first-class targets.

### Scope

Maglio is not an agent runtime, not a hosted multi-agent platform, not a memory product, and not a general agent marketplace.
It scaffolds and configures factories; it does not run the factory for you or own your execution loop.
Durable project knowledge belongs in knowledge systems such as Nocciolo (Orto); Maglio assumes that context exists and shapes how production stages consume it without becoming a second memory backend.
Schema validation, stage emission, skill generation, doctor checks, and recipe loading stay separate modules, and the CLI stays fast, composable, and usable without a TTY.

A change aligns when it makes a factory blueprint clearer or safer to review, strengthens a stop condition, human gate, or comprehension artifact, keeps the default path local and harness-neutral, or makes stages and recipes easier to share without forking the core.
A change should be resisted when it moves execution or config into a required cloud service, encourages autonomous runs without stop conditions or independent review, optimizes for code volume at the expense of comprehension and evidence, blurs planning, execution, and review into one opaque loop, overwrites user edits without consent, or expands Maglio into an agent runtime or memory backend.
