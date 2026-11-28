# 10 — HU-BE-E2 health monitoring spec and implementation

Prompts by the developer, verbatim, in order. Not logged on purpose: the
instruction to log the next commits in `ia/`, and the Q-1 answer (the developer
asked not to log it).

## Prompt 1

> Create an spec file for this feature
>
> HU-E2
> Monitoreo de
> salud
> Como operador del sistema, quiero un
> endpoint que indique el estado de la API y de
> la base de datos, para detectar fallas
> rápidamente.
> • Endpoint /health que reporta el estado de la
> API y de la conexión a la base de datos.
> • Usado como healthcheck en docker-compose

## Prompt 2

> Show me the questions starting with Q-1

## Prompt 3

(Answer to the Q-2 question, given through the question dialog.)

> Q-2: option 1 (Add api service), with these adjustments:
> - Put the api service behind a compose profile (e.g. `profiles: ["app"]`) so `docker compose up -d` and `make db-up` keep starting only the database and never collide with `npm run dev` on port 3000. Add a `make api-up` target (docker compose --profile app up -d --wait api) and document it.
> - The API reads DATABASE_URL, not DB_HOST: use `env_file: .env` and override `DATABASE_URL=postgresql://prueba:prueba123@db:5432/productos_upc` in the service's environment. JWT_SECRET, JWT_EXPIRES_IN and WEB_ORIGINS come from .env.
> - Build context is the repository root (npm workspaces + root package-lock.json); the Dockerfile lives at api/Dockerfile. Multi-stage: build with dev deps, run with production deps only, Node alpine, non-root user, `node dist/main.js`. Add a .dockerignore (node_modules, .next, dist, .git, .env).
> - The healthcheck must fail on a non-2xx response or a network error: node -e "fetch('http://localhost:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" interval 10s, timeout 3s, retries 5, start_period 20s.
> - Migrations and the initial load stay manual (make migrate, make load) from the host; document in the README that they must run before the api container is used.
> - Verify: docker compose --profile app up -d --wait api reaches (healthy), and stopping db turns it (unhealthy).

## Prompt 4

(Answer to the Q-3 question, given through the question dialog.)

> Q-3: option 1 (hand-rolled SELECT 1), with one addition:
> - Inject TypeORM's DataSource and run `SELECT 1` raced against a 2 s timeout (Promise.race, timer cleared in finally). Any error or timeout means db: "down" and a 503; the error goes to the Nest Logger only, never the body.
> - Promise.race does not cancel the query, so a hung PostgreSQL could pile up pending health queries. Also set driver-level limits (`extra: { connectionTimeoutMillis: 2000 }`, and a statement timeout for the health query, e.g. `SET LOCAL statement_timeout` or `query_timeout`) so the underlying query is aborted too. Keep these limits from affecting the load command and the migrations.
> - Unit tests with a mocked DataSource: query resolves → 200 up; query rejects → 503 down; query never resolves → 503 down after the timeout (use fake timers), and the timer is cleared on success.

## Prompt 5

(Answer to the Q-4 question, given through the question dialog.)

> Q-4: option 1 (one /health).
> - Keep a single GET /health that reports both the API and the database, as the story asks; a database outage makes it answer 503.
> - Do not add /health/live or /health/ready; BR-AUTH-001 stays at exactly two public handlers.
> - Add one line to DECISIONS.md: compose has no readiness concept and does not restart unhealthy containers, so a split adds routes without benefit; it can be added later without breaking /health.

## Prompt 6

(Answer to the Q-5 question, given through the question dialog.)

> Q-5: option 1 (Cache-Control: no-store).
> - Send `Cache-Control: no-store` on both the 200 and the 503 response.
> - Nest's @Header() is not applied when the response comes from a thrown exception, so do not rely on it for the 503: set the status and the header on the response in both branches (e.g. @Res({ passthrough: true }) and res.status(...).setHeader(...)), or otherwise make sure the 503 path carries the header too.
> - Tests: the e2e asserts the header on the 200 (database up) and on the 503 (database unreachable), not just the status codes.

## Prompt 7

> I've accepted the spec file start working in the intake
