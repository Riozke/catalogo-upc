# JOURNAL

> Append-only log of executed stories + archive of completed features moved
> out of `feature_list.json` (see AGENTS.md → "Archival policy"). Newest at
> the top. Never rewrite an existing entry.

## 2026-11-27 — HU-BE-01 — Catalog structure and initial CSV load (F10–F13)
- Spec: `specs/HU-BE-01.md` (done). Features: F10, F11, F12, F13 → passing (F14 earlier).
- Verification: F10 `make db-up && npm run migrate -w api && npm run test:e2e -w api -- schema` (19 checks); F11 `npm test -w api -- src/load` (48 tests over the parser and validator, including the real CSV); F12 `npm run test:e2e -w api -- load` (13 checks on a throwaway database); F13 README greps. `make check` OK. Real run: 107 products, 5 categories, 17 subcategories, 2 users, 12 rows rejected; a second run creates nothing.
- Commits: 54545ff, 072c049, 0fce5c1 (F11); bd9070b, 017656e, 177e17f (F10); c9ac773, 8418b55, 835985f, 10a2070, 29b76e4, 9ca8c01, 8cbbcff (F12); 05a4892 (F13), on `feature/HU-BE-01-initial-load`.
- Notes: the CSV (120 rows) gives 107 valid rows, 1 identical duplicate (Id 2), and 12 rejected (Ids 101, 103–105, 111–118). Rejected rows are kept in `product_import_rows` with their reason. `char(12)` UPC, insert-or-skip, and bcrypt seed users come from the spec answers; the extra decisions (SubCategory parent rule, summary lines, throwaway e2e database) are in `DECISIONS.md`. The local database uses port 5433 through `.env` because 5432 was taken. HU-BE-03 can build on the `users` table (`username`, `password_hash`, `role`).

## 2026-11-27 — HU-01 — TypeORM setup with PostgreSQL (F14)
- Features: F14 → passing.
- Verification: `npm test -w api -- src/db && npm run typecheck -w api && npm run build -w api` (3 tests); migrate / revert round trip checked by hand.
- Commits: f1c8abb (feat), plus the intake and close-out commits on `feature/HU-01-typeorm-setup`.
- Notes: the TypeORM CLI runs on `dist/` after `nest build` (`npm run migrate -w api`). Entities go in `*.entity.ts` and are picked up by `autoLoadEntities` once registered with `TypeOrmModule.forFeature()`. HU-01 spec is still `draft`; its F10 now depends on F14.

<!-- Entry template:

## YYYY-MM-DD — <KEY or emergent> — <title>
- Features: <ids + final states>
- Verification: <commands run + result>
- Commits: <hashes>
- Notes: <anything the next session should know>
-->
