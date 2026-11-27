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
import { CategoriesModule } from '../src/categories/categories.module.js';
import { ProductsModule } from '../src/products/products.module.js';
import { User } from '../src/users/user.entity.js';

// Needs the docker-compose PostgreSQL (make db-up). Runs against a throwaway
// database created and dropped here, with explicit entities and migrations
// because Vitest cannot load the `.ts` globs that AppModule uses.
//
// Role matrix (HU-BE-04): every product and category route against admin,
// manager, and no token. It does not repeat the validation cases of
// products-write; it proves who may do what, and in which order the checks run.

const E2E_DATABASE = 'productos_upc_roles_e2e';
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
    ProductsModule,
    CategoriesModule,
  ],
  providers: [
    { provide: APP_PIPE, useValue: new ValidationPipe({ whitelist: true }) },
  ],
})
class TestAppModule {}

const FORBIDDEN = {
  statusCode: 403,
  message: 'Forbidden resource',
  error: 'Forbidden',
};

const VALID_BODY = {
  upcCode: '555500001111',
  upcDescription: 'Cheese 500g',
  categoryCode: 'LAC',
  subCategoryCode: 'LAC-LEC',
};

describe('role matrix (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let adminToken: string;
  let managerToken: string;
  let productId: number;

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
         ('BEB-ENE', 'BEB-ENE', (SELECT id FROM categories WHERE code = 'BEB'))`,
    );
    const rows = await db.query(
      `INSERT INTO products (upc_code, upc_description, subcategory_id, date_added, updated_date, added_by, modified_by)
       VALUES ('778100434956', 'Milk 1L', (SELECT id FROM subcategories WHERE code = 'LAC-LEC'),
               '2026-01-19T13:52:50Z', '2026-01-31T14:36:50Z', 'mrivera', 'kmartinez')
       RETURNING id`,
    );
    productId = rows[0].id;

    adminToken = await login(ADMIN);
    managerToken = await login(MANAGER);
  });

  afterAll(async () => {
    await app.close();
    await withAdminConnection(async (admin) => {
      await admin.query(`DROP DATABASE IF EXISTS ${E2E_DATABASE} WITH (FORCE)`);
    });
  });

  const server = () => app.getHttpServer();
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
  const snapshot = () =>
    db.query(`SELECT * FROM products ORDER BY id`) as Promise<unknown[]>;

  // The routes are built per test because the product id is known only after
  // the seed runs.
  const readRoutes = () => [
    '/products',
    `/products/${productId}`,
    '/categories',
    '/categories/LAC/subcategories',
  ];

  describe('reads', () => {
    it.each([0, 1, 2, 3])(
      'gives a manager the same body as an admin (route %i)',
      async (index) => {
        const path = readRoutes()[index];
        const asAdmin = await request(server())
          .get(path)
          .set(bearer(adminToken))
          .expect(200);
        const asManager = await request(server())
          .get(path)
          .set(bearer(managerToken))
          .expect(200);

        expect(asManager.body).toEqual(asAdmin.body);
        expect(asManager.body).not.toEqual([]);
      },
    );

    it.each([0, 1, 2, 3])(
      'answers 401 without a token (route %i)',
      async (index) => {
        const response = await request(server())
          .get(readRoutes()[index])
          .expect(401);
        expect(response.body.statusCode).toBe(401);
      },
    );
  });

  describe('manager writes', () => {
    // Each case is a write a manager must never complete. Bodies are valid
    // where the route has one, so only the role can explain the refusal.
    const writes = () => [
      {
        name: 'POST',
        send: (t: string) =>
          request(server()).post('/products').set(bearer(t)).send(VALID_BODY),
      },
      {
        name: 'PUT',
        send: (t: string) =>
          request(server())
            .put(`/products/${productId}`)
            .set(bearer(t))
            .send(VALID_BODY),
      },
      {
        name: 'PATCH',
        send: (t: string) =>
          request(server())
            .patch(`/products/${productId}`)
            .set(bearer(t))
            .send({ upcDescription: 'Changed' }),
      },
      {
        name: 'DELETE',
        send: (t: string) =>
          request(server()).delete(`/products/${productId}`).set(bearer(t)),
      },
    ];

    it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
      'answers 403 with the three-field body on %s and changes nothing',
      async (method) => {
        const before = await snapshot();
        const write = writes().find((w) => w.name === method)!;

        const response = await write.send(managerToken);

        expect(response.status).toBe(403);
        expect(response.body).toEqual(FORBIDDEN);
        expect(await snapshot()).toEqual(before);
      },
    );

    it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
      'answers 401, not 403, on %s without a token',
      async (method) => {
        const before = await snapshot();
        const write = writes().find((w) => w.name === method)!;

        const response = await write.send('');

        expect(response.status).toBe(401);
        expect(await snapshot()).toEqual(before);
      },
    );
  });

  describe('guard order', () => {
    it('answers 403 before validation on an empty body', async () => {
      const response = await request(server())
        .post('/products')
        .set(bearer(managerToken))
        .send({})
        .expect(403);
      expect(response.body).toEqual(FORBIDDEN);
    });

    it('answers 403 before validation on a forbidden field value', async () => {
      const response = await request(server())
        .put(`/products/${productId}`)
        .set(bearer(managerToken))
        .send({ upcCode: 'not-digits' })
        .expect(403);
      expect(response.body).toEqual(FORBIDDEN);
    });

    it.each(['put', 'patch', 'delete'] as const)(
      'answers 403 before the lookup on %s of an unknown id',
      async (method) => {
        const response = await request(server())
          [method]('/products/999999')
          .set(bearer(managerToken))
          .send(VALID_BODY)
          .expect(403);
        expect(response.body).toEqual(FORBIDDEN);
      },
    );

    it.each(['put', 'patch', 'delete'] as const)(
      'answers 403 before the id check on %s of a malformed id',
      async (method) => {
        const response = await request(server())
          [method]('/products/abc')
          .set(bearer(managerToken))
          .send(VALID_BODY)
          .expect(403);
        expect(response.body).toEqual(FORBIDDEN);
      },
    );

    it('lets an admin see the real error that the manager was spared', async () => {
      await request(server())
        .put('/products/999999')
        .set(bearer(adminToken))
        .send(VALID_BODY)
        .expect(404);
      await request(server())
        .post('/products')
        .set(bearer(adminToken))
        .send({})
        .expect(400);
    });
  });

  describe('the PDF delete link', () => {
    it.each([
      ['a manager', () => bearer(managerToken)],
      ['an admin', () => bearer(adminToken)],
    ] as const)(
      'answers 404 for %s and deletes nothing',
      async (_who, headers) => {
        const before = await snapshot();

        await request(server())
          .get(`/products/${productId}/delete`)
          .set(headers())
          .expect(404);

        expect(await snapshot()).toEqual(before);
      },
    );
  });
});
