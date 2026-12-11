#!/usr/bin/env bash
# Run one SQL file against the linked production project through the Supabase
# Management API (port 443), because direct Postgres on 5432 is refused from
# this sandbox.
#
# Usage: SB_TOKEN=... bash scripts/run-sql-api.sh <project-ref> <file.sql>
# The SQL is sent as a single query, so a multi-statement file runs as one
# implicit transaction: either the whole file lands or none of it does.

set -euo pipefail

ref="${1:?project ref required}"
file="${2:?sql file required}"

if [ -z "${SB_TOKEN:-}" ]; then
  echo "SB_TOKEN is not set" >&2
  exit 1
fi

python3 - "$ref" "$file" <<'PY'
import json, os, sys, urllib.request, urllib.error

ref, path = sys.argv[1], sys.argv[2]
sql = open(path, encoding="utf-8").read()
body = json.dumps({"query": sql}).encode()
req = urllib.request.Request(
    f"https://api.supabase.com/v1/projects/{ref}/database/query",
    data=body,
    headers={
        "Authorization": "Bearer " + os.environ["SB_TOKEN"],
        "Content-Type": "application/json",
    },
    method="POST",
)
try:
    with urllib.request.urlopen(req, timeout=120) as response:
        print(response.read().decode())
except urllib.error.HTTPError as error:
    print("HTTP", error.code, error.read().decode(), file=sys.stderr)
    sys.exit(1)
PY
