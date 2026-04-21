import { mkdtemp, rm } from 'node:fs/promises';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import request from 'supertest';
import { AppModule } from './../src/app.module';

describe('AuthController (e2e)', () => {
  let app: INestApplication;
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(tmpdir(), 'nest-auth-e2e-'));
    process.env.USERS_FILE_PATH = path.join(tempDir, 'users.json');

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    delete process.env.USERS_FILE_PATH;
    await app.close();
    await rm(tempDir, { recursive: true, force: true });
  });

  it('/auth/register (POST)', () => {
    return request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'teste@email.com', password: '123456' })
      .expect(201)
      .expect(({ body }) => {
        expect(body.success).toBe(true);
        expect(body.user.email).toBe('teste@email.com');
      });
  });

  it('/auth/login (POST)', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'teste@email.com', password: '123456' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'teste@email.com', password: '123456' })
      .expect(200)
      .expect(({ body }) => {
        expect(body.success).toBe(true);
        expect(body.message).toBe('Login realizado com sucesso');
      });
  });
});
