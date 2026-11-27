<!-- SPEC TEMPLATE — spec-driven development flow (docs/spec-driven.md).
     Copy via `make spec-new KEY=<KEY>`. Files starting with `_` are
     ignored by the validator glob and refused by spec-intake.
     Every `## ` section is REQUIRED — scripts/spec-validate.sh checks them.
     AGENT: fill everything EXCEPT the `Answer:` fields and the Status line —
     those belong to the human. -->

# SPEC <KEY> — <Story title>

Status: draft
Story: <KEY>

<!-- Status machine: draft → accepted (human) → in-progress (spec-intake) → done.
     Only the HUMAN flips draft→accepted, after answering the questions. -->

## Card (raw)
<Paste the user story verbatim from the assessment PDF — story, acceptance criteria, Definition of Done, technical notes. Nothing lost.>

## Restated goal
<One paragraph, plain language: outcome + why. No implementation.>

## Scope
**In scope**
- <bullet>

**Out of scope**
- <bullet — what this story deliberately does NOT cover>

## Open questions
<Product/business decisions the agent cannot make. The agent proposes a
 default; ONLY the human writes the Answer. If none are needed, write
 exactly: "None — requirements were clear.">
- **Q-1** — <the decision needed, as a question>
  - **Proposed:** <the default the agent would proceed with>
  - **Answer:** _pending_

## Acceptance criteria
<Testable statements — they become the tasks' verifications below.>
- [ ] AC1: <Given … When … Then …>

## Technical plan
<Repo-aware plan: files/modules to touch, contracts, schema/migrations,
 tests. Cite real paths — this repo is readable.>

## API contract
<The interface between the backend and frontend tasks — written BEFORE any
 code. For each endpoint: method + path, roles, request body / query, success
 response (status + JSON shape, camelCase, UTC ISO 8601 dates), and error
 responses (status + message). If the story has no HTTP surface, say so and
 describe the command / output contract instead.>

## Task breakdown
<The features that spec-intake will insert into feature_list.json once this
 spec is accepted. Use the next free F## ids (check feature_list.json AND
 JOURNAL.md). Each verification must be executable.
 Split by layer: "api" tasks touch only api/ and implement the contract;
 "web" tasks touch only web/, depend on the api task(s) whose contract they
 consume, and implement the UI; "repo" tasks are root-level (README, docs).
 One task ≈ one small commit (the layer guard rejects api/ + web/ together).>

```json tasks
[
  {
    "id": "<F##>",
    "story": "<KEY>",
    "layer": "<api | web | repo>",
    "behavior": "<observable behavior, maps to an AC>",
    "verification": "<executable command that exits 0>",
    "depends_on": []
  }
]
```
