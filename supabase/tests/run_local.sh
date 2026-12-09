#!/usr/bin/env bash
# Prueba las migraciones y RLS en un Postgres 16 local (sin Supabase)
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
DB=${DB:-eccola_test}
PSQL="psql -v ON_ERROR_STOP=1 -q -X"
dropdb --if-exists "$DB" 2>/dev/null || true
createdb "$DB"
$PSQL -d "$DB" -f "$DIR/stub_supabase.sql"
for f in "$DIR"/../migrations/*.sql; do $PSQL -d "$DB" -f "$f"; done
$PSQL -d "$DB" -f "$DIR/grants.sql"
$PSQL -d "$DB" -f "$DIR/rls_test.sql"
echo "OK: migraciones y pruebas RLS superadas"
