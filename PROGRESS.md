# Project Progress

## Current status
- Phase: HU-BE-01 (catalog structure and initial CSV load) on branch `feature/HU-BE-01-initial-load`. Spec accepted and in progress.
- F14 (TypeORM setup) and F11 (CSV parsing and row validation) are passing. Over `data/productos.csv` the validator gives 107 valid rows, 1 collapsed duplicate, and 12 rejected rows.
- Active feature: none.

## Blocked
- `make db-up` fails on this machine: port 5432 is held by another project's container (`ikon-brain-postgres-local`). F10 and F12 need the database. The developer decides: stop that container, or remap the host port of `prueba-upc-db` and set `DATABASE_URL` in `.env`.

## Next steps
1. Free port 5432 (or remap it), then activate F10 (schema migrations with the char(12) UPC and the CHECK constraints).
2. F12 (idempotent load command with `product_import_rows`, insert-or-skip, seed users from `.env`), then F13 (README and `.env.example`).
3. Close the spec, append the `JOURNAL.md` entry, and merge the branch to `main` with `--no-ff`. Then HU-BE-03 → HU-FE-03 → HU-BE-02 (`docs/task-intake.md`).
