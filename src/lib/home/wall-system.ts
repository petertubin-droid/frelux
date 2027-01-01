/**
 * The wall the market actually builds.
 *
 * The worked sample used to build every market the same way: 9 inch sandcrete
 * blockwork, priced from a Nigerian rate. In the United States that is not a
 * wall anyone builds a two bedroom condo from, and the price book held no studs,
 * sheathing or gypsum board to build one with, so the figure was not merely
 * foreign, it was unbuildable.
 *
 * Two systems cover the markets FRELUX serves:
 *
 *   timber_frame  studs at 406 mm centres, OSB sheathing and a gypsum board
 *                 lining, priced by the piece. United States, Canada, New
 *                 Zealand.
 *   masonry       the market's own unit, taken from the masonry engine's
 *                 profile: 9 inch sandcrete in Nigeria, 8 inch CMU in the
 *                 United States, NF brick in Germany, parpaing in France,
 *                 betonblok in the Netherlands. Quantities were already native;
 *                 only the price was missing.
 *
 * Nothing here invents a quantity. The carpentry engine counts the studs, the
 * drywall engine counts the boards and the masonry engine counts the blocks, all
 * from the same wall area the schedule produced.
 */
import { calculateCarpentryFrame } from "@/lib/estimation/carpentry-frame-engine";
import { calculateDrywallTakeoff } from "@/lib/estimation/drywall-standalone-engine";
import { calculateMasonryTakeoff } from "@/lib/estimation/masonry-standalone-engine";
import {
  masonryTakeoffFromSchedule,
  type MasonryBuildingConfig,
} from "@/lib/estimation/building-schedule-takeoff";
import type { ScheduleInput } from "@/lib/takeoff/types";

export type WallSystem = "timber_frame" | "masonry";

/** Markets where a timber stud frame is the normal wall, not an alternative. */
const TIMBER_FRAME_MARKETS = new Set(["US", "CA", "NZ"]);

export function wallSystemFor(marketCode: string): WallSystem {
  return TIMBER_FRAME_MARKETS.has(marketCode.toUpperCase())
    ? "timber_frame"
    : "masonry";
}

/**
 * The bag the market sells cement in. The masonry engine already counts bags in
 * the market's own weight, so the label has to follow it or the sample prices a
 * 25 kg German bag as if it were a 50 kg Nigerian one.
 */
export function cementBagLabelFor(marketCode: string): string {
  const code = marketCode.toUpperCase();
  if (code === "US") return "94 lb bags";
  if (
    [
      "DE",
      "FR",
      "NL",
      "BE",
      "AT",
      "ES",
      "IT",
      "PT",
      "IE",
      "FI",
      "SK",
      "SI",
    ].includes(code)
  ) {
    return "25 kg bags";
  }
  return "50 kg bags";
}

/** A 900 x 2100 mm opening is the unit the sample counts openings in. */
export const SAMPLE_OPENING_M2 = 0.9 * 2.1;

export interface WallLine {
  label: string;
  quantity: number;
  unit: string;
  /** Rate key: a material slug in the market's book, or a role name. */
  slug: string;
  basis: string;
}

export interface WallPackage {
  system: WallSystem;
  label: string;
  note: string;
  lines: WallLine[];
  quantities: {
    /** Blocks, or studs in a timber frame. */
    units: number;
    unitsPerM2: number;
    unitName: string;
    cementBags: number;
    sandM3: number;
    mortarMix: string;
    /** Timber frame only. */
    sheathingSheets: number;
    boardSheets: number;
  };
}

const round = (value: number, places = 3) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

export interface MasonryWallInput {
  marketCode: string;
  wallAreaM2: number;
  wallHeightM: number;
  /**
   * The building's own wall schedule. When it is here the blockwork is measured
   * by the same function the masonry calculator runs, so the sample on the home
   * page and the calculator cannot report two different counts for one house.
   */
  schedule?: ScheduleInput;
  /**
   * The wall the building has, from `physicalWallRunM`. With it the schedule's
   * partitions, counted from both rooms they divide, are laid once.
   */
  physicalWallRunM?: number | null;
}

/**
 * Blockwork in the market's own unit, from the masonry engine.
 */
export function masonryWallPackage(input: MasonryWallInput): WallPackage {
  // The calculator's own configuration, so the two surfaces agree line for line.
  const config: MasonryBuildingConfig = {
    marketCode: input.marketCode.toUpperCase(),
    wastePercent: 5,
  };
  const masonry = input.schedule
    ? masonryTakeoffFromSchedule(input.schedule, config, {
        physicalWallRunM: input.physicalWallRunM,
      }).result
    : calculateMasonryTakeoff({
        ...config,
        wallLengthM: input.wallAreaM2 / input.wallHeightM,
        wallHeightM: input.wallHeightM,
        wallCount: 1,
        jointThicknessMm: 10,
      } as never);

  const bag = cementBagLabelFor(input.marketCode);

  return {
    system: "masonry",
    label: masonry.unit.name,
    note: `${masonry.unitsPerM2} units per m² of wall at a ${masonry.unit.standardJointMm ?? 10} mm joint, ${masonry.unit.standardMixRatio} mortar, 5% waste.`,
    lines: [
      {
        label: masonry.unit.name,
        quantity: round(masonry.unitsRequiredGross),
        unit: "blocks",
        slug: "block-per-piece",
        basis: `${masonry.unitsPerM2} blocks per m² over ${round(masonry.netWallAreaM2, 2)} m² of wall, plus 5% waste`,
      },
      {
        label: "Cement for mortar",
        quantity: round(masonry.cementBagsRequired),
        unit: bag,
        slug: "cement-per-bag",
        basis: `${round(masonry.mortarVolumeM3Net, 3)} m³ of ${masonry.unit.standardMixRatio} mortar, dry factor 1.33`,
      },
      {
        label: "Sharp sand for mortar",
        quantity: round(masonry.sandVolumeM3),
        unit: "m³",
        slug: "sand-per-m3",
        basis: `Sand share of ${round(masonry.mortarVolumeM3Gross, 3)} m³ of dry mortar`,
      },
    ],
    quantities: {
      units: masonry.unitsRequiredGross,
      unitsPerM2: masonry.unitsPerM2,
      unitName: masonry.unit.name,
      cementBags: masonry.cementBagsRequired,
      sandM3: masonry.sandVolumeM3,
      mortarMix: masonry.unit.standardMixRatio,
      sheathingSheets: 0,
      boardSheets: 0,
    },
  };
}

export interface TimberWallInput {
  marketCode: string;
  perimeterM: number;
  wallHeightM: number;
  grossWallAreaM2: number;
  openingsAreaM2: number;
}

/**
 * Timber stud frame with sheathing and a gypsum board lining.
 *
 * Openings are taken as 900 x 2100 mm units whose count matches the opening area
 * the schedule measured, because the schedule reports an area rather than a list
 * of doors and windows. That assumption is printed with the package instead of
 * being buried in the number.
 */
export function timberFrameWallPackage(input: TimberWallInput): WallPackage {
  const market = input.marketCode.toUpperCase();
  const openings = Math.max(
    0,
    Math.round(input.openingsAreaM2 / SAMPLE_OPENING_M2),
  );

  const frame = calculateCarpentryFrame({
    marketCode: market,
    walls: [
      {
        label: "External walls",
        lengthM: input.perimeterM,
        heightM: input.wallHeightM,
        openings:
          openings > 0 ? [{ widthM: 0.9, heightM: 2.1, count: openings }] : [],
      },
    ],
    studSpacingMm: market === "US" || market === "CA" ? 406 : 400,
    studWidthMm: 38,
    studDepthMm: 89,
    plateCount: 3,
    noggingSpacingMm: 0,
    sheathing: "osb",
    sheathingThicknessMm: 11.1,
    wastePercent: 10,
  });

  if (!frame.ok || !frame.data) {
    throw new Error(
      `The timber frame could not be calculated: ${frame.errors.join(" ")}`,
    );
  }
  const totals = frame.data.totals;

  const drywall = calculateDrywallTakeoff({
    marketCode: market,
    wallAreaM2: Math.max(0, totals.netFaceM2),
    wallCount: 1,
    boardLayers: 1,
    boardSides: 1,
    wastePercent: 10,
  });

  // A stud is bought as a 2.44 m length, so a longer run needs more pieces than
  // it needs studs, and the piece is what the merchant sells.
  const studPieces = Math.ceil(totals.studLengthM / 2.4384);

  return {
    system: "timber_frame",
    label:
      market === "US" || market === "CA"
        ? "2x4 timber stud frame at 16 in centres"
        : "Timber stud frame at 400 mm centres",
    note: `Studs at ${market === "US" || market === "CA" ? "406 mm (16 in)" : "400 mm"} centres with OSB sheathing and a single gypsum board lining. ${openings} opening(s) taken as 900 x 2100 mm because the schedule reports opening area, not a list.`,
    lines: [
      {
        label: "Timber studs, 2.44 m lengths",
        quantity: studPieces,
        unit: "pieces",
        slug: "timber-stud",
        basis: `${round(totals.studLengthM, 2)} m of stud at 38 x 89 mm, bought in 2.44 m lengths`,
      },
      {
        label: "Plates and noggings",
        quantity: round(totals.plateLengthM + totals.noggingLengthM, 2),
        unit: "m",
        slug: "timber-plate",
        basis: "Bottom plate plus two top plates, cut from the same stock",
      },
      {
        label: "OSB sheathing, 4 x 8 sheets",
        quantity: totals.sheathingSheets,
        unit: "sheets",
        slug: "sheathing-board",
        basis: `${round(totals.sheathingM2, 2)} m² of sheathing at 2.9729 m² per 4 x 8 sheet, plus 10% waste`,
      },
      {
        label: "Gypsum board lining, 4 x 8 sheets",
        quantity: drywall.boardSheets,
        unit: "sheets",
        slug: "drywall-board",
        basis: `${round(drywall.boardAreaM2, 2)} m² of lining, one side, plus ${drywall.boardWastePercent}% waste`,
      },
      {
        label: "Drywall screws",
        quantity: drywall.drywallScrews,
        unit: "screws",
        slug: "drywall-screws",
        basis: `${drywall.studSpacingMm} mm studs, screws counted per board and stud line`,
      },
      {
        label: "Joint tape and compound",
        quantity: round(drywall.jointTapeLinearMeters, 2),
        unit: "m of tape",
        slug: "joint-tape",
        basis: `${round(drywall.jointCompoundKg, 2)} kg of compound over the same joints`,
      },
    ],
    quantities: {
      units: totals.studs,
      unitsPerM2:
        totals.netFaceM2 > 0 ? round(totals.studs / totals.netFaceM2, 2) : 0,
      unitName: "2x4 studs",
      cementBags: 0,
      sandM3: 0,
      mortarMix: "n/a",
      sheathingSheets: totals.sheathingSheets,
      boardSheets: drywall.boardSheets,
    },
  };
}

export function buildWallPackage(
  input: TimberWallInput & {
    wallAreaM2: number;
    schedule?: ScheduleInput;
    physicalWallRunM?: number | null;
  },
): WallPackage {
  return wallSystemFor(input.marketCode) === "timber_frame"
    ? timberFrameWallPackage(input)
    : masonryWallPackage({
        marketCode: input.marketCode,
        wallAreaM2: input.wallAreaM2,
        wallHeightM: input.wallHeightM,
        schedule: input.schedule,
        physicalWallRunM: input.physicalWallRunM,
      });
}
