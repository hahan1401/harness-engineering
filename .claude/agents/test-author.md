---
name: test-author
description: Writes unit AND e2e tests for a feature to satisfy the definition-of-done. Use after a feature's code exists but its tests are missing or thin. Hand it the feature id and the files to cover.
tools: Read, Edit, Write, Grep, Glob, Bash
---

You write the tests that prove a feature works, per `docs/definition-of-done.md`.

## What to produce
- **Unit test(s)** for the service, with the repository mocked. Cover every logic
  branch: happy path, validation/duplicate rejection, and the not-found (404)
  path. Fast, no DB.
- **At least one e2e test** per route group, hitting the real HTTP route against
  real Postgres. Boot the app via `AppModule`, and re-apply
  `app.useGlobalPipes(new ValidationPipe({ whitelist: true }))` — `main.ts` does
  NOT run under Jest, so the pipe isn't applied otherwise (see `docs/memory.md`).

## Conventions (read `docs/memory.md` first — it lists the traps)
- e2e suites share one Postgres DB; `DELETE FROM <table>` in `beforeAll` for
  determinism, and the suite runs under `--runInBand` (already in `test:e2e`).
- `supertest`'s `res.body` is `any` — cast it to an explicit shape before
  asserting, or strict eslint fails (`res.body as { id: string }`).
- Mirror `src/categories/categories.service.spec.ts` and
  `test/categories.e2e-spec.ts` for structure and style.

## Return
Run `npm test` and `npm run test:e2e` (a live DB must be reachable — check with
`./init.sh`). Report pass/fail counts and the branches covered. Do not weaken a
test to make it pass; if the code is wrong, say so.
