/**
 * The artifacts a building produces, in build order.
 *
 * An artifact is a thing one stage hands to the next: a quantity takeoff, a
 * cured foundation, a block wall, a first fix. Tools produce and consume
 * artifacts, never each other directly, so a gap is a missing producer rather
 * than a broken import somewhere.
 *
 * Order is the spine. `STAGE_ORDER` below must match BUILD_STAGES in
 * src/config/tool-stages.ts; the chain test fails if the two drift.
 */

export const STAGE_ORDER = [
  "plan",
  "site",
  "substructure",
  "superstructure",
  "envelope",
  "services",
  "finishes",
  "external",
  "handover",
  "cost",
] as const;

export type StageId = (typeof STAGE_ORDER)[number];

export const STAGE_LABELS: Record<StageId, string> = {
  plan: "Plan, measure and scope",
  site: "Site and ground",
  substructure: "Substructure and foundation",
  superstructure: "Superstructure, blockwork and slab",
  envelope: "Envelope and roof",
  services: "Services and first fix",
  finishes: "Finishes and second fix",
  external: "External works",
  handover: "Handover",
  cost: "Cost, bills and cash flow",
};

export const ARTIFACT_IDS = [
  // plan
  "drawing-set",
  "quantity-takeoff",
  "scope-brief",
  // site
  "site-clearance",
  "setting-out",
  "excavation",
  // substructure
  "foundation-concrete",
  "blockwork-to-dpc",
  "ground-slab",
  // superstructure
  "frame-concrete",
  "blockwork-walls",
  "suspended-slab",
  "roof-structure",
  // envelope
  "roof-cover",
  "openings-fixed",
  "external-render",
  // services
  "electrical-rough-in",
  "plumbing-rough-in",
  "drainage",
  // finishes
  "plaster-finish",
  "screed-floor",
  "ceiling-finish",
  "paint-finish",
  "tile-finish",
  "joinery",
  // external
  "paving",
  "fence-works",
  "landscaping",
  // handover
  "snag-list",
  "completion-certificate",
  "warranty",
  // cost
  "priced-boq",
  "cash-flow",
  "quote",
] as const;

export type ArtifactId = (typeof ARTIFACT_IDS)[number];

export interface ArtifactSpec {
  id: ArtifactId;
  label: string;
  /** The stage that produces it. Exactly one stage may own an artifact. */
  stage: StageId;
}

export const ARTIFACTS: Record<ArtifactId, ArtifactSpec> = {
  "drawing-set": { id: "drawing-set", label: "Drawing set", stage: "plan" },
  "quantity-takeoff": {
    id: "quantity-takeoff",
    label: "Measured quantities",
    stage: "plan",
  },
  "scope-brief": { id: "scope-brief", label: "Scope brief", stage: "plan" },

  "site-clearance": { id: "site-clearance", label: "Cleared site", stage: "site" },
  "setting-out": { id: "setting-out", label: "Setting out", stage: "site" },
  excavation: { id: "excavation", label: "Excavation", stage: "site" },

  "foundation-concrete": {
    id: "foundation-concrete",
    label: "Cured foundation",
    stage: "substructure",
  },
  "blockwork-to-dpc": {
    id: "blockwork-to-dpc",
    label: "Blockwork to DPC",
    stage: "substructure",
  },
  "ground-slab": { id: "ground-slab", label: "Ground slab", stage: "substructure" },

  "frame-concrete": {
    id: "frame-concrete",
    label: "Columns and beams",
    stage: "superstructure",
  },
  "blockwork-walls": {
    id: "blockwork-walls",
    label: "Block walls",
    stage: "superstructure",
  },
  "suspended-slab": {
    id: "suspended-slab",
    label: "Suspended slab",
    stage: "superstructure",
  },
  "roof-structure": {
    id: "roof-structure",
    label: "Roof structure",
    stage: "superstructure",
  },

  "roof-cover": { id: "roof-cover", label: "Roof cover", stage: "envelope" },
  "openings-fixed": {
    id: "openings-fixed",
    label: "Doors and windows fixed",
    stage: "envelope",
  },
  "external-render": {
    id: "external-render",
    label: "External render",
    stage: "envelope",
  },

  "electrical-rough-in": {
    id: "electrical-rough-in",
    label: "Electrical first fix",
    stage: "services",
  },
  "plumbing-rough-in": {
    id: "plumbing-rough-in",
    label: "Plumbing first fix",
    stage: "services",
  },
  drainage: { id: "drainage", label: "Drainage", stage: "services" },

  "plaster-finish": {
    id: "plaster-finish",
    label: "Plastered walls",
    stage: "finishes",
  },
  "screed-floor": { id: "screed-floor", label: "Screeded floor", stage: "finishes" },
  "ceiling-finish": {
    id: "ceiling-finish",
    label: "Ceiling finish",
    stage: "finishes",
  },
  "paint-finish": { id: "paint-finish", label: "Painted surfaces", stage: "finishes" },
  "tile-finish": { id: "tile-finish", label: "Tiled surfaces", stage: "finishes" },
  joinery: { id: "joinery", label: "Joinery and fittings", stage: "finishes" },

  paving: { id: "paving", label: "Paving", stage: "external" },
  "fence-works": { id: "fence-works", label: "Fence and gate", stage: "external" },
  landscaping: { id: "landscaping", label: "Landscaping", stage: "external" },

  "snag-list": { id: "snag-list", label: "Snag list", stage: "handover" },
  "completion-certificate": {
    id: "completion-certificate",
    label: "Completion certificate",
    stage: "handover",
  },
  warranty: { id: "warranty", label: "Warranty", stage: "handover" },

  "priced-boq": { id: "priced-boq", label: "Priced bill of quantities", stage: "cost" },
  "cash-flow": { id: "cash-flow", label: "Cash flow plan", stage: "cost" },
  quote: { id: "quote", label: "Quotation", stage: "cost" },
};

/** Position in the build order. Lower runs first. */
export function stageIndex(stage: StageId): number {
  return STAGE_ORDER.indexOf(stage);
}

/**
 * Artifact to artifact flow: what each output feeds. Stage requirements gate
 * whole stages; this graph records the finer hand-offs inside and across them,
 * so an artifact that nothing consumes shows up as a gap.
 */
export const ARTIFACT_FLOW: Partial<Record<ArtifactId, ArtifactId[]>> = {
  "drawing-set": ["quantity-takeoff", "scope-brief"],
  "quantity-takeoff": ["excavation"],
  "scope-brief": ["site-clearance"],
  "site-clearance": ["excavation"],
  "setting-out": ["foundation-concrete"],
  excavation: ["foundation-concrete"],
  "foundation-concrete": ["blockwork-to-dpc", "frame-concrete"],
  "blockwork-to-dpc": ["blockwork-walls"],
  "frame-concrete": ["suspended-slab", "roof-structure"],
  "blockwork-walls": ["external-render", "plaster-finish"],
  "suspended-slab": ["screed-floor"],
  "roof-structure": ["roof-cover"],
  "roof-cover": ["electrical-rough-in"],
  "openings-fixed": ["joinery", "paint-finish"],
  "external-render": ["snag-list"],
  "electrical-rough-in": ["plaster-finish", "paint-finish"],
  "plumbing-rough-in": ["tile-finish"],
  drainage: ["paving"],
  "ground-slab": ["screed-floor", "paving"],
  "plaster-finish": ["paint-finish"],
  "screed-floor": ["tile-finish"],
  "ceiling-finish": ["paint-finish"],
  "paint-finish": ["snag-list"],
  "tile-finish": ["snag-list"],
  joinery: ["snag-list"],
  paving: ["snag-list"],
  "fence-works": ["snag-list"],
  landscaping: ["snag-list"],
  "snag-list": ["completion-certificate"],
  "completion-certificate": ["warranty"],
  "priced-boq": ["cash-flow", "quote"],
};
