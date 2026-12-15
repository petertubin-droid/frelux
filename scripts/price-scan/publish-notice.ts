#!/usr/bin/env node
/**
 * Publish the price announcement a scan earns.
 *
 * The scanner writes prices; this turns the changes it applied into the line the
 * notice strip shows for 48 hours, so a refreshed material index reaches
 * visitors without anyone retyping it. It reads the scan report rather than the
 * database, because the report already holds the before and after of every
 * applied change.
 *
 *   npx tsx scripts/price-scan/publish-notice.ts                # publish
 *   npx tsx scripts/price-scan/publish-notice.ts --dry-run      # print only
 *   npx tsx scripts/price-scan/publish-notice.ts --from data/price-scan/report-2026-12-04.json
 *
 * A run with no applied change publishes nothing: the strip is not a place to
 * announce movement that did not happen.
 */
import fs from "node:fs";
import path from "node:path";
import {
  composePriceNotice,
  priceNoticeExpiry,
  type PriceUpdate,
} from "../../src/lib/pricing/price-notice";

const ROOT = path.resolve(
  path.dirname(new URL(import.meta.url).pathname),
  "../..",
);

function loadEnv() {
  const file = path.join(ROOT, ".env.local");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}
loadEnv();

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const fromFlag = args.indexOf("--from");
const fromFile =
  fromFlag >= 0 && args[fromFlag + 1]
    ? path.resolve(ROOT, args[fromFlag + 1])
    : path.join(ROOT, "data/price-scan/latest.json");

interface ScanFetch {
  ref_id?: string;
  material: string;
  market: string;
  currency: string;
  retailer?: string;
  url?: string;
  current_price: number | null;
  fetched_price: number;
  status: string;
  source_verified?: boolean;
  applied?: boolean;
}

interface ScanReport {
  generated_at?: string;
  fetched?: ScanFetch[];
  apply?: { performed?: boolean; reason?: string | null };
}

/**
 * Only rows the scan actually wrote, and only real moves. A capped, failed or
 * duplicate candidate never reached the book, and a first price has no "from",
 * so announcing either would describe a change visitors cannot see.
 */
function appliedUpdates(report: ScanReport): PriceUpdate[] {
  return (report.fetched ?? [])
    .filter(
      (row) =>
        row.applied === true &&
        row.status === "candidate" &&
        row.source_verified === true &&
        Number(row.current_price) > 0,
    )
    .map((row) => ({
      market: row.market,
      material: row.material,
      currency: row.currency,
      from: Number(row.current_price),
      to: Number(row.fetched_price),
      retailer: row.retailer,
    }));
}

async function writeSettings(message: string, publishedAt: Date) {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "no Supabase URL or service-role key: cannot publish the notice",
    );
  }
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
  // The strip reads one settings row, so the update targets that row rather
  // than inserting a second one.
  const rows = await fetch(`${url}/rest/v1/site_settings?select=id&limit=1`, {
    headers,
  })
    .then((res) => (res.ok ? res.json() : []))
    .catch(() => []);
  const id = Array.isArray(rows) ? rows[0]?.id : null;
  if (!id) throw new Error("site_settings has no row to update");

  const res = await fetch(`${url}/rest/v1/site_settings?id=eq.${id}`, {
    method: "PATCH",
    headers: { ...headers, Prefer: "return=minimal" },
    body: JSON.stringify({
      price_notice_enabled: true,
      price_notice_message: message,
      price_notice_at: publishedAt.toISOString(),
    }),
  });
  if (!res.ok) {
    throw new Error(
      `site_settings update failed: ${res.status} ${await res.text()}`,
    );
  }
}

async function main() {
  if (!fs.existsSync(fromFile)) {
    console.log(
      `publish-notice: no scan report at ${path.relative(ROOT, fromFile)}`,
    );
    return;
  }
  const report = JSON.parse(fs.readFileSync(fromFile, "utf8")) as ScanReport;
  const now = new Date();
  const notice = composePriceNotice(appliedUpdates(report), now);

  if (!notice) {
    console.log("publish-notice: no applied price change, nothing to announce");
    return;
  }

  const payload = {
    message: notice.message,
    published_at: now.toISOString(),
    expires_at: priceNoticeExpiry(now).toISOString(),
    count: notice.count,
    markets: notice.markets,
    biggest_move_pct: Number(notice.biggestMovePct.toFixed(2)),
  };

  // The same text the strip shows is written beside the scan, so the prerender
  // can bake the strip into the HTML and an auditor can see what was announced.
  const outDir = path.join(ROOT, "data/price-scan");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "price-notice.json"),
    JSON.stringify(payload, null, 2),
  );

  if (dryRun) {
    console.log(`publish-notice (dry run): ${notice.message}`);
    return;
  }

  await writeSettings(notice.message, now);
  console.log(`publish-notice: published for 48 hours: ${notice.message}`);
}

main().catch((error) => {
  console.error(
    `publish-notice: ${error instanceof Error ? error.message : error}`,
  );
  process.exitCode = 1;
});
