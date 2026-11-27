# JOURNAL

> Append-only log of executed stories + archive of completed features moved
> out of `feature_list.json` (see AGENTS.md → "Archival policy"). Newest at
> the top. Never rewrite an existing entry.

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
