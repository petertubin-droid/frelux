/**
 * Emits the calculator guides as static HTML for the prerenderer.
 *
 * Every guided calculator renders <CalculatorGuideBlock> under its inputs: a
 * method, a worked example, a coverage table and the questions people ask. The
 * block was written to be "indexable as served", but it only ever existed in
 * React, so the HTML a crawler downloaded for /plastering-calculator/ was a
 * 300-word template shared by a hundred pages while the 800 words that make the
 * page worth ranking arrived later in JavaScript. Learn articles, which ship
 * their whole body as HTML, took the impressions instead.
 *
 * This writes the same guide data, in the same structure the component renders,
 * into scripts/generated/calculator-guides.mjs, keyed by the route the guide is
 * shown on. The prerenderer appends it to that route's static body.
 *
 * Run: npm run guides:prerender  (wired into the build before prerender.mjs)
 */
import { readdirSync, writeFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { pathToFileURL } from "url";
import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";
import { CALCULATOR_GUIDES_BY_PATH } from "../src/content/calculator-guides/registry";

/**
 * Guide slug → the route that renders it on first paint.
 *
 * Painting-estimator and tyrolene-estimator are left out on purpose: they sit
 * behind a non-default tab of the paint and finish hubs, so their text is not
 * on the page a visitor (or a crawler) first receives, and the hub's own
 * default-tab guide already covers those routes.
 */
export const GUIDE_ROUTES: Record<string, string> = {
  "borehole-water-system-estimator": "/borehole-water-system-estimator",
  "build-to-roof-estimator": "/build-to-roof-estimator",
  "conduit-wiring-estimator": "/electrical-conduit-wiring-estimator",
  "defs-calculator": "/defs-calculator",
  "doors-windows-estimator": "/doors-windows",
  "earthworks-estimator": "/earthworks-cut-fill",
  "eifs-wall-estimator": "/eifs-wall-estimator",
  "electrical-estimator": "/electrical",
  "external-scaffolding-estimator": "/external-scaffolding-calculator",
  "fence-block-calculator": "/fence-block-calculator",
  "flooring-estimator": "/flooring",
  "foundation-calculator": "/foundation-calculator",
  "foundation-estimator": "/foundation",
  "generator-estimator": "/generator",
  "german-floor-calculator": "/german-floor-calculator",
  "global-site-safety-estimator": "/global-site-safety-estimator",
  "icf-wall-estimator": "/icf-wall-estimator",
  "increte-flooring-estimator": "/increte-flooring-calculator",
  "labour-estimator": "/labour-estimator",
  "margin-calculator": "/margin-calculator",
  "mineral-stone-calculator": "/mineral-stone-calculator",
  "paint-calculator": "/paint-calculator",
  "parapet-fascia-calculator": "/parapet-fascia-calculator",
  "plaster-render-calculator": "/plaster-render-calculator",
  "plumbing-estimator": "/plumbing",
  "pop-ceiling-calculator": "/pop-ceiling-calculator",
  "reinforcement-estimator": "/reinforcement",
  "renovation-estimator": "/renovation-estimator",
  "retaining-wall-estimator": "/retaining-wall-calculator",
  "roof-framing-estimator": "/roof-framing-calculator",
  "screeding-calculator": "/screeding-calculator",
  "slab-prop-formwork-calculator": "/slab-prop-formwork-calculator",
  "stair-calculator": "/stair-calculator",
  "soffit-gutter-estimator": "/rainwater-gutter-soffit-cost-estimator",
  "solar-pv-estimator": "/solar-pv-estimator",
  "steel-beam-estimator": "/structural-steel-i-beam-calculator",
  "structural-calculator": "/structural-calculator",
  "stucco-calculator": "/stucco-calculator",
  "tall-building-calculator": "/tall-building-structure",
  "tile-calculator": "/tile-calculator",
  "tv-console-calculator": "/tv-console-calculator",
  "wall-finish-estimator": "/wall-finish-estimator",
  "wallpaper-calculator": "/wallpaper-calculator",
  "water-tower-estimator": "/water-tower-staging-estimator",
  "waterproofing-estimator": "/waterproofing",
  "window-blinds-estimator": "/window-blind-calculator",
};

export const TAB_ONLY_GUIDES = new Set([
  "painting-estimator",
  "tyrolene-estimator",
]);

/**
 * Guides the layout mounts by path (src/content/calculator-guides/registry.ts)
 * rather than the page mounting the block itself: slug → every route that
 * renders it. They ship in the static HTML of those routes exactly like the
 * inline guides, so a registry guide is never left out of the served page.
 */
export const REGISTRY_GUIDE_ROUTES: Record<string, string[]> = Object.entries(
  CALCULATOR_GUIDES_BY_PATH,
).reduce<Record<string, string[]>>((acc, [path, guide]) => {
  (acc[guide.slug] ??= []).push(path);
  return acc;
}, {});

/** The registry module itself is not a guide. */
export const GUIDE_SUPPORT_FILES = new Set(["registry.ts"]);

const esc = (value: string) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Same headings, order and elements as CalculatorGuideBlock. */
export function guideToHtml(guide: CalculatorGuide): string {
  const id = `${guide.slug}-guide`;
  const how = guide.howItWorks.map((p) => `<p>${esc(p)}</p>`).join("");
  const steps = guide.workedExample.steps
    .map((s) => `<li>${esc(s.label)}: <strong>${esc(s.value)}</strong></li>`)
    .join("");
  const head = guide.ratioTable.columns
    .map((c) => `<th scope="col">${esc(c)}</th>`)
    .join("");
  const rows = guide.ratioTable.rows
    .map(
      (r) =>
        `<tr>${r.map((cell, i) => (i === 0 ? `<th scope="row">${esc(cell)}</th>` : `<td>${esc(cell)}</td>`)).join("")}</tr>`,
    )
    .join("");
  const faqs = guide.faqs
    .map(
      (f) =>
        `<details><summary><h3>${esc(f.question)}</h3></summary><p>${esc(f.answer)}</p></details>`,
    )
    .join("");
  return (
    `<section aria-labelledby="${id}"><h2 id="${id}">${esc(guide.heading)}</h2>` +
    `<h3>How it works</h3>${how}` +
    `<h3>Worked example</h3><p>${esc(guide.workedExample.intro)}</p><ol>${steps}</ol>` +
    `<p><strong>${esc(guide.workedExample.result)}</strong></p>` +
    (guide.workedExample.note
      ? `<p>${esc(guide.workedExample.note)}</p>`
      : "") +
    `<h3>Coverage figures</h3><table><caption>${esc(guide.ratioTable.caption)}</caption><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>` +
    (faqs ? `<h3>Questions people ask</h3>${faqs}` : "") +
    (guide.limits ? `<p>${esc(guide.limits)}</p>` : "") +
    `</section>`
  );
}

async function main() {
  const dir = join(process.cwd(), "src/content/calculator-guides");
  const files = readdirSync(dir)
    .filter(
      (f) =>
        f.endsWith(".ts") &&
        !f.endsWith(".test.ts") &&
        !GUIDE_SUPPORT_FILES.has(f),
    )
    .sort();
  const html: Record<string, string> = {};
  const faqs: Record<string, { question: string; answer: string }[]> = {};
  const unmapped: string[] = [];
  for (const file of files) {
    const mod = await import(pathToFileURL(join(dir, file)).href);
    const guide = Object.values(mod).find(
      (v): v is CalculatorGuide =>
        Boolean(v) && typeof v === "object" && "howItWorks" in (v as object),
    );
    if (!guide) continue;
    if (TAB_ONLY_GUIDES.has(guide.slug)) continue;
    const routes = GUIDE_ROUTES[guide.slug]
      ? [GUIDE_ROUTES[guide.slug]]
      : (REGISTRY_GUIDE_ROUTES[guide.slug] ?? []);
    if (routes.length === 0) {
      unmapped.push(guide.slug);
      continue;
    }
    for (const route of routes) {
      html[route] = guideToHtml(guide);
      faqs[route] = guide.faqs.map((f) => ({
        question: f.question,
        answer: f.answer,
      }));
    }
  }
  if (unmapped.length) {
    // A new guide with no route would silently never reach the static HTML.
    throw new Error(
      `calculator guides with no route in GUIDE_ROUTES: ${unmapped.join(", ")}`,
    );
  }
  const out = join(process.cwd(), "scripts/generated/calculator-guides.mjs");
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(
    out,
    `// GENERATED by scripts/generate-calculator-guide-prerender.ts. Do not edit.\n` +
      `// Regenerate with: npm run guides:prerender\n` +
      `export const calculatorGuideHtml = ${JSON.stringify(html, null, 0)};\n` +
      `export const calculatorGuideFaqs = ${JSON.stringify(faqs, null, 0)};\n`,
  );
  console.log(
    `[guides] wrote ${Object.keys(html).length} calculator guides to ${out}`,
  );
}

const invokedDirectly =
  process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
if (invokedDirectly) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
