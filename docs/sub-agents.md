# docs/sub-agents.md — Subsystem 9: Sub-agents

> **One agent has one context window and one focus.** Sub-agents let the main
> ("orchestrator") agent delegate a well-scoped slice of work to a fresh agent
> with its own context, then keep only the *result*. This protects the
> orchestrator's context from filling with file dumps and keeps each worker
> focused on one job (L07 — one thing at a time, applied to attention itself).

## The roster (`.claude/agents/`)

| Sub-agent | Job | Edits files? |
|-----------|-----|--------------|
| `feature-implementer` | Build ONE feature end-to-end (controller/service/DTO/entity) | yes |
| `test-author` | Write the unit + e2e tests for a feature | yes |
| `code-reviewer` | Verify the diff against guardrails + DoD before "done" | no (read-only) |

These are real Claude Code subagent definitions (markdown + YAML frontmatter:
`name`, `description`, `tools`). Spawn them with the `Agent` tool, picking the
type via `subagent_type`. The built-in `Explore` agent is also useful for broad
read-only searches.

## The delegation model for a feature (F02+)

```
orchestrator (main agent)
   │  reads claude-progress.md → next feature
   ├──▶ feature-implementer   "implement F02"      → code + which criteria met
   ├──▶ test-author           "test F02"           → unit + e2e, pass counts
   ├──▶ code-reviewer         "review the diff"     → READY / NOT READY + blockers
   │  (loop back to implementer if NOT READY)
   └──  orchestrator: run full DoD gate, commit, flip feature_list status,
        update claude-progress.md + docs/memory.md
```

The orchestrator owns the decisions a sub-agent must NOT make on its own:
flipping `feature_list.json` status, committing, and any human-in-the-loop
checkpoint (`docs/human-in-the-loop.md`).

## Rules for delegating well

- **Scope tightly.** Give the sub-agent one job and the exact inputs (feature id,
  files). A vague task wastes a whole context window.
- **Point at the harness, don't re-explain it.** Tell it which docs to read
  (`guardrails.md`, `memory.md`, `conventions.md`) — the knowledge already lives
  in the repo (rule 3).
- **Trust only the returned conclusion.** A sub-agent's transcript is gone; its
  final message is the contract. If you need a fact it found, it must return it.
- **Parallelize only independent work.** Don't run two file-editing agents on the
  same files at once (use worktree isolation if you must) — but a read-only
  `code-reviewer` can run while you do something else.
- **Verify, don't assume.** A sub-agent can be confident and wrong. The
  `code-reviewer` exists precisely to be adversarial about "it works."
