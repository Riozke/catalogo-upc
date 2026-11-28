<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-BE-E1.md`. -->

# SPEC HU-BE-E1 — Automated unit tests (Jest)

Status: in-progress
Story: HU-BE-E1
Layer: api
Sibling: HU-FE-E1

## Card (raw)
HU-E1
Pruebas
automatizadas
Como dueño del producto, quiero pruebas
unitarias de las reglas de negocio de
productos y de la autenticación, para reducir
errores en cambios futuros.
• Pruebas con Jest ejecutables con un comando
documentado.
• Cubren al menos campos obligatorios, UPC
único, login y permisos por rol.

## Restated goal
The product owner wants a safety net: fast, offline unit tests that fail when
someone breaks the product rules or the authentication, run with Jest through
one documented command. The story names four areas that must be covered:
required product fields, UPC uniqueness, login, and role permissions. Most of
that already exists as Vitest tests (161 unit tests, see "Existing
infrastructure and coverage" in the technical plan), so this card does three
things: switch the API test runner from Vitest to Jest, because the story says
Jest literally and the earlier Vitest choice was recorded as revisable; close
the one real gap, the unit-level rules of the product write path (UPC
uniqueness and the SubCategory rule live only in database-backed e2e tests);
and document the command and what each area is tested by. It adds no endpoint
and no application behavior.

## Scope
**In scope**
- Replace Vitest with Jest in `api/` for both the unit suite (`*.spec.ts`) and
  the e2e suite (`*.e2e-spec.ts`), so the API has one runner (Q-1).
- Keep every existing test and every assertion; only the runner API changes
  (`vi` becomes `jest`, configuration, scripts, dependencies, types).
- New unit tests for `ProductsService` write rules: UPC uniqueness (409),
  SubCategory/Category rule (400), audit fields, trimming (BR-CAT-001,
  BR-CAT-002, BR-CAT-003, BR-AUDIT-001).
- A unit test that fails when any route other than `POST /auth/login` becomes
  `@Public()` (BR-AUTH-001), the counterpart of `products.roles.spec.ts`.
- One documented command (`npm test`, also `make test`) and a map from the four
  story areas to the tests that cover them, in the README and the docs.
- A `DECISIONS.md` entry that supersedes the "Vitest instead of Jest" entry.

**Out of scope**
- Any change under `api/src` other than tests (if a new test finds a defect,
  that is a bug to card, not to fix silently here).
- The `web/` workspace migration: per Q-2 it moves to Jest, but in the sibling
  card HU-FE-E1 (its own spec and branch), because a commit never mixes `api/`
  and `web/`. This card changes nothing under `web/`.
- New endpoints, contract changes, or new business rules.
- Replacing the database-backed e2e coverage with unit tests: e2e stays as the
  proof against a real PostgreSQL (BR-CAT-002 is only fully proven there).
- A coverage threshold or CI pipeline (Q-4).

## Open questions
- **Q-1** — The story says Jest; `DECISIONS.md` (2026-11-27, "Vitest instead of Jest for API tests") kept Vitest and said to revisit if the human prefers literal Jest. Replace Vitest in `api/` completely (unit and e2e), or run Jest only for the unit tests and keep Vitest for e2e?
  - **Proposed:** replace it completely in `api/`: one runner, one set of dependencies, no `vi` and `jest` mixed in one workspace. Remove `vitest`, `@vitest/coverage-v8`, `vite` and both Vitest configs from `api/`; add `jest`, `ts-jest` and `@types/jest`; keep ESM (`node --experimental-vm-modules`). The change is small because no test uses a Vitest-only feature: the whole API suite uses `vi.fn` (5), `vi.spyOn` (5), and `vi.restoreAllMocks` (1), in four files.
  - **Answer:** A, replace it completely
- **Q-2** — `web/` also has a Vitest suite (5 files, product form validation, UPC pre-check, permissions). Should it move to Jest too?
  - **Proposed:** no. The story is about product rules and authentication, which are API rules; the web suite is a UI-logic suite from HU-FE-02 and would need a different Jest setup (Next/TypeScript, no decorators). Leaving it avoids a second migration and a `web/` task in an API card. `web/` keeps Vitest and the README states which runner each workspace uses. If you want one runner repo-wide, that becomes a separate HU-FE-E1 card.
  - **Answer:** B, move the web to jest
- **Q-3** — Where should the new product write-path unit tests go, and how far do they go?
  - **Proposed:** in `api/src/products/products.service.spec.ts` (the existing file already builds `ProductsService` with mocked repositories), covering only the rules that are unit-testable without a database: a `QueryFailedError` with code 23505 on `UQ_products_upc_code` becomes a 409 whose message names the UPC (create and update); a 23505 on another constraint is rethrown untouched; an unknown category, an unknown SubCategory, and a SubCategory of another Category each give a 400 naming the field and never reach `save`; the audit fields come from the token's username and the server clock, not the input; the description is trimmed; a PATCH is validated against the merged state. The real uniqueness guarantee (the index and the parallel-create race) stays in `products-write.e2e-spec.ts`.
  - **Answer:** A, as proposed
- **Q-4** — Should the suite enforce a coverage threshold or run in CI?
  - **Proposed:** no. Keep a `test:cov` script (Jest's built-in V8 coverage, no extra dependency) so the owner can see coverage on demand, but do not fail the build on a percentage and do not add a CI workflow: the repo has none today and the story asks only for a documented command.
  - **Answer:** A, as proposed
- **Q-5** — Is the "only `POST /auth/login` is public" regression test (F53) wanted, or is it beyond the story?
  - **Proposed:** keep it. "Login and role permissions" is covered today, but nothing offline stops a future route from becoming `@Public()` by accident, which would silently drop authentication for it (the e2e role matrix catches only the routes it lists). It is one small test in the style of `products.roles.spec.ts`. Strike F53 if you want the card limited to what the story names.
  - **Answer:** A, as proposed

## Acceptance criteria
- [ ] AC1: Given a fresh checkout with dependencies installed and no database running, when `npm test` is run from the repository root (or `make test`), then Jest runs every API unit test, all pass, and the command exits 0 without network or PostgreSQL.
- [ ] AC2: Given `api/`, then Jest is the only test runner there: `api/package.json` has no `vitest`, `@vitest/coverage-v8` or `vite` entry, no `api/vitest.config*.ts` exists, `api/tsconfig.json` types name `jest` and not `vitest/globals`, and no file in `api/src` or `api/test` references `vitest` or `vi.`.
- [ ] AC3: Given the migration, then no existing test was deleted or weakened: the unit suite still runs at least the 161 tests it ran under Vitest, and the e2e suite (`npm run test:e2e -w api`, needs `make db-up`) still passes its 159 tests (F80 baseline).
- [ ] AC4: Required fields: tests fail when `upcCode`, `upcDescription`, `categoryCode`, or `subCategoryCode` is missing on create (`product-input.dto.spec.ts`, already present) and when the CSV load accepts a row without them (`row-validator.spec.ts`, already present). No new test is needed; the README map points to them.
- [ ] AC5: UPC uniqueness: given a mocked repository that raises PostgreSQL 23505 on `UQ_products_upc_code`, when `ProductsService.create` or `update` runs, then it throws a 409 `ConflictException` whose message names the UPC code; given a 23505 on a different constraint, or any other error, then the original error is rethrown, not turned into a 409.
- [ ] AC6: SubCategory rule: given an unknown category code, an unknown SubCategory code, or a SubCategory that belongs to another Category, when `create` or `update` runs, then a 400 `BadRequestException` names the offending field and the repository `save` / `update` is never called.
- [ ] AC7: Audit fields: given any input carrying `dateAdded`, `updatedDate`, `addedBy`, or `modifiedBy`, when `create` runs, then the stored values are the server clock (no milliseconds) and the token's username; when `update` runs, only `updatedDate` and `modifiedBy` change.
- [ ] AC8: Login and authentication: tests fail when login stops returning an HS256 token with subject, username and role, stops being generic for wrong password and unknown user, or accepts a forged, expired, non-HS256, unsigned or `X-Jwt-Secret` token (`auth.service.spec.ts`, `guards.spec.ts`, already present).
- [ ] AC9: Role permissions: tests fail when `RolesGuard` lets a manager through an admin-only route (`guards.spec.ts`) or when a write handler of `ProductsController` loses `@Roles('admin')` (`products.roles.spec.ts`), both already present; and, with F53, when any handler other than `AuthController.login` is `@Public()`.
- [ ] AC10: Mutation proof: for each of the four story areas, deleting or inverting one line of the production rule makes at least one Jest test fail (record the four mutations and their failing tests in the F52 evidence).
- [ ] AC11: Documentation: the README testing section states the single command (`npm test` / `make test`), that it is Jest, offline and run from the root, the e2e command and its need for `make db-up`, `test:cov`, that `web/` still uses Vitest until HU-FE-E1 moves it, and a table mapping required fields, UPC uniqueness, login, and role permissions to their test files; `docs/engineering-standards.md`, `docs/architecture.md`, the `Makefile` help text, and `DECISIONS.md` no longer say the API uses Vitest.

## Technical plan

### Existing infrastructure and coverage (read from the repo, 2026-11-27)
- Runner: Vitest 4 in `api/` (`api/vitest.config.ts` for `*.spec.ts`, `api/vitest.config.e2e.ts` for `*.e2e-spec.ts` with fixed `JWT_SECRET`, `JWT_EXPIRES_IN`, `WEB_ORIGINS`), globals on, `tsconfigPaths`. Scripts `test`, `test:watch`, `test:cov`, `test:debug`, `test:e2e`. Root `npm test` and `make test` call `npm test -w api`; `make check` and `make check-api` include it. The standard "`npm test` must stay offline" holds today.
- Project shape that constrains the migration: ESM (`"type": "module"`, `module: nodenext`), relative imports end in `.js`, `import.meta.dirname` in `src/config.ts` and `row-validator.spec.ts`, `emitDecoratorMetadata` and `experimentalDecorators`, TypeScript 6.
- Vitest-specific code: only `vi.fn`, `vi.spyOn`, `vi.restoreAllMocks` in `auth.service.spec.ts`, `products.service.spec.ts`, `unexpected-error.filter.spec.ts`, `errors.e2e-spec.ts`. No `vi.mock`, fake timers, snapshots, or Vitest-only matchers. `web/` has its own Vitest and is not touched.
- Existing unit tests by story area (161 in total, none duplicated by this card):
  - Required fields: `src/products/product-input.dto.spec.ts` (every field missing, 12-digit UPC, numeric UPC, blank and 255-character description, PATCH subsets); `src/load/row-validator.spec.ts` (318 lines, the CSV rules including the real CSV).
  - UPC uniqueness: `src/common/pg-errors.spec.ts` (`isUniqueViolation` only). The 409 mapping in `ProductsService` and the unique index are proven only by `api/test/products-write.e2e-spec.ts` (needs PostgreSQL). **This is the gap.**
  - Login: `src/auth/auth.service.spec.ts` (token claims and HS256, expiry, wrong secret, username normalization, one generic 401 for wrong password and unknown user, dummy bcrypt comparison, `LoginDto`), `src/auth/reset-password.spec.ts`, `src/auth/guards.spec.ts` `JwtAuthGuard` (public route, Bearer only, malformed, wrong secret, expired, HS512, unsigned, `X-Jwt-Secret` ignored).
  - Role permissions: `src/auth/guards.spec.ts` `RolesGuard` (any role without `@Roles`, admin allowed, manager forbidden, no user forbidden, public route), `src/products/products.roles.spec.ts` (write handlers admin-only, reads open, no class-level role).
  - Other: `product.mapper.spec.ts`, `iso-date.spec.ts`, `parse-id.pipe.spec.ts`, `unexpected-error.filter.spec.ts`, `cors.spec.ts`, `typeorm.options.spec.ts`, `csv-parser.spec.ts`, `format-summary.spec.ts`, `seed-users.spec.ts`, `app.controller.spec.ts`.
  - `src/products/products.service.spec.ts` covers only `list` and `get` (its own comment says the writes are left to e2e).

### Jest design (F50, F51)
- Dependencies, `api/` only: add dev dependencies `jest` (30), `ts-jest` (its peer range accepts TypeScript below 7 and Jest 29 or 30), `@types/jest`; remove `vitest`, `@vitest/coverage-v8`, `vite`. `@jest/globals` and the V8 coverage provider ship with Jest, so nothing else is added. No Babel, no SWC. Check that nothing else in `api/` imports `vite`, and that `web/` keeps resolving its own `vitest` and `vite` after the `api/` entries go (npm hoists them; run `npm run test -w web` and `make check-web`).
- `api/jest.config.ts` (unit) and `api/jest.config.e2e.ts` (e2e), or one config with two projects, ESM preset of ts-jest: `extensionsToTreatAsEsm: ['.ts']`, `transform` with `ts-jest` and `useESM: true`, `moduleNameMapper` mapping `^(\\.{1,2}/.*)\\.js$` to `$1` so the `.js` suffix in imports resolves to the `.ts` file, `testMatch` split exactly as today (`**/*.spec.ts` and `**/*.e2e-spec.ts`; `dist/` ignored), `coverageProvider: 'v8'`.
- Scripts: `test` runs `node --experimental-vm-modules ../node_modules/jest/bin/jest.js` (or `cross-env`-free equivalent through `NODE_OPTIONS`, whichever works on the macOS and Linux shells the repo targets, F50 decides and records it), `test:e2e` the same with the e2e config and `--runInBand` (the e2e suites create and drop throwaway databases), `test:cov` adds `--coverage`, `test:watch` and `test:debug` keep their purpose.
- The fixed e2e environment (`JWT_SECRET`, `JWT_EXPIRES_IN`, `WEB_ORIGINS`) moves from the Vitest config's `test.env` to a Jest `setupFiles` module under `api/test/` (outside `src/`, so the doctor's `process.env` rule, which scans `src/`, still holds).
- `api/tsconfig.json` `types`: `["jest", "node"]`. In ESM mode the `jest` object is not a global, so the four files that use `vi` import it with `import { jest } from '@jest/globals'`; `describe`, `it`, `expect` and the lifecycle hooks stay global through `@types/jest`, which keeps the other ~20 files untouched. `vi.fn`, `vi.spyOn`, `vi.restoreAllMocks` map one to one.
- Known risks to settle in F50 (an hour-long spike, not guesses): `import.meta.dirname` under Jest's ESM runtime, decorator metadata through ts-jest (real `tsc`, so `emitDecoratorMetadata` is honored, unlike a transpile-only runner), and `isolatedModules` interplay with `import type`. If ts-jest ESM cannot run the suite, stop and raise it; do not fall back to a second runner.
- `api/.oxlintrc.json` and `api/.lintstagedrc.json` do not mention Vitest today; confirm oxlint's type-aware pass is clean with the Jest types.

### New tests (F52, F53)
- `api/src/products/products.service.spec.ts` (extend): a `build` helper that mocks the three repositories (`findOne` for categories and SubCategories, `save`, `update`, `create`, `delete`) and builds a `QueryFailedError` with `driverError` `{ code: '23505', constraint: 'UQ_products_upc_code' }` (no database). Cases follow AC5, AC6, AC7 and Q-3: 409 on create and on update, other constraint rethrown, three kinds of 400 with `save` / `update` not called, audit fields from the username and a faked clock (`jest.useFakeTimers` and `jest.setSystemTime`), trimming, PATCH merged-state check, update never moves `dateAdded` or `addedBy`.
- `api/src/auth/public-routes.spec.ts` (new, F53): collects every handler of `AuthController`, `ProductsController`, `CategoriesController` and `AppController`, reads `IS_PUBLIC_KEY` from `api/src/auth/public.decorator.ts`, and expects exactly one public handler, `AuthController.login`. Same reflection approach as `products.roles.spec.ts`.
- No new test for required fields or for login: those areas are already covered and are only mapped in the docs (AC4, AC8, AC9).
- Mutation checks before closing F52 and F53 (AC10): comment out the 409 translation; make `resolveSubCategory` skip the Category match; let `create` take `addedBy` from the input; drop `@Roles('admin')` from one write route; mark another route `@Public()`. Each must fail a Jest test, then be reverted.

### Documentation (F54)
- `README.md`: testing section (single command, offline, Jest, e2e command, coverage, `web/` still on Vitest until HU-FE-E1, the four-area map), env and command tables (`make test`, `make check-web`), and the line "API tests use Vitest (NestJS 12 default)" replaced.
- `docs/engineering-standards.md` (Testing section), `docs/architecture.md` (`api/` row), `Makefile` (`test` help text), `DECISIONS.md` (new entry superseding "Vitest instead of Jest for API tests", with the Q-1 and Q-2 reasoning), and `docs/business-rules.md` (add the new test files to BR-CAT-002, BR-CAT-003, BR-AUDIT-001 and BR-AUTH-001 "Enforced by", same commit as the tests that prove them).
- `ia/`: log this session as the harness requires (`docs/ai-usage.md`).

### Order and git
- Branch `feature/HU-BE-E1-unit-tests`. Order: F50 (runner, unit) then F51 (e2e), because every later task needs a working runner; F52 and F53 then follow; F54 last. One small commit per task, `api/` only except F54 (`repo`).
- Harness note: `make spec-new` failed on macOS while creating this spec (`sed -i -e` is GNU-only), so `Layer` and `Sibling` were filled by hand. This is raised as a harness fix proposal at session exit (AGENTS.md "Harness self-improvement"), not patched here.

## API contract
No HTTP surface. The test command is the contract:

- `npm test` (repository root) and `make test` run the API unit suite with Jest; offline; exit 0 means all pass.
- `npm run test:e2e -w api` runs the e2e suite with Jest; needs `make db-up`.
- `npm run test:cov -w api` prints V8 coverage; no threshold.
- No endpoint, request, response, or status code changes. The existing contract in `specs/HU-BE-02.md`, `specs/HU-BE-03.md`, and `specs/HU-BE-04.md` is what the tests assert.

## Task breakdown
```json tasks
[
  {
    "id": "F50",
    "story": "HU-BE-E1",
    "layer": "api",
    "behavior": "Jest replaces Vitest as the API unit runner: jest.config.ts, ts-jest ESM, scripts, dependencies and tsconfig types are in place, the four files that used vi use jest, and every existing unit test still passes offline (at least 161) (AC1, AC2, AC3).",
    "verification": "make check-api && ! grep -rEn \"vitest|vi\\.(fn|spyOn|restoreAllMocks)\" api/src && grep -q '\"jest\"' api/package.json && test ! -e api/vitest.config.ts && make check-web",
    "depends_on": []
  },
  {
    "id": "F51",
    "story": "HU-BE-E1",
    "layer": "api",
    "behavior": "The e2e suite runs under Jest with the same fixed environment, the Vitest e2e config and the remaining Vitest dependencies are gone, and the 159 e2e tests of the F80 baseline pass (AC2, AC3).",
    "verification": "make db-up && npm run test:e2e -w api && test ! -e api/vitest.config.e2e.ts && ! grep -Eq 'vitest|\"vite\"' api/package.json && ! grep -rEn \"vitest|vi\\.\" api/test",
    "depends_on": [
      "F50"
    ]
  },
  {
    "id": "F52",
    "story": "HU-BE-E1",
    "layer": "api",
    "behavior": "ProductsService write rules are unit-tested without a database: 23505 on the UPC index gives a 409 naming the UPC on create and update, other errors are rethrown, unknown category, unknown SubCategory, and a SubCategory of another Category give a 400 and never write, audit fields come from the server and the token, the description is trimmed (AC5, AC6, AC7, AC10).",
    "verification": "make check-api && npm test -w api -- products.service",
    "depends_on": [
      "F50"
    ]
  },
  {
    "id": "F53",
    "story": "HU-BE-E1",
    "layer": "api",
    "behavior": "A unit test fails when any handler other than AuthController.login is public (AC9, AC10).",
    "verification": "make check-api && npm test -w api -- public-routes",
    "depends_on": [
      "F50"
    ]
  },
  {
    "id": "F54",
    "story": "HU-BE-E1",
    "layer": "repo",
    "behavior": "The README documents the single Jest command, the e2e and coverage commands, which runner each workspace uses, and the map from required fields, UPC uniqueness, login, and role permissions to their tests; engineering standards, architecture, the Makefile help, business rules, and DECISIONS no longer describe the API as Vitest (AC11).",
    "verification": "grep -q 'npm test' README.md && grep -qi 'jest' README.md && ! grep -qi 'API tests use Vitest' README.md && ! grep -qi 'Vitest is the runner in' docs/engineering-standards.md && ! grep -qi 'ESM, Vitest' docs/architecture.md && grep -q 'products.service.spec' docs/business-rules.md && make check",
    "depends_on": [
      "F51",
      "F52",
      "F53"
    ]
  }
]
```
