# 07 — HU-FE-04 refinement

Prompts by the developer, verbatim, in order. Appended every turn.

## Prompt 1

> Start working in the spec:  HU-FE-04
>
> Record each prompt in the /ia folder

## Prompt 2

> Show me the questions starting by the Q1

## Prompt 3

(Answer to the Q-1 question, given through the question dialog.)

Keep the sentence (Recommended)No redirect. Keep the URL and display "You are not allowed to do this." with a "Back to products" link. Do not render the form or fetch the product. Update AC3 to match the existing HU-FE-02 behavior and keep the experience consistent with the API's 403 response.

## Prompt 4

(Answer to the Q-2 question, given through the question dialog.)

Yes, centralize (Recommended)Centralize the permission logic in canWrite(user) inside web/src/lib/permissions.ts. This keeps the admin-only rule consistent across the application, makes it easier to test, and avoids duplicating role comparisons. Add unit tests covering admin, manager, no user, and unexpected roles.

## Prompt 5

(Answer to the Q-3 question, given through the question dialog.)

Unit tests + browser run (Recommended)Avoid adding new dependencies just to test a few conditional UI elements. Use unit tests to verify canWrite(user) and perform a manual browser verification using manager@prueba.local. Document the results, including list columns, detail fields, absence of New/Edit/Delete controls, both write URLs, and a forged POST returning 403.

## Prompt 6

> I accepted the spec file, start with the intake

## Prompt 7

> Yes, start with F41

## Prompt 8

> Yes, start with F42

## Prompt 9

> Yes, start with F45

## Prompt 10

> Tool loaded.

## Prompt 11

> Open the pull request
