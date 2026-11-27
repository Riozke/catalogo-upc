# Project Progress

## Current status
- HU-BE-01 (catalog and initial load) and HU-BE-03 (auth with JWT and roles) are complete: F10–F14, F30, F31, F34, F35, F36 passing, specs `done`, JOURNAL entries written. HU-BE-03 was merged into `main` with a pull request.
- HU-FE-03 (login and logout screens) is complete: F32, F33, F37, F38 passing, spec `done`, merged into `main` (pull request #2). Q-1 was answered as `localStorage`.
- HU-BE-02 (products API) is complete: F20–F23 and F28 passing, spec `done`, JOURNAL entry written, on `feature/HU-BE-02-products-api` (not merged, not pushed). Active feature: none.
- HU-FE-02 (product screens) is complete: F24, F25, F26, F27, F29, F39 passing, spec `done`, JOURNAL entry written, on `feature/HU-FE-02-products-ui` (not merged, not pushed). `make check-web` now includes Vitest.
- Local database runs on port 5433 through the git-ignored `.env`, which also holds the seed passwords (copied from `.env.example`).

## Blocked
- Nothing.

## Next steps
1. Open a pull request for `feature/HU-FE-02-products-ui` into `main` and merge it with `--no-ff`; then HU-BE-04 → HU-FE-04, each refined and accepted first, then `make spec-intake`.
2. Known issue: `api/test/app.e2e-spec.ts` fails on `main` too (Vitest cannot load the migration `.ts` glob through `AppModule`); needs a TD card.
3. Not exercised in a browser for HU-FE-02: a 403 from a forged write and a 500 with its `errorId`; HU-FE-04 should cover the manager view end to end.
4. Harness: `feature_list.json` is well past the ~15 archival threshold; archive the passing features nobody depends on into `JOURNAL.md` (F29 and F39 have no dependents; F21, F22, F32 are still depended on).
