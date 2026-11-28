# Engineering Standards

## API (`api/`, NestJS)

- ESM project: relative imports end in `.js`; use `import.meta.dirname`.
- One Nest module per feature folder (`src/products/`, `src/auth/`,
  `src/categories/`, `src/load/`) with controller, service, DTOs, and specs
  side by side.
- Validate every input at the boundary (DTO + validation pipe) and return
  400 with the offending field; 404 for unknown ids; 401 / 403 for auth.
- Use the Nest `Logger`, never `console.log` *(doctor-enforced)*.
- Schema changes only through TypeORM migrations in `src/db/migrations/`
  (`synchronize` is always off). Entities are `*.entity.ts` files registered
  with `TypeOrmModule.forFeature()` in their feature module. Generate
  migrations with `make migration-generate NAME=…` and commit them with the
  entity change.

## Web (`web/`, Next.js App Router)

- Pages under `src/app/`, shared UI under `src/components/`, API client
  under `src/lib/`.
- All API calls go through one client module that reads the base URL from
  `src/config.ts`.
- The client's request/response types mirror the spec's `## API contract`
  (`src/lib/api/types.ts`). A `web` task never invents a field the contract
  does not define — change the contract (spec + `api` task) first.
- Validate required fields in the form **and** rely on the API's 400s.

## Environment variables

`process.env` is read only in `api/src/config.ts` and `web/src/config.ts`
*(doctor-enforced)*. To add a variable:

1. Read it in the workspace's `config.ts` with a safe default (the API's
   `config.ts` loads the root `.env` with `process.loadEnvFile`).
2. Add it to `.env.example` with a comment.
3. Add a row to the README env table.

## Testing

- Jest (`ts-jest`, native ESM) is the runner in `api/`. Unit tests live next to
  the code as `*.spec.ts`; e2e tests in `api/test/` (`*.e2e-spec.ts`). Import
  `jest` from `@jest/globals`; it is not a global in ESM. `web/` keeps Vitest
  for its UI helpers (HU-FE-E1 was dropped, see DECISIONS.md).
- `npm test` must stay offline: no database, no network. Tests that need
  Postgres belong to the e2e suite.
- Every feature's `verification` command must be executable and exit 0.

## Code style

- Prettier in `api/` (run by lint-staged), ESLint in `web/`, oxlint in `api/`.
- No commented-out code, no `*.bak`, no debug leftovers.

## Adding a new workspace

1. Create it under the root and add it to `workspaces` in `package.json`.
2. Give it `build`, `lint`, `typecheck`, and (if it has logic) `test` scripts.
3. Wire it into the root scripts and `make check`.
4. Add its `src/config.ts` and extend `SRC_GLOB` in `scripts/doctor.sh`.
5. Document it in `docs/architecture.md`.
