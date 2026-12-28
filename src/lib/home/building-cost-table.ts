import {
  getBuildingPresets,
  presetDwellingUnits,
} from "@/lib/measurement/building-presets";
import { findBuildingTypeProgramme } from "@/lib/measurement/building-type-catalogue";
import type { BuildingPreset } from "@/lib/measurement/building-presets";
import { getCountryName } from "@/lib/international/countries";
import {
  buildFullBuildingSample,
  sampleCurrencyFor,
} from "@/lib/home/bungalow-sample";
import type {
  SampleRateResolver,
  SampleTierKey,
} from "@/lib/home/bungalow-sample";

/**
 * What a house of each class costs in one market, in the three finish tiers.
 *
 * This is the table a visitor compares before they choose a tool. It carries no
 * breakdown, because the samples below it carry the breakdown.
 *
 * Every figure is a real engine run. The house is the market's own catalogue
 * entry for that class, measured by building-schedule.ts, then costed by
 * buildFullBuildingSample, which is the same module behind the homepage's
 * 2 bedroom sample. Nothing is typed in and nothing is scaled by a factor.
 *
 * Each cell is one figure with one meaning: the full project cost, with
 * preliminaries, supervision and the 5% contingency, exactly the tier total the
 * worked sample prints. The 2 bedroom bungalow row is the sample's own house,
 * so the two read the same number for the same tier.
 */

export type HouseClassKey =
  | "2br-bungalow"
  | "1br-flat"
  | "2br-flat"
  | "3br-bungalow"
  | "3br-duplex"
  | "4br-bungalow"
  | "4br-duplex";

interface HouseClass {
  key: HouseClassKey;
  /** Fallback label when the market's catalogue name is generic. */
  label: string;
  bedrooms: number;
  /** Names that identify the class in the market's own catalogue. */
  match: RegExp;
  /** Names that belong to another class, so they are not substituted in. */
  skip?: RegExp;
  /**
   * The building-type page for this class: its own URL with six priced
   * plans, so the row a searcher reads on the homepage leads to the page
   * that answers "cost of building a …". Omitted where none exists yet.
   */
  buildingType?: string;
}

const CLASSES: HouseClass[] = [
  {
    key: "2br-bungalow",
    buildingType: "2br-bungalow",
    label: "2-Bedroom Bungalow",
    bedrooms: 2,
    match: /bungalow|single storey|single-storey/i,
    skip: /duplex|terrace|apartment|penthouse|maisonette|townhouse|flat/i,
  },
  {
    key: "1br-flat",
    buildingType: "1br-apartment",
    label: "1-Bedroom Flat",
    bedrooms: 1,
    match: /flat|apartment|condo|unit|bhk/i,
    skip: /duplex|terrace|penthouse|maisonette|townhouse|bungalow|studio|bedsitter|bachelor/i,
  },
  {
    key: "2br-flat",
    buildingType: "2br-apartment",
    label: "2-Bedroom Flat",
    bedrooms: 2,
    match: /flat|apartment|condo|unit/i,
    skip: /duplex|terrace|penthouse|maisonette|townhouse|bungalow/i,
  },
  {
    key: "3br-bungalow",
    buildingType: "3br-bungalow",
    label: "3-Bedroom Bungalow",
    bedrooms: 3,
    match: /bungalow|single storey|single-storey|single family|detached|house/i,
    skip: /duplex|terrace|apartment|penthouse|maisonette|townhouse|flat/i,
  },
  {
    key: "3br-duplex",
    buildingType: "3br-duplex",
    label: "Duplex (3-Bedroom)",
    bedrooms: 3,
    match: /duplex/i,
  },
  {
    key: "4br-bungalow",
    buildingType: "4br-bungalow",
    label: "4-Bedroom Bungalow",
    bedrooms: 4,
    match: /bungalow|single storey|single-storey|single family|detached|house/i,
    skip: /duplex|terrace|apartment|penthouse|maisonette|townhouse|flat|semi|double.storey|two.storey/i,
  },
  {
    key: "4br-duplex",
    buildingType: "4br-duplex",
    label: "Duplex (4-Bedroom)",
    bedrooms: 4,
    match: /duplex/i,
  },
];

export interface BuildingCostRow {
  key: HouseClassKey;
  /** The market's own name for the class. */
  label: string;
  presetId: string;
  floorAreaM2: number;
  rooms: number;
  /** Storeys the house is costed over. */
  storeys: number;
  /** Full project cost per tier, or null when the tier cannot be priced. */
  economy: number | null;
  standard: number | null;
  luxury: number | null;
  /**
   * Work the total leaves out beyond the structural frame every row omits,
   * such as a duplex's upper slab and stair. Shown beside the row.
   */
  excludes: string[];
  /** Why the row is empty, when it is. */
  unavailable: string | null;
  /** The class's building-type page, e.g. /building-types/2br-bungalow/. */
  pagePath: string | null;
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
  // One dwelling only: a block of flats is many houses, not one of the class.
  const presets = getBuildingPresets(marketCode).filter(
    (preset) =>
      preset.bedrooms === spec.bedrooms && presetDwellingUnits(preset) === 1,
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

const TIERS: SampleTierKey[] = ["economy", "standard", "luxury"];

/** The full project cost of each tier of one house, from one engine run. */
function costsFor(
  marketCode: string,
  preset: BuildingPreset,
  rates: SampleRateResolver | null,
): Pick<
  BuildingCostRow,
  | "economy"
  | "standard"
  | "luxury"
  | "floorAreaM2"
  | "rooms"
  | "storeys"
  | "excludes"
> {
  const sample = buildFullBuildingSample(marketCode, rates, preset);
  const total = (tier: SampleTierKey) => {
    const result = sample.tiers.find((entry) => entry.key === tier);
    const value = result?.pricedTotal;
    return value !== undefined && Number.isFinite(value) && value > 0
      ? Math.round(value)
      : null;
  };
  const [economy, standard, luxury] = TIERS.map(total);
  const excludes = (sample.tiers[0]?.unpriced ?? [])
    .map((item) => item.label)
    .filter((label) => !/frame and reinforcement/i.test(label));
  return {
    economy,
    standard,
    luxury,
    floorAreaM2: sample.building.floorAreaM2,
    rooms: sample.building.rooms,
    storeys: sample.building.storeys,
    excludes,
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
    const pagePath =
      houseClass.buildingType && findBuildingTypeProgramme(houseClass.buildingType)
        ? `/building-types/${houseClass.buildingType}/`
        : null;
    if (!preset) {
      missing.push(houseClass.label);
      continue;
    }
    try {
      const costs = costsFor(market, preset, rates);
      rows.push({
        key: houseClass.key,
        label: preset.label,
        presetId: preset.id,
        pagePath,
        ...costs,
        floorAreaM2: Math.round(costs.floorAreaM2 * 10) / 10,
        unavailable:
          costs.economy || costs.standard || costs.luxury
            ? null
            : "This market's price book has no rate for this house yet.",
      });
    } catch (error) {
      // A market without a usable book refuses to price rather than guessing.
      rows.push({
        key: houseClass.key,
        label: preset.label,
        presetId: preset.id,
        pagePath,
        floorAreaM2: 0,
        rooms: 0,
        storeys: 1,
        economy: null,
        standard: null,
        luxury: null,
        excludes: [],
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
