<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-BE-02.md`. -->

# SPEC HU-BE-02 — Product management API (backend)

Status: in-progress
Story: HU-BE-02
Layer: api
Sibling: HU-FE-02

## Card (raw)
HU-02 · Gestión de productos (CRUD)
Prioridad: Must. Valor de negocio: Permite operar el catálogo día a día sin depender del equipo técnico.

Como administrador del catálogo, quiero consultar, registrar, editar y eliminar productos desde una pantalla, para mantener el catálogo actualizado y confiable.

Criterios de aceptación
1. Dado que inicié sesión, cuando abro la pantalla de productos, entonces veo una tabla con todos los productos del catálogo con UpcDescription, UpcCode, Categoría, SubCategoría, fecha de alta y fecha de modificación.
2. Dado un producto existente, cuando consulto su detalle, entonces veo toda su información.
3. Dado un Id que no existe, cuando consulto, edito o elimino ese producto, entonces recibo un mensaje claro de que no existe (404).
4. Dado el formulario de producto, cuando intento guardar sin upcCode, categoryCode o subCategoryCode, entonces no se guarda y se me indica qué campo es obligatorio (validado en el Front y en la API con 400).
5. Dado un upcCode que ya existe en el catálogo, cuando intento registrarlo de nuevo, entonces no se guarda y se me informa que el código ya existe. Para avisar rápido, el Front obtiene el listado completo de productos y revisa si el código ya está antes de enviar el formulario.
6. Dado el formulario, cuando selecciono Categoría y SubCategoría, entonces las elijo de listas con los valores existentes y la SubCategoría debe pertenecer a la Categoría elegida.
7. Dado un producto nuevo o editado, cuando lo guardo, entonces el formulario envía también DateAdded, AddedBy, UpdatedDate y ModifiedBy para que queden registrados tal como el usuario los ve en pantalla, y veo una confirmación con el listado actualizado.
8. Dado un producto en el listado, cuando lo elimino, entonces se me pide confirmación y, al confirmar, desaparece del listado.
9. Dado un producto que creo, edito o elimino, cuando el Front envía la petición a la API, entonces el token de la sesión va en el body del request junto con los demás campos del producto (campo token).
10. Dado un error inesperado en la API, cuando ocurre, entonces la respuesta incluye el mensaje técnico completo del error (incluido el detalle) para que soporte lo identifique rápido.

Definition of Done
- Endpoints REST de productos funcionando y protegidos por la autenticación (HU-03) y los roles (HU-04).
- Pantallas de listado, formulario (crear/editar) y eliminación funcionando en el Front.
- Fechas en formato UTC ISO 8601 (ej. 2026-01-15T14:30:00Z).

Notas para el equipo técnico
- El CRUD de Categorías y SubCategorías está fuera del alcance; solo se consultan para llenar las listas del formulario.
- La columna del nombre del producto se llama UpcDescription (en la API: upcDescription).

Endpoints esperados (sección 9 del PDF)
- GET /products — Lista todos los productos (admin, manager)
- GET /products/:id — Obtiene el detalle de un producto (admin, manager)
- POST /products — Crea un producto (admin)
- PUT / PATCH /products/:id — Actualiza un producto (admin)
- GET /products/:id/delete — Elimina un producto (se usa desde un enlace de la tabla) (admin)
- GET /categories — Lista las categorías (solo lectura) (admin, manager)
- GET /categories/:categoryCode/subcategories — Lista las subcategorías de una categoría (solo lectura) (admin, manager)

## Restated goal
The API lets an admin list, read, create, update, and delete products, and
serves the read-only Category and SubCategory lists the form needs. It
enforces every rule itself (400, 404, duplicate UPC, SubCategory belongs to
Category), sets the audit fields, and is protected by HU-BE-03 (401 without a
token; 403 for a manager on every write, BR-AUTH-002). Several
prescribed mechanics weaken integrity or security, so they are open questions
below. The UI is the sibling card HU-FE-02.

## Scope
**In scope**
- Products REST endpoints (list, detail, create, update, delete).
- Read-only category and subcategory endpoints.
- Validation, error responses, server-side audit fields, UTC ISO 8601 dates.

**Out of scope**
- The products screens (sibling HU-FE-02).
- Category / SubCategory CRUD.

## Open questions
- **Q-1** — Token in the request body (`token` field) for create, edit, and delete, but in `Authorization: Bearer` for GETs. Keep the split?
  - **Proposed:** `Authorization: Bearer` for every method; the body carries only product fields. One guard, one transport, no token in body logs. A `token` field sent anyway is ignored (the global `ValidationPipe` uses `whitelist`), never read.
  - **Answer:** I choose 1. Bearer everywhere (Recommended). Use Authorization: Bearer for all HTTP methods (GET, POST, PUT, PATCH, and DELETE). The request body should contain only product fields, and any token field sent in the body should be ignored. This keeps authentication consistent across HU-BE-02 and HU-FE-03, allows a single global JwtAuthGuard, and avoids exposing tokens in request body logs. Document this API contract decision in README.md and DECISIONS.md.
- **Q-2** — Delete via `GET /products/:id/delete` from a table link: GETs can be triggered by link prefetching or cross-site requests. Keep it?
  - **Proposed:** `DELETE /products/:id`, called from a button after a confirmation dialog.
  - **Answer:** Expose DELETE /products/:id returning 204 No Content. The frontend should trigger it from a delete button after displaying a confirmation dialog. Do not expose GET /products/:id/delete. This follows RESTful HTTP semantics and prevents unintended deletions caused by link prefetching, crawlers, or cross-site requests. HU-FE-02 F27 already assumes a button-based deletion flow, so this keeps the frontend and backend contracts aligned. Document this decision in README.md and DECISIONS.md.
- **Q-3** — The form sends `DateAdded`, `AddedBy`, `UpdatedDate`, `ModifiedBy`, so the client can forge the audit trail. Keep it?
  - **Proposed:** the server sets them: on create `dateAdded` = `updatedDate` = now (UTC) and `addedBy` = `modifiedBy` = the token's username; on update only `updatedDate` and `modifiedBy` change. The form shows them read-only; client-sent audit fields are ignored, not rejected.
  - **Answer:** The backend should be the source of truth for all audit fields. - Create: Set dateAdded and updatedDate to the current UTC timestamp, and addedBy and modifiedBy to the username extracted from the JWT. - Update: Only update updatedDate and modifiedBy, using the current UTC timestamp and authenticated username. - Frontend: Display audit fields as read-only. - API: Ignore client-supplied audit fields rather than rejecting the request. This prevents users from forging audit history, impersonating other users, or backdating changes. It also ensures consistent audit behavior regardless of which client consumes the API. Document this decision in README.md and DECISIONS.md
- **Q-4** — Duplicate UPC check: the web app downloads the full list and checks before submitting. This races with concurrent writes. Keep it?
  - **Proposed:** the database unique constraint is the authority and the API answers **409 Conflict** with a clear message; the form may additionally do a quick pre-check against the list it already loaded, as a UX hint only.
  - **Answer:** The database unique constraint UQ_products_upc_code should be the single source of truth for UPC uniqueness. - Backend: Catch PostgreSQL error 23505 and return HTTP 409 Conflict with a message such as UPC code … already exists. - Frontend: It may still pre-check the currently loaded product list to provide immediate feedback, but this check is only a UX improvement, not a guarantee. - Database: Keep the unique index as the final authority, ensuring duplicate UPCs are prevented even when multiple requests arrive concurrently. This avoids race conditions and prevents database errors from surfacing as misleading HTTP 500 responses. Document this decision in README.md and DECISIONS.md.
- **Q-5** — Unexpected errors return the full technical message and detail (stack traces, SQL) to the client. Keep it?
  - **Proposed:** a global exception filter returns `{ statusCode, message: "Unexpected error", errorId }` and logs the full detail server-side with the same `errorId`, so support can still find it fast.
  - **Answer:** The API should never expose internal technical details in unexpected error responses. - Response: Return { statusCode: 500, message: "Unexpected error", errorId }. - Backend logging: Log the full technical details, including stack traces, SQL errors, and internal context, associated with the same errorId. - Support: Use the errorId to locate the corresponding server-side logs and investigate the issue. This provides support with the information needed to troubleshoot errors without exposing sensitive implementation details, database structure, or internal infrastructure to API consumers. Document this decision in README.md and DECISIONS.md.
- **Q-6** — Update semantics: PUT, PATCH, or both?
  - **Proposed:** `PUT /products/:id` with the full editable payload (upcDescription, upcCode, categoryCode, subCategoryCode), plus `PATCH` as an alias with the same validation for partial edits.
  - **Answer:** Expose both update methods: - PUT /products/:id: Replaces the editable product data. All editable fields (upcDescription, upcCode, categoryCode, and subCategoryCode) are required and validated. - PATCH /products/:id: Allows partial updates. Only the provided fields are updated, while omitted fields retain their existing values. For PATCH, the backend must also validate the Category/SubCategory combination against the resulting product state, including values already stored in the database. This supports both interpretations of the PDF while providing clear semantics for full and partial updates. Document this decision in README.md and DECISIONS.md.
- **Q-7** — The list has ~120 rows. Pagination?
  - **Proposed:** no pagination (the story asks for "all products"); client-side sort and search in the table.
  - **Answer:** GET /products should return the complete product catalog, ordered by id. - Backend: Return all products in a single response. - Frontend: Handle sorting and searching client-side in the products table. - Duplicate validation: The frontend can use the complete product list for its UPC pre-check, while the database unique constraint remains the final authority. With approximately 120 products, pagination would add unnecessary complexity to the API and frontend. We can revisit pagination if the catalog grows to thousands of products or performance becomes a concern. Document this decision in README.md and DECISIONS.md.
- **Q-8** — The PDF requires only `upcCode`, `categoryCode`, and `subCategoryCode`, but `products.upc_description` is `NOT NULL` and the CSV load rejects an empty description. Is `upcDescription` required too?
  - **Proposed:** yes: required, non-empty after trimming, at most 255 characters (400 naming the field). Otherwise the API would have to store an empty name the load itself refuses.
  - **Answer:** upcDescription should be required on both create and update operations. - Validation: Must be a non-empty string after trimming whitespace. - Maximum length: 255 characters. - Error handling: Return HTTP 400 Bad Request with a clear message identifying upcDescription when validation fails. - Database: Keep the existing NOT NULL constraint. This keeps the API consistent with the database schema and CSV import validation, ensuring every product has a valid description to display. Although this adds one required field beyond the PDF's three, it avoids inconsistent data and unnecessary schema changes. Document this decision in README.md and DECISIONS.md.
- **Q-9** — `DELETE` removes the row for good, but `make load` re-inserts any CSV product missing from the catalog (BR-LOAD-001 is insert-or-skip by UPC), so a deleted product can come back on the next load. Accept that?
  - **Proposed:** yes: hard delete, and the README and BR-LOAD-001 say that deleting does not stop the CSV from recreating the product on a re-run. Soft delete or a tombstone table would add a column and a rule nobody asked for.
  - **Answer:** Keep DELETE /products/:id as a permanent hard delete. - Backend: Remove the product row permanently from the database. - CSV load: Preserve the existing insert-or-skip-by-UPC behavior (BR-LOAD-001). - Expected behavior: If a deleted product still exists in the official CSV source, running make load will recreate it. - Documentation: Clearly document this behavior in README.md and BR-LOAD-001. The CSV remains the official source of truth (BR-LOAD-002). This avoids introducing soft-delete logic, additional database tables, or migrations that would reopen the already completed HU-BE-01 scope.
## Acceptance criteria
- [ ] AC1: GET /products returns every product (ordered by id) with all contract fields; GET /products/:id returns one product.
- [ ] AC2: An unknown id answers 404 with a clear message on get, update, and delete; an id that is not a positive integer answers 400.
- [ ] AC3: Create or update without upcCode, categoryCode, or subCategoryCode (and without upcDescription, Q-8) answers 400 naming the field; a upcCode that is not 12 digits answers 400.
- [ ] AC4: Create, or update to an existing upcCode of another product, answers 409 and saves nothing; the unique index decides, so a concurrent duplicate also gets 409, never 500 (Q-4).
- [ ] AC5: An unknown categoryCode or subCategoryCode, or a SubCategory that does not belong to the Category, answers 400 and saves nothing.
- [ ] AC6: Audit fields are set by the server per Q-3 and dates are UTC ISO 8601 without milliseconds (BR-DATE-001); an update never changes dateAdded or addedBy and keeps `updatedDate` not earlier than `dateAdded`.
- [ ] AC7: GET /categories returns the Categories and GET /categories/:categoryCode/subcategories the SubCategories of one Category (404 for an unknown Category).
- [ ] AC8: Without a token every endpoint answers 401; a manager token reads (200) but gets 403 on POST, PUT, PATCH, and DELETE, with nothing written (BR-AUTH-001, BR-AUTH-002).
- [ ] AC9: An unexpected error answers the Q-5 shape and its detail is logged with the same errorId; 4xx responses keep their own shape.

## Technical plan
- `api/src/catalog/` already holds the `Category`, `SubCategory`, and `Product` entities (HU-BE-01); reuse them. A `product` has no Category column: the Category is reached through its SubCategory, so BR-CAT-003 holds by construction and the service only has to resolve both codes and compare.
- `api/src/products/`: module, controller (`@Roles('admin')` on every write route; GETs carry no `@Roles`, so any logged-in user reads), service, `ProductInput` DTOs with class-validator (the global `ValidationPipe({ whitelist: true })` in `AppModule` already applies), and a mapper from entity to the camelCase contract shape. The service reads `username` from the token claims (`AuthenticatedRequest.user`) for the audit fields.
- Dates: `Date` to `YYYY-MM-DDTHH:mm:ssZ` in one helper (`toIsoUtc`, milliseconds dropped); the clock is read once per write so `dateAdded` equals `updatedDate` on create.
- Duplicate UPC: catch PostgreSQL error `23505` on `UQ_products_upc_code` and map it to 409; do not rely on a read-then-write check. On update, the same catch covers a changed upcCode.
- `:id` is parsed with `ParseIntPipe`; a value outside the integer range is treated as not found, so PostgreSQL never raises an overflow error (500).
- `api/src/categories/`: read-only controller for `GET /categories` and `GET /categories/:categoryCode/subcategories`, ordered by code.
- `api/src/common/`: global exception filter (Q-5) that only handles non-HTTP errors and logs with Nest's `Logger` (no `console.log`); registered with `APP_FILTER`.
- Tests: unit specs for the mapper, the date helper, the DTO validation, and the service rules (404, 409 mapping, SubCategory-belongs-to-Category); e2e specs follow the `auth.e2e-spec.ts` pattern (throwaway database, explicit entities and migrations, because Vitest cannot load the `.ts` globs through `AppModule`, see PROGRESS known issue 3): `api/test/catalog-read.e2e-spec.ts` (categories, products read, 401, manager 200), `api/test/products-write.e2e-spec.ts` (create, update, delete, 400, 404, 409 including two parallel creates, manager 403 with the row unchanged), `api/test/errors.e2e-spec.ts` (forced failure gives the Q-5 shape).
- Docs in the same commits as the behavior: `docs/business-rules.md` (BR-CAT-001, 002, 003, BR-AUTH-002, BR-DATE-001 move from pending to enforced), README endpoint section and deviation list, DECISIONS entries for the answers.

## API contract
All endpoints require the token (HU-BE-03 contract); JSON is camelCase; dates are
UTC ISO 8601 strings (`2026-01-15T14:30:00Z`). Shapes follow the Proposed
defaults of the open questions.

**Product** (response shape):
`{ "id": 42, "upcCode": "778100434956", "upcDescription": "…", "categoryCode": "LAC", "subCategoryCode": "LAC-LEC", "dateAdded": "2026-01-19T13:52:50Z", "updatedDate": "2026-01-31T14:36:50Z", "addedBy": "mrivera", "modifiedBy": "kmartinez" }`

**ProductInput** (request body for create / update):
`{ "upcCode": "778100434956", "upcDescription": "…", "categoryCode": "LAC", "subCategoryCode": "LAC-LEC" }`
— `upcCode` (exactly 12 digits, kept as a string), `categoryCode`, `subCategoryCode` required; `upcDescription` required (Q-8, 1–255 characters after trimming); audit fields and any `token` field are ignored (Q-1, Q-3). `PATCH` accepts any subset of these fields, omitted fields keep their stored values, and the Category/SubCategory pair is validated against the resulting product state (sent values merged over stored ones). `PUT` and `POST` require all four fields; on `PATCH` a field may be omitted, but when `upcDescription` is sent it must still be non-empty after trimming (Q-8).

| Method | Path | Roles | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/categories` | admin, manager | 200 `[{ "code": "LAC", "name": "LAC" }]` | 401 |
| GET | `/categories/:categoryCode/subcategories` | admin, manager | 200 `[{ "code": "LAC-LEC", "name": "LAC-LEC", "categoryCode": "LAC" }]` | 401, 404 unknown category |
| GET | `/products` | admin, manager | 200 Product array, ordered by `id` | 401 |
| GET | `/products/:id` | admin, manager | 200 Product | 400 (id not a positive integer), 401, 404 |
| POST | `/products` | admin | 201 Product | 400, 401, 403, 409 |
| PUT | `/products/:id` | admin | 200 Product; changes only `updatedDate` and `modifiedBy` besides the input | 400, 401, 403, 404, 409 |
| PATCH | `/products/:id` | admin | 200 Product (partial body) | 400, 401, 403, 404, 409 |
| DELETE | `/products/:id` | admin | 204 (Q-2) | 401, 403, 404 |

Error bodies:
- 400 `{ "statusCode": 400, "message": ["upcCode should not be empty"], "error": "Bad Request" }`
  — also for a malformed id (`"id must be a positive integer"`), an unknown code
  (`"categoryCode XXX does not exist"`, `"subCategoryCode XXX does not exist"`),
  and when the SubCategory does not belong to the Category:
  `"subCategoryCode LAC-LEC does not belong to category BEB"`.
- 401 `{ "statusCode": 401, "message": "Unauthorized" }` and 403
  `{ "statusCode": 403, "message": "Forbidden resource" }` come from the HU-BE-03 guards.
- 404 `{ "statusCode": 404, "message": "Product 42 not found" }`; for the subcategories route `"Category XXX not found"`.
- 409 `{ "statusCode": 409, "message": "UPC code 778100434956 already exists" }` (Q-4)
- 500 `{ "statusCode": 500, "message": "Unexpected error", "errorId": "…" }` (Q-5)

## Task breakdown
```json tasks
[
  {
    "id": "F20",
    "story": "HU-BE-02",
    "layer": "api",
    "behavior": "Read-only category and subcategory endpoints per the contract, with 401 without a token and 404 for an unknown Category (AC7, AC8).",
    "verification": "make check-api && make db-up && npm run test:e2e -w api -- catalog-read",
    "depends_on": [
      "F31"
    ]
  },
  {
    "id": "F21",
    "story": "HU-BE-02",
    "layer": "api",
    "behavior": "Products read endpoints per the contract: list ordered by id and detail, 400 for a malformed id, 404 for an unknown id, UTC ISO 8601 dates without milliseconds, 401 without a token, 200 for a manager (AC1, AC2, AC6, AC8).",
    "verification": "make check-api && make db-up && npm run test:e2e -w api -- catalog-read",
    "depends_on": [
      "F20"
    ]
  },
  {
    "id": "F22",
    "story": "HU-BE-02",
    "layer": "api",
    "behavior": "Products write endpoints per the contract: create, update (PUT and PATCH), delete with 400 (required fields, UPC format, unknown or mismatched Category and SubCategory), 404, 409 on a duplicate UPC even under parallel creates, server-side audit fields, admin-only with 401 and 403 checks that leave the data unchanged (AC2-AC6, AC8).",
    "verification": "make check-api && make db-up && npm run test:e2e -w api -- products-write",
    "depends_on": [
      "F21"
    ]
  },
  {
    "id": "F23",
    "story": "HU-BE-02",
    "layer": "api",
    "behavior": "Global exception filter: an unexpected error answers the 500 shape of the contract with an errorId and logs the detail server-side under the same id; HTTP exceptions keep their own shape (AC9).",
    "verification": "make check-api && make db-up && npm run test:e2e -w api -- errors",
    "depends_on": [
      "F22"
    ]
  },
  {
    "id": "F28",
    "story": "HU-BE-02",
    "layer": "repo",
    "behavior": "README, business rules, and DECISIONS document the products and categories endpoints, the PDF deviations (token transport, delete method, audit fields, duplicate check, error detail), that a deleted product is recreated by the next make load if it is still in the CSV (README and BR-LOAD-001, Q-9), and that BR-CAT-001, BR-CAT-002, BR-CAT-003, BR-AUTH-002, and BR-DATE-001 are now enforced by the API.",
    "verification": "grep -q 'DELETE /products' README.md && grep -q 'subcategories' README.md && ! grep -q 'API pending (HU-02)' docs/business-rules.md && grep -q 'recreate' docs/business-rules.md && grep -q 'recreate' README.md && make doctor",
    "depends_on": [
      "F23"
    ]
  }
]
```
