<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-FE-04.md`. -->

# SPEC HU-FE-04 — Read-only product screens for managers (frontend)

Status: in-progress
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
A manager logs in and sees the same product list and detail as an admin, with
no create, edit, or delete controls and no usable form page, built on the
contract of the sibling card HU-BE-04. HU-FE-02 already renders the write
controls only for `admin` and guards the `new` and `edit` pages with
`AdminOnly`, so this card does not rebuild that: it turns the scattered
`role === "admin"` checks into one tested rule, settles what a manager sees on a
write URL, and proves the manager experience end to end in a browser, which
HU-FE-02 did not do (a forged 403 was never exercised).

## Scope
**In scope**
- One pure permission rule in `web/src/lib/permissions.ts` (`canWrite`), used by
  the list, the detail page, and `AdminOnly`, replacing the four inline
  `user?.role === "admin"` comparisons, with unit tests.
- The behavior of a manager on `/products/new` and `/products/[id]/edit` (Q-1).
- A browser run as `manager` against the live API: list, detail, no controls,
  both write URLs, and a forged write that the API answers with 403.
- README and `DECISIONS.md` entries for the manager experience.

**Out of scope**
- Enforcing permissions: the API does it (sibling HU-BE-04, merged).
- New endpoints, new screens, or a role badge beyond the "(manager)" the header
  already shows.
- Re-reading the role from the database: the role is the token claim and a
  change waits up to one hour (HU-BE-04 Q-2).
- Component or end-to-end browser tests (Q-3).

## Open questions
- **Q-1** — The draft AC3 said a manager on a write URL "redirects to the list", but HU-FE-02 Q-2 shipped `AdminOnly`, which keeps the URL and shows "You are not allowed to do this." with a "Back to products" link. Which behavior is the contract?
  - **Proposed:** keep the HU-FE-02 behavior and reword AC3 to match: no redirect, the forbidden sentence and the link, and the form is never rendered or loaded. A silent redirect hides why the page is not available, and the sentence is the same one the API's 403 produces. The PDF's AC3 only asks that the options are not visible, which AC2 covers.
  - **Answer:** Keep the sentence. No redirect. Keep the URL and display "You are not allowed to do this." with a "Back to products" link. Do not render the form or fetch the product. Update AC3 to match the existing HU-FE-02 behavior and keep the experience consistent with the API's 403 response.
- **Q-2** — The admin check is repeated inline in `products/page.tsx` (twice), `products/[id]/page.tsx` (twice), and `admin-only.tsx`. Centralize it?
  - **Proposed:** yes, as `canWrite(user)` in `web/src/lib/permissions.ts`: true only for a user whose role is `admin`; false for `manager`, for no user, and for any role the token decoder did not accept. The pure function gets unit tests, and a grep in the verification fails if an inline comparison comes back. A future role then changes one function, not five places.
  - **Answer:** Yes, centralize. Centralize the permission logic in `canWrite(user)` inside `web/src/lib/permissions.ts`. This keeps the admin-only rule consistent across the application, makes it easier to test, and avoids duplicating role comparisons. Add unit tests covering admin, manager, no user, and unexpected roles.
- **Q-3** — The web app only has Vitest for pure logic (HU-FE-02 decision), so no test renders the manager's screens. How is AC1 and AC2 proved?
  - **Proposed:** no new test dependency. The pure rule is unit tested (F41, F42) and the rendering is proved by a browser run as the seeded manager (`manager@prueba.local`), recorded in the close-out: list columns, detail fields, no New / Edit / Delete, both write URLs, and a forged `POST /products` from the page's console answering the API's 403. Adding `@testing-library/react` and jsdom would cost a dependency and a test environment for two conditionals; revisit if the UI grows more role logic.
  - **Answer:** Unit tests plus a browser run. Avoid adding new dependencies just to test a few conditional UI elements. Use unit tests to verify `canWrite(user)` and perform a manual browser verification using `manager@prueba.local`. Document the results, including list columns, detail fields, absence of New / Edit / Delete controls, both write URLs, and a forged POST returning 403.

## Acceptance criteria
- [ ] AC1: Given a `manager` session, the list shows UpcDescription, UpcCode, Category, SubCategory, date added, and date modified, and the detail shows every field of the product.
- [ ] AC2: No New, Edit, or Delete control (and no empty actions column) is rendered for a manager on the list or the detail page.
- [ ] AC3: Navigating directly to `/products/new` or `/products/[id]/edit` as a manager shows the forbidden sentence and a link back to the list; the form is not rendered and no product is fetched (Q-1).
- [ ] AC4: One function, `canWrite`, decides whether write controls and write screens are available: true only for `admin`, and no component compares the role to `"admin"` itself (Q-2).
- [ ] AC5: A write the API rejects with 403 (for example a stale `admin` token after a demotion) shows the forbidden sentence, never the raw body.
- [ ] AC6: The README and `DECISIONS.md` describe the manager experience and the browser run that proved it (Q-3).

## Technical plan
- `web/src/lib/permissions.ts`: `canWrite(user: SessionUser | null): boolean` (Q-2). `web/src/lib/permissions.test.ts`: admin true; manager, null, and a user typed with an unexpected role false.
- `web/src/app/products/page.tsx` and `web/src/app/products/[id]/page.tsx`: replace `user?.role === "admin"` with `canWrite(user)`; the actions column header, cells, and the empty-state `colSpan` follow the same value.
- `web/src/components/admin-only.tsx`: use `canWrite`; keep the sentence and link (Q-1). The `new` and `edit` pages already wrap their content in it, and the edit page loads the product inside the wrapped component, so a manager triggers no fetch (checked in F42).
- 403 handling already lives in `describeError` (`web/src/lib/api/errors.ts`) and is unit tested; F41 only confirms the form and the delete dialog show it.
- Browser run (F45): log in as the seeded manager, record what is visible on `/products` and `/products/[id]`, open both write URLs, and send a forged write with the stored token from the console to see the 403 body; then log in as the seeded admin once to show the controls are still there. Delete nothing and leave the catalog at its loaded count.
- Docs (F45): README screens section (manager column of the routes table, the write-URL behavior) and a `DECISIONS.md` entry for Q-1 to Q-3.

## API contract
Consumes `specs/HU-BE-04.md` (and the HU-BE-02 GET endpoints): a manager reads
with the same responses as an admin (`GET /products`, `GET /products/:id`,
`GET /categories`, `GET /categories/:categoryCode/subcategories`). A write
(`POST`, `PUT`, `PATCH`, `DELETE` on `/products`) answers 403 whatever the body
or id, so the UI never offers one:

```json
{ "statusCode": 403, "message": "Forbidden resource", "error": "Forbidden" }
```

The UI shows its own fixed sentence for any 403, not the body's `message`
(`describeError`). The role comes from the token's `role` claim (HU-BE-03
contract), read for display only and valid until the token expires (1 hour).

## Task breakdown
```json tasks
[
  {
    "id": "F41",
    "story": "HU-FE-04",
    "layer": "web",
    "behavior": "A single canWrite rule, unit tested, drives every write control: managers see the list and the detail with every field and no New, Edit, or Delete (AC1, AC2, AC4, AC5).",
    "verification": "make check-web && ! grep -rnE 'role ?={2,3} ?\"admin\"' web/src/app web/src/components",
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
    "behavior": "AdminOnly uses canWrite: a manager on the create or edit URL gets the forbidden sentence and a link to the list, with the form not rendered and no product fetched (AC3, AC4, Q-1).",
    "verification": "make check-web && grep -q canWrite web/src/components/admin-only.tsx",
    "depends_on": [
      "F40",
      "F41"
    ]
  },
  {
    "id": "F45",
    "story": "HU-FE-04",
    "layer": "repo",
    "behavior": "README and DECISIONS record the manager experience (read-only screens, write URLs, canWrite, no component tests) and the browser run as manager that proved it (AC6, Q-1, Q-2, Q-3).",
    "verification": "grep -q 'HU-FE-04' DECISIONS.md && grep -q 'canWrite' README.md && make doctor",
    "depends_on": [
      "F42"
    ]
  }
]
```
