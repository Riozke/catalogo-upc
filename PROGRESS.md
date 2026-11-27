# Project Progress

## Current status
- HU-BE-01 (catalog and initial load) and HU-BE-03 (auth with JWT and roles) are complete: F10–F14, F30, F31, F34, F35, F36 passing, specs `done`, JOURNAL entries written. HU-BE-03 was merged into `main` with a pull request.
- HU-FE-03 (login and logout screens) is complete: F32, F33, F37, F38 passing, spec `done`, merged into `main` (pull request #2). Q-1 was answered as `localStorage`.
- HU-BE-02 (products API) is complete: F20–F23 and F28 passing, spec `done`, JOURNAL entry written, on `feature/HU-BE-02-products-api`. Active feature: none.
- HU-FE-02 (product screens) is complete: F24, F25, F26, F27, F29, F39 passing, spec `done`, JOURNAL entry written, merged into `main` (pull request #4). `make check-web` now includes Vitest.
- HU-BE-04 (read-only access for managers, backend) is complete: F40, F43, F44 passing, spec `done`, JOURNAL entry written, on `feature/HU-BE-04-manager-readonly` (not merged, not pushed). No endpoint or guard was added; the card proves the roles with a 27-case role matrix e2e and a metadata unit test. The role is stateless (a role change waits up to 1 hour).
- HU-FE-04 (manager read-only screens, web) is complete: F41, F42, F45 passing, spec `done`, JOURNAL entry written, on `feature/HU-FE-04-manager-readonly-ui` (not merged, not pushed). The only new code is `canWrite` (`web/src/lib/permissions.ts`); a manager on a write URL sees the forbidden sentence (no redirect). All four Must stories now have both cards done.
- Local database runs on port 5433 through the git-ignored `.env`, which also holds the seed passwords (copied from `.env.example`).

## Blocked
- Nothing.

## Next steps
1. Open a pull request for `feature/HU-FE-04-manager-readonly-ui` into `main` and merge it with `--no-ff`.
2. Known issue: `api/test/app.e2e-spec.ts` fails on `main` too (Vitest cannot load the migration `.ts` glob through `AppModule`); needs a TD card.
3. Not exercised in a browser: the UI text for a 403 on a real write and a stale `admin` token after a demotion (both low risk, `describeError` is unit tested).
4. Harness: `feature_list.json` is well past the ~15 archival threshold; archive the passing features nobody depends on into `JOURNAL.md`.
5. Extras (HU-E1 to HU-E3) are next only after every Must is `passing`; they are now.
