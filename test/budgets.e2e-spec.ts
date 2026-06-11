import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';

// E2E: real HTTP routes against real Postgres (no mocks). Proves the budget
// pipeline (validation pipe, category FK check, spend aggregation across
// expenses, status codes) actually works end to end (L10).
describe('Budgets (e2e)', () => {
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

    // Clean slate so reruns are deterministic.
    const ds = app.get(DataSource);
    await ds.query('DELETE FROM budget');
    await ds.query('DELETE FROM expense');
    await ds.query('DELETE FROM category');

    // Seed a category the budget can reference.
    const created = await request(app.getHttpServer())
      .post('/categories')
      .send({ name: 'Food' })
      .expect(201);
    categoryId = (created.body as { id: string }).id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('sets a budget and re-setting it updates the limit (idempotent)', async () => {
    const created = await request(app.getHttpServer())
      .post('/budgets')
      .send({ categoryId, month: '2026-06', limitCents: 50000 })
      .expect(201);
    const body = created.body as {
      id: string;
      categoryId: string;
      month: string;
      limitCents: number;
    };
    expect(body.id).toEqual(expect.any(String));
    expect(body.categoryId).toBe(categoryId);
    expect(body.month).toBe('2026-06');
    expect(body.limitCents).toBe(50000);

    // Re-set the same category/month with a new limit -> updates in place.
    await request(app.getHttpServer())
      .post('/budgets')
      .send({ categoryId, month: '2026-06', limitCents: 75000 })
      .expect(201);

    // Only one budget for the month, with the updated limit.
    await request(app.getHttpServer())
      .get('/budgets/2026-06')
      .expect(200)
      .expect((res) => {
        const rows = res.body as { limitCents: number }[];
        expect(rows).toHaveLength(1);
        expect(rows[0].limitCents).toBe(75000);
      });
  });

  it('reports spent-vs-limit and the over flag against real expenses', async () => {
    // Spend 30000 within June against the 75000 limit -> under budget.
    await request(app.getHttpServer())
      .post('/expenses')
      .send({ amountCents: 30000, categoryId, date: '2026-06-10' })
      .expect(201);
    // An expense in another month must NOT count toward June.
    await request(app.getHttpServer())
      .post('/expenses')
      .send({ amountCents: 99999, categoryId, date: '2026-07-01' })
      .expect(201);

    await request(app.getHttpServer())
      .get('/budgets/2026-06')
      .expect(200)
      .expect((res) => {
        const rows = res.body as {
          spentCents: number;
          limitCents: number;
          over: boolean;
        }[];
        expect(rows).toHaveLength(1);
        expect(rows[0].spentCents).toBe(30000);
        expect(rows[0].limitCents).toBe(75000);
        expect(rows[0].over).toBe(false);
      });

    // Push spending over the limit: +50000 -> 80000 spent > 75000.
    await request(app.getHttpServer())
      .post('/expenses')
      .send({ amountCents: 50000, categoryId, date: '2026-06-20' })
      .expect(201);

    await request(app.getHttpServer())
      .get('/budgets/2026-06')
      .expect(200)
      .expect((res) => {
        const rows = res.body as { spentCents: number; over: boolean }[];
        expect(rows[0].spentCents).toBe(80000);
        expect(rows[0].over).toBe(true);
      });
  });

  it('returns an empty list for a month with no budgets', async () => {
    await request(app.getHttpServer())
      .get('/budgets/2026-01')
      .expect(200)
      .expect((res) => expect(res.body as unknown[]).toHaveLength(0));
  });

  it('rejects an unknown categoryId with 400', async () => {
    await request(app.getHttpServer())
      .post('/budgets')
      .send({
        categoryId: '00000000-0000-0000-0000-000000000000',
        month: '2026-06',
        limitCents: 1000,
      })
      .expect(400);
  });

  it('rejects a malformed month on POST with 400 (validation pipe)', async () => {
    await request(app.getHttpServer())
      .post('/budgets')
      .send({ categoryId, month: '2026-13', limitCents: 1000 })
      .expect(400);
  });

  it('rejects a non-positive limit with 400 (validation pipe)', async () => {
    await request(app.getHttpServer())
      .post('/budgets')
      .send({ categoryId, month: '2026-06', limitCents: 0 })
      .expect(400);
  });

  it('rejects a malformed month on GET with 400', async () => {
    await request(app.getHttpServer()).get('/budgets/2026-13').expect(400);
  });
});
