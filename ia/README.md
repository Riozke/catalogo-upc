# AI Usage

## Tools

- Claude (Cowork) — monorepo scaffold, development harness, draft specs.

## How AI is used

Work follows a spec-driven flow (`docs/spec-driven.md`): the AI drafts a spec
per user story with a plan, tasks, and open questions with proposed defaults;
the developer answers the questions and accepts the spec before any code is
written. See `docs/ai-usage.md` for the logging rules.

## Decision log

| Step | What the AI generated | Accepted / modified / discarded — why |
|---|---|---|
| 1 | npm-workspaces monorepo: `api/` (`nest new`) and `web/` (`create-next-app`) | Modified: removed `@nestjs/observe` (external telemetry added by the CLI by default); not needed. |
| 2 | `.npmrc` with `legacy-peer-deps=true` | Accepted: avoids an npm crash (`edgesOut`) when resolving peers in workspaces. |
| 3 | Removed `next/font/google` (Geist) | Accepted: the build should not depend on downloading Google fonts. |
| 4 | Development harness (AGENTS.md, feature_list.json, specs flow, doctor, git hooks) | Accepted: replicates a harness the developer already uses, adapted to this assessment (story keys from the PDF, `main` as the only base branch, no ticket tracker). |
| 5 | Draft specs HU-01 … HU-04 with open questions | Pending: the developer answers and accepts each spec. |
| 6 | TypeORM + PostgreSQL setup in `api/` (shared options for Nest and the CLI, migrations from the compiled build, `.env` loaded in `config.ts`) | Accepted: the developer chose TypeORM; migrate / revert verified with a throwaway migration that was not committed. |
| 7 | Walkthrough of HU-BE-01 open questions one at a time; verification that TypeORM is installed and configured (`npm ci`, F14 verification, no repo changes) | Accepted: the setup was already correct. Modified: the agent wrongly treated Q-2 as unanswered; the developer had already answered it in the spec, and the agent now re-reads the file before each question. Answers stay human-written (spec gate). |
| 8 | Plan update for HU-BE-01 after the developer's answers: Id 117 rejected, insert-or-skip (`ON CONFLICT DO NOTHING`), seed users from `.env` with bcrypt, extra CHECK constraints, `warnings=N` kept | Accepted: all five changes were dictated by the developer. Added by the agent and left for review: variable names `SEED_ADMIN_PASSWORD` / `SEED_MANAGER_PASSWORD`, `bcryptjs`, exit code 1 when a seed password is missing. |
| 9 | F11: RFC 4180 CSV parser and row validator (`api/src/load/`) with 52 offline tests, including a test over the real `data/productos.csv` | Accepted: 107 valid / 1 duplicate / 12 rejected matches the spec. Modified: Spanish product names in test fixtures were flagged by the doctor's English-only check and replaced. Added by the agent: rule that a SubCategory's parent is the Category of its first valid row (recorded in `DECISIONS.md`). |
| 10 | F10: entities, the `CreateCatalog` migration (generated with `make migration-generate`), and a 19-case schema e2e test | Accepted: the generated SQL matched the intended schema, including both CHECKs. Modified: the e2e test first failed because Vitest cannot load the `.ts` entity globs, so it now uses raw SQL without entities. Added by the agent: `product_import_rows` with unique `line` and a fourth status `existing`, recorded in `DECISIONS.md`. Environment: the local database uses port 5433 via `.env` because 5432 is taken. |
| 11 | F12: seed users, the transactional load (`load-catalog.ts`), summary formatter, `load.command.ts`, `make load`, and a 13-case e2e test on a throwaway database | Accepted: behavior matched the spec on the real CSV (107 / 12 / 1) and on the second run. Modified: the blank error for an unreachable database (`AggregateError`) was fixed; two type errors in the first e2e draft were fixed. Added by the agent: rejecting a row that moves an existing SubCategory to another Category, and two extra summary lines (skipped, totals), both recorded in `DECISIONS.md` and the spec contract. A mutation check (DO NOTHING → DO UPDATE) confirmed the tests catch overwriting. |
| 12 | F13: README sections for migrations, the initial load, the seed variables, and commands; HU-BE-01 close-out (spec `done`, JOURNAL entry) | Accepted: the documented flow was run from an empty database and matched the README output. Added by the agent: a hint about remapping `POSTGRES_PORT` when 5432 is taken. |
| 13 | HU-BE-03 kickoff: verified it is the next card (PROGRESS.md, clean `main`), read the draft spec, and listed its seven pending open questions plus spec bugs (F34 depends on a missing F33, AC7 does not exist, F31 cites Q-7 for CORS, no task for hashing seed users) | Pending: the agent did not start; the developer must answer Q-1…Q-7 and accept the spec (spec gate). |
| 14 | HU-BE-03 spec rewrite after the developer's seven answers (all six PDF deviations plus username normalization), then intake and F35: `UsernameLowercase` migration, seed unit test, schema e2e moved to a throwaway database | Accepted: the developer accepted the spec; the generated migration SQL matched the plan. Modified: the spec's task list was fixed (F33 belonged to HU-FE-03, so new tasks use F35/F36). Added by the agent: the throwaway-database change, because the loaded dev catalog broke 13 pre-existing schema e2e cases. Left for review: `app.e2e-spec.ts` already fails on `main` (Vitest cannot load the migration `.ts` glob). |
| 15 | F30: `AuthService.login`, `POST /auth/login`, `LoginDto`, `AuthModule` (JWT pinned to HS256, `JWT_SECRET` required at startup), global `ValidationPipe`, 9 unit tests written first | Accepted: smoke test on the dev database matched the contract. Modified: the contract's 401 body now includes Nest's `error` field. Added by the agent: `JWT_SECRET` is checked when `AuthModule` starts, not in `config.ts`, so `make load` and `make migrate` still run without it; `@nestjs/jwt`, `class-validator` and `class-transformer` added as dependencies. |
| 16 | F31: `JwtAuthGuard` (global, `@Public()` opt-out, Bearer only, HS256 pinned, `X-Jwt-Secret` never read), `RolesGuard` + `@Roles()`, `parseOrigins`/CORS from `WEB_ORIGINS`, 18 unit tests and a 13-case e2e written first | Accepted: three mutation checks (drop the HS256 pin, disable the role check, open CORS) each failed exactly one e2e test, and a smoke test of the built app matched. Added by the agent: the e2e uses a probe controller because the product endpoints do not exist yet (HU-BE-02), and fixed `JWT_SECRET` / `WEB_ORIGINS` values in `vitest.config.e2e.ts` so it does not depend on `.env`. Left open: the scaffold `GET /` is now protected, which is intended. |

Prompts go in `prompts/`; plans are in `planes/`.
