<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-FE-E3.md`. -->

# SPEC HU-FE-E3 — Dependent Category → SubCategory selection (frontend)

Status: in-progress
Story: HU-FE-E3
Layer: web
Sibling: HU-BE-02

## Card (raw)
HU-E3
Selección
dependiente
Categoría →
SubCategoría
Como administrador del catálogo, quiero
que al elegir una Categoría solo se muestren
sus SubCategorías, para evitar errores de
clasificación.
• Al cambiar la Categoría se recargan las
SubCategorías y se limpia la selección anterior.

## Restated goal
When an admin picks a Category in the product form, the SubCategory select shows
only that Category's SubCategories and forgets any SubCategory chosen before, so
a product cannot end up in a pair that does not exist. HU-FE-02 already shipped
the cascade (`onCategoryChange` in `web/src/components/product-form.tsx`) on top
of `GET /categories/:categoryCode/subcategories`, and the API rejects a mismatched
pair with a 400 (HU-BE-02). This card closes what HU-FE-02 left open (its spec
deferred the "dependent selector polish" here): a request-ordering race that could
show another Category's SubCategories, and the absence of any test of the
cascade. There is no backend work, so the sibling is only the contract it consumes.

## Scope
**In scope**
- A "latest wins" guard so only the answer for the Category currently selected can
  fill the SubCategory list, including the initial load on the edit page.
- The reset rule extracted into a pure function and unit tested.
- A browser run as `admin` proving the cascade against the live API.
- README and `DECISIONS.md` entries.

**Out of scope**
- API changes: the endpoint and the pair validation (400) already exist.
- Component rendering tests and new test dependencies (same stance as HU-FE-04 Q-3).
- Filtering the product list by Category or SubCategory.

## Open questions
- **Q-1** — When the admin changes the Category while editing an existing product, the old SubCategory is cleared and the form needs a new one before it can be saved. Is that the intended result, or should the old value be kept when it still belongs to the new Category?
  - **Proposed:** always clear, as the card says ("se limpia la selección anterior"). A SubCategory code belongs to exactly one Category, so a kept value could never be valid anyway.
  - **Answer:** As proposed — always clear the SubCategory when the Category changes, in both create and edit. A SubCategory belongs to exactly one Category, so a kept value could never be valid, and it matches the card ("se limpia la selección anterior"). Re-selecting the same Category is not a change and must not clear the SubCategory (the native select does not fire `onChange` for it).
- **Q-2** — The race is proved by a unit test of the ordering guard and a browser run, not by rendering the component. Acceptable?
  - **Proposed:** yes. The guard is a pure function; a component test would need jsdom and Testing Library for one conditional.
  - **Answer:** As proposed — unit-test the pure ordering guard and prove the wiring with a browser run; no jsdom or Testing Library. The browser run must actually reproduce the race, not just switch categories: delay the first `GET /categories/:code/subcategories` response (for example Playwright `page.route` on the first Category's request, fulfilled about 1.5 s later), switch to a second Category immediately, and assert that after the delayed response arrives the SubCategory list still shows only the second Category's codes and the selection is empty. Record the steps and the result as the task's evidence.

## Acceptance criteria
- [ ] AC1: Given the form with no Category, the SubCategory select is disabled and says "Select a category first".
- [ ] AC2: Given a Category is chosen, the SubCategory select lists only the SubCategories returned for that Category.
- [ ] AC3: Given a SubCategory is selected, when the Category changes (to another one or to empty), then the SubCategory value and its error are cleared and the list is replaced (Q-1).
- [ ] AC3b: Given a Category and a SubCategory are selected, when the same Category is selected again, then nothing changes: the SubCategory value and the list are kept (Q-1).
- [ ] AC4: Given two Category changes in quick succession, when the first answer arrives after the second (reproduced with a delayed first response), then it is ignored, the list holds only the second Category's codes, and the selection is empty.
- [ ] AC5: Given the edit page, when another Category is chosen before the initial SubCategory list arrives, then the initial answer does not overwrite the new list.
- [ ] AC6: A failed SubCategory request for a Category the user already left does not show an error.
- [ ] AC7: Saving a mismatched pair is still refused by the API with a 400 (HU-BE-02, unchanged).

## Technical plan
- `web/src/lib/category-cascade.ts`: `withCategory(values, code)` sets the Category and clears the SubCategory; `createLatestGuard()` returns `begin()` (a ticket that reports whether it is still the newest) and `cancel()` (unmount).
- `web/src/components/product-form.tsx`: `onCategoryChange` and the initial-load effect take a ticket and apply the result only if it is current; an unmount effect cancels. A ref holds the guard.
- `web/src/lib/category-cascade.test.ts`: reset rule, ordering, cancel, and a slow-A/fast-B scenario with timers.
- Browser run (F86 evidence, Q-2): as `admin`, open `/products/new`, delay the first Category's `GET /categories/:code/subcategories` response by about 1.5 s (Playwright `page.route`), switch to a second Category immediately, wait for the delayed response, and assert the list holds only the second Category's codes and the selection is empty; open an edit page and change the Category; confirm a mismatched forged `PUT` returns 400.
- Docs: README (form behavior) and a `DECISIONS.md` entry for Q-1 and Q-2.

## API contract
Consumes `specs/HU-BE-02.md`, unchanged:
- `GET /categories` → `[{ code, name }]`.
- `GET /categories/:categoryCode/subcategories` → `[{ code, name }]` for that Category only; 404 for an unknown Category.
- `POST`/`PUT`/`PATCH /products` → 400 `subCategoryCode X does not belong to category Y` for a mismatched pair.

## Task breakdown
```json tasks
[
  {
    "id": "F86",
    "story": "HU-FE-E3",
    "layer": "web",
    "behavior": "The Category change clears the SubCategory and ignores stale SubCategory answers, with the rule and the ordering guard unit tested (AC1 to AC6).",
    "verification": "make check-web && grep -q 'createLatestGuard' web/src/components/product-form.tsx && test -f web/src/lib/category-cascade.test.ts",
    "depends_on": [
      "F20"
    ]
  },
  {
    "id": "F87",
    "story": "HU-FE-E3",
    "layer": "repo",
    "behavior": "README and DECISIONS document the dependent selector and the browser run that proved it (AC7, Q-1, Q-2).",
    "verification": "grep -qi 'HU-FE-E3' DECISIONS.md && grep -qi 'subcategor' README.md && make check",
    "depends_on": [
      "F86"
    ]
  }
]
```
