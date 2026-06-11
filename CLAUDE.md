# CLAUDE.md — Expense Manager (NestJS)

> Operating manual for the AI agent. Keep this file **short**; put details in `docs/`.
> (Principle L04 — progressive disclosure: this is a table of contents, not the whole book.)

## What the project is

A personal expense management API: users log spending by **category**, set
**budgets**, and view aggregated **reports**. NestJS + TypeScript backend.

## Essential commands

| Task | Command |
|------|---------|
| Install & check environment | `./init.sh` (add `--e2e` to include e2e) |
| Run dev | `npm run start:dev` |
| Build | `npm run build` |
| Test (unit) | `npm test` |
| Test (e2e) | `npm run test:e2e` |
| Lint | `npm run lint` |

## Harness map (5 subsystems)

| Subsystem | File in repo | Status |
|-----------|--------------|--------|
| 1. Instructions | `CLAUDE.md` + `docs/` | ✅ Phase 1 |
| 2. Scope | `feature_list.json` | ✅ Phase 2 |
| 3. Verification | `test/`, `*.spec.ts`, `docs/definition-of-done.md` | ✅ Phase 3 |
| 4. State | `claude-progress.md` | ✅ Phase 4 |
| 5. Session Lifecycle | `init.sh` | ✅ Phase 4 |

## Detailed docs (read when needed)

- `docs/architecture.md` — directory structure, the module/controller/service layers.
- `docs/conventions.md` — code conventions, naming, validation, error handling.
- *(more to be added through each phase)*

## Rules of engagement

1. **One feature at a time.** Take the *next unfinished* feature in `feature_list.json`,
   finish it completely, then move on to the next. Don't juggle many tasks at once. *(L07)*
2. **Not tested = not done.** A feature is only "done" when it meets the definition-of-done:
   build green, lint clean, tests passing. Don't declare victory early. *(L09)*
3. **The repo is the source of truth.** Every decision/progress update must be written to a file
   in the repo (`claude-progress.md`), not kept in chat-session memory. *(L03, L05)*
4. **Small, clear commits.** Each feature gets one (or a few) commits whose message describes "what was done".
