# Project Progress

## Current status
- HU-BE-01 (catalog and initial load) and HU-BE-03 (auth with JWT and roles) are complete: F10–F14, F30, F31, F34, F35, F36 passing, specs `done`, JOURNAL entries written. HU-BE-03 was merged into `main` with a pull request.
- HU-FE-03 (login and logout screens) is complete: F32, F33, F37, F38 passing, spec `done`, merged into `main` (pull request #2). Q-1 was answered as `localStorage`.
- HU-BE-02 (products API) is complete: F20–F23 and F28 passing, spec `done`, JOURNAL entry written, on `feature/HU-BE-02-products-api`. Active feature: none.
- HU-FE-02 (product screens) is complete: F24, F25, F26, F27, F29, F39 passing, spec `done`, JOURNAL entry written, merged into `main` (pull request #4). `make check-web` now includes Vitest.
- HU-BE-04 (read-only access for managers, backend) is complete: F40, F43, F44 passing, spec `done`, JOURNAL entry written, on `feature/HU-BE-04-manager-readonly` (not merged, not pushed). No endpoint or guard was added; the card proves the roles with a 27-case role matrix e2e and a metadata unit test. The role is stateless (a role change waits up to 1 hour).
- HU-FE-04 (manager read-only screens, web) is complete: F41, F42, F45 passing, spec `done`, JOURNAL entry written, on `feature/HU-FE-04-manager-readonly-ui` (not merged, not pushed). The only new code is `canWrite` (`web/src/lib/permissions.ts`); a manager on a write URL sees the forbidden sentence (no redirect). All four Must stories now have both cards done.
- HU-BE-E1 (automated unit tests, API) is complete: F50–F54 passing, spec `done`, JOURNAL entry written, on `feature/HU-BE-E1-unit-tests` (not merged, not pushed). The API runs on Jest (unit and e2e), 183 unit tests, new `ProductsService` write-rule tests and a public-routes test; the README has the single command and a story-to-test map. `web/` still uses Vitest. Active feature: none.
- HU-BE-E2 (health monitoring, API) is complete: F82–F85 passing, spec `done`, JOURNAL entry written, on `feature/HU-BE-E2-health` (not merged, not pushed). `GET /health` is public and answers `{status, db}` (200 or 503); `make api-up` runs the API container behind the `app` profile with `/health` as its healthcheck. Active feature: none.
- HU-FE-E3 (dependent Category → SubCategory selector, web) is complete: F86 and F87 passing, spec `done`, JOURNAL entry written, on `feature/HU-FE-E3-dependent-selector` (not merged, not pushed). The cascade already existed from HU-FE-02; the card added the stale-answer guard, the same-Category no-op and tests, proved with a browser run that reproduces the race. Active feature: none.
- Local database runs on port 5433 through the git-ignored `.env`, which also holds the seed passwords (copied from `.env.example`).

## Blocked
- Nothing.

## Next steps
0. HU-FE-E1 (move `web/` to Jest, HU-BE-E1 Q-2) has no spec yet: draft it with `Sibling: HU-BE-E1`; its web tasks depend on the backend card's tasks. Harness: `make spec-new` fails on macOS (`sed -i -e` is GNU-only) and needs a TD card.
1. TD-2 (F81) fixed on `fix/TD-2-setup-credentials`: `.env.example` ships the assessment's test credentials and the README setup path without `make` runs the migrations and the load. Pending: pull request and merge.
2. Not exercised in a browser: the UI text for a 403 on a real write and a stale `admin` token after a demotion (both low risk, `describeError` is unit tested).
3. Harness: `feature_list.json` is well past the ~15 archival threshold; archive the passing features nobody depends on into `JOURNAL.md`.
4. Extras HU-E1 to HU-E3 are all done (HU-FE-E1, the web move to Jest, still has no spec).
