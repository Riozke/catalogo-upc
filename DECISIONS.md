# Design Decisions

> Newest on top. Each entry has a **Decision** and a **Why**, so the next
> session (and the defense session) does not undo something deliberate.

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
