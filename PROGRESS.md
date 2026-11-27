# Project Progress

## Current status
- HU-BE-01 (catalog and initial load) and HU-BE-03 (auth with JWT and roles) are complete: F10–F14, F30, F31, F34, F35, F36 passing, specs `done`, JOURNAL entries written. HU-BE-03 is on `feature/HU-BE-03-auth`, pushed with a pull request into `main`.
- HU-FE-03 (login and logout screens) is complete: F32, F33, F37, F38 passing, spec `done`, on `feature/HU-FE-03-login` (not merged, not pushed). Q-1 was answered as `localStorage`.
- HU-BE-02 (products API) spec accepted and taken in (F20–F23, F28) on `feature/HU-BE-02-products-api`; F20 (categories), F21 (products read), F22 (products write) and F23 (error filter) are passing. Active feature: none; next is F28 (docs).
- Local database runs on port 5433 through the git-ignored `.env`, which also holds the seed passwords (copied from `.env.example`).

## Blocked
- Nothing. The repo has no git remote yet; the public repository still has to be created and pushed.

## Next steps
1. Open a pull request for `feature/HU-FE-03-login` into `main` and merge it with `--no-ff` (`docs/git-workflow.md`); the repo's remote is configured in the HU-BE-03 pull request.
2. HU-BE-02: F28 (README, business rules, DECISIONS for the nine answers); then HU-FE-02 → HU-BE-04 → HU-FE-04, each refined and accepted first, then `make spec-intake`.
3. Known issue: `api/test/app.e2e-spec.ts` fails on `main` too (Vitest cannot load the migration `.ts` glob through `AppModule`); needs a TD card.
4. HU-FE-02 must show the 403 message from `ApiError` (HU-FE-03 only raises it). The web app has no test runner and no browser run of the login flow yet.
5. HU-BE-02 must put `@Roles('admin')` on the product write routes (BR-AUTH-002) and add its own 401 and 403 e2e checks.
