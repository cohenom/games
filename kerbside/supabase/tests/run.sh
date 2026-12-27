#!/usr/bin/env bash
# Runs the migration and rule tests on a throwaway Postgres. Needs Postgres 15+ binaries.
set -euo pipefail
cd "$(dirname "$0")"
bin="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1)}"
dir="$(mktemp -d)"
run() { "$@"; }
if [ "$(id -u)" = 0 ]; then chown postgres "$dir"; run() { (cd / && runuser -u postgres -- "$@"); }; fi
trap 'run "$bin/pg_ctl" -D "$dir/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$dir"' EXIT
run "$bin/initdb" -D "$dir/db" -U postgres -A trust >/dev/null
run "$bin/pg_ctl" -D "$dir/db" -w -o "-k $dir -c listen_addresses=''" -l "$dir/log" start >/dev/null
cat stub.sql ../migrations/*.sql rules.sql | run "$bin/psql" -h "$dir" -U postgres -v ON_ERROR_STOP=1 -q -o /dev/null -f -
echo "All database rules hold."
