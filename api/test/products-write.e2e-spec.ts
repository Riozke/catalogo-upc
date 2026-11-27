import { APP_PIPE } from '@nestjs/core';
import { Module, ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AuthModule } from '../src/auth/auth.module.js';
import { Category } from '../src/catalog/category.entity.js';
import { Product } from '../src/catalog/product.entity.js';
import { SubCategory } from '../src/catalog/sub-category.entity.js';
import { config } from '../src/config.js';
import { CreateCatalog1795806111027 } from '../src/db/migrations/1795806111027-CreateCatalog.js';
import { UsernameLowercase1795807291638 } from '../src/db/migrations/1795807291638-UsernameLowercase.js';
import { ProductsModule } from '../src/products/products.module.js';
import { User } from '../src/users/user.entity.js';

// Needs the docker-compose PostgreSQL (make db-up). Runs against a throwaway
// database created and dropped here, with explicit entities and migrations
// because Vitest cannot load the `.ts` globs that AppModule uses.

const E2E_DATABASE = 'productos_upc_products_write_e2e';
const ADMIN = { username: 'admin@prueba.local', password: 'Admin123!' };
const MANAGER = { username: 'manager@prueba.local', password: 'Manager123!' };
const ISO_NO_MS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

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
    ProductsModule,
  ],
  providers: [
    { provide: APP_PIPE, useValue: new ValidationPipe({ whitelist: true }) },
  ],
})
class TestAppModule {}

const INPUT = {
  upcCode: '778100434956',
  upcDescription: 'Milk 1L',
  categoryCode: 'LAC',
  subCategoryCode: 'LAC-LEC',
};

describe('products write endpoints (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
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
    db = app.get(DataSource);

    for (const [user, role] of [
      [ADMIN, 'admin'],
      [MANAGER, 'manager'],
    ] as const) {
      await db.query(
        `INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3)`,
        [user.username, await bcrypt.hash(user.password, 4), role],
      );
    }
    await db.query(
      `INSERT INTO categories (code, name) VALUES ('LAC', 'LAC'), ('BEB', 'BEB')`,
    );
    await db.query(
      `INSERT INTO subcategories (code, name, category_id) VALUES
         ('LAC-LEC', 'LAC-LEC', (SELECT id FROM categories WHERE code = 'LAC')),
         ('LAC-YOG', 'LAC-YOG', (SELECT id FROM categories WHERE code = 'LAC')),
         ('BEB-ENE', 'BEB-ENE', (SELECT id FROM categories WHERE code = 'BEB'))`,
    );

    adminToken = await login(ADMIN);
    managerToken = await login(MANAGER);
  });

  beforeEach(async () => {
    await db.query(`TRUNCATE products RESTART IDENTITY`);
  });

  afterAll(async () => {
    await app.close();
    await withAdminConnection(async (admin) => {
      await admin.query(`DROP DATABASE IF EXISTS ${E2E_DATABASE} WITH (FORCE)`);
    });
  });

  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
  const server = () => app.getHttpServer();

  async function countProducts(): Promise<number> {
    const rows = await db.query(`SELECT count(*)::int AS n FROM products`);
    return rows[0].n;
  }

  async function seed(
    upcCode: string,
    upcDescription: string,
    subCategory = 'LAC-LEC',
    dates = { added: '2026-01-19T13:52:50Z', updated: '2026-01-19T13:52:50Z' },
  ): Promise<number> {
    const rows = await db.query(
      `INSERT INTO products (upc_code, upc_description, subcategory_id, date_added, updated_date, added_by, modified_by)
       VALUES ($1, $2, (SELECT id FROM subcategories WHERE code = $3), $4, $5, 'seeduser', 'seeduser')
       RETURNING id`,
      [upcCode, upcDescription, subCategory, dates.added, dates.updated],
    );
    return rows[0].id;
  }

  async function rowOf(id: number) {
    const rows = await db.query(`SELECT * FROM products WHERE id = $1`, [id]);
    return rows[0];
  }

  describe('POST /products', () => {
    it('creates a product and answers 201 with the contract shape', async () => {
      const response = await request(server())
        .post('/products')
        .set(bearer(adminToken))
        .send(INPUT)
        .expect(201);

      expect(response.body).toEqual({
        id: expect.any(Number),
        ...INPUT,
        dateAdded: expect.stringMatching(ISO_NO_MS),
        updatedDate: expect.stringMatching(ISO_NO_MS),
        addedBy: ADMIN.username,
        modifiedBy: ADMIN.username,
      });
      expect(response.body.dateAdded).toBe(response.body.updatedDate);
      expect(await countProducts()).toBe(1);
    });

    it('sets the audit fields itself and ignores the ones the client sends', async () => {
      const before = Date.now();

      const response = await request(server())
        .post('/products')
        .set(bearer(adminToken))
        .send({
          ...INPUT,
          dateAdded: '2000-01-01T00:00:00Z',
          updatedDate: '2000-01-02T00:00:00Z',
          addedBy: 'someone-else',
          modifiedBy: 'someone-else',
          token: 'not-a-token',
        })
        .expect(201);

      expect(response.body.addedBy).toBe(ADMIN.username);
      expect(response.body.modifiedBy).toBe(ADMIN.username);
      const added = Date.parse(response.body.dateAdded);
      expect(added).toBeGreaterThanOrEqual(before - 1000);
      expect(added).toBeLessThanOrEqual(Date.now() + 1000);
    });

    it('trims the description before storing it', async () => {
      const response = await request(server())
        .post('/products')
        .set(bearer(adminToken))
        .send({ ...INPUT, upcDescription: '  Milk 1L  ' })
        .expect(201);

      expect(response.body.upcDescription).toBe('Milk 1L');
    });

    it('keeps the leading zeros of the UPC code', async () => {
      const response = await request(server())
        .post('/products')
        .set(bearer(adminToken))
        .send({ ...INPUT, upcCode: '000012345678' })
        .expect(201);

      expect(response.body.upcCode).toBe('000012345678');
    });

    it.each(['upcCode', 'upcDescription', 'categoryCode', 'subCategoryCode'])(
      'answers 400 naming %s when it is missing, and saves nothing',
      async (field) => {
        const body: Record<string, unknown> = { ...INPUT };
        delete body[field];

        const response = await request(server())
          .post('/products')
          .set(bearer(adminToken))
          .send(body)
          .expect(400);

        const messages: string[] = response.body.message;
        expect(messages.length).toBeGreaterThan(0);
        expect(messages.every((m) => m.startsWith(field))).toBe(true);
        expect(await countProducts()).toBe(0);
      },
    );

    it.each(['12345678901', '7781004349567', '77810043495x', ''])(
      'answers 400 for the upcCode %j',
      async (upcCode) => {
        await request(server())
          .post('/products')
          .set(bearer(adminToken))
          .send({ ...INPUT, upcCode })
          .expect(400);
        expect(await countProducts()).toBe(0);
      },
    );

    it('answers 400 for a blank description', async () => {
      const response = await request(server())
        .post('/products')
        .set(bearer(adminToken))
        .send({ ...INPUT, upcDescription: '   ' })
        .expect(400);

      expect(response.body.message).toContain(
        'upcDescription should not be empty',
      );
    });

    it('answers 400 for a description longer than 255 characters', async () => {
      await request(server())
        .post('/products')
        .set(bearer(adminToken))
        .send({ ...INPUT, upcDescription: 'a'.repeat(256) })
        .expect(400);
    });

    it('answers 400 for an unknown category', async () => {
      const response = await request(server())
        .post('/products')
        .set(bearer(adminToken))
        .send({ ...INPUT, categoryCode: 'XXX' })
        .expect(400);

      expect(response.body.message).toBe('categoryCode XXX does not exist');
      expect(await countProducts()).toBe(0);
    });

    it('answers 400 for an unknown subcategory', async () => {
      const response = await request(server())
        .post('/products')
        .set(bearer(adminToken))
        .send({ ...INPUT, subCategoryCode: 'LAC-XXX' })
        .expect(400);

      expect(response.body.message).toBe(
        'subCategoryCode LAC-XXX does not exist',
      );
    });

    it('answers 400 when the subcategory does not belong to the category', async () => {
      const response = await request(server())
        .post('/products')
        .set(bearer(adminToken))
        .send({ ...INPUT, categoryCode: 'BEB', subCategoryCode: 'LAC-LEC' })
        .expect(400);

      expect(response.body.message).toBe(
        'subCategoryCode LAC-LEC does not belong to category BEB',
      );
      expect(await countProducts()).toBe(0);
    });

    it('answers 409 for an existing upcCode and saves nothing', async () => {
      await seed(INPUT.upcCode, 'Existing');

      const response = await request(server())
        .post('/products')
        .set(bearer(adminToken))
        .send(INPUT)
        .expect(409);

      expect(response.body).toMatchObject({
        statusCode: 409,
        message: `UPC code ${INPUT.upcCode} already exists`,
      });
      expect(await countProducts()).toBe(1);
    });

    it('answers 409, never 500, when the same UPC is created in parallel', async () => {
      const responses = await Promise.all(
        Array.from({ length: 6 }, () =>
          request(server())
            .post('/products')
            .set(bearer(adminToken))
            .send(INPUT),
        ),
      );

      const statuses = responses.map((r) => r.status).sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409, 409, 409, 409, 409]);
      expect(await countProducts()).toBe(1);
    });

    it('answers 403 for a manager and saves nothing', async () => {
      await request(server())
        .post('/products')
        .set(bearer(managerToken))
        .send(INPUT)
        .expect(403);
      expect(await countProducts()).toBe(0);
    });

    it('answers 401 without a token', async () => {
      await request(server()).post('/products').send(INPUT).expect(401);
      expect(await countProducts()).toBe(0);
    });

    it('does not accept the token in the body instead of the header', async () => {
      await request(server())
        .post('/products')
        .send({ ...INPUT, token: adminToken })
        .expect(401);
      expect(await countProducts()).toBe(0);
    });
  });

  describe('PUT /products/:id', () => {
    const REPLACEMENT = {
      upcCode: '795106933306',
      upcDescription: 'Energy drink',
      categoryCode: 'BEB',
      subCategoryCode: 'BEB-ENE',
    };

    it('replaces the editable fields and touches only updatedDate and modifiedBy', async () => {
      const id = await seed(INPUT.upcCode, 'Old name');

      const response = await request(server())
        .put(`/products/${id}`)
        .set(bearer(adminToken))
        .send(REPLACEMENT)
        .expect(200);

      expect(response.body).toMatchObject({ id, ...REPLACEMENT });
      expect(response.body.dateAdded).toBe('2026-01-19T13:52:50Z');
      expect(response.body.addedBy).toBe('seeduser');
      expect(response.body.modifiedBy).toBe(ADMIN.username);
      expect(Date.parse(response.body.updatedDate)).toBeGreaterThan(
        Date.parse('2026-01-19T13:52:50Z'),
      );
      expect(response.body.updatedDate).toMatch(ISO_NO_MS);
    });

    it('ignores audit fields sent by the client', async () => {
      const id = await seed(INPUT.upcCode, 'Old name');

      const response = await request(server())
        .put(`/products/${id}`)
        .set(bearer(adminToken))
        .send({
          ...REPLACEMENT,
          dateAdded: '2000-01-01T00:00:00Z',
          addedBy: 'someone-else',
          modifiedBy: 'someone-else',
          updatedDate: '2000-01-01T00:00:00Z',
        })
        .expect(200);

      expect(response.body.dateAdded).toBe('2026-01-19T13:52:50Z');
      expect(response.body.addedBy).toBe('seeduser');
      expect(response.body.modifiedBy).toBe(ADMIN.username);
    });

    it('lets a product keep its own upcCode', async () => {
      const id = await seed(INPUT.upcCode, 'Old name');

      await request(server())
        .put(`/products/${id}`)
        .set(bearer(adminToken))
        .send({ ...INPUT, upcDescription: 'New name' })
        .expect(200);
    });

    it('keeps updatedDate from falling before dateAdded', async () => {
      const id = await seed(INPUT.upcCode, 'Future', 'LAC-LEC', {
        added: '2999-01-01T00:00:00Z',
        updated: '2999-01-01T00:00:00Z',
      });

      const response = await request(server())
        .put(`/products/${id}`)
        .set(bearer(adminToken))
        .send({ ...INPUT, upcDescription: 'Edited' })
        .expect(200);

      expect(Date.parse(response.body.updatedDate)).toBeGreaterThanOrEqual(
        Date.parse(response.body.dateAdded),
      );
    });

    it('answers 404 for an unknown id', async () => {
      const response = await request(server())
        .put('/products/999999')
        .set(bearer(adminToken))
        .send(INPUT)
        .expect(404);

      expect(response.body.message).toBe('Product 999999 not found');
    });

    it('answers 404, not 500, for an id beyond the integer range', async () => {
      await request(server())
        .put('/products/99999999999')
        .set(bearer(adminToken))
        .send(INPUT)
        .expect(404);
    });

    it('answers 400 for a malformed id', async () => {
      await request(server())
        .put('/products/abc')
        .set(bearer(adminToken))
        .send(INPUT)
        .expect(400);
    });

    it('answers 400 when a required field is missing and changes nothing', async () => {
      const id = await seed(INPUT.upcCode, 'Old name');

      const response = await request(server())
        .put(`/products/${id}`)
        .set(bearer(adminToken))
        .send({ upcDescription: 'Only this' })
        .expect(400);

      expect(response.body.message).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/^upcCode /),
          expect.stringMatching(/^categoryCode /),
          expect.stringMatching(/^subCategoryCode /),
        ]),
      );
      expect((await rowOf(id)).upc_description).toBe('Old name');
    });

    it('answers 400 when the subcategory does not belong to the category', async () => {
      const id = await seed(INPUT.upcCode, 'Old name');

      await request(server())
        .put(`/products/${id}`)
        .set(bearer(adminToken))
        .send({ ...INPUT, categoryCode: 'BEB' })
        .expect(400);
      expect((await rowOf(id)).upc_description).toBe('Old name');
    });

    it("answers 409 for another product's upcCode and changes nothing", async () => {
      await seed('111111111111', 'Other');
      const id = await seed(INPUT.upcCode, 'Mine');

      const response = await request(server())
        .put(`/products/${id}`)
        .set(bearer(adminToken))
        .send({ ...INPUT, upcCode: '111111111111' })
        .expect(409);

      expect(response.body.message).toBe(
        'UPC code 111111111111 already exists',
      );
      const row = await rowOf(id);
      expect(row.upc_code).toBe(INPUT.upcCode);
      expect(row.upc_description).toBe('Mine');
    });

    it('answers 403 for a manager and changes nothing', async () => {
      const id = await seed(INPUT.upcCode, 'Old name');

      await request(server())
        .put(`/products/${id}`)
        .set(bearer(managerToken))
        .send(REPLACEMENT)
        .expect(403);
      expect((await rowOf(id)).upc_description).toBe('Old name');
    });

    it('answers 401 without a token', async () => {
      await request(server()).put('/products/1').send(INPUT).expect(401);
    });
  });

  describe('PATCH /products/:id', () => {
    it('updates only the sent fields', async () => {
      const id = await seed(INPUT.upcCode, 'Old name');

      const response = await request(server())
        .patch(`/products/${id}`)
        .set(bearer(adminToken))
        .send({ upcDescription: 'New name' })
        .expect(200);

      expect(response.body).toMatchObject({
        id,
        upcCode: INPUT.upcCode,
        upcDescription: 'New name',
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-LEC',
        addedBy: 'seeduser',
        modifiedBy: ADMIN.username,
      });
      expect(response.body.dateAdded).toBe('2026-01-19T13:52:50Z');
    });

    it('moves to another subcategory of the same category', async () => {
      const id = await seed(INPUT.upcCode, 'Old name');

      const response = await request(server())
        .patch(`/products/${id}`)
        .set(bearer(adminToken))
        .send({ subCategoryCode: 'LAC-YOG' })
        .expect(200);

      expect(response.body.subCategoryCode).toBe('LAC-YOG');
      expect(response.body.categoryCode).toBe('LAC');
    });

    it('moves to another category when the new pair is valid', async () => {
      const id = await seed(INPUT.upcCode, 'Old name');

      const response = await request(server())
        .patch(`/products/${id}`)
        .set(bearer(adminToken))
        .send({ categoryCode: 'BEB', subCategoryCode: 'BEB-ENE' })
        .expect(200);

      expect(response.body).toMatchObject({
        categoryCode: 'BEB',
        subCategoryCode: 'BEB-ENE',
      });
    });

    it('validates the pair against the stored subcategory when only the category is sent', async () => {
      const id = await seed(INPUT.upcCode, 'Old name');

      const response = await request(server())
        .patch(`/products/${id}`)
        .set(bearer(adminToken))
        .send({ categoryCode: 'BEB' })
        .expect(400);

      expect(response.body.message).toBe(
        'subCategoryCode LAC-LEC does not belong to category BEB',
      );
      expect((await rowOf(id)).upc_description).toBe('Old name');
    });

    it('validates the pair against the stored category when only the subcategory is sent', async () => {
      const id = await seed(INPUT.upcCode, 'Old name');

      await request(server())
        .patch(`/products/${id}`)
        .set(bearer(adminToken))
        .send({ subCategoryCode: 'BEB-ENE' })
        .expect(400);
    });

    it('answers 400 for a body with no editable field', async () => {
      const id = await seed(INPUT.upcCode, 'Old name');

      const response = await request(server())
        .patch(`/products/${id}`)
        .set(bearer(adminToken))
        .send({ dateAdded: '2000-01-01T00:00:00Z', token: 'x' })
        .expect(400);

      expect(response.body.message).toBe(
        'at least one editable field is required',
      );
    });

    it('answers 400 for a blank description', async () => {
      const id = await seed(INPUT.upcCode, 'Old name');

      await request(server())
        .patch(`/products/${id}`)
        .set(bearer(adminToken))
        .send({ upcDescription: '  ' })
        .expect(400);
    });

    it("answers 409 for another product's upcCode", async () => {
      await seed('111111111111', 'Other');
      const id = await seed(INPUT.upcCode, 'Mine');

      await request(server())
        .patch(`/products/${id}`)
        .set(bearer(adminToken))
        .send({ upcCode: '111111111111' })
        .expect(409);
      expect((await rowOf(id)).upc_code).toBe(INPUT.upcCode);
    });

    it('answers 404 for an unknown id', async () => {
      await request(server())
        .patch('/products/999999')
        .set(bearer(adminToken))
        .send({ upcDescription: 'x' })
        .expect(404);
    });

    it('answers 403 for a manager and changes nothing', async () => {
      const id = await seed(INPUT.upcCode, 'Old name');

      await request(server())
        .patch(`/products/${id}`)
        .set(bearer(managerToken))
        .send({ upcDescription: 'Hacked' })
        .expect(403);
      expect((await rowOf(id)).upc_description).toBe('Old name');
    });

    it('answers 401 without a token', async () => {
      await request(server())
        .patch('/products/1')
        .send({ upcDescription: 'x' })
        .expect(401);
    });
  });

  describe('DELETE /products/:id', () => {
    it('deletes the product and answers 204 with no body', async () => {
      const id = await seed(INPUT.upcCode, 'Doomed');

      const response = await request(server())
        .delete(`/products/${id}`)
        .set(bearer(adminToken))
        .expect(204);

      expect(response.body).toEqual({});
      expect(await countProducts()).toBe(0);
      await request(server())
        .get(`/products/${id}`)
        .set(bearer(adminToken))
        .expect(404);
    });

    it('answers 404 for an unknown id and for a second delete', async () => {
      const id = await seed(INPUT.upcCode, 'Doomed');
      await request(server())
        .delete(`/products/${id}`)
        .set(bearer(adminToken))
        .expect(204);

      const response = await request(server())
        .delete(`/products/${id}`)
        .set(bearer(adminToken))
        .expect(404);

      expect(response.body.message).toBe(`Product ${id} not found`);
    });

    it('answers 404, not 500, for an id beyond the integer range', async () => {
      await request(server())
        .delete('/products/99999999999')
        .set(bearer(adminToken))
        .expect(404);
    });

    it('answers 400 for a malformed id', async () => {
      await request(server())
        .delete('/products/abc')
        .set(bearer(adminToken))
        .expect(400);
    });

    it('answers 403 for a manager and keeps the row', async () => {
      const id = await seed(INPUT.upcCode, 'Safe');

      await request(server())
        .delete(`/products/${id}`)
        .set(bearer(managerToken))
        .expect(403);
      expect(await countProducts()).toBe(1);
    });

    it('answers 401 without a token and keeps the row', async () => {
      const id = await seed(INPUT.upcCode, 'Safe');

      await request(server()).delete(`/products/${id}`).expect(401);
      expect(await countProducts()).toBe(1);
    });

    it('does not offer the PDF delete-by-GET route (Q-2)', async () => {
      const id = await seed(INPUT.upcCode, 'Safe');

      await request(server())
        .get(`/products/${id}/delete`)
        .set(bearer(adminToken))
        .expect(404);
      expect(await countProducts()).toBe(1);
    });
  });
});
