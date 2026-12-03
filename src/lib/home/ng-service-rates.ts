/**
 * Nigerian service rates for the trades the price book does not carry.
 *
 * The bundled catalogue prices materials, not installations, and it has never
 * carried a pipe, a cable or a fixture. The plumbing and electrical stages of
 * the homepage sample were therefore sized and left out of the total, which is
 * honest but not what a visitor means by the full price of a building.
 *
 * These rates come from Buildocrat's Nigeria Construction Rate Book, the same
 * published source the sample already uses for tiles, checked 25 November 2026
 * in Abuja. Each is an installed rate: materials, waste, and the plumber's or
 * electrician's labour at all-in day rates, excluding overheads, profit and
 * VAT. The sample applies its own preliminaries and contingency on top, so
 * nothing is counted twice.
 *
 * The numbers are stored once, with their codes, so a reader can follow any
 * line back to the published rate rather than to a figure typed into a
 * component.
 */

export interface ServiceRate {
  /** Buildocrat rate code, e.g. F01. */
  code: string;
  label: string;
  unit: string;
  /** Installed net rate, naira, excluding overheads, profit and VAT. */
  rate: number;
  /** What the rate covers, in the source's own terms. */
  covers: string;
  /** Published page for this rate. */
  source: string;
}

const BOOK = "Buildocrat Nigeria Construction Rate Book";
const DATE = "2026-11-25";
const CITE = (path: string) =>
  `${BOOK}, ${path}, prices as at ${DATE}, Abuja; https://rates.buildocrat.store/rates/${path}/`;

export const NG_SERVICE_RATES = {
  /** F01 lighting point: 1.5mm2 in 20mm conduit, switch share, LED downlight. */
  lightingPoint: {
    code: "F01",
    label: "Lighting point",
    unit: "point",
    rate: 24539,
    covers:
      "1.5mm2 cable, 20mm conduit, switch share, 12W LED downlight, electrician and mate",
    source: CITE(
      "f01-lighting-point-1-5mm2-in-20mm-conduit-avg-8m-switch-shar",
    ),
  },
  /** F02 13A socket point: 2.5mm2 in 20mm conduit, twin socket. */
  socketPoint: {
    code: "F02",
    label: "13A socket point",
    unit: "point",
    rate: 33769,
    covers:
      "2.5mm2 cable, 20mm conduit, twin switched socket, electrician and mate",
    source: CITE(
      "f02-13a-socket-point-2-5mm2-in-20mm-conduit-avg-10m-twin-soc",
    ),
  },
  /** F22 AC/cooker point: 4mm2 in 25mm conduit, 15A outlet. */
  dedicatedPoint: {
    code: "F22",
    label: "AC / cooker point",
    unit: "point",
    rate: 53711,
    covers: "4mm2 cable, 25mm conduit, 15A outlet, electrician and mate",
    source: CITE("f22-ac-cooker-point-4mm2-in-25mm-conduit-avg-12m-15a-outlet"),
  },
  /** F23 12-way TPN distribution board with 12 MCBs, installed. */
  distributionBoard: {
    code: "F23",
    label: "12-way distribution board with 12 MCBs",
    unit: "board",
    rate: 161598,
    covers: "12-way TPN board, 12 MCBs, installed and connected",
    source: CITE("f23-12-way-tpn-distribution-board-with-12-mcbs-installed"),
  },
  /** F25 16mm2 4-core armoured sub-main cable laid in trench or on tray. */
  subMain: {
    code: "F25",
    label: "16mm2 armoured sub-main",
    unit: "m",
    rate: 19981,
    covers: "16mm2 4-core armoured cable, laid in trench or on tray",
    source: CITE(
      "f25-16mm2-4-core-armoured-sub-main-cable-laid-in-trench-on-t",
    ),
  },
  /** F27 Earthing: copper-bonded rod, 10mm2 conductor, inspection pit. */
  earthing: {
    code: "F27",
    label: "Earthing point",
    unit: "point",
    rate: 52284,
    covers: "copper-bonded rod, 10mm2 conductor, inspection pit",
    source: CITE(
      "f27-earthing-copper-bonded-rod-10mm2-conductor-inspection-pi",
    ),
  },
  /** F06 WC suite (economy), supplied, fixed and connected. */
  wcSuite: {
    code: "F06",
    label: "WC suite",
    unit: "suite",
    rate: 93296,
    covers: "economy WC suite, PPR and uPVC connections, plumber and mate",
    source: CITE("f06-wc-suite-economy-supplied-fixed-and-connected"),
  },
  /** F04 Wash hand basin with pedestal and mixer, fixed and connected. */
  basin: {
    code: "F04",
    label: "Wash hand basin with pedestal and mixer",
    unit: "basin",
    rate: 102083,
    covers: "basin, pedestal, mixer, connections, plumber and mate",
    source: CITE(
      "f04-wash-hand-basin-with-pedestal-and-mixer-fixed-and-connec",
    ),
  },
  /** F09 Shower mixer set with head and floor drain, installed. */
  shower: {
    code: "F09",
    label: "Shower set with head and floor drain",
    unit: "set",
    rate: 75306,
    covers: "shower mixer, head, floor drain, connections, plumber and mate",
    source: CITE("f09-shower-mixer-set-with-head-and-floor-drain-installed"),
  },
  /** F05 Single-bowl stainless kitchen sink with mixer, fixed and connected. */
  kitchenSink: {
    code: "F05",
    label: "Kitchen sink with mixer",
    unit: "unit",
    rate: 88081,
    covers: "single-bowl stainless sink, mixer, connections, plumber and mate",
    source: CITE("f05-single-bowl-stainless-kitchen-sink-with-mixer-fixed-and"),
  },
  /** F12 Cold water point, 20mm PPR, average 6 m run. */
  coldWaterPoint: {
    code: "F12",
    label: "Cold water point",
    unit: "point",
    rate: 16363,
    covers: "20mm PPR run averaging 6 m, fittings, plumber and mate",
    source: CITE("f12-cold-water-point-20mm-ppr-avg-6m-run"),
  },
  /** F14 Soil and waste point, uPVC 110/50mm. */
  soilWastePoint: {
    code: "F14",
    label: "Soil and waste point",
    unit: "point",
    rate: 25546,
    covers: "uPVC 110mm soil and 50mm waste connections, plumber and mate",
    source: CITE("f14-soil-waste-point-upvc-110-50mm"),
  },
  /** F20 110mm uPVC underground drain on sand bed, excluding trench. */
  undergroundDrain: {
    code: "F20",
    label: "110mm underground drain",
    unit: "m",
    rate: 5223,
    covers: "110mm uPVC drain laid on sand bed, excluding excavation",
    source: CITE("f20-110mm-upvc-underground-drain-on-sand-bed-excl-trench"),
  },
} as const satisfies Record<string, ServiceRate>;

export const NG_SERVICE_RATE_DATE = DATE;
export const NG_SERVICE_RATE_BOOK = BOOK;

/** One line of an installed-rate schedule. */
export interface ServiceLine {
  label: string;
  quantity: number;
  unit: string;
  rate: number;
  cost: number;
  source: string;
  basis: string;
}

/** The counts the two service schedules are built from. */
export interface ServiceQuantities {
  lightingPoints: number;
  socketPoints: number;
  dedicatedPoints: number;
  boards: number;
  earthPoints: number;
  subMainM: number;
  wcSuites: number;
  basins: number;
  showers: number;
  kitchenSinks: number;
  coldWaterPoints: number;
  soilWastePoints: number;
  drainageM: number;
}

function line(rate: ServiceRate, quantity: number, basis: string): ServiceLine {
  return {
    label: rate.label,
    quantity,
    unit: rate.unit,
    rate: rate.rate,
    cost: Math.round(rate.rate * quantity * 100) / 100,
    source: `${rate.code} · ${rate.source}`,
    basis,
  };
}

/** The electrical installation, priced at the published installed rates. */
export function electricalSchedule(quantities: ServiceQuantities): {
  lines: ServiceLine[];
  total: number;
} {
  const r = NG_SERVICE_RATES;
  const lines = [
    line(
      r.lightingPoint,
      quantities.lightingPoints,
      `${quantities.lightingPoints} lighting points at the F01 build-up: cable, conduit, switch share and a 12W LED downlight`,
    ),
    line(
      r.socketPoint,
      quantities.socketPoints,
      `${quantities.socketPoints} 13A twin socket points, 2.5mm2 in 20mm conduit`,
    ),
    line(
      r.dedicatedPoint,
      quantities.dedicatedPoints,
      `${quantities.dedicatedPoints} dedicated AC/cooker points, 4mm2 in 25mm conduit`,
    ),
    line(
      r.distributionBoard,
      quantities.boards,
      `${quantities.boards} 12-way board with 12 MCBs, installed`,
    ),
    line(
      r.earthing,
      quantities.earthPoints,
      `${quantities.earthPoints} earthing point with copper-bonded rod`,
    ),
    line(
      r.subMain,
      quantities.subMainM,
      `${quantities.subMainM} m of 16mm2 armoured sub-main from the meter`,
    ),
  ];
  return { lines, total: sum(lines) };
}

/** The plumbing installation, priced at the published installed rates. */
export function plumbingSchedule(quantities: ServiceQuantities): {
  lines: ServiceLine[];
  total: number;
} {
  const r = NG_SERVICE_RATES;
  const lines = [
    line(
      r.wcSuite,
      quantities.wcSuites,
      `${quantities.wcSuites} WC suites supplied, fixed and connected`,
    ),
    line(
      r.basin,
      quantities.basins,
      `${quantities.basins} basins with pedestal and mixer, fixed and connected`,
    ),
    line(
      r.shower,
      quantities.showers,
      `${quantities.showers} shower sets with head and floor drain`,
    ),
    line(
      r.kitchenSink,
      quantities.kitchenSinks,
      `${quantities.kitchenSinks} kitchen sink with mixer`,
    ),
    line(
      r.coldWaterPoint,
      quantities.coldWaterPoints,
      `${quantities.coldWaterPoints} cold water points, 20mm PPR at an average 6 m run`,
    ),
    line(
      r.soilWastePoint,
      quantities.soilWastePoints,
      `${quantities.soilWastePoints} soil and waste points in uPVC 110/50mm`,
    ),
    line(
      r.undergroundDrain,
      quantities.drainageM,
      `${quantities.drainageM} m of 110mm drain on a sand bed`,
    ),
  ];
  return { lines, total: sum(lines) };
}

function sum(lines: ServiceLine[]): number {
  return Math.round(lines.reduce((total, l) => total + l.cost, 0) * 100) / 100;
}
