import type { DataSource, EntityManager } from 'typeorm';
import { parseCsv } from './csv-parser.js';
import { classifyRecords, type ClassifiedRow } from './row-validator.js';
import { seedUsers, type SeedPasswords } from './seed-users.js';
import type { ImportRowStatus } from './product-import-row.entity.js';

export interface LoadSummary {
  /** Created by this run. */
  categories: number;
  subCategories: number;
  products: number;
  usersCreated: number;
  /** Valid rows whose UPC was already in the catalog (left untouched). */
  existing: number;
  /** Identical repeated rows collapsed into an earlier one. */
  duplicates: number;
  rejected: { line: number; sourceId: string; reason: string }[];
  warnings: number;
  /** What the catalog holds after the run. */
  totals: {
    categories: number;
    subCategories: number;
    products: number;
    users: number;
  };
}

interface StagedRow {
  row: ClassifiedRow;
  status: ImportRowStatus;
  reason: string | null;
}

/**
 * Loads the CSV text in one transaction. Rows are validated first (nothing
 * invalid reaches the database), then categories, subcategories, and products
 * are inserted with ON CONFLICT DO NOTHING, so a repeated run adds nothing and
 * never modifies an existing record. Every source line is recorded in
 * product_import_rows.
 */
export async function runLoad(
  dataSource: DataSource,
  csvText: string,
  seedPasswords: SeedPasswords,
): Promise<LoadSummary> {
  const classified = classifyRecords(parseCsv(csvText));
  return dataSource.transaction((manager) =>
    loadInTransaction(manager, classified, seedPasswords),
  );
}

async function loadInTransaction(
  manager: EntityManager,
  classified: ClassifiedRow[],
  seedPasswords: SeedPasswords,
): Promise<LoadSummary> {
  const staged: StagedRow[] = classified.map((row) => ({
    row,
    status: row.status === 'valid' ? 'loaded' : row.status,
    reason: row.reason,
  }));

  // A SubCategory already in the catalog keeps its Category. A row that pairs
  // it with another one is rejected, so a later run cannot break BR-CAT-003.
  const candidates = staged.filter((entry) => entry.row.product);
  const existingParents = await findSubCategoryParents(
    manager,
    candidates.map((entry) => entry.row.product!.subCategoryCode),
  );
  for (const entry of candidates) {
    const product = entry.row.product!;
    const parent = existingParents.get(product.subCategoryCode);
    if (parent && parent !== product.categoryCode) {
      entry.status = 'rejected';
      entry.reason = `SubCategory ${product.subCategoryCode} already belongs to ${parent} in the catalog, not ${product.categoryCode}`;
    }
  }

  const loadable = staged.filter(
    (entry) => entry.row.product && entry.status !== 'rejected',
  );
  const products = loadable.map((entry) => entry.row.product!);

  const categories = await insertCategories(manager, [
    ...new Set(products.map((product) => product.categoryCode)),
  ]);
  const subCategories = await insertSubCategories(manager, [
    ...new Map(
      products.map((product) => [
        product.subCategoryCode,
        product.categoryCode,
      ]),
    ),
  ]);

  let productsCreated = 0;
  let existing = 0;
  for (const entry of loadable) {
    const product = entry.row.product!;
    const inserted: unknown[] = await manager.query(
      `INSERT INTO products
         (source_id, upc_code, upc_description, subcategory_id,
          date_added, updated_date, added_by, modified_by)
       SELECT $1, $2, $3, s.id, $4, $5, $6, $7
       FROM subcategories s WHERE s.code = $8
       ON CONFLICT (upc_code) DO NOTHING
       RETURNING id`,
      [
        product.sourceId,
        product.upcCode,
        product.upcDescription,
        product.dateAdded.toISOString(),
        product.updatedDate.toISOString(),
        product.addedBy,
        product.modifiedBy,
        product.subCategoryCode,
      ],
    );
    if (inserted.length > 0) {
      productsCreated += 1;
    } else {
      entry.status = 'existing';
      existing += 1;
    }
  }

  await recordImportRows(manager, staged);
  const usersCreated = await seedUsers(manager, seedPasswords);

  const rejected = staged
    .filter((entry) => entry.status === 'rejected')
    .map((entry) => ({
      line: entry.row.line,
      sourceId: entry.row.sourceId,
      reason: entry.reason ?? '',
    }));

  return {
    categories,
    subCategories,
    products: productsCreated,
    usersCreated,
    existing,
    duplicates: staged.filter((entry) => entry.status === 'duplicate').length,
    rejected,
    warnings: staged.reduce((sum, entry) => sum + entry.row.warnings.length, 0),
    totals: await countTotals(manager),
  };
}

async function findSubCategoryParents(
  manager: EntityManager,
  subCategoryCodes: string[],
): Promise<Map<string, string>> {
  const rows: { code: string; category_code: string }[] = await manager.query(
    `SELECT s.code, c.code AS category_code
     FROM subcategories s JOIN categories c ON c.id = s.category_id
     WHERE s.code = ANY($1)`,
    [subCategoryCodes],
  );
  return new Map(rows.map((row) => [row.code, row.category_code]));
}

async function insertCategories(
  manager: EntityManager,
  codes: string[],
): Promise<number> {
  const inserted: unknown[] = await manager.query(
    `INSERT INTO categories (code, name)
     SELECT code, code FROM unnest($1::text[]) AS t(code)
     ON CONFLICT (code) DO NOTHING
     RETURNING id`,
    [codes],
  );
  return inserted.length;
}

async function insertSubCategories(
  manager: EntityManager,
  pairs: [subCategoryCode: string, categoryCode: string][],
): Promise<number> {
  const inserted: unknown[] = await manager.query(
    `INSERT INTO subcategories (code, name, category_id)
     SELECT t.code, t.code, c.id
     FROM unnest($1::text[], $2::text[]) AS t(code, category_code)
     JOIN categories c ON c.code = t.category_code
     ON CONFLICT (code) DO NOTHING
     RETURNING id`,
    [pairs.map(([code]) => code), pairs.map(([, category]) => category)],
  );
  return inserted.length;
}

// One staging row per file line: a re-run refreshes the line's record
// instead of adding a second one.
async function recordImportRows(
  manager: EntityManager,
  staged: StagedRow[],
): Promise<void> {
  if (staged.length === 0) return;
  await manager.query(
    `INSERT INTO product_import_rows (line, raw_text, source_id, status, reason)
     SELECT * FROM unnest(
       $1::int[], $2::text[], $3::text[], $4::text[], $5::text[]
     )
     ON CONFLICT (line) DO UPDATE SET
       raw_text = EXCLUDED.raw_text,
       source_id = EXCLUDED.source_id,
       status = EXCLUDED.status,
       reason = EXCLUDED.reason`,
    [
      staged.map((entry) => entry.row.line),
      staged.map((entry) => entry.row.raw),
      staged.map((entry) => entry.row.sourceId),
      staged.map((entry) => entry.status),
      staged.map((entry) => entry.reason),
    ],
  );
}

async function countTotals(
  manager: EntityManager,
): Promise<LoadSummary['totals']> {
  const [row] = await manager.query(
    `SELECT
       (SELECT count(*)::int FROM categories) AS categories,
       (SELECT count(*)::int FROM subcategories) AS sub_categories,
       (SELECT count(*)::int FROM products) AS products,
       (SELECT count(*)::int FROM users) AS users`,
  );
  return {
    categories: row.categories,
    subCategories: row.sub_categories,
    products: row.products,
    users: row.users,
  };
}
