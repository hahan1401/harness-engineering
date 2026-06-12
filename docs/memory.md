# docs/memory.md — Subsystem 6: Memory

> **Memory is durable *knowledge*; `claude-progress.md` is durable *state*.**
> State answers "where are we / what's next." Memory answers "what did we learn
> that we must not relearn the hard way." State changes every session; memory
> only grows. Read this at session start alongside `claude-progress.md`.

## What belongs here

- **Gotchas** — non-obvious things that bit us (a flag, an env quirk, an order-of-ops).
- **Environment facts** — how this machine/DB is actually set up.
- **Settled conventions** — decisions that are final, so we don't re-litigate them.

## What does NOT belong here

- Current task status, next steps → `claude-progress.md` (State).
- How-to / architecture → `docs/` (Instructions).
- Anything the code or git history already records (don't duplicate the repo).

## Format

One entry per fact. Newest first. Keep each to a few lines. Tag with a category
in `[brackets]` so it's scannable.

---

## Entries

- **2026-06-12** `[env]` This project now ships its **own** Postgres via
  `compose.yaml` (service `expense-db`, container `expense-pg`, image
  `postgres:16`, db `expense_manager`) — bring it up with `docker compose up -d`.
  It binds `localhost:5432`, which historically hosted a **shared container from
  another project** (`pickleball-...-db-1`); stop that first or the port collides.
  Either way, don't assume a clean DB — e2e tests `DELETE FROM <table>` in
  `beforeAll` to stay deterministic.

- **2026-06-12** `[testing]` e2e suites **must** run `--runInBand`. They share the
  one Postgres DB; running in parallel makes fixture cleanup (`DELETE FROM`) race
  across suites and flake. This is baked into the `test:e2e` script.

- **2026-06-12** `[testing]` `main.ts` is **not** executed under Jest, so the
  global `ValidationPipe` isn't applied automatically in e2e. Each e2e suite must
  re-`useGlobalPipes(new ValidationPipe(...))` or validation-pipe 400s won't fire.

- **2026-06-12** `[lint]` `supertest`'s `res.body` is typed `any`; the strict
  `@typescript-eslint` config rejects it. Always cast it to an explicit shape
  (`res.body as { id: string }`) before asserting, and assert `expect.any(String)`
  on individual fields, not inside an object literal matched against a typed value.

- **settled** `[money]` Money is **always** integer cents (`amountCents`), never a
  float/decimal column. Floats lose pennies. This is a guardrail — see
  `docs/guardrails.md`.
