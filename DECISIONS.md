# Design Decisions

> Newest on top. Each entry has a **Decision** and a **Why**, so the next
> session (and the defense session) does not undo something deliberate.

## 2026-11-27 — HU-FE-E1 dropped: web/ keeps Vitest (TD-3)

- **Decision:** the planned HU-FE-E1 card (move `web/` from Vitest to Jest, HU-BE-E1 Q-2) is not built. `web/` keeps Vitest for its UI helpers, and the docs no longer present the move as pending.
- **Why:** HU-E1 asks for automated tests of the product business rules and of authentication; both live in the API, whose unit and e2e suites already run on Jest. Moving the web helpers' tests adds risk before the deadline without covering any rule the story names.

## 2026-11-27 — Public GET /health, one endpoint, API container behind a profile (HU-BE-E2)

- **Decision:** `GET /health` is `@Public()` and answers 200 `{ status: "ok", db: "up" }` or 503 `{ status: "error", db: "down" }` with `Cache-Control: no-store`, statuses only (no version, host, uptime, error text; the detail goes to the API log). The database check is a hand-rolled `SELECT 1` in a transaction with `SET LOCAL statement_timeout = 2000`, raced against a 2 s timer; the Nest runtime pool also sets `connectionTimeoutMillis: 2000` (not the shared options, so `make load` and `make migrate` are unchanged). BR-AUTH-001 and `public-routes.spec.ts` now allow exactly two public handlers, `POST /auth/login` and `GET /health`, and still fail on a third. There is one endpoint, no `/health/live` or `/health/ready`. `docker-compose.yml` gets an `api` service behind the `app` profile (`make api-up`), built from `api/Dockerfile` with the repository root as context, reading `.env` with `DATABASE_URL` overridden to host `db`, healthchecked on `/health`; migrations and the load stay manual from the host. No `@nestjs/terminus`.
- **Why:** a Docker healthcheck cannot carry a token, and the minimal body leaks nothing. `Promise.race` does not cancel a query, so the statement timeout and connection timeout stop a hung PostgreSQL from piling up pending health queries. Compose has no readiness concept and does not restart unhealthy containers, so a live/ready split adds routes without benefit; it can be added later without breaking `/health`. The profile keeps `docker compose up` and `make db-up` database-only so they never collide with `npm run dev` on port 3000. The status line and header are set on the response (`@Res({ passthrough: true })`) because `@Header()` is not applied to a thrown exception. Added by the agent: `API_PORT` (host port, default 3000), because a host dev API already held 3000 during verification; the Dockerfile installs with `--ignore-scripts` (the root `prepare` script runs husky) and the `.dockerignore` sits at the repository root because Docker reads it from the build context.

## 2026-11-27 — Jest replaces Vitest in api/ (HU-BE-E1)

- **Decision:** `api/` runs on Jest 30 with `ts-jest` in native ESM (`node --experimental-vm-modules`), for both the unit suite and the e2e suite; `vitest`, `@vitest/coverage-v8`, `vite` and both Vitest configs are gone from `api/` (Q-1). `web/` keeps Vitest for now and moves in the sibling card HU-FE-E1 (Q-2). The config is `jest.config.js` (not `.ts`, which would need `ts-node`); `jest` is imported from `@jest/globals` in the four files that mock; the e2e setup file `test/e2e-env.js` loads the root `.env` and sets the fixed JWT and CORS values. Coverage is on demand (`test:cov`), with no threshold and no CI (Q-4). New unit tests cover the product write rules (`products.service.spec.ts`, Q-3) and that only `POST /auth/login` is public (`public-routes.spec.ts`, Q-5).
- **Why:** the HU-E1 story names Jest, and the earlier entry said to revisit if the owner preferred literal Jest; two runners in one workspace would double the dependencies and the syntax to know. The migration was cheap (11 mock calls) with one catch: `expect(value, message)` is Vitest-only and became a named object compare. Jest sandboxes `process`, so `process.loadEnvFile` in `src/config.ts` does not reach the tests: the e2e setup loads the `.env` instead of changing `src/`.

## 2026-11-27 — Manager screens: one write rule, no redirect, browser proof (HU-FE-04)

- **Decision:** the write rule lives in one function, `canWrite(user)` in `web/src/lib/permissions.ts` (true only for `admin`), replacing five inline `role === "admin"` comparisons; a grep in the F41 verification fails if one returns. A manager on `/products/new` or `/products/[id]/edit` is not redirected: the URL stays and the page shows "You are not allowed to do this." with a "Back to products" link, and no form or fetch happens (the draft AC3 said redirect; Q-1 kept the HU-FE-02 behavior). No component-test dependency was added (Q-3): `canWrite` has unit tests and the rendering was proved in a browser run as the seeded manager on the local API: the list (6 columns, 107 rows, no actions column, no New), the detail (every field, no Edit or Delete), both write URLs (sentence and link, no inputs, no request to the API), and forged `POST`, `PUT`, `PATCH`, and `DELETE` sent from the page with the manager's token, all answering the three-field 403 with the catalog still at 107. An admin session showed New, Edit, and Delete and the same 107 rows.
- **Why:** the role was compared in five places, so a new role or a mistyped comparison would drift between screens; one pure function is cheap to test and to change. A silent redirect hides why a page is unavailable, while the sentence is the one the API's 403 would give. `@testing-library/react` and jsdom would add a dependency and an environment to test a handful of conditionals, which the browser run covers; revisit if the UI grows more role logic. The browser run is the evidence the API is the real gate: the UI hiding a control proves nothing about security. Not exercised: the UI message for a 403 on a real write (a manager cannot reach one; `describeError` is unit tested), and a stale `admin` token after a demotion.

## 2026-11-27 — Manager read-only access: proof, not new code (HU-BE-04)

- **Decision:** no endpoint or guard was added; HU-BE-02 already restricts the four product writes to `admin`. HU-BE-04 adds a role matrix e2e (admin, manager, no token over every product and category route, with equal read bodies for both roles) and a unit test that fails when a write handler of `ProductsController` has no `@Roles('admin')`. The role stays stateless: it comes from the token claim, so a role change applies when the token expires (1 hour). The 403 body is Nest's own three fields (`statusCode`, `message`, `error: "Forbidden"`). Guards run before validation and lookup, so a manager gets 403 for an invalid body or an unknown id. The PDF's `GET /products/:id/delete` stays a 404 for every role.
- **Why:** the per-route manager checks already existed, so the value left was parity between roles, guard order, and a net for future routes, because a route without `@Roles` is open to any logged-in user. Reading the role from the database on every request would cost a query per call and is a separate card if instant revocation is ever needed. Answering 403 first keeps validation rules and the existence of ids from a role that may not write. A custom filter to hide the `error` field would change the API for no benefit.

## 2026-11-27 — Product screens: routes, roles, checks, and tests (HU-FE-02)

- **Decision:** separate routes (`/products`, `/products/[id]`, `/products/new`, `/products/[id]/edit`); `/` redirects to `/products` and the placeholder home page is gone. The role in the session decides whether New, Edit, and Delete render (admin only); the API stays the real gate (403) and its message is shown. The form mirrors the API's field rules and wording and pre-checks the UPC against the loaded list as a hint only (the edited product is excluded; the `409` is shown on the `upcCode` field). Delete confirmation is one HTML `dialog` component used by the table and the detail page. Dates are shown as `YYYY-MM-DD HH:mm UTC` by reading the ISO string, not through `Date`. Vitest was added to `web/` for pure logic and runs inside `make check-web`; the screens are verified by a recorded browser run.
- **Why:** a URL per screen gives natural 404s and refresh behavior and maps one task to one page. Hiding write controls is a usability layer, never a security one, so the API keeps enforcing roles. Mirroring the API's rules avoids a form that accepts what the server rejects, while the unique index stays the only real duplicate check. A native `confirm` blocks browser automation and cannot be styled. Reading the UTC digits keeps the value identical in every time zone. A heavier front-end test stack was not worth it for one page set; testing the pure rules gives the coverage that matters.
- **Small choices of the agent, open to overrule:** the table shows Category and SubCategory by code (the API returns the code as the name); a manager who opens a write URL sees the forbidden sentence instead of a redirect; the save confirmation travels in memory (`web/src/lib/flash.ts`) so it vanishes on refresh; a 500 shows its `errorId` as a reference in the message.

## 2026-11-27 — Small rules added while building the write endpoints (HU-BE-02 F22)

- **Decision:** a `PATCH` with no editable field answers 400 `at least one editable field is required`; an update never sets `updatedDate` before `dateAdded` (it uses the later of the clock and `dateAdded`); the 255-character limit applies to the submitted description, and the service then trims it; ids beyond the integer range answer 404 and malformed ids 400.
- **Why:** none of these is in the PDF or in the answers, so they are recorded as the agent's choices for the developer to overrule. An empty `PATCH` would only bump the audit fields; a product loaded from the CSV can carry a date ahead of the server clock, and the schema CHECK would turn the update into a 500; a number outside `integer` would make PostgreSQL raise an overflow error instead of a clear 404.

## 2026-11-27 — Delete is permanent; the CSV can recreate a deleted product (HU-BE-02 Q-9)

- **Decision:** `DELETE /products/:id` removes the row for good. `make load` keeps its insert-or-skip-by-UPC behavior (BR-LOAD-001), so a product that was deleted but is still in the CSV comes back on the next load. The README and BR-LOAD-001 say so.
- **Why:** the CSV is the official source (BR-LOAD-002). Soft delete or a tombstone table would add a column or a table, change every query, and reopen the finished HU-BE-01 scope for a rule nobody asked for.

## 2026-11-27 — `upcDescription` is required (HU-BE-02 Q-8)

- **Decision:** `upcDescription` is required on create and update: not blank after trimming, at most 255 characters, 400 naming the field. The PDF lists only `upcCode`, `categoryCode`, and `subCategoryCode` as required. On `PATCH` it may be omitted, but when sent it must still be valid.
- **Why:** `products.upc_description` is `NOT NULL` and the CSV load already rejects an empty description, so the API would otherwise store a value the load refuses. It adds one required field beyond the PDF and avoids a schema change.

## 2026-11-27 — The product list is not paginated (HU-BE-02 Q-7)

- **Decision:** `GET /products` returns the whole catalog in one response, ordered by `id`; sorting and searching are client-side.
- **Why:** about 120 products, the story asks for all of them, and the form's duplicate pre-check needs the full list. Pagination would add a second response shape for no gain; revisit if the catalog reaches thousands of rows.

## 2026-11-27 — Both `PUT` and `PATCH` update a product (HU-BE-02 Q-6)

- **Decision:** `PUT /products/:id` replaces the editable fields (all four required); `PATCH /products/:id` takes any subset and keeps the rest. Both end in one `update` that validates the Category/SubCategory pair against the merged state, including the stored values.
- **Why:** the PDF says "PUT / PATCH", so both readings are served with clear semantics. Checking the merged state means a `PATCH` that changes only the category cannot leave a SubCategory in another Category (BR-CAT-003).

## 2026-11-27 — Unexpected errors answer a generic 500 with an `errorId` (HU-BE-02 Q-5)

- **Decision:** a global `UnexpectedErrorFilter` answers `{ statusCode: 500, message: "Unexpected error", errorId }` and logs the request, the error message, the SQLSTATE code and detail, and the stack under the same `errorId`. Deliberate HTTP errors keep their own bodies. Request bodies and SQL parameters are never logged. The PDF asks for the full technical message and detail in the response.
- **Why:** messages, SQL, and stack traces reveal the database structure to any caller. The `errorId` gives support what it needs (find the log line) without exposing it. A real PostgreSQL failure is covered by an e2e test.

## 2026-11-27 — The unique index decides duplicate UPCs (HU-BE-02 Q-4)

- **Decision:** `UQ_products_upc_code` is the single authority. The API catches PostgreSQL error 23505 on that index and answers 409 `UPC code … already exists`, on create and on update to another product's UPC. The web form may pre-check the list it loaded, only as a hint.
- **Why:** checking the list and then writing races with concurrent requests, and the database error would surface as a misleading 500. Six parallel creates of one UPC give one 201 and five 409 in the e2e.

## 2026-11-27 — The server sets the audit fields (HU-BE-02 Q-3)

- **Decision:** on create `dateAdded` and `updatedDate` are the server's UTC clock and `addedBy` / `modifiedBy` the token's username; on update only `updatedDate` and `modifiedBy` change. The DTOs do not declare these fields, so values sent by the client are ignored, not rejected. The form shows them read-only. The PDF has the form send all four.
- **Why:** a client-supplied audit trail can be forged: any admin could attribute a change to someone else or backdate it. The server is the only party that knows the time and, through the token, the user.

## 2026-11-27 — Delete is `DELETE /products/:id`, never a GET (HU-BE-02 Q-2)

- **Decision:** `DELETE /products/:id` answers 204 with no body, called from a button after a confirmation. `GET /products/:id/delete` does not exist (404). The PDF deletes from a table link with a GET.
- **Why:** a GET that changes data can be fired by link prefetching, crawlers, or a cross-site link. `DELETE` has the right semantics, and the HU-FE-02 delete task already assumes a button.

## 2026-11-27 — The token travels only in `Authorization: Bearer` (HU-BE-02 Q-1)

- **Decision:** every product and category route, reads and writes, takes the token from `Authorization: Bearer`. A `token` field in the body is ignored (the global `ValidationPipe` uses `whitelist`) and never read: a write with the token only in the body answers 401. The PDF puts the token in the body for create, edit, and delete.
- **Why:** one transport lets the single global `JwtAuthGuard` protect everything, matches the HU-BE-03 contract and the HU-FE-03 API client, and keeps the token out of request-body logs.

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

## 2026-11-27 — Vitest instead of Jest for API tests *(superseded by "Jest replaces Vitest in api/")*

- **Decision:** keep Vitest, the NestJS 12 default.
- **Why:** HU-E1 mentions Jest; Vitest has a Jest-compatible API and avoids reconfiguring an ESM project. Revisit if the human prefers literal Jest.

## 2026-11-27 — Dependent Category → SubCategory selector (HU-FE-E3)

- **Decision:** the cascade already shipped with HU-FE-02, so HU-FE-E3 only closes its gaps. Changing the Category always clears the SubCategory, in create and edit (Q-1); re-selecting the same Category is not a change and keeps it. A "latest wins" guard (`createLatestGuard`, `web/src/lib/category-cascade.ts`) makes only the answer for the Category currently shown fill the SubCategory list, including the edit page's initial load. The rule and the guard are unit tested; the wiring is proved by a browser run, with no jsdom or Testing Library (Q-2).
- **Why:** a slow answer for a Category the user had left could replace the list of the current one, so a SubCategory of the wrong Category could be offered. The API already refuses a mismatched pair with 400, so this is a UX guarantee, not the only defense.
- **Evidence:** with `window.fetch` patched to delay the first SubCategory request by 1.5 s and the Category switched immediately, the old code showed `LAC` with `BEB-*` options and the guarded code showed only `LAC-*` options with an empty selection. The same on the edit page of product 1 passed with the guard (the old code was not re-run there). A forged `PUT` with `LAC` and `BEB-ENE` answered 400 and left the product unchanged.
