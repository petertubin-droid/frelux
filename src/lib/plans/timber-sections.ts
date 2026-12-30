/**
 * The sawn timber sections a roof is framed from, and how each is priced.
 *
 * Each section has its own price-book item, so a market that sells a
 * 50 x 150 mm length at its own price is charged that price. Until a market's
 * book holds one, the section is priced from the book's 50 x 100 mm (2 x 4)
 * timber by cross-section: a 50 x 150 mm length costs one and a half times a
 * 50 x 100 mm one. Sawn softwood is sold by volume (per cubic metre, cubic
 * foot or board foot), so the same timber in a bigger section costs that much
 * more per metre. The line says which of the two it used.
 */

export interface TimberSection {
  /** Breadth x depth, mm, as the key, e.g. "50x150". */
  key: string;
  breadthMm: number;
  depthMm: number;
  /** The price-book item this section is priced from. */
  slug: string;
  /** The nominal imperial name, for markets that buy in inches. */
  imperial: string;
}

/** The book's reference timber: 50 x 100 mm, sold as 2 x 4. */
export const REFERENCE_TIMBER_SLUG = "timber-per-m";

const section = (
  breadthMm: number,
  depthMm: number,
  imperial: string,
  slug?: string,
): TimberSection => ({
  key: `${breadthMm}x${depthMm}`,
  breadthMm,
  depthMm,
  slug: slug ?? `timber-${breadthMm}x${depthMm}-per-m`,
  imperial,
});

/** Smallest to largest cross-section; sizing picks the first that works. */
export const TIMBER_SECTIONS: readonly TimberSection[] = [
  section(50, 75, "2 x 3"),
  section(50, 100, "2 x 4", REFERENCE_TIMBER_SLUG),
  section(50, 150, "2 x 6"),
  section(50, 175, "2 x 7"),
  section(50, 200, "2 x 8"),
  section(50, 225, "2 x 9"),
  section(75, 200, "3 x 8"),
  section(75, 225, "3 x 9"),
];

export const REFERENCE_SECTION = TIMBER_SECTIONS[1];

export function timberSection(key: string): TimberSection {
  const found = TIMBER_SECTIONS.find((item) => item.key === key);
  if (!found) throw new Error(`Unknown timber section ${key}`);
  return found;
}

/** "50 × 150 mm (2 × 6)". */
export const sectionLabel = (s: TimberSection) =>
  `${s.breadthMm} × ${s.depthMm} mm (${s.imperial.replace(" x ", " × ")})`;

/** The rate key a section's book price arrives under. */
export const sectionRateKey = (s: TimberSection) => `timber:${s.key}`;

/** How many reference (50 x 100 mm) lengths of timber one metre holds. */
export const crossSectionRatio = (s: TimberSection) =>
  (s.breadthMm * s.depthMm) /
  (REFERENCE_SECTION.breadthMm * REFERENCE_SECTION.depthMm);

export interface SectionRate {
  rate: number | null;
  /** "book": the section's own price; "derived": from 50 x 100 by volume. */
  source: "book" | "derived" | null;
}

const positive = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

/**
 * A metre of this section in the market: its own book price when the book
 * has one, else the 50 x 100 mm price scaled by cross-section, else none.
 */
export function sectionRate(
  s: TimberSection,
  rates: Record<string, number | null | undefined>,
): SectionRate {
  const own = rates[sectionRateKey(s)];
  if (positive(own)) return { rate: own, source: "book" };
  const reference = rates[sectionRateKey(REFERENCE_SECTION)];
  if (positive(reference))
    return {
      rate: Math.round(reference * crossSectionRatio(s) * 100) / 100,
      source: "derived",
    };
  return { rate: null, source: null };
}
