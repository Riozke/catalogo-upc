# Integrations

> **Living document — same-commit rule:** any change that adds, removes, or
> reconfigures an integration updates this table in the same commit.

| Integration | Purpose | Code entry point | Credentials |
| --- | --- | --- | --- |
| PostgreSQL 16 (Docker) | Catalog, users, import log | `docker-compose.yml` service `db`; TypeORM: `api/src/db/typeorm.options.ts` (shared options), `api/src/db/database.module.ts` (Nest), `api/src/db/data-source.ts` (CLI); initial load: `api/src/load/load.command.ts` (`npm run load -w api`) | `POSTGRES_*` / `DATABASE_URL` in `.env`; `SEED_ADMIN_PASSWORD` / `SEED_MANAGER_PASSWORD` for the seed users |
| API container + `/health` (optional, profile `app`) | Run the API in Docker; `GET /health` runs `SELECT 1` against PostgreSQL and is the compose healthcheck | `docker-compose.yml` service `api`, `api/Dockerfile`, `api/src/health/`; runtime pool limits in `api/src/db/database.module.ts` | `.env` (`env_file`); `DATABASE_URL` is overridden to host `db`; `API_PORT` |
| Adminer 4.8.1 (optional, profile `tools`) | Inspect the database in a browser | `docker-compose.yml` service `adminer` | same as PostgreSQL |

No third-party services. The NestJS CLI's default telemetry module
(`@nestjs/observe`) was removed on purpose (`DECISIONS.md`).
