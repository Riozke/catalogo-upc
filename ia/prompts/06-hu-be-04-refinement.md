# 06 — HU-BE-04 refinement

Prompts by the developer, verbatim, in order. Appended every turn.

## Prompt 1

> Continue with the refinment of the card: HU-BE-04
>
> Log each promp in the /ia folder

## Prompt 2

> Show me the questions starting by Q1

## Prompt 3

(Answer to the Q-1 question, given through the question dialog.)

It provides better coverage without duplicating existing tests.- F40: A role matrix covering admin, manager, and no token across routes. Also verifies that admin and manager receive equivalent read response bodies.- F43: A unit test ensuring every write route explicitly declares @Roles('admin'). This catches future regressions if someone adds a write endpoint without the proper authorization decorator.- Existing tests: Keep relying on products-write for validation scenarios and existing authorization cases.The key benefit is that F43 protects against future authorization mistakes, not just current behavior.

## Prompt 4

(Answer to the Q-2 question, given through the question dialog.)

Keep stateless, document it (Recommended)No need to query the database on every request. Accept that role changes will take effect once the current token expires (within 1 hour). Document this limitation in BR-AUTH-002 and the README. Any immediate role revocation can be handled as a separate future task.

## Prompt 5

(Answer to the Q-3 question, given through the question dialog.)

Three fields, as Nest sends (Recommended)Keep the API contract aligned with Nest's actual 403 response: statusCode, message, and error: "Forbidden". The test should assert all three fields, while the UI continues displaying only message. No need to introduce a custom exception filter or modify the API behavior.

## Prompt 6

(Answer to the Q-4 question, given through the question dialog.)

Yes, 403 first (Recommended)Keep the current guard execution order. Authorization should happen before validation or resource lookup, so managers always receive a 403 when attempting write operations, regardless of whether the request body is invalid or the product ID exists. This also prevents exposing validation rules or resource existence to unauthorized users.

## Prompt 7

(Answer to the Q-5 question, given through the question dialog.)

No, 404 for every role (Recommended)The route does not exist, so it should return 404 regardless of the user's role. There is no reason to introduce a special handler for managers. Keep DELETE as the only supported deletion method and include a test confirming that the legacy GET route cannot accidentally become a write operation.

## Prompt 8

> Spec accepted, run the intake

## Prompt 9

> Start with F40

## Prompt 10

> Yes, start with F43

## Prompt 11

> Yes, start with F44

## Prompt 12

> Open the pull request into main
