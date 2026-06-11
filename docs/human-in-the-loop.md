# docs/human-in-the-loop.md — Subsystem 8: Human-in-the-Loop

> **Autonomy has a stop line.** The agent works one feature to completion without
> hand-holding — but some actions are the human's call, not the agent's. At a
> checkpoint the agent **pauses and asks** instead of guessing. Asking is not
> failure; proceeding past a checkpoint unasked is.

## When to STOP and ask (checkpoints)

| Checkpoint | Why it's the human's call |
|------------|---------------------------|
| **Scope change** — a task implies adding/removing/reordering `feature_list.json` features, or the acceptance criteria are ambiguous | Scope is the contract; only the human edits the contract. |
| **Irreversible / destructive op** — `DROP`/`DELETE` on real data, force-push, history rewrite, deleting files the agent didn't create, `rm -rf` | Can't be undone; the agent may not see the full blast radius. |
| **Schema / data migration** — anything that alters existing tables or migrates rows | Risk to existing data; may need a backup or a maintenance window. |
| **Outward-facing actions** — `git push`, opening/merging a PR, deploying, sending anything to an external service | Publishes work under the human's name; may be cached/indexed forever. |
| **Secrets / credentials / spending** — needing a new key, touching auth, anything that costs money | Authorization the agent doesn't hold. |
| **Guardrail conflict** — the only way to satisfy a request appears to violate `docs/guardrails.md` | Surface the conflict; never silently break a guardrail. |
| **Contradicted assumption** — what's on disk contradicts how the task described it | Report the discrepancy; don't barrel ahead on a wrong premise. |

## When NOT to ask (just do it)

- The next unfinished feature in `feature_list.json` (that's the standing mandate — rule 1).
- Choices with an obvious convention or a sensible default → pick it, state it, proceed.
- Facts verifiable from the code, git history, or docs → go check, don't ask.
- Anything already authorized earlier in the *same* session for the *same* context.

> Approval doesn't transfer: "yes, push this" ≠ "push everything from now on."

## The checkpoint protocol

1. **Stop** before the action — don't do it and report after.
2. **State the situation** in one or two lines: what you're about to do and why it's a checkpoint.
3. **Give a recommendation**, not a menu of every option. Make the safe/likely choice the default.
4. **Wait** for the answer. Then proceed and record the decision in `claude-progress.md` (Decisions log) so the next session inherits it.

In Claude Code, surface a checkpoint with the `AskUserQuestion` tool (or a plain
question) — and for switching into planning before a large change, `EnterPlanMode`.
