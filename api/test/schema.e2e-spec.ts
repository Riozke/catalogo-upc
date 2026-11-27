import { DataSource, QueryFailedError, type QueryRunner } from 'typeorm';
import { buildTypeOrmOptions } from '../src/db/typeorm.options.js';

// Needs the docker-compose database with the migrations applied
// (make db-up && npm run migrate -w api). Every case runs in a transaction
// that is rolled back, so the database is left untouched.

const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';
const PG_CHECK_VIOLATION = '23514';
const PG_STRING_TOO_LONG = '22001';

describe('catalog schema (e2e)', () => {
  let dataSource: DataSource;

  beforeAll(async () => {
    // Raw SQL only: no entity or migration globs, which Node cannot load as .ts.
    dataSource = await new DataSource({
      ...buildTypeOrmOptions(),
      entities: [],
      migrations: [],
    }).initialize();
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  async function inRolledBackTransaction(
    work: (runner: QueryRunner) => Promise<void>,
  ): Promise<void> {
    const runner = dataSource.createQueryRunner();
    await runner.startTransaction();
    try {
      await work(runner);
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
  }

  async function sqlState(promise: Promise<unknown>): Promise<string> {
    try {
      await promise;
    } catch (error) {
      if (error instanceof QueryFailedError) {
        return (error.driverError as { code: string }).code;
      }
      throw error;
    }
    return 'no error';
  }

  async function insertSubCategory(runner: QueryRunner): Promise<number> {
    const [category] = await runner.query(
      `INSERT INTO categories (code, name) VALUES ('BEB', 'BEB') RETURNING id`,
    );
    const [subCategory] = await runner.query(
      `INSERT INTO subcategories (code, name, category_id)
       VALUES ('BEB-AGU', 'BEB-AGU', $1) RETURNING id`,
      [category.id],
    );
    return subCategory.id;
  }

  function insertProduct(
    runner: QueryRunner,
    subCategoryId: number,
    overrides: { upc?: string; sourceId?: number; added?: string } = {},
  ) {
    return runner.query(
      `INSERT INTO products
         (source_id, upc_code, upc_description, subcategory_id, date_added, updated_date)
       VALUES ($1, $2, 'Water 1L', $3, $4, '2026-04-02T18:45:00Z')
       RETURNING upc_code`,
      [
        overrides.sourceId ?? 1,
        overrides.upc ?? '795106933306',
        subCategoryId,
        overrides.added ?? '2026-03-10T15:20:00Z',
      ],
    );
  }

  it('has every table the load and the API need', async () => {
    const rows: { table_name: string }[] = await dataSource.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public'`,
    );
    const tables = rows.map((row) => row.table_name);

    expect(tables).toEqual(
      expect.arrayContaining([
        'categories',
        'subcategories',
        'products',
        'users',
        'product_import_rows',
      ]),
    );
  });

  it('stores the UPC as char(12) behind a unique index', async () => {
    const [column] = await dataSource.query(
      `SELECT data_type, character_maximum_length FROM information_schema.columns
       WHERE table_name = 'products' AND column_name = 'upc_code'`,
    );
    const [index] = await dataSource.query(
      `SELECT indexdef FROM pg_indexes
       WHERE tablename = 'products' AND indexname = 'UQ_products_upc_code'`,
    );

    expect(column).toEqual({
      data_type: 'character',
      character_maximum_length: 12,
    });
    expect(index.indexdef).toMatch(/CREATE UNIQUE INDEX/);
  });

  it('reaches SubCategories from a Category, and Products and the Category from a SubCategory', async () => {
    await inRolledBackTransaction(async (runner) => {
      const subCategoryId = await insertSubCategory(runner);
      await insertProduct(runner, subCategoryId);

      const subCategories = await runner.query(
        `SELECT s.code FROM categories c
         JOIN subcategories s ON s.category_id = c.id WHERE c.code = 'BEB'`,
      );
      const products = await runner.query(
        `SELECT p.upc_code, c.code AS category_code FROM subcategories s
         JOIN products p ON p.subcategory_id = s.id
         JOIN categories c ON c.id = s.category_id WHERE s.code = 'BEB-AGU'`,
      );

      expect(subCategories).toEqual([{ code: 'BEB-AGU' }]);
      expect(products).toEqual([
        { upc_code: '795106933306', category_code: 'BEB' },
      ]);
    });
  });

  describe('products', () => {
    it('keeps the leading zero of a UPC', async () => {
      await inRolledBackTransaction(async (runner) => {
        const subCategoryId = await insertSubCategory(runner);

        const [product] = await insertProduct(runner, subCategoryId, {
          upc: '010433218194',
        });

        expect(product.upc_code).toBe('010433218194');
      });
    });

    it.each([
      ['10433218194', PG_CHECK_VIOLATION],
      ['4.24E+11', PG_CHECK_VIOLATION],
      ['32871O122691', PG_CHECK_VIOLATION],
      // Longer than the column: refused by char(12) itself.
      ['1234567890123', PG_STRING_TOO_LONG],
    ])('rejects the UPC %s', async (upc, expected) => {
      await inRolledBackTransaction(async (runner) => {
        const subCategoryId = await insertSubCategory(runner);

        const code = await sqlState(
          insertProduct(runner, subCategoryId, { upc }),
        );

        expect(code).toBe(expected);
      });
    });

    it('rejects a repeated UPC', async () => {
      await inRolledBackTransaction(async (runner) => {
        const subCategoryId = await insertSubCategory(runner);
        await insertProduct(runner, subCategoryId);

        const code = await sqlState(insertProduct(runner, subCategoryId));

        expect(code).toBe(PG_UNIQUE_VIOLATION);
      });
    });

    it('allows two products to share a source Id', async () => {
      await inRolledBackTransaction(async (runner) => {
        const subCategoryId = await insertSubCategory(runner);
        await insertProduct(runner, subCategoryId, { sourceId: 50 });

        const code = await sqlState(
          insertProduct(runner, subCategoryId, {
            sourceId: 50,
            upc: '641395376723',
          }),
        );

        expect(code).toBe('no error');
      });
    });

    it('rejects UpdatedDate earlier than DateAdded', async () => {
      await inRolledBackTransaction(async (runner) => {
        const subCategoryId = await insertSubCategory(runner);

        const code = await sqlState(
          insertProduct(runner, subCategoryId, {
            added: '2026-06-20T10:00:00Z',
          }),
        );

        expect(code).toBe(PG_CHECK_VIOLATION);
      });
    });

    it('rejects a product whose SubCategory does not exist', async () => {
      await inRolledBackTransaction(async (runner) => {
        const code = await sqlState(insertProduct(runner, 999_999));

        expect(code).toBe(PG_FOREIGN_KEY_VIOLATION);
      });
    });
  });

  describe('categories and subcategories', () => {
    it('rejects a SubCategory whose Category does not exist', async () => {
      await inRolledBackTransaction(async (runner) => {
        const code = await sqlState(
          runner.query(
            `INSERT INTO subcategories (code, category_id) VALUES ('X-1', 999999)`,
          ),
        );

        expect(code).toBe(PG_FOREIGN_KEY_VIOLATION);
      });
    });

    it('refuses to delete a Category that still has SubCategories', async () => {
      await inRolledBackTransaction(async (runner) => {
        await insertSubCategory(runner);

        const code = await sqlState(
          runner.query(`DELETE FROM categories WHERE code = 'BEB'`),
        );

        expect(code).toBe(PG_FOREIGN_KEY_VIOLATION);
      });
    });

    it('rejects a repeated Category or SubCategory code', async () => {
      await inRolledBackTransaction(async (runner) => {
        await insertSubCategory(runner);

        const code = await sqlState(
          runner.query(`INSERT INTO categories (code) VALUES ('BEB')`),
        );

        expect(code).toBe(PG_UNIQUE_VIOLATION);
      });
    });
  });

  describe('users', () => {
    it('rejects a role other than admin or manager', async () => {
      await inRolledBackTransaction(async (runner) => {
        const code = await sqlState(
          runner.query(
            `INSERT INTO users (username, password_hash, role)
             VALUES ('a@prueba.local', 'hash', 'owner')`,
          ),
        );

        expect(code).toBe(PG_CHECK_VIOLATION);
      });
    });

    it('rejects a repeated username', async () => {
      await inRolledBackTransaction(async (runner) => {
        const insert = () =>
          runner.query(
            `INSERT INTO users (username, password_hash, role)
             VALUES ('a@prueba.local', 'hash', 'admin')`,
          );
        await insert();

        expect(await sqlState(insert())).toBe(PG_UNIQUE_VIOLATION);
      });
    });
  });

  describe('product_import_rows', () => {
    it('rejects an unknown status', async () => {
      await inRolledBackTransaction(async (runner) => {
        const code = await sqlState(
          runner.query(
            `INSERT INTO product_import_rows (line, raw_text, status)
             VALUES (2, 'raw', 'maybe')`,
          ),
        );

        expect(code).toBe(PG_CHECK_VIOLATION);
      });
    });

    it('keeps one row per file line', async () => {
      await inRolledBackTransaction(async (runner) => {
        const insert = () =>
          runner.query(
            `INSERT INTO product_import_rows (line, raw_text, status)
             VALUES (2, 'raw', 'loaded')`,
          );
        await insert();

        expect(await sqlState(insert())).toBe(PG_UNIQUE_VIOLATION);
      });
    });
  });
});
