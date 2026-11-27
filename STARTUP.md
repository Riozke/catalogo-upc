# Startup

> Readiness checklist for a fresh session. If any command here fails, fixing
> it is the first task (AGENTS.md → "broken baseline first").

## Commands

| Purpose | Command |
| --- | --- |
| Install deps + git hooks | `make setup` |
| Start PostgreSQL | `make db-up` |
| Run API (:3000) / web (:3001) | `make dev-api` / `make dev-web` (or `make dev`) |
| Unit tests | `make test` |
| Per-layer gate | `make check-api` / `make check-web` |
| Done gate | `make check` |
| All commands | `make help` |

## Current state

- [x] Monorepo with npm workspaces: `api/` (NestJS 12) and `web/` (Next.js 16).
- [x] PostgreSQL 16 via `docker-compose.yml` (+ optional Adminer).
- [x] Harness: AGENTS.md router, feature_list.json, spec flow, doctor, git hooks.
- [x] Seed features F00–F03.
- [x] Draft specs for HU-01 … HU-04 (waiting for human answers).
- [ ] No user story implemented yet.

## Initialization acceptance criteria

- `make doctor` passes.
- `make harness-selftest` passes (all 6 scripts).
- `make check` is green.
- F00–F03 are `passing` with real evidence.
- A commit touching code with no active feature is blocked by the pre-commit hook.
- A commit staging files under both `api/` and `web/` is blocked by the layer guard.
- A non-conventional commit message is rejected by commitlint.
- On a `feature/TEST-1-x` branch, commits get `Refs: TEST-1` automatically.
- `make spec-new KEY=TEST-1` creates the branch + a `draft` spec, and
  `make spec-intake` refuses it until it is `accepted`.

## What is NOT done yet

- Database schema, migrations, and the initial load (HU-01).
- Authentication (HU-03), product CRUD (HU-02), manager views (HU-04).
- Extras HU-E1 … HU-E3.
