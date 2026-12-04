#!/usr/bin/env node
/**
 * FRELUX weekly price-intel scan.
 *
 * Reads the live price book, classifies every active material price, fetches
 * registered retailer sources, and reports per-market verification coverage.
 *
 *   node scripts/price-scan/scan.mjs            # read + classify + report
 *   node scripts/price-scan/scan.mjs --fetch    # also fetch registered sources
 *   node scripts/price-scan/scan.mjs --apply    # write verified prices (needs service token)
 *
 * Classifications
 *   local_verified  real price in the market's own currency, fresh, not an FX reference
 *   fx_reference    derived from the NG book at an FX rate: NOT a local price
 *   stale           local currency but older than MAX_AGE_DAYS
 *
 * Apply refuses to run without a service-role key, and every write keeps the
 * retailer URL and fetch date with the price so the result stays auditable.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseCatalogue, scoreMatch } from "./match.mjs";
import { spawnSync } from "node:child_process";
import { isVerifiedCatalogueUrl, loadVerifiedCatalogueUrls } from "./verified-sources.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const MAX_AGE_DAYS = 45;
const SANE_BAND = 0.4; // reject a fetched price more than 40% away from current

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

const rest = async (pathAndQuery, init = {}) => {
  const res = await fetch(`${URL_BASE}/rest/v1/${pathAndQuery}`, {
    ...init,
    headers: {
      apikey: init.key || READ_KEY,
      Authorization: `Bearer ${init.key || READ_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`${pathAndQuery} -> ${res.status} ${await res.text()}`);
  return res.json();
};

// Market currency map, straight from the market registry the UI uses.
const MARKET_CURRENCY = {
  NG: "NGN", US: "USD", GB: "GBP", CA: "CAD", AU: "AUD", DE: "EUR", FR: "EUR",
  IT: "EUR", ES: "EUR", PT: "EUR", IE: "EUR", NL: "EUR", BE: "EUR", AT: "EUR",
  IN: "INR", GH: "GHS", KE: "KES", ZA: "ZAR", AE: "AED", SA: "SAR", BR: "BRL",
  MX: "MXN", CN: "CNY", JP: "JPY", KR: "KRW", ID: "IDR", PH: "PHP", TH: "THB",
  MY: "MYR", SG: "SGD", PK: "PKR", EG: "EGP", TR: "TRY", PL: "PLN", SE: "SEK",
  DK: "DKK", NO: "NOK", FI: "EUR", CH: "CHF", NZ: "NZD", TZ: "TZS", ET: "ETB",
  CI: "XOF",
};

const daysAgo = (iso) => Math.round((Date.now() - new Date(iso).getTime()) / 86400000);
// Provenance lives in two columns: the reference seed wrote the sentence into
// notes, while reviewed corrections record their evidence in price_source. A
// price is an FX reference if EITHER still says so, otherwise a corrected row
// keeps being counted as a reference and the coverage number never moves.
const isFxReference = (...fields) => fields.some((f) => /fx reference/i.test(f || ""));

const main = async () => {
  const doFetch = process.argv.includes("--fetch");
  const doApply = process.argv.includes("--apply");

  const prices = await rest(
    "estimation_prices?select=id,price_type,ref_id,price,currency,effective_date,notes,price_source,is_active&price_type=eq.material&is_active=eq.true&limit=5000",
  );
  const materials = await rest("estimation_materials?select=id,slug,name,category&is_active=eq.true&limit=2000");
  const byId = new Map(materials.map((m) => [m.id, m]));

  const byCurrency = {};
  for (const row of prices) {
    const market = Object.entries(MARKET_CURRENCY).find(([, cur]) => cur === row.currency)?.[0] || row.currency;
    byCurrency[market] ??= { total: 0, local_verified: 0, fx_reference: 0, stale: 0 };
    byCurrency[market].total += 1;
    const age = daysAgo(row.effective_date || "1970-01-01");
    if (isFxReference(row.notes, row.price_source)) byCurrency[market].fx_reference += 1;
    else if (age > MAX_AGE_DAYS) byCurrency[market].stale += 1;
    else byCurrency[market].local_verified += 1;
  }

  const sourcesDoc = JSON.parse(fs.readFileSync(path.join(HERE, "sources.json"), "utf8"));
  const sources = (sourcesDoc.sources || []).filter((s) => s.url && s.active !== false);

  const fetched = [];
  if (doFetch) {
    for (const source of sources) {
      try {
        const res = await fetch(source.url, { headers: { "User-Agent": "FRELUX price-intel (weekly)" } });
        const html = await res.text();
        const match = html.match(source.pattern ? new RegExp(source.pattern) : /"price"\s*:\s*"?([0-9.]+)/i);
        const value = match ? Number(match[1]) : null;
        if (!value || !Number.isFinite(value)) {
          fetched.push({ ...source, status: "unparsed" });
          continue;
        }
        const current = prices.find((p) => p.ref_id === source.ref_id && p.currency === source.currency);
        const drift = current ? Math.abs(value - current.price) / current.price : 0;
        const withinBand = drift <= SANE_BAND;
        fetched.push({
          ...source,
          fetched_price: value,
          current_price: current?.price ?? null,
          drift: Number(drift.toFixed(3)),
          status: withinBand ? "candidate" : "out_of_band",
        });
      } catch (error) {
        fetched.push({ ...source, status: "fetch_failed", error: String(error).slice(0, 160) });
      }
    }
  }


  // Catalogue feeds: a registered retailer product list, matched to the price
  // book by the rules above. This is the wiring that lets a weekly run find
  // prices without a hand-written product URL per material.
  const catalogues = (sourcesDoc.catalogues || []).filter(
    (c) => c.url && c.active !== false,
  );
  const catalogueReport = [];
  // Only a URL the registry has probed may become a price. Registration in
  // sources.json says where to look; verified-sources.json says where looking
  // produced real building products in the market's own currency.
  const verifiedRegistry = loadVerifiedCatalogueUrls(HERE);
  const verifiedCount = catalogues.filter((c) =>
    isVerifiedCatalogueUrl(c.url, verifiedRegistry),
  ).length;
  if (doFetch) {
    for (const catalogue of catalogues) {
      const currency = catalogue.currency || MARKET_CURRENCY[catalogue.market];
      const verified = isVerifiedCatalogueUrl(catalogue.url, verifiedRegistry);
      const entry = {
        market: catalogue.market,
        retailer: catalogue.retailer,
        url: catalogue.url,
        currency,
        verified,
        products_seen: 0,
        matched: 0,
        candidates: 0,
        status: "fetched",
      };
      if (!verified) {
        // Readable but unvouched: skipped rather than trusted, because a feed
        // that has not been probed may be another market's shop or another
        // market's currency.
        entry.status = "unverified_source";
        catalogueReport.push(entry);
        continue;
      }
      try {
        const res = await fetch(catalogue.url, {
          headers: {
            "User-Agent": "FRELUX price-intel (weekly)",
            Accept: "application/json",
          },
        });
        if (!res.ok) {
          entry.status = `http_${res.status}`;
          catalogueReport.push(entry);
          continue;
        }
        const products = parseCatalogue(catalogue.platform, await res.json())
          .filter((p) => p.name && Number.isFinite(p.price) && p.price > 0);
        entry.products_seen = products.length;
        if (!products.length) {
          // A feed that answers 200 but publishes every price as "0" is not a
          // price source. Saying so beats reporting a silent zero.
          entry.status = "no_priced_products";
          catalogueReport.push(entry);
          continue;
        }

        // Targets are the market's own priced rows plus the generic benchmark
        // materials, which carry no price yet. A benchmark match becomes the
        // first price for that material in that market, so the rate always has
        // a retailer page behind it.
        const marketPrices = prices.filter((p) => p.currency === currency);
        const benchmarkTargets = (sourcesDoc.benchmarks || [])
          .map((slug) => materials.find((m) => m.slug === slug))
          .filter(Boolean)
          .map((m) => ({
            ref_id: m.id,
            price: null,
            currency,
            name: m.name,
            benchmark: true,
          }));
        for (const row of [...marketPrices, ...benchmarkTargets]) {
          const material = byId.get(row.ref_id);
          if (!material) continue;
          let best = null;
          for (const product of products) {
            const { score, reason } = scoreMatch(material.name, product.name, {
              benchmark: Boolean(row.benchmark),
            });
            if (score > (best?.score ?? 0)) best = { ...product, score, reason };
          }
          if (!best || best.score < 0.8) continue;
          entry.matched += 1;
          const drift = Math.abs(best.price - row.price) / row.price;
          const withinBand = drift <= SANE_BAND;
          if (withinBand) entry.candidates += 1;
          fetched.push({
            ref_id: row.ref_id,
            material: material.slug,
            market: catalogue.market,
            retailer: catalogue.retailer,
            url: catalogue.url,
            product: best.name,
            match_score: best.score,
            currency,
            fetched_price: Number(best.price.toFixed(2)),
            current_price: row.price,
            drift: Number(drift.toFixed(3)),
            source_kind: "catalogue",
            source_verified: true,
            status: withinBand ? "candidate" : "out_of_band",
          });
        }
      } catch (error) {
        entry.status = "fetch_failed";
        entry.error = String(error).slice(0, 160);
      }
      catalogueReport.push(entry);
    }
  }

  const report = {
    generated_at: new Date().toISOString(),
    material_prices_active: prices.length,
    materials_active: materials.length,
    max_age_days: MAX_AGE_DAYS,
    by_market: byCurrency,
    sources_registered: (sourcesDoc.sources || []).length,
    sources_usable: sources.length,
    catalogues_registered: catalogues.length,
    catalogues_verified: verifiedCount,
    catalogues: catalogueReport,
    fetched,
    apply: { requested: doApply, performed: false, reason: null },
  };

  if (doApply) {
    if (!WRITE_KEY) {
      report.apply.reason = "no service-role key available: cannot write prices";
    } else if (!fetched.some((f) => f.status === "candidate")) {
      report.apply.reason = "no validated candidates to apply";
    } else {
      const now = new Date().toISOString().slice(0, 10);
      const applicable = fetched.filter(
        (f) => f.status === "candidate" && f.source_verified === true,
      );
      if (applicable.length === 0) {
        report.apply.reason = "no candidate came from a verified source";
      }
      for (const candidate of applicable) {
        await fetch(`${URL_BASE}/rest/v1/estimation_prices`, {
          method: "POST",
          headers: {
            apikey: WRITE_KEY,
            Authorization: `Bearer ${WRITE_KEY}`,
            "Content-Type": "application/json",
            Prefer: "return=minimal",
          },
          body: JSON.stringify({
            price_type: "material",
            ref_id: candidate.ref_id,
            price: candidate.fetched_price,
            currency: candidate.currency,
            effective_date: now,
            notes: `Weekly price-intel scan ${now}: ${candidate.retailer} ${candidate.url} (was ${candidate.current_price}).`,
            price_source: `Weekly auto-scan ${now}: ${candidate.retailer}, ${candidate.url}, read live.`,
            is_active: true,
          }),
        });
      }
      report.apply.performed = true;
      // A price that moved silently is the one thing a buyer cannot forgive, so
      // the strip announces it for 48 hours without anyone retyping it.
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
      report.apply.notice =
        notice.status === 0 ? "published" : `publish failed (${notice.status})`;
    }
  }

  const stamp = new Date().toISOString().slice(0, 10);
  fs.mkdirSync(path.join(ROOT, "data/price-scan"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, `data/price-scan/report-${stamp}.json`), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(ROOT, "data/price-scan/latest.json"), JSON.stringify(report, null, 2));

  // Publish the market verification verdict for the UI gate. Counts only: no
  // prices leave this file, so it is safe to ship in the bundle.
  const verification = {
    scanned_at: report.generated_at,
    max_age_days: MAX_AGE_DAYS,
    markets: Object.fromEntries(
      Object.entries(byCurrency).map(([market, c]) => [
        market,
        {
          total: c.total,
          local_verified: c.local_verified,
          fx_reference: c.fx_reference,
          stale: c.stale,
          // A market is verified only when its prices are its own and fresh.
          verified: c.total >= 3 && c.fx_reference / c.total < 0.25 && c.stale / c.total < 0.25,
        },
      ]),
    ),
  };
  fs.writeFileSync(
    path.join(ROOT, "src/lib/international/price-verification.json"),
    JSON.stringify(verification, null, 2) + "\n",
  );

  const rows = Object.entries(byCurrency).sort((a, b) => b[1].total - a[1].total);
  console.log(`prices active: ${prices.length}, materials: ${materials.length}`);
  console.log("market  total  local  fx_ref  stale");
  for (const [market, c] of rows) {
    console.log(
      `${market.padEnd(5)} ${String(c.total).padStart(6)} ${String(c.local_verified).padStart(6)} ${String(c.fx_reference).padStart(7)} ${String(c.stale).padStart(6)}`,
    );
  }
  console.log(`sources registered: ${report.sources_registered}, usable: ${report.sources_usable}`);
  if (report.apply.reason) console.log(`apply: ${report.apply.reason}`);
  console.log(`report: data/price-scan/report-${stamp}.json`);
};

main().catch((error) => {
  console.error("scan failed:", error.message);
  process.exit(1);
});
