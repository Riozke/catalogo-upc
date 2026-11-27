<!-- Golden worked example (frontend card) for the spec-driven flow
     (docs/spec-driven.md). Sibling of specs/_example.md. Do not delete.
     The self-tests rely on: "Layer: web", "Sibling: PROJ-BE-101", and the
     web task depending on exactly ["F9990"]. -->

# SPEC PROJ-FE-101 — Bulk delete of products (frontend)

Status: accepted
Story: PROJ-FE-101
Layer: web
Sibling: PROJ-BE-101

## Card (raw)
As a catalog administrator I want to delete many products at once instead of
one by one. The table should show the result per product.

## Restated goal
An admin selects several rows in the products table and deletes them in one
action, seeing the result on each row. Managers never see the action.

## Scope
**In scope**
- Multi-select on the products table and a "Delete selected" action.

**Out of scope**
- The endpoint itself (sibling PROJ-BE-101).

## Open questions
None — requirements were clear.

## Acceptance criteria
- [ ] AC1: Given N selected rows, When "Delete selected" is confirmed, Then each row shows its result from the API.
- [ ] AC2: With more than 100 rows selected the action is disabled.
- [ ] AC3: A manager does not see the selection or the action.

## Technical plan
Add a selection model to the products table in `web/src/app`, capped at 100,
calling the bulk endpoint through the API client and mapping each result to
its row. Hide the controls when the session role is not admin.

## API contract
Consumes `POST /products/bulk-delete` from specs/_example.md (PROJ-BE-101):
request `{ "ids": [...] }`, response `{ "results": [ { "id", "status" } ] }`
with status `deleted` or `not_found`; 403 for a manager.

## Task breakdown
```json tasks
[
  {
    "id": "F9992",
    "story": "PROJ-FE-101",
    "layer": "web",
    "behavior": "Bulk delete UI: multi-select with a 100-row cap, hidden for managers, rendering per-row results from the contract (AC1-AC3).",
    "verification": "make check-web",
    "depends_on": ["F9990"]
  }
]
```
