#!/usr/bin/env bash
#
# SessionStart hook (Subsystem 10: Context Lifecycle).
# Hydrates the model's context at session start with current harness state, so
# every session begins informed instead of blind. Its stdout JSON
# (hookSpecificOutput.additionalContext) is injected into the context window.
#
# Wired in .claude/settings.json. Failing here is non-blocking (the session
# still starts), so this script never hard-errors.

set -uo pipefail
ROOT="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
cd "$ROOT" 2>/dev/null || exit 0

next="$(node -e "try{const f=require('./feature_list.json').features.find(x=>x.status!=='done');process.stdout.write(f?f.id+' — '+f.title:'all features done')}catch(e){process.stdout.write('(feature_list unreadable)')}" 2>/dev/null)"
action="$(awk '/^## Next action/{f=1;next}/^## /{f=0}f' claude-progress.md 2>/dev/null | grep -v '^[[:space:]]*$' | head -4)"
mem="$(awk '/^## Entries/{f=1;next}f' docs/memory.md 2>/dev/null | grep -E '^- ' | head -4)"

CTX="Harness state (auto-loaded by the SessionStart hook — see docs/context-lifecycle.md):

• Next feature: ${next}
• Next action:
${action}
• Recent memory (docs/memory.md):
${mem}

Reminders: the repo is the source of truth — keep claude-progress.md (State) and docs/memory.md
(Memory) current as you work. Guardrails (docs/guardrails.md) are enforced by scripts/guardrails.sh.
Stop at the checkpoints in docs/human-in-the-loop.md. Run ./init.sh to verify the environment."

if command -v node >/dev/null 2>&1; then
  CTX="$CTX" node -e 'process.stdout.write(JSON.stringify({hookSpecificOutput:{hookEventName:"SessionStart",additionalContext:process.env.CTX}}))' 2>/dev/null \
    || printf '%s\n' "$CTX"
else
  # Fallback: SessionStart also adds plain stdout to context.
  printf '%s\n' "$CTX"
fi
exit 0
