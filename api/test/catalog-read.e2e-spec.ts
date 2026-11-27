import { APP_PIPE } from '@nestjs/core';
import { Module, ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AuthModule } from '../src/auth/auth.module.js';
import { CategoriesModule } from '../src/categories/categories.module.js';
import { ProductsModule } from '../src/products/products.module.js';
import { Category } from '../src/catalog/category.entity.js';
import { Product } from '../src/catalog/product.entity.js';
import { SubCategory } from '../src/catalog/sub-category.entity.js';
import { config } from '../src/config.js';
import { CreateCatalog1795806111027 } from '../src/db/migrations/1795806111027-CreateCatalog.js';
import { UsernameLowercase1795807291638 } from '../src/db/migrations/1795807291638-UsernameLowercase.js';
import { User } from '../src/users/user.entity.js';

// Needs the docker-compose PostgreSQL (make db-up). Runs against a throwaway
// database created and dropped here, with explicit entities and migrations
// because Vitest cannot load the `.ts` globs that AppModule uses.

const E2E_DATABASE = 'productos_upc_catalog_read_e2e';
const ADMIN = { username: 'admin@prueba.local', password: 'Admin123!' };
const MANAGER = { username: 'manager@prueba.local', password: 'Manager123!' };

function urlFor(database: string): string {
  const url = new URL(config.databaseUrl);
  url.pathname = `/${database}`;
  return url.toString();
}

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: urlFor(E2E_DATABASE),
      entities: [User, Category, SubCategory, Product],
      migrations: [CreateCatalog1795806111027, UsernameLowercase1795807291638],
      migrationsRun: true,
    }),
    AuthModule,
    CategoriesModule,
    ProductsModule,
  ],
  providers: [
    { provide: APP_PIPE, useValue: new ValidationPipe({ whitelist: true }) },
  ],
})
class TestAppModule {}

describe('catalog read endpoints (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let managerToken: string;

  async function withAdminConnection(
    work: (admin: DataSource) => Promise<void>,
  ): Promise<void> {
    const admin = await new DataSource({
      type: 'postgres',
      url: urlFor('postgres'),
    }).initialize();
    try {
      await work(admin);
    } finally {
      await admin.destroy();
    }
  }

  async function login(credentials: typeof ADMIN): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send(credentials)
      .expect(200);
    return response.body.accessToken;
  }

  beforeAll(async () => {
    await withAdminConnection(async (admin) => {
      await admin.query(`DROP DATABASE IF EXISTS ${E2E_DATABASE} WITH (FORCE)`);
      await admin.query(`CREATE DATABASE ${E2E_DATABASE}`);
    });

    const moduleRef = await Test.createTestingModule({
      imports: [TestAppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();

    const dataSource = app.get(DataSource);
    for (const [user, role] of [
      [ADMIN, 'admin'],
      [MANAGER, 'manager'],
    ] as const) {
      await dataSource.query(
        `INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3)`,
        [user.username, await bcrypt.hash(user.password, 4), role],
      );
    }
    // Inserted out of order on purpose: the endpoints sort by code.
    await dataSource.query(
      `INSERT INTO categories (code, name) VALUES ('LAC', 'LAC'), ('BEB', 'BEB'), ('SNK', NULL)`,
    );
    await dataSource.query(
      `INSERT INTO subcategories (code, name, category_id) VALUES
         ('LAC-YOG', 'LAC-YOG', (SELECT id FROM categories WHERE code = 'LAC')),
         ('LAC-LEC', 'LAC-LEC', (SELECT id FROM categories WHERE code = 'LAC')),
         ('BEB-ENE', 'BEB-ENE', (SELECT id FROM categories WHERE code = 'BEB'))`,
    );

    await dataSource.query(
      `INSERT INTO products (upc_code, upc_description, subcategory_id, date_added, updated_date, added_by, modified_by)
       VALUES
         ('778100434956', 'Milk 1L', (SELECT id FROM subcategories WHERE code = 'LAC-LEC'),
          '2026-01-19T13:52:50Z', '2026-01-31T14:36:50.789Z', 'mrivera', 'kmartinez'),
         ('000012345678', 'Energy drink', (SELECT id FROM subcategories WHERE code = 'BEB-ENE'),
          '2025-11-26T17:03:38Z', '2025-11-26T17:03:38Z', NULL, NULL)`,
    );

    adminToken = await login(ADMIN);
    managerToken = await login(MANAGER);
  });

  afterAll(async () => {
    await app.close();
    await withAdminConnection(async (admin) => {
      await admin.query(`DROP DATABASE IF EXISTS ${E2E_DATABASE} WITH (FORCE)`);
    });
  });

  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  describe('GET /categories', () => {
    it('lists the categories ordered by code, for an admin', async () => {
      const response = await request(app.getHttpServer())
        .get('/categories')
        .set(bearer(adminToken))
        .expect(200);

      expect(response.body).toEqual([
        { code: 'BEB', name: 'BEB' },
        { code: 'LAC', name: 'LAC' },
        { code: 'SNK', name: null },
      ]);
    });

    it('lets a manager read the categories', async () => {
      await request(app.getHttpServer())
        .get('/categories')
        .set(bearer(managerToken))
        .expect(200);
    });

    it('answers 401 without a token', async () => {
      await request(app.getHttpServer()).get('/categories').expect(401);
    });
  });

  describe('GET /categories/:categoryCode/subcategories', () => {
    it('lists only the subcategories of that category, ordered by code', async () => {
      const response = await request(app.getHttpServer())
        .get('/categories/LAC/subcategories')
        .set(bearer(adminToken))
        .expect(200);

      expect(response.body).toEqual([
        { code: 'LAC-LEC', name: 'LAC-LEC', categoryCode: 'LAC' },
        { code: 'LAC-YOG', name: 'LAC-YOG', categoryCode: 'LAC' },
      ]);
    });

    it('answers an empty list for a category without subcategories', async () => {
      const response = await request(app.getHttpServer())
        .get('/categories/SNK/subcategories')
        .set(bearer(adminToken))
        .expect(200);

      expect(response.body).toEqual([]);
    });

    it('answers 404 with a clear message for an unknown category', async () => {
      const response = await request(app.getHttpServer())
        .get('/categories/XXX/subcategories')
        .set(bearer(adminToken))
        .expect(404);

      expect(response.body).toMatchObject({
        statusCode: 404,
        message: 'Category XXX not found',
      });
    });

    it('lets a manager read the subcategories', async () => {
      await request(app.getHttpServer())
        .get('/categories/BEB/subcategories')
        .set(bearer(managerToken))
        .expect(200);
    });

    it('answers 401 without a token', async () => {
      await request(app.getHttpServer())
        .get('/categories/LAC/subcategories')
        .expect(401);
    });
  });

  describe('GET /products', () => {
    it('lists every product ordered by id with the contract shape', async () => {
      const response = await request(app.getHttpServer())
        .get('/products')
        .set(bearer(adminToken))
        .expect(200);

      expect(response.body).toEqual([
        {
          id: expect.any(Number),
          upcCode: '778100434956',
          upcDescription: 'Milk 1L',
          categoryCode: 'LAC',
          subCategoryCode: 'LAC-LEC',
          dateAdded: '2026-01-19T13:52:50Z',
          updatedDate: '2026-01-31T14:36:50Z',
          addedBy: 'mrivera',
          modifiedBy: 'kmartinez',
        },
        {
          id: expect.any(Number),
          upcCode: '000012345678',
          upcDescription: 'Energy drink',
          categoryCode: 'BEB',
          subCategoryCode: 'BEB-ENE',
          dateAdded: '2025-11-26T17:03:38Z',
          updatedDate: '2025-11-26T17:03:38Z',
          addedBy: null,
          modifiedBy: null,
        },
      ]);
      expect(response.body[0].id).toBeLessThan(response.body[1].id);
    });

    it('formats every date as UTC ISO 8601 without milliseconds', async () => {
      const response = await request(app.getHttpServer())
        .get('/products')
        .set(bearer(adminToken))
        .expect(200);

      for (const product of response.body) {
        expect(product.dateAdded).toMatch(
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/,
        );
        expect(product.updatedDate).toMatch(
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/,
        );
      }
    });

    it('keeps the leading zeros of a UPC code', async () => {
      const response = await request(app.getHttpServer())
        .get('/products')
        .set(bearer(adminToken))
        .expect(200);

      expect(
        response.body.map((p: { upcCode: string }) => p.upcCode),
      ).toContain('000012345678');
    });

    it('lets a manager read the list', async () => {
      await request(app.getHttpServer())
        .get('/products')
        .set(bearer(managerToken))
        .expect(200);
    });

    it('answers 401 without a token', async () => {
      await request(app.getHttpServer()).get('/products').expect(401);
    });
  });

  describe('GET /products/:id', () => {
    async function firstId(): Promise<number> {
      const list = await request(app.getHttpServer())
        .get('/products')
        .set(bearer(adminToken))
        .expect(200);
      return list.body[0].id;
    }

    it('returns one product with all its fields', async () => {
      const id = await firstId();

      const response = await request(app.getHttpServer())
        .get(`/products/${id}`)
        .set(bearer(adminToken))
        .expect(200);

      expect(response.body).toEqual({
        id,
        upcCode: '778100434956',
        upcDescription: 'Milk 1L',
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-LEC',
        dateAdded: '2026-01-19T13:52:50Z',
        updatedDate: '2026-01-31T14:36:50Z',
        addedBy: 'mrivera',
        modifiedBy: 'kmartinez',
      });
    });

    it('lets a manager read the detail', async () => {
      const id = await firstId();

      await request(app.getHttpServer())
        .get(`/products/${id}`)
        .set(bearer(managerToken))
        .expect(200);
    });

    it('answers 404 with a clear message for an unknown id', async () => {
      const response = await request(app.getHttpServer())
        .get('/products/999999')
        .set(bearer(adminToken))
        .expect(404);

      expect(response.body).toMatchObject({
        statusCode: 404,
        message: 'Product 999999 not found',
      });
    });

    it('answers 404, not 500, for an id beyond the integer range', async () => {
      await request(app.getHttpServer())
        .get('/products/99999999999')
        .set(bearer(adminToken))
        .expect(404);
    });

    it.each(['abc', '0', '-3', '1.5'])(
      'answers 400 for the malformed id %s',
      async (id) => {
        const response = await request(app.getHttpServer())
          .get(`/products/${id}`)
          .set(bearer(adminToken))
          .expect(400);

        expect(response.body.message).toBe('id must be a positive integer');
      },
    );

    it('answers 401 without a token', async () => {
      await request(app.getHttpServer()).get('/products/1').expect(401);
    });
  });
});
