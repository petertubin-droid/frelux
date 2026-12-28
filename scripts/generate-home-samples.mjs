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
import { buildBuildingCostTable } from "@/lib/home/building-cost-table";
import { buildPlanPresetsBlock } from "@/lib/home/plan-presets-strip";
import { buildPriceStrip } from "@/lib/home/price-index-strip";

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
          { structure: "#7c3aed", ceiling: "#06b6d4", walls: "#f59e0b" }[
            pkg.key
          ]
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

// ─────────────────────────────────────────────────────────────
// The two blocks a visitor checks before they pick a tool: today's prices for
// their market, and what each house class costs there. Both are built from the
// same market data the page uses, for the reference market, because the static
// HTML is one document; the page swaps to the visitor's own market on load.
// ─────────────────────────────────────────────────────────────

const CURRENCY_SYMBOLS = { NGN: "₦", USD: "$", GBP: "£", EUR: "€", INR: "₹" };

const strip = buildPriceStrip("NG");
const priceStripHtml = `<h2>Current building material prices in ${escape(
  strip.countryName,
)}</h2>
<p>Verified retail prices, each with the date it was checked (${escape(
  strip.bookVersion,
)}).</p>
<table><caption>Headline material prices, ${escape(strip.countryName)}</caption>
<thead><tr><th scope="col">Material</th><th scope="col">Price</th><th scope="col">Basis</th><th scope="col">Verified</th></tr></thead>
<tbody>${strip.materials
  .map(
    (material) =>
      `<tr><th scope="row">${escape(material.label)}</th><td>${escape(
        formatStripMoney(material.price, material.currency),
      )}</td><td>${escape(material.unit)}</td><td>${escape(
        material.verifiedAt,
      )}</td></tr>`,
  )
  .join("")}</tbody></table>
<p><a href="/material-price-index">Full price list by city</a>.</p>`;

const costTable = buildBuildingCostTable("NG");
const costText = (value) =>
  value === null || value === undefined
    ? "Not priced yet"
    : formatStripMoney(value, costTable.currency);
const costTableHtml = `<h2>How much does building cost in ${escape(
  costTable.countryName,
)}?</h2>
<table><caption>Building cost by house type, ${escape(costTable.countryName)}</caption>
<thead><tr><th scope="col">Building type</th><th scope="col">Economy</th><th scope="col">Standard</th><th scope="col">Luxury</th></tr></thead>
<tbody>${costTable.rows
  .map(
    (row) =>
      `<tr><th scope="row">${
        row.pagePath
          ? `<a href="${escape(row.pagePath)}">${escape(row.label)}</a>`
          : escape(row.label)
      }${
        row.excludes.length > 0
          ? ` <small>(excludes ${escape(row.excludes.join(", ").toLowerCase())})</small>`
          : ""
      }</th><td>${escape(costText(row.economy))}</td><td>${escape(
        costText(row.standard),
      )}</td><td>${escape(costText(row.luxury))}</td></tr>`,
  )
  .join("")}</tbody></table>
<p>Each figure is the full project cost: materials, labour, preliminaries, supervision and 5% contingency, before land, approvals, external works and the engineer-designed structural frame. The tiers differ by the products they buy: floor tiles, doors, windows, ceiling and paint.</p>`;

// The same symbol the page prints (₦, £, $), so a crawler and a visitor read
// the same price. An unknown currency keeps its ISO code rather than borrowing
// a symbol it does not have.
function formatStripMoney(value, currency) {
  const symbol = CURRENCY_SYMBOLS[currency];
  const amount = Math.round(value).toLocaleString("en");
  return symbol ? `${symbol}${amount}` : `${currency} ${amount}`;
}

const html = `<h2>What a 2 bedroom bungalow costs: worked examples</h2>
<p>${escape(sample.building.label)} (${sample.building.rooms} rooms, ${sample.building.wallAreaM2} m² walls, ${sample.building.floorAreaM2} m² floor), costed stage by stage by the same engines.</p>
<h3>Sample 1: full building, ground floor to roof</h3>
<p>Every stage of the same bungalow, priced: site and foundation, ground floor, walls, lintels, roof, preliminaries and contingency, plastering, ceiling, floor tiling, plumbing, electrical, paint, doors and windows. Structure to roof ${escape(
  money(full.structure.grandTotal),
)}, plastering ${escape(
  money(full.plastering.cost),
)}, and the services from the Buildocrat Nigeria rate book dated 25 November 2026, whose installed rates already include material, waste and the tradesman's labour.</p>
<table><caption>Full building cost, ${escape(
  full.currency,
)}, three finish tiers</caption><thead><tr><th scope="col">Finish</th><th scope="col">Total</th><th scope="col">Per m²</th></tr></thead><tbody>${full.tiers
  .map(
    (tier) =>
      `<tr><th scope="row">${escape(tier.label)}</th><td>${escape(
        money(tier.pricedTotal),
      )}</td><td>${escape(
        money(tier.pricedTotal / full.building.floorAreaM2),
      )}</td></tr>`,
  )
  .join("")}</tbody></table>
<table><caption>Bill of quantities by stage, ${escape(
  full.currency,
)}, three finish tiers</caption><thead><tr><th scope="col">Stage</th>${full.tiers
  .map((tier) => `<th scope="col">${escape(tier.label)}</th>`)
  .join("")}</tr></thead><tbody>${fullRows}</tbody></table>
<p>Every stage is priced. The one package still out is the engineer-designed structural frame and reinforcement, which needs a project schedule rather than a market rate.</p>
<h3>Sample 2: masonry and blockwork for the same bungalow</h3>
<p>${escape(sample.blockwork.blockName)}: ${sample.blockwork.blocks.toLocaleString("en-NG")} blocks at ${sample.blockwork.blocksPerM2} per m² of wall (10 mm joint, 5% waste), ${sample.blockwork.cementBags} bags of cement and ${sample.blockwork.sandM3} m³ of sand, ${escape(
  money(sample.blockwork.cost),
)}.</p>
<h3>Sample 3: ${sample.ceiling.system === "pop" ? "POP ceiling" : "Ceiling"} over ${sample.ceiling.areaM2} m²</h3>
<p>${sample.ceiling.headline.quantity} ${escape(sample.ceiling.headline.unit)} of ${escape(
  sample.ceiling.headline.label,
)} with channels, cornice and labour, ${escape(
  money(sample.ceiling.cost),
)} for the standard ceiling.</p>
<h3>Sample 4: paint for the same walls</h3>
<p>Paint takeoff: ${sample.paint.areaM2} m², two coats, assumed coverage 10 m²/L: ${sample.paint.litres} L, or ${sample.paint.pails} × 20 L pails.</p>
<p><small>Quantities are engine estimates, not a quotation. FRELUX Matt (20 L, ₦50,000) and Satin (20 L, ₦100,000) prices were supplied by the owner and are not independently verified; paint coverage is an assumption. Missing rates or engineering quantities are not estimated. Confirm sizes and rates with your supplier before ordering.</small></p>`;

const planBlock = buildPlanPresetsBlock("NG");

const planPresetsHtml =
  `<h2>Start from a building plan, then price it</h2>` +
  `<p>Each plan is a full room schedule the estimators read directly, so opening one loads the same building the takeoff prices. ` +
  `<a href="/design-plans/">Compare every plan on the site</a>, or <a href="/plan-studio/">open the Plan Studio</a> to change a room, a wall or a dimension, or draw one from nothing.</p>` +
  `<ul>` +
  planBlock.plans
    .map(
      (plan) =>
        `<li><a href="${escape(plan.href)}">${escape(plan.typeLabel)}: ${escape(plan.name)}</a> ` +
        `- ${plan.floorAreaM2.toFixed(1)} m2, ${plan.roomCount} rooms` +
        (plan.bedrooms > 0
          ? `, ${plan.bedrooms} ${plan.bedrooms === 1 ? "bedroom" : "bedrooms"}`
          : "") +
        `, ${plan.storeys} ${plan.storeys === 1 ? "storey" : "storeys"}.</li>`,
    )
    .join("") +
  `</ul>` +
  `<h2>Draw your own plan in Plan Studio</h2>` +
  `<p><a href="/plan-studio/">Plan Studio</a> is a free drafting board: draw rooms on a 50 mm grid, add floors, place doors and windows on the walls, and check the building against your plot and setbacks. ` +
  `The floor area, wall area and block count are measured as you draw, and the cost is shown where your market has reference prices. ` +
  `No drawing yet? <a href="/floor-plan-ocr/">Read the rooms off a photo of a plan</a> and open them in the studio.</p>`;

const data = {
  generatedBy: "scripts/generate-home-samples.mjs",
  market: sample.market,
  currency: sample.currency,
  priceBookVersion: sample.priceBookVersion,
  building: sample.building,
  blockwork: sample.blockwork,
  floor: sample.floor,
  ceiling: {
    areaM2: sample.ceiling.areaM2,
    // The method and the purchase a buyer counts first: POP cement by the bag
    // in Nigeria, boards where the market builds drywall.
    system: sample.ceiling.system,
    headline: sample.ceiling.headline,
    boards: sample.ceiling.boards,
    cost: sample.ceiling.cost,
  },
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
    packages: tier.packages.map((pkg) => ({
      key: pkg.key,
      label: pkg.label,
      total: pkg.total,
    })),
  })),
};

const file = `// GENERATED — do not edit by hand.
// Regenerate with: npx tsx --tsconfig tsconfig.app.json scripts/generate-home-samples.mjs
//
// The numbers come from src/lib/home/bungalow-sample.ts, which runs the same
// engines the calculator pages run. A test fails if this file and the module
// disagree.

export const HOME_SAMPLES = ${JSON.stringify(data, null, 2)};

export const HOME_PLAN_PRESETS_HTML = ${JSON.stringify(planPresetsHtml)};

export const HOME_PLAN_PRESETS = ${JSON.stringify(planBlock.plans, null, 2)};

export const HOME_SAMPLES_HTML = ${JSON.stringify(html)};

export const HOME_PRICE_STRIP_HTML = ${JSON.stringify(priceStripHtml)};

export const HOME_COST_TABLE_HTML = ${JSON.stringify(costTableHtml)};
`;

writeFileSync(new URL("./lib/home-samples.mjs", import.meta.url), file);
console.log("wrote scripts/lib/home-samples.mjs");
