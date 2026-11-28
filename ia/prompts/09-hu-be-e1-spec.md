# 09 — HU-BE-E1 automated tests (Jest) spec

Prompts by the developer, verbatim, in order. Appended every turn.

## Prompt 1

> Inspect the repository and review the existing implementation, architecture, testing infrastructure, and project conventions related to HU-E1 (Automated Tests).
>
> Start by creating the **specification file**, following the repository's existing Spec Driven Development workflow.
>
> The goal is to define automated unit test coverage for product business rules and authentication, including:
> - Required product fields.
> - UPC uniqueness.
> - Login and authentication.
> - Role-based permissions.
>
> Important considerations:
> - Use **Jest** as the testing framework, as explicitly required by the user story.
> - If Vitest is currently configured, evaluate and document the changes required to replace it with Jest.
> - Reuse existing project conventions and avoid unnecessary dependencies.
> - Identify existing functionality and tests to avoid duplication.
> - Respect previously established architectural decisions.
> - Define clear, verifiable acceptance criteria.
> - Include the expected test execution command and documentation requirements.
>
> For this phase, only inspect the repository and create the specification file. Do not implement tests, modify application code, or change dependencies yet.
>
> Once the specification is created, summarize the existing infrastructure, proposed changes, existing test coverage, and remaining gaps.
>
> Stop after completing the specification phase and wait for approval before implementation.

Story text pasted with it (verbatim, now in `specs/HU-BE-E1.md` under "Card (raw)"):

> HU-E1 Pruebas automatizadas. Como dueño del producto, quiero pruebas unitarias de las reglas de negocio de productos y de la autenticación, para reducir errores en cambios futuros. • Pruebas con Jest ejecutables con un comando documentado. • Cubren al menos campos obligatorios, UPC único, login y permisos por rol.

## Prompt 2

> log this sessions prompts in the /ai folder
>
> Show me the Q1

## Prompt 3

> (The developer pasted back the agent's own Q-1 summary, "Q-1: how much of api/ moves to Jest", with the question, the proposed default, the alternative, and "Answer: pending". No answer was written.)

## Prompt 4

> Show me the Q1

## Prompt 5

> A, replace it completely

## Prompt 6

> SHow me the Q2

## Prompt 7

> B, move the web to jest

## Prompt 8

> Show me the Q3

## Prompt 9

> A, as proposed

## Prompt 10

> Show me the Q4

## Prompt 11

> A, as proposed

## Prompt 12

> Show me the Q5

## Prompt 13

> A, as proposed

## Prompt 14

> I've accepted the spec file, start working on it
