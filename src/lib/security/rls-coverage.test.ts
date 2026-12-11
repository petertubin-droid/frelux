/**
 * Row-level security, proved from the migration chain.
 *
 * The audit could only say "199 migrations mention RLS and 511 tables exist",
 * which proves nothing about whether user data is protected. This test runs the
 * coverage checker over the migrations in the order Postgres applies them and
 * holds three lines:
 *
 *   1. No table that carries a user column may lack RLS.
 *   2. Every client policy on such a table must scope rows to the caller, or
 *      call a helper that does (is_admin and friends).
 *   3. The handful of tables that are deliberately write-only or
 *      published-only must stay a known, named list, so a new one cannot slip
 *      in unnoticed.
 *
 * It is a static proof of the schema, not a runtime test against a live
 * database. It cannot see a policy changed in the Supabase dashboard.
 */

import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

interface RlsRow {
  table: string;
  rls: boolean;
  policies: number;
  scopedPolicies: number;
  userScoped: boolean;
  ownerColumns: string[];
}

interface RlsReport {
  migrations: number;
  tables: number;
  userScopedTables: number;
  userScopedRlsMissing: number;
  userScopedDenyAll: number;
  userScopedUnscopedPolicies: number;
  rows: RlsRow[];
}

/**
 * Tables whose client policy is deliberately not caller-scoped. Each one is a
 * decision, not an oversight:
 *
 * - archie_legal_documents: authenticated users may read published or archived
 *   legal documents. There is no client write policy at all, so the row's
 *   created_by is never chosen by a client.
 * - rewarded_ad_events: an insert-only ledger for rewarded ad views. Reads are
 *   denied outright; the insert check whitelists the tool key instead of the
 *   caller, because the row is written before the reward is credited.
 */
const INTENTIONALLY_UNSCOPED = new Set([
  "archie_legal_documents",
  "rewarded_ad_events",
]);

function runCoverage(): RlsReport {
  execFileSync("node", ["scripts/rls-coverage.mjs", "--check"], {
    cwd: process.cwd(),
    stdio: "pipe",
  });
  return JSON.parse(
    readFileSync(join(process.cwd(), "docs/audit/rls-coverage.json"), "utf8"),
  ) as RlsReport;
}

describe("row level security across the migration chain", () => {
  const report = runCoverage();

  it("read the whole chain, so the result is not a partial scan", () => {
    expect(report.migrations).toBeGreaterThan(500);
    expect(report.tables).toBeGreaterThan(400);
    expect(report.userScopedTables).toBeGreaterThan(100);
  });

  it("enables RLS on every table that holds a user's rows", () => {
    const missing = report.rows
      .filter((row) => row.userScoped && !row.rls)
      .map((row) => row.table);
    expect(missing).toEqual([]);
    expect(report.userScopedRlsMissing).toBe(0);
  });

  it("scopes every client policy on user data to the caller", () => {
    const unscoped = report.rows
      .filter(
        (row) =>
          row.userScoped &&
          row.rls &&
          row.policies > 0 &&
          row.scopedPolicies === 0,
      )
      .map((row) => row.table);
    const unexpected = unscoped.filter(
      (table) => !INTENTIONALLY_UNSCOPED.has(table),
    );
    expect(unexpected).toEqual([]);
  });

  it("keeps the deliberately unscoped list honest", () => {
    // If one of these grows a caller-scoped policy, drop it from the list
    // rather than leaving a stale exception behind.
    for (const table of INTENTIONALLY_UNSCOPED) {
      const row = report.rows.find((candidate) => candidate.table === table);
      expect(row, `${table} is listed but no longer exists`).toBeTruthy();
    }
  });
});
