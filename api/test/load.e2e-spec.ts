import { readFileSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { config } from '../src/config.js';
import { CreateCatalog1795806111027 } from '../src/db/migrations/1795806111027-CreateCatalog.js';
import { buildTypeOrmOptions } from '../src/db/typeorm.options.js';
import { CsvParseError } from '../src/load/csv-parser.js';
import { LoadError } from '../src/load/load.error.js';
import { runLoad } from '../src/load/load-catalog.js';

// Needs the docker-compose PostgreSQL (make db-up). The load runs against a
// throwaway database created and dropped here, so the developer's data is
// never touched.

const E2E_DATABASE = 'productos_upc_e2e';
const PASSWORDS = { admin: 'admin-secret-1', manager: 'manager-secret-1' };
const CSV = readFileSync(config.productsCsvPath, 'utf8');
const HEADER =
  'Id,UpcDescription,UpcCode,CategoryCode,SubCategoryCode,DateAdded,UpdatedDate,AddedBy,ModifiedBy';

function urlFor(database: string): string {
  const url = new URL(config.databaseUrl);
  url.pathname = `/${database}`;
  return url.toString();
}

describe('initial load (e2e)', () => {
  let db: DataSource;

  beforeAll(async () => {
    const admin = await new DataSource({
      ...buildTypeOrmOptions(),
      url: urlFor('postgres'),
      entities: [],
      migrations: [],
    }).initialize();
    await admin.query(`DROP DATABASE IF EXISTS ${E2E_DATABASE} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${E2E_DATABASE}`);
    await admin.destroy();

    // The migration class is imported because Node cannot load .ts globs here.
    db = await new DataSource({
      type: 'postgres',
      url: urlFor(E2E_DATABASE),
      entities: [],
      migrations: [CreateCatalog1795806111027],
    }).initialize();
    await db.runMigrations();
  });

  afterAll(async () => {
    await db.destroy();
    const admin = await new DataSource({
      type: 'postgres',
      url: urlFor('postgres'),
    }).initialize();
    await admin.query(`DROP DATABASE IF EXISTS ${E2E_DATABASE} WITH (FORCE)`);
    await admin.destroy();
  });

  beforeEach(async () => {
    await db.query(
      `TRUNCATE products, subcategories, categories, users, product_import_rows
       RESTART IDENTITY CASCADE`,
    );
  });

  async function count(table: string): Promise<number> {
    const [row] = await db.query(`SELECT count(*)::int AS n FROM ${table}`);
    return row.n;
  }

  async function counts() {
    return {
      categories: await count('categories'),
      subcategories: await count('subcategories'),
      products: await count('products'),
      users: await count('users'),
      importRows: await count('product_import_rows'),
    };
  }

  const load = (csv = CSV, passwords = PASSWORDS) =>
    runLoad(db, csv, passwords);

  it('loads every valid row and records every source line', async () => {
    const summary = await load();

    expect(summary).toMatchObject({
      categories: 5,
      subCategories: 17,
      products: 107,
      usersCreated: 2,
      existing: 0,
      duplicates: 1,
      warnings: 0,
    });
    expect(await counts()).toEqual({
      categories: 5,
      subcategories: 17,
      products: 107,
      users: 2,
      importRows: 120,
    });
    const statuses = await db.query(
      `SELECT status, count(*)::int AS n FROM product_import_rows
       GROUP BY status ORDER BY status`,
    );
    expect(statuses).toEqual([
      { status: 'duplicate', n: 1 },
      { status: 'loaded', n: 107 },
      { status: 'rejected', n: 12 },
    ]);
  });

  it('reports each rejected row with its line, Id, and reason', async () => {
    const summary = await load();

    expect(summary.rejected.map((row) => row.sourceId)).toEqual([
      '101',
      '103',
      '104',
      '105',
      '111',
      '112',
      '113',
      '114',
      '115',
      '116',
      '117',
      '118',
    ]);
    expect(summary.rejected.every((row) => row.line > 1 && row.reason)).toBe(
      true,
    );
  });

  it('keeps the raw text of a rejected line for reprocessing', async () => {
    await load();

    const [row] = await db.query(
      `SELECT raw_text, source_id, status, reason FROM product_import_rows
       WHERE source_id = '118'`,
    );

    expect(row.status).toBe('rejected');
    expect(row.raw_text).toContain('Cereal Ma');
    expect(row.reason).toBe('expected 9 fields, found 10');
  });

  it('stores the UPC with its leading zero and the dates in UTC', async () => {
    await load();

    const [leadingZero] = await db.query(
      `SELECT upc_code FROM products WHERE source_id = 102`,
    );
    const [first] = await db.query(
      `SELECT to_char(date_added AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS added
       FROM products WHERE source_id = 1`,
    );

    expect(leadingZero.upc_code).toBe('010433218194');
    expect(first.added).toBe('2025-11-26T17:03:38Z');
  });

  it('hashes the seed passwords with bcrypt', async () => {
    await load();

    const users = await db.query(
      `SELECT username, role, password_hash FROM users ORDER BY username`,
    );

    expect(users.map((u: { username: string }) => u.username)).toEqual([
      'admin@prueba.local',
      'manager@prueba.local',
    ]);
    expect(users.map((u: { role: string }) => u.role)).toEqual([
      'admin',
      'manager',
    ]);
    expect(users[0].password_hash).not.toContain(PASSWORDS.admin);
    expect(await bcrypt.compare(PASSWORDS.admin, users[0].password_hash)).toBe(
      true,
    );
    expect(
      await bcrypt.compare(PASSWORDS.manager, users[1].password_hash),
    ).toBe(true);
  });

  describe('running it again', () => {
    it('changes no counts and creates nothing', async () => {
      await load();
      const before = await counts();

      const second = await load();

      expect(await counts()).toEqual(before);
      expect(second).toMatchObject({
        categories: 0,
        subCategories: 0,
        products: 0,
        usersCreated: 0,
        existing: 107,
        duplicates: 1,
      });
      expect(second.rejected).toHaveLength(12);
    });

    it('never modifies an existing product, even when the CSV differs', async () => {
      await load();
      const changed = CSV.replace(
        'Agua Mineral 1L,705061259991',
        'Renamed Water 1L,705061259991',
      );
      expect(changed).not.toBe(CSV);

      await load(changed);

      const [product] = await db.query(
        `SELECT upc_description FROM products WHERE upc_code = '705061259991'`,
      );
      expect(product.upc_description).toBe('Agua Mineral 1L');
    });

    it('never modifies an existing user or its password', async () => {
      await load();
      await db.query(
        `UPDATE users SET password_hash = 'sentinel' WHERE role = 'admin'`,
      );

      await load(CSV, { admin: 'another', manager: 'another' });

      const [admin] = await db.query(
        `SELECT password_hash FROM users WHERE role = 'admin'`,
      );
      expect(admin.password_hash).toBe('sentinel');
    });

    it('creates only the seed user that is missing', async () => {
      await load();
      await db.query(`DELETE FROM users WHERE role = 'manager'`);

      const summary = await load();

      expect(summary.usersCreated).toBe(1);
      expect(await count('users')).toBe(2);
    });

    it('loads a rejected row once its source line is corrected', async () => {
      await load();
      const corrected = CSV.replace(
        '103,Agua Mineral 1.5L Pack 6,10433218194,',
        '103,Agua Mineral 1.5L Pack 6,104332181941,',
      );
      expect(corrected).not.toBe(CSV);

      const summary = await load(corrected);

      expect(summary.products).toBe(1);
      expect(summary.rejected).toHaveLength(11);
      expect(await count('products')).toBe(108);
      expect(await count('product_import_rows')).toBe(120);
      const [row] = await db.query(
        `SELECT status FROM product_import_rows WHERE source_id = '103'`,
      );
      expect(row.status).toBe('loaded');
    });
  });

  describe('subcategories that already exist', () => {
    const line = (id: number, upc: string, category: string) =>
      `${id},Item ${id},${upc},${category},A-1,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,a,b`;

    it('rejects a row that moves a SubCategory to another Category', async () => {
      await load([HEADER, line(1, '111111111111', 'A')].join('\n'));

      const summary = await load(
        [HEADER, line(2, '222222222222', 'B')].join('\n'),
      );

      expect(summary.rejected).toEqual([
        {
          line: 2,
          sourceId: '2',
          reason: 'SubCategory A-1 already belongs to A in the catalog, not B',
        },
      ]);
      expect(await count('products')).toBe(1);
      expect(summary.categories).toBe(0);
      expect(await count('categories')).toBe(1);
    });
  });

  describe('failures', () => {
    it('stops and rolls everything back when a seed password is missing', async () => {
      await expect(load(CSV, { manager: 'x' })).rejects.toBeInstanceOf(
        LoadError,
      );

      expect(await counts()).toEqual({
        categories: 0,
        subcategories: 0,
        products: 0,
        users: 0,
        importRows: 0,
      });
    });

    it('stops on an unexpected header before touching the database', async () => {
      await expect(load('Id,Name\n1,Water\n')).rejects.toBeInstanceOf(
        CsvParseError,
      );

      expect(await counts()).toMatchObject({ products: 0, importRows: 0 });
    });
  });
});
