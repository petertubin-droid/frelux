/**
 * The order the tools are actually needed in.
 *
 * The catalogue grew by whatever was built next, so a reader met beam analysis
 * before site clearance and a margin calculator before a foundation. This file
 * puts every tool where a real project needs it: the ten stages a building
 * passes through, and inside each stage the order of work, with the quantity
 * first, then the cost, then the document.
 *
 * Purpose is ordered deliberately: a quantity is measured before it can be
 * priced, and priced before it can be written into a bill. A reader who follows
 * a stage top to bottom is following the job.
 *
 * Nothing here computes anything. It is the sequence, in one place, so the menu,
 * the tool library and the catalogue can be read in the same order.
 */

export type ToolPurpose = "calc" | "est" | "doc" | "mgmt" | "ref";

export const PURPOSE_ORDER: ToolPurpose[] = [
  "calc",
  "est",
  "doc",
  "mgmt",
  "ref",
];

export const PURPOSE_LABELS: Record<ToolPurpose, string> = {
  calc: "Measure",
  est: "Price",
  doc: "Document",
  mgmt: "Manage",
  ref: "Reference",
};

export interface BuildStage {
  id: string;
  label: string;
  blurb: string;
  tools: { slug: string; purpose: ToolPurpose }[];
}

export const BUILD_STAGES: BuildStage[] = [
  {
    id: "plan",
    label: "1. Plan, measure and scope",
    blurb:
      "Before anything moves: read the drawings, take off the quantities and settle the scope. Everything downstream is priced from what this stage produces.",
    tools: [
      { slug: "blueprint-takeoff", purpose: "calc" },
      { slug: "measurement-converter", purpose: "calc" },
      { slug: "mathematical-plan-elevation", purpose: "calc" },
      { slug: "four-view-envelope", purpose: "calc" },
      { slug: "bim-ifc", purpose: "calc" },
      { slug: "photo-estimator", purpose: "calc" },
      { slug: "count-vision", purpose: "calc" },
      { slug: "smart-calculator", purpose: "calc" },
      { slug: "building-typology-comparison", purpose: "calc" },
      { slug: "conversational", purpose: "est" },
      { slug: "build-to-roof", purpose: "est" },
      { slug: "renovation-estimator", purpose: "est" },
      { slug: "carbon-footprint", purpose: "est" },
      { slug: "code-reference", purpose: "ref" },
      { slug: "material-advisor", purpose: "ref" },
    ],
  },
  {
    id: "site",
    label: "2. Set up the site and move the ground",
    blurb:
      "Clear it, strip it, dig it and get the plant in. Spoil and cart-away are priced here, because that is when the lorries run.",
    tools: [
      { slug: "site-clearance", purpose: "calc" },
      { slug: "excavation", purpose: "calc" },
      { slug: "earthworks-cut-fill", purpose: "calc" },
      { slug: "demolition-calculator", purpose: "calc" },
      { slug: "temporary-works-calculator", purpose: "calc" },
      { slug: "scaffolding", purpose: "calc" },
      { slug: "global-site-safety-estimator", purpose: "est" },
      { slug: "mobilisation", purpose: "est" },
      { slug: "field-sync", purpose: "mgmt" },
    ],
  },
  {
    id: "substructure",
    label: "3. Foundations and ground floor",
    blurb:
      "The part that is buried, so it is checked first and priced once. Reinforcement and concrete are measured before the floor is laid.",
    tools: [
      { slug: "soil-bearing-pile-capacity", purpose: "calc" },
      { slug: "foundation-designer", purpose: "calc" },
      { slug: "german-floor", purpose: "calc" },
      { slug: "reinforcement", purpose: "calc" },
      { slug: "concrete", purpose: "calc" },
      { slug: "retaining-wall", purpose: "calc" },
      { slug: "water-tower-staging", purpose: "calc" },
      { slug: "foundation-estimate", purpose: "est" },
    ],
  },
  {
    id: "superstructure",
    label: "4. Frame, floors and load-bearing walls",
    blurb:
      "Columns, beams, slabs and walls. The section is checked before the concrete is ordered, and the slab takeoff follows the frame it sits on.",
    tools: [
      { slug: "concrete-slab-takeoff", purpose: "calc" },
      { slug: "suspended-slab-stair", purpose: "calc" },
      { slug: "stair-calculator", purpose: "calc" },
      { slug: "slab-prop-formwork", purpose: "calc" },
      { slug: "beam-analysis", purpose: "calc" },
      { slug: "section-properties", purpose: "calc" },
      { slug: "steel-weight", purpose: "calc" },
      { slug: "bolt-torque", purpose: "calc" },
      { slug: "us-framing-drywall", purpose: "calc" },
      { slug: "steel-framing", purpose: "calc" },
      { slug: "steel-beam-weight", purpose: "calc" },
      { slug: "masonry-calculator", purpose: "calc" },
      { slug: "icf-wall-estimator", purpose: "calc" },
      { slug: "tall-building-structure", purpose: "calc" },
      { slug: "steel-unit-converter", purpose: "ref" },
    ],
  },
  {
    id: "envelope",
    label: "5. Roof, external walls and openings",
    blurb:
      "Close the building: roof, external render and insulation, then the doors and windows that go into the openings.",
    tools: [
      { slug: "roof-geometry-editor", purpose: "calc" },
      { slug: "roof-framing", purpose: "calc" },
      { slug: "roof-covering", purpose: "calc" },
      { slug: "timber-frame", purpose: "calc" },
      { slug: "joinery-metalwork", purpose: "calc" },
      { slug: "soffit-gutter", purpose: "calc" },
      { slug: "parapet-fascia", purpose: "calc" },
      { slug: "insulation-calculator", purpose: "calc" },
      { slug: "eifs-wall-estimator", purpose: "calc" },
      { slug: "cladding", purpose: "calc" },
      { slug: "defs-calculator", purpose: "calc" },
      { slug: "plastering-calculator", purpose: "calc" },
      { slug: "plaster-render-calculator", purpose: "calc" },
      { slug: "external-scaffolding", purpose: "calc" },
      { slug: "waterproofing", purpose: "calc" },
      { slug: "doors-windows", purpose: "calc" },
    ],
  },
  {
    id: "services",
    label: "6. Electrical, plumbing and water",
    blurb:
      "First fix before the finishes close over it: wiring, pipework, drainage, water supply and the power that keeps the building running.",
    tools: [
      { slug: "lift-traffic", purpose: "calc" },
      { slug: "air-conditioning-load", purpose: "calc" },
      { slug: "electrical", purpose: "calc" },
      { slug: "conduit-wiring", purpose: "calc" },
      { slug: "plumbing", purpose: "calc" },
      { slug: "drainage-calculator", purpose: "calc" },
      { slug: "septic-sizing-calculator", purpose: "calc" },
      { slug: "borehole-water-system-estimator", purpose: "calc" },
      { slug: "water-tank", purpose: "calc" },
      { slug: "solar", purpose: "calc" },
      { slug: "generator", purpose: "calc" },
      { slug: "heat-comfort", purpose: "calc" },
    ],
  },
  {
    id: "finishes",
    label: "7. Internal finishes and fit-out",
    blurb:
      "Screed, tile, board, plaster, paint, ceiling, then the joinery and the colours that finish the room. Partitions go up before the finish goes on them.",
    tools: [
      { slug: "drywall-calculator", purpose: "calc" },
      { slug: "screeding", purpose: "calc" },
      { slug: "surface-assessment", purpose: "calc" },
      { slug: "tile", purpose: "calc" },
      { slug: "flooring", purpose: "calc" },
      { slug: "increte-flooring-calculator", purpose: "calc" },
      { slug: "pop-ceiling", purpose: "calc" },
      { slug: "paint", purpose: "calc" },
      { slug: "paint-comparison", purpose: "calc" },
      { slug: "finish", purpose: "calc" },
      { slug: "wallpaper", purpose: "calc" },
      { slug: "window-blinds", purpose: "calc" },
      { slug: "tv-console-calculator", purpose: "calc" },
      { slug: "color-assistant", purpose: "calc" },
      { slug: "color-preview", purpose: "calc" },
      { slug: "wall-finish-estimator", purpose: "est" },
    ],
  },
  {
    id: "external",
    label: "8. External works and site finishes",
    blurb:
      "Paving, boundary walls and what is recovered rather than dumped. The last work before the site is handed back.",
    tools: [
      { slug: "swimming-pool", purpose: "calc" },
      { slug: "stormwater-soakaway", purpose: "calc" },
      { slug: "paving-calculator", purpose: "calc" },
      { slug: "fence-block", purpose: "calc" },
      { slug: "circular-reuse", purpose: "calc" },
      { slug: "decking", purpose: "calc" },
    ],
  },
  {
    id: "handover",
    label: "9. Handover and aftercare",
    blurb:
      "Snag, diagnose, maintain and warrant. The stage most calculators ignore, and the one that decides whether the client calls you again.",
    tools: [
      { slug: "defect-diagnosis", purpose: "calc" },
      { slug: "warranty", purpose: "doc" },
      { slug: "maintenance", purpose: "mgmt" },
    ],
  },
  {
    id: "cost",
    label: "10. Price, programme and document",
    blurb:
      "The commercial spine that runs beside every stage: rates and indices, labour, preliminaries, the bill, the cash flow and the programme.",
    tools: [
      { slug: "material-price-index", purpose: "calc" },
      { slug: "material-prices", purpose: "calc" },
      { slug: "regional-index", purpose: "calc" },
      { slug: "labour", purpose: "est" },
      { slug: "preliminaries", purpose: "est" },
      { slug: "margin", purpose: "est" },
      { slug: "contractor-credit", purpose: "est" },
      { slug: "rate-analysis", purpose: "est" },
      { slug: "boq", purpose: "doc" },
      { slug: "quote-check", purpose: "doc" },
      { slug: "track-my-build", purpose: "mgmt" },
      { slug: "cash-flow", purpose: "mgmt" },
      { slug: "timeline", purpose: "mgmt" },
      { slug: "sequence", purpose: "mgmt" },
      { slug: "estimate-refresh", purpose: "mgmt" },
      { slug: "diaspora-budget-tracker", purpose: "mgmt" },
    ],
  },
];

/** Stage index for a slug, or null when the tool is not placed. */
const STAGE_INDEX = new Map<string, number>();
const PURPOSE_INDEX = new Map<string, number>();
BUILD_STAGES.forEach((stage, stageIndex) => {
  stage.tools.forEach((tool) => {
    STAGE_INDEX.set(tool.slug, stageIndex);
    PURPOSE_INDEX.set(tool.slug, PURPOSE_ORDER.indexOf(tool.purpose));
  });
});

export function stageIndexFor(slug: string): number {
  return STAGE_INDEX.get(slug) ?? BUILD_STAGES.length;
}

export function purposeIndexFor(slug: string): number {
  return PURPOSE_INDEX.get(slug) ?? PURPOSE_ORDER.length;
}

export function stageFor(slug: string): BuildStage | null {
  const index = STAGE_INDEX.get(slug);
  return index === undefined ? null : BUILD_STAGES[index];
}

/**
 * Sort tools into build order: stage first, then purpose (measure, price,
 * document, manage, reference), then whatever order the caller had, so a stable
 * sort never shuffles two tools that share a stage and a purpose.
 */
export function sortByBuildStage<T extends { slug: string }>(tools: T[]): T[] {
  return tools
    .map((tool, index) => ({ tool, index }))
    .sort((a, b) => {
      const stage = stageIndexFor(a.tool.slug) - stageIndexFor(b.tool.slug);
      if (stage !== 0) return stage;
      const purpose =
        purposeIndexFor(a.tool.slug) - purposeIndexFor(b.tool.slug);
      if (purpose !== 0) return purpose;
      return a.index - b.index;
    })
    .map((entry) => entry.tool);
}
