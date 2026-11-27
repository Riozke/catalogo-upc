<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-BE-04.md`. -->

# SPEC HU-BE-04 — Read-only access for managers (backend)

Status: draft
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
The API guarantees that a manager can read but never change the catalog:
list and detail answer 200, every product write answers 403. The read-only
screens are the sibling card HU-FE-04.

## Scope
**In scope**
- E2E proof that manager tokens read (200) and cannot write (403).

**Out of scope**
- New endpoints (managers use the HU-BE-02 GET endpoints).
- The manager UI (sibling HU-FE-04).

## Open questions
None — requirements were clear.

## Acceptance criteria
- [ ] AC1: A `manager` token gets 200 on GET /products and GET /products/:id.
- [ ] AC2: A `manager` token gets 403 on POST, PUT, PATCH, and DELETE of products.

## Technical plan
- `api/test/roles.e2e-spec.ts`: manager token → 403 on every write route; GETs → 200. The guards come from HU-BE-03.

## API contract
No new endpoints: a manager uses the HU-BE-02 GET endpoints with the same
responses. Writes (`POST`, `PUT`, `PATCH`, `DELETE` on `/products`) answer
403 `{ "statusCode": 403, "message": "Forbidden resource" }` (HU-BE-03 contract).
The web app reads the role from the token's `role` claim for display only.

## Task breakdown
```json tasks
[
  {
    "id": "F40",
    "story": "HU-BE-04",
    "layer": "api",
    "behavior": "The API refuses every product write from a manager token with 403 and serves list and detail with 200, per the contract (AC1, AC2, AC4).",
    "verification": "make db-up && npm run test:e2e -w api -- roles",
    "depends_on": [
      "F22"
    ]
  }
]
```
