#!/usr/bin/env bash
set -euo pipefail
# Uses a fresh local socket only. Never connects to the application's database.
root="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d /tmp/correction-check.XXXXXX)"
if [ "$(id -u)" = 0 ]; then
  chown nobody:nogroup "$work"
  as_db=(runuser -u nobody --)
  db_user=nobody
else
  as_db=()
  db_user="$(id -un)"
fi
cleanup() { "${as_db[@]}" pg_ctl -D "$work/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$work"; }
trap cleanup EXIT
"${as_db[@]}" initdb -D "$work/data" -A trust --no-locale >/dev/null
"${as_db[@]}" pg_ctl -D "$work/data" -l "$work/server.log" -o "-k $work -p 55439 -h ''" -w start >/dev/null
psql -X -v ON_ERROR_STOP=1 -h "$work" -p 55439 -U "$db_user" -d postgres -f "$root/src/test/corrections.database.sql" >/dev/null
psql -X -v ON_ERROR_STOP=1 -h "$work" -p 55439 -U "$db_user" -d postgres -f "$root/drizzle/migrations/0003_append_only_financial_corrections.sql" >/dev/null
psql -X -v ON_ERROR_STOP=1 -h "$work" -p 55439 -U "$db_user" -d postgres -f "$root/src/test/corrections.database-checks.sql"
