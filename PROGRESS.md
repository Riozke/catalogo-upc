# Project Progress

## Current status
- HU-BE-01 (catalog and initial load) and HU-BE-03 (auth with JWT and roles) are complete: F10–F14, F30, F31, F34, F35, F36 passing, specs `done`, JOURNAL entries written. HU-BE-03 is on `feature/HU-BE-03-auth`, pushed with a pull request into `main`.
- Active feature: none.
- Local database runs on port 5433 through the git-ignored `.env`, which also holds the seed passwords (copied from `.env.example`).

## Blocked
- Nothing. The repo has no git remote yet; the public repository still has to be created and pushed.

## Next steps
1. Merge the HU-BE-03 pull request into `main` (`--no-ff`, `docs/git-workflow.md`).
2. HU-FE-03 (login and logout screens): refine `specs/HU-FE-03.md` with the consequences listed in `specs/HU-BE-03.md` → "PDF deviations", accept it, `make spec-intake`. Then HU-BE-02 → HU-FE-02 → HU-BE-04 → HU-FE-04.
3. Known issue: `api/test/app.e2e-spec.ts` fails on `main` too (Vitest cannot load the migration `.ts` glob through `AppModule`); needs a TD card.
4. HU-BE-02 must put `@Roles('admin')` on the product write routes (BR-AUTH-002) and add its own 401 and 403 e2e checks.
