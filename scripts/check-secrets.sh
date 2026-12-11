#!/usr/bin/env bash
# =============================================================================
# Lightweight secret scan for the STDP repository (run before every commit and
# in CI). Scans files that git would commit. A line can be exempted only with
# an explicit "pragma: allowlist secret" comment and a reason in review.
# This complements — does not replace — GitHub secret scanning / push protection.
# =============================================================================
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  mapfile -t FILES < <(git ls-files --cached --others --exclude-standard)
else
  mapfile -t FILES < <(find . -type f -not -path './node_modules/*' -not -path './.git/*' -not -path './dist/*')
fi

PATTERNS=(
  'eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}'   # JWTs (incl. legacy service_role keys)
  'sb_secret_[A-Za-z0-9_-]{10,}'                                         # Supabase secret API keys
  'sbp_[A-Za-z0-9]{20,}'                                                 # Supabase personal access tokens
  'gh[pousr]_[A-Za-z0-9]{30,}'                                           # GitHub tokens
  'github_pat_[A-Za-z0-9_]{30,}'
  'AKIA[0-9A-Z]{16}'                                                     # AWS access key id
  '-----BEGIN [A-Z ]*PRIVATE KEY-----'
  'postgres(ql)?://[^:/@ ]+:[^@ ]+@(?!127\.0\.0\.1|localhost)[^ "]+'      # DB URLs with passwords (non-local)
  'vercel_[A-Za-z0-9]{20,}'
)

status=0
for f in "${FILES[@]}"; do
  [[ -f "$f" ]] || continue
  case "$f" in
    package-lock.json|*.png|*.jpg|*.jpeg|*.webp|*.pdf|*.ico|*.woff2) continue ;;
  esac
  base="$(basename "$f")"
  if [[ "$base" == .env* && "$base" != ".env.example" ]]; then
    echo "✗ Environment file must not be committed: $f"; status=1; continue
  fi
  for p in "${PATTERNS[@]}"; do
    if hits=$(grep -nP "$p" "$f" 2>/dev/null | grep -v 'pragma: allowlist secret'); then
      if [[ -n "$hits" ]]; then
        echo "✗ Possible secret in $f:"
        echo "$hits" | cut -c1-160 | sed 's/^/    /'
        status=1
      fi
    fi
  done
done

if [[ $status -eq 0 ]]; then
  echo "✓ Secret scan passed (${#FILES[@]} files checked)."
fi
exit $status
