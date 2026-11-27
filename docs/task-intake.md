# Task Intake

## Two systems, two owners

- **The assessment PDF** holds the *demand*: user stories, acceptance
  criteria, Definition of Done, priorities (Must vs Extra). It is fixed.
- **`feature_list.json`** holds the *verifiable execution*: owned by the
  developer and their agent. It is a working surface, not a backlog mirror —
  stories enter it only when someone starts them. It defines the *what* and
  the *proof*; the *how* is produced by the session that executes it.

There is no external tracker: story keys (`HU-01` …) come from the PDF, and
`PROGRESS.md` + `feature_list.json` + `JOURNAL.md` are the board.

## Priority order

HU-01 → HU-03 → HU-02 → HU-04 (Must), then HU-E1 → HU-E2 → HU-E3 (Extra,
only after every Must story is `passing`). HU-03 comes before HU-02 because
the product endpoints are protected from the start.

## Planned path

Every user story goes through `docs/spec-driven.md`.

## Direct procedure (trivial or emergent work only)

1. **Definition of Ready:** the outcome must be translatable into an
   executable check; otherwise write a spec.
2. Branch: `make branch KEY=TD-1 SLUG=short-desc TYPE=fix|chore`.
3. Decompose into 1..N features (`id`, `story`, `layer`, `behavior`,
   `verification`, `depends_on`), split by layer: backend (`api`) first,
   frontend (`web`) depending on it, root-level (`repo`) for docs/tooling.
   The agent drafts; the developer approves.
4. **Intake commit first:** `chore(harness): intake TD-1 as F80`.
5. Execute under the session routine (`AGENTS.md`).
6. Close: `passing` + evidence, a `JOURNAL.md` entry with the key, merge to
   `main` per `docs/git-workflow.md`.

## Emergent work

Tech debt or a bug discovered mid-session is carded in `feature_list.json`
**immediately** with a `TD-<n>` key, so it is visible to the next session.
