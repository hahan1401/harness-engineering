# claude-progress.md — Project State

> **Subsystem 4 of the harness: State.** This file is the agent's durable memory.
> The repo is the source of truth, not the chat session (rule 3 / L03, L05).
> Read this first at the start of every session; update it as the last step of
> every unit of work. If it disagrees with your memory, trust the file.

_Last updated: 2026-06-12 (F03 done)_

## How to use this file

1. **On session start:** read this file + `feature_list.json`. The "Next action"
   below tells you exactly where to pick up.
2. **As you work:** keep the feature table in sync (`todo → in_progress → done`),
   matching `feature_list.json`.
3. **On finishing a unit of work:** append to the Log, update "Next action", and
   bump the _Last updated_ date.

## Harness build-out (9 subsystems)

| # | Subsystem | Artifact | Status |
|---|-----------|----------|--------|
| 1 | Instructions | `CLAUDE.md` + `docs/` | ✅ done |
| 2 | Scope | `feature_list.json` | ✅ done |
| 3 | Verification | `test/`, `*.spec.ts`, `docs/definition-of-done.md` | ✅ done |
| 4 | State | `claude-progress.md` | ✅ done (this file) |
| 5 | Session Lifecycle | `init.sh` | ✅ done |
| 6 | Memory | `docs/memory.md` | ✅ done |
| 7 | Guardrails | `docs/guardrails.md` + `scripts/guardrails.sh` + `.githooks/` | ✅ done |
| 8 | Human-in-the-loop | `docs/human-in-the-loop.md` | ✅ done |
| 9 | Sub-agents | `.claude/agents/` + `docs/sub-agents.md` | ✅ done |
| 10 | Context Lifecycle | `.claude/settings.json` hooks + `scripts/hooks/` + `docs/context-lifecycle.md` | ✅ done |

## Feature scope (mirror of `feature_list.json`)

| ID | Feature | Status | Notes |
|----|---------|--------|-------|
| F01 | Categories CRUD | ✅ done | Service + unit tests + e2e (real Postgres). Meets full DoD. |
| F02 | Expenses CRUD | ✅ done | Service + 9 unit + 6 e2e. Category FK checked (400 on unknown). Meets full DoD. |
| F03 | Monthly budgets | ✅ done | Service + 8 unit + 7 e2e. Idempotent set + spent-vs-limit + over flag. Meets full DoD. |
| F04 | Summary report | ⬜ todo | **Next feature.** Aggregate totals + breakdown by category. |

## Next action

> **Start F04 — Summary report.** Follow the rules of engagement in `CLAUDE.md`
> (one feature at a time, meet every `acceptanceCriteria`, satisfy the
> `docs/definition-of-done.md` gate before declaring done). F04 adds
> `GET /reports/summary?month=YYYY-MM` returning a total plus a per-category
> breakdown — it aggregates the F02 expenses the same way F03 does (sum
> `amountCents` by category, filtered to the month via the `date` prefix). The
> month-filter + JS aggregation pattern from `budgets.service.ts` is reusable.

Run `./init.sh` first to confirm the environment is healthy (deps installed,
Postgres reachable, build/lint/unit green).

## Decisions log

- **Money is stored as integer cents** (`amountCents`), never floats — avoids
  rounding errors. (Established in scope for F02.)
- **`synchronize: true` in dev** auto-creates tables from entities; must switch to
  real migrations before production. (`app.module.ts`)
- **e2e runs `--runInBand`** so suites share the single Postgres DB serially and
  don't race on `DELETE FROM`-style fixtures.
- **Duplicate category names rejected case-insensitively** with HTTP 400. (F01)

## Log (newest first)

- **2026-06-12** — **F03 Monthly budgets done.** Added `src/budgets/` module
  (entity, DTO, service, controller, module) wired into `app.module.ts`.
  `POST /budgets` sets `{categoryId, month (YYYY-MM), limitCents}` — **idempotent**:
  a `@Unique(['categoryId','month'])` constraint + find-then-update means re-POSTing
  the same pair updates the limit instead of duplicating. `categoryId` is verified
  against the `category` table → **400** on unknown (like F02). `month` is validated
  by a `@Matches(YYYY-MM)` DTO rule on POST **and** re-checked in the service for the
  `GET /budgets/:month` path param (params skip the body DTO). `GET /budgets/:month`
  returns each budget with `spentCents` (sum of F02 expenses whose `date` starts with
  the month — null dates / other months / un-budgeted categories excluded), `limitCents`,
  and an `over` flag (`spent > limit`, strict). Spend aggregation is done in JS over
  `expenses.find()` (simple + mockable; a WHERE-prefix query is the scale-up path).
  Full DoD gate green: build, lint, 25 unit (8 new) + 18 e2e (7 new, real Postgres),
  guardrails clean. Code-reviewer sub-agent verdict: READY.
- **2026-06-12** — Added a **permissions allowlist** to `.claude/settings.json`
  so the harness runs autonomously: `Edit`/`Write`/`Read` + the dev/test gate +
  local git through `commit` are allowed (no prompts), while `git push`/`gh pr`
  stay in `ask` and `rm -rf`/`git push --force`/`sudo` are denied. This lines the
  permission boundary up with `docs/human-in-the-loop.md`. NOTE: permissions load
  at session start — restart for them to take effect.
- **2026-06-12** — **F02 Expenses CRUD done.** Added `src/expenses/` module
  (entity, DTO, service, controller, module) wired into `app.module.ts`.
  `amountCents` is positive-integer cents (G2); `categoryId` is verified against
  the `category` table in the service → **400** on an unknown id (not 404).
  `GET /expenses` supports an optional `?categoryId` filter; `:id` routes use
  `ParseUUIDPipe`; DELETE returns 204. The service injects the `Category`
  repository via `forFeature([Expense, Category])` (no CategoriesService
  dependency) for the existence check. Full DoD gate green: build, lint, 17 unit
  (9 new) + 11 e2e (6 new, real Postgres), guardrails clean. Code-reviewer
  sub-agent verdict: READY.
- **2026-06-12** — Fixed context-budget hook: (1) now reads **real usage tokens**
  from the transcript (input+cache_read+cache_creation) instead of a bytes/4
  estimate; (2) the `[1m]` 1M-context suffix is **not** in the transcript (model
  logs as `claude-opus-4-8`), so the window is declared via
  `CONTEXT_WINDOW_TOKENS=1000000` in `.claude/settings.json` (model-id `1m`
  match remains the portable fallback). This cleared a false "108% of 200k"
  alarm — real usage was ~154k tokens ≈ 15% of the 1M window.
- **2026-06-12** — Context-budget rule added to Subsystem 10: `UserPromptSubmit`
  hook (`scripts/hooks/context-budget.js`) warns when the window exceeds 50% and
  tells the agent to hand off (`handoff` skill / fresh agent). The window size is
  **aligned to the active model** (1M for `[1m]` variants, else 200k; override
  `CONTEXT_WINDOW_TOKENS`), not hardcoded. `CONTEXT_BUDGET_PERCENT=50` in
  `.claude/settings.json`. Tested across models + env override.
- **2026-06-12** — Subsystem 10 (Context Lifecycle): added Claude Code hooks in
  `.claude/settings.json` + `scripts/hooks/` — `SessionStart` hydrates context
  with harness state, `PostToolUse(Edit|Write)` runs guardrails on the changed
  `.ts` file (exit 2 feedback on violation), `PreCompact` reminds to persist
  state. Generalized `scripts/guardrails.sh` to scan explicit file paths.
  Documented in `docs/context-lifecycle.md`. All three hooks tested.
- **2026-06-12** — Harness expansion: added subsystems 6–9 — Memory
  (`docs/memory.md`), Guardrails (`docs/guardrails.md` + `scripts/guardrails.sh`
  + opt-in `.githooks/pre-commit`, wired into `init.sh`), Human-in-the-loop
  (`docs/human-in-the-loop.md`), and Sub-agents (`.claude/agents/` +
  `docs/sub-agents.md`). Updated CLAUDE.md map + rules of engagement.
- **2026-06-12** — Phase 4: added `claude-progress.md` (State) and `init.sh`
  (Session Lifecycle). Baseline 5 subsystems in place.
- **2026-06-12** — Phase 3: added F01 e2e test (real route + real Postgres) and
  `docs/definition-of-done.md`; fixed lint; verified full DoD gate green and
  committed (`d8087976`). F01 is genuinely done.
- **earlier** — F01 Categories CRUD service + unit tests (`8d642175`);
  PostgreSQL via TypeORM wired (`fe8d696c`); `feature_list.json` scope
  (`4593a718`); `CLAUDE.md` + `docs/` instructions (`3ace245a`).
