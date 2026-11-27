<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-FE-02.md`. -->

# SPEC HU-FE-02 — Product management screens (frontend)

Status: draft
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
An admin manages products end to end from the web app: a table with every
product, a detail view, a create/edit form with Category → SubCategory lists
and field validation, and delete with confirmation — all built on the
contract of the sibling card HU-BE-02.

## Scope
**In scope**
- Products table, detail page, create/edit form, delete with confirmation.
- Client-side required-field validation and clear messages for 400/404/409.

**Out of scope**
- The endpoints and their rules (sibling HU-BE-02).
- Manager-specific rendering (HU-FE-04) and the dependent selector polish (HU-FE-E3).

## Open questions
None — requirements were clear.
API-level decisions (token transport, delete method, audit fields, duplicate check, error detail) are open questions in HU-BE-02.

## Acceptance criteria
- [ ] AC1: Given a session, When I open the products screen, Then a table shows every product with UpcDescription, UpcCode, Category, SubCategory, date added, and date modified.
- [ ] AC2: Given an existing product, When I open its detail, Then I see all its fields.
- [ ] AC3: Given an unknown id, Then the detail, edit, and delete flows show a clear not-found message.
- [ ] AC4: Given the form without upcCode, categoryCode, or subCategoryCode, Then it is not submitted and the field is flagged; a 400 from the API is shown on the field.
- [ ] AC5: Given an existing upcCode, Then I am told the code already exists (409 from the API, plus an optional quick pre-check on the loaded list).
- [ ] AC6: Category and SubCategory are picked from lists of existing values; the SubCategory list belongs to the chosen Category.
- [ ] AC7: After saving I see a confirmation and the updated list; audit fields are shown read-only.
- [ ] AC8: Deleting asks for confirmation and the product disappears from the list.

## Technical plan
- `web/src/lib/api/types.ts`: Product, ProductInput, Category, SubCategory types mirroring the HU-BE-02 contract; `web/src/lib/api/products.ts` and `categories.ts` client functions.
- `web/src/app/products/`: list page, `[id]` detail page, `new` and `[id]/edit` form pages; shared form under `web/src/components/`.
- Delete: a button with a confirmation dialog calling the delete endpoint.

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
    "id": "F24",
    "story": "HU-FE-02",
    "layer": "web",
    "behavior": "Products table built on GET /products: all products with description, UPC, category, subcategory, date added, date modified (AC1).",
    "verification": "make check-web",
    "depends_on": [
      "F21",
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
    "behavior": "Create and edit form: required-field validation, Category and SubCategory lists from the category endpoints, 400/404/409 messages, confirmation and refreshed list on save (AC4-AC7).",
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
    "behavior": "Delete from the table with a confirmation dialog; the product disappears on success (AC8).",
    "verification": "make check-web",
    "depends_on": [
      "F22",
      "F24"
    ]
  }
]
```
