# Project Progress

## Current status
- Phase: HU-BE-01 (catalog structure and initial CSV load) on branch `feature/HU-BE-01-initial-load`. Spec accepted and in progress.
- Passing: F14 (TypeORM setup), F11 (CSV parsing and row validation), F10 (schema migration, 19 e2e checks).
- Active feature: none.
- Local database runs on port 5433 through the git-ignored `.env` (port 5432 is taken by another project's container).

## Blocked
- Nothing.

## Next steps
1. Activate F12: the idempotent load command (`product_import_rows` upserted by line, insert-or-skip on UPC, seed users from `SEED_ADMIN_PASSWORD` / `SEED_MANAGER_PASSWORD` with bcrypt, summary output, `npm run load -w api`, `make load`).
2. F13: README (migrations, load, env table) and `.env.example`.
3. Close the spec, append the `JOURNAL.md` entry, and merge the branch to `main` with `--no-ff`. Then HU-BE-03 → HU-FE-03 → HU-BE-02 (`docs/task-intake.md`).
