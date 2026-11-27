# Business Rules

> **Living document — same-commit rule:** a change that implements, changes,
> or retires a rule updates its entry in the same commit. Rules are never
> renumbered; retired rules are marked *(retired)*, not deleted.
> Source: assessment PDF, section 6 and the user stories.

### BR-CAT-001 — UpcCode, CategoryCode, and SubCategoryCode are required on create and edit
- Enforced by: CSV row validator `api/src/load/row-validator.ts` for the load; pending (HU-02) — API validation (400) and the web form
- Since: pending
- Notes: the API names are `upcCode`, `categoryCode`, `subCategoryCode`.

### BR-CAT-002 — UpcCode is unique across the whole catalog
- Enforced by: unique index `UQ_products_upc_code` and `CHK_products_upc_code_format` on `products.upc_code` (migration `CreateCatalog`); API pending (HU-02)
- Since: pending
- Notes: always 12 digits, stored as `char(12)` so leading zeros survive (HU-BE-01 Q-3).

### BR-CAT-003 — A product's SubCategory must belong to the given Category
- Enforced by: schema (a product stores only its SubCategory, whose single Category is a NOT NULL foreign key, so a mismatch cannot be stored); CSV row validator for the load; API pending (HU-02)
- Since: pending

### BR-CAT-004 — A product belongs to exactly one SubCategory
- Enforced by: `products.subcategory_id` NOT NULL foreign key to `subcategories` (migration `CreateCatalog`)
- Since: pending

### BR-LOAD-001 — The initial load can run repeatedly without duplicating data
- Enforced by: `api/src/load/load-catalog.ts` (`INSERT ... ON CONFLICT DO NOTHING` on the natural keys; staging rows upserted by line) and `api/test/load.e2e-spec.ts`
- Since: 2026-11-27 (HU-BE-01 F12)
- Notes: a re-run never modifies an existing product, category, subcategory, or user; corrections go through an explicit update process, not the load. Seed users are created only when missing.

### BR-LOAD-002 — The CSV is the official business source; the load must include all its rows
- Enforced by: `api/src/load/` — every source line is recorded verbatim in `product_import_rows`; valid rows become products
- Since: 2026-11-27 (HU-BE-01 F12)
- Notes: rows that break BR-CAT-001/002/003 or BR-DATE-001 are not promoted but are never lost: they are stored with their reason and listed in the load summary so the source can be corrected and reprocessed (HU-BE-01 Q-4, Q-5).

### BR-AUTH-001 — Product and category endpoints require a valid token (401 otherwise)
- Enforced by: global `JwtAuthGuard` (`api/src/auth/jwt-auth.guard.ts`): every route needs `Authorization: Bearer <token>` unless it is marked `@Public()` (only `POST /auth/login`); `api/test/auth.e2e-spec.ts` covers missing, malformed, forged, expired, and HS512 tokens
- Since: 2026-11-27 (HU-BE-03 F31)
- Notes: the guard protects every route by default, so the product and category endpoints of HU-BE-02 are covered without extra code. The token is checked only with the API's own `JWT_SECRET` and only as HS256; `X-Jwt-Secret` is never read (HU-BE-03 Q-2).

### BR-AUTH-002 — Role `admin` can read, create, edit, and delete products; role `manager` can only read (403 on writes)
- Enforced by: `RolesGuard` + `@Roles('admin')` (`api/src/auth/roles.guard.ts`), proven in `api/test/auth.e2e-spec.ts` with a probe controller; the product write endpoints must carry `@Roles('admin')` (pending HU-BE-02 / HU-BE-04) — enforced in the API, not only in the UI
- Since: 2026-11-27 (HU-BE-03 F31); per-endpoint use pending
- Notes: a route without `@Roles` is open to any logged-in user.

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
- Enforced by: CSV row validator `api/src/load/row-validator.ts` (HU-BE-01); schema CHECK and API pending (HU-BE-01 F10 / HU-02)
- Since: pending
- Notes: a record whose `UpdatedDate` is earlier than its `DateAdded` is rejected (CSV Id 117); there is no warning behavior. Dates that are not real calendar days (Id 115) or not in this format (Id 116) are rejected too.
