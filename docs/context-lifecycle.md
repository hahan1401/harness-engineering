# docs/context-lifecycle.md — Subsystem 10: Context Lifecycle (Hooks)

> The other subsystems are *files the agent must remember to read/write*. This
> one makes the harness **act on its own** at the three moments the context
> window is created, mutated, and lost — using Claude Code **hooks** (configured
> in `.claude/settings.json`, scripts in `scripts/hooks/`). Hooks are
> deterministic: they fire whether or not the agent remembers to.

## The three lifecycle moments

| Moment | Hook event | Script | What it does |
|--------|-----------|--------|--------------|
| **Context is born** | `SessionStart` (`startup`/`resume`/`clear`) | `session-start.sh` | Injects current harness state into context — next feature, "Next action" from `claude-progress.md`, recent `docs/memory.md` entries, and the standing reminders. The session starts *informed*. |
| **Context is mutated** | `PostToolUse` (`Edit`\|`Write`) | `post-edit-guard.sh` | Runs `scripts/guardrails.sh` on the just-edited `.ts` file. A violation exits 2; the message is fed back to the model to fix immediately — enforcement at the moment of change, not at commit. |
| **Context is over budget** | `UserPromptSubmit` | `context-budget.js` | Estimates window usage each turn; once over the budget (default **50%**), injects a reminder to flush state and **hand off** to a fresh agent instead of growing the window. See the budget rule below. |
| **Context is lost** | `PreCompact` | `pre-compact-persist.sh` | Before the window is summarized away, reminds to flush durable state to `claude-progress.md` + `docs/memory.md`, since after compaction the repo is all that survives. |

## How a hook talks to the model

Each hook receives a JSON payload on **stdin** (`hook_event_name`, `cwd`,
`tool_name`, `tool_input`, `source`, …) and communicates back via:

- **stdout JSON** with `hookSpecificOutput.additionalContext` (exit 0) →
  `SessionStart` injects that string into the context window.
- **exit code 2 + stderr** → the stderr text is fed back to the model (used by
  `post-edit-guard.sh` to report a guardrail violation).
- any other non-zero exit → non-blocking; logged but ignored. Our scripts are
  written to fail safe, so a broken hook never blocks a session.

`$CLAUDE_PROJECT_DIR` is set to the repo root inside hook commands.

## The context-budget rule (50% → hand off)

**Never let the context window exceed its budget (default 50%).** A long context
degrades reasoning and, on 1M-token models, falls out of the prompt cache —
slower and costlier every turn. So at the halfway mark the agent **stops adding
work to this context and hands off** to a fresh one rather than pushing on toward
the ~95% auto-compaction line.

How to hand off (in order):
1. Flush durable state to disk — `claude-progress.md` (State) and `docs/memory.md`
   (Memory) — so nothing in-context is lost.
2. Invoke the **`handoff`** skill (compacts this conversation into a pickup doc
   for a new agent), **or** compact and spawn a continuation agent.

Enforcement — `context-budget.js` (the `UserPromptSubmit` hook):
- **Window is aligned to the active model, not hardcoded.** It reads the model id
  from the hook payload / transcript and maps it to that model's window — 1M for
  `[1m]` variants, 200k otherwise. Override with `CONTEXT_WINDOW_TOKENS`.
- Budget percent is `CONTEXT_BUDGET_PERCENT` (set to `50` in `.claude/settings.json`).
- Usage is **estimated** from transcript size (~4 bytes/token) — a conservative
  upper bound that overestimates after a compaction. It's a "wrap up now" nudge,
  not a precise gauge; the real discipline is handing off when it fires.

## This is the same idea as the other harness pieces

`SessionStart` is automated **Instructions + State + Memory** loading;
`PostToolUse` is automated **Guardrails**; `PreCompact` is automated **State**
persistence. Hooks don't replace those subsystems — they make the agent use them
without relying on memory.

## Operating notes

- **Shared, not local.** Hooks live in `.claude/settings.json` (committed). To
  disable one for yourself without touching the shared config, override in
  `.claude/settings.local.json` (gitignored).
- **Security.** Hooks run arbitrary shell on your machine on every matching
  event. Only the scripts in `scripts/hooks/` run here; read them before trusting
  them. Keep them fast — they're on the session's hot path.
- **`PreCompact` context injection is best-effort.** It prints a plain reminder
  (shown in the transcript); whether that text is folded into the post-compaction
  context can vary by Claude Code version, so the real safety net is writing
  state to disk *as you go*, not at compaction time.
