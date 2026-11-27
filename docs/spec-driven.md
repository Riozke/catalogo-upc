# Spec-Driven Development

> The in-repo flow that turns a user story from the assessment into executed,
> verified work — with an explicit **human gate** between the plan and the
> tasks. It is the planned path of `docs/task-intake.md` (trivial work may
> still be intaken directly per that doc).

## The flow

```
1. make spec-new KEY=HU-01 [SLUG=…]    → ensures branch feature/HU-01-…
                                          + specs/HU-01.md (Status: draft)
2. Paste the story verbatim from the PDF under "## Card (raw)".
3. AGENT fills the plan: restated goal, scope, testable ACs, repo-aware
   technical plan, the API CONTRACT, task breakdown split by layer (JSON
   with executable verifications), and OPEN QUESTIONS with a Proposed
   default each. Status stays draft.
4. HUMAN answers each "Answer:" field (or "as proposed"), adjusts
   scope/plan freely, then flips  Status: draft → accepted.
5. make spec-intake SPEC=specs/HU-01.md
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
  unfilled fields, a `layer` other than `api` / `web` / `repo`, and a `web`
  task that does not depend on an `api` task of the spec.
- `spec-intake` refuses: underscore files, non-`accepted` status, task ids
  colliding with `feature_list.json` ∪ `JOURNAL.md`.

## Layers: backend first, frontend on the contract

Every task has a `layer`, so work lands in small, single-layer commits:

| Layer | Touches | Typical verification |
| --- | --- | --- |
| `api` | only `api/` (+ root files) | `make check-api`, e2e for the endpoint |
| `web` | only `web/` (+ root files) | `make check-web` |
| `repo` | root only: README, docs, tooling | a `grep` / doctor check |

1. The spec's `## API contract` is written first: endpoints, roles, request
   and response JSON (camelCase, UTC ISO 8601), error statuses and messages.
2. `api` tasks implement the contract and prove it with tests; they are
   committed on their own (`feat(api): …`, `feat(products): …`).
3. `web` tasks build the UI against that contract and **must depend on at
   least one `api` task of the same spec** (enforced by `spec-validate`).
   The web app mirrors the contract's shapes in its API client types.
4. A contract change is a spec edit first, then an `api` task, then the
   `web` task that adapts — never a silent change on one side.

`scripts/layer-guard.sh` (pre-commit) rejects any commit that stages files
under both `api/` and `web/`.

## Conventions

- One spec per story: `specs/<KEY>.md` with keys from the PDF (`HU-01` …
  `HU-04`, `HU-E1` … `HU-E3`). Emergent tech debt uses `TD-<n>`.
  Files starting with `_` are infrastructure.
- Task id ranges per story keep ids readable: HU-01 → F10–F19, HU-02 →
  F20–F29, HU-03 → F30–F39, HU-04 → F40–F49, HU-E1 → F50–F59,
  HU-E2 → F60–F69, HU-E3 → F70–F79, TD-n → F80–F89. Always check
  `feature_list.json` **and** `JOURNAL.md` before picking one.
- Requirements that conflict with security or data integrity are raised as
  open questions, never silently "fixed" or silently implemented
  (`docs/assessment.md` lists them).
- Do not write JSX or generics with angle brackets outside HTML comments in a
  spec: the validator treats them as unfilled placeholders.
- A spec whose questions can't be answered yet stays `draft` — that is the
  NEEDS-INPUT state; nothing downstream can happen by construction.
