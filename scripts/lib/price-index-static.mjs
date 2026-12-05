/**
 * Static, crawlable pages for the material price index.
 *
 * The interactive index is a React page: a crawler that does not run the app
 * sees the shell and nothing else. This module bakes the same gated figures
 * into plain HTML at build time, one file per page, so the prices a visitor can
 * read are also prices a search engine can read. The statistics here mirror
 * src/lib/price-index/stats.ts exactly; src/lib/price-index/__tests__/
 * prerender-static-parity.test.ts fails if the two ever disagree.
 */

/** Must equal PRICE_INDEX_PAGE_SIZE in src/lib/price-index/pagination.ts. */
export const PRICE_INDEX_PAGE_SIZE = 12;

export const MIN_SAMPLES = 3;
const MIN_SAMPLES_FOR_OUTLIER_RULE = 5;

const round = (value, dp = 2) => {
  const factor = 10 ** dp;
  return Math.round(value * factor) / factor;
};

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
};

const quantile = (values, q) => {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return sorted[base + 1] === undefined
    ? sorted[base]
    : sorted[base] + rest * (sorted[base + 1] - sorted[base]);
};

const scaledMad = (values) => {
  const centre = median(values);
  const deviations = values.map((value) => Math.abs(value - centre));
  return { mad: 1.4826 * median(deviations), centre };
};

export function removeOutliers(values) {
  if (values.length < MIN_SAMPLES_FOR_OUTLIER_RULE) {
    return { kept: values, removed: [] };
  }
  const { mad, centre } = scaledMad(values);
  const q1 = quantile(values, 0.25);
  const q3 = quantile(values, 0.75);
  const iqr = q3 - q1;
  const kept = [];
  const removed = [];
  for (const value of values) {
    const withinMad = 3.5 * mad === 0 ? true : Math.abs(value - centre) <= 3.5 * mad;
    const withinIqr =
      iqr === 0 ? true : value >= q1 - 1.5 * iqr && value <= q3 + 1.5 * iqr;
    if (withinMad || withinIqr) kept.push(value);
    else removed.push(value);
  }
  return { kept, removed };
}

/**
 * One figure per material, from the market's recorded prices.
 *
 * Same rule as the live page: a source is its supplier name or its URL, repeat
 * quotes from one source are collapsed to the latest, and a figure is published
 * only when at least three independent sources stand behind it.
 */
export function indexRows(prices, materials) {
  const byMaterial = new Map();
  const names = new Map(materials.map((m) => [m.id, m]));

  for (const price of prices) {
    const value = Number(price.price);
    if (!Number.isFinite(value) || value <= 0) continue;
    if (price.verification_status === "flagged") continue;
    const id = price.ref_id;
    if (!id) continue;
    const list = byMaterial.get(id) ?? [];
    list.push(price);
    byMaterial.set(id, list);
  }

  const rows = [];
  for (const [materialId, list] of byMaterial) {
    const material = names.get(materialId);
    if (!material) continue;

    const sourceOf = (row) =>
      (row.supplier_name || row.source_url || "").trim().toLowerCase() || null;

    const latestBySource = new Map();
    const unlinked = [];
    for (const row of list) {
      const source = sourceOf(row);
      const observed = (row.verified_at || row.effective_date || "").slice(0, 10);
      if (!source) {
        unlinked.push({ row, observed });
        continue;
      }
      const previous = latestBySource.get(source);
      if (!previous || observed > previous.observed) {
        latestBySource.set(source, { row, observed });
      }
    }
    const independent = new Set(latestBySource.keys());

    const evidence = [
      ...[...latestBySource.values()].map((entry) => entry.row),
      ...unlinked.map((entry) => entry.row),
    ];
    const values = evidence.map((row) => Number(row.price));
    const { kept } = removeOutliers(values);
    const counted = kept.length > 0 ? kept : values;
    if (counted.length === 0) continue;

    const latest = [...list]
      .filter((row) => row.effective_date)
      .sort((a, b) => (a.effective_date < b.effective_date ? 1 : -1))[0];

    rows.push({
      materialId,
      name: material.name,
      slug: material.slug,
      category: material.category,
      currency: latest?.currency ?? list[0]?.currency ?? "",
      saleUnit: latest?.sale_unit ?? list[0]?.sale_unit ?? null,
      median: round(median(counted)),
      count: counted.length,
      independentSources: independent.size,
      lastObserved: latest?.effective_date ?? null,
      // A promoted price is listed and usable, but it is only a market figure
      // once three independent sources agree. The label says which it is.
      marketFigure: independent.size >= MIN_SAMPLES,
      published: true,
      evidenceLabel:
        independent.size >= MIN_SAMPLES
          ? `${independent.size} independent sources`
          : `Estimate, ${independent.size} source${independent.size === 1 ? "" : "s"}`,
    });
  }

  return rows.sort((a, b) => {
    if (a.category !== b.category) return a.category.localeCompare(b.category);
    return a.name.localeCompare(b.name);
  });
}

export function paginateRows(rows, page, size = PRICE_INDEX_PAGE_SIZE) {
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  const start = (current - 1) * size;
  return {
    page: current,
    pageCount,
    rows: rows.slice(start, start + size),
    total: rows.length,
  };
}

export function pagePath(page) {
  return page <= 1 ? "/material-price-index" : `/material-price-index/page/${page}`;
}

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const money = (value, currency) => {
  const amount = Number(value);
  const formatted = Number.isFinite(amount)
    ? amount.toLocaleString("en-NG", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : "";
  return `${escapeHtml(currency)} ${formatted}`.trim();
};

/**
 * The body a crawler reads for one page: the published figures as a table, the
 * page links, and a plain sentence saying what the figures are.
 */
export function renderIndexPage({ rows, page, pageCount, market, updatedAt }) {
  const published = rows.filter((row) => row.published);
  const marketFigures = rows.filter((row) => row.marketFigure).length;
  const rowsHtml = published
    .map(
      (row) => `<tr>
      <th scope="row"><a href="/material-price-index">${escapeHtml(row.name)}</a></th>
      <td>${money(row.median, row.currency)}</td>
      <td>${escapeHtml(row.saleUnit ?? "per unit")}</td>
      <td>${escapeHtml(row.evidenceLabel ?? `${row.independentSources} sources`)}</td>
      <td>${escapeHtml(row.lastObserved ?? "date not recorded")}</td>
    </tr>`,
    )
    .join("\n");

  const links = Array.from({ length: pageCount }, (_, i) => i + 1)
    .map((n) =>
      n === page
        ? `<span aria-current="page">${n}</span>`
        : `<a href="${pagePath(n)}">${n}</a>`,
    )
    .join(" ");

  return `<h1>Material price index: ${escapeHtml(market)} prices</h1>
<p>Construction material prices recorded in ${escapeHtml(market)}, with the median, the unit it is sold in, the evidence behind it and the date it was last observed. A figure is called a market price only when at least three independent sources agree; below that it is shown as a labelled estimate, never as verified.</p>
<table>
  <caption>Published material prices, page ${page} of ${pageCount}</caption>
  <thead><tr><th scope="col">Material</th><th scope="col">Median</th><th scope="col">Sold as</th><th scope="col">Evidence</th><th scope="col">Last observed</th></tr></thead>
  <tbody>
${rowsHtml}
  </tbody>
</table>
<p>${published.length} material price${published.length === 1 ? "" : "s"} on this page, ${marketFigures} of them backed by three or more independent sources; the rest are labelled estimates and are never described as verified. Snapshot taken ${escapeHtml(updatedAt)}.</p>
<nav aria-label="Material price index pages">${links}</nav>`;
}

/** Fetch the market's recorded prices and materials from Supabase REST. */
export async function loadIndexRows({ supabaseUrl, apiKey, market }) {
  if (!supabaseUrl || !apiKey) return [];
  const get = async (path) => {
    const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
      headers: { apikey: apiKey, Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };

  try {
    const [prices, materials] = await Promise.all([
      get(
        `estimation_prices?select=ref_id,price,currency,price_type,market,effective_date,verified_at,verification_status,supplier_name,source_url,sale_unit,is_active&price_type=eq.material&market=eq.${encodeURIComponent(
          market,
        )}&is_active=eq.true&limit=2000`,
      ),
      get(
        "estimation_materials?select=id,name,slug,category,is_active&is_active=eq.true&limit=2000",
      ),
    ]);
    return indexRows(prices, materials);
  } catch (err) {
    console.warn(`  ! price index snapshot skipped: ${err.message}`);
    return [];
  }
}
