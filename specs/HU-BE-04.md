<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-BE-04.md`. -->

# SPEC HU-BE-04 — Read-only access for managers (backend)

Status: in-progress
Story: HU-BE-04
Layer: api
Sibling: HU-FE-04

## Card (raw)
HU-04 · Consulta de productos (rol manager)
Prioridad: Must. Valor de negocio: Permite a gerencia revisar el catálogo sin riesgo de modificarlo por error.

Como manager, quiero ver los productos del catálogo, para revisar la información sin riesgo de modificarla por error.

Criterios de aceptación
1. Dado que inicié sesión con el rol manager, cuando abro la pantalla de productos, entonces veo el listado con UpcDescription, UpcCode, Categoría, SubCategoría, fecha de alta y fecha de modificación.
2. Dado un producto existente, cuando consulto su detalle, entonces veo toda su información.
3. Dado que estoy en la pantalla de productos como manager, cuando reviso las opciones disponibles, entonces no veo las opciones de crear, editar ni eliminar.
4. Dado un usuario con rol manager, cuando intenta crear, editar o eliminar directamente en la API, entonces recibe un error 403.

Definition of Done
- Pantallas de listado y detalle accesibles con el rol manager.
- Los permisos por rol se aplican en la API, no solo en el Front.

Notas para el equipo técnico
- El manager usa los mismos endpoints de consulta (GET) que el admin.
- Stack obligatorio: Node.js con NestJS (API), ReactJS con Next.js (Front) y PostgreSQL.

## Restated goal
The API proves, in one place, that a manager can read the whole catalog and
can change nothing: list, detail, categories, and subcategories answer 200
with the same bodies an admin gets, and every product write answers 403
without touching data. HU-BE-02 already put `@Roles('admin')` on the four
write routes and already tests a manager 403 per route
(`products-write.e2e-spec.ts`) and a manager 200 per read
(`catalog-read.e2e-spec.ts`). So this card adds no endpoint and no guard; it
adds the checks those tests do not make (admin/manager parity, guard order,
a regression net for future routes) and the documentation. The read-only
screens are the sibling card HU-FE-04.

## Scope
**In scope**
- A role matrix e2e: every product and category route against `admin`,
  `manager`, and no token, from one table.
- Manager and admin read the same bodies (AC1, AC2 of the PDF).
- A manager write is refused before validation and lookup, and changes no data.
- A unit test that fails when a write route of `ProductsController` has no
  `@Roles('admin')`.
- Documentation of the role rule and its known limit (BR-AUTH-002, README).

**Out of scope**
- New endpoints, new guards, or any change under `api/src` other than tests
  (if a check below fails, that is a bug to card, not to fix silently here).
- The manager UI (sibling HU-FE-04).
- Re-checking the role against the database on every request (Q-2).

## Open questions
- **Q-1** — HU-BE-02 already tests a manager 403 on POST, PUT, PATCH, and DELETE and a manager 200 on every read. Is a separate role matrix still worth a card task?
  - **Proposed:** yes, but only for what is not covered yet: one table of routes by role (admin, manager, no token) that also compares the manager and admin read bodies, plus a metadata test that fails if a write route loses `@Roles('admin')`. It does not repeat the per-field validation cases of `products-write`.
  - **Answer:** Yes, only the gaps. It provides better coverage without duplicating existing tests.
    - F40: a role matrix covering admin, manager, and no token across routes; it also verifies that admin and manager receive equivalent read response bodies.
    - F43: a unit test ensuring every write route explicitly declares `@Roles('admin')`. This catches future regressions if someone adds a write endpoint without the proper authorization decorator.
    - Existing tests: keep relying on `products-write` for validation scenarios and existing authorization cases.

    The key benefit is that F43 protects against future authorization mistakes, not just current behavior.
- **Q-2** — The role is read from the token's `role` claim and never from the database, so a user whose role changes keeps the old role until the token expires (1 hour, HU-BE-03). Accept it?
  - **Proposed:** keep it stateless (no database read per request) and document the limit in BR-AUTH-002 and the README. Revoking tokens or re-reading the role would be a new card.
  - **Answer:** Keep stateless, document it. No need to query the database on every request. Accept that role changes will take effect once the current token expires (within 1 hour). Document this limitation in BR-AUTH-002 and the README. Any immediate role revocation can be handled as a separate future task.
- **Q-3** — The 403 body Nest produces has three fields (`statusCode`, `message`, `error: "Forbidden"`), while the HU-BE-04 draft contract listed two. Which is the contract?
  - **Proposed:** the contract lists the three fields Nest really sends, as HU-BE-03 did for the 401 body; the test asserts all three and the UI keeps showing `message`.
  - **Answer:** Three fields, as Nest sends. Keep the API contract aligned with Nest's actual 403 response: `statusCode`, `message`, and `error: "Forbidden"`. The test should assert all three fields, while the UI continues displaying only `message`. No need to introduce a custom exception filter or modify the API behavior.
- **Q-4** — Guards run before validation and lookup, so a manager sending an invalid body or an unknown id gets 403, never 400 or 404. Keep that order?
  - **Proposed:** yes. A manager learns nothing about which ids exist or what the validation rules are; the matrix asserts 403 for a manager on `PUT /products/999999` and on a body with no fields.
  - **Answer:** Yes, 403 first. Keep the current guard execution order. Authorization should happen before validation or resource lookup, so managers always receive a 403 when attempting write operations, regardless of whether the request body is invalid or the product ID exists. This also prevents exposing validation rules or resource existence to unauthorized users.
- **Q-5** — The PDF's delete link (`GET /products/:id/delete`) does not exist since HU-BE-02 Q-2. Should a manager get 403 on it?
  - **Proposed:** no special case. The route does not exist, so it answers 404 for every role and deletes nothing; the matrix asserts that for a manager so the PDF's literal route can never become a write path by accident.
  - **Answer:** No, 404 for every role. The route does not exist, so it should return 404 regardless of the user's role. There is no reason to introduce a special handler for managers. Keep DELETE as the only supported deletion method and include a test confirming that the legacy GET route cannot accidentally become a write operation.

## Acceptance criteria
- [ ] AC1: A `manager` token gets 200 on GET /products, GET /products/:id, GET /categories, and GET /categories/:categoryCode/subcategories, and each body equals the body an `admin` token gets.
- [ ] AC2: A `manager` token gets 403 with `Forbidden resource` on POST /products, PUT /products/:id, PATCH /products/:id, and DELETE /products/:id, and the product rows are identical afterwards.
- [ ] AC3: A manager write with an invalid body or an unknown id still answers 403 (guards run first, Q-4).
- [ ] AC4: With no token every route above answers 401, so 401 and 403 are never confused.
- [ ] AC5: `GET /products/:id/delete` answers 404 for a manager and deletes nothing (Q-5).
- [ ] AC6: A unit test fails when a POST, PUT, PATCH, or DELETE handler of `ProductsController` lacks `@Roles('admin')`.
- [ ] AC7: BR-AUTH-002 and the README state the manager rule, the stateless role limit (Q-2), and where it is tested.

## Technical plan
- `api/test/roles.e2e-spec.ts`: same throwaway-database setup as `products-write.e2e-spec.ts` (log in as both seed users, seed one product). A `ROUTES` table (method, path, body, expected status per role) drives `it.each`; read bodies are compared with `toEqual` between roles. After the write cases, count and read the rows to prove nothing changed.
- `api/src/products/products.roles.spec.ts`: reads the `ROLES_KEY` metadata from `ProductsController.prototype` for every handler whose HTTP method is not GET and expects `['admin']`; the same loop checks that the GET handlers carry none, so a read cannot be locked by accident.
- No file under `api/src` changes except that unit test. If a case fails, stop and raise it: that is a defect in HU-BE-02 or HU-BE-03.
- Mutation checks before closing F40 and F43: remove `@Roles('admin')` from one write route, and swap the guard order, each must fail a test.
- Docs: update BR-AUTH-002 (point to `roles.e2e-spec.ts`, add the stateless role limit) and add a short manager note to the README's roles section.

## API contract
No new endpoints: a manager uses the HU-BE-02 GET endpoints with the same
responses as an admin. Writes (`POST`, `PUT`, `PATCH`, `DELETE` on
`/products`) answer 403, whatever the body or id:

```json
{ "statusCode": 403, "message": "Forbidden resource", "error": "Forbidden" }
```

Without a valid token every route answers 401 (HU-BE-03 contract). The role
is read from the token's `role` claim and is valid until the token expires
(1 hour). The web app reads the same claim for display only.

## Task breakdown
```json tasks
[
  {
    "id": "F40",
    "story": "HU-BE-04",
    "layer": "api",
    "behavior": "A role matrix e2e proves that manager and admin read identical bodies, that every manager write answers 403 before validation and lookup and changes no data, that no token answers 401, and that the PDF delete link answers 404 (AC1-AC5).",
    "verification": "make check-api && make db-up && npm run test:e2e -w api -- roles",
    "depends_on": [
      "F22"
    ]
  },
  {
    "id": "F43",
    "story": "HU-BE-04",
    "layer": "api",
    "behavior": "A unit test fails when a write handler of ProductsController has no admin-only role, and when a read handler gets one (AC6).",
    "verification": "make check-api && npm run test -w api -- products.roles",
    "depends_on": [
      "F22"
    ]
  },
  {
    "id": "F44",
    "story": "HU-BE-04",
    "layer": "repo",
    "behavior": "BR-AUTH-002 and the README document the manager rule, the stateless role limit, and the tests that prove it (AC7).",
    "verification": "grep -q 'roles.e2e-spec' docs/business-rules.md && grep -qi 'manager' README.md && grep -qi 'token expires' docs/business-rules.md && make doctor",
    "depends_on": [
      "F40",
      "F43"
    ]
  }
]
```
