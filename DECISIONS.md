# Design Decisions

> Newest on top. Each entry has a **Decision** and a **Why**, so the next
> session (and the defense session) does not undo something deliberate.

## 2026-11-27 — The web app keeps the token in `localStorage` (HU-FE-03 Q-1)

- **Decision:** the access token is stored in `localStorage`, as the PDF asks. The risk (any XSS can read it) is mitigated by the 1-hour expiry (HU-BE-03 Q-3) and by never rendering raw HTML: `react/no-danger` is an ESLint error and `dangerouslySetInnerHTML` is absent from `web/src`.
- **Why:** it complies with the PDF (AC4) and is the simplest option. An httpOnly cookie would hide the token from scripts but needs a Next.js proxy that turns the cookie into `Authorization: Bearer` (or a changed API contract) plus CSRF handling, which reopens a finished backend card for a one-day assessment.

## 2026-11-27 — Usernames are lowercase, opaque logins (HU-BE-03 Q-7)

- **Decision:** the login field stays named `username` but is any non-empty string, trimmed and lowercased on login and on reset. A migration adds `CHECK (username = lower(username))`; the seed users were already lowercase.
- **Why:** the PDF calls it `username` while the values are emails; tying the logic to email format adds nothing. Normalizing once, with a constraint behind it, prevents `Admin@x` and `admin@x` from coexisting.

## 2026-11-27 — CORS only for the `WEB_ORIGINS` list (HU-BE-03 Q-6)

- **Decision:** the API allows only the origins in the comma-separated `WEB_ORIGINS` (trimmed, blanks ignored, default `http://localhost:3001`), instead of every origin as the PDF says.
- **Why:** defense in depth; several origins can be listed for local, evaluation, and deployed front ends. CORS is a browser-side restriction only: the JWT guard remains the access control.

## 2026-11-27 — One generic login error, with a dummy password comparison (HU-BE-03 Q-5)

- **Decision:** a failed login always answers 401 `Invalid username or password`, and an unknown user still costs a bcrypt comparison against a dummy hash. The PDF asks for a message that says which of the two is wrong.
- **Why:** distinct messages let anyone list valid usernames; the dummy comparison keeps the response time of an unknown user close to a wrong password. The front end shows the generic message.

## 2026-11-27 — Passwords stay bcrypt hashes; support resets them (HU-BE-03 Q-4)

- **Decision:** passwords are never stored in plain text or reversibly. Support restores access with `npm run user:reset-password -w api -- --username … --password …`, which stores a new bcrypt hash, instead of reading the old password from the database as the PDF asks. A password starting with a dash is given as `--password=<value>`.
- **Why:** plain-text or reversible storage exposes every account to anyone with database access or a backup, and it would undo the bcrypt seed of HU-BE-01. Support's real need is regaining access, which a reset covers. Typing a password on the command line leaves it in shell history; the README says so.

## 2026-11-27 — Tokens expire after `JWT_EXPIRES_IN`, default 1 hour (HU-BE-03 Q-3)

- **Decision:** access tokens expire (default `1h`, configurable); there are no refresh tokens. The PDF asks for tokens that never expire. On a 401 the web app clears the session and returns to login (HU-FE-03).
- **Why:** a stateless token that never expires cannot be revoked and works forever if stolen. A refresh flow is out of scope for the first version; re-login after the expiry is the accepted cost.

## 2026-11-27 — The JWT secret lives only in the API (HU-BE-03 Q-2)

- **Decision:** `JWT_SECRET` is read only by the API (`api/src/config.ts`); the API signs and verifies with it, pins HS256, and ignores `X-Jwt-Secret`. Nothing secret goes into `NEXT_PUBLIC_*`, and the front end only stores the token it receives. The API refuses to start without the secret (checked when `AuthModule` starts, so `make load` and `make migrate` still run without it).
- **Why:** the PDF has the front end choose the signing secret and the API trust it, so anyone could mint an admin token with a secret of their own. Keeping the secret server-side is the only way the signature proves anything.

## 2026-11-27 — Login is `POST /auth/login` only (HU-BE-03 Q-1)

- **Decision:** login takes a JSON body on `POST /auth/login`. The PDF's `GET /auth/login?username=…&password=…` is not offered (it answers 404), and the front end uses POST exclusively.
- **Why:** credentials in a URL are exposed in server logs, browser history, and proxy logs. Security takes priority over literal compliance with an insecure contract; the deviation is listed in the README.

## 2026-11-27 — How the load runs (HU-BE-01 F12)

- **Decision:** `npm run load -w api` (`make load`) builds the project, then runs `api/src/load/load.command.js`. `runLoad` validates the whole file first, then does everything in one transaction: categories, subcategories, and products are inserted with `ON CONFLICT DO NOTHING`; every source line is upserted into `product_import_rows` by line; missing seed users are created. The first summary line counts what this run created; two closing lines give the skipped rows and the catalog totals. A SubCategory already in the database keeps its Category: a row that pairs it with another one is rejected. The staging row of a re-run reflects the latest run, so rows loaded on the first run read `existing` afterwards.
- **Why:** one transaction means a failure (for example a missing seed password) leaves nothing half loaded. Counting what the run created makes idempotency visible (`products=0` on a re-run) while the totals line shows the catalog is intact. Checking existing parents keeps BR-CAT-003 true across runs, not only inside one file. The load is tested against a throwaway database so it can never touch the developer's data.

## 2026-11-27 — Physical schema of the catalog (HU-BE-01 F10)

- **Decision:** five tables in one migration (`CreateCatalog`). `categories` and `subcategories` carry a unique `code` and a nullable `name`. `products` stores `upc_code char(12)` behind a unique index and `CHECK (upc_code ~ '^[0-9]{12}$')`, `CHECK (updated_date >= date_added)`, a non-unique `source_id`, `timestamptz` dates, and a NOT NULL `subcategory_id`; a product has no Category column, its Category is reached through its SubCategory. Foreign keys are `ON DELETE RESTRICT`. `users` has `username` (unique), `password_hash`, and a `role` CHECK for `admin` / `manager`. `product_import_rows` keeps one row per file line (unique `line`) with `raw_text`, `source_id`, `status` (`loaded`, `existing`, `duplicate`, `rejected`), and `reason`. Ids are identity columns.
- **Why:** deriving the Category from the SubCategory makes "the SubCategory belongs to the given Category" true by construction. Unique `line` lets the load upsert its staging rows on a re-run so they do not multiply, which keeps AC5. `existing` marks valid rows whose UPC was already in the catalog (insert-or-skip, Q-5). The schema tests use raw SQL inside rolled-back transactions because Node cannot load the `.ts` entity and migration globs under Vitest.

## 2026-11-27 — Local database on port 5433

- **Decision:** on this machine `.env` (git-ignored) sets `POSTGRES_PORT=5433` and the matching `DATABASE_URL`; `docker-compose.yml` and `.env.example` keep 5432.
- **Why:** port 5432 is held by another project's container. The compose file already reads `POSTGRES_PORT`, so nothing tracked had to change; a clean clone still defaults to 5432.

## 2026-11-27 — CSV row classification rules (HU-BE-01 F11)

- **Decision:** `api/src/load/row-validator.ts` classifies each CSV row as `valid`, `duplicate`, or `rejected` before anything is written. A SubCategory's parent Category is the one on the first fully valid row that uses it; a later row that pairs it with another Category is rejected (Id 112). "Identical" duplicate rows must match on all nine normalized columns; the same UPC with any difference is a conflict and the later row is rejected. A row with several problems lists all of them in its reason. A quoting error in one record rejects that record; an unterminated quote or a wrong header fails the whole file (exit code 1 in the contract). `AddedBy` and `ModifiedBy` are optional (empty becomes null) because no rule requires them.
- **Why:** the CSV has no Category-to-SubCategory table, so "first valid row wins" mirrors the first-UPC-wins rule of Q-5 without guessing a code format. Rejecting instead of repairing follows Q-4 (no guessing at corrupted data), and listing every reason lets the business fix the source file in one pass.

## 2026-11-27 — TypeORM with PostgreSQL; migrations run from the compiled build

- **Decision:** TypeORM 1.x via `@nestjs/typeorm` and the `pg` driver. One options builder (`api/src/db/typeorm.options.ts`) feeds both the Nest `DatabaseModule` (`autoLoadEntities`) and the CLI data source (`api/src/db/data-source.ts`). `synchronize` is off; the CLI runs against `dist/db/data-source.js` after `nest build`. The API's `config.ts` loads the root `.env` with `process.loadEnvFile`.
- **Why:** the developer chose TypeORM. Running the CLI on compiled JS avoids a TypeScript loader in an ESM project; a single options builder keeps the app and the CLI pointed at the same database and migrations. Loading `.env` in `config.ts` makes `npm run dev:api` and the CLI work without extra tooling.

## 2026-11-27 — Draft specs are exempt from the registration guard

- **Decision:** `scripts/registration-guard.sh` lets a commit through when its only non-exempt files are specs whose staged `Status` is `draft` (in addition to `done`).
- **Why:** drafting specs for the human to review is planning, not product code; without this, draft specs could not be committed before intake. Accepted / in-progress specs still move together with `feature_list.json`.

## 2026-11-27 — Story keys come from the assessment PDF; no external tracker

- **Decision:** cards are the PDF's user stories (`HU-01` … `HU-04`, `HU-E1` … `HU-E3`); emergent work uses `TD-<n>`. Commits get a `Refs: <KEY>` trailer from the branch name.
- **Why:** the assessment has no ticket system; the PDF is the single source of demand, and the trailer makes the graded commit history traceable to stories.

## 2026-11-27 — Single integration branch: `main`

- **Decision:** story branches (`feature/HU-01-…`) start from and merge back to `main` with `--no-ff`.
- **Why:** a one-day assessment does not need a `develop`/release split; `--no-ff` keeps each story visible in the history.

## 2026-11-27 — Committed artifacts are written in English

- **Decision:** code, comments, commits, docs, and agent-written spec sections are English *(doctor-enforced)*. Exempt: a spec's `## Card (raw)` (verbatim PDF text), `**Answer:**` fields, and `ia/prompts/`.
- **Why:** one consistent language for the repo; verbatim human input is kept as-is so nothing is lost in translation.

## 2026-11-27 — Agent harness and spec-driven flow adopted

- **Decision:** the repo is operated through a harness (AGENTS.md router, feature_list.json with WIP=1 and executable verifications, spec gate, registration guard, `make check` as the done gate).
- **Why:** agent sessions start cold; the repo must answer "what is this, how do I start, what's next, when is it done" on its own — and every decision must be defensible in the defense session.

## 2026-11-27 — npm workspaces monorepo (`api/`, `web/`)

- **Decision:** one public repo with npm workspaces; no Nx/Turborepo. `.npmrc` sets `legacy-peer-deps=true`.
- **Why:** the assessment asks for one public repo link and easy setup; the `.npmrc` works around an npm peer-resolution crash (`edgesOut`) in workspaces.

## 2026-11-27 — Removed the NestJS CLI default telemetry and Google fonts

- **Decision:** dropped `@nestjs/observe` (and `@nestjs/mau`) from the API scaffold and `next/font/google` from the web scaffold.
- **Why:** external telemetry needs an account link and is not required; the web build should not depend on downloading fonts.

## 2026-11-27 — Vitest instead of Jest for API tests

- **Decision:** keep Vitest, the NestJS 12 default.
- **Why:** HU-E1 mentions Jest; Vitest has a Jest-compatible API and avoids reconfiguring an ESM project. Revisit if the human prefers literal Jest.
