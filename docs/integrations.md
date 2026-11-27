# Integrations

> **Living document — same-commit rule:** any change that adds, removes, or
> reconfigures an integration updates this table in the same commit.

| Integration | Purpose | Code entry point | Credentials |
| --- | --- | --- | --- |
| PostgreSQL 16 (Docker) | Catalog, users | `docker-compose.yml` service `db`; TypeORM: `api/src/db/typeorm.options.ts` (shared options), `api/src/db/database.module.ts` (Nest), `api/src/db/data-source.ts` (CLI) | `POSTGRES_*` / `DATABASE_URL` in `.env` |
| Adminer 4.8.1 (optional, profile `tools`) | Inspect the database in a browser | `docker-compose.yml` service `adminer` | same as PostgreSQL |

No third-party services. The NestJS CLI's default telemetry module
(`@nestjs/observe`) was removed on purpose (`DECISIONS.md`).
