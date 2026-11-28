# Business Rules

> **Living document — same-commit rule:** a change that implements, changes,
> or retires a rule updates its entry in the same commit. Rules are never
> renumbered; retired rules are marked *(retired)*, not deleted.
> Source: assessment PDF, section 6 and the user stories.

### BR-CAT-001 — UpcCode, CategoryCode, and SubCategoryCode are required on create and edit
- Enforced by: CSV row validator `api/src/load/row-validator.ts` for the load; `CreateProductDto` / `PatchProductDto` (`api/src/products/product-input.dto.ts`) answer 400 naming the field; `api/test/products-write.e2e-spec.ts`; `api/src/products/products.service.spec.ts` (description trimming); the web form is pending (HU-FE-02)
- Since: 2026-11-27 (HU-BE-02 F22)
- Notes: the API names are `upcCode`, `categoryCode`, `subCategoryCode`. `upcDescription` is required too (HU-BE-02 Q-8): the column is `NOT NULL` and the load rejects an empty description. `upcCode` must be exactly 12 digits, sent as a string; the description is trimmed and at most 255 characters. `PATCH` may omit fields, but the ones it sends are validated the same way.

### BR-CAT-002 — UpcCode is unique across the whole catalog
- Enforced by: unique index `UQ_products_upc_code` and `CHK_products_upc_code_format` on `products.upc_code` (migration `CreateCatalog`); the API turns PostgreSQL error 23505 on that index into 409 (`isUniqueViolation`, `ProductsService`), on create and on update; `api/src/products/products.service.spec.ts` (409 on create and update, other errors rethrown) and `api/test/products-write.e2e-spec.ts`
- Since: 2026-11-27 (HU-BE-01 F10; API HU-BE-02 F22)
- Notes: always 12 digits, stored as `char(12)` so leading zeros survive (HU-BE-01 Q-3). The index is the only authority (HU-BE-02 Q-4): six parallel creates of one UPC give one 201 and five 409. A web pre-check against the loaded list is only a UX hint.

### BR-CAT-003 — A product's SubCategory must belong to the given Category
- Enforced by: schema (a product stores only its SubCategory, whose single Category is a NOT NULL foreign key, so a mismatch cannot be stored); CSV row validator for the load; `ProductsService.resolveSubCategory` answers 400 for an unknown code or a SubCategory outside the Category; `api/src/products/products.service.spec.ts` and `api/test/products-write.e2e-spec.ts`
- Since: 2026-11-27 (HU-BE-01 F10; API HU-BE-02 F22)
- Notes: `PATCH` checks the pair against the merged state, so sending only a new `categoryCode` fails when the stored SubCategory belongs to another Category.

### BR-CAT-004 — A product belongs to exactly one SubCategory
- Enforced by: `products.subcategory_id` NOT NULL foreign key to `subcategories` (migration `CreateCatalog`)
- Since: pending

### BR-LOAD-001 — The initial load can run repeatedly without duplicating data
- Enforced by: `api/src/load/load-catalog.ts` (`INSERT ... ON CONFLICT DO NOTHING` on the natural keys; staging rows upserted by line) and `api/test/load.e2e-spec.ts`
- Since: 2026-11-27 (HU-BE-01 F12)
- Notes: a re-run never modifies an existing product, category, subcategory, or user; corrections go through an explicit update process, not the load. Seed users are created only when missing. A product deleted through `DELETE /products/:id` is recreated by the next load if it is still in the CSV (HU-BE-02 Q-9): deletion is permanent in the database but the CSV stays the official source (BR-LOAD-002).

### BR-LOAD-002 — The CSV is the official business source; the load must include all its rows
- Enforced by: `api/src/load/` — every source line is recorded verbatim in `product_import_rows`; valid rows become products
- Since: 2026-11-27 (HU-BE-01 F12)
- Notes: rows that break BR-CAT-001/002/003 or BR-DATE-001 are not promoted but are never lost: they are stored with their reason and listed in the load summary so the source can be corrected and reprocessed (HU-BE-01 Q-4, Q-5).

### BR-AUTH-001 — Product and category endpoints require a valid token (401 otherwise)
- Enforced by: global `JwtAuthGuard` (`api/src/auth/jwt-auth.guard.ts`): every route needs `Authorization: Bearer <token>` unless it is marked `@Public()` (exactly two: `POST /auth/login` and `GET /health`); `api/test/auth.e2e-spec.ts` covers missing, malformed, forged, expired, and HS512 tokens; `api/src/auth/public-routes.spec.ts` fails when any route other than the login and the health probe becomes `@Public()`
- Since: 2026-11-27 (HU-BE-03 F31)
- Notes: `GET /health` is public because a Docker healthcheck cannot carry a token (HU-BE-E2 Q-1, BR-HEALTH-001). The guard protects every route by default, so the product and category endpoints of HU-BE-02 are covered without extra code. The token is checked only with the API's own `JWT_SECRET` and only as HS256; `X-Jwt-Secret` is never read (HU-BE-03 Q-2).

### BR-AUTH-002 — Role `admin` can read, create, edit, and delete products; role `manager` can only read (403 on writes)
- Enforced by: `RolesGuard` + `@Roles('admin')` (`api/src/auth/roles.guard.ts`), proven in `api/test/auth.e2e-spec.ts` with a probe controller; `POST`, `PUT`, `PATCH`, and `DELETE` on `/products` carry `@Roles('admin')` and `api/test/products-write.e2e-spec.ts` proves a manager token gets 403 and the data is unchanged — enforced in the API, not only in the UI
- Since: 2026-11-27 (HU-BE-03 F31; product writes HU-BE-02 F22; role matrix HU-BE-04 F40, F43)
- Also proven by: `api/test/roles.e2e-spec.ts` (every product and category route against admin, manager, and no token: a manager reads the same bodies as an admin, every manager write answers `403 { statusCode, message: "Forbidden resource", error: "Forbidden" }` and changes no row, no token answers 401, and the role is checked before validation and lookup, so a manager learns nothing about ids or field rules) and `api/src/products/products.roles.spec.ts` (fails when a write handler of `ProductsController` lacks `@Roles('admin')`).
- Notes: a route without `@Roles` is open to any logged-in user, which is why the unit test exists. The role is read from the token's `role` claim and never from the database, so a role change applies only when the token expires (default 1 hour, BR-AUTH-003); revoking a role earlier would need a new card. `GET /products/:id/delete` from the PDF does not exist and answers 404 for every role (HU-BE-02 Q-2).

### BR-AUTH-003 — Access tokens are HS256 JWTs signed with the API's secret and expire
- Enforced by: `api/src/auth/auth.module.ts` (algorithm pinned on sign and verify, secret from `JWT_SECRET`, expiry from `JWT_EXPIRES_IN`, default `1h`); `api/src/auth/auth.service.spec.ts`
- Since: 2026-11-27 (HU-BE-03 F30)
- Notes: deliberate deviation from the PDF, which has the front end choose the signing secret and tokens that never expire (HU-BE-03 Q-2, Q-3). No refresh tokens. The API refuses to start without `JWT_SECRET`.

### BR-AUTH-004 — A failed login never says whether the user exists
- Enforced by: `AuthService.login` (`api/src/auth/auth.service.ts`): one 401 message, `Invalid username or password`, and a bcrypt comparison against a dummy hash for an unknown user
- Since: 2026-11-27 (HU-BE-03 F30)
- Notes: deliberate deviation from the PDF (HU-BE-03 Q-5). Login is `POST /auth/login` with a JSON body; there is no GET login because credentials in a URL leak through logs and history (Q-1).

### BR-AUTH-005 — Usernames are case-insensitive and stored lowercase
- Enforced by: `normalizeUsername` (`api/src/auth/username.ts`) on login and on reset; schema CHECK `CHK_users_username_lowercase` (migration `UsernameLowercase`); `api/test/schema.e2e-spec.ts`
- Since: 2026-11-27 (HU-BE-03 F35)
- Notes: the username is an opaque non-empty string, not validated as an email (HU-BE-03 Q-7).

### BR-AUTH-006 — Passwords exist only as bcrypt hashes; support resets them, never reads them
- Enforced by: `hashPassword` (`api/src/auth/password.ts`) used by the seed and by `npm run user:reset-password -w api`; `api/test/auth.e2e-spec.ts` (stored value is a bcrypt hash)
- Since: 2026-11-27 (HU-BE-01 seed; reset command HU-BE-03 F36)
- Notes: deliberate deviation from the PDF, which asks for passwords readable from the database (HU-BE-03 Q-4). Support restores access by setting a new password.

### BR-DATE-001 — Dates are UTC ISO 8601 (`YYYY-MM-DDTHH:mm:ssZ`) in and out of the API
- Enforced by: CSV row validator `api/src/load/row-validator.ts` (HU-BE-01); schema CHECK `CHK_products_dates_order` (HU-BE-01 F10); `toIsoUtc` (`api/src/common/iso-date.ts`) writes every date the API returns without milliseconds; `ProductsService.update` never sets `updatedDate` before `dateAdded`; `api/test/catalog-read.e2e-spec.ts` and `api/test/products-write.e2e-spec.ts`
- Since: 2026-11-27 (HU-BE-01 F10; API HU-BE-02 F21, F22)
- Notes: a record whose `UpdatedDate` is earlier than its `DateAdded` is rejected (CSV Id 117); there is no warning behavior. Dates that are not real calendar days (Id 115) or not in this format (Id 116) are rejected too.

### BR-AUDIT-001 — The server sets the audit fields; the client cannot forge them
- Enforced by: `ProductsService.create` / `update` (`api/src/products/products.service.ts`): `dateAdded` and `updatedDate` come from the server's UTC clock and `addedBy` / `modifiedBy` from the token's username; the DTOs do not declare these fields, so the global `ValidationPipe` (`whitelist`) drops them; `api/src/products/products.service.spec.ts` and `api/test/products-write.e2e-spec.ts`
- Since: 2026-11-27 (HU-BE-02 F22)
- Notes: deliberate deviation from the PDF, whose form sends the four fields (HU-BE-02 Q-3). On update only `updatedDate` and `modifiedBy` change; `dateAdded` and `addedBy` never do. The same rule drops a `token` field sent in the body (Q-1): the token is read only from `Authorization: Bearer`.

### BR-ERR-001 — An unexpected error never exposes its technical detail to the client
- Enforced by: `UnexpectedErrorFilter` (`api/src/common/unexpected-error.filter.ts`), registered globally in `AppModule`; `api/test/errors.e2e-spec.ts` and `api/src/common/unexpected-error.filter.spec.ts`
- Since: 2026-11-27 (HU-BE-02 F23)
- Notes: deliberate deviation from the PDF, which returns the full message and detail (HU-BE-02 Q-5). The body is `{ statusCode: 500, message: "Unexpected error", errorId }`; the message, SQLSTATE code, and detail are logged under the same `errorId`. Deliberate HTTP errors (400, 401, 403, 404, 409) keep their own bodies.

### BR-HEALTH-001 — `GET /health` reports the API and the database without leaking detail
- Enforced by: `api/src/health/health.service.ts` (`SELECT 1` in a transaction with `SET LOCAL statement_timeout`, raced against a 2 s timer) and `health.controller.ts` (200 `{ status: "ok", db: "up" }` or 503 `{ status: "error", db: "down" }`, `Cache-Control: no-store` on both, public); `api/src/health/health.service.spec.ts`, `health.controller.spec.ts`; `api/test/health.e2e-spec.ts` (real PostgreSQL: 200 without a token, 503 in under 3 s after the database is dropped, no detail in the body, other routes still 401)
- Since: 2026-11-27 (HU-BE-E2 F82)
- Notes: one endpoint only; compose has no readiness concept (HU-BE-E2 Q-4). The failure detail goes to the Nest `Logger`, never the body. The 2 s limits apply to the Nest runtime pool (`connectionTimeoutMillis`), not to `make load` or `make migrate`.
