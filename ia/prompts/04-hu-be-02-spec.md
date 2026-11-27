# 04 — HU-BE-02 spec refinement (products API)

Prompts by the developer, verbatim, in order.

## Prompt 1

Start with the refinment of this card: HU-BE-02

## Prompt 2

log the ia prompts and start with the Q1

## Prompt 3

(Answer to the Q-1 question, given through the question dialog.)

I choose 1. Bearer everywhere (Recommended).Use Authorization: Bearer for all HTTP methods (GET, POST, PUT, PATCH, and DELETE). The request body should contain only product fields, and any token field sent in the body should be ignored.This keeps authentication consistent across HU-BE-02 and HU-FE-03, allows a single global JwtAuthGuard, and avoids exposing tokens in request body logs.Document this API contract decision in README.md and DECISIONS.md.

## Prompt 4

Continue with the Q2

## Prompt 5

(Answer to the Q-2 question, given through the question dialog.)

Expose DELETE /products/:id returning 204 No Content. The frontend should trigger it from a delete button after displaying a confirmation dialog.Do not expose GET /products/:id/delete.This follows RESTful HTTP semantics and prevents unintended deletions caused by link prefetching, crawlers, or cross-site requests. HU-FE-02 F27 already assumes a button-based deletion flow, so this keeps the frontend and backend contracts aligned.Document this decision in README.md and DECISIONS.md.

## Prompt 6

Show me the q3

## Prompt 7

(Answer to the Q-3 question, given through the question dialog.)

The backend should be the source of truth for all audit fields.- Create: Set dateAdded and updatedDate to the current UTC timestamp, and addedBy and modifiedBy to the username extracted from the JWT.- Update: Only update updatedDate and modifiedBy, using the current UTC timestamp and authenticated username.- Frontend: Display audit fields as read-only.- API: Ignore client-supplied audit fields rather than rejecting the request.This prevents users from forging audit history, impersonating other users, or backdating changes. It also ensures consistent audit behavior regardless of which client consumes the API.Document this decision in README.md and DECISIONS.md

## Prompt 8

Continue with the Q4

## Prompt 9

(Answer to the Q-4 question, given through the question dialog.)

The database unique constraint UQ_products_upc_code should be the single source of truth for UPC uniqueness.- Backend: Catch PostgreSQL error 23505 and return HTTP 409 Conflict with a message such as UPC code … already exists.- Frontend: It may still pre-check the currently loaded product list to provide immediate feedback, but this check is only a UX improvement, not a guarantee.- Database: Keep the unique index as the final authority, ensuring duplicate UPCs are prevented even when multiple requests arrive concurrently.This avoids race conditions and prevents database errors from surfacing as misleading HTTP 500 responses.Document this decision in README.md and DECISIONS.md.

## Prompt 10

Continue with the Q5

## Prompt 11

(Answer to the Q-5 question, given through the question dialog.)

The API should never expose internal technical details in unexpected error responses.- Response: Return { statusCode: 500, message: "Unexpected error", errorId }.- Backend logging: Log the full technical details, including stack traces, SQL errors, and internal context, associated with the same errorId.- Support: Use the errorId to locate the corresponding server-side logs and investigate the issue.This provides support with the information needed to troubleshoot errors without exposing sensitive implementation details, database structure, or internal infrastructure to API consumers.Document this decision in README.md and DECISIONS.md.

## Prompt 12

Continue with the Q6

## Prompt 13

(Answer to the Q-6 question, given through the question dialog.)

Expose both update methods:- PUT /products/:id: Replaces the editable product data. All editable fields (upcDescription, upcCode, categoryCode, and subCategoryCode) are required and validated.- PATCH /products/:id: Allows partial updates. Only the provided fields are updated, while omitted fields retain their existing values.For PATCH, the backend must also validate the Category/SubCategory combination against the resulting product state, including values already stored in the database.This supports both interpretations of the PDF while providing clear semantics for full and partial updates.Document this decision in README.md and DECISIONS.md.

## Prompt 14

Continue with the Q7

## Prompt 15

(Answer to the Q-7 question, given through the question dialog.)

GET /products should return the complete product catalog, ordered by id.- Backend: Return all products in a single response.- Frontend: Handle sorting and searching client-side in the products table.- Duplicate validation: The frontend can use the complete product list for its UPC pre-check, while the database unique constraint remains the final authority.With approximately 120 products, pagination would add unnecessary complexity to the API and frontend.We can revisit pagination if the catalog grows to thousands of products or performance becomes a concern.Document this decision in README.md and DECISIONS.md.

## Prompt 16

Continue with the Q8

## Prompt 17

(Answer to the Q-8 question, given through the question dialog.)

upcDescription should be required on both create and update operations.- Validation: Must be a non-empty string after trimming whitespace.- Maximum length: 255 characters.- Error handling: Return HTTP 400 Bad Request with a clear message identifying upcDescription when validation fails.- Database: Keep the existing NOT NULL constraint.This keeps the API consistent with the database schema and CSV import validation, ensuring every product has a valid description to display.Although this adds one required field beyond the PDF's three, it avoids inconsistent data and unnecessary schema changes.Document this decision in README.md and DECISIONS.md.

## Prompt 18

Continue with the Q9

## Prompt 19

(Answer to the Q-9 question, given through the question dialog.)

Keep DELETE /products/:id as a permanent hard delete.- Backend: Remove the product row permanently from the database.- CSV load: Preserve the existing insert-or-skip-by-UPC behavior (BR-LOAD-001).- Expected behavior: If a deleted product still exists in the official CSV source, running make load will recreate it.- Documentation: Clearly document this behavior in README.md and BR-LOAD-001.The CSV remains the official source of truth (BR-LOAD-002).This avoids introducing soft-delete logic, additional database tables, or migrations that would reopen the already completed HU-BE-01 scope.

## Prompt 20

I accepted the spec, run the intake and start F20

## Prompt 21

Stat with f21

## Prompt 22

Continue with F22

## Prompt 23

Continue with F23

## Prompt 24

Continue with the nex step

## Prompt 25

Yes, open the pull request into main
