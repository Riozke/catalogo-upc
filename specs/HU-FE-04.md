<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-FE-04.md`. -->

# SPEC HU-FE-04 — Read-only product screens for managers (frontend)

Status: draft
Story: HU-FE-04
Layer: web
Sibling: HU-BE-04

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
A manager logs in and sees the same product list and detail as an admin,
with no create, edit, or delete controls and no way to reach the form pages —
built on the contract of the sibling card HU-BE-04.

## Scope
**In scope**
- Role-aware rendering of the products list and detail.
- Route protection for the create and edit pages.

**Out of scope**
- Enforcing permissions (the API does it — sibling HU-BE-04).

## Open questions
None — requirements were clear.

## Acceptance criteria
- [ ] AC1: Given a `manager` session, Then the list shows UpcDescription, UpcCode, Category, SubCategory, date added, and date modified, and the detail shows all fields.
- [ ] AC2: No create, edit, or delete controls are rendered for a manager.
- [ ] AC3: Navigating directly to the create or edit pages as a manager redirects to the list.

## Technical plan
- `web/src/lib/session.ts`: expose the role decoded from the token (display only).
- `web/src/app/products/`: render action controls only for `admin`; guard the `new` and `[id]/edit` pages.

## API contract
Consumes `specs/HU-BE-04.md` (and the HU-BE-02 GET endpoints): managers read
with the same responses; writes would answer 403, so the UI never offers them.
The role comes from the token's `role` claim (HU-BE-03 contract).

## Task breakdown
```json tasks
[
  {
    "id": "F41",
    "story": "HU-FE-04",
    "layer": "web",
    "behavior": "Managers see list and detail without create, edit, or delete controls (AC1-AC3).",
    "verification": "make check-web",
    "depends_on": [
      "F40",
      "F26",
      "F27"
    ]
  },
  {
    "id": "F42",
    "story": "HU-FE-04",
    "layer": "web",
    "behavior": "Direct navigation to the create or edit pages as a manager redirects to the list (AC3).",
    "verification": "make check-web",
    "depends_on": [
      "F40",
      "F41"
    ]
  }
]
```
