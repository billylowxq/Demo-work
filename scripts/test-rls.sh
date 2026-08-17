#!/usr/bin/env bash
# Load supabase/schema.sql into a throwaway Postgres and attack it.
#
#   ./scripts/test-rls.sh
#
# Needs a local Postgres 16 (apt install postgresql). It never touches a
# real Supabase project — scripts/local-auth-shim.sql fakes the auth
# schema, the three Supabase roles and auth.uid(), and nothing else, so
# the file under test is exactly the one that ships.

set -euo pipefail
cd "$(dirname "$0")/.."

PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}
PGDATA=${PGDATA:-/tmp/honest-pgdata}
PGPORT=${PGPORT:-5433}
PGHOST=${PGHOST:-/tmp}
DB=honest_test

export PGHOST PGPORT

if ! pg_isready -h "$PGHOST" -p "$PGPORT" -q 2>/dev/null; then
  echo "Starting a throwaway Postgres in $PGDATA ..."
  rm -rf "$PGDATA"; mkdir -p "$PGDATA"
  chown -R postgres:postgres "$PGDATA" 2>/dev/null || true
  su postgres -c "$PGBIN/initdb -D $PGDATA -A trust -U postgres" >/dev/null
  su postgres -c "$PGBIN/pg_ctl -D $PGDATA -l /tmp/honest-pg.log -o '-p $PGPORT -k $PGHOST' start" >/dev/null
  sleep 2
fi

psql -U postgres -q -c "drop database if exists $DB" postgres
psql -U postgres -q -c "create database $DB" postgres

psql -U postgres -q -v ON_ERROR_STOP=1 -f scripts/local-auth-shim.sql "$DB"
psql -U postgres -q -v ON_ERROR_STOP=1 -f supabase/schema.sql "$DB" 2>&1 | grep -vi 'notice' || true

# psql prefixes every notice with "psql:file:line: NOTICE:  "; strip it
# so the result reads as a test report rather than a log.
OUT=$(psql -U postgres -X -q -f scripts/test-rls.sql "$DB" 2>&1 \
      | sed -E 's/^psql:[^ ]+ (NOTICE|ERROR):  ?//')
echo "$OUT" | grep -E '^(PASS|FAIL|ERROR|---)'

PASS=$(echo "$OUT" | grep -c '^PASS' || true)
FAIL=$(echo "$OUT" | grep -c '^FAIL' || true)
ERR=$(echo "$OUT" | grep -c '^ERROR' || true)

echo
echo "$PASS passed, $FAIL failed, $ERR unexpected errors"
[ "$FAIL" -eq 0 ] && [ "$ERR" -eq 0 ]
