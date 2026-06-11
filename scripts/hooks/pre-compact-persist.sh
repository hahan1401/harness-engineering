#!/usr/bin/env bash
#
# PreCompact hook (Subsystem 10: Context Lifecycle).
# Fires just before the context window is compacted/summarized — the moment
# in-context knowledge is about to be lost. Reminds to flush durable state to
# disk first, because after compaction the repo is all that remains.
#
# Non-blocking: prints the reminder and exits 0.

set -uo pipefail
cat >/dev/null 2>&1 || true   # drain stdin payload (unused)

cat <<'EOF'
Context is about to be compacted. Before continuing, make sure durable state is on disk:
  • claude-progress.md (State)  — update "Next action", the Log, and feature statuses
  • docs/memory.md (Memory)     — record anything learned/decided this session
After compaction, chat history is gone; the repo is the only source of truth.
EOF
exit 0
