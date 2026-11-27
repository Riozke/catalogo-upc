import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  // AppModule loads its real migrations: this proves the full app boots.
  // The root route sits behind the global JWT guard (HU-BE-03).
  it('/ (GET) answers 401 without a token', () => {
    return request(app.getHttpServer()).get('/').expect(401);
  });

  it('/ (GET) answers 200 with a valid token', async () => {
    const token = await app
      .get(JwtService)
      .signAsync({ sub: 1, username: 'admin@prueba.local', role: 'admin' });
    return request(app.getHttpServer())
      .get('/')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect('Hello World!');
  });

  afterEach(async () => {
    await app.close();
  });
});
