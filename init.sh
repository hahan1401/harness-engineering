#!/usr/bin/env bash
#
# init.sh — Subsystem 5 of the harness: Session Lifecycle.
#
# Run this at the START of every work session. It makes the environment
# reproducible and reports health, so the agent never starts work on a broken
# machine ("it runs on my machine" is not done — L09). It is idempotent: safe to
# run repeatedly.
#
# What it does:
#   1. Verify toolchain (node, npm).
#   2. Ensure a .env exists (copy from .env.example if missing).
#   3. Install dependencies if needed.
#   4. Check the Postgres database is reachable (required for e2e).
#   5. Run the health gate: build, lint, unit tests (+ e2e with --e2e).
#   6. Print "where are we" from claude-progress.md / feature_list.json.
#
# Usage:
#   ./init.sh           # checks + install + build/lint/unit
#   ./init.sh --e2e     # also run the e2e suite (needs a live DB)
#   ./init.sh --quick   # checks + install only (skip build/lint/test)

set -euo pipefail
cd "$(dirname "$0")"

# ---- pretty output -----------------------------------------------------------
bold() { printf '\033[1m%s\033[0m\n' "$1"; }
ok()   { printf '  \033[32m✓\033[0m %s\n' "$1"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$1"; }
err()  { printf '  \033[31m✗\033[0m %s\n' "$1"; }
step() { printf '\n\033[1m▸ %s\033[0m\n' "$1"; }

RUN_E2E=false
QUICK=false
for arg in "$@"; do
  case "$arg" in
    --e2e)   RUN_E2E=true ;;
    --quick) QUICK=true ;;
    -h|--help) sed -n '2,30p' "$0"; exit 0 ;;
    *) err "unknown flag: $arg"; exit 2 ;;
  esac
done

bold "Expense Manager — environment init"

# ---- 1. toolchain ------------------------------------------------------------
step "Toolchain"
command -v node >/dev/null || { err "node not found — install Node.js 20+"; exit 1; }
command -v npm  >/dev/null || { err "npm not found"; exit 1; }
ok "node $(node -v)"
ok "npm  $(npm -v)"

# ---- 2. env file -------------------------------------------------------------
step "Environment file"
if [ -f .env ]; then
  ok ".env present"
elif [ -f .env.example ]; then
  cp .env.example .env
  warn ".env was missing — copied from .env.example (review its values)"
else
  err "no .env and no .env.example to copy from"; exit 1
fi

# ---- 3. dependencies ---------------------------------------------------------
step "Dependencies"
if [ -d node_modules ]; then
  ok "node_modules present (run 'npm install' manually to refresh)"
else
  warn "node_modules missing — running npm install…"
  npm install
  ok "dependencies installed"
fi

# ---- 4. database reachability ------------------------------------------------
# Parse host:port out of DATABASE_URL (postgres://user:pass@host:port/db).
step "Database"
DB_URL="$(grep -E '^DATABASE_URL=' .env | head -1 | cut -d= -f2- || true)"
if [ -z "$DB_URL" ]; then
  err "DATABASE_URL not set in .env"; exit 1
fi
hostport="${DB_URL#*@}"      # strip everything up to and including '@'
hostport="${hostport%%/*}"   # strip '/dbname...'
DB_HOST="${hostport%%:*}"
DB_PORT="${hostport##*:}"
[ "$DB_PORT" = "$DB_HOST" ] && DB_PORT=5432   # no explicit port → default

if timeout 3 bash -c "cat < /dev/null > /dev/tcp/${DB_HOST}/${DB_PORT}" 2>/dev/null; then
  ok "Postgres reachable at ${DB_HOST}:${DB_PORT}"
else
  err "Postgres NOT reachable at ${DB_HOST}:${DB_PORT}"
  warn "Start a throwaway DB, e.g.:"
  printf '      docker run --name expense-pg -e POSTGRES_PASSWORD=postgres \\\n'
  printf '        -e POSTGRES_DB=expense_manager -p 5432:5432 -d postgres:16\n'
  if $RUN_E2E; then
    err "--e2e requested but DB is down; aborting."; exit 1
  fi
  warn "Continuing without DB (unit tests don't need it; e2e will fail)."
fi

# ---- 5. health gate ----------------------------------------------------------
if $QUICK; then
  step "Health gate"
  warn "--quick: skipping build/lint/test"
else
  step "Guardrails"; bash scripts/guardrails.sh >/dev/null && ok "guardrails clean" \
    || { err "guardrail violation — run 'scripts/guardrails.sh' for details"; exit 1; }
  step "Build";       npm run build  >/dev/null && ok "build compiles"
  step "Lint";        npm run lint   >/dev/null && ok "lint clean"
  step "Unit tests";  npm test       >/dev/null && ok "unit tests pass"
  if $RUN_E2E; then
    step "E2E tests"; npm run test:e2e >/dev/null && ok "e2e tests pass"
  else
    warn "Skipped e2e (run './init.sh --e2e' to include; needs a live DB)."
  fi
fi

# ---- 5b. pre-commit hook (opt-in) -------------------------------------------
step "Pre-commit hook"
if [ "$(git config --get core.hooksPath || true)" = ".githooks" ]; then
  ok "guardrail hook active (core.hooksPath=.githooks)"
else
  warn "guardrail hook not installed. Enable with:"
  printf '      git config core.hooksPath .githooks\n'
fi

# ---- 6. where are we ---------------------------------------------------------
step "Where we are"
if command -v node >/dev/null && [ -f feature_list.json ]; then
  NEXT="$(node -e "const f=require('./feature_list.json').features.find(x=>x.status!=='done'); console.log(f?\`\${f.id} — \${f.title}\`:'all features done 🎉')")"
  ok "Next feature: ${NEXT}"
fi
if [ -f claude-progress.md ]; then
  echo "  ---- claude-progress.md : Next action ----"
  awk '/^## Next action/{flag=1;next} /^## /{flag=0} flag' claude-progress.md \
    | grep -v '^[[:space:]]*$' | head -4 | sed 's/^/  /'
fi

printf '\n'
bold "Ready. ✅"
