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

Prompts go in `prompts/`; plans are in `planes/`.
