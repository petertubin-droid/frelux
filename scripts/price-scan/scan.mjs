#!/usr/bin/env node
/**
 * FRELUX price-intel scan.
 *
 * Reads the live price book, classifies every active material price, fetches
 * registered retailer catalogues, and reports per-market verification coverage.
 * With --apply it writes the validated changes back to the book.
 *
 *   node scripts/price-scan/scan.mjs                  # read + classify + report
 *   node scripts/price-scan/scan.mjs --fetch          # also fetch registered sources
 *   node scripts/price-scan/scan.mjs --fetch --apply  # write validated prices (service key)
 *   node scripts/price-scan/scan.mjs --fetch --apply --max-apply=20
 *
 * Runs unattended from .github/workflows/price-scan.yml, which commits the
 * report and the market verdict back to main.
 *
 * Classifications
 *   local_verified  real price in the market's own currency, fresh, not an FX reference
 *   fx_reference    derived from the NG book at an FX rate: NOT a local price
 *   stale           local currency but older than MAX_AGE_DAYS
 *
 * Fetch outcomes, per matched material
 *   unchanged       within 0.5% of the book: the row is re-dated, price untouched
 *   candidate       moved by up to 40%: a new row replaces the old one
 *   first_price     benchmark with no price yet: the retailer price seeds it
 *   out_of_band     moved by more than 40%: reported, never written
 *   duplicate       another retailer won the same material in the same market
 *   deferred        past the per-run write ceiling: the next run picks it up
 *
 * Every write keeps the retailer URL and fetch date with the price, the old row
 * is retired only after its replacement is in, and a failed write fails the run.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { parseCatalogue, scoreMatch } from "./match.mjs";
import { isVerifiedCatalogueUrl, loadVerifiedCatalogueUrls } from "./verified-sources.mjs";
import {
  DEFAULT_MAX_APPLY,
  MARKET_CURRENCY,
  MAX_AGE_DAYS,
  MIN_MATCH_SCORE,
  confirmPayload,
  evaluatePrice,
  marketOf,
  planWrites,
  resolveDuplicates,
  summariseMarkets,
  verificationVerdict,
  writePayload,
} from "./plan.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const USER_AGENT = "FRELUX price-intel (+https://github.com/petertubin-droid/frelux)";
const PAGE_SIZE = 1000; // PostgREST caps a response at 1,000 rows by default
const MAX_CATALOGUE_PAGES = 8;
const FETCH_TIMEOUT_MS = 20_000;

const envFile = path.join(ROOT, ".env.local");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const URL_BASE = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const READ_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const WRITE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!URL_BASE || !READ_KEY) {
  console.error("no Supabase URL/anon key available");
  process.exit(2);
}

const argValue = (name) =>
  (process.argv.find((a) => a.startsWith(`--${name}=`)) || "").split("=")[1];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * fetch with a timeout and retries on 403/429/5xx. Retailers behind a CDN
 * answer a first request with 503 and the third with a page, so one failure
 * says nothing about whether a source is alive.
 */
async function fetchWithRetry(url, init = {}, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (res.ok || ![403, 429, 500, 502, 503, 504].includes(res.status) || i === attempts - 1) {
        return res;
      }
      lastError = new Error(`http ${res.status}`);
    } catch (error) {
      lastError = error;
      if (i === attempts - 1) throw error;
    }
    await sleep(1500 * 2 ** i);
  }
  throw lastError;
}

const rest = async (pathAndQuery, init = {}) => {
  const key = init.key || READ_KEY;
  const res = await fetchWithRetry(`${URL_BASE}/rest/v1/${pathAndQuery}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`${pathAndQuery} -> ${res.status} ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
};

/**
 * Reads every row of a query. The old scan asked for limit=5000, but the API
 * caps a response at 1,000 rows, so every report since October said exactly
 * "1000 active prices" and the rest of the book was never classified.
 */
async function restAll(pathAndQuery) {
  const out = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await rest(`${pathAndQuery}&order=id.asc&limit=${PAGE_SIZE}&offset=${offset}`);
    out.push(...page);
    if (page.length < PAGE_SIZE) return out;
  }
}

/** Shopify and WooCommerce both page with `page=N`; stop on a short page. */
function pageUrl(url, platform, page) {
  const u = new URL(url);
  u.searchParams.set("page", String(page));
  if (platform === "shopify" && !u.searchParams.has("limit")) u.searchParams.set("limit", "250");
  return u.toString();
}

async function fetchCatalogue(catalogue) {
  const products = [];
  let pages = 0;
  for (let page = 1; page <= MAX_CATALOGUE_PAGES; page++) {
    const res = await fetchWithRetry(pageUrl(catalogue.url, catalogue.platform, page), {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
    if (!res.ok) {
      // A failed first page is a dead feed; a failed later page just ends it.
      if (page === 1) return { status: `http_${res.status}`, products, pages };
      break;
    }
    const json = await res.json();
    const raw = catalogue.platform === "shopify" ? json?.products || [] : Array.isArray(json) ? json : json?.products || [];
    pages = page;
    products.push(...parseCatalogue(catalogue.platform, json));
    if (raw.length === 0) break;
    // WooCommerce says how many pages there are; Shopify only stops returning.
    const total = Number(res.headers.get("x-wp-totalpages"));
    if (Number.isFinite(total) && total > 0 && page >= total) break;
  }
  return { status: "fetched", products, pages };
}

/** The newest active row per material and market: the price a scan compares to. */
function currentPriceIndex(prices) {
  const index = new Map();
  for (const row of prices) {
    const key = `${row.ref_id}|${marketOf(row)}`;
    const prev = index.get(key);
    if (!prev || String(row.effective_date || "") > String(prev.effective_date || "")) {
      index.set(key, row);
    }
  }
  return index;
}

async function applyPlan(plan, today) {
  const result = { written: 0, confirmed: 0, retired: 0, failures: [] };
  const headers = { Prefer: "return=minimal" };
  for (const row of plan.writes) {
    try {
      await rest("estimation_prices", {
        method: "POST",
        key: WRITE_KEY,
        headers,
        body: JSON.stringify(writePayload(row, today)),
      });
      row.applied = true;
      result.written += 1;
      // Retire the old row only once its replacement exists, so a failed
      // insert can never leave a material with no active price.
      if (row.current_id) {
        await rest(`estimation_prices?id=eq.${row.current_id}`, {
          method: "PATCH",
          key: WRITE_KEY,
          headers,
          body: JSON.stringify({ is_active: false }),
        });
        result.retired += 1;
      }
    } catch (error) {
      result.failures.push({ material: row.material, market: row.market, error: String(error).slice(0, 200) });
    }
  }
  for (const row of plan.confirms) {
    try {
      await rest(`estimation_prices?id=eq.${row.current_id}`, {
        method: "PATCH",
        key: WRITE_KEY,
        headers,
        body: JSON.stringify(confirmPayload(row, today)),
      });
      row.confirmed = true;
      result.confirmed += 1;
    } catch (error) {
      result.failures.push({ material: row.material, market: row.market, error: String(error).slice(0, 200) });
    }
  }
  return result;
}

const main = async () => {
  const doFetch = process.argv.includes("--fetch");
  const doApply = process.argv.includes("--apply");
  const maxApply = Number(argValue("max-apply")) || DEFAULT_MAX_APPLY;
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);

  const prices = await restAll(
    "estimation_prices?select=id,price_type,ref_id,price,currency,market,effective_date,notes,price_source,is_active&price_type=eq.material&is_active=eq.true",
  );
  const materials = await restAll("estimation_materials?select=id,slug,name,category&is_active=eq.true");
  const byId = new Map(materials.map((m) => [m.id, m]));
  const bySlug = new Map(materials.map((m) => [m.slug, m]));
  const current = currentPriceIndex(prices);
  const byMarket = summariseMarkets(prices, now);

  const sourcesDoc = JSON.parse(fs.readFileSync(path.join(HERE, "sources.json"), "utf8"));
  const sources = (sourcesDoc.sources || []).filter((s) => s.url && s.active !== false);
  const catalogues = (sourcesDoc.catalogues || []).filter((c) => c.url && c.active !== false);
  // Only a URL the registry has probed may become a price. Registration in
  // sources.json says where to look; verified-sources.json says where looking
  // produced real building products in the market's own currency.
  const verifiedRegistry = loadVerifiedCatalogueUrls(HERE);
  const verifiedCount = catalogues.filter((c) => isVerifiedCatalogueUrl(c.url, verifiedRegistry)).length;

  let fetched = [];
  const catalogueReport = [];

  if (doFetch) {
    // Per-SKU sources: one product page, one material.
    for (const source of sources) {
      const market = source.market || marketOf({ currency: source.currency });
      const row = current.get(`${source.ref_id}|${market}`);
      try {
        const res = await fetchWithRetry(source.url, { headers: { "User-Agent": USER_AGENT } });
        const html = await res.text();
        const match = html.match(source.pattern ? new RegExp(source.pattern) : /"price"\s*:\s*"?([0-9.]+)/i);
        const value = match ? Number(match[1]) : NaN;
        const { status, drift } = evaluatePrice(value, row?.price);
        fetched.push({
          ref_id: source.ref_id,
          material: byId.get(source.ref_id)?.slug ?? null,
          market,
          retailer: source.retailer,
          url: source.url,
          product: source.product || source.retailer,
          currency: source.currency,
          fetched_price: Number.isFinite(value) ? value : null,
          current_price: row?.price ?? null,
          current_id: row?.id ?? null,
          drift: drift === null ? null : Number(drift.toFixed(3)),
          source_kind: "product",
          source_verified: isVerifiedCatalogueUrl(source.url, verifiedRegistry),
          status,
        });
      } catch (error) {
        fetched.push({ ...source, market, status: "fetch_failed", error: String(error).slice(0, 160) });
      }
    }

    // Catalogue feeds: a retailer product list, matched to the book.
    for (const catalogue of catalogues) {
      const currency = catalogue.currency || MARKET_CURRENCY[catalogue.market];
      const verified = isVerifiedCatalogueUrl(catalogue.url, verifiedRegistry);
      const entry = {
        market: catalogue.market,
        retailer: catalogue.retailer,
        url: catalogue.url,
        currency,
        verified,
        pages: 0,
        products_seen: 0,
        matched: 0,
        candidates: 0,
        status: "fetched",
      };
      if (!verified) {
        // Readable but unvouched: skipped rather than trusted, because a feed
        // that has not been probed may be another market's shop or currency.
        entry.status = "unverified_source";
        catalogueReport.push(entry);
        continue;
      }
      try {
        const { status, products: raw, pages } = await fetchCatalogue(catalogue);
        entry.status = status;
        entry.pages = pages;
        const products = raw.filter((p) => p.name && Number.isFinite(p.price) && p.price > 0);
        entry.products_seen = products.length;
        if (status !== "fetched") {
          catalogueReport.push(entry);
          continue;
        }
        if (!products.length) {
          // A feed that answers 200 but publishes every price as "0" is not a
          // price source. Saying so beats reporting a silent zero.
          entry.status = "no_priced_products";
          catalogueReport.push(entry);
          continue;
        }

        // Targets: the market's own priced materials plus the generic
        // benchmark materials. A benchmark with no price yet becomes a
        // first_price, so the seeded rate always has a retailer page behind it.
        const targets = new Map();
        for (const row of current.values()) {
          if (marketOf(row) === catalogue.market && row.currency === currency) {
            targets.set(row.ref_id, { row, benchmark: false });
          }
        }
        for (const slug of sourcesDoc.benchmarks || []) {
          const m = bySlug.get(slug);
          if (m && !targets.has(m.id)) targets.set(m.id, { row: null, benchmark: true });
          else if (m) targets.get(m.id).benchmark = true;
        }

        for (const [refId, { row, benchmark }] of targets) {
          const material = byId.get(refId);
          if (!material) continue;
          let best = null;
          for (const product of products) {
            const { score, reason } = scoreMatch(material.name, product.name, { benchmark });
            if (score > (best?.score ?? 0)) best = { ...product, score, reason };
          }
          if (!best || best.score < MIN_MATCH_SCORE) continue;
          entry.matched += 1;
          const fetchedPrice = Number(best.price.toFixed(2));
          const { status: verdict, drift } = evaluatePrice(fetchedPrice, row?.price);
          if (verdict === "candidate" || verdict === "first_price") entry.candidates += 1;
          fetched.push({
            ref_id: refId,
            material: material.slug,
            market: catalogue.market,
            retailer: catalogue.retailer,
            url: catalogue.url,
            product: best.name,
            match_score: best.score,
            currency,
            fetched_price: fetchedPrice,
            current_price: row?.price ?? null,
            current_id: row?.id ?? null,
            drift: drift === null ? null : Number(drift.toFixed(3)),
            source_kind: "catalogue",
            source_verified: true,
            status: verdict,
          });
        }
      } catch (error) {
        entry.status = "fetch_failed";
        entry.error = String(error).slice(0, 160);
      }
      catalogueReport.push(entry);
    }
  }

  fetched = resolveDuplicates(fetched);
  const plan = planWrites(fetched, { maxApply });
  fetched = plan.rows;

  const apply = { requested: doApply, performed: false, reason: null, max_apply: maxApply };
  if (doApply) {
    if (!WRITE_KEY) {
      apply.reason = "no service-role key available: cannot write prices";
    } else if (!plan.writes.length && !plan.confirms.length) {
      apply.reason = "no validated candidates from a verified source";
    } else {
      const result = await applyPlan(plan, today);
      Object.assign(apply, result, { performed: result.written + result.confirmed > 0 });
      if (result.failures.length) apply.reason = `${result.failures.length} write(s) failed`;
      // A price that moved silently is the one thing a buyer cannot forgive,
      // so the strip announces real changes for 48 hours.
      if (result.written > 0) apply.notice = "pending";
    }
  }

  const counts = {};
  for (const row of fetched) counts[row.status] = (counts[row.status] || 0) + 1;

  const report = {
    generated_at: new Date(now).toISOString(),
    material_prices_active: prices.length,
    materials_active: materials.length,
    max_age_days: MAX_AGE_DAYS,
    by_market: Object.fromEntries(Object.entries(byMarket).sort(([a], [b]) => a.localeCompare(b))),
    sources_registered: (sourcesDoc.sources || []).length,
    sources_usable: sources.length,
    catalogues_registered: catalogues.length,
    catalogues_verified: verifiedCount,
    catalogues: catalogueReport,
    outcomes: counts,
    fetched,
    apply,
  };

  const outDir = path.join(ROOT, "data/price-scan");
  fs.mkdirSync(outDir, { recursive: true });
  const writeReport = () => {
    const json = JSON.stringify(report, null, 2) + "\n";
    fs.writeFileSync(path.join(outDir, `report-${today}.json`), json);
    fs.writeFileSync(path.join(outDir, "latest.json"), json);
  };
  writeReport();

  if (apply.notice === "pending") {
    const notice = spawnSync(
      process.execPath,
      [
        path.join(ROOT, "node_modules/tsx/dist/cli.mjs"),
        "--tsconfig",
        path.join(ROOT, "tsconfig.app.json"),
        path.join(HERE, "publish-notice.ts"),
      ],
      { stdio: "inherit", cwd: ROOT },
    );
    apply.notice = notice.status === 0 ? "published" : `publish failed (${notice.status})`;
    writeReport();
  }

  // Publish the market verification verdict for the UI gate. Counts only: no
  // prices leave this file, so it is safe to ship in the bundle.
  fs.writeFileSync(
    path.join(ROOT, "src/lib/international/price-verification.json"),
    JSON.stringify(verificationVerdict(byMarket, report.generated_at), null, 2) + "\n",
  );

  const rows = Object.entries(byMarket).sort((a, b) => b[1].total - a[1].total);
  console.log(`prices active: ${prices.length}, materials: ${materials.length}`);
  console.log("market  total  local  fx_ref  stale");
  for (const [market, c] of rows) {
    console.log(
      `${market.padEnd(5)} ${String(c.total).padStart(6)} ${String(c.local_verified).padStart(6)} ${String(c.fx_reference).padStart(7)} ${String(c.stale).padStart(6)}`,
    );
  }
  console.log(`catalogues: ${catalogues.length} registered, ${verifiedCount} verified`);
  console.log(`outcomes: ${JSON.stringify(counts)}`);
  if (doApply) {
    console.log(
      `apply: written ${apply.written ?? 0}, retired ${apply.retired ?? 0}, confirmed ${apply.confirmed ?? 0}${apply.reason ? ` (${apply.reason})` : ""}`,
    );
  }
  console.log(`report: data/price-scan/report-${today}.json`);

  // A failed write must fail the run, so the workflow shows red instead of
  // committing a report that claims the book was updated.
  if (apply.failures?.length) process.exitCode = 1;
};

main().catch((error) => {
  console.error("scan failed:", error.message);
  process.exit(1);
});
