# AGENTS.md

<!-- Instruction router. This is an index, not an encyclopedia: details live in
     docs/ and are read on demand. Critical items go at the TOP or BOTTOM. -->

## Overview

This repository is **`catalogo-upc`** — the solution to a full-stack technical
assessment: a UPC product catalog loaded from a CSV into PostgreSQL, served by
a **NestJS** API (`api/`) and managed from a **Next.js** front end (`web/`),
with JWT auth and `admin` / `manager` roles. It is also a **harness**: a
closed-loop working system so agent sessions can build it reliably
(instructions, state, environment, feedback loop).

Start with `docs/assessment.md` (the brief: stories, endpoints, deliverables,
grading) and `docs/architecture.md`.

> This repo is both the **harness** and the **project**. A fresh session
> picks from `feature_list.json` and works feature by feature.

## Quick start

- Install: `make setup`
- Database: `make db-up`
- Run: `make dev` (API :3000, web :3001)
- Full verification (done gate): `make check`

## Hard constraints (non-negotiable)

- **Mandatory stack:** NestJS (API), Next.js (front end), PostgreSQL via the
  provided `docker-compose.yml`. A solution on any other framework is not
  evaluated. Never swap them.
- **The PDF is the source of demand.** Stories `HU-01` … `HU-04` are Must;
  `HU-E1` … `HU-E3` are Extra and only after every Must is `passing`. Each
  story is split into a backend card `HU-BE-nn` and a frontend card
  `HU-FE-nn` (`docs/spec-driven.md` → "Cards").
- **Requirements that look insecure or contradictory** (`docs/assessment.md`
  → "Requirements that need a human decision") are raised as spec open
  questions with a proposed default. Never implement them silently and never
  "fix" them silently — the human decides.
- Secrets live only in `.env` (git-ignored); every variable is listed in
  `.env.example` and the README table.
- Git workflow is mandatory: `main` is the integration branch, work happens on
  `feature/*` / `fix/*` / `chore/*` branches, commits follow Conventional
  Commits and carry the card key (`make branch KEY=HU-BE-01 …`; the
  `prepare-commit-msg` hook adds `Refs: KEY`). **The commit history is graded**:
  small, incremental commits. Read `docs/git-workflow.md` **before your first commit**.
- **Spec gate:** the agent NEVER fills a spec's `Answer:` fields and NEVER
  flips `Status: draft → accepted` — only the human does. Tasks enter
  `feature_list.json` from a spec exclusively via `make spec-intake`.
  See `docs/spec-driven.md`.
- WIP=1: only one feature `active` at a time (`feature_list.json`).
- **One card per layer:** `HU-BE-nn` (Layer `api`) owns the `## API
  contract` and implements it; `HU-FE-nn` (Layer `web`) names it as
  `Sibling:` and builds the UI on that contract, with every web task
  depending on a backend-sibling task. A commit never mixes `api/` and
  `web/` — `scripts/layer-guard.sh` blocks it. Use `make check-api` /
  `make check-web` while working on a task, `make check` before closing it.
- **No unregistered changes:** `.husky/pre-commit` runs
  `scripts/registration-guard.sh`, which blocks a commit touching non-exempt
  files unless a feature is `active` or the commit stages the
  `feature_list.json` update. Register the work **before** committing.
- "Done" = the feature's `verification` command passes, not "the code looks fine".
- Never change a feature's `state` by hand: it moves to `passing` only when
  its `verification` passes and you record the evidence.
- **AI usage is a graded deliverable:** log prompts, plans, and
  accepted / modified / discarded output in `ia/` every session
  (`docs/ai-usage.md`).
- `process.env` only in `api/src/config.ts` and `web/src/config.ts`;
  no `console.log` in `src/` *(doctor-enforced)*. Roles are enforced in the
  API, not only in the UI. Dates are UTC ISO 8601. See
  `docs/engineering-standards.md`.
- **Everything committed is written in English** — code, comments, commits,
  state files, docs, agent-written spec sections. Talk to the developer in
  their language. Exceptions (verbatim human words): a spec's `## Card (raw)`,
  its `**Answer:**` fields, and `ia/prompts/`. *(doctor-enforced)*

## Session routine

**On entry:** `pwd` (repo root) → read `PROGRESS.md` → read `DECISIONS.md` →
`make check` → pick the next `not_started` feature whose `depends_on` are all
`passing`, set it `active`.

Features enter the list via **intake** (`docs/task-intake.md`): each user
story goes through a spec. The agent drafts decompositions; the developer
approves them. Never invent work that is neither a story nor carded emergent
tech debt.

If `make check` is broken on entry, fix that **first**.

**On exit:** update `PROGRESS.md` and `feature_list.json` (state + evidence) →
append the story to `JOURNAL.md` → log AI usage in `ia/` → update the living
docs your change touched (`docs/integrations.md`, `docs/business-rules.md`)
and the README if setup changed → record new decisions in `DECISIONS.md` →
`make check` → commit per `docs/git-workflow.md` → run
`docs/session-exit-checklist.md`.

**Archival policy:** once `feature_list.json` grows past ~15 entries, move
`passing` features that no pending feature depends on into `JOURNAL.md`
(behavior, verification, evidence, commit). IDs are never reused;
`depends_on` may reference archived IDs (doctor checks list ∪ JOURNAL.md).

## Harness self-improvement

If you have to route around a script, doc, or check to get legitimate work
done, that friction will hit the next session too. Don't silently patch the
harness and don't silently ignore the gap: propose the concrete fix to the
user before session exit. If approved, card it in `feature_list.json`
(emergent-work path, `TD-<n>`) and verify it before closing. A one-off
judgment call belongs in `DECISIONS.md`, not in a new rule.

## Thematic docs (read on demand)

- `docs/assessment.md` — the brief: stories, endpoints, deliverables, grading, flagged requirements. **Start here.**
- `docs/architecture.md` — the problem, workspace map, domain model, key patterns.
- `docs/git-workflow.md` — branch model, Conventional Commits, merging. **Required before committing.**
- `docs/task-intake.md` — how stories become feature_list entries; priority order. **Required when picking up a story.**
- `docs/spec-driven.md` — story → spec → human accepts → `make spec-intake` → tasks.
- `docs/engineering-standards.md` — conventions, env-var procedure, testing rules, "adding a new workspace" checklist.
- `docs/ai-usage.md` — how to keep the graded `ia/` folder current.
- `docs/integrations.md` — integrations registry. **Living doc.**
- `docs/business-rules.md` — numbered `BR-*` registry. **Living doc.**
- `docs/session-exit-checklist.md` — clean-state gate before closing a session.
- `JOURNAL.md` — append-only log + archive. `STARTUP.md` — readiness checklist.

## Structure

- `api/` — NestJS 12 REST API (TypeScript, ESM, Vitest), port 3000.
- `web/` — Next.js 16 App Router front end (TypeScript, Tailwind), port 3001.
- `data/productos.csv` — source data for the initial load.
- `ia/` — AI usage log (graded deliverable).
- `scripts/` — harness tooling. `docs/` — thematic docs. `specs/` — spec flow.

## Defense session reminder

A 30–45 minute defense follows the delivery, including a **live change**.
Prefer code you can explain over clever code, and keep `DECISIONS.md` current
so every choice has a recorded reason.
