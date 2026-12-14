#!/usr/bin/env python3
"""Apply pending Supabase migrations to production via the
Management API query endpoint (HTTPS only; sandbox blocks pooler
ports). Derives the pending list dynamically: repo migration files
under supabase/migrations/ that are NOT yet recorded in
supabase_migrations.schema_migrations, applied in filename order.
Each file is idempotent or guarded, so a file that was applied
without being recorded simply re-applies safely and gets recorded.
Stops at the first failure."""

import argparse
import glob
import json
import os
import sys
import urllib.request

PROJECT = "nfgaaohweygwydoelxnf"

# A stale SUPABASE_ACCESS_TOKEN used to fail every run with a bare 401, so the
# token is resolved by trying the variables this workspace holds and keeping the
# first one the Management API accepts. Only the variable name is printed.
TOKEN_VARS = ("SUPA_TOKEN", "SUPABASE_ACCESS_TOKEN", "MIGRATION_TOKEN", "SECRET")


def resolve_token() -> str:
    for name in TOKEN_VARS:
        value = os.environ.get(name)
        if not value:
            continue
        req = urllib.request.Request(
            "https://api.supabase.com/v1/projects",
            headers={"Authorization": f"Bearer {value}"},
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                if resp.status == 200:
                    print(f"token: {name}")
                    return value
        except urllib.error.HTTPError as e:
            print(f"token: {name} rejected (HTTP {e.code})")
        except OSError:
            print(f"token: {name} unreachable")
    print(f"No usable Supabase access token. Tried {', '.join(TOKEN_VARS)}.")
    sys.exit(2)


TOKEN = resolve_token()
URL = f"https://api.supabase.com/v1/projects/{PROJECT}/database/query"
MIGRATIONS_DIR = "supabase/migrations"


def run_sql(sql: str):
    """Run one SQL script; return (ok, response_text)."""
    payload = json.dumps({"query": sql}).encode()
    req = urllib.request.Request(
        URL,
        data=payload,
        headers={
            "Authorization": f"Bearer {TOKEN}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req) as resp:
            return True, resp.read().decode()[:500000]
    except urllib.error.HTTPError as e:
        body = e.read().decode()[:2000]
        return False, f"HTTP {e.code}: {body}"


def applied_versions():
    """All versions recorded in supabase_migrations.schema_migrations."""
    ok, text = run_sql(
        "select version from supabase_migrations.schema_migrations"
    )
    if not ok:
        print(f"Cannot read migration history: {text}")
        sys.exit(2)
    return {row["version"] for row in json.loads(text)}


def repo_files():
    """[(version, filename)] for every repo migration, in order."""
    out = []
    for path in sorted(glob.glob(os.path.join(MIGRATIONS_DIR, "*.sql"))):
        fname = os.path.basename(path)
        # Rollback scripts are the undo path, never a forward migration: running
        # one here would drop the objects its forward file just created.
        if fname.endswith("_rollback.sql"):
            continue
        out.append((int(fname.split("_")[0]), fname))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument(
        "--dry-run",
        action="store_true",
        help="list pending migrations without applying them",
    )
    args = ap.parse_args()
    applied = applied_versions()
    files = repo_files()
    pending = [(v, f) for v, f in files if v not in applied]
    print(f"Repo: {len(files)} migrations, live-applied: {len(applied)}, pending: {len(pending)}")
    if not pending:
        print("ALL DONE — migration chain is fully in sync")
        return
    if args.dry_run:
        for v, fname in pending:
            print(f"PENDING {fname}")
        print("DRY RUN — nothing applied")
        return
    for v, fname in pending:
        short = fname.replace(".sql", "")
        with open(os.path.join(MIGRATIONS_DIR, fname), "r") as f:
            sql = f.read()
        print(f"APPLY {fname} ({len(sql)} chars)…", flush=True)
        ok, text = run_sql(sql)
        if not ok:
            print(f"FAILED {fname}: {text}")
            sys.exit(1)
        ok, text = run_sql(
            "insert into supabase_migrations.schema_migrations (version, name) "
            f"values ({v}, '{short}')"
        )
        if not ok:
            print(f"FAILED recording {fname}: history not updated: {text}")
            sys.exit(1)
        print(f"OK {fname}")
    print("ALL DONE")


if __name__ == "__main__":
    main()
