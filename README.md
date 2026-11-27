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
| `JWT_SECRET` | api | Signing secret of the access tokens. Required (the API refuses to start without it) and never exposed to the web app |
| `JWT_EXPIRES_IN` | api | Token lifetime (default `1h`) |
| `WEB_ORIGINS` | api | Comma-separated browser origins allowed by CORS (default `http://localhost:3001`) |
| `SEED_ADMIN_PASSWORD`, `SEED_MANAGER_PASSWORD` | api (initial load) | Initial passwords of `admin@prueba.local` and `manager@prueba.local`; used only when the user does not exist yet |
| `PORT` | api | API port (default 3000) |
| `NEXT_PUBLIC_API_URL` | web | API base URL (default http://localhost:3000) |

## Authentication

Every API route needs a token except `POST /auth/login`. Tokens are HS256
JWTs signed with `JWT_SECRET` (API only) that carry the user's role and expire
after `JWT_EXPIRES_IN` (default 1 hour). Roles are enforced in the API:
`admin` can do everything, `manager` can only read (403 on create, edit, and
delete).

```bash
# 1. Log in (JSON body, POST only)
curl -s -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}'
# {"accessToken":"eyJhbGciOi..."}

# 2. Call a protected route with the token (the products and categories
#    routes arrive with HU-BE-02; GET / already requires it)
curl -s http://localhost:3000/ -H "Authorization: Bearer <accessToken>"
```

Errors: `400` for an empty `username` or `password`; `401` with
`Invalid username or password` for any failed login (the same message whether
the user is unknown or the password is wrong); `401 Unauthorized` for a
missing, malformed, forged, or expired token; `403 Forbidden resource` when
the role is not allowed. `username` is case-insensitive.

**Forgotten password.** Passwords are stored as bcrypt hashes and cannot be
read back. Support sets a new one:

```bash
npm run user:reset-password -w api -- --username manager@prueba.local --password 'New-password-1'
# a password that starts with a dash: --password='--value'
```

The command needs the database running and exits 1 with a message for an
unknown user. A password typed on the command line stays in the shell
history; clear it afterwards or use a throwaway password and change it.

### Deviations from the assessment PDF

The PDF prescribes several mechanisms that would let anyone forge an admin
token or leak credentials. Each one was raised as an open question and
decided by the developer (`specs/HU-BE-03.md`, `DECISIONS.md`):

| PDF | Implemented | Why |
|---|---|---|
| `GET /auth/login?username=…&password=…` | `POST /auth/login` with a JSON body | Credentials in a URL leak through server logs, browser history, and proxies |
| The front end sends `JWT_SECRET` in `X-Jwt-Secret` and the API signs with it | The secret lives only in the API's `.env`; the header is ignored | Otherwise anyone can mint an admin token with a secret of their own |
| Tokens never expire | `JWT_EXPIRES_IN`, default `1h`; no refresh tokens | Limits the damage of a stolen token |
| Passwords readable from the database | bcrypt hashes and the `user:reset-password` command | Plain-text storage exposes every account |
| The 401 says whether the user or the password is wrong | One generic message, plus a dummy password comparison | Prevents listing valid usernames |
| CORS open to any origin | Only the origins in `WEB_ORIGINS` | Defense in depth; the token is still the access control |

The web app (HU-FE-03) follows the same contract: it calls `POST` only, never
sends `X-Jwt-Secret`, sends the token in `Authorization: Bearer`, and returns
to the login screen on a 401.

### Session storage in the web app (XSS trade-off)

The PDF asks for the token to be kept in `localStorage`, so the web app does
that (`web/src/lib/session.ts`). Any script that runs on the page can read
`localStorage`, so a cross-site scripting (XSS) flaw would expose the token.
The risk is reduced, not removed:

- The token expires after `JWT_EXPIRES_IN` (default `1h`) and there are no
  refresh tokens, so a stolen token stops working within the hour.
- The web app never renders raw HTML: ESLint's `react/no-danger` is an error
  and `dangerouslySetInnerHTML` appears nowhere in `web/src`.
- The API validates every token itself; the web app only decodes it to show
  the username and role.

An httpOnly cookie would be stronger but needs a Next.js proxy and CSRF
handling, and goes against the PDF (`DECISIONS.md`, HU-FE-03 Q-1).

## Test credentials

The load creates two users with the passwords of `SEED_ADMIN_PASSWORD` and
`SEED_MANAGER_PASSWORD` in `.env` (`.env.example` holds placeholders). To use
the credentials of the assessment, set these two lines in `.env` **before**
`make load` (the load never changes an existing user; on a database that is
already loaded, use `user:reset-password` instead):

```bash
SEED_ADMIN_PASSWORD=Admin123!
SEED_MANAGER_PASSWORD=Manager123!
```

| Username | Password | Role | Access |
|---|---|---|---|
| `admin@prueba.local` | `Admin123!` | `admin` | Full CRUD |
| `manager@prueba.local` | `Manager123!` | `manager` | Read only |

These are test credentials for local use only. `.env` is git-ignored and
never committed.

## Commands

Run `make help` for the full list. The main ones:

| Command | What it does |
|---|---|
| `make dev` / `make dev-api` / `make dev-web` | Run the apps |
| `make db-up` / `make db-down` / `make db-reset` | Manage PostgreSQL |
| `make migrate` / `make load` | Create the tables / load the CSV |
| `npm run user:reset-password -w api -- --username … --password …` | Set a new password for a user |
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
