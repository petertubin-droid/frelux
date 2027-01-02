#!/usr/bin/env node
/**
 * Sync static fallback price books from the live Supabase estimation_prices table.
 *
 * Updates three static modules in place so offline fallbacks and pre-load
 * references stay aligned with the live scanner-managed database:
 *   1. src/lib/international/bundled-price-books.ts (BUNDLED_PRICE_BOOK, BUNDLED_BOOK_VERSION, BUNDLED_PRICED_MARKETS)
 *   2. src/lib/estimation/build-to-roof-engine.ts   (DEFAULT_PRICES numeric keys + price_date)
 *   3. src/lib/estimation/price-scanner.ts          (FALLBACK_PRICES entries matching live NG rows)
 *
 * Usage:
 *   node scripts/sync-static-prices.mjs --snapshot=/path/to/rows.json
 *   SUPABASE_URL=... SUPABASE_ANON_KEY=... node scripts/sync-static-prices.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

const BUNDLED_PATH = path.join(ROOT, "src/lib/international/bundled-price-books.ts");
const ENGINE_PATH = path.join(ROOT, "src/lib/estimation/build-to-roof-engine.ts");
const SCANNER_PATH = path.join(ROOT, "src/lib/estimation/price-scanner.ts");

// Known unit-mismatch scan outliers kept out of FALLBACK_PRICES until corrected upstream.
const FALLBACK_OUTLIER_MAX_PRICE = new Map([
  ["plumb-pipe-waste", 500_000],
]);

function parseArg(name) {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : null;
}

async function fetchLiveRowsFromSupabase() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("Provide --snapshot=<file> or set SUPABASE_URL and SUPABASE_ANON_KEY.");
  }

  const pageSize = 1000;
  let offset = 0;
  const rows = [];

  for (;;) {
    const endpoint =
      `${url}/rest/v1/estimation_prices` +
      `?select=market,price,currency,effective_date,price_source,origin,last_scanned_at,estimation_materials!inner(slug,name,category,pack_size,is_active)` +
      `&price_type=eq.material&is_active=eq.true&price=gt.0` +
      `&order=effective_date.desc&limit=${pageSize}&offset=${offset}`;
    const res = await fetch(endpoint, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
      },
    });
    if (!res.ok) {
      throw new Error(`Supabase REST ${res.status}: ${await res.text()}`);
    }
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    for (const r of batch) {
      const m = r.estimation_materials;
      if (!m || m.is_active === false || !m.slug) continue;
      rows.push({
        slug: m.slug,
        name: m.name,
        category: m.category,
        pack_size: m.pack_size ?? null,
        market: r.market,
        price: Number(r.price),
        currency: r.currency,
        effective_date: r.effective_date,
        price_source: r.price_source ?? null,
        origin: r.origin ?? null,
        last_scanned_at: r.last_scanned_at ?? null,
      });
    }
    if (batch.length < pageSize) break;
    offset += pageSize;
  }

  return rows;
}

async function loadSnapshotRows() {
  const snap = parseArg("snapshot");
  if (snap) {
    return JSON.parse(fs.readFileSync(snap, "utf8"));
  }
  return fetchLiveRowsFromSupabase();
}

function cleanSource(src) {
  if (!src) return null;
  return String(src).replace(/\s+/g, " ").trim() || null;
}

function normalizeDate(value) {
  if (!value) return new Date().toISOString().slice(0, 10);
  const s = String(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : new Date().toISOString().slice(0, 10);
}

function syncBundledPriceBooks(rows, stamp, existingBook) {
  const merged = JSON.parse(JSON.stringify(existingBook));
  let updated = 0;
  let addedMaterials = 0;
  let addedMarkets = 0;

  for (const r of rows) {
    const slug = r.slug;
    const market = r.market;
    const price = Number(r.price);
    if (!slug || !market || !Number.isFinite(price) || price <= 0) continue;

    if (!merged[slug]) {
      merged[slug] = {
        name: r.name || slug,
        category: r.category || "general",
        pack: r.pack_size === null || r.pack_size === undefined ? null : Number(r.pack_size),
        markets: {},
      };
      addedMaterials++;
    }

    const prev = merged[slug].markets[market];
    const next = {
      p: price,
      c: String(r.currency || prev?.c || "").trim().toUpperCase(),
      v: normalizeDate(r.effective_date || prev?.v || stamp),
      s: cleanSource(r.price_source) ?? prev?.s ?? null,
      f: prev?.f ?? null,
    };

    if (!prev) {
      addedMarkets++;
      merged[slug].markets[market] = next;
    } else if (
      prev.p !== next.p ||
      prev.c !== next.c ||
      prev.v < next.v ||
      (next.s && next.s !== prev.s && next.v >= prev.v)
    ) {
      merged[slug].markets[market] = next;
      updated++;
    }
  }

  const allMarkets = new Set();
  const sortedBook = {};
  for (const slug of Object.keys(merged).sort()) {
    const entry = merged[slug];
    const sortedMarkets = {};
    for (const m of Object.keys(entry.markets).sort()) {
      sortedMarkets[m] = entry.markets[m];
      allMarkets.add(m);
    }
    sortedBook[slug] = {
      name: entry.name,
      category: entry.category,
      pack: entry.pack,
      markets: sortedMarkets,
    };
  }

  let src = fs.readFileSync(BUNDLED_PATH, "utf8");

  // 1. Update BUNDLED_BOOK_VERSION
  src = src.replace(
    /export const BUNDLED_BOOK_VERSION = "[^"]+";/,
    `export const BUNDLED_BOOK_VERSION = "live sync ${stamp}";`,
  );

  // 2. Replace BUNDLED_PRICE_BOOK object body cleanly
  const bookMarker = "export const BUNDLED_PRICE_BOOK: Readonly<Record<string, BundledMaterial>> = ";
  const bookStart = src.indexOf(bookMarker);
  const roleStart = src.indexOf("\nexport const BUNDLED_ROLE_MAPPINGS:", bookStart);
  if (bookStart === -1 || roleStart === -1) {
    throw new Error("Could not locate BUNDLED_PRICE_BOOK boundaries.");
  }
  // Preserve comment lines between BUNDLED_PRICE_BOOK end and BUNDLED_ROLE_MAPPINGS
  const sliceBetween = src.slice(bookStart, roleStart);
  const closingIdx = sliceBetween.lastIndexOf("\n};");
  if (closingIdx === -1) {
    throw new Error("Could not locate closing }; for BUNDLED_PRICE_BOOK.");
  }
  const trailing = sliceBetween.slice(closingIdx + 3);
  const bookJson = JSON.stringify(sortedBook, null, 2);
  src = src.slice(0, bookStart) + bookMarker + bookJson + ";" + trailing + src.slice(roleStart);

  // 3. Update BUNDLED_PRICED_MARKETS
  const mktRe = /export const BUNDLED_PRICED_MARKETS: readonly string\[\] = \[[\s\S]*?\];/;
  if (mktRe.test(src)) {
    const sortedMkts = [...allMarkets].sort();
    src = src.replace(
      mktRe,
      `export const BUNDLED_PRICED_MARKETS: readonly string[] = ${JSON.stringify(sortedMkts, null, 2)};`,
    );
  }

  fs.writeFileSync(BUNDLED_PATH, src, "utf8");
  return { totalMaterials: Object.keys(sortedBook).length, addedMaterials, addedMarkets, updated };
}

function syncEngineDefaults(liveNg, latestDate) {
  let src = fs.readFileSync(ENGINE_PATH, "utf8");
  const start = src.indexOf("export const DEFAULT_PRICES = {");
  const end = src.indexOf("\n};", start);
  if (start === -1 || end === -1) {
    throw new Error("Could not locate DEFAULT_PRICES in build-to-roof-engine.ts");
  }
  let block = src.slice(start, end);
  let updated = 0;

  block = block.replace(/^(\s*)([a-z0-9_]+): (\d+),/gm, (match, indent, key, curVal) => {
    const slug = key.replace(/_/g, "-");
    const live = liveNg.get(slug);
    if (!live) return match;
    const nextVal = Math.round(Number(live.price));
    if (!Number.isFinite(nextVal) || nextVal <= 0) return match;
    if (String(nextVal) !== curVal) {
      updated++;
      return `${indent}${key}: ${nextVal},`;
    }
    return match;
  });

  if (latestDate) {
    block = block.replace(
      /price_date: "\d{4}-\d{2}-\d{2}",/,
      `price_date: "${latestDate}",`,
    );
  }

  src = src.slice(0, start) + block + src.slice(end);
  fs.writeFileSync(ENGINE_PATH, src, "utf8");
  return { updated, priceDate: latestDate };
}

function syncFallbackPrices(liveNg) {
  let src = fs.readFileSync(SCANNER_PATH, "utf8");
  const start = src.indexOf("export const FALLBACK_PRICES: Record<string, FallbackPrice> = {");
  const end = src.indexOf("\n};", start);
  if (start === -1 || end === -1) {
    throw new Error("Could not locate FALLBACK_PRICES in price-scanner.ts");
  }
  let block = src.slice(start, end);
  let updated = 0;
  let skippedOutliers = 0;

  block = block.replace(
    /(\n  [a-z0-9_]+:\s*\{[\s\S]*?\n  \},)/g,
    (entry) => {
      const slugMatch = entry.match(/slug:\s*"([^"]+)"/);
      if (!slugMatch) return entry;
      const slug = slugMatch[1];
      const live = liveNg.get(slug);
      if (!live) return entry;

      const price = Number(live.price);
      if (!Number.isFinite(price) || price <= 0) return entry;

      const maxAllowed = FALLBACK_OUTLIER_MAX_PRICE.get(slug);
      if (maxAllowed !== undefined && price > maxAllowed) {
        skippedOutliers++;
        return entry;
      }

      const formattedPrice = Number.isInteger(price) ? String(price) : String(Number(price.toFixed(2)));
      const cleanSrc = cleanSource(live.price_source) || `Live Supabase estimation_prices (${normalizeDate(live.effective_date)})`;
      const safeSrc = JSON.stringify(cleanSrc);

      const priceMatch = entry.match(/price:\s*([0-9.]+|null),/);
      if (!priceMatch) return entry;
      const prevPrice = priceMatch[1];

      let next = entry.replace(/price:\s*([0-9.]+|null),/, `price: ${formattedPrice},`);
      if (/price_source:\s*/.test(next)) {
        next = next.replace(/price_source:\s*(?:"(?:\\.|[^"\\])*"|'[^']*'),/s, `price_source:\n      ${safeSrc},`);
      } else {
        next = next.replace(
          /price:\s*[0-9.]+,/,
          `price: ${formattedPrice},\n    price_source:\n      ${safeSrc},`,
        );
      }
      if (prevPrice !== formattedPrice) updated++;
      return next;
    },
  );

  src = src.slice(0, start) + block + src.slice(end);
  fs.writeFileSync(SCANNER_PATH, src, "utf8");
  return { updated, skippedOutliers };
}

async function main() {
  const rows = await loadSnapshotRows();
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("No live price rows returned; refusing to overwrite static price books.");
  }

  // Build newest row per (slug, market)
  const dedup = new Map();
  for (const r of rows) {
    const key = `${r.slug}|${r.market}`;
    const prev = dedup.get(key);
    if (!prev || normalizeDate(r.effective_date) > normalizeDate(prev.effective_date)) {
      dedup.set(key, r);
    }
  }
  const uniqueRows = [...dedup.values()];

  const liveNg = new Map();
  let latestNgDate = "";
  for (const r of uniqueRows) {
    if (r.market === "NG") {
      liveNg.set(r.slug, r);
      const d = normalizeDate(r.effective_date);
      if (d > latestNgDate) latestNgDate = d;
    }
  }

  // Load existing BUNDLED_PRICE_BOOK via tsx dynamic import
  const mod = await import(new URL(`file://${BUNDLED_PATH}`).href);
  const stamp = new Date().toISOString().slice(0, 10);

  const bundledRes = syncBundledPriceBooks(uniqueRows, stamp, mod.BUNDLED_PRICE_BOOK);
  const engineRes = syncEngineDefaults(liveNg, latestNgDate || stamp);
  const fallbackRes = syncFallbackPrices(liveNg);

  console.log(JSON.stringify({
    liveRows: uniqueRows.length,
    liveNgSlugs: liveNg.size,
    bundled: bundledRes,
    defaultPrices: engineRes,
    fallbackPrices: fallbackRes,
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
