// Generates the homepage worked examples for the build-time SEO scripts.
//
// The prerenderer cannot import TypeScript, so this writes the numbers the
// engines produced into a plain module that prerender.mjs and
// seo-content-map.mjs can read. Run it after any engine or price-book change:
//
//   npx tsx --tsconfig tsconfig.app.json scripts/generate-home-samples.mjs
//
// src/lib/home/__tests__/home-samples-data.test.ts fails if this file and
// buildHomeSamples() disagree, so the committed copy can never drift from the
// engines.
import { writeFileSync } from "node:fs";

import {
  buildFullBuildingSample,
  buildHomeSamples,
} from "@/lib/home/bungalow-sample";

const sample = buildHomeSamples();
const full = buildFullBuildingSample();

const escape = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const money = (value) =>
  `${sample.currencySymbol}${Math.round(value).toLocaleString("en-NG")}`;

const packageLabels = {
  structure: "Blockwork and floor slab",
  ceiling: "Ceiling",
  walls: "Wall paint",
};

const maxTotal = Math.max(...sample.tiers.map((tier) => tier.total));

/** A stacked bar per tier, drawn with inline widths so it needs no CSS. */
const bar = (tier) =>
  tier.packages
    .map(
      (pkg) =>
        `<span style="display:inline-block;height:14px;background:${
          { structure: "#7c3aed", ceiling: "#06b6d4", walls: "#f59e0b" }[pkg.key]
        };width:${((pkg.total / maxTotal) * 100).toFixed(2)}%"></span>`,
    )
    .join("");

const tierRows = sample.tiers
  .map(
    (tier) =>
      `<tr><th scope="row">${escape(tier.label)}</th>${tier.packages
        .map((pkg) => `<td>${escape(money(pkg.total))}</td>`)
        .join("")}<td><strong>${escape(money(tier.total))}</strong></td></tr>`,
  )
  .join("");

const tierBars = sample.tiers
  .map(
    (tier) =>
      `<p><strong>${escape(tier.label)}</strong> ${escape(money(tier.total))}</p>` +
      `<p role="img" aria-label="${escape(
        `${tier.label} tier total ${money(tier.total)} split across blockwork, ceiling and wall paint`,
      )}" style="margin:0 0 4px;max-width:${((tier.total / maxTotal) * 100).toFixed(2)}%">${bar(tier)}</p>`,
  )
  .join("");

const ceilingLines = sample.ceiling.lines
  .slice(0, 6)
  .map(
    (line) =>
      `<tr><td>${escape(line.label)}</td><td>${line.quantity} ${escape(line.unit)}</td><td>${
        line.cost === null ? "unpriced" : escape(money(line.cost))
      }</td></tr>`,
  )
  .join("");

const fullRows = full.tiers[0].stages
  .map(
    (stage, index) =>
      `<tr><th scope="row">${escape(stage.label)}</th>${full.tiers
        .map((tier) => {
          const row = tier.stages[index];
          return `<td>${row.priced && row.total !== null ? escape(money(row.total)) : "rate required"}</td>`;
        })
        .join("")}</tr>`,
  )
  .join("");

const fullTierRows = full.tiers
  .map(
    (tier) =>
      `<tr><th scope="row">${escape(tier.label)}</th><td>${escape(money(tier.pricedTotal))}</td><td>${escape(tier.unpriced.map((u) => `${u.label}: ${u.detail}`).join("; "))}</td></tr>`,
  )
  .join("");

const html = `<h2>What a 2 bedroom bungalow costs: worked examples</h2>
<p>These are worked examples, not illustrations. The building is FRELUX's ${escape(
  sample.building.label,
)} preset (${sample.building.rooms} rooms, ${sample.building.wallAreaM2} m² of wall, ${sample.building.floorAreaM2} m² of floor). Quantities come from the engines the calculator pages run; money comes from the bundled price book for ${escape(
  sample.market,
)} (${escape(sample.priceBookVersion)}), with the verification date on every rate.</p>
<h3>Sample 1: build to roof, full building cost in three tiers</h3>
<p>The whole building: foundation, ground floor, walls, frame and roof from the Build-to-Roof engine (${escape(
  money(full.structure.grandTotal),
)} with labour and contingency), then plastering (${escape(
  money(full.plastering.cost),
)} over ${full.plastering.areaM2} m²), ceiling and paint. ${full.openings.doors} doors and ${full.openings.windows} windows are counted but unpriced: this market has no verified rate.</p>
<table><caption>Bill of quantities by stage, ${escape(
  full.currency,
)}, three finish tiers</caption><thead><tr><th scope="col">Stage</th>${full.tiers
  .map((tier) => `<th scope="col">${escape(tier.label)}</th>`)
  .join("")}</tr></thead><tbody>${fullRows}</tbody></table>
<p>Priced totals: ${full.tiers.map((tier) => `${escape(tier.label)} ${escape(money(tier.pricedTotal))}`).join(", ")}.</p>
<h3>Sample 2: masonry and blockwork for the same bungalow</h3>
<p>${escape(sample.blockwork.blockName)}: ${sample.blockwork.blocks.toLocaleString("en-NG")} blocks at ${sample.blockwork.blocksPerM2} per m² of wall (10 mm joint, 5% waste), ${sample.blockwork.cementBags} bags of cement and ${sample.blockwork.sandM3} m³ of sand, ${escape(
  money(sample.blockwork.cost),
)}.</p>
<h3>Sample 3: POP ceiling over ${sample.ceiling.areaM2} m²</h3>
<p>${sample.ceiling.boards} gypsum boards with channels, screws, cornice and labour, ${escape(
  money(sample.ceiling.cost),
)} for the standard ceiling.</p>
<h3>Sample 4: paint for the same walls</h3>
<p>${sample.paint.areaM2} m² of wall at two coats and 10 m² per litre is ${sample.paint.litres} litres, or ${sample.paint.pails} pails of 20 litres. The paint calculator on this page runs the same engine.</p>
<p><small>Quantities are engine estimates, not a fixed-price quotation. Where a market has no verified price for a material, FRELUX shows the line as unpriced rather than estimating it. Confirm sizes and rates with your supplier before ordering.</small></p>`;

const data = {
  generatedBy: "scripts/generate-home-samples.mjs",
  market: sample.market,
  currency: sample.currency,
  priceBookVersion: sample.priceBookVersion,
  building: sample.building,
  blockwork: sample.blockwork,
  floor: sample.floor,
  ceiling: { areaM2: sample.ceiling.areaM2, boards: sample.ceiling.boards, cost: sample.ceiling.cost },
  paint: sample.paint,
  full: {
    building: full.building,
    structure: full.structure,
    plastering: full.plastering,
    openings: full.openings,
    tiers: full.tiers.map((tier) => ({
      key: tier.key,
      label: tier.label,
      pricedTotal: tier.pricedTotal,
      stages: tier.stages.map((stage) => ({
        key: stage.key,
        label: stage.label,
        total: stage.total,
        priced: stage.priced,
      })),
      unpriced: tier.unpriced,
    })),
  },
  tiers: sample.tiers.map((tier) => ({
    key: tier.key,
    label: tier.label,
    note: tier.note,
    total: tier.total,
    packages: tier.packages.map((pkg) => ({ key: pkg.key, label: pkg.label, total: pkg.total })),
  })),
};

const file = `// GENERATED — do not edit by hand.
// Regenerate with: npx tsx --tsconfig tsconfig.app.json scripts/generate-home-samples.mjs
//
// The numbers come from src/lib/home/bungalow-sample.ts, which runs the same
// engines the calculator pages run. A test fails if this file and the module
// disagree.

export const HOME_SAMPLES = ${JSON.stringify(data, null, 2)};

export const HOME_SAMPLES_HTML = ${JSON.stringify(html)};
`;

writeFileSync(new URL("./lib/home-samples.mjs", import.meta.url), file);
console.log("wrote scripts/lib/home-samples.mjs");
