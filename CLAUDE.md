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

## Harness map (10 subsystems)

| Subsystem | File in repo | Status |
|-----------|--------------|--------|
| 1. Instructions | `CLAUDE.md` + `docs/` | ✅ |
| 2. Scope | `feature_list.json` | ✅ |
| 3. Verification | `test/`, `*.spec.ts`, `docs/definition-of-done.md` | ✅ |
| 4. State | `claude-progress.md` | ✅ |
| 5. Session Lifecycle | `init.sh` | ✅ |
| 6. Memory | `docs/memory.md` | ✅ |
| 7. Guardrails | `docs/guardrails.md` + `scripts/guardrails.sh` + `.githooks/` | ✅ |
| 8. Human-in-the-loop | `docs/human-in-the-loop.md` | ✅ |
| 9. Sub-agents | `.claude/agents/` + `docs/sub-agents.md` | ✅ |
| 10. Context Lifecycle | `.claude/settings.json` hooks + `scripts/hooks/` + `docs/context-lifecycle.md` | ✅ |

**State vs Memory:** `claude-progress.md` = where we are / what's next (changes
every session). `docs/memory.md` = durable knowledge & gotchas (only grows). Read
both at session start.

## Detailed docs (read when needed)

- `docs/architecture.md` — directory structure, the module/controller/service layers.
- `docs/conventions.md` — code conventions, naming, validation, error handling.
- `docs/definition-of-done.md` — the gate a feature must pass to be "done".
- `docs/memory.md` — durable knowledge & gotchas (read at session start).
- `docs/guardrails.md` — the hard "never" rules (auto-enforced).
- `docs/human-in-the-loop.md` — when to stop and ask the human.
- `docs/sub-agents.md` — how to delegate work to specialized sub-agents.
- `docs/context-lifecycle.md` — hooks that auto-load/enforce/persist across the session.

## Rules of engagement

1. **One feature at a time.** Take the *next unfinished* feature in `feature_list.json`,
   finish it completely, then move on to the next. Don't juggle many tasks at once. *(L07)*
2. **Not tested = not done.** A feature is only "done" when it meets the definition-of-done:
   build green, lint clean, tests passing. Don't declare victory early. *(L09)*
3. **The repo is the source of truth.** Every decision/progress update must be written to a file
   in the repo (`claude-progress.md`), not kept in chat-session memory. *(L03, L05)*
4. **Small, clear commits.** Each feature gets one (or a few) commits whose message describes "what was done".
5. **Guardrails are not optional.** Never violate a rule in `docs/guardrails.md`; if a task
   seems to require it, that's a checkpoint — stop and ask. `scripts/guardrails.sh` enforces them.
6. **Know when to stop.** At a checkpoint in `docs/human-in-the-loop.md` (scope changes,
   destructive ops, pushing/PRs, secrets), pause and ask — don't guess. *(L08)*
7. **Delegate big work.** For a whole feature, orchestrate via the sub-agents in
   `docs/sub-agents.md` (implement → test → review) instead of doing it all in one context. *(L07)*
8. **Mind the context budget.** Keep the context window under 50% (the budget hook in
   `docs/context-lifecycle.md` warns you). At the threshold, flush state and **hand off** —
   use the `handoff` skill or spawn a fresh agent — rather than growing this window.
