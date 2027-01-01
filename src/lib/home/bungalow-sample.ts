/**
 * The homepage's worked examples, computed rather than written.
 *
 * Every number on the homepage samples comes from the same engines the
 * calculators run and the same bundled price book the site quotes from:
 *
 *   building  - the site's own "2 Bedroom Bungalow" preset, measured by
 *               building-schedule.ts, so the wall and floor areas are the ones
 *               the measuring tools produce, not a number typed into a page.
 *   blockwork - calculateMasonryTakeoff (9-inch sandcrete block, 5% waste).
 *   floor     - calculateGermanFloor (hardcore, blinding, 100 mm slab, 1:2:4).
 *   ceiling   - calculatePopEstimate over the NG POP catalogue.
 *   paint     - calculateTheoreticalLitres then litresToBuckets.
 *
 * This displayed worked sample is Nigeria-only. Most rates come from the NG
 * bundled book; FRELUX Matt/Satin rates were supplied by the owner and are not
 * independently verified. The 43 market typologies do not imply 43 local
 * price books. Unsupported rates and engineer-dependent frame quantities are
 * disclosed as unpriced rather than converted or guessed.
 *
 * Three finish tiers are three real specifications bought from that catalogue,
 * not a multiplier: the structure is identical in all three, and the tiers
 * differ in what the walls and ceiling are finished with.
 */
import {
  getBundledPrice,
  BUNDLED_BOOK_VERSION,
  BUNDLED_POP_MATERIALS,
} from "@/lib/international/bundled-price-books";
import {
  findBuildingPreset,
  getBuildingPresets,
  type BuildingPreset,
} from "@/lib/measurement/building-presets";
import { currencySymbolOrCode } from "@/lib/international/currency-format";
import { getCountryCurrency } from "@/lib/international/countries";
import {
  createAppliedBuildingFromPreset,
  physicalWallRunM,
} from "@/lib/measurement/building-schedule";
import { calculateMasonryTakeoff } from "@/lib/estimation/masonry-standalone-engine";
import { buildWallPackage } from "./wall-system";
import { calculateGermanFloor } from "@/lib/estimation/german-floor";
import { concreteToMaterials } from "@/lib/estimation/build-to-roof-engine";
import { calculatePopEstimate } from "@/lib/pop-tile-calc";
import { calculateTheoreticalLitres } from "@/lib/estimation/paint-engine";
import {
  calculateBuildToRoof,
  DEFAULT_PRICES,
} from "@/lib/estimation/build-to-roof-engine";
import { calculatePlasteringTakeoff } from "@/lib/estimation/plastering-standalone-engine";
import { calculateTile } from "@/lib/pop-tile-calc";
import {
  calculatePlumbing,
  DEFAULT_PLUMBING_RULES,
} from "@/lib/estimation/plumbing-engine";
import {
  calculateElectrical,
  DEFAULT_ELECTRICAL_RULES,
  ELECTRICAL_MATERIAL_SLUGS,
} from "@/lib/estimation/electrical-engine";
import { BUNDLED_TILE_MATERIALS } from "@/lib/international/bundled-price-books";
import {
  electricalSchedule,
  plumbingSchedule,
  NG_SERVICE_RATE_BOOK,
  NG_SERVICE_RATE_DATE,
} from "@/lib/home/ng-service-rates";
import { derivedBuildingEnvelope } from "@/lib/measurement/building-schedule";
import { litresToBuckets } from "@/lib/estimation/painting-engine";
import {
  NG_FINISH_GRADES,
  NG_FINISH_GRADE_DATE,
  type FinishGradeRate,
} from "./ng-finish-grades";

export const SAMPLE_MARKET = "NG";
export const SAMPLE_CURRENCY = "NGN";
export const SAMPLE_CURRENCY_SYMBOL = "₦";

/**
 * The market the sample is built for.
 *
 * The builders are synchronous and set this at entry, so a page asking for the
 * United States is priced from the United States book rather than Nigerian
 * rates relabelled. Every exported builder sets it, so a stale value cannot
 * leak from one call into the next.
 */
let activeMarket: string = SAMPLE_MARKET;

/** One market rate, in the shape the bundled book uses. */
export interface SampleRate {
  p: number;
  c: string;
  v: string;
  s: string | null;
}

/** Looks a material up in the visitor's own market book. */
export type SampleRateResolver = (
  slug: string,
) => SampleRate | null | undefined;

/** Set per build, so one market's rates cannot leak into another's sample. */
let activeRates: SampleRateResolver | null = null;

/** Currency and symbol for a market, falling back to the reference market. */
export function sampleCurrencyFor(marketCode: string): {
  code: string;
  symbol: string;
} {
  const code = getCountryCurrency(marketCode) ?? SAMPLE_CURRENCY;
  return { code, symbol: currencySymbolOrCode(code) };
}
export const SAMPLE_PRESET_ID = "wa-2br-bungalow";
/** 2 coats at the site's own default coverage of 10 m² per litre. */
const PAINT_COATS = 2;
const PAINT_COVERAGE_M2_PER_L = 10;
const PAINT_PACK_LITRES = 20;

export type SampleTierKey = "economy" | "standard" | "luxury";

export interface SampleLine {
  label: string;
  quantity: number;
  unit: string;
  /** Unit rate from the bundled book, null when the book has no price. */
  rate: number | null;
  cost: number | null;
  /** Where the rate came from, or why it is missing. */
  source: string;
  /** How the quantity was produced, in plain words. */
  basis: string;
}

export interface SamplePackage {
  key: string;
  label: string;
  lines: SampleLine[];
  total: number;
}

export interface SampleTier {
  key: SampleTierKey;
  label: string;
  /** What this tier buys that the one below does not. */
  note: string;
  packages: SamplePackage[];
  total: number;
}

export interface HomeSamples {
  building: {
    presetId: string;
    label: string;
    rooms: number;
    wallHeightM: number;
    wallAreaM2: number;
    grossWallAreaM2: number;
    openingsAreaM2: number;
    floorAreaM2: number;
    perimeterM: number;
  };
  blockwork: {
    blockName: string;
    blocks: number;
    blocksPerM2: number;
    cementBags: number;
    sandM3: number;
    mortarMix: string;
    cost: number;
  };
  walls: {
    system: "masonry" | "timber_frame";
    label: string;
    note: string;
    lines: SampleLine[];
  };
  floor: {
    hardcoreM3: number;
    blindingM3: number;
    slabM3: number;
    cementBags: number;
    sandM3: number;
    graniteM3: number;
    cost: number;
  };
  ceiling: {
    areaM2: number;
    /** The method this market builds: POP in Nigeria, gypsum drywall elsewhere. */
    system: "pop" | "gypsum";
    /** The purchase a buyer counts first: bags of POP cement, or boards. */
    headline: { label: string; quantity: number; unit: string };
    /** Boards ordered. Zero on a POP ceiling, which is bought by the bag. */
    boards: number;
    cost: number;
    lines: SampleLine[];
  };
  paint: {
    litres: number;
    pails: number;
    areaM2: number;
  };
  tiers: SampleTier[];
  market: string;
  currency: string;
  currencySymbol: string;
  priceBookVersion: string;
  pricedOn: string;
}

/** A priced line, or an honest unpriced one. */
function pricedLine(
  label: string,
  quantity: number,
  unit: string,
  slug: string,
  basis: string,
): SampleLine {
  const price = activeRates?.(slug) ?? getBundledPrice(slug, activeMarket);
  if (!price) {
    return {
      label,
      quantity: round(quantity, 3),
      unit,
      rate: null,
      cost: null,
      source: `No ${activeMarket} price in the bundled book for ${slug}`,
      basis,
    };
  }
  return {
    label,
    quantity: round(quantity, 3),
    unit,
    rate: price.p,
    cost: round(quantity * price.p, 2),
    source: `${price.s ?? "bundled book"} · recorded ${price.v}`,
    basis,
  };
}

function round(value: number, dp: number): number {
  const f = 10 ** dp;
  return Math.round(value * f) / f;
}

function sumCost(lines: SampleLine[]): number {
  return round(
    lines.reduce((total, line) => total + (line.cost ?? 0), 0),
    2,
  );
}

/**
 * The building the samples describe.
 *
 * Each market has its own housing profile, so a United States visitor is
 * measured on the two bedroom type that market builds, not on a West African
 * bungalow relabelled. The reference preset is preferred where a market carries
 * it; otherwise the market's own two bedroom type is used, and only when the
 * profile has no two bedroom type does the reference preset stand in.
 */
export function resolveSamplePreset(marketCode: string): BuildingPreset {
  const presets = getBuildingPresets(marketCode);
  const preferred =
    presets.find((preset) => preset.id === SAMPLE_PRESET_ID) ??
    presets.find((preset) => /2br/.test(preset.id)) ??
    presets[0];
  if (!preferred) {
    throw new Error(
      `No building preset is available for ${marketCode}, so the homepage sample cannot be measured.`,
    );
  }
  return preferred;
}

export function sampleBuilding(presetOverride: BuildingPreset | null = null) {
  const preset = presetOverride ?? resolveSamplePreset(activeMarket);
  const applied = createAppliedBuildingFromPreset(preset);
  // The schedule travels with the totals: the masonry calculator measures a
  // building from its schedule, and the sample has to be measured the same way
  // or the two report different block counts for one house.
  return {
    preset,
    totals: applied.totals,
    schedule: applied.schedule,
    // Blockwork lays each partition once; the schedule holds it from both rooms.
    wallRunM: physicalWallRunM(applied),
  };
}

const POP_MATERIAL_NAMES = {
  pvcPanels: "PVC Ceiling Panels",
  gypsumBoards: "Gypsum Boards",
  gypsumPowder: "Gypsum Powder",
  popCement: "POP Cement",
  mainChannels: "Main Channels",
  furringChannels: "Furring Channels",
  wallAngles: "Wall Angles",
  screws: "Drywall Screws",
  nails: "Nails",
  cornices: "Cornices",
  roses: "Ceiling Roses",
  troughs: "Light Troughs",
  water: "Water",
  installer: "POP Installer",
  helper: "Helper",
} as const;

type PopCatalogueRow = (typeof BUNDLED_POP_MATERIALS)[number];

/** The NG rows of the POP catalogue, by material name. */
function popRow(name: string): PopCatalogueRow | undefined {
  return BUNDLED_POP_MATERIALS.find(
    (row: PopCatalogueRow) =>
      row.name === name && (row.market ?? "").toUpperCase() === activeMarket,
  );
}

/**
 * The bundled POP catalogue is stored in the site's camelCase book shape, while
 * calculatePopCeiling takes the database row shape. This adapts one to the
 * other field for field: no price, coverage or pack size is changed, and the
 * workflow is set to the Nigeria one because these are the NG rows. A row the
 * engine would treat as inactive or optional is not invented here either: the
 * catalogue's own flags are carried across.
 */
function popCatalogue(names: string[]): Array<Record<string, unknown>> {
  return names
    .map((name, index): Record<string, unknown> | null => {
      const row = popRow(name);
      if (!row) return null;
      const mapped: Record<string, unknown> = {
        id: row.id,
        market: row.market,
        workflow: "nigeria",
        category: row.category,
        name: row.name,
        description: null,
        unit: row.unit,
        coverage_rate: row.coverageRate,
        coverage_unit: row.coverageUnit,
        quantity_basis: "area",
        per_worker_rate: null,
        per_day_rate: null,
        split_unit_price: null,
        package_size: row.packageSize,
        package_unit: row.packageUnit,
        unit_price: row.unitPrice,
        labour_rate_per_sqm: row.labourPerSqm ?? 0,
        is_optional: false,
        currency: row.currency,
        is_active: true,
        sort_order: index,
        created_at: "2026-10-13T00:00:00Z",
        updated_at: "2026-10-13T00:00:00Z",
      };
      return mapped;
    })
    .filter((row): row is Record<string, unknown> => row !== null);
}

/**
 * The three specifications. Each is a list of POP catalogue materials plus the
 * wall paint the tier buys. Nothing here is a percentage: a tier costs more
 * because it buys different products.
 */
const TIER_SPECS: Array<{
  key: SampleTierKey;
  label: string;
  note: string;
  popMaterials: string[];
  includeDecorative: boolean;
  paint: {
    slug: string;
    role: string;
    label: string;
    roleLabel: string;
    coverageM2PerL: number;
  };
  primer: {
    slug: string;
    role: string;
    label: string;
    roleLabel: string;
    coverageM2PerL: number;
  };
  paintCoats: number;
}> = [
  {
    key: "economy",
    label: "Economy",
    note: "PVC ceiling panels on wall angles, alkali-resistant primer, and two coats of economy acrylic emulsion. No cornice, no decorative trim.",
    popMaterials: [
      POP_MATERIAL_NAMES.pvcPanels,
      POP_MATERIAL_NAMES.wallAngles,
      POP_MATERIAL_NAMES.nails,
      POP_MATERIAL_NAMES.installer,
      POP_MATERIAL_NAMES.helper,
    ],
    includeDecorative: false,
    paint: {
      slug: "ng-septem-acrylic-emulsion-20l",
      role: "interior-paint",
      label: "Septem economy acrylic emulsion, 20 L",
      roleLabel: "Emulsion paint, 20 L",
      coverageM2PerL: 6,
    },
    primer: {
      slug: "ng-buildocrat-alkali-primer-20l",
      role: "primer",
      label: "Buildocrat alkali-resistant primer, 20 L",
      roleLabel: "Primer, 20 L",
      coverageM2PerL: 10,
    },
    paintCoats: 2,
  },
  {
    key: "standard",
    label: "Standard",
    note: "Gypsum board ceiling on main and furring channels, screwed and jointed, cornice at the wall line, alkali-resistant primer plus two coats of FRELUX Matt paint on the walls. Paint coverage is an estimate and must be confirmed with the product data sheet.",
    popMaterials: [
      POP_MATERIAL_NAMES.gypsumBoards,
      POP_MATERIAL_NAMES.gypsumPowder,
      POP_MATERIAL_NAMES.mainChannels,
      POP_MATERIAL_NAMES.furringChannels,
      POP_MATERIAL_NAMES.screws,
      POP_MATERIAL_NAMES.water,
      POP_MATERIAL_NAMES.cornices,
      POP_MATERIAL_NAMES.installer,
      POP_MATERIAL_NAMES.helper,
    ],
    includeDecorative: true,
    paint: {
      slug: "ng-frelux-matt-20l",
      role: "interior-paint",
      label: "FRELUX Matt paint, 20 L",
      roleLabel: "Matt emulsion, 20 L",
      coverageM2PerL: 10,
    },
    primer: {
      slug: "ng-buildocrat-alkali-primer-20l",
      role: "primer",
      label: "Buildocrat alkali-resistant primer, 20 L",
      roleLabel: "Primer, 20 L",
      coverageM2PerL: 10,
    },
    paintCoats: 2,
  },
  {
    key: "luxury",
    label: "Luxury",
    note: "The standard ceiling plus light troughs and ceiling roses, with two coats of FRELUX Satin paint on the walls. Paint coverage is an estimate and must be confirmed with the product data sheet.",
    popMaterials: [
      POP_MATERIAL_NAMES.gypsumBoards,
      POP_MATERIAL_NAMES.popCement,
      POP_MATERIAL_NAMES.gypsumPowder,
      POP_MATERIAL_NAMES.mainChannels,
      POP_MATERIAL_NAMES.furringChannels,
      POP_MATERIAL_NAMES.screws,
      POP_MATERIAL_NAMES.water,
      POP_MATERIAL_NAMES.cornices,
      POP_MATERIAL_NAMES.troughs,
      POP_MATERIAL_NAMES.roses,
      POP_MATERIAL_NAMES.installer,
      POP_MATERIAL_NAMES.helper,
    ],
    includeDecorative: true,
    paint: {
      slug: "ng-frelux-satin-20l",
      role: "interior-paint-premium",
      label: "FRELUX Satin paint, 20 L",
      roleLabel: "Premium emulsion, 20 L",
      coverageM2PerL: 10,
    },
    primer: {
      slug: "ng-buildocrat-alkali-primer-20l",
      role: "primer",
      label: "Buildocrat alkali-resistant primer, 20 L",
      roleLabel: "Primer, 20 L",
      coverageM2PerL: 10,
    },
    paintCoats: 2,
  },
];

/**
 * The ceiling Nigeria actually builds.
 *
 * Nigeria finishes ceilings in POP (plaster of Paris) over main and furring
 * channels, with PVC panels on the economy tier and decorative troughs and
 * roses on the luxury one. Gypsum drywall is the US/UK/EU method: it is priced
 * in those markets' rows and was, by mistake, what a Nigerian visitor was
 * shown, because the tier specs above name gypsum boards for every market.
 *
 * A market whose catalogue prices POP cement is a POP market. The test suite
 * pins that rule so a gypsum board cannot reappear in a Nigerian ceiling.
 */
export const POP_CEILING_SPECS: Record<
  SampleTierKey,
  { materials: string[]; includeDecorative: boolean; note: string }
> = {
  economy: {
    materials: [
      POP_MATERIAL_NAMES.pvcPanels,
      POP_MATERIAL_NAMES.wallAngles,
      POP_MATERIAL_NAMES.nails,
      POP_MATERIAL_NAMES.installer,
      POP_MATERIAL_NAMES.helper,
    ],
    includeDecorative: false,
    note: "PVC ceiling panels on wall angles, alkali-resistant primer, and two coats of economy acrylic emulsion. No cornice, no decorative trim.",
  },
  standard: {
    materials: [
      POP_MATERIAL_NAMES.popCement,
      POP_MATERIAL_NAMES.gypsumPowder,
      POP_MATERIAL_NAMES.mainChannels,
      POP_MATERIAL_NAMES.furringChannels,
      POP_MATERIAL_NAMES.screws,
      POP_MATERIAL_NAMES.water,
      POP_MATERIAL_NAMES.cornices,
      POP_MATERIAL_NAMES.installer,
      POP_MATERIAL_NAMES.helper,
    ],
    includeDecorative: true,
    note: "POP (plaster of Paris) ceiling on main and furring channels, skimmed with gypsum powder, cornice at the wall line, alkali-resistant primer plus two coats of FRELUX Matt paint on the walls. Paint coverage is an estimate and must be confirmed with the product data sheet.",
  },
  luxury: {
    materials: [
      POP_MATERIAL_NAMES.popCement,
      POP_MATERIAL_NAMES.gypsumPowder,
      POP_MATERIAL_NAMES.mainChannels,
      POP_MATERIAL_NAMES.furringChannels,
      POP_MATERIAL_NAMES.screws,
      POP_MATERIAL_NAMES.water,
      POP_MATERIAL_NAMES.cornices,
      POP_MATERIAL_NAMES.troughs,
      POP_MATERIAL_NAMES.roses,
      POP_MATERIAL_NAMES.installer,
      POP_MATERIAL_NAMES.helper,
    ],
    includeDecorative: true,
    note: "The standard POP ceiling plus light troughs and ceiling roses, with two coats of FRELUX Satin paint on the walls. Paint coverage is an estimate and must be confirmed with the product data sheet.",
  },
};

/** The ceiling method a market builds, decided by what its catalogue prices. */
export function ceilingSystemFor(marketCode: string): "pop" | "gypsum" {
  const market = (marketCode || "").toUpperCase();
  return BUNDLED_POP_MATERIALS.some(
    (row: { name?: string; market?: string }) =>
      String(row.market ?? "").toUpperCase() === market &&
      /^pop cement$/i.test(String(row.name ?? "").trim()),
  )
    ? "pop"
    : "gypsum";
}

/**
 * The tier spec for this market's ceiling method.
 *
 * Only the ceiling half changes: paint, primer and coverage are market-neutral
 * here, so they stay on the base spec.
 */
function ceilingSpecFor(market: string, tier: SampleTierKey) {
  const base = TIER_SPECS.find((spec) => spec.key === tier);
  if (!base) throw new Error(`No sample tier spec for ${tier}`);
  if (ceilingSystemFor(market) === "gypsum") return base;
  const pop = POP_CEILING_SPECS[tier];
  return {
    ...base,
    popMaterials: pop.materials,
    includeDecorative: pop.includeDecorative,
    note: pop.note,
  };
}

/**
 * Which paint to price. Nigeria has its own named products in the book, and the
 * sample keeps naming them there. Everywhere else the sample asks for the trade
 * role, which the price book maps to that market's own product, because a
 * Nigerian brand slug cannot be priced in Leeds or Toronto.
 */
function paintProduct(spec: {
  slug: string;
  role: string;
  label: string;
  roleLabel: string;
}): { key: string; label: string } {
  if (activeMarket === "NG") return { key: spec.slug, label: spec.label };
  return { key: `role:${spec.role}`, label: spec.roleLabel };
}

/** Paint for the wall area at the tier's product, in whole pails. */
function paintPackage(
  wallAreaM2: number,
  spec: (typeof TIER_SPECS)[number],
): SamplePackage {
  const litres = calculateTheoreticalLitres(
    wallAreaM2,
    spec.paintCoats,
    spec.paint.coverageM2PerL,
  );
  const pails = Math.ceil(litresToBuckets(litres, PAINT_PACK_LITRES));
  const paint = paintProduct(spec.paint);
  const primer = paintProduct(spec.primer);
  const lines: SampleLine[] = [
    pricedLine(
      paint.label,
      pails,
      "pails",
      paint.key,
      `${round(litres, 1)} L at ${spec.paintCoats} coats over ${round(wallAreaM2, 2)} m², conservative coverage ${spec.paint.coverageM2PerL} m²/L, bought in ${PAINT_PACK_LITRES} L pails`,
    ),
  ];
  const primerLitres = calculateTheoreticalLitres(
    wallAreaM2,
    1,
    spec.primer.coverageM2PerL,
  );
  lines.unshift(
    pricedLine(
      primer.label,
      Math.ceil(litresToBuckets(primerLitres, PAINT_PACK_LITRES)),
      "pails",
      primer.key,
      `One sealing coat over ${round(wallAreaM2, 2)} m², assumed coverage ${spec.primer.coverageM2PerL} m²/L; confirm with supplier`,
    ),
  );
  return {
    key: "walls",
    label: "Wall paint",
    lines,
    total: sumCost(lines),
  };
}

/**
 * The purchase a ceiling buyer counts first.
 *
 * A POP ceiling is bought by the bag of POP cement; a drywall ceiling by the
 * board. The card used to say "Gypsum boards: 0" on a POP job, which told a
 * Nigerian reader the sample was not about their house.
 */
function ceilingHeadline(
  lines: SampleLine[],
  boards: number,
  system: "pop" | "gypsum",
): { label: string; quantity: number; unit: string } {
  if (system === "pop") {
    const cement = lines.find((line) => /^pop cement$/i.test(line.label));
    if (cement) {
      return {
        label: "POP cement",
        quantity: cement.quantity,
        unit: "bags",
      };
    }
  }
  return { label: "Gypsum boards", quantity: boards, unit: "boards" };
}

/** POP ceiling for the floor area at the tier's specification. */
function ceilingPackage(
  rooms: Array<{ lengthM: number; widthM: number; quantity: number }>,
  spec: (typeof TIER_SPECS)[number],
): { pkg: SamplePackage; boards: number; cost: number } {
  const materials = popCatalogue(spec.popMaterials);
  const summed = new Map<
    string,
    { quantity: number; packages: number; cost: number; unit: string }
  >();
  let totalArea = 0;

  // One pass per room type on its real dimensions. A square of the total floor
  // area understates the board count and the perimeter trim on a house whose
  // rooms are not square.
  for (const room of rooms) {
    const qty = room.quantity ?? 1;
    const result = calculatePopEstimate(
      {
        workflow: "nigeria",
        roomLength: room.lengthM,
        roomWidth: room.widthM,
        unit: "meters",
        wasteMargin: 10,
        includeDecorative: spec.includeDecorative,
        includeOptional: false,
        workers: 2,
        days: 2,
      } as never,
      materials as never,
      sampleCurrencyFor(activeMarket).code,
      sampleCurrencyFor(activeMarket).symbol,
    );
    totalArea += result.ceilingArea * qty;
    for (const material of result.materials) {
      const prev = summed.get(material.name) ?? {
        quantity: 0,
        packages: 0,
        cost: 0,
        unit: material.unit,
      };
      summed.set(material.name, {
        quantity: prev.quantity + material.quantity * qty,
        packages: prev.packages + (material.packagesNeeded ?? 0) * qty,
        cost: prev.cost + material.cost * qty,
        unit: material.unit,
      });
    }
  }

  const lines: SampleLine[] = [];
  let boards = 0;
  for (const [name, totals] of summed) {
    const row = popRow(name);
    const isLabour = row?.category === "labour";
    const rate = isLabour
      ? Number(row?.labourPerSqm ?? 0) || null
      : (row?.unitPrice ?? null);
    const quantity = isLabour
      ? round(totalArea, 2)
      : round(totals.packages > 0 ? totals.packages : totals.quantity, 2);
    const cost = isLabour
      ? rate
        ? round(totalArea * rate, 2)
        : null
      : round(totals.cost, 2);
    if (
      name === POP_MATERIAL_NAMES.gypsumBoards ||
      name === POP_MATERIAL_NAMES.pvcPanels
    ) {
      boards = totals.packages > 0 ? totals.packages : totals.quantity;
    }
    lines.push({
      label: isLabour ? `${name} labour` : name,
      quantity,
      // The quantity is counted in purchase packs, so the unit is the sale
      // unit (bag, board, box), never the pack's inner measure: 10 bags of POP
      // cement was printing as "10 kg".
      unit: isLabour ? "m²" : (row?.unit ?? totals.unit),
      rate,
      cost,
      source: row
        ? `Bundled POP catalogue, ${activeMarket} · ${row.currency}`
        : "Catalogue row not matched",
      basis: isLabour
        ? `${round(totalArea, 2)} m² of ceiling across ${rooms.length} room types`
        : `${round(totals.quantity, 2)} ${totals.unit} for ${round(totalArea, 2)} m² of ceiling`,
    });
  }

  // The engine leaves labour out of its material list on purpose, so the
  // installer and helper are added from the catalogue's per-m² rates. Without
  // this the ceiling is a materials-only figure.
  for (const row of materials.filter(
    (material) => material.category === "labour",
  )) {
    const rate = Number(row.labour_rate_per_sqm ?? 0);
    if (!(rate > 0)) continue;
    lines.push({
      label: `${String(row.name)} labour`,
      quantity: round(totalArea, 2),
      unit: "m²",
      rate,
      cost: round(totalArea * rate, 2),
      source: `Bundled POP catalogue labour rate, ${activeMarket}`,
      basis: `${round(totalArea, 2)} m² of ceiling at the catalogue's per-m² rate`,
    });
  }

  // A row the engine left at zero is not something the buyer orders.
  const priced = lines.filter((line) => line.quantity > 0);

  return {
    pkg: {
      key: "ceiling",
      label: "Ceiling",
      lines: priced,
      total: round(sumCost(priced), 2),
    },
    boards: round(boards, 0),
    cost: round(sumCost(priced), 2),
  };
}

/**
 * The whole sample: building, the two zoomed takeoffs, and the three tiers.
 * Pure and deterministic, so the prerenderer, the page and the tests all get
 * the same numbers.
 */

/** A 4 by 8 ft sheet: 1.2192 m by 2.4384 m. */
const US_SHEET_M2 = 2.9729;
/** Studs at 16 in centres. */
const US_STUD_SPACING_M = 0.4064;

/**
 * The United States wall, priced the way it is built.
 *
 * A United States house is not sandcrete blockwork: it is a timber frame at
 * 16 in centres, sheathed in OSB and lined both faces in gypsum board. The
 * blockwork package is the Nigerian method, so pricing it in dollars told a
 * United States reader the sample was not about their house. Quantities come
 * from the measured envelope: studs from the wall run at 406 mm centres plus
 * four for corners, sheathing from the gross wall, board from both faces of the
 * net wall.
 */
function usFramePackage(
  grossWallAreaM2: number,
  netWallAreaM2: number,
  wallHeightM: number,
): SamplePackage {
  const wallRunM = grossWallAreaM2 / Math.max(wallHeightM, 2);
  const studs = Math.ceil(wallRunM / US_STUD_SPACING_M) + 4;
  const sheathing = Math.ceil(grossWallAreaM2 / US_SHEET_M2);
  const boards = Math.ceil((2 * netWallAreaM2) / US_SHEET_M2);
  const lines: SampleLine[] = [
    pricedLine(
      "Framing studs 2x4x8",
      studs,
      "studs",
      "us-stud-2x4x8",
      `${round(wallRunM, 2)} m of wall at 406 mm centres over a ${wallHeightM} m height, plus four for corners`,
    ),
    pricedLine(
      "OSB wall sheathing 7/16 in",
      sheathing,
      "sheets",
      "us-osb-7-16-4x8",
      `${round(grossWallAreaM2, 2)} m² of gross wall at 2.973 m² per 4x8 sheet`,
    ),
    pricedLine(
      "Gypsum board 1/2 in",
      boards,
      "sheets",
      "us-drywall-1-2-4x8",
      `Two faces over ${round(netWallAreaM2, 2)} m² of net wall at 2.973 m² per sheet`,
    ),
  ];
  return {
    key: "structure",
    label: "Timber frame, sheathing and gypsum board",
    lines,
    total: sumCost(lines),
  };
}

export function buildHomeSamples(
  marketCode: string = SAMPLE_MARKET,
  rates: SampleRateResolver | null = null,
): HomeSamples {
  activeMarket = marketCode.toUpperCase();
  activeRates = rates;
  const { preset, totals, schedule, wallRunM } = sampleBuilding();
  const wallAreaM2 = round(totals.netWallAreaM2, 2);
  const floorAreaM2 = round(totals.floorAreaM2, 2);

  // ── Walls ──────────────────────────────────────────────────────────────
  // The wall the market actually builds: a timber stud frame with sheathing and
  // a gypsum lining in the United States, Canada and New Zealand, and the
  // market's own masonry unit everywhere else. Priced by the piece, so a stud,
  // a 4 x 8 sheet and a block are each priced as the merchant sells them.
  const wall = buildWallPackage({
    marketCode: activeMarket,
    perimeterM: round(totals.perimeterM, 2),
    wallHeightM: totals.wallHeights[0] ?? preset.wallHeightM,
    wallAreaM2,
    grossWallAreaM2: round(totals.grossWallAreaM2, 2),
    openingsAreaM2: round(totals.openingsAreaM2, 2),
    schedule,
    physicalWallRunM: wallRunM,
  });

  const blockLines: SampleLine[] = wall.lines.map((line) =>
    pricedLine(line.label, line.quantity, line.unit, line.slug, line.basis),
  );
  const blockCost = sumCost(blockLines);

  // ── Floor slab ─────────────────────────────────────────────────────────
  const side = Math.sqrt(floorAreaM2);
  const floor = calculateGermanFloor({
    market: activeMarket,
    lengthM: side,
    widthM: side,
    slabMm: 100,
    hardcoreMm: 150,
    blindingMm: 50,
    mixKey: "1:2:4",
  } as never);
  if (!floor.result) {
    throw new Error(
      `The floor sample could not be calculated: ${floor.errors.join(" ")}`,
    );
  }
  const floorResult = floor.result;
  const floorLines: SampleLine[] = [
    pricedLine(
      "Hardcore, loose",
      floorResult.layers.hardcore.purchaseCubicMetres,
      "m³",
      "hardcore-per-m3",
      `${floorResult.layers.hardcore.cubicMetres} m³ compacted at 150 mm, bought loose at 1.25 for compaction`,
    ),
    pricedLine(
      "Cement for slab and blinding",
      floorResult.cement.bags,
      "50 kg bags",
      "cement-per-bag",
      `${floorResult.mix.dryM3} m³ dry concrete at 1:2:4, plus the blinding bed`,
    ),
    pricedLine(
      "Sharp sand",
      floorResult.sand.cubicMetres,
      "m³",
      "sand-per-m3",
      `Concrete sand plus the blinding bed, each with the 5% allowance`,
    ),
    pricedLine(
      "Granite, 3/4 inch",
      floorResult.aggregate.cubicMetres,
      "m³",
      "granite-per-m3",
      `${floorResult.mix.aggregateM3} m³ aggregate share of the dry concrete`,
    ),
  ];
  const floorCost = sumCost(floorLines);

  // ── Tiers ──────────────────────────────────────────────────────────────
  const tiers: SampleTier[] = TIER_SPECS.map((baseSpec) => {
    // The ceiling follows the market's own method: POP in Nigeria, gypsum
    // drywall where the catalogue prices it.
    const spec = ceilingSpecFor(activeMarket, baseSpec.key);
    const ceiling = ceilingPackage(preset.rooms, spec);
    const walls = paintPackage(wallAreaM2, spec);
    const structure: SamplePackage =
      activeMarket === "US"
        ? usFramePackage(
            round(totals.grossWallAreaM2, 2),
            wallAreaM2,
            preset.wallHeightM,
          )
        : {
            key: "structure",
            label: "Blockwork and floor slab",
            lines: [...blockLines, ...floorLines],
            total: round(blockCost + floorCost, 2),
          };
    return {
      key: spec.key,
      label: spec.label,
      note: spec.note,
      packages: [structure, ceiling.pkg, walls],
      total: round(structure.total + ceiling.pkg.total + walls.total, 2),
    };
  });

  // The standard tier is the one the zoomed takeoffs describe.
  const standardSpec = ceilingSpecFor(activeMarket, TIER_SPECS[1].key);
  const standardCeiling = ceilingPackage(preset.rooms, standardSpec);
  const paintLitres = calculateTheoreticalLitres(
    wallAreaM2,
    PAINT_COATS,
    PAINT_COVERAGE_M2_PER_L,
  );

  return {
    building: {
      presetId: preset.id,
      label: preset.label,
      rooms: totals.roomCount,
      wallHeightM: totals.wallHeights[0] ?? preset.wallHeightM,
      wallAreaM2,
      grossWallAreaM2: round(totals.grossWallAreaM2, 2),
      openingsAreaM2: round(totals.openingsAreaM2, 2),
      floorAreaM2,
      perimeterM: round(totals.perimeterM, 2),
    },
    blockwork: {
      blockName: wall.label,
      blocks: wall.quantities.units,
      blocksPerM2: wall.quantities.unitsPerM2,
      cementBags: wall.quantities.cementBags,
      sandM3: wall.quantities.sandM3,
      mortarMix: wall.quantities.mortarMix,
      cost: blockCost,
    },
    walls: {
      system: wall.system,
      label: wall.label,
      note: wall.note,
      lines: blockLines,
    },
    floor: {
      hardcoreM3: floorResult.layers.hardcore.purchaseCubicMetres,
      blindingM3: floorResult.layers.blinding.purchaseCubicMetres,
      slabM3: floorResult.layers.slab.cubicMetres,
      cementBags: floorResult.cement.bags,
      sandM3: floorResult.sand.cubicMetres,
      graniteM3: floorResult.aggregate.cubicMetres,
      cost: floorCost,
    },
    ceiling: {
      areaM2: floorAreaM2,
      system: ceilingSystemFor(activeMarket),
      headline: ceilingHeadline(
        standardCeiling.pkg.lines,
        standardCeiling.boards,
        ceilingSystemFor(activeMarket),
      ),
      boards: standardCeiling.boards,
      cost: standardCeiling.cost,
      lines: standardCeiling.pkg.lines,
    },
    paint: {
      litres: round(paintLitres, 1),
      pails: Math.ceil(litresToBuckets(paintLitres, PAINT_PACK_LITRES)),
      areaM2: wallAreaM2,
    },
    tiers,
    market: activeMarket,
    currency: sampleCurrencyFor(activeMarket).code,
    currencySymbol: sampleCurrencyFor(activeMarket).symbol,
    priceBookVersion: BUNDLED_BOOK_VERSION,
    pricedOn: "Mixed source dates; see line-level source notes",
  };
}

// ───────────────────────────────────────────────────────────────────────────
// Building estimate: priced engine stages plus separately identified exclusions.
//
// The build-to-roof engine stops at the roof by design and says so in its own
// limitations: no plastering, no ceiling, no paint, and doors and windows are
// wall deductions only. This estimate composes the priced structural stages
// with finishing-engine quantities, while leaving design-dependent work,
// openings and unsupported local rates explicitly unpriced. The doors and
// windows are counted from the preset and shown as unpriced, because this market has no
// verified door or window rate and FRELUX does not invent one.
// ───────────────────────────────────────────────────────────────────────────

export interface FullBuildingStage {
  key: string;
  label: string;
  lines: SampleLine[];
  /** Priced subtotal for the stage, or null when nothing in it can be priced. */
  total: number | null;
  priced: boolean;
  note?: string;
}

export interface FullBuildingTier {
  key: SampleTierKey;
  label: string;
  note: string;
  stages: FullBuildingStage[];
  /** Everything the market's book can price. */
  pricedTotal: number;
  /**
   * What a buyer actually shops for, summed across every stage in the tier.
   * These are the figures a reader checks against a merchant's delivery note.
   */
  totals: {
    cementBags: number;
    sandM3: number;
    graniteM3: number;
    blocks: number;
    roofingSheets: number;
    tileBoxes: number;
    materialsCost: number;
    labourCost: number;
  };
  /** Stages shown with quantities but no rate. */
  unpriced: Array<{ label: string; detail: string }>;
}

export interface FullBuildingSample {
  building: HomeSamples["building"] & {
    lengthM: number;
    widthM: number;
    /** Storeys the house is costed over: 1 for a bungalow, 2 for a duplex. */
    storeys: number;
  };
  structure: {
    materialsTotal: number;
    labourTotal: number;
    contingency: number;
    grandTotal: number;
    stages: Array<{
      label: string;
      materials: number;
      labour: number;
      total: number;
    }>;
    priceDate: string;
    priceSource: string;
  };
  plastering: {
    areaM2: number;
    cementBags: number;
    sandM3: number;
    cost: number;
  };
  openings: { doors: number; windows: number; areaM2: number };
  tiers: FullBuildingTier[];
  market: string;
  currency: string;
  currencySymbol: string;
}

/** Sum a quantity across every line of every stage, matched by label and unit. */
function stageTotals(stages: FullBuildingStage[]): FullBuildingTier["totals"] {
  const quantity = (label: RegExp, unit?: RegExp) =>
    round(
      stages.reduce(
        (stageTotal, stage) =>
          stageTotal +
          stage.lines.reduce((lineTotal, line) => {
            if (/labour/i.test(line.label)) return lineTotal;
            if (!label.test(line.label)) return lineTotal;
            if (unit && !unit.test(line.unit)) return lineTotal;
            return lineTotal + line.quantity;
          }, 0),
        0,
      ),
      3,
    );
  const cost = (wantsLabour: boolean) =>
    round(
      stages.reduce(
        (stageTotal, stage) =>
          stageTotal +
          stage.lines.reduce((lineTotal, line) => {
            const isLabour = /labour/i.test(line.label);
            return isLabour === wantsLabour
              ? lineTotal + (line.cost ?? 0)
              : lineTotal;
          }, 0),
        0,
      ),
      2,
    );
  return {
    // Cement is bought in whole bags, so the total is rounded up rather than
    // printed to three decimal places beside whole blocks and sheets. A buyer
    // orders 267 bags for a job the mortar and concrete yields 266.022 of.
    cementBags: Math.ceil(quantity(/cement/i, /bag/i)),
    sandM3: quantity(/sand/i, /m³|m3/i),
    graniteM3: quantity(/granite|chippings/i, /m³|m3/i),
    blocks: quantity(/block/i, /block|pcs|units/i),
    roofingSheets: quantity(/sheet/i),
    tileBoxes: quantity(/tile/i, /box/i),
    materialsCost: cost(false),
    labourCost: cost(true),
  };
}

/** The floor tile a tier buys, with its rate and where the rate comes from. */
interface TileGrade {
  label: string;
  p: number;
  s: string | null;
  v: string;
  note: string;
}

/** What each tier adds beyond its ceiling and paint, in the Nigerian sample. */
const FINISH_GRADE_NOTES: Record<SampleTierKey, string> = {
  economy:
    "Mid-range 600 x 600 ceramic floor tiles, flush doors throughout and aluminium sliding windows.",
  standard:
    "Matt anti-slip 600 x 600 porcelain floor tiles, a steel security entrance door with flush internal doors, and aluminium casement windows.",
  luxury:
    "Polished premium 600 x 600 porcelain floor tiles, a steel security entrance door with hardwood panel internal doors, and double-seal uPVC casement windows.",
};

const OPENING_GRADE_NOTES: Record<SampleTierKey, string> = {
  economy:
    "Flush door sets with hardwood frames and ironmongery, and aluminium sliding windows.",
  standard:
    "An imported steel security door at the entrance, flush door sets inside, and aluminium casement windows with glass and net.",
  luxury:
    "An imported steel security door at the entrance, hardwood panel doors inside, and double-seal uPVC casement windows.",
};

/** The whole building, costed ground floor to roof, in the three tiers. */
export function buildFullBuildingSample(
  marketCode: string = SAMPLE_MARKET,
  rates: SampleRateResolver | null = null,
  /**
   * The house to cost. Defaults to the market's own two bedroom type, which is
   * what the homepage sample shows; the cost table passes the other classes
   * from the same catalogue so both read one engine.
   */
  presetOverride: BuildingPreset | null = null,
): FullBuildingSample {
  activeMarket = marketCode.toUpperCase();
  activeRates = rates;
  const { preset, totals, wallRunM } = sampleBuilding(presetOverride);
  const applied = createAppliedBuildingFromPreset(preset);
  // The schedule the masonry calculator would measure this house from, so the
  // full sample and the calculator agree on its block count.
  const schedule = applied.schedule;
  const envelope = derivedBuildingEnvelope(applied);
  if ("reason" in envelope) {
    throw new Error(
      `The building envelope could not be read: ${envelope.reason}`,
    );
  }
  const lengthM = envelope.lengthM;
  const widthM = envelope.widthM;
  const wallAreaM2 = round(totals.netWallAreaM2, 2);
  const floorAreaM2 = round(totals.floorAreaM2, 2);
  // A duplex is two storeys over half the floor area. The envelope already
  // sizes its footprint that way, so the storey count is read back from it
  // rather than guessed from the label. Costing a duplex as one storey over
  // that half footprint put it below a bungalow with the same bedrooms.
  const footprintM2 = Math.max(1, lengthM * widthM);
  const storeys = Math.max(1, Math.round(floorAreaM2 / footprintM2));

  // Openings, counted from the preset's own room defaults.
  let doors = 0;
  let windows = 0;
  for (const room of preset.rooms) {
    const qty = room.quantity ?? 1;
    doors += (room.doors ?? 0) * qty;
    windows += (room.windows ?? 0) * qty;
  }

  // ── Structure to roof ──────────────────────────────────────────────────
  const structure = calculateBuildToRoof({
    project_name: `${preset.label} (homepage sample)`,
    location: "Lagos",
    market_code: activeMarket,
    building_type: storeys > 1 ? "duplex" : "bungalow",
    number_of_floors: storeys,
    measurement_unit: "m",
    building_length: lengthM,
    building_width: widthM,
    floor_to_floor_height: totals.wallHeights[0] ?? preset.wallHeightM,
    wall_thickness: 0.225,
    // The engine multiplies internal wall length by the storey count, so it
    // takes one floor's run; the room schedule's run covers every floor.
    // The template's own partition run, per storey. The room schedule holds
    // each partition from both rooms it divides, so taking the envelope off
    // its run left every partition counted twice.
    internal_wall_length: applied.template
      ? applied.template.internalWallLengthM
      : Math.max(0, (totals.wallRunM / storeys - envelope.perimeterM) / 2),
    internal_wall_thickness: 0.225,
    openings: [],
    foundation_type: "strip_footing",
    foundation_depth: 0.9,
    foundation_width: 0.675,
    footing_thickness: 0.225,
    blinding_thickness: 0.05,
    hardcore_thickness: 0.15,
    dpc_length: envelope.perimeterM,
    block_size: "9inch",
    block_length: 18,
    block_height: 9,
    block_width: 9,
    concrete_mix_cement: 1,
    concrete_mix_sand: 2,
    concrete_mix_granite: 4,
    mortar_mix_cement: 1,
    mortar_mix_sand: 5,
    roof_type: "gable",
    roof_pitch_degrees: 20,
    roof_overhang: 0.6,
    roofing_material: "long_span_aluminium",
    structural_members: [],
    has_engineer_schedule: false,
    contingency_percent: 5,
  } as never);

  // ── Plastering, both faces of the measured wall area ────────────────────
  const plasterAreaM2 = round(wallAreaM2 * 2, 2);
  const plastering = calculatePlasteringTakeoff({
    marketCode: activeMarket,
    surfaceAreaM2: plasterAreaM2,
    applicationType: "sand_cement",
    thicknessMm: 12,
    coats: 2,
    mixRatio: "1:4",
    wastePercent: 5,
  } as never);
  const plasterLines: SampleLine[] = [
    pricedLine(
      "Cement for plaster",
      plastering.cementBagsRequired,
      "50 kg bags",
      "cement-per-bag",
      `${plasterAreaM2} m² at 12 mm and two coats, 1:4 mortar, 5% waste`,
    ),
    pricedLine(
      "Sharp sand for plaster",
      plastering.sandVolumeM3,
      "m³",
      "sand-per-m3",
      `Sand share of ${round(plastering.dryMortarVolumeM3, 2)} m³ of dry mortar`,
    ),
  ];
  const plasterCost = sumCost(plasterLines);

  // ── Stages common to every tier ────────────────────────────────────────
  // Every stage is shown as the engine's own material and labour lines. A
  // single "materials package" hid the cement, sand, blocks and roofing sheets
  // a reader is actually buying, which is the whole point of a sample.
  const structureStages: FullBuildingStage[] = structure.stages
    .filter((stage) => stage.materials.length + stage.labour.length > 0)
    .map((stage) => {
      const materialLines: SampleLine[] = stage.materials.map((m) => ({
        label: m.label,
        quantity: round(m.final_quantity, 3),
        unit: m.unit,
        rate: m.unit_price > 0 ? m.unit_price : null,
        cost: m.unit_price > 0 ? round(m.total_cost, 2) : null,
        source:
          `Build-to-Roof engine · ${structure.price_source ?? "engine prices"} · ${structure.price_date ?? ""}`.trim(),
        basis: `${round(m.base_quantity, 3)} ${m.unit} plus ${m.wastage_percent}% waste`,
      }));
      const labourLines: SampleLine[] = stage.labour.map((l) => ({
        label: /labour/i.test(l.label) ? l.label : `${l.label} labour`,
        quantity: round(l.quantity, 3),
        unit: l.unit,
        rate: l.rate > 0 ? l.rate : null,
        cost: l.rate > 0 ? round(l.total_cost, 2) : null,
        source: "Build-to-Roof labour rates, Nigerian market",
        basis: `${round(l.quantity, 3)} ${l.unit} at the engine's task rate`,
      }));
      const takeoff = structure.suspended_floor_takeoff;
      return {
        key: `btr-${stage.stage}`,
        label: stage.stage_label,
        lines: [...materialLines, ...labourLines],
        total: round(stage.stage_total, 2),
        priced: true,
        ...(stage.stage === "suspended_floors" && takeoff
          ? {
              note: `A ${takeoff.slab.thicknessMm} mm slab over ${takeoff.slab.netAreaM2} m² and a dog-leg stair of ${takeoff.stair.layout.risers} risers at ${takeoff.stair.layout.riserMm} mm (${takeoff.stair.layout.rules.code}), designed by FRELUX's slab designer. Preliminary: a structural engineer must design the slab, stair and supporting beams before anything is ordered.`,
            }
          : {}),
      };
    });

  // ── Lintel casting ─────────────────────────────────────────────────────
  // The build-to-roof engine has no lintel stage, so it is computed here from
  // the openings the preset already counts: a standard opening width plus a
  // 150 mm bearing each side, a 225 x 150 mm section, 1:2:4 concrete. The mix
  // figures come from the engine's own concreteToMaterials, not a table typed
  // here, so the yields match every other concrete line in the sample.
  const DOOR_WIDTH_M = 0.9;
  const WINDOW_WIDTH_M = 1.2;
  const LINTEL_BEARING_M = 0.15;
  const lintelLengthM = round(
    doors * (DOOR_WIDTH_M + LINTEL_BEARING_M * 2) +
      windows * (WINDOW_WIDTH_M + LINTEL_BEARING_M * 2),
    3,
  );
  const lintelVolumeM3 = round(lintelLengthM * 0.225 * 0.15, 3);
  const lintelMix = concreteToMaterials(lintelVolumeM3, 1, 2, 4);
  // Nominal detailing for short domestic openings: four Y12 bars and links at
  // 200 mm. It is a takeoff basis, not a design: the engineer's lintel schedule
  // replaces it, and longer spans or point loads need their own design.
  const LINTEL_MAIN_BARS = 4;
  const LINTEL_LAP_WASTE_PERCENT = 10;
  const LINTEL_LINK_SPACING_M = 0.2;
  const LINTEL_WIRE_KG_PER_TONNE = 10;
  const Y12_KG_PER_M = 0.888;
  const lintelBarRunM = lintelLengthM * LINTEL_MAIN_BARS;
  const lintelBarLengths = Math.ceil(
    (lintelBarRunM * (1 + LINTEL_LAP_WASTE_PERCENT / 100)) / 12,
  );
  const lintelSteelKg = lintelBarLengths * 12 * Y12_KG_PER_M;
  const lintelWireKg = Math.ceil(
    (lintelSteelKg / 1000) * LINTEL_WIRE_KG_PER_TONNE,
  );
  const lintelLinks =
    doors *
      (Math.floor(
        (DOOR_WIDTH_M + LINTEL_BEARING_M * 2) / LINTEL_LINK_SPACING_M,
      ) +
        1) +
    windows *
      (Math.floor(
        (WINDOW_WIDTH_M + LINTEL_BEARING_M * 2) / LINTEL_LINK_SPACING_M,
      ) +
        1);
  const lintelFormworkM2 = round(lintelLengthM * (0.225 + 2 * 0.15), 2);
  const lintelLines: SampleLine[] = [
    {
      label: "Lintel length",
      quantity: lintelLengthM,
      unit: "m",
      rate: null,
      cost: null,
      source: "Computed from the opening count",
      basis: `${doors} doors at ${DOOR_WIDTH_M} m and ${windows} windows at ${WINDOW_WIDTH_M} m, plus a ${LINTEL_BEARING_M * 1000} mm bearing each side`,
    },
    {
      label: "Lintel concrete",
      quantity: lintelVolumeM3,
      unit: "m³",
      rate: null,
      cost: null,
      source: "225 x 150 mm section, 1:2:4",
      basis: `${lintelLengthM} m of lintel at 225 x 150 mm`,
    },
    pricedLine(
      "Cement for lintels",
      lintelMix.cement_bags,
      "50 kg bags",
      "cement-per-bag",
      `${lintelVolumeM3} m³ of 1:2:4 concrete`,
    ),
    pricedLine(
      "Sharp sand for lintels",
      lintelMix.sand_m3,
      "m³",
      "sand-per-m3",
      `${lintelVolumeM3} m³ of 1:2:4 concrete`,
    ),
    pricedLine(
      "Granite for lintels",
      lintelMix.granite_m3,
      "m³",
      "granite-per-m3",
      `${lintelVolumeM3} m³ of 1:2:4 concrete`,
    ),
    pricedLine(
      "12 mm bars for lintels, 12 m lengths",
      lintelBarLengths,
      "lengths",
      "rebar-12mm-per-length",
      `${LINTEL_MAIN_BARS} Y12 bars along ${lintelLengthM} m of lintel = ${round(lintelBarRunM, 1)} m, plus ${LINTEL_LAP_WASTE_PERCENT}% for laps and cutting, in 12 m lengths`,
    ),
    {
      label: "Links for lintels",
      quantity: lintelLinks,
      unit: "nr",
      rate: null,
      cost: null,
      source: "Counted only: the book has no rate for link bar",
      basis: `One link every ${LINTEL_LINK_SPACING_M * 1000} mm along each lintel, plus one at each end`,
    },
    pricedLine(
      "Binding wire for lintels",
      lintelWireKg,
      "kg",
      "binding-wire-per-kg",
      `${LINTEL_WIRE_KG_PER_TONNE} kg per tonne of bar over ${round(lintelSteelKg, 1)} kg of Y12 (0.888 kg/m)`,
    ),
    pricedLine(
      "Lintel formwork",
      lintelFormworkM2,
      "m²",
      "formwork-per-m2",
      `Soffit plus two sides, (0.225 + 2 x 0.15) m x ${lintelLengthM} m, one use`,
    ),
  ];
  const lintelStage: FullBuildingStage = {
    key: "lintels",
    label: "Lintel casting",
    lines: lintelLines,
    total: sumCost(lintelLines),
    priced: sumCost(lintelLines) > 0,
    note: "Concrete, main bars, binding wire and formwork priced from the bundled book on nominal detailing (four Y12 bars, links at 200 mm). Links are counted but not priced, and casting labour is quoted by the gang and not included. The engineer's lintel schedule replaces this detailing.",
  };
  const roofingIndex = structureStages.findIndex((stage) =>
    /roof/i.test(stage.label),
  );
  if (roofingIndex >= 0) structureStages.splice(roofingIndex, 0, lintelStage);
  else structureStages.push(lintelStage);

  // The engine's grand total carries trade labour and the contingency on top of
  // the per-stage figures. Reconciling them here keeps the sample's
  // total equal to the calculator's, instead of quietly dropping the overhead.
  const stageSum = structure.stages.reduce((t, s2) => t + s2.stage_total, 0);
  const overhead = round(structure.grand_total - stageSum, 2);
  if (overhead > 0) {
    structureStages.push({
      key: "btr-overhead",
      label: "Preliminaries, supervision and contingency",
      lines: [
        {
          label: "Site labour, supervision and contingency",
          quantity: 1,
          unit: "package",
          rate: overhead,
          cost: overhead,
          source: "Build-to-Roof engine totals",
          basis:
            "The engine's grand total less its per-stage totals: skilled and unskilled site labour, supervision and the 5% contingency",
        },
      ],
      total: overhead,
      priced: true,
    });
  }

  // ── One wall takeoff for the whole page ────────────────────────────────
  // The build-to-roof engine derives wall geometry from the footprint and the
  // internal run, so for this bungalow it counted 3,064 blocks while the
  // masonry sample measured 2,842 for the same walls: it was not deducting the
  // doors and windows, and it allows 2% waste where the masonry takeoff allows
  // 5%. Two samples of one house cannot disagree about how many blocks it has,
  // so the wall stage now reads the same takeoff sample 2 shows: the net wall
  // area from the building schedule, the market's own wall system, 5% waste.
  const wallTakeoff = buildWallPackage({
    marketCode: activeMarket,
    perimeterM: round(totals.perimeterM, 2),
    wallHeightM: totals.wallHeights[0] ?? preset.wallHeightM,
    wallAreaM2,
    grossWallAreaM2: round(totals.grossWallAreaM2, 2),
    openingsAreaM2: round(totals.openingsAreaM2, 2),
    schedule,
    physicalWallRunM: wallRunM,
  });
  const measuredBlocks = Math.round(wallTakeoff.quantities.units);
  let engineWallTotal = 0;
  const wallStageIndex = structureStages.findIndex((stage) =>
    /wall/i.test(stage.label),
  );
  if (wallStageIndex >= 0) {
    const engineWallStage = structureStages[wallStageIndex];
    engineWallTotal = engineWallStage.total ?? 0;
    // The engine's own vocabulary for these lines, so the wall reads like the
    // rest of the structure instead of carrying a merchant's product name.
    const wallLabel = (label: string) =>
      /block/i.test(label)
        ? "Blocks (walls)"
        : /cement/i.test(label)
          ? "Cement (wall mortar)"
          : /sand/i.test(label)
            ? "Sand (wall mortar)"
            : `Walls: ${label}`;
    const wallMaterials: SampleLine[] = wallTakeoff.lines.map((line) =>
      pricedLine(
        wallLabel(line.label),
        line.quantity,
        line.unit,
        line.slug,
        line.basis,
      ),
    );
    // The engine's own per-block labour rate is kept and applied to the
    // measured count, so the gang is paid for the blocks the house has.
    const wallLabour: SampleLine[] = engineWallStage.lines
      .filter((line) => /labour/i.test(line.label))
      .map((line) => {
        const rate = line.rate ?? 0;
        return {
          ...line,
          quantity: measuredBlocks,
          cost: rate > 0 ? round(measuredBlocks * rate, 2) : null,
          basis: `${measuredBlocks} blocks from the measured wall takeoff, at the engine's per-block rate`,
        };
      });
    const wallLines = [...wallMaterials, ...wallLabour];
    structureStages[wallStageIndex] = {
      ...engineWallStage,
      lines: wallLines,
      total: sumCost(wallLines),
      note: `The blockwork takeoff sample 2 shows: ${measuredBlocks.toLocaleString("en-GB")} blocks over ${wallAreaM2} m² of net wall after openings, in the wall system this market builds, with 5% waste.`,
    };
  }
  // How far the measured wall takeoff moves the engine's own wall stage, so
  // the grand total follows the substitution instead of absorbing it.
  const wallDelta =
    wallStageIndex >= 0
      ? round((structureStages[wallStageIndex].total ?? 0) - engineWallTotal, 2)
      : 0;

  const plasterStage: FullBuildingStage = {
    key: "plastering",
    label: "Plastering",
    lines: plasterLines,
    total: plasterCost,
    priced: true,
    note: "Both faces of the measured wall area, materials only; plastering labour is quoted by the gang.",
  };

  // ── Doors, windows and carpentry ───────────────────────────────────────
  // Counted from the preset's own room defaults, then priced from the
  // Buildocrat rate book (25 November 2026). A flush door is supplied as a set
  // with its hardwood frame and ironmongery, so the frame is not counted twice;
  // a casement window is priced by the square metre of its opening.
  const WINDOW_AREA_M2 = 1.2 * 1.2;
  const windowAreaM2 = round(windows * WINDOW_AREA_M2, 2);
  // Nigerian finish grades are published Buildocrat rates; another market has
  // none, so every tier there keeps the market's own recorded door and window
  // prices rather than borrowing naira figures.
  const gradedMarket = activeMarket === "NG";
  const gradeLine = (
    grade: FinishGradeRate,
    quantity: number,
    basis: string,
  ): SampleLine => ({
    label: grade.label,
    quantity: round(quantity, 3),
    unit: grade.unit,
    rate: grade.rate,
    cost: round(quantity * grade.rate, 2),
    source: `${grade.source} · market range ${grade.range}`,
    basis,
  });
  const entranceDoors = Math.min(1, doors);
  const buildOpeningsStage = (tier: SampleTierKey): FullBuildingStage => {
    const upgraded = gradedMarket && tier !== "economy";
    const internalDoors = upgraded ? doors - entranceDoors : doors;
    const doorLines: SampleLine[] = [];
    if (upgraded) {
      doorLines.push(
        gradeLine(
          NG_FINISH_GRADES.doorSteelSecurity,
          entranceDoors,
          "One imported steel security door at the main entrance",
        ),
      );
    }
    if (gradedMarket && tier === "luxury") {
      doorLines.push(
        gradeLine(
          NG_FINISH_GRADES.doorHardwoodPanel,
          internalDoors,
          `${internalDoors} internal doors, counted from the room defaults`,
        ),
      );
    } else if (internalDoors > 0) {
      doorLines.push(
        pricedLine(
          "Flush doors with hardwood frames and ironmongery",
          internalDoors,
          "sets",
          "flush-door-900x2100",
          `${internalDoors} doors at 900 x 2100 mm, counted from the room defaults`,
        ),
      );
    }
    const windowBasis = `${windows} windows at ${WINDOW_AREA_M2} m² each`;
    const windowLine =
      gradedMarket && tier === "economy"
        ? gradeLine(
            NG_FINISH_GRADES.windowAluminiumSliding,
            windowAreaM2,
            windowBasis,
          )
        : gradedMarket && tier === "luxury"
          ? gradeLine(
              NG_FINISH_GRADES.windowUpvcCasement,
              windowAreaM2,
              windowBasis,
            )
          : pricedLine(
              "Aluminium casement windows, glass and net, supply and fix",
              windowAreaM2,
              "m²",
              "aluminium-casement-window-m2",
              windowBasis,
            );
    const openingLines: SampleLine[] = [
      ...doorLines,
      {
        label: "Window openings",
        quantity: windowAreaM2,
        unit: "m²",
        rate: null,
        cost: null,
        source: "Computed from the opening count",
        basis: `${windows} windows at an assumed 1.2 x 1.2 m opening`,
      },
      windowLine,
    ];
    return {
      key: "openings",
      label: "Doors, windows and carpentry",
      lines: openingLines,
      total: sumCost(openingLines),
      priced: sumCost(openingLines) > 0,
      note: gradedMarket
        ? `Priced from the Buildocrat rate book, ${NG_FINISH_GRADE_DATE}. ${OPENING_GRADE_NOTES[tier]} Window sizes are the standard 1.2 x 1.2 m assumed here; enter your own schedule in the door and window calculator for other sizes. Roof timber is priced in the Roofing stage.`
        : "Doors and windows priced from this market's recorded rates where it has them. Window sizes are the standard 1.2 x 1.2 m assumed here; enter your own schedule in the door and window calculator for other sizes. Roof timber is priced in the Roofing stage.",
    };
  };

  // ── Tiling, plumbing and electrical ──────────────────────────
  // These three finish and service stages are what turn a structure into a
  // building, and FRELUX calculates all of them. Each is sized by the same
  // engine its calculator runs, in the same market, with the same rules.
  // Where this market has no verified rate the stage says so and stays out of
  // the priced total rather than borrowing a number from somewhere else.
  const toilets = preset.rooms.reduce(
    (count, room) =>
      room.spaceType === "toilet" ? count + (room.quantity ?? 1) : count,
    0,
  );

  // Floor tiling across the whole floor area, 600 x 600 tiles laid on
  // adhesive. A market with no recorded tile rate leaves the tiles unpriced and
  // says so; adhesive, grout and spacers are priced from the tile catalogue.
  const tileMaterial = (category: string) =>
    BUNDLED_TILE_MATERIALS.find(
      (material) =>
        material.market === activeMarket && material.category === category,
    );
  const adhesive = tileMaterial("adhesive");
  const grout = tileMaterial("grout");
  const spacer = tileMaterial("spacer");
  const cementTile = tileMaterial("cement");
  const sandTile = tileMaterial("sand");
  // A line with no cost and no rate is a quantity note, not an unpriced item;
  // the same figure already appears in the priced line's basis, so it is not
  // repeated as a line that reads like a gap.
  const pricedLinesOnly = (stage: FullBuildingStage): FullBuildingStage => ({
    ...stage,
    lines: stage.lines.filter(
      (line) => line.cost !== null || line.rate !== null,
    ),
  });

  // Tiling is measured room by room from the catalogue's own room schedule,
  // not from a square of the total floor area: a 5.2 x 3.8 m parlour and a
  // 3.0 x 3.0 m bedroom do not tile the same way, and neither does their waste.
  // The book prices porcelain by the square metre; the engine buys it by the
  // box. A 600 x 600 box of four covers 1.44 m², and that conversion is shown
  // in the line's basis rather than hidden inside the rate.
  // The tile grade is the tier's; everything else in the takeoff is shared.
  const buildTilingStage = (grade: TileGrade | null): FullBuildingStage => {
    const tileBook = grade;
    const TILE_M2_PER_BOX = 4 * 0.6 * 0.6;
    const tilePricePerBox = tileBook
      ? round(tileBook.p * TILE_M2_PER_BOX, 2)
      : 0;
    const tileInput = {
      surfaceType: "floor" as const,
      method: "adhesive" as const,
      unit: "meters" as const,
      tileWidthMm: 600,
      tileHeightMm: 600,
      tileThicknessMm: 9,
      jointWidthMm: 3,
      wasteMargin: 10,
      tilesPerBox: 4,
      tilePricePerBox,
      adhesiveCoverageRate: adhesive?.coverageRate ?? 0,
      adhesivePricePerBag: adhesive?.unitPrice ?? 0,
      cementCoverageRate: cementTile?.coverageRate ?? 0,
      cementPricePerBag: cementTile?.unitPrice ?? 0,
      cementPackageSize: cementTile?.packageSize ?? 50,
      sandCoverageRate: sandTile?.coverageRate ?? 0,
      sandPricePerBag: sandTile?.unitPrice ?? 0,
      sandPackageSize: sandTile?.packageSize ?? 1,
      groutCoverageRate: grout?.coverageRate ?? 0,
      groutPricePerKg: grout?.unitPrice ?? 0,
      spacerPricePerPack: spacer?.unitPrice ?? 0,
      spacerCoverageRate: spacer?.coverageRate ?? 0,
      marketCode: activeMarket,
    };
    const tiling = preset.rooms.reduce(
      (acc, room) => {
        const result = calculateTile(
          {
            ...tileInput,
            length: room.lengthM,
            width: room.widthM,
            quantity: room.quantity ?? 1,
          } as never,
          BUNDLED_TILE_MATERIALS as never,
          sampleCurrencyFor(activeMarket).code,
          sampleCurrencyFor(activeMarket).symbol,
        );
        return {
          boxesNeeded: acc.boxesNeeded + result.boxesNeeded,
          tilesNeeded: acc.tilesNeeded + result.tilesNeeded,
          tileCost: acc.tileCost + (result.tileCost ?? 0),
          adhesiveNeeded: acc.adhesiveNeeded + result.adhesiveNeeded,
          adhesiveCost: acc.adhesiveCost + result.adhesiveCost,
          cementNeeded: acc.cementNeeded + (result.cementNeeded ?? 0),
          cementCost: acc.cementCost + (result.cementCost ?? 0),
          sandNeeded: acc.sandNeeded + (result.sandNeeded ?? 0),
          sandCost: acc.sandCost + (result.sandCost ?? 0),
          sandVolumeM3: acc.sandVolumeM3 + (result.sandVolumeM3 ?? 0),
          groutNeeded: acc.groutNeeded + result.groutNeeded,
          groutCost: acc.groutCost + result.groutCost,
          spacerNeeded: acc.spacerNeeded + (result.spacerNeeded ?? 0),
          spacerCost: acc.spacerCost + result.spacerCost,
          wasteAmount: acc.wasteAmount + result.wasteAmount,
          surfaceArea: acc.surfaceArea + result.surfaceArea,
          labourCost: acc.labourCost + (result.labourCost ?? 0),
          materialCost: acc.materialCost + result.materialCost,
        };
      },
      {
        boxesNeeded: 0,
        tilesNeeded: 0,
        tileCost: 0,
        adhesiveNeeded: 0,
        adhesiveCost: 0,
        cementNeeded: 0,
        cementCost: 0,
        sandNeeded: 0,
        sandCost: 0,
        sandVolumeM3: 0,
        groutNeeded: 0,
        groutCost: 0,
        spacerNeeded: 0,
        spacerCost: 0,
        wasteAmount: 0,
        surfaceArea: 0,
        labourCost: 0,
        materialCost: 0,
      },
    );
    const roomSchedule = preset.rooms
      .map(
        (room) =>
          `${room.label} ${round(room.lengthM, 2)} x ${round(room.widthM, 2)} m${(room.quantity ?? 1) > 1 ? ` x${room.quantity}` : ""}`,
      )
      .join(", ");

    // Laying labour is priced from the tile catalogue's own labour rows, the same
    // way the POP stage prices its installer, rather than being left at zero.
    const tileLabourRate = BUNDLED_TILE_MATERIALS.filter(
      (material) =>
        material.market === activeMarket && material.category === "labour",
    ).reduce((sum, material) => sum + Number(material.labourPerSqm ?? 0), 0);
    const tileLabourCost = round(tiling.surfaceArea * tileLabourRate, 2);

    const tileLines: SampleLine[] = [
      {
        label: "Room schedule measured for tiling",
        quantity: preset.rooms.reduce((n, r) => n + (r.quantity ?? 1), 0),
        unit: "rooms",
        rate: null,
        cost: null,
        source: "Building catalogue preset",
        basis: roomSchedule,
      },
      {
        label: grade?.label ?? "Floor tiles, 600 x 600 porcelain",
        quantity: tiling.boxesNeeded,
        unit: "boxes",
        rate: tileBook ? tilePricePerBox : null,
        cost: tileBook ? round(tiling.tileCost, 2) : null,
        source: tileBook
          ? `${tileBook.s ?? "bundled book"} · recorded ${tileBook.v}`
          : `No ${activeMarket} price in the bundled book for porcelain tiles`,
        basis: `${round(tiling.surfaceArea, 2)} m² over ${tiling.tilesNeeded} tiles at 4 per box plus ${round(tiling.wasteAmount, 2)} m² waste; ${round(tileBook?.p ?? 0, 2)} per m² x ${TILE_M2_PER_BOX} m² per box`,
      },
      {
        label: "Tile adhesive",
        quantity: tiling.adhesiveNeeded,
        unit: "bags",
        rate: adhesive?.unitPrice ?? null,
        cost: tiling.adhesiveCost,
        source: adhesive
          ? `Bundled tile catalogue · ${adhesive.name}`
          : "unpriced",
        basis: `${adhesive?.coverageRate ?? 0} m² per bag`,
      },
      {
        label: "Cement for tile bedding",
        quantity: round(tiling.cementNeeded, 2),
        unit: "bags",
        rate: cementTile?.unitPrice ?? null,
        cost: round(tiling.cementCost, 2),
        source: cementTile
          ? `Bundled tile catalogue · ${cementTile.name}`
          : "unpriced",
        basis: `${cementTile?.coverageRate ?? 0} m² per bag`,
      },
      {
        label: "Sand for tile bedding",
        quantity: round(tiling.sandNeeded, 2),
        unit: "bags",
        rate: sandTile?.unitPrice ?? null,
        cost: round(tiling.sandCost, 2),
        source: sandTile
          ? `Bundled tile catalogue · ${sandTile.name}`
          : "unpriced",
        basis: `${round(tiling.sandVolumeM3, 2)} m³ of bedding sand`,
      },
      {
        label: "Grout",
        quantity: tiling.groutNeeded,
        unit: "kg",
        rate: grout?.unitPrice ?? null,
        cost: tiling.groutCost,
        source: grout ? `Bundled tile catalogue · ${grout.name}` : "unpriced",
        basis: `${grout?.coverageRate ?? 0} m² per kg`,
      },
      {
        label: "Tile spacers",
        quantity:
          spacer?.unitPrice && spacer.unitPrice > 0
            ? round(tiling.spacerCost / spacer.unitPrice, 2)
            : tiling.spacerNeeded,
        unit: "packs",
        rate: spacer?.unitPrice ?? null,
        cost: tiling.spacerCost,
        source: spacer ? `Bundled tile catalogue · ${spacer.name}` : "unpriced",
        basis: `${spacer?.coverageRate ?? 0} m² per pack`,
      },
      {
        label: "Tiling labour",
        quantity: round(tiling.surfaceArea, 2),
        unit: "m²",
        rate: tileLabourRate > 0 ? tileLabourRate : null,
        cost: tileLabourCost > 0 ? tileLabourCost : null,
        source: "Bundled tile catalogue labour rates",
        basis: `Installer and helper at the catalogue's per-m² rates over ${round(tiling.surfaceArea, 2)} m²`,
      },
    ].filter((line) => line.quantity > 0 || (line.cost ?? 0) > 0);

    return {
      key: "tiling",
      label: "Floor tiling",
      lines: tileLines,
      total: round(
        tiling.tileCost +
          tiling.adhesiveCost +
          tiling.cementCost +
          tiling.sandCost +
          tiling.groutCost +
          tiling.spacerCost +
          tileLabourCost,
        2,
      ),
      priced: true,
      note: `Measured room by room from the catalogue's room schedule. ${grade?.note ?? "This market has no recorded porcelain tile price, so the tiles are counted and left unpriced."} Adhesive, grout, spacers and laying labour are priced from the tile catalogue. Change the tile in the tile calculator if you are specifying a different grade.`,
    };
  };

  // Electrical installation, sized by the electrical engine from the room
  // schedule and priced from the bundled book.
  const bedrooms = preset.rooms.reduce(
    (n, r) => (r.spaceType === "bedroom" ? n + (r.quantity ?? 1) : n),
    0,
  );
  const parlours = preset.rooms.reduce(
    (n, r) => (r.spaceType === "parlour" ? n + (r.quantity ?? 1) : n),
    0,
  );
  const lightingPoints = bedrooms * 2 + parlours * 3 + toilets + 1;
  const socketPoints = bedrooms * 3 + parlours * 4 + 1;
  // Priced from Buildocrat's published installed rates, which cover the cable,
  // the conduit, the accessory and the electrician's labour for each point.
  // The counts come from the room schedule above, the same counts the
  // electrical engine sizes.
  const electrical = electricalSchedule({
    lightingPoints,
    socketPoints,
    dedicatedPoints: toilets + 1,
    boards: 1,
    earthPoints: 1,
    subMainM: 15,
    wcSuites: 0,
    basins: 0,
    showers: 0,
    kitchenSinks: 0,
    coldWaterPoints: 0,
    soilWastePoints: 0,
    drainageM: 0,
  });
  const electricalStage: FullBuildingStage = {
    key: "electrical",
    label: "Electrical installation",
    lines: electrical.lines,
    total: electrical.total,
    priced: true,
    note: `Priced at ${NG_SERVICE_RATE_BOOK} installed rates (${NG_SERVICE_RATE_DATE}, Abuja): each rate already includes the material, the waste and the electrician's labour, and the sample's preliminaries and contingency are applied once, above.`,
  };

  // Plumbing, priced from the same published installed rates. The counts come
  // from the room schedule: one suite, basin, shower and soil point per toilet
  // and bath, one kitchen sink, and the measured runs.
  const plumbing = plumbingSchedule({
    lightingPoints: 0,
    socketPoints: 0,
    dedicatedPoints: 0,
    boards: 0,
    earthPoints: 0,
    subMainM: 0,
    wcSuites: toilets,
    basins: toilets,
    showers: toilets,
    kitchenSinks: 1,
    coldWaterPoints: toilets + 1,
    soilWastePoints: toilets,
    drainageM: 10,
  });
  const plumbingStage: FullBuildingStage = {
    key: "plumbing",
    label: "Plumbing installation",
    lines: plumbing.lines,
    total: plumbing.total,
    priced: true,
    note: `Priced at ${NG_SERVICE_RATE_BOOK} installed rates (${NG_SERVICE_RATE_DATE}, Abuja): fixtures are supplied, fixed and connected, and the rates include the plumber's labour.`,
  };

  const servicesStages: FullBuildingStage[] = [
    pricedLinesOnly(plumbingStage),
    pricedLinesOnly(electricalStage),
  ];

  // The floor tile each tier buys. Nigeria has three published grades; another
  // market prices its own recorded porcelain, the same in every tier, rather
  // than borrowing a naira grade.
  const bookTile = getBundledPrice("porcelain-tile-600x600-m2", activeMarket);
  const bookTileGrade: TileGrade | null = bookTile
    ? {
        label: "Floor tiles, 600 x 600 polished porcelain, premium",
        p: bookTile.p,
        s: bookTile.s,
        v: bookTile.v,
        note: `Tiles are priced at ${round(bookTile.p, 2)} per m² (${bookTile.s ?? "bundled book"}), converted to the 1.44 m² box the engine buys.`,
      }
    : null;
  const nigerianTile = (grade: FinishGradeRate): TileGrade => ({
    label: grade.label,
    p: grade.rate,
    s: `${grade.source} · market range ${grade.range}`,
    v: NG_FINISH_GRADE_DATE,
    note: `Tiles are priced at ${grade.rate.toLocaleString("en-NG")} per m² (Buildocrat rate book, ${NG_FINISH_GRADE_DATE}, market range ${grade.range}), converted to the 1.44 m² box the engine buys.`,
  });
  const tileGradeFor = (tier: SampleTierKey): TileGrade | null => {
    if (!gradedMarket) return bookTileGrade;
    if (tier === "economy") return nigerianTile(NG_FINISH_GRADES.tileMidRange);
    if (tier === "standard")
      return nigerianTile(NG_FINISH_GRADES.tileMattPorcelain);
    return bookTileGrade;
  };

  const tiers: FullBuildingTier[] = TIER_SPECS.map((spec) => {
    const ceiling = ceilingPackage(
      preset.rooms,
      ceilingSpecFor(activeMarket, spec.key),
    );
    const walls = paintPackage(wallAreaM2, spec);
    const ceilingStage: FullBuildingStage = {
      key: "ceiling",
      label: "Ceiling",
      lines: ceiling.pkg.lines,
      total: ceiling.pkg.total,
      priced: true,
    };
    const wallStage: FullBuildingStage = {
      key: "walls",
      label: "Wall paint",
      lines: walls.lines,
      total: walls.total,
      priced: true,
    };
    const tilingStage = buildTilingStage(tileGradeFor(spec.key));
    const openingsStage = buildOpeningsStage(spec.key);
    const stages = [
      ...structureStages,
      plasterStage,
      ceilingStage,
      tilingStage,
      ...servicesStages,
      wallStage,
      openingsStage,
    ];
    const pricedTotal = round(
      stages.reduce((total, stage) => total + (stage.total ?? 0), 0),
      2,
    );
    return {
      key: spec.key,
      label: spec.label,
      note: gradedMarket
        ? `${spec.note} ${FINISH_GRADE_NOTES[spec.key]}`
        : spec.note,
      stages,
      pricedTotal,
      totals: stageTotals(stages),
      unpriced: [
        {
          label: "Reinforced-concrete frame and reinforcement",
          detail:
            "Columns, beams other than the lintels, their reinforcement and formwork require a project-specific engineer's schedule; no quantities or prices are assumed here",
        },
        ...(storeys > 1 && !structure.suspended_floor_takeoff
          ? [
              {
                label: "Suspended floor slab and staircase",
                detail:
                  "The upper floor slab and the stair need the engineer's slab and stair design; no thickness, reinforcement or price is assumed here",
              },
            ]
          : []),
      ],
    };
  });

  return {
    building: {
      presetId: preset.id,
      label: preset.label,
      rooms: totals.roomCount,
      wallHeightM: totals.wallHeights[0] ?? preset.wallHeightM,
      wallAreaM2,
      grossWallAreaM2: round(totals.grossWallAreaM2, 2),
      openingsAreaM2: round(totals.openingsAreaM2, 2),
      floorAreaM2,
      perimeterM: round(totals.perimeterM, 2),
      lengthM: round(lengthM, 2),
      widthM: round(widthM, 2),
      storeys,
    },
    structure: {
      materialsTotal: round(structure.materials_total, 2),
      labourTotal: round(structure.labour_total, 2),
      // The engine's own contingency, not a re-derivation: this expression
      // used to subtract the same two figures from themselves and report zero.
      contingency: round(structure.contingency, 2),
      grandTotal: round(structure.grand_total + wallDelta, 2),
      stages: structure.stages.map((stage) => ({
        label: stage.stage_label,
        materials: round(stage.materials_total, 2),
        labour: round(stage.labour_total, 2),
        total: round(stage.stage_total, 2),
      })),
      priceDate: structure.price_date ?? DEFAULT_PRICES.price_date,
      priceSource: structure.price_source ?? DEFAULT_PRICES.price_source,
    },
    plastering: {
      areaM2: plasterAreaM2,
      cementBags: plastering.cementBagsRequired,
      sandM3: round(plastering.sandVolumeM3, 3),
      cost: plasterCost,
    },
    openings: {
      doors,
      windows,
      areaM2: round(totals.openingsAreaM2, 2),
    },
    tiers,
    market: activeMarket,
    currency: sampleCurrencyFor(activeMarket).code,
    currencySymbol: sampleCurrencyFor(activeMarket).symbol,
  };
}
