# Spec-Driven Development

> The in-repo flow that turns a user story from the assessment into executed,
> verified work — with an explicit **human gate** between the plan and the
> tasks. It is the planned path of `docs/task-intake.md` (trivial work may
> still be intaken directly per that doc).

## The flow

```
1. make spec-new KEY=HU-BE-01 [SLUG=…] → ensures branch feature/HU-BE-01-…
                                          + specs/HU-BE-01.md (Status: draft,
                                            Layer and Sibling prefilled)
2. Paste the story verbatim from the PDF under "## Card (raw)".
3. AGENT fills the plan: restated goal, scope, testable ACs, repo-aware
   technical plan, the API CONTRACT, task breakdown split by layer (JSON
   with executable verifications), and OPEN QUESTIONS with a Proposed
   default each. Status stays draft.
4. HUMAN answers each "Answer:" field (or "as proposed"), adjusts
   scope/plan freely, then flips  Status: draft → accepted.
5. make spec-intake SPEC=specs/HU-BE-01.md
   → refuses anything not "accepted" or with pending answers
   → inserts the tasks into feature_list.json (collision-checked vs
     feature_list ∪ JOURNAL), flips the spec to in-progress.
6. Normal sessions execute the tasks (WIP=1, verifications).
7. When all the spec's tasks pass: flip the spec to done, append the
   JOURNAL.md entry (reference the spec file), archive per the policy.
```

## Roles — who touches what

| Artifact | Agent | Human |
| --- | --- | --- |
| Plan sections (goal, scope, ACs, technical plan, tasks) | writes | edits freely |
| `Proposed:` defaults on open questions | writes | — |
| `Answer:` fields | **never** | writes |
| `Status: draft → accepted` | **never** | flips |
| `spec-intake` (accepted → tasks + in-progress) | runs | may run |
| `Status: in-progress → done` | flips (when all tasks pass) | — |

The two **never** cells are the point: the agent proposing a default and the
human confirming it is what makes "accept the plan" a real decision gate —
and what lets you defend every decision in the defense session.

## Status machine (enforced by spec-validate.sh + spec-intake.sh)

```
draft ──(human answers + accepts)──► accepted ──(make spec-intake)──► in-progress ──(all tasks passing)──► done
```

- `spec-validate` rejects: missing sections (including `## API contract`),
  leftover placeholders in angle brackets, questions without Proposed/Answer,
  any `_pending_` answer past draft, a tasks block that doesn't parse or has
  unfilled fields, a missing or wrong `Layer:` / `Sibling:` line, a task
  layer other than the card's layer or `repo`, and a `web` task that does
  not depend on a task of the backend sibling.
- `spec-intake` refuses: underscore files, non-`accepted` status, task ids
  colliding with `feature_list.json` ∪ `JOURNAL.md`.

## Cards: one per layer (HU-BE-nn / HU-FE-nn)

Each user story of the PDF is split into **two cards** that share the same
verbatim story:

| Card | Layer | Owns | Touches |
| --- | --- | --- | --- |
| `HU-BE-nn` | `api` | the `## API contract` and its implementation | only `api/` (+ root files) |
| `HU-FE-nn` | `web` | the UI built on that contract | only `web/` (+ root files) |

A story with no UI (HU-01) has only its backend card. Extras follow the same
pattern (`HU-BE-E2`, `HU-FE-E3`). Each card has its own spec, branch
(`feature/HU-BE-02-…`, `feature/HU-FE-02-…`), and `Refs:` trailer.

1. The backend card's `## API contract` is written first: endpoints, roles,
   request and response JSON (camelCase, UTC ISO 8601), error statuses and
   messages.
2. The backend card's tasks implement and test the contract; its branch is
   merged to `main` before the frontend card builds on it.
3. The frontend card names the backend card in `Sibling:`, lists the
   endpoints it consumes in its own `## API contract`, and **every `web`
   task depends on at least one task of the backend sibling** (enforced by
   `spec-validate`). The web app mirrors the contract's shapes in its API
   client types.
4. A contract change is a backend-card edit first, then the frontend card
   adapts — never a silent change on one side.

Task layers: `api` (backend card), `web` (frontend card), and `repo` for
root-level work (README, docs) inside either card. `scripts/layer-guard.sh`
(pre-commit) rejects any commit that stages files under both `api/` and
`web/`. Use `make check-api` / `make check-web` while working on a task.

## Conventions

- One spec per card: `specs/<KEY>.md` with `HU-BE-nn` / `HU-FE-nn` keys
  derived from the PDF stories (`HU-01` … `HU-04`, `HU-E1` … `HU-E3`).
  Emergent tech debt uses `TD-<n>`. Files starting with `_` are
  infrastructure (`_example.md` is a backend card, `_example-fe.md` its
  frontend sibling).
- Task id ranges per story keep ids readable (backend ids first, frontend
  ids after them in the same range): HU-01 → F10–F19, HU-02 → F20–F29,
  HU-03 → F30–F39, HU-04 → F40–F49, HU-E1 → F50–F59, HU-E2 → F60–F69,
  HU-E3 → F70–F79, TD-n → F80–F89. Always check
  `feature_list.json` **and** `JOURNAL.md` before picking one.
- Requirements that conflict with security or data integrity are raised as
  open questions, never silently "fixed" or silently implemented
  (`docs/assessment.md` lists them).
- Do not write JSX or generics with angle brackets outside HTML comments in a
  spec: the validator treats them as unfilled placeholders.
- A spec whose questions can't be answered yet stays `draft` — that is the
  NEEDS-INPUT state; nothing downstream can happen by construction.
