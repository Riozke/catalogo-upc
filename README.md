# UPC Product Catalog

Full-stack monorepo: **NestJS** (API) + **Next.js** (web) + **PostgreSQL**.
Loads `data/productos.csv` into PostgreSQL and lets authenticated users browse
and manage products by role (`admin`, `manager`).

## Structure

| Folder | Description |
|---|---|
| `api/` | NestJS REST API — http://localhost:3000 |
| `web/` | Next.js front end (App Router, Tailwind) — http://localhost:3001 |
| `data/` | `productos.csv` for the initial load |
| `ia/` | AI usage documentation |
| `docs/`, `specs/`, `scripts/` | Development harness (see below) |

## Requirements

- Node.js 20 LTS or 22 LTS (`.nvmrc`: 22)
- Docker Desktop (or Docker Engine + Compose v2)
- `make` and `bash`

## Getting started

```bash
make setup      # creates .env from .env.example, installs api + web, installs git hooks
make db-up      # PostgreSQL 16 on port 5432 (waits until healthy)
make dev        # API on :3000 and web on :3001
```

Without `make`: `cp .env.example .env && npm install && docker compose up -d && npm run dev`.

## Database and migrations

The API uses **TypeORM** with PostgreSQL. The schema changes only through
migrations (`synchronize` is off). Migration files live in `api/src/db/migrations/`.

```bash
make db-up                                  # PostgreSQL must be running
npm run migrate -w api                      # run pending migrations (make migrate)
npm run migration:generate -w api -- src/db/migrations/CreateCatalog   # from entity changes
npm run migration:revert -w api             # undo the last migration
npm run migration:show -w api               # list executed / pending migrations
```

The API and the TypeORM CLI read `DATABASE_URL` from the root `.env`.

## Initial load

_Pending (HU-01)._

## Environment variables

| Variable | Used by | Description |
|---|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT` | docker-compose | Database settings |
| `DATABASE_URL` | api | PostgreSQL connection string |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | api | JWT signing (final handling decided in HU-03) |
| `PORT` | api | API port (default 3000) |
| `NEXT_PUBLIC_API_URL` | web | API base URL (default http://localhost:3000) |

## Test credentials

_Pending (HU-03)._

## Commands

Run `make help` for the full list. The main ones:

| Command | What it does |
|---|---|
| `make dev` / `make dev-api` / `make dev-web` | Run the apps |
| `make db-up` / `make db-down` / `make db-reset` | Manage PostgreSQL |
| `make test` | Unit tests (Vitest, offline) |
| `make check` | Done gate: harness doctor + specs + lint + typecheck + tests |

## Development harness

The project is built with an agent harness and spec-driven development:

- `AGENTS.md` — entry point for agent sessions (router to `docs/`).
- `feature_list.json` — features with executable verification commands (WIP=1).
- `specs/` — each user story is split into a backend card (`HU-BE-01` …)
  that owns the API contract and a frontend card (`HU-FE-02` …) that
  consumes it; the human answers open questions and accepts each spec
  before its tasks are executed.
- `PROGRESS.md`, `DECISIONS.md`, `JOURNAL.md` — status, decisions, history.
- Git hooks: Conventional Commits (commitlint), registration guard, and an
  automatic `Refs: <card>` trailer from the branch name, and a guard that
  keeps backend (`api/`) and frontend (`web/`) changes in separate commits.

## Assumptions and decisions

See `DECISIONS.md` for the full list with rationale. Highlights:

- Monorepo with npm workspaces (no Nx/Turborepo) for a simple setup.
- `.npmrc` sets `legacy-peer-deps=true` so `npm install` works across workspaces.
- API tests use Vitest (NestJS 12 default).
