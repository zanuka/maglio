# Maglio Roadmap

High-level phased plan. This is a living document — priorities will shift based on real usage and feedback as we build in public.

## Phase 0 — Foundation (Now)

- [x] Name and vision locked (Maglio)
- [x] README + roadmap
- [x] Repository created and public
- [x] MIT license, contributing guidelines, CODE_OF_CONDUCT
- [x] SECURITY.md
- [x] AGENTS.md — primary agent contract and project identity
- [x] Cursor rules (`.cursor/rules/`) for Maglio core, factory scaffold, and CLI/TypeScript
- [x] Basic TypeScript CLI skeleton
- [x] GitHub issue templates and project board for public development

**Goal:** Clean starting point that makes the “factory of factories” vision obvious and invites early feedback.

## Phase 1 — Core CLI + Declarative Blueprint

- [x] `maglio init` - detect project root, scaffold `.maglio/` and a starter `factory.yaml`
- [x] Declarative factory schema (typed stage `inputs`/`outputs`, conditional `to` routing for triage/gating, profiles, safety rails, model roles)
- [x] Sensible defaults for a typical full-stack / web project
- [x] `maglio doctor` - validate config and required files
- [x] `maglio graph` - render the blueprint as a Mermaid or ASCII state diagram
- [x] Dry-run support on all mutating commands

**Goal:** A developer can run `maglio init` and understand the shape of their future assembly line in under a minute.

## Phase 2 — Scaffold: Skills, Stages, and AGENTS.md

- [x] Stage emitters for the core line: triage -> spec (human judgment gate) -> plan -> tasks/tests -> handoff -> loop -> review -> explain
- [x] Skill / slash-command generation compatible with common agent harnesses (Cursor, Claude Code, and similar)
- [x] `AGENTS.md` generation or safe merge that describes the factory contract
- [x] Circuit-breaker and stop-condition templates
- [x] Light vs overnight profile support in the same blueprint

**Goal:** `maglio scaffold` produces a usable, local factory that an existing coding agent can already run against.

## Phase 3 — Recipes and Contribution Surface

- [x] Recipe format (shareable stage sets + defaults)
- [x] Built-in starter recipes (solo full-stack, small team, documentation-heavy, etc.) including app-specific verification skill templates
- [x] Lightweight "gotchas" convention so agents can record discovered verification quirks into stage/skill files (or Nocciolo)
- [x] Documented extension points for custom stages
- [x] Contribution guide focused on recipes and stage modules
- [x] Example factory configs in the repo

**Goal:** Other developers can publish and reuse factory patterns without forking Maglio.

## Phase 4 — Comprehension & Evidence

- [x] Owner’s manual generation / update stage
- [x] Review-stage contract (fresh agent, plan re-check, test re-run)
- [x] Merge risk assessment stage / rubric (alignment, blast radius, verification, rollback cost, error detection) run pre-PR so agents can self-mitigate and reviewers can triage PRs at a glance
- [x] Evidence package hooks (what was proven, what failed, what was deferred)
- [x] Optional proof / demo stage interface (browser or recorded walkthrough — pluggable)
- [ ] Simple metrics for comprehension debt (files touched vs explained)

**Goal:** Factory runs leave behind understanding and evidence, not only code.

## Phase 5 — Reliability, Integration, and DX

- [x] Stronger schema validation and migration helpers (`maglio migrate` with `--dry-run`, extra doctor safety checks)
- [x] Status / inspect commands for the current factory state
- [ ] MCP-friendly emission of factory tools or stage metadata
- [ ] Test coverage for scaffold and recipe logic
- [ ] Expanded documentation and real-project examples
- [ ] Optional deeper integration with Nocciolo (knowledge-aware planning defaults)

**Goal:** Maglio feels solid enough for daily use and for others to build on.

## Phase 6 — Advanced Autonomy (Later)

- [ ] Event-driven or scheduled factory triggers
- [ ] Multi-repo / multi-package factory profiles
- [ ] Self-improving meta-loop (factory that proposes improvements to its own blueprint)
- [ ] Richer model-routing policies (planning vs execution vs review)
- [ ] Lightweight inspection UI only if the CLI path is already excellent

**Goal:** Support high-autonomy local factories without abandoning the local-control and comprehension principles.

---

### Guiding Constraints

- Prefer local control and version-controlled factory configs
- Amplify existing engineering practices (tests, reviews, ADRs, clear architecture) rather than replace them
- Keep the CLI fast and the happy path short
- Treat recipes and stages as the primary contribution surface
- Stay complementary to knowledge systems (Nocciolo and others); do not become a second memory product
- Optimize for comprehension and safety rails, not only raw throughput

Feedback and real-world usage will reshape this plan. Open issues or discussions are the best way to influence direction.
