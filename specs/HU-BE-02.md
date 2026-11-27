<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-BE-02.md`. -->

# SPEC HU-BE-02 — Product management API (backend)

Status: draft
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
Category), sets the audit fields, and is protected by HU-BE-03. Several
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
  - **Proposed:** `Authorization: Bearer` for every method; the body carries only product fields. One guard, one transport, no token in body logs.
  - **Answer:** _pending_
- **Q-2** — Delete via `GET /products/:id/delete` from a table link: GETs can be triggered by link prefetching or cross-site requests. Keep it?
  - **Proposed:** `DELETE /products/:id`, called from a button after a confirmation dialog.
  - **Answer:** _pending_
- **Q-3** — The form sends `DateAdded`, `AddedBy`, `UpdatedDate`, `ModifiedBy`, so the client can forge the audit trail. Keep it?
  - **Proposed:** the server sets them: dates from its UTC clock, users from the token. The form shows them read-only.
  - **Answer:** _pending_
- **Q-4** — Duplicate UPC check: the web app downloads the full list and checks before submitting. This races with concurrent writes. Keep it?
  - **Proposed:** the database unique constraint is the authority and the API answers **409 Conflict** with a clear message; the form may additionally do a quick pre-check against the list it already loaded, as a UX hint only.
  - **Answer:** _pending_
- **Q-5** — Unexpected errors return the full technical message and detail (stack traces, SQL) to the client. Keep it?
  - **Proposed:** a global exception filter returns `{ statusCode, message: "Unexpected error", errorId }` and logs the full detail server-side with the same `errorId`, so support can still find it fast.
  - **Answer:** _pending_
- **Q-6** — Update semantics: PUT, PATCH, or both?
  - **Proposed:** `PUT /products/:id` with the full editable payload (upcDescription, upcCode, categoryCode, subCategoryCode), plus `PATCH` as an alias with the same validation for partial edits.
  - **Answer:** _pending_
- **Q-7** — The list has ~120 rows. Pagination?
  - **Proposed:** no pagination (the story asks for "all products"); client-side sort and search in the table.
  - **Answer:** _pending_

## Acceptance criteria
- [ ] AC1: GET /products returns every product with all contract fields; GET /products/:id returns one product.
- [ ] AC2: An unknown id answers 404 with a clear message on get, update, and delete.
- [ ] AC3: Create or update without upcCode, categoryCode, or subCategoryCode answers 400 naming the field.
- [ ] AC4: Create with an existing upcCode answers 409 and saves nothing (Q-4).
- [ ] AC5: A SubCategory that does not belong to the Category answers 400.
- [ ] AC6: Audit fields are set per Q-3; dates are UTC ISO 8601.
- [ ] AC7: The category endpoints return the existing Categories and the SubCategories of one Category.
- [ ] AC8: Writes require the admin role; the token transport follows Q-1; unexpected errors follow Q-5.

## Technical plan
- `api/src/products/`: module, controller, service, DTOs (create/update) with validation; mapping between entity and the camelCase contract shape; unit tests for validation, 404, duplicate UPC, SubCategory-belongs-to-Category.
- `api/src/categories/`: read-only controller for `GET /categories` and `GET /categories/:categoryCode/subcategories`.
- `api/src/common/`: global exception filter (Q-5), ISO 8601 date serialization.
- E2E: `api/test/products-read.e2e-spec.ts` and `api/test/products-write.e2e-spec.ts` against the docker-compose database.
- Update `docs/business-rules.md` (BR-CAT-001…004, BR-DATE-001).

## API contract
All endpoints require the token (HU-BE-03 contract); JSON is camelCase; dates are
UTC ISO 8601 strings (`2026-01-15T14:30:00Z`). Shapes follow the Proposed
defaults of the open questions.

**Product** (response shape):
`{ "id": 42, "upcCode": "778100434956", "upcDescription": "…", "categoryCode": "LAC", "subCategoryCode": "LAC-LEC", "dateAdded": "2026-01-19T13:52:50Z", "updatedDate": "2026-01-31T14:36:50Z", "addedBy": "mrivera", "modifiedBy": "kmartinez" }`

**ProductInput** (request body for create / update):
`{ "upcCode": "778100434956", "upcDescription": "…", "categoryCode": "LAC", "subCategoryCode": "LAC-LEC" }`
— `upcCode` (12 digits), `categoryCode`, `subCategoryCode` required; audit fields are set by the server (Q-3).

| Method | Path | Roles | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/categories` | admin, manager | 200 `[{ "code": "LAC", "name": "LAC" }]` | 401 |
| GET | `/categories/:categoryCode/subcategories` | admin, manager | 200 `[{ "code": "LAC-LEC", "name": "LAC-LEC", "categoryCode": "LAC" }]` | 401, 404 unknown category |
| GET | `/products` | admin, manager | 200 Product array | 401 |
| GET | `/products/:id` | admin, manager | 200 Product | 401, 404 |
| POST | `/products` | admin | 201 Product | 400, 401, 403, 409 |
| PUT | `/products/:id` | admin | 200 Product | 400, 401, 403, 404, 409 |
| PATCH | `/products/:id` | admin | 200 Product (partial body) | 400, 401, 403, 404, 409 |
| DELETE | `/products/:id` | admin | 204 (Q-2) | 401, 403, 404 |

Error bodies:
- 400 `{ "statusCode": 400, "message": ["upcCode should not be empty"], "error": "Bad Request" }`
  — also when the SubCategory does not belong to the Category:
  `"subCategoryCode LAC-LEC does not belong to category BEB"`.
- 404 `{ "statusCode": 404, "message": "Product 42 not found" }`
- 409 `{ "statusCode": 409, "message": "UPC code 778100434956 already exists" }` (Q-4)
- 500 `{ "statusCode": 500, "message": "Unexpected error", "errorId": "…" }` (Q-5)

## Task breakdown
```json tasks
[
  {
    "id": "F20",
    "story": "HU-BE-02",
    "layer": "api",
    "behavior": "Read-only category and subcategory endpoints per the contract (AC6).",
    "verification": "make check-api",
    "depends_on": [
      "F31"
    ]
  },
  {
    "id": "F21",
    "story": "HU-BE-02",
    "layer": "api",
    "behavior": "Products read endpoints per the contract: list and detail, 404 for unknown ids, UTC ISO 8601 dates (AC1-AC3).",
    "verification": "make check-api && make db-up && npm run test:e2e -w api -- products-read",
    "depends_on": [
      "F20"
    ]
  },
  {
    "id": "F22",
    "story": "HU-BE-02",
    "layer": "api",
    "behavior": "Products write endpoints per the contract: create, update, delete with 400 (required fields, SubCategory/Category mismatch), 404, 409 duplicate UPC, server-side audit fields, admin-only (AC3-AC7, AC9).",
    "verification": "make check-api && make db-up && npm run test:e2e -w api -- products-write",
    "depends_on": [
      "F21"
    ]
  },
  {
    "id": "F23",
    "story": "HU-BE-02",
    "layer": "api",
    "behavior": "Global error handling per the contract's 500 shape (Q-5) (AC9).",
    "verification": "make check-api",
    "depends_on": [
      "F22"
    ]
  }
]
```
