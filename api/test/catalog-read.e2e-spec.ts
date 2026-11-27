import { APP_PIPE } from '@nestjs/core';
import { Module, ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AuthModule } from '../src/auth/auth.module.js';
import { CategoriesModule } from '../src/categories/categories.module.js';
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
});
