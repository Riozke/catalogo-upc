import { Body, Controller, Get, Post } from '@nestjs/common';
import { Module, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_PIPE } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AuthModule } from '../src/auth/auth.module.js';
import {
  resetPassword,
  ResetPasswordError,
} from '../src/auth/reset-password.js';
import { Roles } from '../src/auth/roles.decorator.js';
import { config } from '../src/config.js';
import { buildCorsOptions } from '../src/cors.js';
import { CreateCatalog1795806111027 } from '../src/db/migrations/1795806111027-CreateCatalog.js';
import { UsernameLowercase1795807291638 } from '../src/db/migrations/1795807291638-UsernameLowercase.js';
import { User } from '../src/users/user.entity.js';

// Needs the docker-compose PostgreSQL (make db-up). Runs against a throwaway
// database created and dropped here. The products and categories endpoints do
// not exist yet (HU-BE-02), so a probe controller stands in: one route open to
// any logged-in user and one restricted to admins, as the real ones will be.

const E2E_DATABASE = 'productos_upc_auth_e2e';
const ADMIN = { username: 'admin@prueba.local', password: 'Admin123!' };
const MANAGER = { username: 'manager@prueba.local', password: 'Manager123!' };
const ALLOWED_ORIGIN = 'http://localhost:3001';

function urlFor(database: string): string {
  const url = new URL(config.databaseUrl);
  url.pathname = `/${database}`;
  return url.toString();
}

@Controller('probe')
class ProbeController {
  @Get()
  read() {
    return { ok: true };
  }

  @Post()
  @Roles('admin')
  write(@Body() body: unknown) {
    return { created: body };
  }
}

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: urlFor(E2E_DATABASE),
      entities: [User],
      migrations: [CreateCatalog1795806111027, UsernameLowercase1795807291638],
      migrationsRun: true,
    }),
    AuthModule,
  ],
  controllers: [ProbeController],
  providers: [
    { provide: APP_PIPE, useValue: new ValidationPipe({ whitelist: true }) },
  ],
})
class TestAppModule {}

describe('authentication (e2e)', () => {
  let app: INestApplication;
  let jwt: JwtService;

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
    app.enableCors(buildCorsOptions(config.webOrigins));
    await app.init();
    jwt = app.get(JwtService);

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
  });

  afterAll(async () => {
    await app.close();
    await withAdminConnection(async (admin) => {
      await admin.query(`DROP DATABASE IF EXISTS ${E2E_DATABASE} WITH (FORCE)`);
    });
  });

  async function tokenFor(credentials: typeof ADMIN): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send(credentials)
      .expect(200);
    return response.body.accessToken;
  }

  describe('POST /auth/login', () => {
    it('returns an HS256 token with the role for valid credentials', async () => {
      const token = await tokenFor(ADMIN);

      const claims = await jwt.verifyAsync(token, { algorithms: ['HS256'] });
      expect(claims).toMatchObject({ username: ADMIN.username, role: 'admin' });
    });

    it('accepts the username in another case', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ ...ADMIN, username: 'ADMIN@Prueba.Local' })
        .expect(200);
    });

    it('answers the same 401 for a wrong password and an unknown user', async () => {
      const wrongPassword = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ ...ADMIN, password: 'wrong' })
        .expect(401);
      const unknownUser = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: 'ghost@prueba.local', password: 'wrong' })
        .expect(401);

      expect(wrongPassword.body).toEqual(unknownUser.body);
      expect(wrongPassword.body.message).toBe('Invalid username or password');
    });

    it('answers 400 for an empty username', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: '', password: 'x' })
        .expect(400);

      expect(response.body.message).toContain('username should not be empty');
    });

    it('does not offer a GET login', async () => {
      await request(app.getHttpServer())
        .get('/auth/login')
        .query(ADMIN)
        .expect(404);
    });
  });

  describe('protected routes', () => {
    it('answers 401 without a token', async () => {
      const response = await request(app.getHttpServer())
        .get('/probe')
        .expect(401);

      expect(response.body.message).toBe('Unauthorized');
    });

    it('answers 401 for a malformed, forged, expired or non-HS256 token', async () => {
      const claims = { sub: 1, username: ADMIN.username, role: 'admin' };
      const forged = await new JwtService({ secret: 'attacker' }).signAsync(
        claims,
      );
      const expired = await jwt.signAsync(claims, { expiresIn: -10 });
      const hs512 = await jwt.signAsync(claims, { algorithm: 'HS512' });

      for (const token of ['garbage', forged, expired, hs512]) {
        await request(app.getHttpServer())
          .get('/probe')
          .set('Authorization', `Bearer ${token}`)
          .expect(401);
      }
    });

    it('ignores X-Jwt-Secret: a token signed with the header secret is rejected', async () => {
      const claims = { sub: 1, username: ADMIN.username, role: 'admin' };
      const forged = await new JwtService({ secret: 'attacker' }).signAsync(
        claims,
      );

      await request(app.getHttpServer())
        .get('/probe')
        .set('Authorization', `Bearer ${forged}`)
        .set('X-Jwt-Secret', 'attacker')
        .expect(401);
    });

    it('lets a manager read', async () => {
      await request(app.getHttpServer())
        .get('/probe')
        .set('Authorization', `Bearer ${await tokenFor(MANAGER)}`)
        .expect(200);
    });

    it('answers 403 when a manager writes', async () => {
      const response = await request(app.getHttpServer())
        .post('/probe')
        .set('Authorization', `Bearer ${await tokenFor(MANAGER)}`)
        .send({ name: 'x' })
        .expect(403);

      expect(response.body.message).toBe('Forbidden resource');
    });

    it('lets an admin write', async () => {
      await request(app.getHttpServer())
        .post('/probe')
        .set('Authorization', `Bearer ${await tokenFor(ADMIN)}`)
        .send({ name: 'x' })
        .expect(201);
    });
  });

  describe('CORS', () => {
    it('allows every origin listed in WEB_ORIGINS', async () => {
      for (const origin of [ALLOWED_ORIGIN, 'https://app.example.com']) {
        const response = await request(app.getHttpServer())
          .options('/probe')
          .set('Origin', origin)
          .set('Access-Control-Request-Method', 'GET')
          .expect(204);

        expect(response.headers['access-control-allow-origin']).toBe(origin);
      }
    });

    it('sends no CORS headers to an origin that is not listed', async () => {
      const response = await request(app.getHttpServer())
        .options('/probe')
        .set('Origin', 'https://evil.example.com')
        .set('Access-Control-Request-Method', 'GET');

      expect(response.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('password reset command', () => {
    const SUPPORT_USER = {
      username: 'forgetful@prueba.local',
      password: 'Old-password-1',
    };

    beforeEach(async () => {
      await app.get(DataSource).query(
        `INSERT INTO users (username, password_hash, role) VALUES ($1, $2, 'manager')
           ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
        [SUPPORT_USER.username, await bcrypt.hash(SUPPORT_USER.password, 4)],
      );
    });

    const login = (password: string) =>
      request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: SUPPORT_USER.username, password });

    it('lets the user log in with the new password and not with the old one', async () => {
      await resetPassword(
        app.get(DataSource),
        SUPPORT_USER.username,
        'New-password-2',
      );

      await login('New-password-2').expect(200);
      await login(SUPPORT_USER.password).expect(401);
    });

    it('stores a bcrypt hash, never the plain password', async () => {
      await resetPassword(
        app.get(DataSource),
        SUPPORT_USER.username,
        'New-password-2',
      );

      const [row] = await app
        .get(DataSource)
        .query(`SELECT password_hash FROM users WHERE username = $1`, [
          SUPPORT_USER.username,
        ]);
      expect(row.password_hash).toMatch(/^\$2[aby]\$\d\d\$/);
      expect(row.password_hash).not.toContain('New-password-2');
      expect(await bcrypt.compare('New-password-2', row.password_hash)).toBe(
        true,
      );
    });

    it('finds the user whatever the case of the given username', async () => {
      await resetPassword(
        app.get(DataSource),
        ' Forgetful@PRUEBA.local ',
        'New-password-2',
      );

      await login('New-password-2').expect(200);
    });

    it('fails clearly for an unknown user and changes nobody', async () => {
      const before = await app
        .get(DataSource)
        .query(`SELECT username, password_hash FROM users ORDER BY id`);

      await expect(
        resetPassword(app.get(DataSource), 'ghost@prueba.local', 'whatever'),
      ).rejects.toThrow(
        new ResetPasswordError('No user named "ghost@prueba.local"'),
      );

      expect(
        await app
          .get(DataSource)
          .query(`SELECT username, password_hash FROM users ORDER BY id`),
      ).toEqual(before);
    });
  });
});
