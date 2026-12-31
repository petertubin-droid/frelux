/**
 * What the homepage leads with, and in what order.
 *
 * The homepage used to open on Paint, Tiles and Screeding, which read as a
 * finishing-trades calculator and buried the whole-building, AI and
 * contracting tools. This file is the homepage's own running order:
 *
 *   1. A flagship shelf: the four workflows nobody else puts in one place.
 *   2. A stage directory: the tools in the order a building is actually built,
 *      ground to handover.
 *   3. The ecosystem: what happens after the estimate (bids, professionals).
 *
 * Every tool is referenced by its registry slug, never by a hand-written
 * route, so a renamed page cannot leave a dead homepage link. The test beside
 * this file fails if a slug stops resolving. Counts shown on the page are
 * computed from the registries, not typed in.
 */

import {
  findTool,
  toolsOfferedInMarket,
  type Tool,
} from "@/config/construction-tools";

export interface FlagshipLink {
  /** Registry slug in CONSTRUCTION_TOOLS. */
  slug: string;
  /** Short link label where the tool title is too long for a card. */
  label?: string;
}

export interface FlagshipCard {
  id: "building" | "photo" | "smart" | "prices";
  title: string;
  description: string;
  /** First link is the card's primary action. */
  links: FlagshipLink[];
}

export const FLAGSHIP_CARDS: FlagshipCard[] = [
  {
    id: "building",
    title: "Full Building Cost & BOQ Estimator",
    description:
      "Price a whole building from foundation to roof, then turn it into a tender-ready bill of quantities.",
    links: [
      { slug: "build-to-roof", label: "Open Build-to-Roof" },
      { slug: "boq", label: "BOQ Generator" },
    ],
  },
  {
    id: "photo",
    title: "AI Photo Estimator & Counter-Vision",
    description:
      "Estimate a room or building from a photo, or count the blocks and cement bags that are visible in one. It says so when a photo cannot be counted.",
    links: [
      { slug: "photo-estimator", label: "Estimate from a photo" },
      { slug: "count-vision", label: "Count materials" },
    ],
  },
  {
    id: "smart",
    title: "Smart Natural-Language Calculator",
    description:
      "Describe the build in plain English and get quantities back, without filling in a single form.",
    links: [
      { slug: "smart-calculator", label: "Describe your build" },
      { slug: "conversational", label: "Conversational Estimator" },
    ],
  },
  {
    id: "prices",
    title: "Live Prices, Quote Checker & Build Tracker",
    description:
      "Compare local market rates, check a contractor's quote against them and your estimate before you agree, then track every site payment against your budget.",
    links: [
      { slug: "material-price-index", label: "Open the price index" },
      { slug: "quote-check", label: "Check a quote" },
      { slug: "track-my-build", label: "Track my build" },
    ],
  },
];

export interface StageExtraLink {
  label: string;
  to: string;
}

export interface HomeBuildStage {
  id: string;
  label: string;
  blurb: string;
  /** Registry slugs, in the order the work happens inside the stage. */
  tools: string[];
  /** Non-calculator destinations that belong to the stage (e.g. VERIFY). */
  extras?: StageExtraLink[];
}

export const HOME_BUILD_STAGES: HomeBuildStage[] = [
  {
    id: "project",
    label: "Full Project & BOQ",
    blurb: "Scope and price the whole building before a single trade.",
    tools: ["build-to-roof", "building-typology-comparison", "boq"],
    extras: [{ label: "FRELUX VERIFY: check a BOQ", to: "/verify" }],
  },
  {
    id: "structure",
    label: "Substructure & Structure",
    blurb: "Foundations, frame, slabs and the temporary works that hold them.",
    tools: [
      "foundation-designer",
      "concrete",
      "reinforcement",
      "masonry-calculator",
      "steel-framing",
      "suspended-slab-stair",
      "temporary-works-calculator",
      "scaffolding",
    ],
  },
  {
    id: "roofing",
    label: "Roofing & Carpentry",
    blurb: "Trusses, timber, roof sheets and the edges that drain them.",
    tools: ["roof-framing", "roof-covering", "timber-frame", "soffit-gutter"],
  },
  {
    id: "mep",
    label: "MEP: Electrical & Plumbing",
    blurb: "Wiring, power, water in and waste out.",
    tools: [
      "electrical",
      "conduit-wiring",
      "solar",
      "plumbing",
      "septic-sizing-calculator",
    ],
  },
  {
    id: "finishes",
    label: "Interior & Exterior Finishes",
    blurb: "The surfaces people see and touch.",
    tools: [
      "paint",
      "screeding",
      "pop-ceiling",
      "tile",
      "finish",
      "plastering-calculator",
    ],
  },
  {
    id: "external",
    label: "External & Site Works",
    blurb: "Fence, paving, water supply and drainage around the building.",
    tools: [
      "fence-block",
      "paving-calculator",
      "borehole-water-system-estimator",
      "water-tower-staging",
      "drainage-calculator",
    ],
  },
];

export interface EcosystemCard {
  id: "bids" | "pros";
  title: string;
  description: string;
  cta: string;
  to: string;
  secondary?: StageExtraLink;
}

export const ECOSYSTEM_CARDS: EcosystemCard[] = [
  {
    id: "bids",
    title: "Post Estimate for Bids",
    description:
      "Turn any calculated material list into a job and collect bids from merchants and contractors in your market.",
    cta: "Post a job",
    to: "/marketplace/post/",
    secondary: { label: "Browse open jobs", to: "/marketplace/" },
  },
  {
    id: "pros",
    title: "Pro Connect Directory",
    description:
      "Find engineers, quantity surveyors and artisans by city, with their trade, location and reviews on one profile.",
    cta: "Find a professional",
    to: "/pro-connect",
    secondary: { label: "List your services", to: "/pro-connect/register" },
  },
];

/**
 * Resolve each stage's tools for one market. Regional trades (POP, Tyrolene)
 * drop out where their vocabulary is not the local one; a stage left with no
 * tools and no extras is not shown.
 */
export function buildStageCards(marketCode: string | null | undefined) {
  return HOME_BUILD_STAGES.map((stage) => {
    const resolved = stage.tools
      .map((slug) => findTool(slug))
      .filter((t): t is Tool => Boolean(t));
    return {
      ...stage,
      resolvedTools: toolsOfferedInMarket(resolved, marketCode),
    };
  }).filter((s) => s.resolvedTools.length > 0 || (s.extras?.length ?? 0) > 0);
}
