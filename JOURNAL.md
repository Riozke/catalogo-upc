# JOURNAL

> Append-only log of executed stories + archive of completed features moved
> out of `feature_list.json` (see AGENTS.md → "Archival policy"). Newest at
> the top. Never rewrite an existing entry.

## 2026-11-27 — HU-BE-E2 — Health monitoring: GET /health and the API container (F82–F85)
- Spec: `specs/HU-BE-E2.md` (done). Features: F82, F83, F84, F85 → passing.
- Verification: F82 `make check-api` + `npm test -w api -- health` (10 new unit tests, 194 in all); F83 `npm run test:e2e -w api -- health` (5 cases on a throwaway database, 503 after the database is dropped) + `public-routes`; F84 `docker compose --profile app config -q` + greps, and the live proof (`make api-up` reaches healthy; `docker compose stop db` turns it unhealthy in about 50 s); F85 README/docs greps + `make check`.
- Commits: 49283c1 (F82), 49c1439 (F83), 72a0b3f (F84), plus the spec intake and the docs close-out, on `feature/HU-BE-E2-health` (not merged, not pushed).
- Notes: all five questions were answered by the developer (Q-1 public with a `{status, db}` body, Q-2 api service behind the `app` profile, Q-3 hand-rolled `SELECT 1` with driver-level limits, Q-4 one endpoint, Q-5 `no-store` on both statuses). Mutation checks, each reverted and each failed tests: remove `@Public()`, always report up, leak the error text, drop `no-store`. The public-routes spec change moved from F83 into F82, because adding the public route would otherwise break `make check-api` at that commit. Added: `API_PORT` for the host port (a dev API already held 3000), `--ignore-scripts` in the Dockerfile (husky), the `.dockerignore` at the repo root. A side effect of the 2 s `connectionTimeoutMillis`: API requests also fail after 2 s without a connection instead of waiting indefinitely. Compose does not restart an unhealthy container; the status is the signal.

## 2026-11-27 — HU-BE-E1 — Automated unit tests with Jest (F50–F54)
- Spec: `specs/HU-BE-E1.md` (done). Features: F50, F51, F52, F53, F54 → passing.
- Verification: F50 `make check-api` + `make check-web` (161 unit tests on Jest, offline); F51 `npm run test:e2e -w api` (8 files, 159 tests, same as the F80 baseline); F52 `npm test -w api -- products.service` (16 new tests); F53 `npm test -w api -- public-routes` (6 new tests); F54 README/docs greps + `make check`. 183 unit tests now. Mutation checks, each reverted and each failed a Jest test: the UPC 409 translation, the SubCategory/Category match, the server-set `addedBy`, description trimming, the 12-digit UPC rule, the unknown-user login message, `@Roles('admin')` on PATCH, `@Public()` on a read and on a controller class.
- Commits: b1d9d08, dd194ed (F50); a336c18 (F51); bd6f33a (F52); 39a85bf (F53); 2a94a99 (F54), plus the intake and close-out commits, on `feature/HU-BE-E1-unit-tests` (not merged, not pushed).
- Notes: all five questions were answered by the developer (Q-1 replace Vitest completely in `api/`, Q-2 move `web/` to Jest in the sibling card HU-FE-E1, Q-3 to Q-5 as proposed). **HU-FE-E1 does not exist yet:** it needs its own spec with `Sibling: HU-BE-E1`. Things that differed from the spec: the config is `jest.config.js` (a `.ts` config needs `ts-node`); the spec said no test used a Vitest-only feature, but `expect(value, message)` in `products.roles.spec.ts` is Vitest-only (now a named object compare); Jest sandboxes `process`, so `process.loadEnvFile` in `src/config.ts` does not reach the tests and the e2e fell back to port 5432 until `api/test/e2e-env.js` loaded the root `.env`. `make spec-new` fails on macOS (`sed -i -e` is GNU-only), so the spec's `Layer` and `Sibling` were filled by hand.

## 2026-11-27 — TD-1 — Scaffold app e2e fails on migration load (F80)
- Features: F80 → passing.
- Verification: `make db-up && npm run test:e2e -w api` (8 files, 159 tests); `make check` OK.
- Commits: see `fix/TD-1-app-e2e-fix` (intake, migration import fix, e2e update).
- Notes: the migrations imported TypeORM types as values, which Node cannot resolve when TypeORM imports the `.ts` files itself, so the other e2e specs worked around it with explicit migration classes. They still do; replacing that workaround is optional cleanup, not done here.

## 2026-11-27 — HU-FE-04 — Manager read-only screens (F41, F42, F45)
- Spec: `specs/HU-FE-04.md` (done). Features: F41, F42, F45 → passing.
- Verification: F41 `make check-web && ! grep -rnE 'role ?={2,3} ?"admin"' web/src/app web/src/components` (51 web tests, 5 new for `canWrite`; a mutation returning true failed 4); F42 `make check-web && grep -q canWrite web/src/components/admin-only.tsx`; F45 `grep -q HU-FE-04 DECISIONS.md && grep -q canWrite README.md && make doctor`. Browser run as the seeded manager on the local API: list, detail, both write URLs, and forged POST, PUT, PATCH, DELETE answering 403 with the catalog still at 107; an admin session first showed the controls.
- Commits: 85fecc2 (F41); e8a30de (F42, evidence only); 3cd55f8 (F45), on `feature/HU-FE-04-manager-readonly-ui`.
- Notes: most of the card already existed from HU-FE-02 (admin-only controls, `AdminOnly`), so the new code is `web/src/lib/permissions.ts` and its tests. Q-1 kept the forbidden sentence instead of the draft's redirect. F41's grep covers `web/src/components`, so `AdminOnly` was switched in F41 and F42 needed no source change. Not exercised in a browser: the UI text for a 403 on a real write (`describeError` is unit tested) and a stale `admin` token after a demotion. The seeded passwords in the local database are the `.env.example` placeholders, not the README's `Admin123!` / `Manager123!`.

## 2026-11-27 — HU-BE-04 — Read-only access for managers, backend (F40, F43, F44)
- Spec: `specs/HU-BE-04.md` (done). Features: F40, F43, F44 → passing.
- Verification: F40 `make check-api && make db-up && npm run test:e2e -w api -- roles` (27 cases on a throwaway database); F43 `make check-api && npm run test -w api -- products.roles` (8 tests); F44 greps over `docs/business-rules.md` and the README plus `make doctor`. `make check` OK. Eight mutation checks failed the matching tests (PATCH or DELETE without `@Roles`, the role checked after the validation pipe, reads locked to admin, POST without `@Roles`, a new unprotected `POST /products/bulk`, a class-level role, a role on `list`).
- Commits: 47e1cd4 (F40); c3d8330 (F43); 74fbb57 (F44), on `feature/HU-BE-04-manager-readonly`.
- Notes: no endpoint, guard, or file under `api/src` changed; HU-BE-02 already enforced the roles, so the card only proves them. The five open questions were answered as proposed: matrix plus metadata test, stateless role (a role change waits up to 1 hour), Nest's three-field 403, 403 before validation and lookup, and a 404 for the PDF delete link. HU-FE-04 must settle its AC3 (redirect) against the HU-FE-02 choice (a manager on a write URL sees the forbidden sentence).

## 2026-11-27 — HU-FE-02 — Product management screens (F24, F25, F26, F27, F29, F39)
- Spec: `specs/HU-FE-02.md` (done). Features: F29, F24, F25, F26, F27, F39 → passing.
- Verification: F29, F24, F25, F26, F27 `make check-web` (lint, typecheck, 46 Vitest tests, build) plus a browser run in Chrome against the live API (admin and manager): table with 107 rows, UTC dates, search and sort, detail with 404 and 400 messages, create and edit with field errors, the Category-to-SubCategory list, the UPC hint, a real 409, the delete dialog (cancel, confirm, 404), and no write controls for the manager; F39 greps over README and DECISIONS plus `make doctor`. Test rows were deleted afterwards (107 products).
- Commits: eeef211, c41618e, 01f73a4, 51091b0 (F29); cb936df, d9469c0, 84cc6c1 (F24); f01e9e5, 744f31e (F25); c41287a, 419bf80, d820020, 1075b07, 1fda130, 858a31b (F26); 36360db, 5ee8f19 (F27); 5e26862, c7a34a6 (F39), on `feature/HU-FE-02-products-ui`.
- Notes: all eight open questions were answered as proposed (routes, admin-only controls, UPC hint, dialog, UTC format, Vitest for pure logic, landing on `/products`, form rules mirroring the API). The audit fields are read-only and the token only travels in `Authorization: Bearer`. Not exercised in a browser: a 403 returned for a forged write and a 500 with its `errorId` (both covered by unit tests of the error mapping). `api/test/app.e2e-spec.ts` is still failing as before. HU-FE-04 only adds manager-specific polish on top of the admin-only controls built here.

## 2026-11-27 — HU-BE-02 — Product management API (F20, F21, F22, F23, F28)
- Spec: `specs/HU-BE-02.md` (done). Features: F20, F21, F22, F23, F28 → passing.
- Verification: F20 and F21 `make check-api && make db-up && npm run test:e2e -w api -- catalog-read` (22 checks); F22 `... -- products-write` (52 checks); F23 `... -- errors` (5 checks); F28 the README / business-rules grep chain and `make doctor`. Unit tests grew from 96 to 153. Mutation checks on every task (ordering, id and range guards, date format, `@Roles`, 23505 mapping, date floor, pair check, PATCH merge, delete 404, error leak, logging, filter wiring) each failed tests; two of the first attempts survived or were invalid and were fixed (see `ia/README.md` rows 23 and 25). The built API was also smoke-tested against the local database.
- Commits: 61dd869 (F20); 4bcab7e, cf51222 (F21); 6531153, 6bd56d9, b62f250 (F22); 8db7e3e (F23); b273543, 16c51ee, 890a624 (F28), on `feature/HU-BE-02-products-api`.
- Notes: all nine open questions were answered by the developer and every PDF mechanism that weakened security or integrity was replaced (Bearer only, `DELETE`, server-side audit fields, 409 from the unique index, generic 500 with an `errorId`), each recorded in `DECISIONS.md` and the README. Deleting is permanent but `make load` recreates a product that is still in the CSV (Q-9). The agent added a few small rules (empty `PATCH` is a 400, `updatedDate` never before `dateAdded`, 404 for ids beyond the integer range). `api/test/app.e2e-spec.ts` still fails (known, needs a TD card). HU-FE-02 can now build on this contract; its delete task must call `DELETE`, and its form must show the audit fields read-only.

## 2026-11-27 — HU-FE-03 — Login and logout screens (F32, F33, F37, F38)
- Spec: `specs/HU-FE-03.md` (done). Features: F32, F33, F37, F38 → passing.
- Verification: F32, F33 `make check-web` plus a run against the live API (CORS preflight, 401 generic message, token decoded by the web helper, 401 without and 200 with Bearer); F37 `make check-web && ! grep -rn dangerouslySetInnerHTML web/src` with a mutation check; F38 greps over README and DECISIONS.
- Commits: 2c80475 (F32); cfab9d7 (F33); 7e7a512 (F37); 97aca5e (F38), on `feature/HU-FE-03-login`.
- Notes: Q-1 answered as `localStorage`. The web app calls `POST` only and never sends `X-Jwt-Secret`. The screens were not clicked through in a browser (the Chrome extension was not connected), and `web/` has no test runner yet, so the session and client helpers have no unit tests. A 403 raises an `ApiError` with a not-allowed message, but no screen shows it until HU-BE-02 / HU-FE-02.

## 2026-11-27 — HU-BE-03 — Authentication with JWT and roles (F30, F31, F34, F35, F36)
- Spec: `specs/HU-BE-03.md` (done). Features: F35, F30, F31, F36, F34 → passing.
- Verification: F35 `make check-api && make db-up && npm run test:e2e -w api -- schema` (21 checks on a throwaway database); F30 `make check-api` (login service, DTO, username normalization); F31 and F36 `make check-api && make db-up && npm run test:e2e -w api -- auth` (17 checks: login, 401 and 403 cases, CORS, reset command); F34 README and `.env.example` greps. `make check` OK. Mutation checks (drop the HS256 pin, disable the role check, open CORS, store the plain password) each failed the matching tests. Real runs against the dev database: login, a protected route with and without a token, CORS preflights, and the reset command on a temporary user.
- Commits: 689b252 (F35); b52e6bc (F30); baa8d37, ce37798 (F31); 4aaac24, 5dac82a (F36); 81fd6ae, b91ad2a, 1ae76ae (F34), on `feature/HU-BE-03-auth`.
- Notes: all seven open questions were answered by the developer and six PDF mechanisms were deliberately replaced for security (POST login, API-only secret, expiring tokens, bcrypt plus a reset command, one generic 401, `WEB_ORIGINS`); each is in `DECISIONS.md`, `docs/business-rules.md` (BR-AUTH-001 to 006) and the README. The e2e uses a probe controller because the product endpoints arrive with HU-BE-02, which must add `@Roles('admin')` to its write routes. The schema e2e now builds its own throwaway database. `api/test/app.e2e-spec.ts` already failed on `main` (Vitest cannot load the migration `.ts` glob through `AppModule`) and is still open. HU-FE-03 must apply the consequences listed in the spec: POST only, no `X-Jwt-Secret`, Bearer header, generic 401 message at login, session cleared on any other 401.

## 2026-11-27 — HU-BE-01 — Catalog structure and initial CSV load (F10–F13)
- Spec: `specs/HU-BE-01.md` (done). Features: F10, F11, F12, F13 → passing (F14 earlier).
- Verification: F10 `make db-up && npm run migrate -w api && npm run test:e2e -w api -- schema` (19 checks); F11 `npm test -w api -- src/load` (48 tests over the parser and validator, including the real CSV); F12 `npm run test:e2e -w api -- load` (13 checks on a throwaway database); F13 README greps. `make check` OK. Real run: 107 products, 5 categories, 17 subcategories, 2 users, 12 rows rejected; a second run creates nothing.
- Commits: 54545ff, 072c049, 0fce5c1 (F11); bd9070b, 017656e, 177e17f (F10); c9ac773, 8418b55, 835985f, 10a2070, 29b76e4, 9ca8c01, 8cbbcff (F12); 05a4892 (F13), on `feature/HU-BE-01-initial-load`.
- Notes: the CSV (120 rows) gives 107 valid rows, 1 identical duplicate (Id 2), and 12 rejected (Ids 101, 103–105, 111–118). Rejected rows are kept in `product_import_rows` with their reason. `char(12)` UPC, insert-or-skip, and bcrypt seed users come from the spec answers; the extra decisions (SubCategory parent rule, summary lines, throwaway e2e database) are in `DECISIONS.md`. The local database uses port 5433 through `.env` because 5432 was taken. HU-BE-03 can build on the `users` table (`username`, `password_hash`, `role`).

## 2026-11-27 — HU-01 — TypeORM setup with PostgreSQL (F14)
- Features: F14 → passing.
- Verification: `npm test -w api -- src/db && npm run typecheck -w api && npm run build -w api` (3 tests); migrate / revert round trip checked by hand.
- Commits: f1c8abb (feat), plus the intake and close-out commits on `feature/HU-01-typeorm-setup`.
- Notes: the TypeORM CLI runs on `dist/` after `nest build` (`npm run migrate -w api`). Entities go in `*.entity.ts` and are picked up by `autoLoadEntities` once registered with `TypeOrmModule.forFeature()`. HU-01 spec is still `draft`; its F10 now depends on F14.

## 2026-11-27 — HU-FE-E3 — Dependent Category → SubCategory selector (F86, F87)
- Spec: `specs/HU-FE-E3.md` (done). Features: F86, F87 → passing.
- Verification: F86 `make check-web` plus the guard and test file greps (61 Vitest tests, 10 new); a browser run with the Chrome tools and a patched `window.fetch` reproduced the race (before the guard: Category `LAC` with `BEB-*` options; after: `LAC-*` options and an empty selection), the edit page passed, and a forged mismatched `PUT` answered 400. F87 greps plus `make check` OK.
- Commits: f258079, 5fb2d2b (F86), 8142aa0 (evidence), cb847cf (F87), on `feature/HU-FE-E3-dependent-selector` (not merged, not pushed).
- Notes: the cascade itself shipped with HU-FE-02; this card added the latest-wins guard (`createLatestGuard`), the pure `withCategory` rule and the tests. Re-selecting the same Category keeps the SubCategory (Q-1). The edit-page run was not repeated on the old code. The `.env.example` admin password did not match the seeded database, so the browser run used the one from the local `.env`. The language check in `make doctor` flags one SubCategory code as non-English, so evidence text avoids it.

<!-- Entry template:

## YYYY-MM-DD — <KEY or emergent> — <title>
- Features: <ids + final states>
- Verification: <commands run + result>
- Commits: <hashes>
- Notes: <anything the next session should know>
-->
