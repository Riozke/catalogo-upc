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

Without `make`:

```bash
cp .env.example .env
npm install
docker compose up -d --wait db
npm run migrate -w api && npm run load -w api
npm run dev
```

`.env.example` works as is: it already holds the test credentials (see
[Test credentials](#test-credentials)), so nothing needs to be edited.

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

The load creates `admin@prueba.local` (role `admin`) and
`manager@prueba.local` (role `manager`) with the passwords in
`SEED_ADMIN_PASSWORD` and `SEED_MANAGER_PASSWORD`, stored as bcrypt hashes.
`.env.example` sets them to the assessment's test credentials and `make env`
copies it to `.env`, so no edit is needed.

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

## Health check

`GET /health` tells an operator whether the API is up and can reach PostgreSQL.
It is public (no token) and its body holds statuses only: no version, host,
uptime, or error text. Any failure detail goes to the API log.

```bash
curl -i http://localhost:3000/health
```

| Database | Status | Body |
|---|---|---|
| reachable | `200` | `{ "status": "ok", "db": "up" }` |
| unreachable, or no answer within 2 s | `503` | `{ "status": "error", "db": "down" }` |

Both answers carry `Cache-Control: no-store`. The check runs `SELECT 1` with a
2 s limit that PostgreSQL enforces too, so a hung database cannot pile up
pending health queries.

### The API as a container

`docker-compose.yml` has an `api` service behind the `app` profile, so
`docker compose up` and `make db-up` start only the database and never collide
with `npm run dev` on port 3000. Its healthcheck is `GET /health` (every 10 s,
3 s timeout, 5 retries, 20 s start period; it fails on a non-2xx answer or a
network error).

```bash
make db-up && make migrate && make load   # first: the container does not run them
make api-up                               # builds the image, waits until (healthy)
docker compose ps                         # api shows (healthy) / (unhealthy)
docker compose stop db                    # after about 50 s api turns (unhealthy)
```

The container reads `.env` (so it must exist: `make setup`) and overrides
`DATABASE_URL` to point at the `db` service. If port 3000 is taken (for example
by `make dev`), start it with `API_PORT=3002 make api-up`. Compose does not
restart a container only because it is unhealthy; the status is what an
operator or an orchestrator reads.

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
| `API_PORT` | docker-compose | Host port of the `api` container (default 3000) |
| `NEXT_PUBLIC_API_URL` | web | API base URL (default http://localhost:3000) |

## Authentication

Every API route needs a token except `POST /auth/login`. Tokens are HS256
JWTs signed with `JWT_SECRET` (API only) that carry the user's role and expire
after `JWT_EXPIRES_IN` (default 1 hour). Roles are enforced in the API:
`admin` can do everything, `manager` can only read (403 on create, edit, and
delete). The role is read from the token, not from the database, so a role
change takes effect when the current token expires (up to 1 hour).

```bash
# 1. Log in (JSON body, POST only)
curl -s -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}'
# {"accessToken":"eyJhbGciOi..."}

# 2. Call a protected route with the token (see "Products and categories API")
curl -s http://localhost:3000/products -H "Authorization: Bearer <accessToken>"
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

## Products and categories API

Every route needs `Authorization: Bearer <accessToken>` (see Authentication).
JSON is camelCase and dates are UTC ISO 8601 without milliseconds
(`2026-01-15T14:30:00Z`). `admin` can do everything; `manager` can only read
and gets `403` on every write, with the body
`{ "statusCode": 403, "message": "Forbidden resource", "error": "Forbidden" }`.
The check runs before validation and lookup, so a manager gets `403` even for
an invalid body or an unknown id. A manager reads exactly what an admin reads.
`api/test/roles.e2e-spec.ts` and `api/src/products/products.roles.spec.ts`
prove it.

| Method | Path | Roles | Success | Errors |
|---|---|---|---|---|
| `GET` | `/categories` | admin, manager | 200 `[{ "code", "name" }]`, ordered by code | 401 |
| `GET` | `/categories/:categoryCode/subcategories` | admin, manager | 200 `[{ "code", "name", "categoryCode" }]` | 401, 404 |
| `GET` | `/products` | admin, manager | 200 every product, ordered by `id` | 401 |
| `GET` | `/products/:id` | admin, manager | 200 one product | 400, 401, 404 |
| `POST` | `/products` | admin | 201 the product | 400, 401, 403, 409 |
| `PUT` | `/products/:id` | admin | 200 the product (all four fields required) | 400, 401, 403, 404, 409 |
| `PATCH` | `/products/:id` | admin | 200 the product (any subset of the fields) | 400, 401, 403, 404, 409 |
| `DELETE` | `/products/:id` | admin | 204, no body | 400, 401, 403, 404 |

A product looks like this:

```json
{ "id": 2, "upcCode": "778100434956", "upcDescription": "Leche Entera 1L",
  "categoryCode": "LAC", "subCategoryCode": "LAC-LEC",
  "dateAdded": "2026-01-19T13:52:50Z", "updatedDate": "2026-01-31T14:36:50Z",
  "addedBy": "mrivera", "modifiedBy": "kmartinez" }
```

The body of `POST` and `PUT` has four fields, all required: `upcCode` (exactly
12 digits, as a string so leading zeros survive), `upcDescription` (not blank,
at most 255 characters, trimmed before it is stored), `categoryCode`, and
`subCategoryCode`. The SubCategory must exist and belong to the Category.

```bash
TOKEN=<accessToken>

# Create (admin)
curl -s -X POST http://localhost:3000/products \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"999999999991","upcDescription":"New product","categoryCode":"LAC","subCategoryCode":"LAC-LEC"}'

# Rename only (admin)
curl -s -X PATCH http://localhost:3000/products/218 \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"upcDescription":"Renamed product"}'

# Delete (admin): 204 and no body
curl -s -o /dev/null -w '%{http_code}\n' -X DELETE http://localhost:3000/products/218 \
  -H "Authorization: Bearer $TOKEN"
```

Errors:

| Status | When | Body |
|---|---|---|
| 400 | A required field is missing or malformed | `{ "message": ["upcCode should not be empty", …], "error": "Bad Request", "statusCode": 400 }` |
| 400 | Unknown code, or the SubCategory is not in the Category | `{ "message": "subCategoryCode LAC-LEC does not belong to category BEB", … }` |
| 400 | `:id` is not a positive integer, or a `PATCH` has no editable field | `{ "message": "id must be a positive integer", … }` |
| 404 | The product (or the Category) does not exist | `{ "message": "Product 42 not found", "error": "Not Found", "statusCode": 404 }` |
| 409 | The `upcCode` already exists on another product | `{ "message": "UPC code 778100434956 already exists", "error": "Conflict", "statusCode": 409 }` |
| 500 | Anything unexpected | `{ "statusCode": 500, "message": "Unexpected error", "errorId": "<uuid>" }` |

**Finding an unexpected error.** The `500` body never carries the technical
message. Search the API log for the `errorId` it returned: the log line has
the request, the error message, and, for a database error, its SQLSTATE code
and detail, followed by the stack.

**Deleting and the load.** `DELETE` removes the row for good. `make load`
keeps its insert-or-skip behavior by UPC code, so a product that was deleted
but is still in `data/productos.csv` is recreated by the next load. The CSV
stays the official source.

### Deviations from the assessment PDF (products)

Each one was an open question in `specs/HU-BE-02.md` and was decided by the
developer (`DECISIONS.md`):

| PDF | Implemented | Why |
|---|---|---|
| The token goes in the request body (`token`) for create, edit, and delete | `Authorization: Bearer` for every method; a `token` field in the body is ignored | One guard and one transport, and no token in body logs |
| `GET /products/:id/delete` from a table link | `DELETE /products/:id` (204), called from a button after a confirmation | A GET that deletes can be fired by link prefetching, crawlers, or a cross-site link |
| The form sends `DateAdded`, `AddedBy`, `UpdatedDate`, `ModifiedBy` | The server sets them from its UTC clock and the token's username; the client's values are ignored | The audit trail cannot be forged or backdated |
| The front end downloads the whole list to detect a duplicate UPC | The unique index decides: the API answers `409`; the form may still pre-check as a hint | A check-then-write races with concurrent requests |
| An unexpected error returns its full technical message and detail | A generic `500` with an `errorId`; the detail is logged under that id | Messages, SQL, and stacks must not leak to API callers |
| `PUT / PATCH` | Both: `PUT` needs all four fields, `PATCH` takes any subset and validates the merged Category/SubCategory pair | Covers both readings of the PDF with clear semantics |
| `UpcDescription` is not among the required fields | `upcDescription` is required too | The column is `NOT NULL` and the load rejects an empty description |
| (not stated) Pagination | `GET /products` returns everything, ordered by `id` | About 120 rows, and the story asks for all products |

## Products screens (web)

Signed-in users land on `/products` (`/` redirects there; a visitor without a
session ends on `/login`). The screens consume the API contract above and
send the token only in `Authorization: Bearer`.

| Route | What it shows | Who |
|---|---|---|
| `/products` | Table of every product (UpcDescription, UpcCode, Category, SubCategory, date added, date modified) with client-side search and sortable columns | admin, manager |
| `/products/[id]` | Every field of one product; "Product not found" for an unknown id | admin, manager |
| `/products/new` | Create form | admin |
| `/products/[id]/edit` | Edit form (PUT), audit fields shown read-only | admin |

- **Roles.** New, Edit, and Delete are rendered only for `admin`. One function,
  `canWrite(user)` in `web/src/lib/permissions.ts`, decides it (true only for
  `admin`), and the list, the detail page, and `AdminOnly` all ask it. A manager
  sees the same six columns and every field of the detail, with no actions
  column. On `/products/new` or `/products/[id]/edit` a manager keeps the URL
  and sees "You are not allowed to do this." with a "Back to products" link; the
  form is never rendered and nothing is fetched. This is a UI hint: the API
  still answers 403 on every write (`{ "statusCode": 403, "message": "Forbidden
  resource", "error": "Forbidden" }`) and the UI shows its own fixed sentence for
  any 403. The role is the token's claim, so a role change applies when the
  token expires (1 hour).
- **Form.** Category and SubCategory come from `GET /categories` and
  `GET /categories/:code/subcategories`; changing the Category reloads and resets
  the SubCategory (re-selecting the same Category changes nothing, and a slow
  answer for a Category the user already left is ignored, so the list always
  matches the Category shown). The form applies the API's rules before sending
  (`upcDescription` required, trimmed, at most 255 characters; `upcCode` exactly
  12 digits, kept as text; both codes required) with the API's wording. A quick
  UPC check against the loaded list warns early (and skips the product being
  edited); the API's `409` is the authority and appears under the `upcCode` field.
  Audit fields are never sent.
- **Delete.** A button opens one confirmation dialog (UPC and description,
  Cancel / Delete) from the table and the detail page, then calls
  `DELETE /products/:id`. A `404` is shown inside the dialog.
- **Dates** are shown as `YYYY-MM-DD HH:mm UTC`, whatever the browser time zone.
- **Errors.** A `500` shows "Unexpected error (reference <errorId>)" and nothing
  technical; support looks the id up in the API log.
- **Tests.** `make check-web` runs lint, typecheck, Vitest (validation, UPC
  check, error mapping, dates, table search and sort), and the build. The screens
  themselves are verified by a browser run recorded in `feature_list.json`.

## Test credentials

`make load` creates these two users out of the box: `.env.example` (copied
to `.env` by `make setup`) already sets `SEED_ADMIN_PASSWORD=Admin123!` and
`SEED_MANAGER_PASSWORD=Manager123!`. The load never changes an existing user,
so on a database loaded with other passwords use `user:reset-password`.

| Username | Password | Role | Access |
|---|---|---|---|
| `admin@prueba.local` | `Admin123!` | `admin` | Full CRUD |
| `manager@prueba.local` | `Manager123!` | `manager` | Read only |

These are test credentials for local use only. The PDF asks to commit
`.env`; instead `.env` stays git-ignored and the committed `.env.example`
carries every value the evaluator needs, so the project starts without any
configuration and no real secret ends up in the repository.

## Automated tests

The API tests run on **Jest** (with `ts-jest`, native ESM). One command from the
repository root runs the unit suite, offline: no database, no network.

```bash
npm test            # same as: make test
```

| Command | What it runs |
|---|---|
| `npm test` / `make test` | API unit tests (`api/src/**/*.spec.ts`), offline |
| `npm run test:e2e -w api` | API e2e tests (`api/test/*.e2e-spec.ts`); needs `make db-up`, creates and drops throwaway databases |
| `npm run test:cov -w api` | Unit tests with V8 coverage (no threshold) |
| `npm run test:watch -w api` | Unit tests in watch mode |

`web/` keeps its own Vitest suite for its UI helpers (`npm test -w web`, part
of `make check-web`). HU-E1 asks for tests of the product business rules and of
authentication, which live in the API, so the Jest suites above cover it.

Where each area of the HU-E1 story is tested:

| Area | Unit tests (offline) | Also proven against PostgreSQL (e2e) |
|---|---|---|
| Required product fields (BR-CAT-001) | `products/product-input.dto.spec.ts`, `load/row-validator.spec.ts`, `products/products.service.spec.ts` (trimming) | `products-write.e2e-spec.ts` |
| UPC uniqueness (BR-CAT-002) | `products/products.service.spec.ts` (409 on the unique index, other errors rethrown), `common/pg-errors.spec.ts` | `products-write.e2e-spec.ts` (index, parallel creates), `schema.e2e-spec.ts` |
| Login and authentication (BR-AUTH-001, 003, 004, 005) | `auth/auth.service.spec.ts`, `auth/guards.spec.ts` (`JwtAuthGuard`), `auth/public-routes.spec.ts`, `auth/reset-password.spec.ts` | `auth.e2e-spec.ts` |
| Role permissions (BR-AUTH-002) | `auth/guards.spec.ts` (`RolesGuard`), `products/products.roles.spec.ts` | `roles.e2e-spec.ts`, `products-write.e2e-spec.ts` |

The tests live next to the code as `*.spec.ts`. In ESM, `jest` is not a global:
import it with `import { jest } from '@jest/globals'` when a test needs mocks.

## Commands

Run `make help` for the full list. The main ones:

| Command | What it does |
|---|---|
| `make dev` / `make dev-api` / `make dev-web` | Run the apps |
| `make db-up` / `make db-down` / `make db-reset` | Manage PostgreSQL |
| `make migrate` / `make load` | Create the tables / load the CSV |
| `make api-up` | Build and start the API container (profile `app`) and wait until `/health` is healthy |
| `npm run user:reset-password -w api -- --username … --password …` | Set a new password for a user |
| `make test` | API unit tests (Jest, offline) |
| `make check-web` | Web gate: lint, typecheck, Vitest, build |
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
- API tests use Jest (the HU-E1 story asks for it); `web/` keeps Vitest for its UI helpers.
