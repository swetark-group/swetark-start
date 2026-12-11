#!/usr/bin/env bash
# =============================================================================
# STDP database test runner.
#
# Modes
#   1) No DATABASE_URL  → creates a throwaway local PostgreSQL cluster, applies
#      the Supabase compatibility shim, all migrations, the seed and the tests.
#      Needs PostgreSQL 15+ server binaries (initdb/pg_ctl) on PATH or in
#      /usr/lib/postgresql/<ver>/bin.
#   2) DATABASE_URL + STDP_APPLY_SHIM=1 → same, against an empty plain
#      PostgreSQL database (used by CI with a postgres service container).
#   3) DATABASE_URL only → a Supabase local/dev database on which
#      `supabase db reset` has ALREADY applied migrations + seed. Only the test
#      helpers and tests are run (everything inside rolled-back transactions).
#
# NEVER point this at production.
# =============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MIGRATIONS_DIR="$ROOT/supabase/migrations"
TESTS_DIR="$ROOT/supabase/tests/database"
SUPPORT_DIR="$ROOT/supabase/tests/support"

TMP_CLUSTER=""
cleanup() {
  if [[ -n "$TMP_CLUSTER" ]]; then
    as_pg pg_ctl -D "$TMP_CLUSTER/data" -m immediate stop >/dev/null 2>&1 || true
    rm -rf "$TMP_CLUSTER"
  fi
}
trap cleanup EXIT

as_pg() {
  if [[ "$(id -u)" == "0" ]]; then runuser -u postgres -- "$@"; else "$@"; fi
}

find_pg_bin() {
  if command -v initdb >/dev/null 2>&1; then dirname "$(command -v initdb)"; return; fi
  local d
  d="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)"
  [[ -n "$d" ]] && echo "$d"
}

if [[ -z "${DATABASE_URL:-}" ]]; then
  PG_BIN="$(find_pg_bin || true)"
  if [[ -z "$PG_BIN" ]]; then
    echo "PostgreSQL server binaries not found. Install PostgreSQL 15+ or set DATABASE_URL." >&2
    exit 2
  fi
  export PATH="$PG_BIN:$PATH"
  TMP_CLUSTER="$(mktemp -d /tmp/stdp-pgtest.XXXXXX)"
  chmod 755 "$TMP_CLUSTER"
  [[ "$(id -u)" == "0" ]] && chown postgres "$TMP_CLUSTER"
  PORT="${STDP_TEST_PG_PORT:-55432}"
  as_pg initdb -D "$TMP_CLUSTER/data" -U postgres --auth=trust -E UTF8 >/dev/null
  as_pg pg_ctl -D "$TMP_CLUSTER/data" -o "-p $PORT -k $TMP_CLUSTER -c listen_addresses=''" -l "$TMP_CLUSTER/pg.log" -w start >/dev/null
  psql -X -q -h "$TMP_CLUSTER" -p "$PORT" -U postgres -d postgres -c "create database stdp_test" >/dev/null
  export DATABASE_URL="postgresql://postgres@/stdp_test?host=$TMP_CLUSTER&port=$PORT"
  export STDP_APPLY_SHIM=1
  echo "▸ Temporary PostgreSQL $(postgres --version | awk '{print $3}') cluster started"
fi

PSQL=(psql -X -q -v ON_ERROR_STOP=1 "$DATABASE_URL")

if [[ "${STDP_APPLY_SHIM:-0}" == "1" ]]; then
  echo "▸ Applying Supabase compatibility shim (plain PostgreSQL only)"
  "${PSQL[@]}" -f "$SUPPORT_DIR/supabase_local_shim.sql" >/dev/null

  echo "▸ Applying migrations from a clean database"
  for f in "$MIGRATIONS_DIR"/*.sql; do
    echo "   - $(basename "$f")"
    "${PSQL[@]}" -f "$f" >/dev/null
  done

  echo "▸ Applying synthetic seed"
  "${PSQL[@]}" -f "$ROOT/supabase/seed.sql" >/dev/null
fi

echo "▸ Installing test helpers"
"${PSQL[@]}" -f "$SUPPORT_DIR/test_helpers.sql" >/dev/null

total=0
failed=0
for t in "$TESTS_DIR"/*.test.sql; do
  name="$(basename "$t")"
  set +e
  out="$("${PSQL[@]}" -f "$t" 2>&1)"
  status=$?
  set -e
  passed=$(grep -c "NOTICE:  ok - " <<<"$out" || true)
  total=$((total + passed))
  if [[ $status -ne 0 ]]; then
    failed=$((failed + 1))
    echo "✗ $name — $passed passed before failure"
    grep -E "ERROR|not ok" <<<"$out" | sed 's/^/     /'
  else
    echo "✓ $name — $passed assertions passed"
    if [[ "${VERBOSE:-0}" == "1" ]]; then
      grep "NOTICE:  ok - " <<<"$out" | sed 's/.*NOTICE:  ok - /     • /'
    fi
  fi
done

echo
if [[ $failed -gt 0 ]]; then
  echo "Database tests FAILED: $failed file(s) failed; $total assertions passed."
  exit 1
fi
echo "Database tests passed: $total assertions across $(ls "$TESTS_DIR"/*.test.sql | wc -l) files."
