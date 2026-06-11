# docs/guardrails.md — Subsystem 7: Guardrails

> **Guardrails are the hard "never" rules.** Instructions say what to do;
> guardrails say what must *never* happen, regardless of what a task seems to ask.
> They are enforced automatically by `scripts/guardrails.sh` (run by `init.sh`
> and, if installed, the `.githooks/pre-commit` hook) — not left to good
> intentions. A red guardrail blocks the commit. Fix the code, don't bypass it.

## The rules

| # | Guardrail | Why | Auto-checked |
|---|-----------|-----|--------------|
| G1 | **Never commit a `.env` or secret.** No real credentials, private keys, or API keys in the repo. Use `.env.example`. | Leaks are forever (git history). | ✅ |
| G2 | **Money is integer cents.** No `decimal`/`float`/`numeric`/`real` column for a money field; no `parseFloat` on amounts. | Floats lose pennies. | ✅ |
| G3 | **No focused/skipped tests committed.** No `.only`, `fdescribe`, `fit`, or stray `xit` left in spec files. | A focused test silently disables the rest of the suite. | ✅ |
| G4 | **No debug `console.log` in `src/`.** Use Nest's `Logger`. | Noise in prod logs; usually a forgotten breadcrumb. | ✅ |
| G5 | **Never hardcode `synchronize: true`.** It must stay env-driven (off in production). | Auto-schema-sync against a prod DB can drop/alter columns. | ✅ |
| G6 | **Never declare a feature done without the full DoD gate.** Build + lint + unit + e2e, all green, committed. | "It compiles" ≠ done (L09). See `docs/definition-of-done.md`. | manual |
| G7 | **Never edit scope to make work look finished.** Don't flip a `feature_list.json` status to `done` unless its acceptance criteria are genuinely met. | The harness must not lie to its future self. | manual |

## Running the check

```bash
scripts/guardrails.sh            # scan tracked src/ + test/ + repo
scripts/guardrails.sh --staged   # scan only git-staged files (used by the hook)
```

Exit code `0` = clean, `1` = a guardrail tripped (prints file:line).

## Installing the pre-commit hook (opt-in)

The hook is **not** installed automatically (it changes your local git config).
To have every commit auto-checked:

```bash
git config core.hooksPath .githooks
```

`init.sh` will detect and offer this. To bypass once in an emergency, `git commit
--no-verify` — but then you own the consequences (G1–G5 exist for a reason).
