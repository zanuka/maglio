# Maglio

![Maglio](./images/maglio-hero.jpg)

**The forge hammer for agentic software factories.**

Scaffold local production lines of skills, loops, harnesses, and handoff packages so coding agents can run structured work overnight — without babysitting prompts all day.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Status: Early](https://img.shields.io/badge/Status-Early%20%2F%20Public-orange)]()

---

## The Problem

Coding agents made writing code easier.
The harder problem is building a system that can context-engineer, plan, execute, test, review, and explain itself.

Most “software factory” approaches today are either:

- One person’s private skill stack that is hard to reuse
- Cloud platforms that own the loop and the data
- Naive backlog loops ("slop cannons") that pump out unverified PRs nobody trusts or reads
- Prompt-chasing sessions that collapse the moment the human steps away

Developers who want **local control**, durable standards, and progressive autonomy still have to reinvent the assembly line every time.
Git and `.maglio/` can centralize team factory knowledge without locking you into a proprietary cloud runtime.

## The Vision

Maglio is a **factory of factories**.

It owns one thing: scaffolding and validating local, version-controlled agentic software factories from a declarative blueprint (`.maglio/factory.yaml`).
It turns that blueprint into the concrete files your coding agents already understand:

- Skills and slash commands for Cursor, Claude Code, and other harnesses
- `AGENTS.md` and project rules
- Stage harnesses with typed contracts and conditional routing (triage -> spec -> plan -> tasks -> tests -> handoff -> loop -> review -> explain)
- Circuit breakers, human judgment gates, and stop conditions that fail closed when autonomy limits are unclear
- Work orders that separate high-capability planning from lower-cost execution
- Fresh-agent review stages, pre-PR merge risk assessments, owner's manuals, and evidence packages so you know what to trust and still understand what was built

Maglio does not run your factory for you, own your execution loop, or lock you into a hosted runtime.
It gives you an idempotent, `--dry-run`-capable CLI to stand up a human-reviewable production line that fits *your* repo, *your* standards, and *your* tolerance for autonomy - without silently overwriting your edits.

See [STRATEGY.md](./STRATEGY.md) for the full vision, scope boundaries, and accept/resist criteria.

Maglio is one layer in a local-first suite.
[Orto](https://github.com/zanuka/orto) supplies durable project knowledge.
[Strumentario](https://github.com/zanuka/strumentario) supplies shared MCP instruments.
[Cantiere](https://github.com/zanuka/cantiere) runs parallel agent crews when you scale past a single session.
Maglio defines the production line those tools can feed and execute against — without becoming a memory backend, tool server, or multi-agent runtime.

## How Maglio Helps Developers

### A) Give developers a real starting point
Instead of copying someone else’s private `/factory` skill and hoping it fits, you get a configurable scaffold:

```bash
maglio init          # detect project, create factory config
maglio scaffold      # emit skills, AGENTS.md, stage files, stop conditions
maglio doctor        # validate the assembly line
maglio graph         # visualize the blueprint as a Mermaid or ASCII diagram
maglio status        # inspect profile, gates, stop conditions, artifacts (--format json for CI)
maglio migrate       # upgrade an older factory.yaml schema (--dry-run to preview)
maglio eval          # score factory configs against local eval fixtures
```

You choose the stages, the models for planning vs execution, the safety rails, and how far autonomy is allowed to go.
Daytime “light factory” and overnight “full loop” can be different profiles of the same system.

### B) Encourage open-source contributions
Maglio is built as a **recipe and stage system**, not a closed product:

- Pluggable stages (plan, tests, handoff, loop, review, explain, proof…)
- Community recipes for common stacks and team shapes
- Standards-first artifacts (`AGENTS.md`, skill formats, MCP-friendly configs)
- Clear extension points so others can publish stages without forking the core

The goal is a shared library of factory patterns that any developer can adopt, adapt, and improve.

### C) Innovate on software-factory practice
Existing factories often optimize for “ship more code while I sleep.”
Maglio optimizes for four additional properties:

1. **Human judgment gates before code** - triage ambiguous work into an interactive spec step instead of letting agents vibe out product decisions
2. **Risk-scored, evidence-backed PRs** - assess merge risk (alignment, blast radius, verification, rollback cost, error detection) pre-PR so reviewers know what needs close scrutiny
3. **Comprehension-first** - every factory run should leave behind plain-language explanation and verification proof, not just diffs
4. **Declarative, local, and progressive** - the factory is version-controlled config + files in the repo, starting human-in-the-loop and expanding autonomy only when stop conditions and review gates are trusted

Circuit breakers, separate planning vs execution models, independent review agents, merge risk rubrics, and owner’s manuals are first-class, not afterthoughts.

## What Maglio Produces

Typical scaffold output (exact layout will evolve):

```
.maglio/
  factory.yaml          # declarative blueprint
  stages/               # plan, tests, handoff, loop, review, explain…
  recipes/              # optional shared or local recipes
skills/                 # generated or linked skills for Cursor / Claude Code / etc.
AGENTS.md               # updated or generated agent instructions
docs/
  factory-owner-manual.md
```

The concrete skill names and stage set are configurable.
Maglio’s job is to make the *structure* repeatable and reviewable.

## Architecture & Flow

Maglio separates **scaffolding the factory** (what the CLI owns) from **running the production line** (what your local coding agents execute).

```mermaid
flowchart TD
    subgraph Blueprint["1. Declarative Blueprint (Version-Controlled)"]
        YAML[".maglio/factory.yaml<br/>profiles, stages, model roles, stop conditions"]
        REC["Recipes<br/>shareable stage sets + defaults"]
        KB["Orto (optional)<br/>durable project knowledge"]
        INS["Strumentario (optional)<br/>shared MCP instruments"]
    end

    subgraph CLI["2. Maglio CLI (Local, Idempotent, --dry-run)"]
        SC["maglio init / scaffold / doctor / graph / status / migrate / eval"]
    end

    subgraph Artifacts["3. Generated Repo Artifacts"]
        ART["AGENTS.md · skills/ · .maglio/stages/ · safety rails"]
    end

    subgraph Factory["4. Local Production Line (Run by Your Coding Agents)"]
        TR["triage"] -->|ambiguous| SP["spec<br/>Human Judgment Gate"]
        TR -->|clear| PL["plan<br/>Planning Model"]
        SP --> PL
        PL --> TT["tasks & tests"]
        TT --> HO["handoff<br/>Work Order"]
        HO --> LP["loop<br/>Execution Model + Circuit Breakers"]
        LP --> RV["review<br/>Fresh Independent Agent"]
        RV --> EX["merge risk & explain<br/>Owner's Manual + Evidence Package"]
    end

    YAML --> SC
    REC --> SC
    SC --> ART
    ART -.->|configures| Factory
    KB -.->|supplies context| PL
    INS -.->|tools agents call| LP
```

## Core Principles

- **Local control** — no forced cloud runtime; the factory lives in your repo and your tools
- **Amplify craft** — clear architecture, tests, reviews, and ADRs remain the source of truth; agents run inside those standards
- **Progressive autonomy** — light daytime profiles and full overnight profiles from the same blueprint
- **Comprehension debt is real** — every meaningful run should reduce (or at least not increase) the gap between what the agent built and what you understand
- **Standards over magic** — prefer `AGENTS.md`, skills, and MCP surfaces that other tools already speak
- **Complement, don’t compete** — Maglio scaffolds factories; it does not try to be the only agent runtime or the only memory system

## Status

Maglio is early and public.
Phases 0–3 of the [roadmap](./ROADMAP.md) are complete: CLI skeleton, declarative `factory.yaml`, `init` / `scaffold` / `doctor` / `graph` / `status` / `migrate` / `eval`, core stage emitters, recipes, and example configs.
Phase 4 comprehension work is largely landed (owner’s manual, strengthened review contract, merge-risk rubric, evidence package hooks).
Still open: pluggable proof/demo stages, comprehension-debt metrics, and Phase 5 DX (MCP-friendly emission, deeper Orto seams). Schema migration helpers and stricter doctor safety checks have landed (see [docs/schema-migrations.md](./docs/schema-migrations.md)).

See [STRATEGY.md](./STRATEGY.md) for the project vision and [open issues](https://github.com/zanuka/maglio/issues) for the live backlog.

## The Suite

Maglio is part of a four-repo local-first suite for AI-assisted engineering.
Each project owns one clear boundary.
Use any piece alone, or wire them together when you want knowledge, instruments, production lines, and multi-agent orchestration to share the same local stack:

| Layer | Project | Role |
|-------|---------|------|
| **Knowledge** | [Orto](https://github.com/zanuka/orto) | Curates durable project docs, ADRs, and decisions into Hindsight memory banks agents can trust |
| **Instruments** | [Strumentario](https://github.com/zanuka/strumentario) | One-schema MCP toolkit: shared tools, resources, widgets, AI SDK paths, and Braintrust evals |
| **Production** | **Maglio** | Scaffolds and validates declarative factory blueprints, stages, skills, stop conditions, and comprehension artifacts |
| **Orchestration** | [Cantiere](https://github.com/zanuka/cantiere) | Dispatches and supervises parallel coding-agent crews in isolated git worktrees from durable state |

How the suite fits together:

- **Orto is what agents remember.**
  It scans reviewed docs, seeds a project bank, and emits MCP / harness wiring so Cursor, Claude Code, Codex, and peers recall the same architecture instead of rediscovering it every session.
- **Strumentario is what agents call.**
  One schema produces a remote MCP server, human-facing widgets, AI SDK product paths, and evals — the measurable instrument surface Maglio stages and Cantiere crews can share.
- **Maglio defines the production line.**
  A declarative blueprint turns project standards into local skills, stage contracts, stop conditions, and evidence packages your agents already understand.
- **Cantiere runs the crews.**
  When one session is not enough, Cantiere dispatches Maglio-defined work across isolated worktrees, supervises sparse status events, and lands verified changes through explicit gates.

Intended seams (usable independently today; deeper integration is still roadmap work):

1. Seed project knowledge with Orto, then let Maglio planning / review stages recall that bank.
2. Point factory loop / verify stages at Strumentario tools so overnight runs call the same instruments humans use in Inspector or widgets.
3. Hand Maglio stages and stop conditions to Cantiere when you need many agents in parallel instead of one harness session.
4. Keep boundaries hard: Maglio does not host memory, serve MCP tools, or own the multi-agent control loop.

```mermaid
flowchart LR
    subgraph Repo["Your Local Repository"]
        DOCS["Durable Docs & ADRs"]
        BP[".maglio/factory.yaml<br/>+ Recipes"]
        CODE["Codebase & Tests"]
    end

    ORTO["Orto<br/>(Knowledge)<br/>Curates Hindsight memory banks"]
    STRUM["Strumentario<br/>(Instruments)<br/>Shared MCP tools, resources & evals"]
    MAGLIO["Maglio<br/>(Production)<br/>Scaffolds skills, stages & safety rails"]
    CANTIERE["Cantiere<br/>(Orchestration)<br/>Dispatches & supervises agent crews"]
    AGENTS["Coding Agents<br/>(Cursor, Claude Code, Codex, ...)"]

    DOCS --> ORTO
    BP --> MAGLIO
    MAGLIO -->|emits AGENTS.md, skills, stages| AGENTS
    ORTO -->|recalled context| AGENTS
    STRUM -->|MCP tools & resources| AGENTS
    MAGLIO -.->|defines stages & gates| CANTIERE
    CANTIERE -->|dispatches in isolated worktrees| AGENTS
    AGENTS -->|verified PRs & evidence| CODE
```

## Contributing

Issues, ideas, and early design feedback are welcome.
Small focused PRs on stages, recipes, and docs are the highest-leverage contributions.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for setup and recipe authoring, [docs/custom-stages.md](./docs/custom-stages.md) for custom stage extension points, [docs/schema-migrations.md](./docs/schema-migrations.md) for schema upgrades and doctor safety checks, and [examples/](./examples/) for concrete factory configs you can run through `maglio doctor`, `maglio graph`, and `maglio eval`.

## Author

Created by [zanuka](https://github.com/zanuka) (Mike Delucchi)

## License

Copyright © 2026 Mike Delucchi. Released under the [MIT License](LICENSE).
