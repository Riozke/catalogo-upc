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
make migrate    # creates the tables
make load       # loads data/productos.csv and creates the two seed users
make dev        # API on :3000 and web on :3001
```

If port 5432 is already taken, set `POSTGRES_PORT` (for example `5433`) and the
same port in `DATABASE_URL` in `.env` before `make db-up`.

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

The catalog is loaded from `data/productos.csv` by a command, not by an HTTP
endpoint, so nobody can reload data over the network.

```bash
make db-up && make migrate     # the database and its tables must exist
npm run load -w api            # same as: make load
```

Set `SEED_ADMIN_PASSWORD` and `SEED_MANAGER_PASSWORD` in `.env` first (`make
env` copies them from `.env.example`). The load creates `admin@prueba.local`
(role `admin`) and `manager@prueba.local` (role `manager`) with those
passwords, stored as bcrypt hashes.

**What it does**

- Reads the CSV, normalizes only what is safe (trims whitespace, upper-cases
  category codes) and validates every row before anything is written.
- Inserts categories, subcategories, and products in one transaction. A row
  that is invalid is rejected with a reason; it is never guessed or repaired.
- Keeps every source line verbatim in `product_import_rows` (status and
  reason included), so rejected lines can be corrected and reprocessed.
- Is safe to run again: it never duplicates data and never modifies an
  existing product, category, subcategory, or user.

**Output** (exit code 0 even when rows are rejected)

```text
Load finished: categories=5 subcategories=17 products=107 rejected=12 warnings=0
line 11 (Id 101): duplicate UPC 731135748917, first seen at line 10 (Id 9)
line 32 (Id 103): UpcCode "10433218194" must be exactly 12 digits
...
Skipped: products already in the catalog=0 identical duplicate rows=1
Catalog totals: categories=5 subcategories=17 products=107 users=2 (users created=2)
```

The first line counts what this run created, so a second run prints
`products=0` and the same totals. The exit code is 1 when the file cannot be
read, the database is unreachable, or a seed user must be created and its
password variable is not set.

## Environment variables

| Variable | Used by | Description |
|---|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT` | docker-compose | Database settings |
| `DATABASE_URL` | api | PostgreSQL connection string |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | api | JWT signing (final handling decided in HU-03) |
| `SEED_ADMIN_PASSWORD`, `SEED_MANAGER_PASSWORD` | api (initial load) | Initial passwords of `admin@prueba.local` and `manager@prueba.local`; used only when the user does not exist yet |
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
| `make migrate` / `make load` | Create the tables / load the CSV |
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
