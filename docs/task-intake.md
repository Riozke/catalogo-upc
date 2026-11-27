# Task Intake

## Two systems, two owners

- **The assessment PDF** holds the *demand*: user stories, acceptance
  criteria, Definition of Done, priorities (Must vs Extra). It is fixed.
- **`feature_list.json`** holds the *verifiable execution*: owned by the
  developer and their agent. It is a working surface, not a backlog mirror —
  stories enter it only when someone starts them. It defines the *what* and
  the *proof*; the *how* is produced by the session that executes it.

There is no external tracker: each PDF story (`HU-01` …) becomes a backend
card `HU-BE-nn` and, when it has UI, a frontend card `HU-FE-nn`
(`docs/spec-driven.md` → "Cards"). Card keys, specs, and
`PROGRESS.md` + `feature_list.json` + `JOURNAL.md` are the board.

## Priority order

HU-BE-01 → HU-BE-03 → HU-FE-03 → HU-BE-02 → HU-FE-02 → HU-BE-04 →
HU-FE-04 (Must), then the HU-E1 … HU-E3 cards (Extra, only after every Must
card is `passing`). Auth comes before products because the product endpoints
are protected from the start; each backend card lands before its frontend
sibling.

## Planned path

Every card goes through `docs/spec-driven.md`.

## Direct procedure (trivial or emergent work only)

1. **Definition of Ready:** the outcome must be translatable into an
   executable check; otherwise write a spec.
2. Branch: `make branch KEY=TD-1 SLUG=short-desc TYPE=fix|chore`.
3. Decompose into 1..N features (`id`, `story` = card key, `layer`,
   `behavior`, `verification`, `depends_on`), one layer per card. The agent
   drafts; the developer approves.
4. **Intake commit first:** `chore(harness): intake TD-1 as F80`.
5. Execute under the session routine (`AGENTS.md`).
6. Close: `passing` + evidence, a `JOURNAL.md` entry with the key, merge to
   `main` per `docs/git-workflow.md`.

## Emergent work

Tech debt or a bug discovered mid-session is carded in `feature_list.json`
**immediately** with a `TD-<n>` key, so it is visible to the next session.
