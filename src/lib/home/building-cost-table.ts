import { getBuildingPresets } from "@/lib/measurement/building-presets";
import type { BuildingPreset } from "@/lib/measurement/building-presets";
import { getCountryName } from "@/lib/international/countries";
import {
  buildFullBuildingSample,
  sampleCurrencyFor,
} from "@/lib/home/bungalow-sample";
import type { SampleRateResolver } from "@/lib/home/bungalow-sample";

/**
 * What a house of each class costs in one market, as a two figure range.
 *
 * This is the table a visitor compares before they choose a tool: four house
 * types against the two specifications most people build to. It carries no
 * breakdown, because the samples below it carry the breakdown.
 *
 * Every figure is a real engine run. The house is the market's own catalogue
 * entry for that class, measured by building-schedule.ts, then costed by
 * buildFullBuildingSample, which is the same module behind the homepage's
 * 2 bedroom sample. Nothing is typed in and nothing is scaled by a factor.
 *
 * The range is two figures the engine already produces for the same house:
 * the direct cost of the trades (materials plus labour) as the low end, and the
 * full project cost with preliminaries, supervision and the 5% contingency as
 * the high end. That is what the difference between a site cost and a
 * contractor's price actually is, so the band is disclosed rather than dressed
 * up as market spread the data cannot support.
 */

export type HouseClassKey =
  "2br-flat" | "3br-bungalow" | "4br-bungalow" | "4br-duplex";

interface HouseClass {
  key: HouseClassKey;
  /** Fallback label when the market's catalogue name is generic. */
  label: string;
  bedrooms: number;
  /** Names that identify the class in the market's own catalogue. */
  match: RegExp;
  /** Names that belong to another class, so they are not substituted in. */
  skip?: RegExp;
}

const CLASSES: HouseClass[] = [
  {
    key: "2br-flat",
    label: "2-Bedroom Flat",
    bedrooms: 2,
    match: /flat|apartment|condo|unit/i,
    skip: /duplex|terrace|penthouse|maisonette|townhouse|bungalow/i,
  },
  {
    key: "3br-bungalow",
    label: "3-Bedroom Bungalow",
    bedrooms: 3,
    match: /bungalow|single storey|single-storey|single family|detached|house/i,
    skip: /duplex|terrace|apartment|penthouse|maisonette|townhouse|flat/i,
  },
  {
    key: "4br-bungalow",
    label: "4-Bedroom Bungalow",
    bedrooms: 4,
    match: /bungalow|single storey|single-storey|single family|detached|house/i,
    skip: /duplex|terrace|apartment|penthouse|maisonette|townhouse|flat|semi/i,
  },
  {
    key: "4br-duplex",
    label: "Duplex (4-Bedroom)",
    bedrooms: 4,
    match: /duplex/i,
  },
];

export interface CostBand {
  /** Materials plus labour, the trades on site. */
  low: number;
  /** The same house as a project, with preliminaries and contingency. */
  high: number;
}

export interface BuildingCostRow {
  key: HouseClassKey;
  /** The market's own name for the class. */
  label: string;
  presetId: string;
  floorAreaM2: number;
  rooms: number;
  economy: CostBand | null;
  standard: CostBand | null;
  /** Why a column is empty, when it is. */
  unavailable: string | null;
}

export interface BuildingCostTable {
  market: string;
  countryName: string;
  currency: string;
  currencySymbol: string;
  rows: BuildingCostRow[];
  /** Classes this market's catalogue does not carry. */
  missing: string[];
}

/** The market's own house for a class, or null when it does not build one. */
export function resolveHouseClassPreset(
  marketCode: string,
  houseClass: HouseClassKey,
): BuildingPreset | null {
  const spec = CLASSES.find((c) => c.key === houseClass);
  if (!spec) return null;
  const presets = getBuildingPresets(marketCode).filter(
    (preset) => preset.bedrooms === spec.bedrooms,
  );
  const matches = presets.filter(
    (preset) =>
      spec.match.test(preset.label) &&
      !(spec.skip && spec.skip.test(preset.label)),
  );
  // The catalogue lists the plain house before its variants, so the first
  // match is the market's reference house for the class.
  return matches[0] ?? null;
}

/** Direct cost and full project cost for one tier of one house. */
function bandFor(
  marketCode: string,
  preset: BuildingPreset,
  tier: "economy" | "standard",
  rates: SampleRateResolver | null,
): { band: CostBand | null; floorAreaM2: number; rooms: number } {
  const sample = buildFullBuildingSample(marketCode, rates, preset);
  const tierResult = sample.tiers.find((t) => t.key === tier);
  const floorAreaM2 = sample.building.floorAreaM2;
  const rooms = sample.building.rooms;
  if (!tierResult || !Number.isFinite(tierResult.pricedTotal)) {
    return { band: null, floorAreaM2, rooms };
  }
  // Direct cost is the trades only: the overhead stage (preliminaries,
  // supervision and contingency) is what turns a site cost into a project
  // price, so it belongs to the high end of the band, not the low end.
  const direct = tierResult.stages
    .filter((stage) => stage.key !== "btr-overhead")
    .reduce(
      (total, stage) =>
        total +
        stage.lines.reduce(
          (lineTotal, line) => lineTotal + (line.cost ?? 0),
          0,
        ),
      0,
    );
  if (!Number.isFinite(direct) || direct <= 0) {
    return { band: null, floorAreaM2, rooms };
  }
  return {
    band: {
      low: Math.round(direct),
      high: Math.round(tierResult.pricedTotal),
    },
    floorAreaM2,
    rooms,
  };
}

/**
 * The table for one market. Deterministic, so the prerenderer and the page
 * publish the same figures for the same market.
 */
export function buildBuildingCostTable(
  marketCode: string,
  /**
   * The visitor's own market book, when the page has loaded it. The bundled
   * catalogue covers the reference market; the database carries the rest, so
   * the table prices the way the estimator does rather than borrowing another
   * country's figures.
   */
  rates: SampleRateResolver | null = null,
): BuildingCostTable {
  const market = (marketCode || "NG").toUpperCase();
  const { code: currency, symbol: currencySymbol } = sampleCurrencyFor(market);
  const rows: BuildingCostRow[] = [];
  const missing: string[] = [];

  for (const houseClass of CLASSES) {
    const preset = resolveHouseClassPreset(market, houseClass.key);
    if (!preset) {
      missing.push(houseClass.label);
      continue;
    }
    try {
      const economy = bandFor(market, preset, "economy", rates);
      const standard = bandFor(market, preset, "standard", rates);
      rows.push({
        key: houseClass.key,
        label: preset.label,
        presetId: preset.id,
        floorAreaM2: Math.round(economy.floorAreaM2 * 10) / 10,
        rooms: economy.rooms,
        economy: economy.band,
        standard: standard.band,
        unavailable:
          economy.band || standard.band
            ? null
            : "This market's price book has no rate for this house yet.",
      });
    } catch (error) {
      // A market without a usable book refuses to price rather than guessing.
      rows.push({
        key: houseClass.key,
        label: preset.label,
        presetId: preset.id,
        floorAreaM2: 0,
        rooms: 0,
        economy: null,
        standard: null,
        unavailable:
          error instanceof Error
            ? error.message
            : "This market's price book could not price this house.",
      });
    }
  }

  return {
    market,
    countryName: getCountryName(market) ?? market,
    currency,
    currencySymbol,
    rows,
    missing,
  };
}
