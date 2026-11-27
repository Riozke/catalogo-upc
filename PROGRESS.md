# Project Progress

## Current status
- HU-BE-01 (catalog structure and initial CSV load) is complete: F10–F14 passing, spec `done`, JOURNAL entry written. The work is on `feature/HU-BE-01-initial-load`, not merged to `main` yet.
- Active feature: none.
- Local database runs on port 5433 through the git-ignored `.env`, which also holds the seed passwords (copied from `.env.example`).

## Blocked
- Nothing. The repo has no git remote yet; the public repository still has to be created and pushed.

## Next steps
1. Merge `feature/HU-BE-01-initial-load` into `main` with `--no-ff` (`docs/git-workflow.md`) and push once the remote exists.
2. HU-BE-03 (auth with JWT and roles): answer and accept `specs/HU-BE-03.md`, then `make spec-intake`. After it, HU-FE-03 → HU-BE-02 → HU-FE-02 → HU-BE-04 → HU-FE-04 (`docs/task-intake.md`).
