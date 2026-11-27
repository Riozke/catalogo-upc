# Plan 02 — Development harness

Goal: make the repo a closed-loop system so each AI session knows what the
project is, how to start it, what comes next, and when something is done.

- `AGENTS.md` router + `CLAUDE.md` pointer.
- `feature_list.json` (WIP=1, executable verifications) + `PROGRESS.md`,
  `DECISIONS.md`, `JOURNAL.md`, `STARTUP.md`.
- Spec flow: `specs/_template.md`, `make spec-new` → human answers and
  accepts → `make spec-intake`.
- `scripts/doctor.sh` + harness self-tests; `make check` as the done gate.
- Git hooks: commitlint, registration guard, `Refs: <story>` trailer.
- Story keys from the PDF (`HU-01` …); `main` as the only base branch.
- One draft spec per Must story (`specs/HU-01.md` … `specs/HU-04.md`).
