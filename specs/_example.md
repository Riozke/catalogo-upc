<!-- Golden worked example for the spec-driven flow (docs/spec-driven.md).
     Fictional story, kept in the `accepted` shape so the validator has a full
     sample to check; the leading underscore keeps it out of spec-intake.
     Do not delete. The self-tests rely on: the "# SPEC PROJ-101" heading,
     "Status: accepted", exactly two tasks, and the Q-1 answer line. -->

# SPEC PROJ-101 — Bulk delete of products

Status: accepted
Story: PROJ-101

## Card (raw)
As a catalog administrator I want to delete many products at once instead of
one by one. The table should show the result per product.

## Restated goal
An admin can select multiple products in the products table and delete them
in one action, with per-row feedback about what succeeded. Value: removes a
repetitive manual task and its error surface.

## Scope
**In scope**
- Multi-select on the products table plus a "Delete selected" action.
- Per-row result feedback; failed rows stay selected.

**Out of scope**
- Bulk edits other than delete.
- A new bulk endpoint — the existing single-product delete is called per row.

## Open questions
- **Q-1** — Is the bulk delete atomic (all-or-nothing) or best-effort per item?
  - **Proposed:** best-effort per item, failed rows remain listed and selected.
  - **Answer:** best-effort per item, as proposed.
- **Q-2** — Maximum selection size per action?
  - **Proposed:** 100 rows; the action is disabled beyond that with a counter hint.
  - **Answer:** 100 is fine.

## Acceptance criteria
- [ ] AC1: Given N selected products, When "Delete selected" is confirmed,
      Then each product is deleted and the table shows N per-row results.
- [ ] AC2: Given a mix of existing and already-deleted products, Then the
      existing ones succeed and each 404 is reported on its row.
- [ ] AC3: With more than 100 rows selected the action is disabled.
- [ ] AC4: Only the admin role sees the action; a manager gets 403 from the API.

## Technical plan
Extend the products table in `web/src/app` with a selection model capped at
100 (Q-2). The action calls the existing delete endpoint per row (Q-1),
collecting per-row results into table state. The API role guard already
covers AC4. Unit tests cover the mixed-result batch and the cap.

## Task breakdown
```json tasks
[
  {
    "id": "F9990",
    "story": "PROJ-101",
    "behavior": "Bulk delete UI: multi-select with a 100-row cap and an action reporting per-row results (AC1-AC3).",
    "verification": "npm test",
    "depends_on": []
  },
  {
    "id": "F9991",
    "story": "PROJ-101",
    "behavior": "Role gating: the bulk action is hidden for managers and the API answers 403 (AC4).",
    "verification": "npm test",
    "depends_on": ["F9990"]
  }
]
```
