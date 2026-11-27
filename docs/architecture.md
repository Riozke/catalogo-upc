# Architecture

## The problem

A company manages its product catalog, identified by UPC code, in a CSV file.
This repo replaces the file with a PostgreSQL database, a NestJS API, and a
Next.js front end with role-based access. Full brief: `docs/assessment.md`.

## Component map

| Workspace | What it is | Exposes | Consumed by |
| --- | --- | --- | --- |
| `api/` | NestJS 12 app (TypeScript, ESM, Vitest) | REST API on :3000 | `web/`, the evaluator (Postman / curl) |
| `web/` | Next.js 16 App Router (TypeScript, Tailwind) | UI on :3001 | end users (admin, manager) |
| `docker-compose.yml` | PostgreSQL 16 (+ optional Adminer on :8080) | :5432 | `api/` |
| `data/productos.csv` | Source data for the initial load (120 rows) | mounted read-only at `/data` in the db container | the load mechanism (HU-01) |

The root `package.json` declares npm workspaces (`api`, `web`) and the root
scripts; `Makefile` is the stable command surface for sessions.

## Domain model (conceptual)

```
Category (code) 1 ── N SubCategory (code, category) 1 ── N Product
                                                         ├ upcCode (unique)
                                                         ├ upcDescription
                                                         ├ subCategory
                                                         └ audit: dateAdded, updatedDate, addedBy, modifiedBy
```

The physical design (tables, keys, indexes, migrations) is decided in the
HU-BE-01 spec and recorded in `DECISIONS.md`.

## Key patterns

- **Env access through one file per workspace:** `api/src/config.ts` and
  `web/src/config.ts` *(doctor-enforced)*.
- **Dates:** UTC, ISO 8601 (`YYYY-MM-DDTHH:mm:ssZ`) in and out of the API.
- **API naming:** camelCase JSON (`upcDescription`, `upcCode`, …).
- **Roles are enforced in the API**, not only hidden in the UI.

## Environments

Local only (developer machine + evaluator machine). Startup must work with
`make setup && make db-up && make dev` from a clean clone.

## What this repo deliberately is NOT

- No Category / SubCategory CRUD (read-only lists for forms).
- No user or role administration UI.
- No deployment pipeline — the deliverable is a public repo that runs locally.
