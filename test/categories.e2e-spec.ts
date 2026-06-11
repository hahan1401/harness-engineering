import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';

// E2E: real HTTP routes against real Postgres (no mocks). This is the test that
// actually proves the feature pipeline works end to end (L10).
describe('Categories (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    // main.ts isn't executed in tests, so re-apply the global pipe to exercise
    // request validation the same way production does.
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    // Clean slate so reruns are deterministic.
    await app.get(DataSource).query('DELETE FROM category');
  });

  afterAll(async () => {
    await app.close();
  });

  it('full lifecycle: create -> get -> list -> delete -> 404', async () => {
    // create
    const created = await request(app.getHttpServer())
      .post('/categories')
      .send({ name: 'Food' })
      .expect(201);
    const createdBody = created.body as { id: string; name: string };
    expect(createdBody.id).toEqual(expect.any(String));
    expect(createdBody.name).toBe('Food');
    const id = createdBody.id;

    // get one
    await request(app.getHttpServer())
      .get(`/categories/${id}`)
      .expect(200)
      .expect((res) =>
        expect((res.body as { name: string }).name).toBe('Food'),
      );

    // list
    await request(app.getHttpServer())
      .get('/categories')
      .expect(200)
      .expect((res) => expect(res.body as unknown[]).toHaveLength(1));

    // delete -> 204
    await request(app.getHttpServer()).delete(`/categories/${id}`).expect(204);

    // now missing -> 404
    await request(app.getHttpServer()).get(`/categories/${id}`).expect(404);
  });

  it('rejects a duplicate name case-insensitively with 400', async () => {
    await request(app.getHttpServer())
      .post('/categories')
      .send({ name: 'Transport' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/categories')
      .send({ name: 'transport' })
      .expect(400);
  });

  it('rejects an empty name with 400 (validation pipe)', async () => {
    await request(app.getHttpServer())
      .post('/categories')
      .send({ name: '' })
      .expect(400);
  });

  it('rejects a malformed uuid with 400 (ParseUUIDPipe)', async () => {
    await request(app.getHttpServer())
      .get('/categories/not-a-uuid')
      .expect(400);
  });
});
