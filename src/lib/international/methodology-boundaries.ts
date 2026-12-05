/**
 * Which method a material belongs to, and which method a market builds.
 *
 * Two failures this module exists to catch:
 *
 *   1. An engine reaching for a material that belongs to a different method. A
 *      plaster takeoff has no business pricing a gypsum ceiling board, and a
 *      drywall assembly has no business pricing POP cement.
 *   2. A market being handed another market's method, which is how a Nigerian
 *      visitor ended up reading a gypsum board ceiling on the homepage.
 *
 * Method-defining materials are named explicitly. Fixings, channels, cornices,
 * paint, cement, sand and water are shared by several methods, so they are not
 * constrained: a drywall screw is a drywall screw whether it holds a POP channel
 * or a stud.
 *
 * Nothing here guesses a price. The gap report says what an engine needs and the
 * index does not have for a market; filling it is a sourced price, not a
 * derivation.
 */

import {
  BUNDLED_POP_MATERIALS,
  BUNDLED_PRICE_BOOK,
} from "./bundled-price-books";

export type Methodology =
  | "pop_ceiling"
  | "polystyrene_ceiling"
  | "drywall_ceiling"
  | "masonry_wall"
  | "icf_wall"
  | "eifs_wall"
  | "tiling"
  | "plastering";

export interface MaterialMethod {
  methodology: Methodology;
  /** Why this material pins the method. */
  note: string;
}

/**
 * Materials that define a method. Matched on the material slug, the display
 * name and the category, because the book carries the same product under a
 * local name in each market.
 */
const METHOD_DEFINING: Array<{
  methodology: Methodology;
  patterns: RegExp[];
  note: string;
}> = [
  {
    methodology: "pop_ceiling",
    patterns: [/\bpop[-\s]?cement\b/i, /^pop$/i],
    note: "Plaster of Paris is the POP ceiling's binding material.",
  },
  {
    methodology: "polystyrene_ceiling",
    patterns: [/polystyrene/i, /\beps[-\s]?ceiling\b/i],
    note: "A polystyrene board is a polystyrene ceiling, not a drywall one.",
  },
  {
    methodology: "drywall_ceiling",
    patterns: [
      /\bgypsum[-\s]?board/i,
      /\bdrywall[-\s]?(board|sheet)/i,
      /plasterboard/i,
      /gib[-\s]?board/i,
      /gipskarton/i,
      /placopl/i,
      /placo\b/i,
      /sheetrock/i,
    ],
    note: "A gypsum board is the drywall method's board.",
  },
  {
    methodology: "icf_wall",
    patterns: [/\bicf\b/i, /insulated[-\s]?concrete[-\s]?form/i],
    note: "ICF is a wall system, not a finish.",
  },
  {
    methodology: "eifs_wall",
    patterns: [/\beifs\b/i, /\betics\b/i],
    note: "EIFS/ETICS is a cladding system with its own products.",
  },
];

/** The method a material defines, or null when the material is shared. */
export function methodologyForMaterial(
  slug: string,
  category?: string,
  name?: string,
): MaterialMethod | null {
  const haystack = `${slug} ${name ?? ""} ${category ?? ""}`;
  for (const entry of METHOD_DEFINING) {
    if (entry.patterns.some((pattern) => pattern.test(haystack))) {
      return { methodology: entry.methodology, note: entry.note };
    }
  }
  return null;
}

/**
 * The ceiling method a market builds, from what its own book prices.
 *
 * A market that prices POP cement builds POP; one that does not builds a board
 * ceiling. This is the same rule the homepage sample uses, read from one place
 * so the sample, the tool gating and this audit cannot disagree.
 */
export function ceilingMethodForMarket(marketCode: string): "pop" | "gypsum" {
  const code = (marketCode || "").trim().toUpperCase();
  if (!code) return "gypsum";
  for (const material of Object.values(BUNDLED_PRICE_BOOK)) {
    const definesPop = methodologyForMaterial(
      "",
      material.category,
      material.name,
    );
    if (definesPop?.methodology !== "pop_ceiling") continue;
    const price = material.markets?.[code];
    if (price && price.p > 0) return "pop";
  }
  // The ceiling catalogue carries the same fact one row per market, and a market
  // priced there must resolve the same way as one priced in the book.
  for (const row of BUNDLED_POP_MATERIALS) {
    const record = row as {
      name?: string;
      market?: string;
      category?: string;
      unitPrice?: number;
    };
    if (String(record.market ?? "").toUpperCase() !== code) continue;
    const definesPop = methodologyForMaterial("", record.category, record.name);
    if (definesPop?.methodology !== "pop_ceiling") continue;
    if (Number(record.unitPrice ?? 0) > 0) return "pop";
  }
  return "gypsum";
}

/**
 * The materials an engine is allowed to price.
 *
 * `shared` materials are always allowed. A method-defining material is allowed
 * only inside its own method, which is what stops a drywall board entering a
 * POP takeoff.
 */
export interface EngineBoundary {
  engine: string;
  methodology: Methodology;
  note: string;
}

export const ENGINE_BOUNDARIES: EngineBoundary[] = [
  {
    engine: "pop_ceiling",
    methodology: "pop_ceiling",
    note: "The POP takeoff prices POP cement, its channels and trim.",
  },
  {
    engine: "polystyrene_ceiling",
    methodology: "polystyrene_ceiling",
    note: "The polystyrene takeoff prices boards, adhesive and trim.",
  },
  {
    engine: "drywall",
    methodology: "drywall_ceiling",
    note: "Drywall prices boards, joint compound and tape.",
  },
  {
    engine: "plastering",
    methodology: "plastering",
    note: "A plaster takeoff prices plaster, sand, cement and water only.",
  },
  {
    engine: "tiling",
    methodology: "tiling",
    note: "A tile takeoff prices tile, adhesive and grout.",
  },
];

export interface BoundaryViolation {
  engine: string;
  material: string;
  methodology: Methodology;
  reason: string;
}

/**
 * Materials an engine lists that belong to another method.
 *
 * The engine's own method-defining materials are fine, and shared materials are
 * fine; anything else is reported with the method it actually belongs to.
 */
export function boundaryViolations(
  engine: string,
  materialLabels: string[],
): BoundaryViolation[] {
  const boundary = ENGINE_BOUNDARIES.find((entry) => entry.engine === engine);
  if (!boundary) return [];
  const violations: BoundaryViolation[] = [];
  for (const label of materialLabels) {
    const method = methodologyForMaterial(label, "", label);
    if (!method) continue;
    if (method.methodology === boundary.methodology) continue;
    violations.push({
      engine,
      material: label,
      methodology: method.methodology,
      reason: method.note,
    });
  }
  return violations;
}

export interface PriceGap {
  market: string;
  material: string;
  reason: string;
}

/**
 * Materials a market's method needs that the index does not price for it.
 *
 * Reported, never filled here: a missing price is a research task, and inventing
 * one to close a gap would be the exact failure this file exists to prevent.
 */
export function priceGapsForMarkets(
  markets: string[],
  materials: string[],
): PriceGap[] {
  const gaps: PriceGap[] = [];
  // Two books carry prices: the material book and the ceiling catalogue, which
  // stores one row per material per market rather than nesting markets.
  const byName = new Map<string, { markets: Record<string, { p: number }> }>();
  for (const material of Object.values(BUNDLED_PRICE_BOOK)) {
    byName.set(material.name.toLowerCase(), material);
  }
  for (const row of BUNDLED_POP_MATERIALS) {
    const record = row as {
      name?: string;
      market?: string;
      unitPrice?: number;
    };
    if (!record.name || !record.market) continue;
    const key = record.name.toLowerCase();
    const existing = byName.get(key) ?? { markets: {} };
    existing.markets[record.market.toUpperCase()] = {
      p: Number(record.unitPrice ?? 0),
    };
    byName.set(key, existing);
  }
  for (const market of markets) {
    const code = market.toUpperCase();
    for (const name of materials) {
      const row = byName.get(name.toLowerCase());
      const price = row?.markets?.[code];
      if (!price || !(price.p > 0)) {
        gaps.push({
          market: code,
          material: name,
          reason: row
            ? "no price recorded for this market"
            : "material not in the price index at all",
        });
      }
    }
  }
  return gaps;
}
