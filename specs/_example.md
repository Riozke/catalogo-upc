<!-- Golden worked example (backend card) for the spec-driven flow
     (docs/spec-driven.md). Fictional story, kept in the `accepted` shape so
     the validator has a full sample to check; the leading underscore keeps it
     out of spec-intake. Do not delete. Its frontend sibling is
     specs/_example-fe.md. The self-tests rely on: the "# SPEC PROJ-BE-101"
     heading, "Status: accepted", "Layer: api", exactly two api tasks
     (F9990, F9991), the "## API contract" heading, and the Q-1 answer line. -->

# SPEC PROJ-BE-101 — Bulk delete of products (backend)

Status: accepted
Story: PROJ-BE-101
Layer: api
Sibling: PROJ-FE-101

## Card (raw)
As a catalog administrator I want to delete many products at once instead of
one by one. The table should show the result per product.

## Restated goal
The API lets an admin delete several products in one request and reports the
result per product, so the frontend card can offer a bulk action with per-row
feedback.

## Scope
**In scope**
- A bulk delete endpoint, best-effort per id, admin-only.

**Out of scope**
- The table selection UI (sibling PROJ-FE-101).
- Bulk edits other than delete.

## Open questions
- **Q-1** — Is the bulk delete atomic (all-or-nothing) or best-effort per item?
  - **Proposed:** best-effort per item; each id gets its own result.
  - **Answer:** best-effort per item, as proposed.
- **Q-2** — Maximum ids per request?
  - **Proposed:** 100; more is a 400.
  - **Answer:** 100 is fine.

## Acceptance criteria
- [ ] AC1: Given N existing ids, When an admin calls the endpoint, Then each product is deleted and N results come back.
- [ ] AC2: Given a mix of existing and unknown ids, Then existing ones are deleted and unknown ones report not_found.
- [ ] AC3: More than 100 ids or an empty list answers 400.
- [ ] AC4: A manager token answers 403.

## Technical plan
Add the bulk endpoint to the products module: validate the id list (1 to
100), delete per id inside the service collecting per-id results (Q-1), and
reuse the admin role guard. Unit tests cover the mixed-result batch and the
cap; an e2e test covers 403 for a manager.

## API contract
`POST /products/bulk-delete` — role admin (manager: 403).
- Request: `{ "ids": [12, 13, 99] }` — 1 to 100 integers (400 otherwise).
- 200: `{ "results": [ { "id": 12, "status": "deleted" }, { "id": 99, "status": "not_found" } ] }`
  — one entry per requested id, in request order.
- 401 without a valid token; 403 for a manager.

## Task breakdown
```json tasks
[
  {
    "id": "F9990",
    "story": "PROJ-BE-101",
    "layer": "api",
    "behavior": "Bulk delete endpoint per the contract: best-effort per id with per-id results (AC1, AC2).",
    "verification": "make check-api",
    "depends_on": []
  },
  {
    "id": "F9991",
    "story": "PROJ-BE-101",
    "layer": "api",
    "behavior": "Bulk delete limits and roles: 400 outside 1-100 ids, 403 for a manager (AC3, AC4).",
    "verification": "make check-api",
    "depends_on": ["F9990"]
  }
]
```
