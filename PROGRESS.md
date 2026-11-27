# Project Progress

## Current status
- HU-BE-01 (catalog and initial load) and HU-BE-03 (auth with JWT and roles) are complete: F10–F14, F30, F31, F34, F35, F36 passing, specs `done`, JOURNAL entries written. HU-BE-03 was merged into `main` with a pull request.
- HU-FE-03 (login and logout screens) is complete: F32, F33, F37, F38 passing, spec `done`, merged into `main` (pull request #2). Q-1 was answered as `localStorage`.
- HU-BE-02 (products API) is complete: F20–F23 and F28 passing, spec `done`, JOURNAL entry written, on `feature/HU-BE-02-products-api` (not merged, not pushed). Active feature: none.
- Local database runs on port 5433 through the git-ignored `.env`, which also holds the seed passwords (copied from `.env.example`).

## Blocked
- Nothing.

## Next steps
1. Open a pull request for `feature/HU-BE-02-products-api` into `main` and merge it with `--no-ff`; then HU-FE-02 → HU-BE-04 → HU-FE-04, each refined and accepted first, then `make spec-intake`.
2. Known issue: `api/test/app.e2e-spec.ts` fails on `main` too (Vitest cannot load the migration `.ts` glob through `AppModule`); needs a TD card.
3. HU-FE-02 must show the 403 message from `ApiError` (HU-FE-03 only raises it). The web app has no test runner and no browser run of the login flow yet.
4. HU-FE-02 must call `DELETE /products/:id` from a button after a confirmation, send the token only in `Authorization: Bearer`, show the audit fields read-only, and show the 409 message; the contract is in `specs/HU-BE-02.md` and the README.
5. Harness: `feature_list.json` has 23 entries, past the ~15 archival threshold in `AGENTS.md`, and earlier closes did not archive; HU-FE-02 still depends on F21 and F32, so only passing features nobody depends on can move to `JOURNAL.md`.
