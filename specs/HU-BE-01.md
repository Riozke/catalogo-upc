<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-BE-01.md`. -->

# SPEC HU-BE-01 — Catalog structure and initial CSV load (backend)

Status: in-progress
Story: HU-BE-01
Layer: api
Sibling: none

## Card (raw)
HU-01 · Estructura del catálogo y carga inicial
Prioridad: Must. Valor de negocio: Es la base del sistema: sin catálogo cargado no hay nada que consultar ni gestionar.

Como dueño del catálogo de productos, quiero que los productos estén organizados en Categorías y SubCategorías y que se carguen desde el archivo CSV existente, para arrancar el sistema con la información actual, ordenada y sin capturarla manualmente.

Criterios de aceptación
1. Dado el modelo del catálogo, cuando consulto una Categoría, entonces puedo conocer todas sus SubCategorías; y desde una SubCategoría, todos sus productos y la Categoría a la que pertenece.
2. Dado un producto, cuando reviso su clasificación, entonces pertenece a una sola SubCategoría.
3. Dado el archivo data/productos.csv, cuando ejecuto la carga inicial, entonces se cargan todas las filas del archivo tal como vienen, porque es la fuente oficial del negocio y no queremos perder ningún registro.
4. Dada la carga finalizada, cuando reviso el resultado, entonces obtengo un resumen con la cantidad de registros cargados (categorías, subcategorías y productos).
5. Dada la carga ya ejecutada, cuando la ejecuto nuevamente, entonces la información no se duplica.
6. Dada la carga inicial, cuando termina, entonces existen los usuarios admin@prueba.local y manager@prueba.local listos para iniciar sesión (ver HU-03).

Definition of Done
- Modelo creado en PostgreSQL de forma reproducible (migraciones o mecanismo equivalente del ORM).
- Carga ejecutable con un comando documentado en el README.
- Las relaciones Categoría → SubCategoría → Producto se respetan en la base de datos.

Notas para el equipo técnico
- Usar el docker-compose.yml entregado para PostgreSQL.
- El UpcCode siempre es un número de 12 dígitos; guárdalo como campo numérico para que ocupe menos espacio y las búsquedas sean más rápidas.
- El diseño físico de tablas y el mecanismo de carga (script, comando o endpoint) quedan a criterio del candidato. Si la carga se expone como endpoint, debe poder ejecutarse sin token para facilitar la instalación.
- Stack obligatorio: Node.js con NestJS (API), ReactJS con Next.js (Front) y PostgreSQL.

Reglas de negocio relacionadas (sección 6 del PDF)
- UpcCode es único en todo el catálogo.
- La SubCategoría de un producto debe pertenecer a la Categoría indicada.
- La carga inicial puede ejecutarse más de una vez sin duplicar información.
- El archivo CSV es la fuente oficial del negocio: la carga debe incluir todas sus filas.

## Restated goal
Create the catalog schema (Category → SubCategory → Product, plus users) in
PostgreSQL through migrations, and a documented, repeatable command that loads
`data/productos.csv` into it, reports what was loaded, never duplicates data,
and leaves the two login users ready. The CSV is the business source of truth,
so no row may silently disappear — but it contains rows that break the
catalog's own rules, which needs a decision (Q-4, Q-5).

This story has no UI, so it has no frontend card.

## Scope
**In scope**
- ORM setup in `api/`, migrations for categories, subcategories, products, users.
- CSV parsing (RFC 4180, UTF-8), row validation, idempotent insert-or-skip (existing products are never modified), load summary.
- Seeding `admin@prueba.local` (admin) and `manager@prueba.local` (manager) with bcrypt-hashed passwords taken from `.env`; existing users are never modified.
- README section: how to run migrations and the load, plus the new environment variables.

**Out of scope**
- Category / SubCategory CRUD (read-only endpoints belong to HU-BE-02).
- Login and token issuing (HU-BE-03).

## Open questions
- **Q-1** — Which ORM?
  - **Proposed:** TypeORM via `@nestjs/typeorm` with explicit migration files (well documented for NestJS, easy to explain in the defense).
  - **Answer:** TypeORM is already installed as the ORM we intend to use. Please verify whether it's already installed and configured. If everything is set up correctly, don't make any changes. Otherwise, configure it properly.
- **Q-2** — Load mechanism: CLI command or public endpoint?
  - **Proposed:** a CLI command `npm run load -w api` (also `make load`). No `POST /load` endpoint, so nobody can reload data over HTTP without a token.
  - **Answer:** The data loading process should be triggered exclusively through a CLI command (npm run load -w api or make load).

The command should handle reading and validating the CSV, inserting the data into the database, and printing a summary of the operation once completed.

This functionality should remain separate from the API, with no network-accessible endpoint to trigger or reload the data. This keeps the process controlled, explicit, and prevents unauthorized or accidental data reloads.
- **Q-3** — The PDF asks to store UpcCode as a number. Row Id 102 has `010433218194` (leading zero) and Id 103 has 11 digits, which looks like a zero already lost by a numeric conversion. Numeric or text?
  - **Proposed:** `char(12)` with a `CHECK (upc_code ~ '^[0-9]{12}$')` and a unique index. Same lookup speed in practice, and leading zeros are preserved.
  - **Answer:** As proposed. Use CHAR(12) with a CHECK constraint enforcing exactly 12 numeric digits, along with a unique index.

A UPC is an identifier, not a numeric value. Preserving leading zeros and enforcing data integrity are more important than following the PDF's numeric type recommendation literally.

- **Q-4** — "Load every row as is" vs the catalog rules. The CSV (120 rows) contains: Id 103 (11-digit UPC), Id 104 (`4.24E+11`), Id 105 (letter O inside the UPC), Id 107 (UPC with surrounding spaces), Id 108 (lowercase `lac` / `lac-yog`), Id 111 (empty description), Id 112 (Category BEB with SubCategory LAC-LEC), Id 113 (empty Category), Id 114 (empty SubCategory), Id 115 (date `2026-02-30`), Id 116 (date `15/03/2026 10:00`), Id 117 (UpdatedDate before DateAdded), Id 118 (unquoted comma → 10 fields). Ids 109 and 110 are correctly quoted and valid. How do we load them?
  - **Proposed:** keep every source row verbatim in a staging table `product_import_rows` (line number, raw text, status, reason) so nothing is lost; promote only valid rows into the catalog. Safe normalizations before validating: trim whitespace (Id 107) and upper-case codes (Id 108). Everything else is rejected with a reason and listed in the load summary. Id 117 is loaded with a warning (dates are valid, only the order is odd).
  - **Answer:** As proposed, with one change:

Keep the staging table (product_import_rows) to preserve every source row, its original raw data, processing status, and rejection reason. This provides traceability and makes troubleshooting and auditing easier.

Reject ID 117 instead of loading it with a warning. UpdatedDate must be greater than or equal to DateAdded. If UpdatedDate is earlier than DateAdded, the record should be rejected.

Keep the database constraints as the final safeguard, and only apply safe normalizations that don't alter the meaning of the data.

Data normalization and validation should happen during the CSV loading process, before inserting records into the database. Rejected records should be included in the loading summary, along with their IDs and validation errors, so the source data can be corrected and reprocessed.

- **Q-5** — Duplicates. Ids 2 appears twice as an identical row; Ids 9 and 101 share UPC `731135748917` with different descriptions; Id 50 is used by two different products. What wins?
  - **Proposed:** UpcCode is the natural key and the CSV Id is stored only as `source_id` (not unique). Identical duplicate rows collapse into one product. For conflicting rows with the same UPC, the first occurrence in file order wins and the later one is rejected with reason "duplicate UPC". Re-running the load upserts by UpcCode, so nothing duplicates.
  - **Answer:** As proposed.

Use UpcCode as the natural key and store the original CSV Id as source_id without a unique constraint.

Identical duplicate rows should collapse into a single product. When multiple rows share the same UPC but contain different data, the first occurrence in file order should win, and subsequent occurrences should be rejected and reported as duplicate UPCs.

The loader should be idempotent, using an upsert based on UpcCode, so repeated executions don't create duplicate products.

Existing records should not be arbitrarily overwritten during subsequent loads.

If a UPC already exists in the database, leave the existing record untouched, even if the CSV contains different data. The loader should be idempotent and should not modify existing records during subsequent executions. Any future catalog corrections or updates should be handled through an explicit update process rather than automatically overwriting existing data during imports.

- **Q-6** — The PDF's model shows a Category name, but the CSV only has codes. What is the name?
  - **Proposed:** name = code for now (nullable `name` column ready for real names).
  - **Answer:** As proposed.

Use the code as the initial name for both Categories and SubCategories, keeping the name column nullable.

We shouldn't invent names or infer business terminology from codes alone. This approach ensures the API always has a usable name while allowing us to replace it with the actual business-provided name later without requiring a database schema migration.

- **Q-7** — Users are created by the load (AC6). How are their passwords stored? (The PDF says support must be able to read them from the database; see HU-BE-03 Q-4.)
  - **Proposed:** bcrypt hashes; HU-BE-03 Q-4 decides the support procedure. The seed is idempotent (upsert by username).
  - **Answer:** As proposed.

For the initial password source, use environment variables stored in .env, with the required variables documented in .env.example. Never commit actual credentials or store passwords in plaintext in the database.

Use bcrypt to hash passwords before storing them.

For re-runs, only create users that don't already exist. Existing users and their passwords must remain untouched. Password resets should be handled through an explicit process, not automatically by the seed.


## Acceptance criteria
- [ ] AC1: Given a fresh database, When migrations run, Then tables for categories, subcategories, products, users, and import rows exist with FKs Category → SubCategory → Product, a unique `upc_code` of type `char(12)` guarded by `CHECK (upc_code ~ '^[0-9]{12}$')`, and a `CHECK (updated_date >= date_added)` on products.
- [ ] AC2: Given a Category, When it is queried, Then all its SubCategories are reachable; from a SubCategory, its Products and its Category.
- [ ] AC3: Given `data/productos.csv`, When the load runs, Then every source line is recorded verbatim in `product_import_rows` (loaded or rejected with a reason) and valid rows become products. A row whose UpdatedDate is earlier than its DateAdded (Id 117) is rejected.
- [ ] AC4: When the load ends, Then it prints a summary: categories, subcategories, products loaded, rows rejected (with Id and reason), warnings (non-blocking issues; currently none are produced, the field is kept for future rules).
- [ ] AC5: Given the load already ran, When it runs again, Then category, subcategory, product, and user counts are unchanged and no existing product, category, subcategory, or user is modified, even when the CSV now holds different data for an existing UpcCode.
- [ ] AC6: When the load ends, Then `admin@prueba.local` (admin) and `manager@prueba.local` (manager) exist with bcrypt-hashed passwords taken from `.env`; a user that already exists keeps its data and password.
- [ ] AC7: The README documents the migration and load commands and lists the seed password variables in its environment table; `.env.example` lists them too.

## Technical plan
- Already done in F14 (TypeORM + PostgreSQL wiring): `api/src/config.ts` `databaseUrl`, `api/src/db/typeorm.options.ts`, `database.module.ts`, `data-source.ts`, and the `migrate` / `migration:*` scripts.
- `*.entity.ts` files in each feature folder (`api/src/catalog/`, `api/src/users/`, `api/src/load/`): entities (`Category`, `SubCategory`, `Product`, `User`, `ProductImportRow`) and their migration generated with `make migration-generate NAME=CreateCatalog`.
- Product constraints in the migration, as the final safeguard behind the validator: `upc_code char(12)` with `CHECK (upc_code ~ '^[0-9]{12}$')` and a unique index, `CHECK (updated_date >= date_added)`, and the FKs Category → SubCategory → Product. `source_id` is stored without a unique constraint. `name` on categories and subcategories is nullable and initially set to the code.
- `api/src/load/csv-parser.ts` + `row-validator.ts`: pure functions (parse, normalize, validate, classify duplicates) with unit tests over fixtures copied from the anomalous lines above — offline, no database. Safe normalizations only (trim, upper-case codes). The validator rejects a row when UpdatedDate is earlier than DateAdded (Id 117) and keeps a `warnings` channel that is empty for now.
- `api/src/load/load.command.ts`: transaction that inserts categories, subcategories, and products with `INSERT ... ON CONFLICT DO NOTHING` on their natural keys (`ON CONFLICT (upc_code) DO NOTHING` for products), so existing rows are never overwritten; records every source line in `product_import_rows`; seeds users; prints the summary. Script `npm run load -w api`; `make load` wraps it.
- Seed users: `admin@prueba.local` and `manager@prueba.local` are created only when missing, with passwords hashed by bcrypt (`bcryptjs`, added to `api/package.json`) from `SEED_ADMIN_PASSWORD` and `SEED_MANAGER_PASSWORD`. Existing users and their passwords are never touched; resets belong to an explicit process, not to the seed.
- Env-var procedure (`docs/engineering-standards.md`): read both variables only in `api/src/config.ts`, list them in `.env.example` with a comment and no real credentials, and add a row to the README environment table. If either variable is missing when a user has to be created, the load fails with exit code 1.
- E2E test in `api/test/load.e2e-spec.ts` against the docker-compose database: run the load twice, assert counts are stable, and assert an existing product and an existing user are left unchanged when the second run sees different data.
- Update `docs/business-rules.md` (BR-CAT-*, BR-LOAD-*; BR-DATE-001 gains the rule that a record with UpdatedDate earlier than DateAdded is rejected, with no warning behavior) and `docs/integrations.md`.

## API contract
No HTTP endpoints (the load is a CLI command, per Q-2 Proposed). The contract
other stories rely on is the **schema** and the **command output**:

- `npm run migrate -w api` creates the tables; `npm run load -w api` loads the CSV.
- Load output (stdout, exit code 0 even when rows are rejected):
  `Load finished: categories=N subcategories=N products=N rejected=N warnings=N`,
  followed by one line per rejected row: `line L (Id X): reason`, then two
  closing lines: `Skipped: products already in the catalog=N identical duplicate rows=N`
  and `Catalog totals: categories=N subcategories=N products=N users=N (users created=N)`.
  The counts on the first line are what this run created; the totals line
  shows what the catalog holds, so a re-run reads `products=0` and unchanged totals.
- Exit code 1 only when the file cannot be read, the database is unreachable, or a seed user must be created and its password variable is not set.
- Rows whose UPC already exists in the database are skipped silently on a re-run: they are not rejected and not updated.
- Data exposed later through the HU-BE-02 contract: products keyed by `id`
  (database id), `upcCode` (12-digit string), category and subcategory codes,
  audit fields in UTC ISO 8601.

## Task breakdown
```json tasks
[
  {
    "id": "F10",
    "story": "HU-BE-01",
    "layer": "api",
    "behavior": "Schema through migrations: categories, subcategories, products (UpcCode as char(12) with a 12-digit CHECK and a unique index, a CHECK that updated_date is not earlier than date_added, source_id not unique), users, import rows, with FKs Category → SubCategory → Product (AC1, AC2).",
    "verification": "make db-up && npm run migrate -w api && npm run test:e2e -w api -- schema",
    "depends_on": [
      "F14"
    ]
  },
  {
    "id": "F11",
    "story": "HU-BE-01",
    "layer": "api",
    "behavior": "CSV parsing and row validation: RFC 4180 parsing, safe normalizations only, per-row valid/rejected classification with a reserved warnings channel, rejection of rows whose UpdatedDate is earlier than DateAdded, and duplicate handling (identical rows collapse, first UPC wins), covered by offline unit tests (AC3).",
    "verification": "npm test -w api -- src/load",
    "depends_on": []
  },
  {
    "id": "F12",
    "story": "HU-BE-01",
    "layer": "api",
    "behavior": "Idempotent load command: records every source line, inserts valid rows with ON CONFLICT DO NOTHING (existing rows never overwritten), creates only the missing admin and manager users with bcrypt hashes from SEED_ADMIN_PASSWORD and SEED_MANAGER_PASSWORD (read in config.ts, listed in .env.example), prints the summary per the contract; a second run changes no counts or data (AC3-AC6).",
    "verification": "make db-up && npm run migrate -w api && npm run test:e2e -w api -- load",
    "depends_on": [
      "F10",
      "F11"
    ]
  },
  {
    "id": "F13",
    "story": "HU-BE-01",
    "layer": "repo",
    "behavior": "README documents migrations, the load command, and the seed password variables in its environment table (AC7).",
    "verification": "grep -q 'npm run load' README.md && grep -q 'npm run migrate' README.md && grep -q SEED_ADMIN_PASSWORD README.md && grep -q SEED_MANAGER_PASSWORD README.md && grep -q SEED_ADMIN_PASSWORD .env.example",
    "depends_on": [
      "F12"
    ]
  }
]
```
