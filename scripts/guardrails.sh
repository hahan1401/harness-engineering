#!/usr/bin/env bash
#
# guardrails.sh — Subsystem 7 enforcement. Greps the codebase for "never"
# violations defined in docs/guardrails.md. Exit 0 = clean, 1 = violation.
#
# Usage:
#   scripts/guardrails.sh            # scan tracked src/ + test/ (and repo for .env)
#   scripts/guardrails.sh --staged   # scan only git-staged files (pre-commit hook)
#   scripts/guardrails.sh <file>...  # scan explicit files (used by the edit hook)

set -uo pipefail
cd "$(dirname "$0")/.."

STAGED=false
EXPLICIT=()
for a in "$@"; do
  case "$a" in
    --staged) STAGED=true ;;
    *) EXPLICIT+=("$a") ;;
  esac
done

violations=0
report() { printf '  \033[31m✗ %s\033[0m\n     %s\n' "$1" "$2"; violations=$((violations + 1)); }
hit()    { printf '       %s\n' "$1"; }

# Build the list of files to scan.
if [ ${#EXPLICIT[@]} -gt 0 ]; then
  FILES=(); for f in "${EXPLICIT[@]}"; do [[ "$f" == *.ts && -f "$f" ]] && FILES+=("$f"); done
  SCOPE="explicit"
elif $STAGED; then
  mapfile -t FILES < <(git diff --cached --name-only --diff-filter=ACM -- src test | grep -E '\.ts$')
  SCOPE="staged"
else
  mapfile -t FILES < <(git ls-files -- src test | grep -E '\.ts$')
  SCOPE="tracked src/+test/"
fi

# grep across $FILES for a pattern; returns matching "file:line:..." lines.
scan() {
  [ ${#FILES[@]} -eq 0 ] && return 0
  grep -nEH "$1" "${FILES[@]}" 2>/dev/null
}

printf '\033[1m▸ Guardrails\033[0m (%s)\n' "$SCOPE"

# --- G1: no committed .env / secrets -----------------------------------------
if git ls-files --error-unmatch .env >/dev/null 2>&1; then
  report "G1 .env is tracked by git" "remove it: git rm --cached .env (use .env.example)"
fi
secrets="$(scan 'BEGIN (RSA|OPENSSH|EC|PGP) PRIVATE KEY|AKIA[0-9A-Z]{16}')"
[ -n "$secrets" ] && { report "G1 possible hardcoded secret" "remove the secret; rotate it"; echo "$secrets" | while read -r l; do hit "$l"; done; }

# --- G2: money must be integer cents -----------------------------------------
money_col="$(scan "(amount|price|total|cost|balance)[A-Za-z]*[\"' ]*:.*(decimal|float|numeric|real|double)")"
[ -n "$money_col" ] && { report "G2 money field uses a non-integer DB type" "store money as integer cents (e.g. amountCents: int)"; echo "$money_col" | while read -r l; do hit "$l"; done; }
money_parse="$(scan 'parseFloat *\(.*(amount|price|total|cost)')"
[ -n "$money_parse" ] && { report "G2 parseFloat on a money value" "money is cents (integers); use parseInt / Number"; echo "$money_parse" | while read -r l; do hit "$l"; done; }

# --- G3: no focused / skipped tests ------------------------------------------
focused="$(scan '\b(fdescribe|fit)\b|\b(describe|it|test)\.only\b')"
[ -n "$focused" ] && { report "G3 focused test committed" "remove .only / fdescribe / fit — it disables the rest of the suite"; echo "$focused" | while read -r l; do hit "$l"; done; }

# --- G4: no console.log in src/ ----------------------------------------------
SRC_FILES=(); for f in "${FILES[@]}"; do [[ "$f" == src/* ]] && SRC_FILES+=("$f"); done
if [ ${#SRC_FILES[@]} -gt 0 ]; then
  clog="$(grep -nEH 'console\.(log|debug)\(' "${SRC_FILES[@]}" 2>/dev/null)"
  [ -n "$clog" ] && { report "G4 console.log in src/" "use Nest's Logger instead"; echo "$clog" | while read -r l; do hit "$l"; done; }
fi

# --- G5: never hardcode synchronize: true ------------------------------------
sync="$(scan 'synchronize: *true')"
[ -n "$sync" ] && { report "G5 hardcoded 'synchronize: true'" "keep it env-driven (off in production)"; echo "$sync" | while read -r l; do hit "$l"; done; }

# --- result ------------------------------------------------------------------
if [ "$violations" -eq 0 ]; then
  printf '  \033[32m✓ no guardrail violations\033[0m\n'
  exit 0
fi
printf '\n  \033[31m%d guardrail(s) tripped — fix before committing (G6/G7 are manual).\033[0m\n' "$violations"
exit 1
