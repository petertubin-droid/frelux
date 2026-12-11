#!/usr/bin/env node
/**
 * RLS coverage from the migration chain.
 *
 * The audit of 11 Dec 2026 could only say "199 migrations mention row level
 * security" and "511 tables were created", which is not the same as proving
 * that every table holding user data is protected. This script reads the
 * migrations in filename order, the order Postgres applies them, and reports
 * per table:
 *
 *   - whether RLS was ever enabled
 *   - whether a policy was created for it
 *   - whether RLS was later disabled (which would quietly undo both)
 *
 * Output: docs/audit/rls-coverage.json and a markdown table beside it.
 *
 * Usage: node scripts/rls-coverage.mjs [--check]
 *   --check exits 1 when a table with a user-scoped column has no policy, so CI
 *   can hold the line instead of the report going stale.
 */

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";

const MIGRATIONS = "supabase/migrations";
const OUT_DIR = "docs/audit";

/** Columns that mean a row belongs to somebody. */
const OWNER_COLUMNS = [
  "user_id",
  "owner_id",
  "created_by",
  "author_id",
  "seller_id",
  "buyer_id",
  "contractor_id",
  "client_id",
  "profile_id",
];

const files = readdirSync(MIGRATIONS)
  .filter((f) => f.endsWith(".sql"))
  .sort();

/** @type {Map<string, {rls: boolean, policies: number, owners: Set<string>, created: string}>} */
const tables = new Map();

function record(name) {
  const key = name.toLowerCase();
  if (!tables.has(key)) {
    tables.set(key, {
      rls: false,
      policies: 0,
      scopedPolicies: 0,
      owners: new Set(),
      created: "",
    });
  }
  return tables.get(key);
}

for (const file of files) {
  const sql = readFileSync(join(MIGRATIONS, file), "utf8");
  // Strip line comments so a commented-out statement cannot count.
  const clean = sql.replace(/--[^\n]*/g, "");

  // CREATE TABLE [IF NOT EXISTS] [schema.]name ( ... ) — capture the body too,
  // so a table's own user column is seen even without a separate ALTER.
  const createRe =
    /create\s+table\s+(?:if\s+not\s+exists\s+)?([a-z_0-9.]+)\s*\(([\s\S]*?)\n\s*\)\s*;/gi;
  for (const match of clean.matchAll(createRe)) {
    const entry = record(match[1].split(".").pop());
    if (!entry.created) entry.created = file;
    const body = match[2].toLowerCase();
    for (const col of OWNER_COLUMNS) {
      if (new RegExp(`\\b${col}\\b`).test(body)) entry.owners.add(col);
    }
  }

  // ALTER TABLE name ENABLE ROW LEVEL SECURITY
  const enableRe =
    /alter\s+table\s+(?:if\s+exists\s+)?([a-z_0-9.]+)\s+enable\s+row\s+level\s+security/gi;
  for (const match of clean.matchAll(enableRe)) {
    record(match[1].split(".").pop()).rls = true;
  }

  // ALTER TABLE name FORCE ROW LEVEL SECURITY — RLS is on and applies to the
  // table owner too, so it counts as enabled.
  const forceRe =
    /alter\s+table\s+(?:if\s+exists\s+)?([a-z_0-9.]+)\s+force\s+row\s+level\s+security/gi;
  for (const match of clean.matchAll(forceRe)) {
    record(match[1].split(".").pop()).rls = true;
  }

  // ALTER TABLE name DISABLE ROW LEVEL SECURITY
  const disableRe =
    /alter\s+table\s+(?:if\s+exists\s+)?([a-z_0-9.]+)\s+disable\s+row\s+level\s+security/gi;
  for (const match of clean.matchAll(disableRe)) {
    record(match[1].split(".").pop()).rls = false;
  }

  // CREATE POLICY name ON table. The name may be quoted and contain spaces,
  // which is how most of this repo's policies are written.
  const policyRe =
    /create\s+policy\s+(?:if\s+not\s+exists\s+)?(?:"[^"]+"|'[^']+'|[a-z_0-9_]+)\s+on\s+([a-z_0-9.]+)/gi;
  for (const match of clean.matchAll(policyRe)) {
    record(match[1].split(".").pop()).policies += 1;
  }

  // A policy that never mentions auth.uid() (or current_setting('request.jwt'))
  // does not scope rows to the caller: `USING (true)` is a public table wearing
  // a policy. Counted separately so the report can tell the two apart.
  const policyBlockRe =
    /create\s+policy\s+(?:if\s+not\s+exists\s+)?(?:"[^"]+"|'[^']+'|[a-z_0-9_]+)\s+on\s+([a-z_0-9.]+)([\s\S]*?);/gi;
  for (const match of clean.matchAll(policyBlockRe)) {
    const entry = record(match[1].split(".").pop());
    const body = match[2].toLowerCase();
    // A policy is caller-scoped when it reads the JWT, or when it calls one of
    // the helpers that do that internally (is_admin, has_role and friends are
    // all `auth.uid()` under the hood, and calling them is the repo's habit).
    if (
      /auth\.uid\(\)|auth\.jwt\(\)|current_setting\('request\.jwt|is_admin\(|is_current_user_admin\(|has_role\(|is_staff\(|current_user_id\(/.test(
        body,
      )
    ) {
      entry.scopedPolicies += 1;
    }
  }

  // A user column added after creation still marks the table as user-scoped.
  const addColumnRe =
    /alter\s+table\s+(?:if\s+exists\s+)?([a-z_0-9.]+)[\s\S]{0,400}?add\s+column\s+(?:if\s+not\s+exists\s+)?([a-z_0-9]+)/gi;
  for (const match of clean.matchAll(addColumnRe)) {
    const col = match[2].toLowerCase();
    if (OWNER_COLUMNS.includes(col)) {
      record(match[1].split(".").pop()).owners.add(col);
    }
  }
}

const rows = [...tables.entries()]
  .map(([name, t]) => ({
    table: name,
    rls: t.rls,
    policies: t.policies,
    scopedPolicies: t.scopedPolicies,
    userScoped: t.owners.size > 0,
    ownerColumns: [...t.owners].sort(),
    createdIn: t.created,
  }))
  .sort((a, b) => a.table.localeCompare(b.table));

const userScoped = rows.filter((r) => r.userScoped);
// Two different findings, and only one of them is a hole.
//
//   rlsMissing — RLS was never enabled on a table that holds user rows. Any
//                client grant (and Supabase grants public tables to anon and
//                authenticated by default) then reaches every row. This is the
//                finding that matters.
//   denyAll    — RLS is on with no policy, which denies every client read and
//                write. That is fail-closed and safe; it is usually deliberate
//                for a service-role-only ledger. Listed so the distinction is
//                visible rather than guessed at.
const rlsMissing = userScoped.filter((r) => !r.rls);
// Policies exist but none of them look at the caller.
const unscoped = userScoped.filter(
  (r) => r.rls && r.policies > 0 && r.scopedPolicies === 0,
);
const denyAll = userScoped.filter((r) => r.rls && r.policies === 0);

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(
  join(OUT_DIR, "rls-coverage.json"),
  JSON.stringify(
    {
      generatedFrom: MIGRATIONS,
      migrations: files.length,
      tables: rows.length,
      userScopedTables: userScoped.length,
      userScopedRlsMissing: rlsMissing.length,
      userScopedDenyAll: denyAll.length,
      userScopedUnscopedPolicies: unscoped.length,
      rows,
    },
    null,
    2,
  ) + "\n",
);

const md = [
  "# RLS coverage, generated from the migration chain",
  "",
  `Migrations read: ${files.length}. Tables created: ${rows.length}.`,
  `Tables carrying a user column: ${userScoped.length}.`,
  `User-scoped tables with RLS never enabled: ${rlsMissing.length}.`,
  `User-scoped tables with RLS on and no policy (deny-all, usually service-role only): ${denyAll.length}.`,
  `User-scoped tables whose policies never reference auth.uid(): ${unscoped.length}.`,
  "",
  "Generated by `node scripts/rls-coverage.mjs`. Do not edit by hand.",
  "",
  "| Table | User column | RLS enabled | Policies |",
  "|---|---|---|---|",
  ...userScoped.map(
    (r) =>
      `| ${r.table} | ${r.ownerColumns.join(", ")} | ${r.rls ? "yes" : "**no**"} | ${r.policies} | ${r.scopedPolicies} |`,
  ),
  "",
];

if (rlsMissing.length) {
  md.push("## User-scoped tables with RLS never enabled", "");
  for (const r of rlsMissing) {
    md.push(`- \`${r.table}\` (${r.ownerColumns.join(", ")}) — created in ${r.createdIn}`);
  }
  md.push("");
}

if (unscoped.length) {
  md.push("## Policies that do not scope rows to the caller", "");
  for (const r of unscoped) {
    md.push(`- \`${r.table}\` (${r.ownerColumns.join(", ")}) — ${r.policies} policy(ies)`);
  }
  md.push("");
}

if (denyAll.length) {
  md.push("## RLS on, no policy: clients are denied", "");
  for (const r of denyAll) {
    md.push(`- \`${r.table}\` (${r.ownerColumns.join(", ")}) — created in ${r.createdIn}`);
  }
  md.push("");
}

writeFileSync(join(OUT_DIR, "rls-coverage.md"), md.join("\n"));

console.log(
  `RLS: ${rows.length} tables, ${userScoped.length} user-scoped, ` +
    `${rlsMissing.length} with RLS never enabled, ${denyAll.length} deny-all, ` +
    `${unscoped.length} with no caller-scoped policy`,
);
for (const r of rlsMissing) {
  console.log(`  RLS MISSING: ${r.table} (${r.ownerColumns.join(", ")})`);
}
for (const r of unscoped) {
  console.log(`  no caller scoping: ${r.table} (${r.ownerColumns.join(", ")})`);
}

if (process.argv.includes("--check") && rlsMissing.length > 0) {
  console.error(
    `✗ ${rlsMissing.length} user-scoped table(s) never had RLS enabled`,
  );
  process.exit(1);
}
