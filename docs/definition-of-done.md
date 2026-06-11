# Definition of Done

A feature is **done** only when ALL of the following hold. "It compiles" or "it
runs on my machine" is NOT done (L09).

## Gate (must all pass)

| # | Check | Command |
|---|-------|---------|
| 1 | Every `acceptanceCriteria` item in `feature_list.json` is met | (manual review) |
| 2 | Build compiles | `npm run build` |
| 3 | Lint is clean (no errors) | `npm run lint` |
| 4 | Unit tests pass (service logic, mocked repo) | `npm test` |
| 5 | **E2E tests pass against real Postgres** (real route, real DB) | `npm run test:e2e` |
| 6 | Work is committed with a descriptive message | `git log` |
| 7 | `feature_list.json` status set to `done` | — |

## Why both unit AND e2e (L10)

- **Unit test** mocks the repository → proves your *business logic* (dup-check,
  404 paths). Fast, no DB. Can pass even when the DB integration is broken.
- **E2E test** boots the real app + hits the HTTP route + uses real Postgres →
  proves the *feature pipeline* actually works (validation pipe, TypeORM query,
  UUID generation, status codes). This is the only test that would have caught a
  broken `DATABASE_URL`, a bad column type, or a wrong HTTP status.

A feature needs unit tests for every logic branch and at least one e2e test per
route group.

## Running e2e locally

E2E needs a live database. Use a throwaway container:

```bash
docker run --name expense-pg -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=expense_manager -p 5432:5432 -d postgres:16
npm run test:e2e
```
(`init.sh`, Phase 4, will automate this check.)
