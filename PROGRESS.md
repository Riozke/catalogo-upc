# Project Progress

## Current status
- HU-BE-01 is complete and merged into `main`.
- HU-BE-03 (auth) is in progress on `feature/HU-BE-03-auth`: spec accepted and taken in, F35 (lowercase username constraint), F30 (`POST /auth/login`), F31 (guards, CORS) and F36 (reset-password command) passing. Remaining: F34 docs.
- Active feature: none (F34 is next).
- Local database runs on port 5433 through the git-ignored `.env`, which also holds the seed passwords (copied from `.env.example`).

## Blocked
- Nothing. The repo has no git remote yet; the public repository still has to be created and pushed.

## Next steps
1. Activate F34 (README, `.env.example`, business rules, `DECISIONS.md`); close the card with a JOURNAL entry and merge with `--no-ff`.
2. Then HU-FE-03 (apply the consequences listed in `specs/HU-BE-03.md` → "PDF deviations") → HU-BE-02 → HU-FE-02 → HU-BE-04 → HU-FE-04.
3. Known issue: `api/test/app.e2e-spec.ts` fails on `main` too (Vitest cannot load the migration `.ts` glob through `AppModule`); needs a TD card.
4. The repo has no git remote yet; the public repository still has to be created and pushed.
