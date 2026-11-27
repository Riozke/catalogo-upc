# Business Rules

> **Living document — same-commit rule:** a change that implements, changes,
> or retires a rule updates its entry in the same commit. Rules are never
> renumbered; retired rules are marked *(retired)*, not deleted.
> Source: assessment PDF, section 6 and the user stories.

### BR-CAT-001 — UpcCode, CategoryCode, and SubCategoryCode are required on create and edit
- Enforced by: pending (HU-02) — API validation (400) and the web form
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
- Enforced by: pending (HU-01)
- Since: pending

### BR-LOAD-002 — The CSV is the official business source; the load must include all its rows
- Enforced by: pending (HU-01)
- Since: pending
- Notes: conflicts with BR-CAT-001/002 for malformed or duplicate rows — open question in HU-01.

### BR-AUTH-001 — Product and category endpoints require a valid token (401 otherwise)
- Enforced by: pending (HU-03)
- Since: pending

### BR-AUTH-002 — Role `admin` can read, create, edit, and delete products; role `manager` can only read (403 on writes)
- Enforced by: pending (HU-03 / HU-04) — enforced in the API, not only in the UI
- Since: pending

### BR-DATE-001 — Dates are UTC ISO 8601 (`YYYY-MM-DDTHH:mm:ssZ`) in and out of the API
- Enforced by: CSV row validator `api/src/load/row-validator.ts` (HU-BE-01); schema CHECK and API pending (HU-BE-01 F10 / HU-02)
- Since: pending
- Notes: a record whose `UpdatedDate` is earlier than its `DateAdded` is rejected (CSV Id 117); there is no warning behavior. Dates that are not real calendar days (Id 115) or not in this format (Id 116) are rejected too.
