/**
 * Cold-formed (light gauge) steel framing takeoff.
 *
 * Walls, floor joists and gable roof rafters, framed the way a steel framer
 * lays them out: studs at the chosen centres from one end of every run with a
 * stud at the far end, king and jack studs at openings, headers, cripples,
 * sill and head tracks, bridging rows, anchors, screws and boards. Every
 * member is a named piece with a cut length, so the schedule can be roll-formed
 * to length or nested into stock lengths.
 *
 * Boundaries, stated because steel framing is life safety work:
 * - This is a quantity takeoff, not a structural design. Section sizes,
 *   thicknesses, bridging intervals, header build-ups, anchors and hold-downs
 *   are decisions for a licensed engineer or the manufacturer's span tables.
 * - Mass uses the gross square-corner centreline section. Manufacturer tables
 *   that include corner radii can differ by a few percent.
 * - Nothing here is priced unless the user enters a rate.
 *
 * All lengths are millimetres and all masses kilograms internally. The page
 * converts imperial inputs on the exact definitions (25.4 mm per inch).
 */

export const STEEL_DENSITY_KG_M3 = 7850;
export const MM_PER_INCH = 25.4;
export const MM_PER_FOOT = 304.8;
export const KG_PER_LB = 0.45359237;

// ---------------------------------------------------------------- profiles

export type ProfileShape = "lipped_c" | "track" | "flat_strap" | "channel";

export interface SteelProfile {
  id: string;
  label: string;
  shape: ProfileShape;
  /** Outside web depth (mm). For a flat strap, the strap width. */
  webMm: number;
  /** Outside flange width (mm). 0 for a flat strap. */
  flangeMm: number;
  /** Lip length (mm), lipped C only. */
  lipMm: number;
  /** Base metal thickness, coating excluded (mm). */
  bmtMm: number;
  /** Metallic coating mass, total of both faces (g/m2), e.g. Z275 = 275. */
  coatingGm2: number;
  /** Coating designation shown to the user. */
  coating: string;
}

export type ProfileFamily = "north_america" | "australasia" | "metric";

const inch = (v: number) => Math.round(v * MM_PER_INCH * 1000) / 1000;
/** SSMA design thickness for the mil designation, in inches. */
const SSMA_MILS: Record<number, number> = {
  33: 0.0346,
  43: 0.0451,
  54: 0.0566,
  68: 0.0713,
  97: 0.1017,
};

function ssma(
  web: number,
  flange: number,
  mils: keyof typeof SSMA_MILS,
  kind: "S" | "T",
): SteelProfile {
  const webCode = Math.floor(web * 100 + 1e-9);
  const flangeCode = Math.floor(flange * 100 + 1e-9);
  const id = `${webCode}${kind}${flangeCode}-${mils}`;
  return {
    id,
    label: `${id} (${web}" x ${flange}", ${mils} mil)`,
    shape: kind === "S" ? "lipped_c" : "track",
    webMm: inch(web),
    flangeMm: inch(flange),
    lipMm: kind === "S" ? inch(flange >= 2.5 ? 0.625 : 0.5) : 0,
    bmtMm: Math.round(SSMA_MILS[mils] * MM_PER_INCH * 1000) / 1000,
    coatingGm2: 183,
    coating: "G60 (Z180)",
  };
}

function metric(
  web: number,
  flange: number,
  lip: number,
  t: number,
  shape: "lipped_c" | "track",
  coatingGm2 = 275,
  coating = "Z275",
): SteelProfile {
  const prefix = shape === "lipped_c" ? "C" : "U";
  const dims =
    shape === "lipped_c" ? `${web}x${flange}x${lip}` : `${web}x${flange}`;
  return {
    id: `${prefix}${dims}-${t}`,
    label: `${prefix} ${dims} x ${t} mm BMT`,
    shape,
    webMm: web,
    flangeMm: flange,
    lipMm: shape === "lipped_c" ? lip : 0,
    bmtMm: t,
    coatingGm2,
    coating,
  };
}

/**
 * Profiles offered per family. North American designations follow the SSMA
 * naming used with AISI S240 (web, S or T, flange, mils); thicknesses are the
 * SSMA design thicknesses. Metric and Australasian rows are generic nominal
 * geometry: confirm against the manufacturer's section table.
 */
export const PROFILE_LIBRARY: Record<
  ProfileFamily,
  { studs: SteelProfile[]; tracks: SteelProfile[]; joists: SteelProfile[] }
> = {
  north_america: {
    studs: [
      ssma(3.625, 1.625, 33, "S"),
      ssma(3.625, 1.625, 43, "S"),
      ssma(3.625, 1.625, 54, "S"),
      ssma(6, 1.625, 33, "S"),
      ssma(6, 1.625, 43, "S"),
      ssma(6, 1.625, 54, "S"),
      ssma(6, 1.625, 68, "S"),
    ],
    tracks: [
      ssma(3.625, 1.25, 33, "T"),
      ssma(3.625, 1.25, 43, "T"),
      ssma(3.625, 1.25, 54, "T"),
      ssma(6, 1.25, 33, "T"),
      ssma(6, 1.25, 43, "T"),
      ssma(6, 1.25, 54, "T"),
      ssma(8, 1.25, 54, "T"),
      ssma(10, 1.25, 54, "T"),
    ],
    joists: [
      ssma(8, 1.625, 43, "S"),
      ssma(8, 1.625, 54, "S"),
      ssma(8, 1.625, 68, "S"),
      ssma(10, 1.625, 54, "S"),
      ssma(10, 1.625, 68, "S"),
      ssma(10, 1.625, 97, "S"),
    ],
  },
  australasia: {
    studs: [
      metric(89, 41, 10, 0.55, "lipped_c", 150, "AZ150"),
      metric(89, 41, 10, 0.75, "lipped_c", 150, "AZ150"),
      metric(89, 41, 10, 1.0, "lipped_c", 150, "AZ150"),
      metric(150, 41, 12, 1.0, "lipped_c", 150, "AZ150"),
    ],
    tracks: [
      metric(91, 32, 0, 0.55, "track", 150, "AZ150"),
      metric(91, 32, 0, 0.75, "track", 150, "AZ150"),
      metric(91, 32, 0, 1.0, "track", 150, "AZ150"),
      metric(152, 32, 0, 1.0, "track", 150, "AZ150"),
      metric(202, 40, 0, 1.2, "track", 150, "AZ150"),
    ],
    joists: [
      metric(150, 50, 15, 1.2, "lipped_c", 150, "AZ150"),
      metric(200, 50, 15, 1.2, "lipped_c", 150, "AZ150"),
      metric(200, 50, 15, 1.5, "lipped_c", 150, "AZ150"),
      metric(250, 60, 18, 1.9, "lipped_c", 150, "AZ150"),
    ],
  },
  metric: {
    studs: [
      metric(100, 50, 10, 1.0, "lipped_c"),
      metric(100, 50, 10, 1.2, "lipped_c"),
      metric(100, 50, 10, 1.5, "lipped_c"),
      metric(150, 50, 15, 1.2, "lipped_c"),
      metric(150, 50, 15, 1.5, "lipped_c"),
    ],
    tracks: [
      metric(102, 50, 0, 1.0, "track"),
      metric(102, 50, 0, 1.2, "track"),
      metric(102, 50, 0, 1.5, "track"),
      metric(152, 50, 0, 1.2, "track"),
      metric(152, 50, 0, 1.5, "track"),
      metric(202, 50, 0, 1.5, "track"),
      metric(252, 50, 0, 2.0, "track"),
    ],
    joists: [
      metric(200, 50, 15, 1.5, "lipped_c"),
      metric(200, 50, 15, 2.0, "lipped_c"),
      metric(250, 60, 20, 2.0, "lipped_c"),
      metric(300, 70, 20, 2.5, "lipped_c"),
    ],
  },
};

export function findProfile(id: string): SteelProfile | undefined {
  for (const family of Object.values(PROFILE_LIBRARY)) {
    for (const list of [family.studs, family.tracks, family.joists]) {
      const hit = list.find((p) => p.id === id);
      if (hit) return hit;
    }
  }
  return undefined;
}

/**
 * Developed centreline width of the section with square corners (mm).
 * Lipped C: (D - t) + 2 (B - t) + 2 (L - t/2). Track: (D - t) + 2 (B - t/2).
 * Flat strap: its width.
 */
export function developedWidthMm(p: SteelProfile): number {
  const t = p.bmtMm;
  switch (p.shape) {
    case "lipped_c":
      return p.webMm - t + 2 * (p.flangeMm - t) + 2 * (p.lipMm - t / 2);
    case "track":
    case "channel":
      return p.webMm - t + 2 * (p.flangeMm - t / 2);
    case "flat_strap":
      return p.webMm;
  }
}

export interface SectionMass {
  developedMm: number;
  areaMm2: number;
  steelKgPerM: number;
  coatingKgPerM: number;
  totalKgPerM: number;
}

/** Gross area and mass per metre of a profile, coating reported separately. */
export function sectionMass(p: SteelProfile): SectionMass {
  validateProfile(p);
  const developedMm = developedWidthMm(p);
  const areaMm2 = developedMm * p.bmtMm;
  const steelKgPerM = (areaMm2 * STEEL_DENSITY_KG_M3) / 1e6;
  // Coating mass is per square metre of sheet (one face area), both faces summed.
  const coatingKgPerM = (p.coatingGm2 / 1000) * (developedMm / 1000);
  return {
    developedMm,
    areaMm2,
    steelKgPerM,
    coatingKgPerM,
    totalKgPerM: steelKgPerM + coatingKgPerM,
  };
}

export function validateProfile(p: SteelProfile): void {
  const bad = (m: string) => {
    throw new Error(`${p.label || "Profile"}: ${m}`);
  };
  if (!(p.bmtMm > 0) || p.bmtMm > 6)
    bad("thickness must be between 0 and 6 mm.");
  if (!(p.webMm > 0)) bad("web depth must be greater than zero.");
  if (p.shape !== "flat_strap" && !(p.flangeMm > 0))
    bad("flange width must be greater than zero.");
  if (p.shape === "lipped_c" && !(p.lipMm > 0)) bad("a lipped C needs a lip.");
  if (p.shape !== "flat_strap" && p.flangeMm * 2 <= p.bmtMm * 2)
    bad("flange is thinner than the steel.");
  if (!(p.coatingGm2 >= 0)) bad("coating mass cannot be negative.");
}

// ---------------------------------------------------------------- markets

export type UnitSystem = "metric" | "imperial";

export interface FramingMarketProfile {
  marketCode: string;
  family: ProfileFamily;
  units: UnitSystem;
  spacingOptionsMm: number[];
  defaultSpacingMm: number;
  /** Stock lengths stocked by merchants, when not roll-formed to length (mm). */
  stockLengthsMm: number[];
  defaultSupply: SupplyMode;
  boardWidthMm: number;
  boardHeightMm: number;
  defaultBridgingIntervalMm: number;
  /** Reference documents for the engineer; listing one is not compliance. */
  references: string[];
  /** True when FRELUX maintains named references for this market. */
  referencesMaintained: boolean;
  note: string;
}

const NA_SPACING = [inch(12), inch(16), inch(19.2), inch(24)].map((v) =>
  Math.round(v),
);
const NA_STOCK = [8, 9, 10, 12, 14, 16, 20].map((ft) => ft * MM_PER_FOOT);
const METRIC_SPACING = [300, 400, 450, 600];

const FAMILY_DEFAULTS: Record<
  ProfileFamily,
  Omit<
    FramingMarketProfile,
    "marketCode" | "references" | "referencesMaintained" | "note"
  >
> = {
  north_america: {
    family: "north_america",
    units: "imperial",
    spacingOptionsMm: NA_SPACING,
    defaultSpacingMm: Math.round(inch(16)),
    stockLengthsMm: NA_STOCK,
    defaultSupply: "stock",
    boardWidthMm: 4 * MM_PER_FOOT,
    boardHeightMm: 8 * MM_PER_FOOT,
    defaultBridgingIntervalMm: 4 * MM_PER_FOOT,
  },
  australasia: {
    family: "australasia",
    units: "metric",
    spacingOptionsMm: [450, 600],
    defaultSpacingMm: 600,
    stockLengthsMm: [3000, 3600, 4800, 6000],
    defaultSupply: "cut_to_length",
    boardWidthMm: 1200,
    boardHeightMm: 2400,
    defaultBridgingIntervalMm: 1200,
  },
  metric: {
    family: "metric",
    units: "metric",
    spacingOptionsMm: METRIC_SPACING,
    defaultSpacingMm: 600,
    stockLengthsMm: [3000, 3600, 4200, 6000],
    defaultSupply: "stock",
    boardWidthMm: 1200,
    boardHeightMm: 2400,
    defaultBridgingIntervalMm: 1200,
  },
};

const MARKET_REFS: Record<
  string,
  { family: ProfileFamily; references: string[]; note?: string }
> = {
  US: {
    family: "north_america",
    references: [
      "AISI S100, North American Specification for the Design of Cold-Formed Steel Structural Members",
      "AISI S240, North American Standard for Cold-Formed Steel Structural Framing",
    ],
  },
  CA: {
    family: "north_america",
    references: [
      "CSA S136, North American Specification for the Design of Cold-Formed Steel Structural Members (Canadian edition)",
      "AISI S240, North American Standard for Cold-Formed Steel Structural Framing",
    ],
  },
  AU: {
    family: "australasia",
    references: [
      "AS/NZS 4600, Cold-formed steel structures",
      "NASH Standard, Residential and Low-Rise Steel Framing",
    ],
  },
  NZ: {
    family: "australasia",
    references: [
      "AS/NZS 4600, Cold-formed steel structures",
      "NASH Standard, Residential and Low-Rise Steel Framing",
    ],
  },
  GB: {
    family: "metric",
    references: [
      "BS EN 1993-1-3, Eurocode 3: cold-formed members and sheeting",
    ],
  },
  IE: {
    family: "metric",
    references: [
      "I.S. EN 1993-1-3, Eurocode 3: cold-formed members and sheeting",
    ],
  },
  IN: {
    family: "metric",
    references: [
      "IS 801, Code of practice for use of cold-formed light gauge steel structural members",
    ],
  },
  CN: {
    family: "metric",
    references: [
      "GB 50018, Technical code of cold-formed thin-wall steel structures",
    ],
  },
  ZA: {
    family: "metric",
    references: ["SANS 517, Light steel frame building"],
  },
};

const EUROCODE_MARKETS = [
  "DE",
  "NL",
  "FR",
  "IT",
  "ES",
  "PT",
  "BE",
  "AT",
  "SE",
  "DK",
  "FI",
  "NO",
  "PL",
  "CH",
  "GR",
  "CZ",
  "RO",
  "HU",
];

/** Framing defaults and reference documents for a market. Unknown markets get metric defaults and say so. */
export function framingMarketProfile(
  marketCode: string | null | undefined,
): FramingMarketProfile {
  const code = (marketCode ?? "").trim().toUpperCase();
  const known = MARKET_REFS[code];
  if (known) {
    return {
      marketCode: code,
      ...FAMILY_DEFAULTS[known.family],
      references: known.references,
      referencesMaintained: true,
      note:
        known.note ??
        "Reference documents are named for your engineer. Listing them does not mean this takeoff complies with them.",
    };
  }
  if (EUROCODE_MARKETS.includes(code)) {
    return {
      marketCode: code,
      ...FAMILY_DEFAULTS.metric,
      references: [
        "EN 1993-1-3, Eurocode 3: cold-formed members and sheeting, with the national annex",
      ],
      referencesMaintained: true,
      note: "Eurocode values depend on the national annex. Your engineer confirms the annex and any local rules.",
    };
  }
  return {
    marketCode: code || "INTL",
    ...FAMILY_DEFAULTS.metric,
    references: [],
    referencesMaintained: false,
    note: "FRELUX does not maintain a cold-formed steel reference for this market. Metric defaults are used; a licensed local engineer must confirm the governing standard.",
  };
}

// ---------------------------------------------------------------- inputs

export type WallRole = "loadbearing" | "partition";
export type SupplyMode = "cut_to_length" | "stock";
export type HeaderType = "box" | "back_to_back";
export type BridgingMethod = "strap_and_blocking" | "channel_and_clips";

export interface OpeningInput {
  /** Rough opening width (mm). */
  widthMm: number;
  /** Rough opening height (mm). */
  heightMm: number;
  /** Height of the sill above the underside of the bottom track (mm). 0 is a door. */
  sillMm: number;
  count: number;
}

export interface WallInput {
  name: string;
  lengthMm: number;
  /** Overall frame height, underside of bottom track to top of top track (mm). */
  heightMm: number;
  role: WallRole;
  /** Identical walls of this run. */
  quantity: number;
  openings: OpeningInput[];
}

export interface FloorInput {
  enabled: boolean;
  /** Joist length, bearing to bearing including bearing (mm). */
  joistLengthMm: number;
  /** Width of the floor measured across the joists (mm). */
  floorWidthMm: number;
  spacingMm: number;
  joistProfileId: string;
  rimProfileId: string;
  webStiffeners: boolean;
  blockingIntervalMm: number;
  subfloor: boolean;
}

export interface RoofInput {
  enabled: boolean;
  /** Clear span between wall lines, measured across the building (mm). */
  spanMm: number;
  /** Building length along the ridge (mm). */
  lengthMm: number;
  pitchDeg: number;
  overhangMm: number;
  spacingMm: number;
  rafterProfileId: string;
  ceilingJoists: boolean;
}

export interface FasteningInput {
  /** Screws at each stud or joist end (both flanges). */
  screwsPerMemberEnd: number;
  /** Board screw centres at sheet edges (mm). */
  boardEdgeSpacingMm: number;
  /** Board screw centres in the field (mm). */
  boardFieldSpacingMm: number;
  /** Bottom track anchor centres (mm). */
  anchorSpacingMm: number;
  /** Maximum distance of the first anchor from a track end (mm). */
  anchorEndDistanceMm: number;
}

export interface SteelFramingInput {
  marketCode: string;
  studSpacingMm: number;
  studProfileId: string;
  trackProfileId: string;
  headerProfileId: string;
  headerType: HeaderType;
  /** Head and sill track extension past each side of a non-structural opening (mm). */
  openingTrackExtensionMm: number;
  bridgingMethod: BridgingMethod;
  bridgingIntervalMm: number;
  /** Extra studs at each external corner, beyond the run end studs. */
  extraStudsPerCorner: number;
  corners: number;
  /** Extra backing studs at each wall junction. */
  extraStudsPerJunction: number;
  junctions: number;
  walls: WallInput[];
  /** Board faces per wall: 0 none, 1 one side, 2 both sides. */
  sheathingFaces: 0 | 1 | 2;
  boardWidthMm: number;
  boardHeightMm: number;
  /** Board offcut allowance (%). Boards are cut around openings and edges. */
  boardWastePct: number;
  floor: FloorInput;
  roof: RoofInput;
  fastening: FasteningInput;
  supply: SupplyMode;
  stockLengthMm: number;
  /** Saw kerf per cut when nesting into stock lengths (mm). */
  kerfMm: number;
  /** Extra steel allowance on top of the schedule for site damage (%). */
  steelAllowancePct: number;
  /** Optional user rates; nothing is priced without them. */
  rates?: {
    steelPerTonne?: number;
    screwsPerThousand?: number;
    anchorEach?: number;
    boardEach?: number;
  };
  /** Custom profiles referenced by id, used before the library. */
  customProfiles?: SteelProfile[];
}

// ---------------------------------------------------------------- outputs

export type MemberRole =
  | "common_stud"
  | "king_stud"
  | "jack_stud"
  | "corner_stud"
  | "junction_stud"
  | "cripple_above"
  | "cripple_below"
  | "top_track"
  | "bottom_track"
  | "head_track"
  | "sill_track"
  | "header_c"
  | "header_track"
  | "bridging_strap"
  | "bridging_block"
  | "bridging_channel"
  | "floor_joist"
  | "rim_track"
  | "floor_blocking"
  | "web_stiffener"
  | "rafter"
  | "ridge_member"
  | "ceiling_joist";

export interface MemberLine {
  role: MemberRole;
  label: string;
  profileId: string;
  pieces: number;
  cutLengthMm: number;
  /** True when a run longer than one stock length may be spliced. */
  spliceable: boolean;
  source: string;
}

export interface ProfileTotal {
  profile: SteelProfile;
  pieces: number;
  totalLengthM: number;
  kgPerM: number;
  massKg: number;
  /** Stock bars to buy, in stock mode. */
  stockBars: number | null;
  offcutPct: number | null;
}

export interface SteelFramingResult {
  market: FramingMarketProfile;
  members: MemberLine[];
  byProfile: ProfileTotal[];
  totals: {
    steelLengthM: number;
    steelMassKg: number;
    steelMassWithAllowanceKg: number;
    steelMassLb: number;
    framingScrews: number;
    boardScrews: number;
    anchors: number;
    bridgingClips: number;
    boards: number;
    boardAreaM2: number;
    netWallAreaM2: number;
    grossWallAreaM2: number;
    subfloorSheets: number;
    wallLengthM: number;
  };
  cost: {
    steel: number | null;
    screws: number | null;
    anchors: number | null;
    boards: number | null;
    total: number | null;
  };
  assumptions: string[];
  warnings: string[];
}

// ---------------------------------------------------------------- helpers

const round = (v: number, dp = 3) => {
  const f = 10 ** dp;
  return Math.round((v + Number.EPSILON) * f) / f;
};

function positive(v: number, label: string): void {
  if (!Number.isFinite(v) || v <= 0)
    throw new Error(`${label} must be a number greater than zero.`);
}
function nonNegative(v: number, label: string): void {
  if (!Number.isFinite(v) || v < 0)
    throw new Error(`${label} cannot be negative.`);
}
function wholeCount(v: number, label: string): void {
  if (!Number.isInteger(v) || v < 0)
    throw new Error(`${label} must be a whole number of zero or more.`);
}

/**
 * Where the common studs stand on one run: at every centre from one end, with a
 * stud at the far end. A run that is not a whole number of centres ends with a
 * short bay, so the last position is the run's end and not the next centre.
 */
export function layoutPositionsMm(
  lengthMm: number,
  spacingMm: number,
): number[] {
  if (!(lengthMm > 0) || !(spacingMm > 0)) return [];
  const centres = Math.ceil(round(lengthMm / spacingMm, 6));
  const positions: number[] = [];
  for (let i = 0; i < centres; i += 1) positions.push(i * spacingMm);
  positions.push(lengthMm);
  return positions;
}

/**
 * Layout positions strictly inside an opening: the common studs it displaces.
 *
 * With the run's length the opening is taken as centred on it, which is where
 * a framer marks it out and where the drawing shows it, so the count is the
 * positions that actually fall inside the rough opening rather than a general
 * bound that can be one stud out when the opening does not line up with the
 * centres. Without a run to place it on, the bound is kept for callers that
 * only know the width.
 */
export function studsDisplacedByOpening(
  widthMm: number,
  spacingMm: number,
  lengthMm?: number,
) {
  if (!(widthMm > 0) || !(spacingMm > 0)) return 0;
  if (lengthMm === undefined || !(lengthMm > 0))
    return Math.max(0, Math.ceil(widthMm / spacingMm) - 1);
  const left = (lengthMm - widthMm) / 2;
  const right = left + widthMm;
  return layoutPositionsMm(lengthMm, spacingMm).filter(
    (position) => position > left + 1e-6 && position < right - 1e-6,
  ).length;
}

/** Studs on one run at the given centres, with a stud at each end. */
export function commonStudsForRun(lengthMm: number, spacingMm: number) {
  return Math.ceil(round(lengthMm / spacingMm, 6)) + 1;
}

/**
 * Anchors along one continuous bottom track segment: within the end distance
 * of each end, then at no more than the spacing between. A segment shorter than
 * twice the end distance still gets two.
 */
export function anchorsForSegment(
  segmentMm: number,
  spacingMm: number,
  endDistanceMm: number,
) {
  if (segmentMm <= 0) return 0;
  const inner = Math.max(0, segmentMm - 2 * endDistanceMm);
  return 2 + Math.max(0, Math.ceil(round(inner / spacingMm, 6)) - 1);
}

/**
 * First-fit decreasing nest of cut pieces into stock bars. Deterministic: ties
 * keep input order. Returns the bar count and the offcut as a share of bought steel.
 */
export function nestIntoStock(
  piecesMm: number[],
  stockMm: number,
  kerfMm: number,
): { bars: number; usedMm: number; boughtMm: number; offcutPct: number } {
  const sorted = piecesMm
    .map((len, i) => ({ len, i }))
    .sort((a, b) => b.len - a.len || a.i - b.i);
  const remaining: number[] = [];
  for (const { len } of sorted) {
    if (len > stockMm + 1e-6)
      throw new Error(
        `A ${Math.round(len)} mm piece is longer than the ${Math.round(stockMm)} mm stock length.`,
      );
    let placed = false;
    for (let b = 0; b < remaining.length; b++) {
      // The first piece in a bar needs no kerf; each later piece needs one cut.
      if (remaining[b] >= len + kerfMm - 1e-6) {
        remaining[b] -= len + kerfMm;
        placed = true;
        break;
      }
    }
    if (!placed) remaining.push(stockMm - len);
  }
  const usedMm = piecesMm.reduce((s, v) => s + v, 0);
  const boughtMm = remaining.length * stockMm;
  return {
    bars: remaining.length,
    usedMm,
    boughtMm,
    offcutPct:
      boughtMm > 0 ? round(((boughtMm - usedMm) / boughtMm) * 100, 2) : 0,
  };
}

/** Screws to fix one board to framing lines at the edge and field centres. */
export function screwsPerBoard(
  boardWidthMm: number,
  boardHeightMm: number,
  studSpacingMm: number,
  edgeSpacingMm: number,
  fieldSpacingMm: number,
) {
  const lines = Math.max(2, Math.round(boardWidthMm / studSpacingMm) + 1);
  const perEdgeLine = Math.ceil(round(boardHeightMm / edgeSpacingMm, 6)) + 1;
  const perFieldLine = Math.ceil(round(boardHeightMm / fieldSpacingMm, 6)) + 1;
  return 2 * perEdgeLine + (lines - 2) * perFieldLine;
}

// ---------------------------------------------------------------- default input

export function defaultSteelFramingInput(
  marketCode: string | null | undefined,
): SteelFramingInput {
  const m = framingMarketProfile(marketCode);
  const lib = PROFILE_LIBRARY[m.family];
  const imperial = m.units === "imperial";
  const wallHeight = imperial ? 9 * MM_PER_FOOT : 2700;
  const stud = m.family === "north_america" ? "362S162-43" : lib.studs[1].id;
  const track = m.family === "north_america" ? "362T125-43" : lib.tracks[1].id;
  const header =
    m.family === "north_america"
      ? "600S162-54"
      : lib.studs[lib.studs.length - 1].id;
  return {
    marketCode: m.marketCode,
    studSpacingMm: m.defaultSpacingMm,
    studProfileId: stud,
    trackProfileId: track,
    headerProfileId: header,
    headerType: "box",
    openingTrackExtensionMm: imperial ? inch(6) : 150,
    bridgingMethod: "strap_and_blocking",
    bridgingIntervalMm: m.defaultBridgingIntervalMm,
    extraStudsPerCorner: 2,
    corners: 4,
    extraStudsPerJunction: 2,
    junctions: 2,
    walls: [
      {
        name: "Front wall",
        lengthMm: imperial ? 40 * MM_PER_FOOT : 12000,
        heightMm: wallHeight,
        role: "loadbearing",
        quantity: 1,
        openings: [
          {
            widthMm: imperial ? 36 * MM_PER_INCH : 900,
            heightMm: imperial ? 82 * MM_PER_INCH : 2100,
            sillMm: 0,
            count: 1,
          },
          {
            widthMm: imperial ? 48 * MM_PER_INCH : 1200,
            heightMm: imperial ? 48 * MM_PER_INCH : 1200,
            sillMm: imperial ? 36 * MM_PER_INCH : 900,
            count: 2,
          },
        ],
      },
      {
        name: "Side wall",
        lengthMm: imperial ? 30 * MM_PER_FOOT : 9000,
        heightMm: wallHeight,
        role: "loadbearing",
        quantity: 2,
        openings: [
          {
            widthMm: imperial ? 48 * MM_PER_INCH : 1200,
            heightMm: imperial ? 48 * MM_PER_INCH : 1200,
            sillMm: imperial ? 36 * MM_PER_INCH : 900,
            count: 1,
          },
        ],
      },
      {
        name: "Back wall",
        lengthMm: imperial ? 40 * MM_PER_FOOT : 12000,
        heightMm: wallHeight,
        role: "loadbearing",
        quantity: 1,
        openings: [],
      },
      {
        name: "Internal partition",
        lengthMm: imperial ? 30 * MM_PER_FOOT : 9000,
        heightMm: wallHeight,
        role: "partition",
        quantity: 1,
        openings: [
          {
            widthMm: imperial ? 32 * MM_PER_INCH : 800,
            heightMm: imperial ? 82 * MM_PER_INCH : 2100,
            sillMm: 0,
            count: 2,
          },
        ],
      },
    ],
    sheathingFaces: 1,
    boardWidthMm: m.boardWidthMm,
    boardHeightMm: m.boardHeightMm,
    boardWastePct: 10,
    floor: {
      enabled: false,
      joistLengthMm: imperial ? 14 * MM_PER_FOOT : 4200,
      floorWidthMm: imperial ? 40 * MM_PER_FOOT : 12000,
      spacingMm: m.family === "north_america" ? Math.round(inch(16)) : 400,
      joistProfileId:
        m.family === "north_america" ? "800S162-54" : lib.joists[0].id,
      rimProfileId:
        m.family === "north_america"
          ? "800T125-54"
          : lib.tracks[lib.tracks.length - 2].id,
      webStiffeners: true,
      blockingIntervalMm: imperial ? 12 * MM_PER_FOOT : 3600,
      subfloor: true,
    },
    roof: {
      enabled: false,
      spanMm: imperial ? 30 * MM_PER_FOOT : 9000,
      lengthMm: imperial ? 40 * MM_PER_FOOT : 12000,
      pitchDeg: 25,
      overhangMm: imperial ? 18 * MM_PER_INCH : 450,
      spacingMm: m.family === "north_america" ? Math.round(inch(24)) : 600,
      rafterProfileId:
        m.family === "north_america" ? "800S162-54" : lib.joists[0].id,
      ceilingJoists: true,
    },
    fastening: {
      screwsPerMemberEnd: 2,
      boardEdgeSpacingMm: imperial ? inch(6) : 150,
      boardFieldSpacingMm: imperial ? inch(12) : 300,
      anchorSpacingMm: imperial ? 4 * MM_PER_FOOT : 1200,
      anchorEndDistanceMm: imperial ? inch(12) : 300,
    },
    supply: m.defaultSupply,
    stockLengthMm: m.family === "north_america" ? 10 * MM_PER_FOOT : 6000,
    kerfMm: 3,
    steelAllowancePct: 0,
  };
}

// ---------------------------------------------------------------- engine

function profileLookup(input: SteelFramingInput) {
  return (id: string, label: string): SteelProfile => {
    const p = input.customProfiles?.find((c) => c.id === id) ?? findProfile(id);
    if (!p) throw new Error(`${label}: unknown profile "${id}".`);
    validateProfile(p);
    return p;
  };
}

export function calculateSteelFraming(
  input: SteelFramingInput,
): SteelFramingResult {
  const market = framingMarketProfile(input.marketCode);
  const getProfile = profileLookup(input);
  const warnings: string[] = [];
  const assumptions: string[] = [];
  const members: MemberLine[] = [];
  const s = input.studSpacingMm;
  const f = input.fastening;

  positive(s, "Stud spacing");
  positive(input.bridgingIntervalMm, "Bridging interval");
  nonNegative(input.openingTrackExtensionMm, "Opening track extension");
  wholeCount(input.corners, "Corners");
  wholeCount(input.junctions, "Wall junctions");
  wholeCount(input.extraStudsPerCorner, "Extra studs per corner");
  wholeCount(input.extraStudsPerJunction, "Extra studs per junction");
  positive(f.screwsPerMemberEnd, "Screws per member end");
  positive(f.boardEdgeSpacingMm, "Board edge screw spacing");
  positive(f.boardFieldSpacingMm, "Board field screw spacing");
  positive(f.anchorSpacingMm, "Anchor spacing");
  nonNegative(f.anchorEndDistanceMm, "Anchor end distance");
  nonNegative(input.boardWastePct, "Board allowance");
  nonNegative(input.steelAllowancePct, "Steel allowance");
  nonNegative(input.kerfMm, "Kerf");
  if (input.supply === "stock") positive(input.stockLengthMm, "Stock length");
  if (s > 610)
    warnings.push(
      `Stud spacing of ${Math.round(s)} mm is wider than the usual 600 mm (24 in) maximum for board fixing. Confirm it with the board and framing manufacturers.`,
    );

  const stud = getProfile(input.studProfileId, "Stud");
  const track = getProfile(input.trackProfileId, "Track");
  const header = getProfile(input.headerProfileId, "Header");
  if (track.shape !== "track")
    warnings.push(
      `${track.label} is not a track profile; studs need an unlipped track to seat in.`,
    );
  if (track.webMm < stud.webMm)
    warnings.push(
      `Track web ${track.webMm} mm is narrower than the stud web ${stud.webMm} mm. Studs will not seat in this track.`,
    );
  const strap: SteelProfile = {
    id: `STRAP-${market.family === "north_america" ? "1.5in" : "40"}-${stud.bmtMm}`,
    label:
      market.family === "north_america"
        ? `Flat strap 1-1/2" x ${stud.bmtMm} mm`
        : `Flat strap 40 x ${stud.bmtMm} mm`,
    shape: "flat_strap",
    webMm: market.family === "north_america" ? inch(1.5) : 40,
    flangeMm: 0,
    lipMm: 0,
    bmtMm: stud.bmtMm,
    coatingGm2: stud.coatingGm2,
    coating: stud.coating,
  };
  const channel: SteelProfile = {
    id: market.family === "north_america" ? "150U50-54" : "CH38x12-1.5",
    label:
      market.family === "north_america"
        ? `Cold-rolled channel 1-1/2" x 1/2" (54 mil)`
        : "Cold-rolled channel 38 x 12 x 1.5 mm",
    shape: "channel",
    webMm: market.family === "north_america" ? inch(1.5) : 38,
    flangeMm: market.family === "north_america" ? inch(0.5) : 12,
    lipMm: 0,
    bmtMm: market.family === "north_america" ? 1.438 : 1.5,
    coatingGm2: stud.coatingGm2,
    coating: stud.coating,
  };
  const extraProfiles = new Map<string, SteelProfile>();

  let wallLengthMm = 0;
  let grossWallAreaMm2 = 0;
  let openingAreaMm2 = 0;
  let framingScrews = 0;
  let anchors = 0;
  let bridgingClips = 0;

  const add = (line: MemberLine) => {
    if (line.pieces <= 0 || line.cutLengthMm <= 0) return;
    members.push({
      ...line,
      cutLengthMm: Math.floor(line.cutLengthMm),
    });
  };

  if (input.walls.length === 0 && !input.floor.enabled && !input.roof.enabled)
    throw new Error("Add at least one wall, a floor or a roof.");

  input.walls.forEach((w, wi) => {
    const name = w.name?.trim() || `Wall ${wi + 1}`;
    positive(w.lengthMm, `${name} length`);
    positive(w.heightMm, `${name} height`);
    wholeCount(w.quantity, `${name} quantity`);
    if (w.quantity === 0) return;
    const q = w.quantity;
    const L = w.lengthMm;
    const H = w.heightMm;
    const tTrack = track.bmtMm;
    const studLen = H - 2 * tTrack;
    if (studLen <= 0) throw new Error(`${name} is too short for the track.`);
    wallLengthMm += L * q;
    grossWallAreaMm2 += L * H * q;
    const loadbearing = w.role === "loadbearing";

    let displaced = 0;
    let kings = 0;
    let jacks = 0;
    let doorWidth = 0;
    let openingWidthTotal = 0;
    let doorSegments = 0;
    w.openings.forEach((o, oi) => {
      const oname = `${name} opening ${oi + 1}`;
      positive(o.widthMm, `${oname} width`);
      positive(o.heightMm, `${oname} height`);
      nonNegative(o.sillMm, `${oname} sill`);
      wholeCount(o.count, `${oname} count`);
      if (o.count === 0) return;
      const n = o.count;
      openingWidthTotal += o.widthMm * n;
      openingAreaMm2 += o.widthMm * o.heightMm * n * q;
      const top = o.sillMm + o.heightMm;
      const inside = studsDisplacedByOpening(o.widthMm, s, L);
      displaced += inside * n;
      kings += 2 * n;
      if (o.sillMm === 0) {
        doorWidth += o.widthMm * n;
        doorSegments += n;
      }

      if (loadbearing) {
        jacks += 2 * n;
        const jackLen = top - tTrack;
        add({
          role: "jack_stud",
          label: `Jack studs, ${oname}`,
          profileId: stud.id,
          pieces: 2 * n * q,
          cutLengthMm: jackLen,
          spliceable: false,
          source: `2 per opening, from the bottom track to the underside of the header: ${Math.round(top)} - ${tTrack} mm`,
        });
        const headerLen = o.widthMm + 2 * stud.flangeMm;
        const cCount = 2;
        add({
          role: "header_c",
          label: `Header C-sections, ${oname}`,
          profileId: header.id,
          pieces: cCount * n * q,
          cutLengthMm: headerLen,
          spliceable: false,
          source: `${input.headerType === "box" ? "Box" : "Back-to-back"} header, 2 C-sections at opening width plus a jack flange each side: ${Math.round(o.widthMm)} + 2 x ${stud.flangeMm} mm`,
        });
        let headerTrackProfile = track;
        if (input.headerType === "box") {
          headerTrackProfile =
            [...PROFILE_LIBRARY[market.family].tracks]
              .filter((t) => t.webMm >= header.webMm)
              .sort(
                (a, b) =>
                  a.webMm - b.webMm ||
                  Math.abs(a.bmtMm - header.bmtMm) -
                    Math.abs(b.bmtMm - header.bmtMm),
              )[0] ?? track;
          if (headerTrackProfile.webMm < header.webMm)
            warnings.push(
              `No track in the library is deep enough to box the ${header.label} header; choose a custom track.`,
            );
          extraProfiles.set(headerTrackProfile.id, headerTrackProfile);
          add({
            role: "header_track",
            label: `Header tracks, ${oname}`,
            profileId: headerTrackProfile.id,
            pieces: 2 * n * q,
            cutLengthMm: headerLen,
            spliceable: false,
            source:
              "Box header: one track top and one bottom closing the two C-sections",
          });
        }
        framingScrews +=
          n *
          q *
          2 *
          (Math.ceil(round(headerLen / 300, 6)) + 1) *
          (input.headerType === "box" ? 2 : 1);
        const above = H - tTrack - top - header.webMm;
        if (above > 0) {
          add({
            role: "cripple_above",
            label: `Cripple studs above header, ${oname}`,
            profileId: stud.id,
            pieces: inside * n * q,
            cutLengthMm: above,
            spliceable: false,
            source: `${inside} per opening on the stud layout: ${Math.round(H)} - ${tTrack} - ${Math.round(top)} - ${header.webMm} mm header`,
          });
          framingScrews += inside * n * q * 2 * f.screwsPerMemberEnd;
        } else if (above < -1e-6) {
          warnings.push(
            `${oname}: the opening top (${Math.round(top)} mm) plus the ${header.webMm} mm header is taller than the wall. Lower the opening or use a shallower header.`,
          );
        }
      } else {
        const headLen = o.widthMm + 2 * input.openingTrackExtensionMm;
        add({
          role: "head_track",
          label: `Head track, ${oname}`,
          profileId: track.id,
          pieces: n * q,
          cutLengthMm: headLen,
          spliceable: false,
          source: `Non-structural opening, track at width plus ${input.openingTrackExtensionMm} mm each side`,
        });
        const above = H - tTrack - top - tTrack;
        if (above > 0) {
          add({
            role: "cripple_above",
            label: `Cripple studs above head track, ${oname}`,
            profileId: stud.id,
            pieces: inside * n * q,
            cutLengthMm: above,
            spliceable: false,
            source: `${inside} per opening on the stud layout`,
          });
          framingScrews += inside * n * q * 2 * f.screwsPerMemberEnd;
        } else if (above < -1e-6) {
          warnings.push(`${oname}: the opening is taller than the wall.`);
        }
      }

      if (o.sillMm > 0) {
        add({
          role: "sill_track",
          label: `Sill track, ${oname}`,
          profileId: track.id,
          pieces: n * q,
          cutLengthMm: o.widthMm + 2 * input.openingTrackExtensionMm,
          spliceable: false,
          source: `Track at width plus ${input.openingTrackExtensionMm} mm each side`,
        });
        const below = o.sillMm - tTrack - tTrack;
        if (below > 0) {
          add({
            role: "cripple_below",
            label: `Cripple studs below sill, ${oname}`,
            profileId: stud.id,
            pieces: inside * n * q,
            cutLengthMm: below,
            spliceable: false,
            source: `${inside} per opening on the stud layout: ${Math.round(o.sillMm)} - 2 x ${tTrack} mm`,
          });
          framingScrews += inside * n * q * 2 * f.screwsPerMemberEnd;
        }
      }
      if (top > H + 1e-6)
        warnings.push(`${oname}: the opening top is above the wall height.`);
    });

    if (openingWidthTotal > L + 1e-6)
      throw new Error(
        `${name}: the openings add up to ${Math.round(openingWidthTotal)} mm, wider than the ${Math.round(L)} mm wall.`,
      );
    // Each opening needs room for a king and jack each side.
    const jambRoom = (kings + jacks) * stud.flangeMm;
    if (openingWidthTotal + jambRoom > L + 1e-6)
      warnings.push(
        `${name}: there is not enough wall between openings for the jamb studs.`,
      );

    const common = Math.max(0, commonStudsForRun(L, s) - displaced);
    add({
      role: "common_stud",
      label: `Common studs, ${name}`,
      profileId: stud.id,
      pieces: common * q,
      cutLengthMm: studLen,
      spliceable: false,
      source: `ceil(${Math.round(L)} / ${Math.round(s)}) + 1 = ${commonStudsForRun(L, s)} on the layout, less ${displaced} inside openings. Length ${Math.round(H)} - 2 x ${tTrack} mm track`,
    });
    add({
      role: "king_stud",
      label: `King studs, ${name}`,
      profileId: stud.id,
      pieces: kings * q,
      cutLengthMm: studLen,
      spliceable: false,
      source: "One full-height stud each side of every opening",
    });
    framingScrews += (common + kings + jacks) * q * 2 * f.screwsPerMemberEnd;

    add({
      role: "top_track",
      label: `Top track, ${name}`,
      profileId: track.id,
      pieces: q,
      cutLengthMm: L,
      spliceable: true,
      source: "Full length of the run",
    });
    const bottomLen = L - doorWidth;
    add({
      role: "bottom_track",
      label: `Bottom track, ${name}`,
      profileId: track.id,
      pieces: q,
      cutLengthMm: bottomLen,
      spliceable: true,
      source:
        doorWidth > 0
          ? `Run length less ${Math.round(doorWidth)} mm cut out at door openings`
          : "Full length of the run",
    });
    const segments = 1 + doorSegments;
    const segLen = bottomLen / segments;
    anchors +=
      anchorsForSegment(segLen, f.anchorSpacingMm, f.anchorEndDistanceMm) *
      segments *
      q;

    const rows = Math.max(
      0,
      Math.ceil(round(H / input.bridgingIntervalMm, 6)) - 1,
    );
    if (rows > 0) {
      const studsInRun = common + kings;
      if (input.bridgingMethod === "strap_and_blocking") {
        extraProfiles.set(strap.id, strap);
        add({
          role: "bridging_strap",
          label: `Flat strap bridging, ${name}`,
          profileId: strap.id,
          pieces: 2 * rows * q,
          cutLengthMm: L,
          spliceable: true,
          source: `${rows} row(s) at ${Math.round(input.bridgingIntervalMm)} mm, strap on both flanges`,
        });
        const blocksPerRow = 2 + Math.max(0, Math.floor(L / 3600 - 1e-9));
        add({
          role: "bridging_block",
          label: `Solid blocking at strap rows, ${name}`,
          profileId: stud.id,
          pieces: blocksPerRow * rows * q,
          cutLengthMm: Math.max(0, s - stud.flangeMm),
          spliceable: false,
          source:
            "At each end of every strap row and at no more than 3.6 m (12 ft) between",
        });
        framingScrews += (studsInRun * 2 * rows + blocksPerRow * rows * 4) * q;
      } else {
        extraProfiles.set(channel.id, channel);
        add({
          role: "bridging_channel",
          label: `Channel bridging through punchouts, ${name}`,
          profileId: channel.id,
          pieces: rows * q,
          cutLengthMm: L,
          spliceable: true,
          source: `${rows} row(s) at ${Math.round(input.bridgingIntervalMm)} mm`,
        });
        bridgingClips += studsInRun * rows * q;
        framingScrews += studsInRun * rows * q * 2;
      }
    }
  });

  if (input.corners * input.extraStudsPerCorner > 0) {
    const tallest = Math.max(0, ...input.walls.map((w) => w.heightMm));
    add({
      role: "corner_stud",
      label: "Extra corner studs",
      profileId: stud.id,
      pieces: input.corners * input.extraStudsPerCorner,
      cutLengthMm: tallest - 2 * track.bmtMm,
      spliceable: false,
      source: `${input.corners} corners x ${input.extraStudsPerCorner}, at the tallest wall`,
    });
    framingScrews +=
      input.corners * input.extraStudsPerCorner * 2 * f.screwsPerMemberEnd;
  }
  if (input.junctions * input.extraStudsPerJunction > 0) {
    const tallest = Math.max(0, ...input.walls.map((w) => w.heightMm));
    add({
      role: "junction_stud",
      label: "Backing studs at wall junctions",
      profileId: stud.id,
      pieces: input.junctions * input.extraStudsPerJunction,
      cutLengthMm: tallest - 2 * track.bmtMm,
      spliceable: false,
      source: `${input.junctions} junctions x ${input.extraStudsPerJunction}`,
    });
    framingScrews +=
      input.junctions * input.extraStudsPerJunction * 2 * f.screwsPerMemberEnd;
  }

  // Boards on walls
  const netWallAreaMm2 = Math.max(0, grossWallAreaMm2 - openingAreaMm2);
  let boards = 0;
  let boardScrews = 0;
  let boardAreaM2 = 0;
  if (input.sheathingFaces > 0 && netWallAreaMm2 > 0) {
    positive(input.boardWidthMm, "Board width");
    positive(input.boardHeightMm, "Board height");
    const boardArea = input.boardWidthMm * input.boardHeightMm;
    boardAreaM2 = (netWallAreaMm2 * input.sheathingFaces) / 1e6;
    boards = Math.ceil(
      round(
        (netWallAreaMm2 *
          input.sheathingFaces *
          (1 + input.boardWastePct / 100)) /
          boardArea,
        6,
      ),
    );
    boardScrews =
      boards *
      screwsPerBoard(
        input.boardWidthMm,
        input.boardHeightMm,
        s,
        f.boardEdgeSpacingMm,
        f.boardFieldSpacingMm,
      );
  }

  // Floor
  let subfloorSheets = 0;
  if (input.floor.enabled) {
    const fl = input.floor;
    positive(fl.joistLengthMm, "Joist length");
    positive(fl.floorWidthMm, "Floor width");
    positive(fl.spacingMm, "Joist spacing");
    positive(fl.blockingIntervalMm, "Floor blocking interval");
    const joist = getProfile(fl.joistProfileId, "Joist");
    const rim = getProfile(fl.rimProfileId, "Rim track");
    extraProfiles.set(joist.id, joist);
    extraProfiles.set(rim.id, rim);
    if (rim.webMm < joist.webMm)
      warnings.push(
        `Rim track web ${rim.webMm} mm is shallower than the ${joist.webMm} mm joist.`,
      );
    const joists = commonStudsForRun(fl.floorWidthMm, fl.spacingMm);
    add({
      role: "floor_joist",
      label: "Floor joists",
      profileId: joist.id,
      pieces: joists,
      cutLengthMm: fl.joistLengthMm - 2 * rim.bmtMm,
      spliceable: false,
      source: `ceil(${Math.round(fl.floorWidthMm)} / ${Math.round(fl.spacingMm)}) + 1, between rim tracks`,
    });
    add({
      role: "rim_track",
      label: "Rim track at joist ends",
      profileId: rim.id,
      pieces: 2,
      cutLengthMm: fl.floorWidthMm,
      spliceable: true,
      source: "Both ends of the joists, the full floor width",
    });
    framingScrews += joists * 2 * f.screwsPerMemberEnd;
    if (fl.webStiffeners) {
      add({
        role: "web_stiffener",
        label: "Web stiffeners at joist bearings",
        profileId: stud.id,
        pieces: joists * 2,
        cutLengthMm: joist.webMm - 2 * rim.bmtMm - 3,
        spliceable: false,
        source:
          "One at each bearing end, stud offcut cut to the joist web less a 3 mm clearance",
      });
      framingScrews += joists * 2 * 4;
    }
    const rows = Math.max(
      0,
      Math.ceil(round(fl.joistLengthMm / fl.blockingIntervalMm, 6)) - 1,
    );
    if (rows > 0) {
      add({
        role: "floor_blocking",
        label: "Floor blocking between joists",
        profileId: rim.id,
        pieces: (joists - 1) * rows,
        cutLengthMm: fl.spacingMm - joist.flangeMm,
        spliceable: false,
        source: `${rows} row(s), one block in every joist bay`,
      });
      framingScrews += (joists - 1) * rows * 4;
    }
    if (fl.subfloor) {
      const area = fl.joistLengthMm * fl.floorWidthMm;
      subfloorSheets = Math.ceil(
        round(
          (area * (1 + input.boardWastePct / 100)) /
            (input.boardWidthMm * input.boardHeightMm),
          6,
        ),
      );
      boardScrews +=
        subfloorSheets *
        screwsPerBoard(
          input.boardWidthMm,
          input.boardHeightMm,
          fl.spacingMm,
          f.boardEdgeSpacingMm,
          f.boardFieldSpacingMm,
        );
    }
    const spanRatio = fl.joistLengthMm / joist.webMm;
    if (spanRatio > 24)
      warnings.push(
        `Floor joist length is ${round(spanRatio, 1)} times the joist depth. Check the span against the manufacturer's span table or an engineer's design.`,
      );
  }

  // Roof
  if (input.roof.enabled) {
    const r = input.roof;
    positive(r.spanMm, "Roof span");
    positive(r.lengthMm, "Roof length");
    positive(r.spacingMm, "Rafter spacing");
    nonNegative(r.overhangMm, "Overhang");
    if (!(r.pitchDeg > 0 && r.pitchDeg < 75))
      throw new Error("Roof pitch must be between 0 and 75 degrees.");
    const rafter = getProfile(r.rafterProfileId, "Rafter");
    extraProfiles.set(rafter.id, rafter);
    const rad = (r.pitchDeg * Math.PI) / 180;
    const rafterLen = (r.spanMm / 2 + r.overhangMm) / Math.cos(rad);
    const perSide = commonStudsForRun(r.lengthMm, r.spacingMm);
    add({
      role: "rafter",
      label: "Rafters",
      profileId: rafter.id,
      pieces: perSide * 2,
      cutLengthMm: rafterLen,
      spliceable: false,
      source: `(${Math.round(r.spanMm)} / 2 + ${Math.round(r.overhangMm)}) / cos ${r.pitchDeg} deg, ${perSide} per side`,
    });
    add({
      role: "ridge_member",
      label: "Ridge member (C-section pair)",
      profileId: rafter.id,
      pieces: 2,
      cutLengthMm: r.lengthMm,
      spliceable: true,
      source: "Two C-sections the full building length",
    });
    framingScrews += perSide * 2 * 2 * f.screwsPerMemberEnd;
    if (r.ceilingJoists) {
      add({
        role: "ceiling_joist",
        label: "Ceiling joists (rafter ties)",
        profileId: rafter.id,
        pieces: perSide,
        cutLengthMm: r.spanMm,
        spliceable: false,
        source: "One per rafter pair across the span",
      });
      framingScrews += perSide * 2 * f.screwsPerMemberEnd;
    }
    const halfSpan = rafterLen;
    if (halfSpan / rafter.webMm > 24)
      warnings.push(
        `Rafter length is ${round(halfSpan / rafter.webMm, 1)} times the rafter depth. Check it against a span table or an engineer's design; trusses may be needed.`,
      );
  }

  // Totals by profile
  const profileMap = new Map<string, SteelProfile>();
  for (const p of [stud, track, header, ...extraProfiles.values()])
    profileMap.set(p.id, p);
  const byProfile: ProfileTotal[] = [];
  const grouped = new Map<string, MemberLine[]>();
  for (const m of members) {
    const list = grouped.get(m.profileId) ?? [];
    list.push(m);
    grouped.set(m.profileId, list);
  }
  for (const [id, lines] of grouped) {
    const profile = profileMap.get(id)!;
    const mass = sectionMass(profile);
    const pieces = lines.reduce((a, l) => a + l.pieces, 0);
    const totalMm = lines.reduce((a, l) => a + l.pieces * l.cutLengthMm, 0);
    let stockBars: number | null = null;
    let offcutPct: number | null = null;
    if (input.supply === "stock") {
      const cuts: number[] = [];
      for (const l of lines) {
        for (let i = 0; i < l.pieces; i++) {
          if (l.spliceable && l.cutLengthMm > input.stockLengthMm) {
            let left = l.cutLengthMm;
            while (left > input.stockLengthMm) {
              cuts.push(input.stockLengthMm);
              left -= input.stockLengthMm;
            }
            if (left > 0) cuts.push(left);
          } else {
            cuts.push(l.cutLengthMm);
          }
        }
      }
      const tooLong = lines.filter(
        (l) => !l.spliceable && l.cutLengthMm > input.stockLengthMm,
      );
      if (tooLong.length > 0) {
        warnings.push(
          `${tooLong.map((l) => l.label).join(", ")} ${tooLong.length === 1 ? "is" : "are"} longer than the ${Math.round(input.stockLengthMm)} mm stock length. Order longer stock or have them roll-formed to length; they are counted as one bar each.`,
        );
      }
      const fitting = cuts.filter((c) => c <= input.stockLengthMm + 1e-6);
      const nest = nestIntoStock(fitting, input.stockLengthMm, input.kerfMm);
      const overlong = cuts.length - fitting.length;
      stockBars = nest.bars + overlong;
      offcutPct = nest.offcutPct;
    }
    byProfile.push({
      profile,
      pieces,
      totalLengthM: round(totalMm / 1000, 3),
      kgPerM: round(mass.totalKgPerM, 4),
      massKg: round((totalMm / 1000) * mass.totalKgPerM, 2),
      stockBars,
      offcutPct,
    });
  }
  byProfile.sort(
    (a, b) => b.massKg - a.massKg || a.profile.id.localeCompare(b.profile.id),
  );

  const steelLengthM = round(
    byProfile.reduce((a, p) => a + p.totalLengthM, 0),
    3,
  );
  const steelMassKg = round(
    byProfile.reduce((a, p) => a + p.massKg, 0),
    2,
  );
  const steelMassWithAllowanceKg = round(
    steelMassKg * (1 + input.steelAllowancePct / 100),
    2,
  );

  // Cost, only from user rates
  const rates = input.rates ?? {};
  const has = (v: number | undefined): v is number =>
    typeof v === "number" && Number.isFinite(v) && v > 0;
  const totalScrews = framingScrews + boardScrews;
  const cost = {
    steel: has(rates.steelPerTonne)
      ? round((steelMassWithAllowanceKg / 1000) * rates.steelPerTonne, 2)
      : null,
    screws: has(rates.screwsPerThousand)
      ? round((totalScrews / 1000) * rates.screwsPerThousand, 2)
      : null,
    anchors: has(rates.anchorEach)
      ? round(anchors * rates.anchorEach, 2)
      : null,
    boards: has(rates.boardEach)
      ? round((boards + subfloorSheets) * rates.boardEach, 2)
      : null,
    total: null as number | null,
  };
  const parts = [cost.steel, cost.screws, cost.anchors, cost.boards].filter(
    (v): v is number => v !== null,
  );
  cost.total =
    parts.length > 0
      ? round(
          parts.reduce((a, v) => a + v, 0),
          2,
        )
      : null;

  assumptions.push(
    `Studs at ${Math.round(s)} mm centres from one end of every run with a stud at the far end; layout positions inside an opening are removed.`,
    "Stud length is the frame height less two track thicknesses. Your fabricator sets the final cut tolerance.",
    "Every opening gets a full-height king stud each side. Load-bearing openings add a jack stud each side and a header of two C-sections; partition openings get a head track.",
    `Bridging rows at ${Math.round(input.bridgingIntervalMm)} mm. This is a common layout, not a design value: the engineer or manufacturer sets the interval.`,
    `Bottom track anchors within ${Math.round(f.anchorEndDistanceMm)} mm of each end and at no more than ${Math.round(f.anchorSpacingMm)} mm between, with the track cut out at doors. Door positions are not entered, so the track either side of doors is treated as equal segments. Hold-downs and shear wall anchorage are an engineer's design and are not counted.`,
    `${f.screwsPerMemberEnd} screws at each stud end. Board screws at ${Math.round(f.boardEdgeSpacingMm)} mm at sheet edges and ${Math.round(f.boardFieldSpacingMm)} mm in the field.`,
    `Board offcut allowance ${input.boardWastePct}%. Steel is counted as cut pieces${input.supply === "stock" ? `, nested into ${Math.round(input.stockLengthMm)} mm stock with a ${input.kerfMm} mm kerf` : ", roll-formed to length"}, plus a ${input.steelAllowancePct}% site allowance.`,
    "Mass is the gross square-corner centreline section at 7,850 kg/m3 plus the metallic coating. Manufacturer tables with corner radii can differ by a few percent.",
    "Nothing is priced unless you enter a rate.",
  );
  if (!market.referencesMaintained) warnings.push(market.note);

  return {
    market,
    members,
    byProfile,
    totals: {
      steelLengthM,
      steelMassKg,
      steelMassWithAllowanceKg,
      steelMassLb: round(steelMassWithAllowanceKg / KG_PER_LB, 1),
      framingScrews,
      boardScrews,
      anchors,
      bridgingClips,
      boards,
      boardAreaM2: round(boardAreaM2, 2),
      netWallAreaM2: round(netWallAreaMm2 / 1e6, 2),
      grossWallAreaM2: round(grossWallAreaMm2 / 1e6, 2),
      subfloorSheets,
      wallLengthM: round(wallLengthMm / 1000, 3),
    },
    cost,
    assumptions,
    warnings,
  };
}

/** CSV of the member schedule and totals, for a fabricator or a bill. */
export function steelFramingCsv(result: SteelFramingResult): string {
  const esc = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows: (string | number)[][] = [
    [
      "Member",
      "Profile",
      "Pieces",
      "Cut length (mm)",
      "Total length (m)",
      "Basis",
    ],
    ...result.members.map((m) => [
      m.label,
      m.profileId,
      m.pieces,
      m.cutLengthMm,
      round((m.pieces * m.cutLengthMm) / 1000, 3),
      m.source,
    ]),
    [],
    [
      "Profile",
      "Coating",
      "Pieces",
      "Total length (m)",
      "kg/m",
      "Mass (kg)",
      "Stock bars",
      "Offcut %",
    ],
    ...result.byProfile.map((p) => [
      p.profile.label,
      p.profile.coating,
      p.pieces,
      p.totalLengthM,
      p.kgPerM,
      p.massKg,
      p.stockBars ?? "",
      p.offcutPct ?? "",
    ]),
    [],
    ["Steel mass incl. allowance (kg)", result.totals.steelMassWithAllowanceKg],
    ["Framing screws", result.totals.framingScrews],
    ["Board screws", result.totals.boardScrews],
    ["Anchors", result.totals.anchors],
    ["Bridging clips", result.totals.bridgingClips],
    ["Wall boards", result.totals.boards],
    ["Subfloor sheets", result.totals.subfloorSheets],
  ];
  return rows.map((r) => r.map(esc).join(",")).join("\n");
}
