import { jest } from '@jest/globals';
import { APP_PIPE } from '@nestjs/core';
import {
  Controller,
  Get,
  Logger,
  Module,
  NotFoundException,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AuthModule } from '../src/auth/auth.module.js';
import { Category } from '../src/catalog/category.entity.js';
import { Product } from '../src/catalog/product.entity.js';
import { SubCategory } from '../src/catalog/sub-category.entity.js';
import { UNEXPECTED_ERROR_FILTER } from '../src/common/unexpected-error.filter.js';
import { config } from '../src/config.js';
import { CreateCatalog1795806111027 } from '../src/db/migrations/1795806111027-CreateCatalog.js';
import { UsernameLowercase1795807291638 } from '../src/db/migrations/1795807291638-UsernameLowercase.js';
import { ProductsModule } from '../src/products/products.module.js';
import { User } from '../src/users/user.entity.js';

// Needs the docker-compose PostgreSQL (make db-up). The filter is registered
// through the same UNEXPECTED_ERROR_FILTER provider that AppModule uses.

const E2E_DATABASE = 'productos_upc_errors_e2e';
const ADMIN = { username: 'admin@prueba.local', password: 'Admin123!' };
// 70 characters: valid for users.username (255) but too long for the
// products.added_by column (64), so a real create fails inside PostgreSQL.
const LONG_ADMIN = {
  username: `long-${'x'.repeat(65)}`,
  password: 'Admin123!',
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function urlFor(database: string): string {
  const url = new URL(config.databaseUrl);
  url.pathname = `/${database}`;
  return url.toString();
}

@Controller('probe')
class ProbeController {
  @Get('boom')
  boom(): never {
    throw new Error('SELECT secret FROM users WHERE password = hunter2');
  }

  @Get('missing')
  missing(): never {
    throw new NotFoundException('Probe thing not found');
  }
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
  controllers: [ProbeController],
  providers: [
    { provide: APP_PIPE, useValue: new ValidationPipe({ whitelist: true }) },
    UNEXPECTED_ERROR_FILTER,
  ],
})
class TestAppModule {}

describe('unexpected error handling (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let adminToken: string;
  let longToken: string;
  let logged: jest.SpiedFunction<Logger['error']>;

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

    for (const user of [ADMIN, LONG_ADMIN]) {
      await db.query(
        `INSERT INTO users (username, password_hash, role) VALUES ($1, $2, 'admin')`,
        [user.username, await bcrypt.hash(user.password, 4)],
      );
    }
    await db.query(`INSERT INTO categories (code, name) VALUES ('LAC', 'LAC')`);
    await db.query(
      `INSERT INTO subcategories (code, name, category_id)
       VALUES ('LAC-LEC', 'LAC-LEC', (SELECT id FROM categories WHERE code = 'LAC'))`,
    );
    adminToken = await login(ADMIN);
    longToken = await login(LONG_ADMIN);
  });

  beforeEach(() => {
    logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    logged.mockRestore();
  });

  afterAll(async () => {
    await app.close();
    await withAdminConnection(async (admin) => {
      await admin.query(`DROP DATABASE IF EXISTS ${E2E_DATABASE} WITH (FORCE)`);
    });
  });

  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  it('answers a thrown error with the generic 500 and an errorId', async () => {
    const response = await request(app.getHttpServer())
      .get('/probe/boom')
      .set(bearer(adminToken))
      .expect(500);

    expect(response.body).toEqual({
      statusCode: 500,
      message: 'Unexpected error',
      errorId: expect.stringMatching(UUID),
    });
    expect(response.text).not.toContain('hunter2');
    expect(response.text).not.toContain('SELECT');
  });

  it('logs the technical detail under the errorId that was returned', async () => {
    const response = await request(app.getHttpServer())
      .get('/probe/boom')
      .set(bearer(adminToken))
      .expect(500);

    expect(logged).toHaveBeenCalledTimes(1);
    const [message, stack] = logged.mock.calls[0]!;
    expect(message).toContain(response.body.errorId);
    expect(message).toContain('GET /probe/boom');
    expect(message).toContain('hunter2');
    expect(String(stack)).toContain('ProbeController');
  });

  it('turns a real database failure into the same generic 500', async () => {
    const response = await request(app.getHttpServer())
      .post('/products')
      .set(bearer(longToken))
      .send({
        upcCode: '778100434956',
        upcDescription: 'Milk 1L',
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-LEC',
      })
      .expect(500);

    expect(response.body).toEqual({
      statusCode: 500,
      message: 'Unexpected error',
      errorId: expect.stringMatching(UUID),
    });
    for (const leak of [
      'varchar',
      'character varying',
      'too long',
      'added_by',
    ]) {
      expect(response.text).not.toContain(leak);
    }
    // The detail support needs is in the log, under the same id.
    const [message] = logged.mock.calls[0]!;
    expect(message).toContain(response.body.errorId);
    expect(message).toContain('value too long');
    const rows = await db.query(`SELECT count(*)::int AS n FROM products`);
    expect(rows[0].n).toBe(0);
  });

  it('leaves HTTP exceptions as they were: 404, 400, 401 keep their own bodies', async () => {
    const notFound = await request(app.getHttpServer())
      .get('/probe/missing')
      .set(bearer(adminToken))
      .expect(404);
    expect(notFound.body).toEqual({
      message: 'Probe thing not found',
      error: 'Not Found',
      statusCode: 404,
    });

    const badRequest = await request(app.getHttpServer())
      .post('/products')
      .set(bearer(adminToken))
      .send({})
      .expect(400);
    expect(badRequest.body.error).toBe('Bad Request');
    expect(Array.isArray(badRequest.body.message)).toBe(true);

    const unauthorized = await request(app.getHttpServer())
      .get('/probe/boom')
      .expect(401);
    expect(unauthorized.body.statusCode).toBe(401);

    for (const body of [notFound.body, badRequest.body, unauthorized.body]) {
      expect(body).not.toHaveProperty('errorId');
    }
    expect(logged).not.toHaveBeenCalled();
  });

  it('gives two failures two different errorIds', async () => {
    const [a, b] = await Promise.all([
      request(app.getHttpServer()).get('/probe/boom').set(bearer(adminToken)),
      request(app.getHttpServer()).get('/probe/boom').set(bearer(adminToken)),
    ]);

    expect(a.body.errorId).not.toBe(b.body.errorId);
  });
});
