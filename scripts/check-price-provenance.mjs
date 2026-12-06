#!/usr/bin/env node
/**
 * Price provenance check.
 *
 * Every price the engines read should say where it came from. The audit found
 * 2,012 of 2,066 active rows with no scan_source, which cannot be repaired by
 * guessing: inventing a source for a price is worse than having none. So this
 * check does two things instead.
 *
 *   report  how the live book is sourced today, by market and confidence, so
 *           the debt is visible and can be worked down with real sources;
 *   guard   fail when a row created on or after CUTOVER has no provenance, so
 *           the debt stops growing while it is being paid off.
 *
 * Usage:
 *   SUPABASE_ACCESS_TOKEN=... node scripts/check-price-provenance.mjs
 */

const DEFAULT_REF = "nfgaaohweygwydoelxnf";
const ref = process.argv[2] || process.env.SUPABASE_PROJECT_REF || DEFAULT_REF;
const token = process.env.SUPABASE_ACCESS_TOKEN;

/** Rows created on or after this date must carry a source. */
const CUTOVER = "2026-12-06";

if (!token) {
  console.error("SUPABASE_ACCESS_TOKEN is not set. Refusing to guess.");
  process.exit(2);
}

const query = async (sql) => {
  const response = await fetch(
    `https://api.supabase.com/v1/projects/${ref}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: sql }),
    },
  );
  if (!response.ok) {
    throw new Error(`query failed: ${response.status} ${await response.text()}`);
  }
  return response.json();
};

const rows = await query(`
  select
    count(*) as total,
    count(*) filter (where coalesce(scan_source, '') = '') as without_source,
    count(*) filter (where scan_confidence in ('high', 'medium')) as verified,
    count(*) filter (where scan_confidence = 'low') as low,
    count(*) filter (where coalesce(scan_confidence, 'none') = 'none') as unlabelled,
    count(*) filter (
      where coalesce(scan_source, '') = '' and created_at >= '${CUTOVER}'
    ) as new_without_source
  from public.estimation_prices
  where is_active
`);

const summary = rows[0] ?? {};
const total = Number(summary.total ?? 0);
const withoutSource = Number(summary.without_source ?? 0);
const verified = Number(summary.verified ?? 0);
const newWithoutSource = Number(summary.new_without_source ?? 0);

console.log(`[prices] ${total} active rows`);
console.log(
  `[prices] ${verified} verified (medium/high), ${Number(summary.low ?? 0)} low, ${Number(summary.unlabelled ?? 0)} unlabelled`,
);
console.log(
  `[prices] ${withoutSource} carry no source (${total ? Math.round((withoutSource / total) * 100) : 0}%), ${newWithoutSource} of them created on or after ${CUTOVER}`,
);

if (newWithoutSource > 0) {
  console.error(
    `[prices] FAIL: ${newWithoutSource} row(s) created on or after ${CUTOVER} have no provenance.`,
  );
  process.exit(1);
}

console.log("[prices] guard passed: no new row is unsourced");
