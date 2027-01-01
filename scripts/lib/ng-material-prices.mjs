// Nigeria building material prices guide.
//
// One list of the materials people ask about most (cement, blocks, iron rods,
// sand, granite, roofing), read from the price book: estimation_materials for
// the product and estimation_prices for its active Nigerian price. Shared by
// the React page and the prerenderer so the served HTML and the hydrated page
// show the same figures. Nothing here is invented: a material without an
// active NGN row in the book is left out rather than estimated.

export const NG_PRICE_GUIDE_PATH = "/nigeria-building-material-prices";

export const NG_PRICE_GUIDE_GROUPS = Object.freeze([
  "Cement",
  "Blocks",
  "Sand, granite and fill",
  "Iron rods and steel",
  "Roofing and timber",
  "Finishes, doors and windows",
]);

/** slug, label shown, sale unit, group. Brand rows use their stored name. */
export const NG_PRICE_GUIDE_ITEMS = Object.freeze([
  { slug: "cement-per-bag", label: "Cement (general)", unit: "50 kg bag", group: "Cement" },
  { slug: "ng-cement-dangote-3x-50kg", label: null, unit: "50 kg bag", group: "Cement" },
  { slug: "ng-cement-dangote-falcon-50kg", label: null, unit: "50 kg bag", group: "Cement" },
  { slug: "ng-cement-bua-50kg", label: null, unit: "50 kg bag", group: "Cement" },
  { slug: "ng-cement-lafarge-supaset-50kg", label: null, unit: "50 kg bag", group: "Cement" },
  { slug: "ng-cement-lafarge-classic-50kg", label: null, unit: "50 kg bag", group: "Cement" },
  { slug: "ng-cement-unicem-50kg", label: null, unit: "50 kg bag", group: "Cement" },
  { slug: "block-per-piece", label: "9-inch sandcrete block", unit: "per block", group: "Blocks" },
  { slug: "ng-block-6in", label: "6-inch sandcrete block", unit: "per block", group: "Blocks" },
  { slug: "sand-per-trip", label: "Sharp sand", unit: "5-tonne tipper", group: "Sand, granite and fill" },
  { slug: "granite-per-trip", label: "Granite, 3/4 inch", unit: "5-tonne tipper", group: "Sand, granite and fill" },
  { slug: "hardcore-per-m3", label: "Hardcore / laterite", unit: "per m³", group: "Sand, granite and fill" },
  { slug: "rebar-12mm-per-length", label: "12 mm iron rod", unit: "12 m length", group: "Iron rods and steel" },
  { slug: "rebar-16mm-per-length", label: "16 mm iron rod", unit: "12 m length", group: "Iron rods and steel" },
  { slug: "rebar-20mm-per-length", label: "20 mm iron rod", unit: "12 m length", group: "Iron rods and steel" },
  { slug: "reinforcement-per-tonne", label: "Iron rods in bulk", unit: "per tonne", group: "Iron rods and steel" },
  { slug: "binding-wire-per-kg", label: "Binding wire", unit: "per kg", group: "Iron rods and steel" },
  { slug: "roofing-sheet-per-piece", label: "Roofing sheet", unit: "per sheet", group: "Roofing and timber" },
  { slug: "roofing-sheet-per-m2", label: "Roofing sheet", unit: "per m²", group: "Roofing and timber" },
  { slug: "timber-per-m", label: "Timber, 2 x 4", unit: "per metre", group: "Roofing and timber" },
  { slug: "pop-cement-per-bag", label: "POP cement", unit: "25 kg bag", group: "Finishes, doors and windows" },
  { slug: "porcelain-tile-600x600-m2", label: "Porcelain floor tile, 600 x 600 mm", unit: "per m²", group: "Finishes, doors and windows" },
  { slug: "ng-interior-emulsion-20l", label: "Interior emulsion paint", unit: "20 L bucket", group: "Finishes, doors and windows" },
  { slug: "flush-door-900x2100", label: "Flush door with frame", unit: "per door", group: "Finishes, doors and windows" },
  { slug: "aluminium-casement-window-m2", label: "Aluminium casement window, supplied and fixed", unit: "per m²", group: "Finishes, doors and windows" },
]);

export const NG_PRICE_GUIDE_SLUGS = Object.freeze(
  NG_PRICE_GUIDE_ITEMS.map((item) => item.slug),
);

/** How sure the book is about the figure, in plain words. */
export function priceStatusLabel(row) {
  if (row?.verification_status === "verified") return "Verified";
  const source = `${row?.origin ?? ""} ${row?.price_source ?? ""}`.toLowerCase();
  if (source.includes("reference")) return "Reference price";
  return "Reported";
}

/**
 * Join materials and prices into guide rows, in the guide's order. Only active
 * Nigerian material prices in NGN count; the newest effective date wins.
 */
export function buildGuideRows(materials, prices) {
  const bySlug = new Map();
  for (const m of materials ?? []) if (m?.slug && m?.id) bySlug.set(m.slug, m);
  const latest = new Map();
  for (const p of prices ?? []) {
    if (!p || p.currency !== "NGN") continue;
    if (p.market != null && p.market !== "NG") continue;
    if (p.is_active === false) continue;
    if (p.price_type != null && p.price_type !== "material") continue;
    const price = Number(p.price);
    if (!Number.isFinite(price) || price <= 0) continue;
    const held = latest.get(p.ref_id);
    if (!held || String(p.effective_date) > String(held.effective_date)) {
      latest.set(p.ref_id, { ...p, price });
    }
  }
  const rows = [];
  for (const item of NG_PRICE_GUIDE_ITEMS) {
    const material = bySlug.get(item.slug);
    if (!material) continue;
    const price = latest.get(material.id);
    if (!price) continue;
    rows.push({
      slug: item.slug,
      name: item.label ?? material.name,
      unit: item.unit,
      group: item.group,
      price: price.price,
      date: String(price.effective_date).slice(0, 10),
      status: priceStatusLabel(price),
    });
  }
  return rows;
}

/** Newest price date across the rows, or null. */
export function guideUpdatedOn(rows) {
  let best = null;
  for (const r of rows ?? []) if (r.date && (!best || r.date > best)) best = r.date;
  return best;
}

export function formatNaira(value) {
  return `₦${Math.round(value).toLocaleString("en-US")}`;
}

/** "January 2027" from "2027-01-05". */
export function monthYear(isoDate) {
  if (!isoDate) return "";
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function guideCitation(siteUrl, updatedOn) {
  const when = monthYear(updatedOn);
  return `FRELUX${when ? ` (${when})` : ""}. Building material prices in Nigeria. ${siteUrl}${NG_PRICE_GUIDE_PATH}`;
}

export function guideLinkHtml(siteUrl) {
  return `<a href="${siteUrl}${NG_PRICE_GUIDE_PATH}">Building material prices in Nigeria (FRELUX)</a>`;
}

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Plain HTML for crawlers, same figures as the React page. */
export function renderGuideHtml({ rows, siteUrl }) {
  const updated = guideUpdatedOn(rows);
  const parts = [
    `<h1>Building material prices in Nigeria</h1>`,
    `<p>Current prices of cement, blocks, iron rods, sand, granite and roofing in Nigeria, from the FRELUX price book${
      updated ? `, last updated ${esc(updated)}` : ""
    }. Each figure shows its sale unit, the date it was recorded and how it was sourced. Prices vary by city and supplier; use them as a guide and confirm with your supplier.</p>`,
  ];
  if (rows.length === 0) {
    parts.push(`<p>No current Nigerian prices are published in the price book yet.</p>`);
  }
  for (const group of NG_PRICE_GUIDE_GROUPS) {
    const inGroup = rows.filter((r) => r.group === group);
    if (inGroup.length === 0) continue;
    parts.push(`<h2>${esc(group)}</h2>`);
    parts.push(
      `<table><thead><tr><th scope="col">Material</th><th scope="col">Unit</th><th scope="col">Price</th><th scope="col">Recorded</th><th scope="col">Status</th></tr></thead><tbody>${inGroup
        .map(
          (r) =>
            `<tr><th scope="row">${esc(r.name)}</th><td>${esc(r.unit)}</td><td>${esc(formatNaira(r.price))}</td><td>${esc(r.date)}</td><td>${esc(r.status)}</td></tr>`,
        )
        .join("")}</tbody></table>`,
    );
  }
  parts.push(
    `<h2>Cite this data</h2><p>${esc(guideCitation(siteUrl, updated))}</p>`,
    `<p><a href="/material-price-index">Prices by city</a> · <a href="/cost-estimator">Building cost estimator</a> · <a href="/building-types/2br-bungalow">2 bedroom bungalow cost</a></p>`,
  );
  return parts.join("\n");
}
