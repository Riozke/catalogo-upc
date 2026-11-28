<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-BE-E2.md`. -->

# SPEC HU-BE-E2 — Health monitoring

Status: done
Story: HU-BE-E2
Layer: api
Sibling: none

## Card (raw)
HU-E2
Monitoreo de
salud
Como operador del sistema, quiero un
endpoint que indique el estado de la API y de
la base de datos, para detectar fallas
rápidamente.
• Endpoint /health que reporta el estado de la
API y de la conexión a la base de datos.
• Usado como healthcheck en docker-compose

## Restated goal
An operator (or an orchestrator) needs one cheap call that says whether the
API process is up and whether it can reach PostgreSQL, so a failure is
noticed without reading logs. `GET /health` answers 200 when both are fine and
503 when the database cannot be reached, with a small JSON body (`status`, `db`). The same endpoint is wired as the healthcheck of the API
service in `docker-compose.yml`, so `docker compose ps` shows the API as
healthy or unhealthy. There is no UI, so the card has no frontend sibling.

## Scope
**In scope**
- `GET /health`, public (no token), reporting the API state (`status`) and the database
  connection state (`db`) (Q-1).
- A real database round trip (`SELECT 1`) with a 2 s timeout, aborted at driver level too so hung checks do not pile up, not just "the
  pool object exists" (Q-3).
- HTTP 200 when everything is up, 503 when the database is down; the body never
  leaks connection strings, credentials or driver error text.
- An `api` service in `docker-compose.yml`, behind the `app` compose profile, that builds the API and uses
  `/health` as its healthcheck (Q-2), with a Dockerfile for the API, a `.dockerignore`, and `make api-up`.
- Unit and e2e tests, including the database-down case, and docs (README,
  `docs/integrations.md`, `docs/business-rules.md`, `DECISIONS.md`).

**Out of scope**
- Metrics, tracing, uptime dashboards, alerting, or log shipping.
- Checking anything other than the database (no external integrations exist).
- A frontend page or banner for health (no UI card).
- Containerizing `web/`, or changing the production deployment story beyond the
  `api` service needed to use the healthcheck.
- A readiness/liveness split (`/health/live`, `/health/ready`) (Q-4).

## Open questions
- **Q-1** — The story says `/health`, and the API has no global prefix. Must it be public, and does it stay out of the Bearer-token rule? BR-AUTH-001 today says only `POST /auth/login` is public and `public-routes.spec.ts` enforces it.
  - **Proposed:** yes, `GET /health` is `@Public()`: a docker healthcheck cannot hold a token, and the story asks for an operator-facing probe. The body is minimal (statuses only, no versions, hostnames, or error text). BR-AUTH-001 and `public-routes.spec.ts` change to "exactly two public handlers: `AuthController.login` and `HealthController.check`", recorded in `DECISIONS.md`.
  - **Answer:** Option 1, public. `GET /health` with `@Public()`; statuses only: 200 `{ "status": "ok", "db": "up" }` when `SELECT 1` succeeds, 503 `{ "status": "error", "db": "down" }` when it fails. No version, host, uptime, error message or stack in the body; failure detail goes only to the API log. Short database timeout (about 2 s) so the healthcheck never hangs. Update BR-AUTH-001, `public-routes.spec.ts` and `DECISIONS.md` to allow exactly two public handlers (`POST /auth/login` and `GET /health`); the test must still fail if a third appears. Record the rationale in `DECISIONS.md` (a Docker healthcheck cannot carry a token; the minimal body leaks nothing). Tests: unit (up 200, down 503, timeout 503) and e2e against PostgreSQL (200 without a token).
- **Q-2** — `docker-compose.yml` only has `db` (and the optional `adminer`) today; there is no `api` service and no Dockerfile. "Used as healthcheck in docker-compose" needs an API container. Add one?
  - **Proposed:** yes. Add `api/Dockerfile` (multi-stage, Node LTS alpine, builds with `npm ci` and `nest build`, runs `node dist/main.js`, non-root user) and an `api` service: `depends_on: db: condition: service_healthy`, `DB_HOST=db`, the same `POSTGRES_*` variables, `JWT_SECRET` and `WEB_ORIGINS` from `.env`, port `3000`, and `healthcheck` with `node -e "fetch('http://localhost:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"` (alpine has no `curl`; Node 22 has `fetch`), `interval: 10s`, `timeout: 3s`, `retries: 5`, `start_period: 20s`. The existing local flow (`make db-up`, API on the host) is unchanged. Migrations are not run by the container; the README says to run `make migrate` first.
  - **Answer:** Option 1, add the `api` service, with adjustments. (a) The service sits behind a compose profile (`profiles: ["app"]`) so `docker compose up -d` and `make db-up` still start only the database and never collide with `npm run dev` on port 3000; add `make api-up` (`docker compose --profile app up -d --wait api`) and document it. (b) The API reads `DATABASE_URL`, not `DB_HOST`: use `env_file: .env` and override `DATABASE_URL=postgresql://prueba:prueba123@db:5432/productos_upc` in the service environment; `JWT_SECRET`, `JWT_EXPIRES_IN` and `WEB_ORIGINS` come from `.env`. (c) Build context is the repository root (npm workspaces + root `package-lock.json`), Dockerfile at `api/Dockerfile`; multi-stage: build with dev dependencies, run with production dependencies only, Node alpine, non-root user, `node dist/main.js`; add a `.dockerignore` (`node_modules`, `.next`, `dist`, `.git`, `.env`). (d) Healthcheck must fail on a non-2xx response or a network error: `node -e "fetch('http://localhost:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"`, interval 10s, timeout 3s, retries 5, start_period 20s. (e) Migrations and the initial load stay manual from the host (`make migrate`, `make load`); the README says they must run before the api container is used. (f) Verify: `docker compose --profile app up -d --wait api` reaches `(healthy)`, and stopping `db` turns it `(unhealthy)`.
- **Q-3** — How should the database be checked, and how long may it take?
  - **Proposed:** inject TypeORM's `DataSource` and run `SELECT 1` with a 2-second timeout (`Promise.race`). No new dependency (`@nestjs/terminus` is skipped: it would add a package for one query). Any error or timeout means `database: "down"` and a 503; the error is logged server-side (through the existing Nest `Logger`) and never returned.
  - **Answer:** Option 1, hand-rolled `SELECT 1`, with one addition. Inject TypeORM's `DataSource` and run `SELECT 1` raced against a 2 s timeout (`Promise.race`, timer cleared in `finally`). Any error or timeout means `db: "down"` and a 503; the error goes to the Nest `Logger` only, never the body. `Promise.race` does not cancel the query, so a hung PostgreSQL could pile up pending health queries: also set driver-level limits (`extra: { connectionTimeoutMillis: 2000 }`, and a statement timeout for the health query, e.g. `SET LOCAL statement_timeout` or `query_timeout`) so the underlying query is aborted too, and keep these limits from affecting the load command and the migrations. Unit tests with a mocked `DataSource`: query resolves gives 200 up; query rejects gives 503 down; query never resolves gives 503 down after the timeout (fake timers), and the timer is cleared on success.
- **Q-4** — One endpoint or liveness and readiness separately?
  - **Proposed:** one endpoint, as the story says. If the database is down the API is reported unhealthy (503) even though the process is alive; for this single-service setup that is what the operator wants to see. A split can be added later without breaking `/health`.
  - **Answer:** Option 1, one `/health`. Keep a single `GET /health` that reports both the API and the database, as the story asks; a database outage makes it answer 503. Do not add `/health/live` or `/health/ready`; BR-AUTH-001 stays at exactly two public handlers. Add one line to `DECISIONS.md`: compose has no readiness concept and does not restart unhealthy containers, so a split adds routes without benefit; it can be added later without breaking `/health`.
- **Q-5** — Response shape. Which body does the operator get?
  - **Proposed:** already set by the Q-1 answer: `{ "status": "ok" | "error", "db": "up" | "down" }`, nothing else, same shape for 200 and 503, no timestamp. Only open point: add `Cache-Control: no-store` so a proxy never serves a stale "ok" (proposed yes).
  - **Answer:** Option 1, `Cache-Control: no-store`. Send it on both the 200 and the 503. Nest's `@Header()` is not applied when the response comes from a thrown exception, so do not rely on it for the 503: set the status and the header on the response in both branches (e.g. `@Res({ passthrough: true })` and `res.status(...).setHeader(...)`), or otherwise make sure the 503 path carries the header too. Tests: the e2e asserts the header on the 200 (database up) and on the 503 (database unreachable), not just the status codes.

## Acceptance criteria
- [ ] AC1: Given the API running and PostgreSQL reachable, when `GET /health` is called without a token, then the response is 200 with exactly `{ "status": "ok", "db": "up" }`.
- [ ] AC2: Given the API running and PostgreSQL stopped or unreachable, when `GET /health` is called, then the response is 503 with exactly `{ "status": "error", "db": "down" }`, and it answers within 3 seconds (it does not hang on the dead connection).
- [ ] AC3: Given a database failure, then the response body contains no connection string, host, user, password, stack trace, or driver message (the failure is logged server-side only).
- [ ] AC4: Given any other route, then it still requires a valid Bearer token: `GET /products` without a token is still 401, and a test fails when any handler other than `AuthController.login` and `HealthController.check` is `@Public()` (exactly two public handlers).
- [ ] AC5: `GET /health` sends `Cache-Control: no-store` on both the 200 and the 503 (asserted in the e2e on both, not only the status codes) and accepts only GET (other methods answer 404, as for any unknown route).
- [ ] AC6: Given migrations applied, when `docker compose --profile app up -d --wait api` (or `make api-up`) runs, then `api` reaches `(healthy)` once the database is healthy; after `docker compose stop db`, `api` becomes `(unhealthy)` within the healthcheck window (interval times retries). `docker compose up -d` and `make db-up` still start only the database.
- [ ] AC7b: Given a PostgreSQL that accepts the connection but never answers, then repeated `/health` calls do not accumulate pending queries: the health query is aborted by a statement timeout of 2 s (`SET LOCAL statement_timeout`), and connecting is bounded by `connectionTimeoutMillis: 2000` on the Nest runtime pool only; `make load`, `make migrate` and the TypeORM CLI keep the shared options unchanged (`typeorm.options.spec.ts` still passes).
- [ ] AC7: `npm test` stays offline: the unit tests mock the `DataSource`; the real database-down case is proven in the e2e suite (needs `make db-up`).
- [ ] AC8: Documentation: the README documents `GET /health`, its two responses, the compose healthcheck and how to see it (`docker compose ps`); `docs/integrations.md` lists PostgreSQL as the dependency the probe checks; `docs/business-rules.md` has a `BR-HEALTH-001` and BR-AUTH-001 states the two public routes; `DECISIONS.md` records the decisions of Q-1 to Q-5.

## Technical plan

### Repo facts (read 2026-11-27)
- No global prefix: the app mounts controllers at the root (`AuthController` is `/auth`). `/health` is a root-level controller.
- `JwtAuthGuard` is global; `@Public()` (`api/src/auth/public.decorator.ts`, `IS_PUBLIC_KEY`) opts a handler out. `api/src/auth/public-routes.spec.ts` (F53 of HU-BE-E1) asserts that exactly one handler is public; it must change to two in the same commit as the endpoint.
- `api/src/db/database.module.ts` registers `TypeOrmModule.forRootAsync`, so `DataSource` is injectable anywhere. Errors elsewhere go through the global `UnexpectedErrorFilter` (generic 500 with `errorId`); the health endpoint handles its own database error so it can answer 503 with the health shape instead.
- `app.controller.ts` serves the scaffold `GET /` (protected). Health does not live there.
- Tests run on Jest (HU-BE-E1); the e2e suite uses a throwaway database and a fixed JWT environment (`api/test/e2e-env.js`).
- `docker-compose.yml` has `db` (with a `pg_isready` healthcheck) and `adminer`; no API image exists.

### Implementation (F82, F83)
- `api/src/health/health.service.ts`: `check()` runs the probe raced against a 2 s timer (cleared in `finally`). The probe takes a query runner, starts a transaction, runs `SET LOCAL statement_timeout = 2000` then `SELECT 1`, commits, and always releases the runner, so PostgreSQL aborts a hung health query and the setting dies with the transaction (no other query is affected); returns `{ status, db }` and logs the caught error with `Logger.warn`.
- `api/src/health/health.controller.ts`: `@Controller('health')`, `@Public()` on `@Get()`, injects `@Res({ passthrough: true }) res` and in both branches calls `res.status(200 or 503)` and `res.setHeader('Cache-Control', 'no-store')`, returning the `{ status, db }` body. It does not throw `ServiceUnavailableException` and does not use `@Header()`, because Nest does not apply decorator headers to a thrown exception's response.
- `api/src/db/database.module.ts`: the Nest runtime factory adds `extra: { connectionTimeoutMillis: 2000 }` (pg default is no limit) so a health check cannot wait forever for a connection. It is set in this factory, not in the shared `buildTypeOrmOptions()`, which `data-source.ts`, `make load` and `make migrate` use, so those keep their current behavior. Side effect, accepted: API requests also fail after 2 s without a connection instead of waiting indefinitely.
- `api/src/health/health.module.ts`, imported in `app.module.ts`.
- `public-routes.spec.ts`: expected public set becomes `AuthController.login` and `HealthController.check`; add `HealthController` to the scanned controllers.
- Unit tests (`health.service.spec.ts`, `health.controller.spec.ts`): query ok gives ok; query rejects gives error and a down database; query never resolves gives down after the timeout (fake timers) and the timer is cleared on success and on failure; the query runner is always released; `SET LOCAL statement_timeout` runs before `SELECT 1`; the returned object never contains the error message; the headers and status codes.
- E2E (`api/test/health.e2e-spec.ts`): ok with the throwaway database; no token needed; 503 after the e2e's own `DataSource` is destroyed (or a second app pointed at a closed port), answer under 3 s; `GET /products` without a token is still 401.
- Mutation checks (record in the evidence): remove `@Public()` (401); make the check always return up (database-down test fails); return `error.message` in the body (leak test fails).

### Docker (F84)
- `api/Dockerfile` (multi-stage: build stage with dev dependencies runs `nest build`; run stage installs production dependencies only, Node alpine, non-root user, `CMD ["node","dist/main.js"]`) and a root `.dockerignore` (Docker reads it from the build context; `node_modules`, `.next`, `dist`, `.git`, `.env`). Build context is the repo root, because the workspace needs the root `package-lock.json` (`build: { context: ., dockerfile: api/Dockerfile }`).
- `docker-compose.yml`: `api` service with `profiles: ["app"]`, `env_file: .env`, `environment: DATABASE_URL=postgresql://prueba:prueba123@db:5432/productos_upc` (overrides the host-based value; `JWT_SECRET`, `JWT_EXPIRES_IN`, `WEB_ORIGINS` come from `.env`), `depends_on: db: condition: service_healthy`, port `3000`, and the `node -e fetch(...)` healthcheck (interval 10s, timeout 3s, retries 5, start_period 20s; fails on non-2xx or a network error).
- `Makefile`: `api-up` runs `docker compose --profile app up -d --wait api`; `make db-up` and `docker compose up -d` are unchanged.
- Verification needs Docker: the task runs `docker compose --profile app config -q` and the greps; the live proof of AC6 (`--wait` reaches healthy, stopping `db` turns it unhealthy) is recorded as evidence, and the agent says so if Docker is unavailable.

### Documentation (F85)
- README (health section, compose usage), `docs/integrations.md`, `docs/business-rules.md` (`BR-HEALTH-001`, edit BR-AUTH-001), `DECISIONS.md`, and the `ia/` log as the harness requires.

### Order and git
- Branch `feature/HU-BE-E2-health`. F82 (service and controller with unit tests) then F83 (e2e and the public-routes change); F84 (Dockerfile and compose, layer `repo` because it touches the root `docker-compose.yml`); F85 (docs). One small commit per task; `api/` and root files do not mix with `web/`.
- Note: `make spec-new` still fails on macOS (GNU-only `sed -i`), so `Layer` and `Sibling` were filled by hand, as in HU-BE-E1.

## API contract

### `GET /health`
- **Roles:** public (no `Authorization` header needed; a token, if sent, is ignored).
- **Request:** no body, no query.
- **200 OK** (API up, database reachable):
```json
{ "status": "ok", "db": "up" }
```
- **503 Service Unavailable** (database unreachable or slower than 2 s):
```json
{ "status": "error", "db": "down" }
```
- **Headers:** `Cache-Control: no-store` on both.
- **Other statuses:** none specific. If the whole process is down, the caller gets no answer (connection refused), which is the signal the docker healthcheck turns into `unhealthy`.
- **Side effects:** none; one `SELECT 1` per call.

## Task breakdown
```json tasks
[
  {
    "id": "F82",
    "story": "HU-BE-E2",
    "layer": "api",
    "behavior": "GET /health is a public endpoint that runs SELECT 1 with a 2 s timeout and answers 200 {status, db} when the database is up and 503 with the same shape when it is down or too slow, with Cache-Control no-store on both statuses and no error text in the body; unit tests mock the DataSource (AC1, AC2, AC3, AC5, AC7).",
    "verification": "make check-api && npm test -w api -- health",
    "depends_on": []
  },
  {
    "id": "F83",
    "story": "HU-BE-E2",
    "layer": "api",
    "behavior": "The e2e suite proves /health against a real PostgreSQL (200 without a token, 503 within 3 s when the connection is gone, Cache-Control no-store asserted on both, other routes still 401) and public-routes.spec.ts expects exactly two public handlers, AuthController.login and HealthController.check; mutation checks recorded (AC2, AC3, AC4).",
    "verification": "make db-up && npm run test:e2e -w api -- health && npm test -w api -- public-routes",
    "depends_on": [
      "F82"
    ]
  },
  {
    "id": "F84",
    "story": "HU-BE-E2",
    "layer": "repo",
    "behavior": "An API Dockerfile, a .dockerignore, an api service behind the app compose profile and make api-up: the service waits for a healthy db, takes DATABASE_URL from an override and the rest from .env, and uses GET /health as its healthcheck (10s, 3s, 5 retries, 20s start period); the compose file validates and the default flow still starts only the db (AC6).",
    "verification": "docker compose --profile app config -q && grep -q '/health' docker-compose.yml && grep -q 'profiles' docker-compose.yml && grep -q 'service_healthy' docker-compose.yml && test -f api/Dockerfile && test -f .dockerignore && grep -q '^api-up:' Makefile",
    "depends_on": [
      "F82"
    ]
  },
  {
    "id": "F85",
    "story": "HU-BE-E2",
    "layer": "repo",
    "behavior": "README, integrations, business rules (BR-HEALTH-001, BR-AUTH-001 with two public routes) and DECISIONS document the health endpoint, its responses, and the compose healthcheck (AC8).",
    "verification": "grep -q 'GET /health' README.md && grep -q 'BR-HEALTH-001' docs/business-rules.md && grep -qi 'health' docs/integrations.md && grep -qi 'HU-BE-E2' DECISIONS.md && make check",
    "depends_on": [
      "F83",
      "F84"
    ]
  }
]
```
