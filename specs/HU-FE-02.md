<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-FE-02.md`. -->

# SPEC HU-FE-02 — Product management screens (frontend)

Status: in-progress
Story: HU-FE-02
Layer: web
Sibling: HU-BE-02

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
A signed-in user sees the whole catalog in a table; an admin also creates,
edits, and deletes products from screens built on the HU-BE-02 contract. The
form picks Category and SubCategory from the API lists, flags required fields
before sending, and shows the API's 400, 404, and 409 messages in plain words.
Four PDF mechanics were already overridden by the answered HU-BE-02 questions
and this card follows them: the token travels in `Authorization: Bearer`
(AC9), delete is a button calling `DELETE /products/:id` (AC8), the four audit
fields are shown read-only and never sent (AC7), and a 500 shows only
"Unexpected error" plus its `errorId` (AC10). The remaining UI choices are the
open questions below.

## Scope
**In scope**
- Products table, detail page, create/edit form, delete with confirmation.
- Client-side required-field validation and clear messages for 400/404/409.
- Client-side search and sort of the table (HU-BE-02 Q-7: no pagination).
- Create / edit / delete controls shown to admins only (the API enforces it).

**Out of scope**
- The endpoints and their rules (sibling HU-BE-02).
- Manager-specific rendering (HU-FE-04) and the dependent selector polish (HU-FE-E3).

## Open questions
API-level decisions (token transport, delete method, audit fields, duplicate
check, error detail, PUT/PATCH, pagination) were answered in HU-BE-02 and are
not reopened here.

- **Q-1** — How are detail, create, and edit reached: separate pages or a dialog over the list?
  - **Proposed:** separate routes: `/products` (table), `/products/[id]` (detail), `/products/new`, `/products/[id]/edit`. Each has a URL, so a 404 for an unknown id and a browser refresh behave naturally, and each task F24–F27 maps to one page.
  - **Answer:** Separate pages (Recommended). Use dedicated routes for each screen: /products — Product list. /products/[id] — Product details. /products/new — Create product. /products/[id]/edit — Edit product. Each screen should have its own URL and support direct navigation and browser refresh. This provides cleaner routing, makes the application easier to maintain, and allows each requirement (F24–F27) to map naturally to a dedicated page. It also makes handling invalid product IDs and 404 responses straightforward.
- **Q-2** — Who sees the write controls (New, Edit, Delete) in this card? HU-FE-04 owns the manager experience.
  - **Proposed:** read the role from the session and render the three controls only for `admin`; a manager still sees the table and the detail. The API stays the real gate (403), and the 403 message from `ApiError` is shown if a write is ever attempted. HU-FE-04 only adds its own checks on top.
  - **Answer:** The frontend should read the authenticated user's role from the session and display write controls accordingly. - Admin: Can see and use New, Edit, and Delete controls. - Manager: Can view the product table and product details, but cannot see write controls. - Backend: Remains the source of truth for authorization and must return 403 Forbidden if a manager attempts a write operation. - Error handling: Display the API's authorization error if a write is rejected. This provides a cleaner user experience while maintaining proper security boundaries. HU-FE-04 can extend the manager experience with its own authorization checks. Document this decision in README.md and DECISIONS.md.
- **Q-3** — The PDF asks the UI to pre-check the UPC against the full list before submitting. Do it, and how on edit?
  - **Proposed:** yes, as a UX hint only: on create, the form compares the typed UPC with the list it loaded; on edit, it ignores the product being edited. The 409 from the API remains the authority and is shown on the `upcCode` field.
  - **Answer:** Implement the UPC pre-check as a client-side validation to provide immediate feedback. - Create: Compare the entered upcCode against the complete product list and warn if a duplicate exists. - Edit: Perform the same check, but exclude the product currently being edited from the comparison. - Backend: The database unique constraint and API 409 Conflict response remain the final authority. - Error handling: If the API returns 409, display the error directly on the upcCode field. This follows the PDF's fast-warning requirement while avoiding false duplicate warnings when editing an existing product.
- **Q-4** — Delete confirmation: native `window.confirm` or an in-page dialog?
  - **Proposed:** an in-page confirmation (the HTML `dialog` element) naming the product, with Cancel and Delete buttons, shown from the table and from the detail page. It is styled consistently, accessible, and does not block browser automation the way native dialogs do.
  - **Answer:** Use an HTML dialog element for delete confirmation, displaying the product's UPC and description. The dialog should provide: - Cancel: Closes the dialog without deleting anything. - Delete: Confirms the action and calls DELETE /products/:id. Use the same confirmation component from both the product table and product detail page. This provides a consistent, accessible user experience and avoids blocking browser automation and tests.
- **Q-5** — How are the UTC ISO 8601 dates shown?
  - **Proposed:** in UTC, as `2026-01-19 13:52 UTC`, so the screen matches the API and the PDF's UTC rule regardless of the browser's time zone.
  - **Answer:** Display all audit dates consistently in UTC across the product table, detail page, and forms. - Format: YYYY-MM-DD HH:mm UTC. - Timezone: Always UTC, regardless of the browser's local timezone. - Forms: Display audit dates as read-only values using the same format. - Consistency: Preserve the original UTC timestamps from the API without converting them to local time. This ensures deterministic behavior, consistency across users and environments, and alignment with the API contract and PDF requirements.
- **Q-6** — The web app has no test runner; `make check-web` is lint + typecheck + build. How are F24–F27 verified?
  - **Proposed:** add Vitest to `web/` (the same runner as the API) for the pure logic only: required-field validation, the UPC pre-check, API error to message mapping, and date formatting; wire it into `make check-web`. Screens are checked by the build plus a browser run recorded as evidence. Adding a runner is a harness change, so it needs your yes.
  - **Answer:** Add Vitest to web/ and integrate it into make check-web. Automated tests should cover: - Form validation: Required fields, trimming, and maximum description length. - UPC pre-check: Duplicate detection, including excluding the current product during edits. - Error mapping: Correct handling of API errors, especially 400, 403, 404, and 409. - Date formatting: UTC formatting regardless of the browser's timezone. For F24–F27, verify the actual screens through a recorded browser run, covering navigation, CRUD operations, permissions, and delete confirmation. Keep lint, typecheck, and build as part of make check-web, adding Vitest to the same verification workflow. This provides automated coverage for business logic without introducing an unnecessarily complex frontend testing framework.
- **Q-7** — Where does a signed-in user land, and how do they reach the products?
  - **Proposed:** `/` redirects a signed-in user to `/products`, and the session header gets a "Products" link. The placeholder home page goes away.
  - **Answer:** After signing in, users should be redirected directly to the products list. - Root route (/): Redirect authenticated users to /products. - Navigation: Add a Products link to the session header. - Home page: Remove the placeholder home page since it no longer serves a purpose. - Session handling: Unauthenticated users should still be redirected to the login page. This provides a straightforward user experience, reduces unnecessary navigation, and makes the product catalog the main entry point of the application.
- **Q-8** — The form's description field: the PDF requires only three fields, but HU-BE-02 Q-8 made `upcDescription` required (1–255 characters after trimming). Mirror the API limits in the form?
  - **Proposed:** yes: required, trimmed, at most 255 characters, `upcCode` exactly 12 digits (kept as text), with the message shown under each field, matching the API wording so client and server never disagree.
  - **Answer:** The frontend should enforce the same validation rules as the backend to provide immediate feedback and keep both contracts consistent. - upcDescription: Required, trimmed, maximum 255 characters. - upcCode: Required, exactly 12 digits, stored and handled as a string to preserve leading zeros. - categoryCode: Required. - subCategoryCode: Required. - Error messages: Display validation errors directly below the corresponding fields, using wording consistent with the API. The backend remains the final validation authority, but the frontend should catch invalid input before submission whenever possible. This improves the user experience and avoids unnecessary API requests.

## Acceptance criteria
- [ ] AC1: Given a session, When I open the products screen, Then a table shows every product with UpcDescription, UpcCode, Category, SubCategory, date added, and date modified.
- [ ] AC2: Given an existing product, When I open its detail, Then I see all its fields.
- [ ] AC3: Given an unknown id, Then the detail, edit, and delete flows show a clear not-found message.
- [ ] AC4: Given the form without upcCode, upcDescription, categoryCode, or subCategoryCode, Then it is not submitted and each missing field is flagged by name; a 400 from the API is shown too.
- [ ] AC5: Given an existing upcCode, Then I am told the code already exists (409 from the API, plus an optional quick pre-check on the loaded list).
- [ ] AC6: Category and SubCategory are picked from lists of existing values; the SubCategory list belongs to the chosen Category.
- [ ] AC7: After saving I see a confirmation and the updated list; audit fields are shown read-only.
- [ ] AC8: Deleting asks for confirmation and the product disappears from the list.
- [ ] AC9: Every request carries the token only in `Authorization: Bearer`; no request body contains a `token` or audit field (HU-BE-02 Q-1, Q-3).
- [ ] AC10: An unexpected error shows "Unexpected error" with its `errorId`, never technical detail (HU-BE-02 Q-5); a 403 shows the forbidden message.
- [ ] AC11: Admins see New, Edit, and Delete; managers see only the table and the detail; dates show as `YYYY-MM-DD HH:mm UTC`; `/` sends a signed-in user to `/products` (Q-2, Q-5, Q-7).

## Technical plan
- `web/src/lib/api/types.ts`: `Product`, `ProductInput`, `Category`, `SubCategory` mirroring the HU-BE-02 contract. `web/src/lib/api/products.ts` and `categories.ts`: thin functions over the existing `apiFetch` (`web/src/lib/api/client.ts`), which already sends the Bearer token, drops the session on 401, and raises `ApiError` with the 403 message. `apiFetch` must also handle `204 No Content` (it parses JSON today) and expose the `errorId` of a 500.
- `web/src/app/products/`: `page.tsx` (table with search and sort), `[id]/page.tsx` (detail), `new/page.tsx`, `[id]/edit/page.tsx`; every page wrapped in `AuthGate`. The shared form and the delete dialog live in `web/src/components/`. Write controls render only for `admin` (Q-2).
- Form: Category list from `GET /categories`; choosing one loads `GET /categories/:code/subcategories` and resets the SubCategory. Validation is a pure function (`web/src/lib/product-validation.ts`) shared by the form and its tests, with the same rules as the API (Q-8). Audit fields render read-only on edit and detail and are never sent. A 400, 404, or 409 maps to a message next to the form; success redirects to the list with a confirmation.
- Delete: button, `dialog` confirmation, `DELETE /products/:id`, then the row leaves the list; a 404 shows the not-found message.
- Hard rules carried from HU-FE-03: no `dangerouslySetInnerHTML`, no `process.env` outside `web/src/config.ts`, no `console.log`.
- `web/src/lib/format-date.ts`: UTC display of the ISO strings (Q-5).

## API contract
Consumes the contract in `specs/HU-BE-02.md`:
- `GET /products`, `GET /products/:id` — table and detail.
- `POST /products`, `PUT /products/:id` — form (ProductInput body); handles 400, 404, 409.
- `DELETE /products/:id` — delete with confirmation; handles 404.
- `GET /categories`, `GET /categories/:categoryCode/subcategories` — form lists.
- Auth per HU-BE-03 (Bearer token; 401 returns to login).

## Task breakdown
```json tasks
[
  {
    "id": "F29",
    "story": "HU-FE-02",
    "layer": "web",
    "behavior": "Vitest in web/ wired into make check-web, with tested pure logic: product form validation (required fields, trimming, 255-character description, 12-digit UPC), UPC duplicate pre-check that excludes the edited product, API error to message mapping (400, 403, 404, 409, 500 with errorId), and UTC date formatting independent of the browser time zone (AC4, AC5, AC10, Q-3, Q-5, Q-6, Q-8).",
    "verification": "make check-web",
    "depends_on": [
      "F21",
      "F32"
    ]
  },
  {
    "id": "F24",
    "story": "HU-FE-02",
    "layer": "web",
    "behavior": "Products table built on GET /products: all products with description, UPC, category, subcategory, date added and date modified in UTC, client-side search and sort, root route redirecting to /products and a Products link in the session header, write controls only for admin (AC1, Q-2, Q-5, Q-7).",
    "verification": "make check-web",
    "depends_on": [
      "F21",
      "F29",
      "F32"
    ]
  },
  {
    "id": "F25",
    "story": "HU-FE-02",
    "layer": "web",
    "behavior": "Product detail page built on GET /products/:id, with a clear not-found message on 404 (AC2, AC3).",
    "verification": "make check-web",
    "depends_on": [
      "F21",
      "F24"
    ]
  },
  {
    "id": "F26",
    "story": "HU-FE-02",
    "layer": "web",
    "behavior": "Create and edit pages: required-field validation mirroring the API, Category and SubCategory lists from the category endpoints, UPC pre-check, 400/403/404/409 messages on the form, read-only audit fields never sent, confirmation and refreshed list on save (AC4-AC7, AC9, AC10).",
    "verification": "make check-web",
    "depends_on": [
      "F20",
      "F22",
      "F25"
    ]
  },
  {
    "id": "F27",
    "story": "HU-FE-02",
    "layer": "web",
    "behavior": "Delete from the table and the detail page through one shared dialog element showing the UPC and description; DELETE /products/:id on confirm, the product disappears on success, 404 and 403 messages shown (AC8, Q-4).",
    "verification": "make check-web",
    "depends_on": [
      "F22",
      "F24"
    ]
  },
  {
    "id": "F39",
    "story": "HU-FE-02",
    "layer": "repo",
    "behavior": "README and DECISIONS record the HU-FE-02 decisions (separate routes, role-based write controls with the API as authority, UPC pre-check as a hint, dialog-based delete confirmation, UTC date display, Vitest for pure logic, landing on /products, form rules mirroring the API) and the browser-run evidence.",
    "verification": "grep -q 'products/new' README.md && grep -q 'HU-FE-02' DECISIONS.md && make doctor",
    "depends_on": [
      "F27"
    ]
  }
]
```
