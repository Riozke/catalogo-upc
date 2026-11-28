import { jest } from '@jest/globals';
import { Logger, Module, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AuthModule } from '../src/auth/auth.module.js';
import { Category } from '../src/catalog/category.entity.js';
import { Product } from '../src/catalog/product.entity.js';
import { SubCategory } from '../src/catalog/sub-category.entity.js';
import { config } from '../src/config.js';
import { HealthModule } from '../src/health/health.module.js';
import { ProductsModule } from '../src/products/products.module.js';
import { User } from '../src/users/user.entity.js';

// Needs the docker-compose PostgreSQL (make db-up). The tables are not
// created: /health only needs a connection, and GET /products is only used to
// prove that the other routes still answer 401 without a token.

const E2E_DATABASE = 'productos_upc_health_e2e';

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
      extra: { connectionTimeoutMillis: 2000 },
    }),
    AuthModule,
    ProductsModule,
    HealthModule,
  ],
})
class TestAppModule {}

describe('GET /health (e2e)', () => {
  let app: INestApplication;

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
  });

  afterAll(async () => {
    await app.close();
    await withAdminConnection(async (admin) => {
      await admin.query(`DROP DATABASE IF EXISTS ${E2E_DATABASE} WITH (FORCE)`);
    });
  });

  it('answers 200 {status, db} without a token when the database is up', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200);
    expect(response.body).toEqual({ status: 'ok', db: 'up' });
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('ignores a bad token on this public route', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .set('Authorization', 'Bearer not-a-token')
      .expect(200);
  });

  it('accepts only GET', async () => {
    await request(app.getHttpServer()).post('/health').expect(404);
    await request(app.getHttpServer()).delete('/health').expect(404);
  });

  it('keeps every other route protected', async () => {
    await request(app.getHttpServer()).get('/products').expect(401);
  });

  it('answers 503 {status, db} with no-store, fast and without detail, when the database is gone', async () => {
    const logged = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    await withAdminConnection(async (admin) => {
      await admin.query(`DROP DATABASE ${E2E_DATABASE} WITH (FORCE)`);
    });

    const started = Date.now();
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(503);
    expect(Date.now() - started).toBeLessThan(3000);
    expect(response.body).toEqual({ status: 'error', db: 'down' });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.text).not.toMatch(/productos_upc|does not exist|ECONN/);
    expect(logged).toHaveBeenCalledTimes(1);
    logged.mockRestore();
  });
});
