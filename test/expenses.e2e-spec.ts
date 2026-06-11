import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';

// E2E: real HTTP routes against real Postgres (no mocks). Proves the expense
// pipeline (validation pipe, category FK check, TypeORM, status codes) works (L10).
describe('Expenses (e2e)', () => {
  let app: INestApplication<App>;
  let categoryId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    // main.ts isn't executed in tests, so re-apply the global pipe to exercise
    // request validation the same way production does.
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    // Clean slate so reruns are deterministic. Expenses first (no FK constraint,
    // but keep order intuitive), then categories.
    const ds = app.get(DataSource);
    await ds.query('DELETE FROM expense');
    await ds.query('DELETE FROM category');

    // Seed a category the expenses can reference.
    const created = await request(app.getHttpServer())
      .post('/categories')
      .send({ name: 'Food' })
      .expect(201);
    categoryId = (created.body as { id: string }).id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('full lifecycle: create -> get -> list -> delete -> 404', async () => {
    // create
    const created = await request(app.getHttpServer())
      .post('/expenses')
      .send({
        amountCents: 1299,
        categoryId,
        note: 'lunch',
        date: '2026-06-12',
      })
      .expect(201);
    const body = created.body as {
      id: string;
      amountCents: number;
      categoryId: string;
      note: string | null;
      date: string | null;
    };
    expect(body.id).toEqual(expect.any(String));
    expect(body.amountCents).toBe(1299);
    expect(body.categoryId).toBe(categoryId);
    expect(body.note).toBe('lunch');
    const id = body.id;

    // get one
    await request(app.getHttpServer())
      .get(`/expenses/${id}`)
      .expect(200)
      .expect((res) =>
        expect((res.body as { amountCents: number }).amountCents).toBe(1299),
      );

    // list
    await request(app.getHttpServer())
      .get('/expenses')
      .expect(200)
      .expect((res) => expect(res.body as unknown[]).toHaveLength(1));

    // delete -> 204
    await request(app.getHttpServer()).delete(`/expenses/${id}`).expect(204);

    // now missing -> 404
    await request(app.getHttpServer()).get(`/expenses/${id}`).expect(404);
  });

  it('filters the list by categoryId', async () => {
    // a second category with its own expense
    const otherCat = await request(app.getHttpServer())
      .post('/categories')
      .send({ name: 'Transport' })
      .expect(201);
    const otherId = (otherCat.body as { id: string }).id;

    await request(app.getHttpServer())
      .post('/expenses')
      .send({ amountCents: 200, categoryId })
      .expect(201);
    await request(app.getHttpServer())
      .post('/expenses')
      .send({ amountCents: 999, categoryId: otherId })
      .expect(201);

    await request(app.getHttpServer())
      .get(`/expenses?categoryId=${otherId}`)
      .expect(200)
      .expect((res) => {
        const rows = res.body as { categoryId: string }[];
        expect(rows).toHaveLength(1);
        expect(rows[0].categoryId).toBe(otherId);
      });
  });

  it('rejects an unknown categoryId with 400', async () => {
    await request(app.getHttpServer())
      .post('/expenses')
      .send({
        amountCents: 500,
        categoryId: '00000000-0000-0000-0000-000000000000',
      })
      .expect(400);
  });

  it('rejects a non-positive amount with 400 (validation pipe)', async () => {
    await request(app.getHttpServer())
      .post('/expenses')
      .send({ amountCents: 0, categoryId })
      .expect(400);
  });

  it('rejects a non-integer amount with 400 (validation pipe)', async () => {
    await request(app.getHttpServer())
      .post('/expenses')
      .send({ amountCents: 12.5, categoryId })
      .expect(400);
  });

  it('rejects a malformed uuid with 400 (ParseUUIDPipe)', async () => {
    await request(app.getHttpServer()).get('/expenses/not-a-uuid').expect(400);
  });
});
