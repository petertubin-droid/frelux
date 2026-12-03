/**
 * Nigerian finish grades for the homepage sample's three tiers.
 *
 * A tier has to cost more because it buys better products, not because a
 * percentage was added. Before these rates existed the economy, standard and
 * luxury tiers differed only in their ceiling and paint, so a luxury house came
 * out about 5% above an economy one, which no Nigerian buyer would recognise.
 *
 * Every rate here is a published Abuja market price from Buildocrat's Nigeria
 * Construction Rate Book, checked 25 November 2026, the same source and date
 * the sample already uses for its premium porcelain, flush doors, casement
 * windows and service rates. The rates apply to the Nigerian market only;
 * another market keeps its own recorded prices and is never priced from these.
 */

export interface FinishGradeRate {
  label: string;
  unit: string;
  /** Naira, Abuja, excluding VAT. */
  rate: number;
  /** Published market range, for the line's basis. */
  range: string;
  source: string;
}

const BOOK = "Buildocrat Nigeria Construction Rate Book";
export const NG_FINISH_GRADE_DATE = "2026-11-25";
const CITE = (page: string) =>
  `${BOOK}, prices as at ${NG_FINISH_GRADE_DATE}, Abuja; https://rates.buildocrat.store/prices/${page}/`;

export const NG_FINISH_GRADES = {
  /** Economy floor: mid-range 600 x 600 ceramic or porcelain (M-FIN-01). */
  tileMidRange: {
    label: "Floor tiles, 600 x 600 ceramic, mid-range",
    unit: "m²",
    rate: 8500,
    range: "7,500 to 9,500",
    source: CITE("tiles"),
  },
  /** Standard floor: 600 x 600 matt anti-slip porcelain. */
  tileMattPorcelain: {
    label: "Floor tiles, 600 x 600 matt anti-slip porcelain",
    unit: "m²",
    rate: 12000,
    range: "9,600 to 14,400",
    source: CITE("tiles"),
  },
  /** Economy windows: aluminium sliding, supply and fix. */
  windowAluminiumSliding: {
    label: "Aluminium sliding windows, supply and fix",
    unit: "m²",
    rate: 80000,
    range: "64,000 to 96,000",
    source: CITE("doors-windows"),
  },
  /** Luxury windows: uPVC casement, double seal, supply and fix. */
  windowUpvcCasement: {
    label: "uPVC casement windows, double seal, supply and fix",
    unit: "m²",
    rate: 150000,
    range: "120,000 to 180,000",
    source: CITE("doors-windows"),
  },
  /** Luxury internal doors: hardwood panel door with frame. */
  doorHardwoodPanel: {
    label: "Hardwood panel doors with frames",
    unit: "sets",
    rate: 260000,
    range: "208,000 to 312,000",
    source: CITE("doors-windows"),
  },
  /** Standard and luxury entrance: imported steel security door, 1200. */
  doorSteelSecurity: {
    label: "Steel security entrance door, imported, 1200",
    unit: "door",
    rate: 490000,
    range: "392,000 to 588,000",
    source: CITE("doors-windows"),
  },
} satisfies Record<string, FinishGradeRate>;

export type FinishGradeKey = keyof typeof NG_FINISH_GRADES;
