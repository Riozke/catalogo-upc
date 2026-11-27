<!-- Draft written by the agent. HUMAN: answer every **Answer:** field
     (or write "as proposed"), edit anything else freely, then flip
     Status: draft → accepted and run `make spec-intake SPEC=specs/HU-BE-01.md`. -->

# SPEC HU-BE-01 — Catalog structure and initial CSV load (backend)

Status: draft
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
- CSV parsing (RFC 4180, UTF-8), row validation, idempotent upsert, load summary.
- Seeding `admin@prueba.local` (admin) and `manager@prueba.local` (manager).
- README section: how to run migrations and the load.

**Out of scope**
- Category / SubCategory CRUD (read-only endpoints belong to HU-BE-02).
- Login and token issuing (HU-BE-03).

## Open questions
- **Q-1** — Which ORM?
  - **Proposed:** TypeORM via `@nestjs/typeorm` with explicit migration files (well documented for NestJS, easy to explain in the defense).
  - **Answer:** _pending_
- **Q-2** — Load mechanism: CLI command or public endpoint?
  - **Proposed:** a CLI command `npm run load -w api` (also `make load`). No `POST /load` endpoint, so nobody can reload data over HTTP without a token.
  - **Answer:** _pending_
- **Q-3** — The PDF asks to store UpcCode as a number. Row Id 102 has `010433218194` (leading zero) and Id 103 has 11 digits, which looks like a zero already lost by a numeric conversion. Numeric or text?
  - **Proposed:** `char(12)` with a `CHECK (upc_code ~ '^[0-9]{12}$')` and a unique index. Same lookup speed in practice, and leading zeros are preserved.
  - **Answer:** _pending_
- **Q-4** — "Load every row as is" vs the catalog rules. The CSV (120 rows) contains: Id 103 (11-digit UPC), Id 104 (`4.24E+11`), Id 105 (letter O inside the UPC), Id 107 (UPC with surrounding spaces), Id 108 (lowercase `lac` / `lac-yog`), Id 111 (empty description), Id 112 (Category BEB with SubCategory LAC-LEC), Id 113 (empty Category), Id 114 (empty SubCategory), Id 115 (date `2026-02-30`), Id 116 (date `15/03/2026 10:00`), Id 117 (UpdatedDate before DateAdded), Id 118 (unquoted comma → 10 fields). Ids 109 and 110 are correctly quoted and valid. How do we load them?
  - **Proposed:** keep every source row verbatim in a staging table `product_import_rows` (line number, raw text, status, reason) so nothing is lost; promote only valid rows into the catalog. Safe normalizations before validating: trim whitespace (Id 107) and upper-case codes (Id 108). Everything else is rejected with a reason and listed in the load summary. Id 117 is loaded with a warning (dates are valid, only the order is odd).
  - **Answer:** _pending_
- **Q-5** — Duplicates. Ids 2 appears twice as an identical row; Ids 9 and 101 share UPC `731135748917` with different descriptions; Id 50 is used by two different products. What wins?
  - **Proposed:** UpcCode is the natural key and the CSV Id is stored only as `source_id` (not unique). Identical duplicate rows collapse into one product. For conflicting rows with the same UPC, the first occurrence in file order wins and the later one is rejected with reason "duplicate UPC". Re-running the load upserts by UpcCode, so nothing duplicates.
  - **Answer:** _pending_
- **Q-6** — The PDF's model shows a Category name, but the CSV only has codes. What is the name?
  - **Proposed:** name = code for now (nullable `name` column ready for real names).
  - **Answer:** _pending_
- **Q-7** — Users are created by the load (AC6). How are their passwords stored? (The PDF says support must be able to read them from the database; see HU-BE-03 Q-4.)
  - **Proposed:** bcrypt hashes; HU-BE-03 Q-4 decides the support procedure. The seed is idempotent (upsert by username).
  - **Answer:** _pending_

## Acceptance criteria
- [ ] AC1: Given a fresh database, When migrations run, Then tables for categories, subcategories, products, users, and import rows exist with FKs Category → SubCategory → Product and a unique UpcCode.
- [ ] AC2: Given a Category, When it is queried, Then all its SubCategories are reachable; from a SubCategory, its Products and its Category.
- [ ] AC3: Given `data/productos.csv`, When the load runs, Then every source line is recorded (loaded or rejected with a reason) and valid rows become products.
- [ ] AC4: When the load ends, Then it prints a summary: categories, subcategories, products loaded, rows rejected (with reasons), warnings.
- [ ] AC5: Given the load already ran, When it runs again, Then category, subcategory, product, and user counts are unchanged.
- [ ] AC6: When the load ends, Then `admin@prueba.local` (admin) and `manager@prueba.local` (manager) exist.
- [ ] AC7: The README documents the migration and load commands.

## Technical plan
- Already done in F14 (TypeORM + PostgreSQL wiring): `api/src/config.ts` `databaseUrl`, `api/src/db/typeorm.options.ts`, `database.module.ts`, `data-source.ts`, and the `migrate` / `migration:*` scripts.
- `*.entity.ts` files in each feature folder (`api/src/catalog/`, `api/src/users/`, `api/src/load/`): entities (`Category`, `SubCategory`, `Product`, `User`, `ProductImportRow`) and their migration generated with `make migration-generate NAME=CreateCatalog`.
- `api/src/load/csv-parser.ts` + `row-validator.ts`: pure functions (parse, normalize, validate, classify duplicates) with unit tests over fixtures copied from the anomalous lines above — offline, no database.
- `api/src/load/load.command.ts`: transaction that upserts categories, subcategories, products by natural keys, records import rows, seeds users, prints the summary. Script `npm run load -w api`; `make load` wraps it.
- E2E test in `api/test/load.e2e-spec.ts` against the docker-compose database: run the load twice, assert counts are stable.
- Update `docs/business-rules.md` (BR-CAT-*, BR-LOAD-*, BR-DATE-001) and `docs/integrations.md`.

## API contract
No HTTP endpoints (the load is a CLI command, per Q-2 Proposed). The contract
other stories rely on is the **schema** and the **command output**:

- `npm run migrate -w api` creates the tables; `npm run load -w api` loads the CSV.
- Load output (stdout, exit code 0 even when rows are rejected):
  `Load finished: categories=N subcategories=N products=N rejected=N warnings=N`,
  followed by one line per rejected row: `line L (Id X): reason`.
- Exit code 1 only when the file cannot be read or the database is unreachable.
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
    "behavior": "Schema through migrations: categories, subcategories, products (unique 12-digit UpcCode), users, import rows, with FKs Category → SubCategory → Product (AC1, AC2).",
    "verification": "make db-up && npm run migrate -w api && npm run test:e2e -w api -- schema",
    "depends_on": [
      "F14"
    ]
  },
  {
    "id": "F11",
    "story": "HU-BE-01",
    "layer": "api",
    "behavior": "CSV parsing and row validation: RFC 4180 parsing, safe normalizations, per-row valid/rejected/warning classification and duplicate handling, covered by offline unit tests (AC3).",
    "verification": "npm test -w api -- src/load",
    "depends_on": []
  },
  {
    "id": "F12",
    "story": "HU-BE-01",
    "layer": "api",
    "behavior": "Idempotent load command: records every source line, upserts valid rows, seeds admin and manager users, prints the summary per the contract; a second run changes no counts (AC3-AC6).",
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
    "behavior": "README documents migrations and the load command (AC7).",
    "verification": "grep -q 'npm run load' README.md && grep -q 'npm run migrate' README.md",
    "depends_on": [
      "F12"
    ]
  }
]
```
