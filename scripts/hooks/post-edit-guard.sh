#!/usr/bin/env bash
#
# PostToolUse(Edit|Write) hook (Subsystem 10: Context Lifecycle).
# Runs the guardrail check on the just-edited file so a violation is caught at
# the moment of change — not later at commit time. Reads the edited file path
# from the hook's stdin JSON (tool_input.file_path).
#
# On a violation: exit 2 with the details on stderr, which Claude Code feeds back
# to the model so it can fix the code immediately. Otherwise exit 0 (silent).

set -uo pipefail
ROOT="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
cd "$ROOT" 2>/dev/null || exit 0

# Pull the edited path out of the stdin payload.
fp="$(node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);process.stdout.write((j.tool_input&&(j.tool_input.file_path||j.tool_input.path))||"")}catch(e){process.stdout.write("")}})' 2>/dev/null)"
[ -n "$fp" ] || exit 0

rel="${fp#"$ROOT"/}"                       # normalize to a repo-relative path
case "$rel" in src/*.ts|test/*.ts) ;; *) exit 0 ;; esac   # only TS sources
[ -f "$rel" ] || exit 0

if ! out="$(bash scripts/guardrails.sh "$rel" 2>&1)"; then
  {
    echo "Guardrail violation in ${rel} (from your last edit):"
    echo "$out"
    echo "Fix it before continuing — rules in docs/guardrails.md."
  } >&2
  exit 2
fi
exit 0
