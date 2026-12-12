import { ceilCount } from "@/lib/engineering/rounding";
/**
 * FRELUX Drywall & Stud Partitioning Engine
 * Deterministic panel, framing, fastener, jointing, and insulation takeoff.
 */

export interface DrywallOpening {
  id: string;
  widthM: number;
  heightM: number;
  quantity: number;
}

export interface DrywallCalculationInput {
  marketCode: string;
  wallLengthM?: number;
  wallHeightM?: number;
  /** Optional total gross face area when length/height are not available. */
  wallAreaM2?: number;
  /**
   * Suspended ceiling boarded and framed on the same visit. A ceiling is one
   * face of board over furring channels, so it is its own input rather than
   * another wall: a partition run and a ceiling area are different takeoffs.
   */
  ceilingAreaM2?: number;
  /** Furring channel spacing for the ceiling, typically 400 mm or 600 mm. */
  channelSpacingMm?: number;
  /** Stock length the local trade buys furring channel in. */
  channelStockLengthM?: number;
  wallCount?: number;
  openings?: DrywallOpening[];
  boardWidthMm?: number;
  boardLengthMm?: number;
  boardLayers?: number;
  boardSides?: 1 | 2;
  studSpacingMm?: number;
  trackStockLengthM?: number;
  wastePercent?: number;
  insulation?: boolean;
  insulationWastePercent?: number;
}

export interface DrywallCalculationResult {
  marketCode: string;
  grossWallAreaM2: number;
  openingsAreaM2: number;
  netWallAreaM2: number;
  boardAreaM2: number;
  ceilingAreaM2: number;
  ceilingChannelLinearMeters: number;
  ceilingChannelPieces: number;
  channelSpacingMm: number;
  boardSizeMm: { width: number; length: number };
  boardSheets: number;
  boardWastePercent: number;
  studSpacingMm: number;
  studCount: number;
  /**
   * Studs the openings need: two jambs each and one header over the widest
   * opening on a run. Counted separately so a caller can show why the framing
   * rose when a door was added.
   */
  openingStudCount: number;
  trackLinearMeters: number;
  trackStockLengthM: number;
  trackStockPieces: number;
  drywallScrews: number;
  jointTapeLinearMeters: number;
  jointCompoundKg: number;
  insulationAreaM2: number;
  marketNotes: string;
}

export interface DrywallMarketProfile {
  boardWidthMm: number;
  boardLengthMm: number;
  studSpacingMm: number;
  trackStockLengthM: number;
  screwDensityPerM2: number;
  jointCompoundKgPerM2: number;
  tapeMetersPerM2: number;
}

/**
 * Screws per square metre of board, one figure for every market.
 *
 * The profiles carried 32 per m2 for the imperial markets and 20 for the metric
 * ones, against published guidance of about one screw per square foot, which is
 * 10.8 per m2 and roughly 35 per 1.2 x 2.4 m sheet. Put another way: studs at
 * 400 mm with fixings at 300 mm down each stud give 2.5 x 3.33 = 8.3 fixings per
 * m2 along the studs, and fixings staggered between studs take a 4 x 8 ft sheet
 * to the 30 to 40 that installers actually use. The 32 per m2 figure was a
 * per-sheet count read as an area density, so a US project ordered about three
 * times the screws it needed.
 */
export const DRYWALL_SCREW_DENSITY_PER_M2 = 12;

/** Verified common board sizes / framing conventions are configurable; market profile is a starting default. */
export const DRYWALL_MARKET_PROFILES: Record<string, DrywallMarketProfile> = {
  NG: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  US: {
    boardWidthMm: 1219,
    boardLengthMm: 2438,
    studSpacingMm: 406,
    trackStockLengthM: 3.05,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.65,
    tapeMetersPerM2: 1.5,
  },
  GB: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 400,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  CA: {
    boardWidthMm: 1219,
    boardLengthMm: 2438,
    studSpacingMm: 406,
    trackStockLengthM: 3.05,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.65,
    tapeMetersPerM2: 1.5,
  },
  AU: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 450,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  NZ: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 450,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  DE: {
    boardWidthMm: 1250,
    boardLengthMm: 2500,
    studSpacingMm: 625,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.5,
    tapeMetersPerM2: 1.3,
  },
  FR: {
    boardWidthMm: 1200,
    boardLengthMm: 2500,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.5,
    tapeMetersPerM2: 1.3,
  },
  IT: {
    boardWidthMm: 1200,
    boardLengthMm: 2500,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.5,
    tapeMetersPerM2: 1.3,
  },
  ES: {
    boardWidthMm: 1200,
    boardLengthMm: 2500,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.5,
    tapeMetersPerM2: 1.3,
  },
  NL: {
    boardWidthMm: 1200,
    boardLengthMm: 2600,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.5,
    tapeMetersPerM2: 1.3,
  },
  PL: {
    boardWidthMm: 1200,
    boardLengthMm: 2600,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.5,
    tapeMetersPerM2: 1.3,
  },
  SE: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 450,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.5,
    tapeMetersPerM2: 1.3,
  },
  CH: {
    boardWidthMm: 1200,
    boardLengthMm: 2500,
    studSpacingMm: 625,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.5,
    tapeMetersPerM2: 1.3,
  },
  IN: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  ZA: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  KE: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  GH: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  TZ: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  CI: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  ET: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  EG: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  SA: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  AE: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  TR: {
    boardWidthMm: 1200,
    boardLengthMm: 2500,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.5,
    tapeMetersPerM2: 1.3,
  },
  JP: {
    boardWidthMm: 910,
    boardLengthMm: 1820,
    studSpacingMm: 455,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  KR: {
    boardWidthMm: 900,
    boardLengthMm: 1800,
    studSpacingMm: 450,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  CN: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  ID: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  BR: {
    boardWidthMm: 1200,
    boardLengthMm: 1800,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
  MX: {
    boardWidthMm: 1220,
    boardLengthMm: 2440,
    studSpacingMm: 406,
    trackStockLengthM: 3.05,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.65,
    tapeMetersPerM2: 1.5,
  },
  SG: {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  },
};

export function calculateDrywallTakeoff(
  input: DrywallCalculationInput,
): DrywallCalculationResult {
  const marketCode = (input.marketCode || "UNSPECIFIED").toUpperCase();
  const profile = DRYWALL_MARKET_PROFILES[marketCode] ?? {
    boardWidthMm: 1200,
    boardLengthMm: 2400,
    studSpacingMm: 600,
    trackStockLengthM: 3,
    screwDensityPerM2: DRYWALL_SCREW_DENSITY_PER_M2,
    jointCompoundKgPerM2: 0.55,
    tapeMetersPerM2: 1.4,
  };
  const wallCount = Math.max(1, input.wallCount ?? 1);
  const wallLengthM = Math.max(0, Number(input.wallLengthM) || 0);
  const wallHeightM = Math.max(0, Number(input.wallHeightM) || 0);
  const enteredWallArea = Number(input.wallAreaM2);
  const grossWallAreaM2 =
    Number.isFinite(enteredWallArea) && enteredWallArea >= 0
      ? enteredWallArea
      : wallLengthM * wallHeightM * wallCount;

  const openingsAreaM2 = (input.openings ?? []).reduce(
    (sum, opening) =>
      sum +
      Math.max(0, Number(opening.widthM) || 0) *
        Math.max(0, Number(opening.heightM) || 0) *
        Math.max(0, Number(opening.quantity) || 0),
    0,
  );
  const netWallAreaM2 = Math.max(0, grossWallAreaM2 - openingsAreaM2);
  const boardWidthMm = input.boardWidthMm ?? profile.boardWidthMm;
  const boardLengthMm = input.boardLengthMm ?? profile.boardLengthMm;
  const boardLayers = Math.max(1, Math.floor(input.boardLayers ?? 1));
  const boardSides = input.boardSides ?? 2;
  const ceilingAreaM2 = Math.max(0, Number(input.ceilingAreaM2) || 0);
  const boardAreaM2 =
    (netWallAreaM2 * boardSides + ceilingAreaM2) * boardLayers;
  const boardSheetAreaM2 = (boardWidthMm / 1000) * (boardLengthMm / 1000);
  const boardWastePercent = Math.max(0, input.wastePercent ?? 10);
  const boardSheets =
    boardSheetAreaM2 > 0
      ? ceilCount(
          (boardAreaM2 / boardSheetAreaM2) * (1 + boardWastePercent / 100),
        )
      : 0;

  const studSpacingMm = Math.max(
    100,
    input.studSpacingMm ?? profile.studSpacingMm,
  );
  const studSpacingM = studSpacingMm / 1000;
  let studCount = 0;
  for (let wallIndex = 0; wallIndex < wallCount; wallIndex += 1) {
    const runStuds = ceilCount(wallLengthM / studSpacingM) + 1;
    studCount += runStuds;
  }
  // Opening framing. A door or window in a stud wall is not just a hole: it
  // takes a trimmer (jack) stud on each side and a header across the top, and
  // the base run count above cannot know they are there. Two jamb studs per
  // opening plus one header is the usual minimum; engineered lintels, cripples
  // and deflection heads remain outside this count and are stated as such.
  const openingCount = (input.openings ?? []).reduce(
    (total, opening) =>
      total + Math.max(0, Math.round(Number(opening.quantity) || 0)),
    0,
  );
  const openingStudCount = openingCount * 3;
  studCount += openingStudCount;

  // Tracks top + bottom for each wall.
  const trackLinearMeters =
    wallCount * wallLengthM * 2 * (1 + boardWastePercent / 100);
  const trackStockLengthM = Math.max(
    0.1,
    input.trackStockLengthM ?? profile.trackStockLengthM,
  );
  const trackStockPieces = ceilCount(trackLinearMeters / trackStockLengthM);

  // A boarded ceiling hangs on furring channels at a fixed spacing, so its
  // channel run is the area divided by that spacing, plus the same waste the
  // boards carry. Zero ceiling area means no channel line at all.
  const channelSpacingMm = Math.max(100, Number(input.channelSpacingMm) || 400);
  const ceilingChannelLinearMeters =
    ceilingAreaM2 > 0
      ? (ceilingAreaM2 / (channelSpacingMm / 1000)) *
        (1 + boardWastePercent / 100)
      : 0;
  const channelStockLengthM = Math.max(
    0.1,
    Number(input.channelStockLengthM) || profile.trackStockLengthM,
  );
  const ceilingChannelPieces = ceilCount(
    ceilingChannelLinearMeters / channelStockLengthM,
  );

  const drywallScrews = ceilCount(boardAreaM2 * profile.screwDensityPerM2);
  // Tape and compound finish the face you look at. On a double-layered wall the
  // second layer covers the first layer's joints, so the finishing quantities
  // follow the boarded faces, not every layer of board: a two-layer wall was
  // ordering twice the tape it can use.
  const finishedFaceAreaM2 = netWallAreaM2 * boardSides;
  const jointTapeLinearMeters = Number(
    (finishedFaceAreaM2 * profile.tapeMetersPerM2).toFixed(1),
  );
  const jointCompoundKg = Number(
    (finishedFaceAreaM2 * profile.jointCompoundKgPerM2).toFixed(1),
  );
  const insulationAreaM2 = input.insulation
    ? Number(
        (
          netWallAreaM2 *
          (1 + Math.max(0, input.insulationWastePercent ?? 5) / 100)
        ).toFixed(2),
      )
    : 0;

  return {
    marketCode,
    grossWallAreaM2: Number(grossWallAreaM2.toFixed(2)),
    openingsAreaM2: Number(openingsAreaM2.toFixed(2)),
    netWallAreaM2: Number(netWallAreaM2.toFixed(2)),
    boardAreaM2: Number(boardAreaM2.toFixed(2)),
    ceilingAreaM2: Number(ceilingAreaM2.toFixed(2)),
    ceilingChannelLinearMeters: Number(ceilingChannelLinearMeters.toFixed(2)),
    ceilingChannelPieces,
    channelSpacingMm,
    boardSizeMm: { width: boardWidthMm, length: boardLengthMm },
    boardSheets,
    boardWastePercent,
    studSpacingMm,
    studCount,
    openingStudCount,
    trackLinearMeters: Number(trackLinearMeters.toFixed(2)),
    trackStockLengthM,
    trackStockPieces,
    drywallScrews,
    jointTapeLinearMeters,
    jointCompoundKg,
    insulationAreaM2,
    marketNotes: `${DRYWALL_MARKET_PROFILES[marketCode] ? `Illustrative starting profile for ${marketCode}` : `No maintained profile for ${marketCode}; using generic editable dimensions`}. Not a verified national standard. Confirm product datasheets and local framing specification before procurement. Stud counts include two jamb studs and one header per opening, and exclude engineered lintels, cripple studs, bracing, services and deflection-head details. Tape and joint compound are counted once per finished face, not once per layer of board.${ceilingAreaM2 > 0 ? ` The ceiling adds ${ceilingAreaM2.toFixed(2)} m2 of board and ${ceilingChannelLinearMeters.toFixed(1)} m of furring channel at ${channelSpacingMm} mm centres.` : ""}`,
  };
}
