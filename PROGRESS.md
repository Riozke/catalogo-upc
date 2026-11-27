# Project Progress

## Current status
- Phase: HU-BE-01 (catalog structure and initial CSV load) on branch `feature/HU-BE-01-initial-load`. Spec in progress.
- Passing: F14 (TypeORM setup), F11 (CSV parsing and row validation), F10 (schema migration), F12 (idempotent load command). `make load` loads 107 products, 5 categories, 17 subcategories, and the 2 seed users, and reports 12 rejected rows.
- Active feature: none.
- Local database runs on port 5433 through the git-ignored `.env`, which also holds the seed passwords (copied from `.env.example`).

## Blocked
- Nothing.

## Next steps
1. F13: README (migration and load commands, environment table rows for `SEED_ADMIN_PASSWORD` and `SEED_MANAGER_PASSWORD`).
2. Close the spec (`Status: done`), append the HU-BE-01 `JOURNAL.md` entry, run `docs/session-exit-checklist.md`, and merge the branch to `main` with `--no-ff`.
3. Then HU-BE-03 → HU-FE-03 → HU-BE-02 (`docs/task-intake.md`).
