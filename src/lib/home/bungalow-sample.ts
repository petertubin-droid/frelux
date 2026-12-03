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
import { findBuildingPreset } from "@/lib/measurement/building-presets";
import { createAppliedBuildingFromPreset } from "@/lib/measurement/building-schedule";
import { calculateMasonryTakeoff } from "@/lib/estimation/masonry-standalone-engine";
import { calculateGermanFloor } from "@/lib/estimation/german-floor";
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
import { derivedBuildingEnvelope } from "@/lib/measurement/building-schedule";
import { litresToBuckets } from "@/lib/estimation/painting-engine";

export const SAMPLE_MARKET = "NG";
export const SAMPLE_CURRENCY = "NGN";
export const SAMPLE_CURRENCY_SYMBOL = "₦";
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
  const price = getBundledPrice(slug, SAMPLE_MARKET);
  if (!price) {
    return {
      label,
      quantity: round(quantity, 3),
      unit,
      rate: null,
      cost: null,
      source: `No ${SAMPLE_MARKET} price in the bundled book for ${slug}`,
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

/** The building the samples describe: the catalogue's 2-bedroom bungalow. */
export function sampleBuilding() {
  const preset = findBuildingPreset(SAMPLE_MARKET, SAMPLE_PRESET_ID);
  if (!preset) {
    throw new Error(
      `The ${SAMPLE_PRESET_ID} preset is missing from the ${SAMPLE_MARKET} catalogue, so the homepage sample cannot be measured.`,
    );
  }
  const applied = createAppliedBuildingFromPreset(preset);
  return { preset, totals: applied.totals };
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
      row.name === name && (row.market ?? "").toUpperCase() === SAMPLE_MARKET,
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
  paint: { slug: string; label: string; coverageM2PerL: number };
  primer: { slug: string; label: string; coverageM2PerL: number };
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
      label: "Septem economy acrylic emulsion, 20 L",
      coverageM2PerL: 6,
    },
    primer: {
      slug: "ng-buildocrat-alkali-primer-20l",
      label: "Buildocrat alkali-resistant primer, 20 L",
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
      label: "FRELUX Matt paint, 20 L",
      coverageM2PerL: 10,
    },
    primer: {
      slug: "ng-buildocrat-alkali-primer-20l",
      label: "Buildocrat alkali-resistant primer, 20 L",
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
      label: "FRELUX Satin paint, 20 L",
      coverageM2PerL: 10,
    },
    primer: {
      slug: "ng-buildocrat-alkali-primer-20l",
      label: "Buildocrat alkali-resistant primer, 20 L",
      coverageM2PerL: 10,
    },
    paintCoats: 2,
  },
];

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
  const lines: SampleLine[] = [
    pricedLine(
      spec.paint.label,
      pails,
      "pails",
      spec.paint.slug,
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
      spec.primer.label,
      Math.ceil(litresToBuckets(primerLitres, PAINT_PACK_LITRES)),
      "pails",
      spec.primer.slug,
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

/** POP ceiling for the floor area at the tier's specification. */
function ceilingPackage(
  floorAreaM2: number,
  spec: (typeof TIER_SPECS)[number],
): { pkg: SamplePackage; boards: number; cost: number } {
  const side = Math.sqrt(floorAreaM2);
  const materials = popCatalogue(spec.popMaterials);
  const result = calculatePopEstimate(
    {
      workflow: "nigeria",
      roomLength: side,
      roomWidth: side,
      unit: "meters",
      wasteMargin: 10,
      includeDecorative: spec.includeDecorative,
      includeOptional: false,
      workers: 2,
      days: 2,
    } as never,
    materials as never,
    SAMPLE_CURRENCY,
    SAMPLE_CURRENCY_SYMBOL,
  );

  const lines: SampleLine[] = result.materials.map((material) => {
    const row = popRow(material.name);
    const quantity = material.packagesNeeded ?? material.quantity;
    return {
      label: material.name,
      quantity: round(quantity, 2),
      unit: row?.packageUnit ?? material.unit,
      rate: row?.unitPrice ?? null,
      cost: round(material.cost, 2),
      source: row
        ? `Bundled POP catalogue, ${SAMPLE_MARKET} · ${row.currency}`
        : "Catalogue row not matched, cost kept from the engine",
      basis: `${round(material.quantity, 2)} ${material.unit} for ${round(result.ceilingArea, 2)} m² of ceiling`,
    };
  });
  // Labour rows in the catalogue carry a per-m² rate rather than a pack price,
  // and the engine leaves labour out of its material total on purpose. The
  // sample shows it as its own lines at those rates so the figure a reader sees
  // is a fitted ceiling, not materials only.
  const labourRows = materials.filter(
    (material) => material.category === "labour",
  );
  let labourCost = 0;
  for (const row of labourRows) {
    const rate = Number(row.labour_rate_per_sqm ?? 0);
    if (!(rate > 0)) continue;
    const cost = round(result.ceilingArea * rate, 2);
    labourCost += cost;
    lines.push({
      label: `${String(row.name)} labour`,
      quantity: round(result.ceilingArea, 2),
      unit: "m²",
      rate,
      cost,
      source: `Bundled POP catalogue labour rate, ${SAMPLE_MARKET}`,
      basis: `${round(result.ceilingArea, 2)} m² of ceiling at the catalogue's per-m² rate`,
    });
  }

  const boardsRow = result.materials.find(
    (material) =>
      material.name === POP_MATERIAL_NAMES.gypsumBoards ||
      material.name === POP_MATERIAL_NAMES.pvcPanels,
  );
  return {
    pkg: {
      key: "ceiling",
      label: "Ceiling",
      lines,
      total: round(sumCost(lines), 2),
    },
    boards: boardsRow?.packagesNeeded ?? 0,
    cost: round(sumCost(lines), 2),
  };
}

/**
 * The whole sample: building, the two zoomed takeoffs, and the three tiers.
 * Pure and deterministic, so the prerenderer, the page and the tests all get
 * the same numbers.
 */
export function buildHomeSamples(): HomeSamples {
  const { preset, totals } = sampleBuilding();
  const wallAreaM2 = round(totals.netWallAreaM2, 2);
  const floorAreaM2 = round(totals.floorAreaM2, 2);

  // ── Blockwork ──────────────────────────────────────────────────────────
  const masonry = calculateMasonryTakeoff({
    marketCode: SAMPLE_MARKET,
    wallLengthM: wallAreaM2 / (totals.wallHeights[0] ?? preset.wallHeightM),
    wallHeightM: totals.wallHeights[0] ?? preset.wallHeightM,
    wallCount: 1,
    wastePercent: 5,
    jointThicknessMm: 10,
  } as never);

  const blockLines: SampleLine[] = [
    pricedLine(
      masonry.unit.name,
      masonry.unitsRequiredGross,
      "blocks",
      "block-per-piece",
      `${masonry.unitsPerM2} blocks per m² of wall at a 10 mm joint, over ${wallAreaM2} m², plus 5% waste`,
    ),
    pricedLine(
      "Cement for mortar",
      masonry.cementBagsRequired,
      "50 kg bags",
      "cement-per-bag",
      `${masonry.mortarVolumeM3Net} m³ of ${masonry.unit.standardMixRatio} mortar, dry factor 1.33`,
    ),
    pricedLine(
      "Sharp sand for mortar",
      masonry.sandVolumeM3,
      "m³",
      "sand-per-m3",
      `Sand share of ${masonry.mortarVolumeM3Gross} m³ of dry mortar`,
    ),
  ];
  const blockCost = sumCost(blockLines);

  // ── Floor slab ─────────────────────────────────────────────────────────
  const side = Math.sqrt(floorAreaM2);
  const floor = calculateGermanFloor({
    market: SAMPLE_MARKET,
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
  const tiers: SampleTier[] = TIER_SPECS.map((spec) => {
    const ceiling = ceilingPackage(floorAreaM2, spec);
    const walls = paintPackage(wallAreaM2, spec);
    const structure: SamplePackage = {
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
  const standardSpec = TIER_SPECS[1];
  const standardCeiling = ceilingPackage(floorAreaM2, standardSpec);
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
      blockName: masonry.unit.name,
      blocks: masonry.unitsRequiredGross,
      blocksPerM2: masonry.unitsPerM2,
      cementBags: masonry.cementBagsRequired,
      sandM3: masonry.sandVolumeM3,
      mortarMix: masonry.unit.standardMixRatio,
      cost: blockCost,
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
    market: SAMPLE_MARKET,
    currency: SAMPLE_CURRENCY,
    currencySymbol: SAMPLE_CURRENCY_SYMBOL,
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
  /** Stages shown with quantities but no rate. */
  unpriced: Array<{ label: string; detail: string }>;
}

export interface FullBuildingSample {
  building: HomeSamples["building"] & { lengthM: number; widthM: number };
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

/** The whole building, costed ground floor to roof, in the three tiers. */
export function buildFullBuildingSample(): FullBuildingSample {
  const { preset, totals } = sampleBuilding();
  const applied = createAppliedBuildingFromPreset(preset);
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
    market_code: SAMPLE_MARKET,
    building_type: "bungalow",
    number_of_floors: 1,
    measurement_unit: "m",
    building_length: lengthM,
    building_width: widthM,
    floor_to_floor_height: totals.wallHeights[0] ?? preset.wallHeightM,
    wall_thickness: 0.225,
    internal_wall_length: Math.max(0, totals.wallRunM - envelope.perimeterM),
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
    marketCode: SAMPLE_MARKET,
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
  const structureStages: FullBuildingStage[] = structure.stages.map(
    (stage) => ({
      key: `btr-${stage.stage}`,
      label: stage.stage_label,
      lines: [
        {
          label: `${stage.stage_label} materials`,
          quantity: 1,
          unit: "package",
          rate: round(stage.materials_total, 2),
          cost: round(stage.materials_total, 2),
          source:
            `Build-to-Roof engine · ${structure.price_source ?? "engine prices"} · ${structure.price_date ?? ""}`.trim(),
          basis: `${stage.materials.length} priced materials at the engine's ${SAMPLE_MARKET} reference rates`,
        },
        {
          label: `${stage.stage_label} labour`,
          quantity: 1,
          unit: "package",
          rate: round(stage.labour_total, 2),
          cost: round(stage.labour_total, 2),
          source: "Build-to-Roof labour rates, Nigerian market",
          basis: `${stage.labour.length} labour tasks at the engine's task rates`,
        },
      ],
      total: round(stage.stage_total, 2),
      priced: true,
    }),
  );

  // The engine's grand total carries role-based labour and the contingency on
  // top of the per-stage figures. Reconciling them here keeps the sample's
  // total equal to the calculator's, instead of quietly dropping the overhead.
  const stageSum = structure.stages.reduce((t, s2) => t + s2.stage_total, 0);
  const overhead = round(structure.grand_total - stageSum, 2);
  if (overhead > 0) {
    structureStages.push({
      key: "btr-overhead",
      label: "Preliminaries, supervision and contingency",
      lines: [
        {
          label: "Role labour, supervision and contingency",
          quantity: 1,
          unit: "package",
          rate: overhead,
          cost: overhead,
          source: "Build-to-Roof engine totals",
          basis:
            "The engine's grand total less its per-stage totals: role-based labour and the 5% contingency",
        },
      ],
      total: overhead,
      priced: true,
    });
  }

  const plasterStage: FullBuildingStage = {
    key: "plastering",
    label: "Plastering",
    lines: plasterLines,
    total: plasterCost,
    priced: true,
    note: "Both faces of the measured wall area, materials only; plastering labour is quoted by the gang.",
  };

  const openingsStage: FullBuildingStage = {
    key: "openings",
    label: "Doors and windows",
    lines: [
      {
        label: "Doors",
        quantity: doors,
        unit: "leaves",
        rate: null,
        cost: null,
        source: `No ${SAMPLE_MARKET} price in the bundled book for door leaves`,
        basis: "Counted from the preset's room defaults",
      },
      {
        label: "Windows",
        quantity: windows,
        unit: "units",
        rate: null,
        cost: null,
        source: `No ${SAMPLE_MARKET} price in the bundled book for window units`,
        basis: "Counted from the preset's room defaults",
      },
    ],
    total: null,
    priced: false,
    note: "Counted, not priced: this market has no verified door or window rate, and FRELUX does not invent one. Add your supplier's rate to complete the total.",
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

  // Floor tiling across the whole floor area, 600 x 600 porcelain laid on
  // adhesive. Tiles themselves carry no verified rate in this market, so the
  // box price is left at zero and disclosed; adhesive, grout and spacers are
  // priced from the bundled tile catalogue.
  const tileMaterial = (category: string) =>
    BUNDLED_TILE_MATERIALS.find(
      (material) =>
        material.market === SAMPLE_MARKET && material.category === category,
    );
  const adhesive = tileMaterial("adhesive");
  const grout = tileMaterial("grout");
  const spacer = tileMaterial("spacer");
  const cementTile = tileMaterial("cement");
  const sandTile = tileMaterial("sand");
  const sideM = Math.sqrt(floorAreaM2);
  const tiling = calculateTile(
    {
      surfaceType: "floor",
      method: "adhesive",
      unit: "meters",
      length: sideM,
      width: sideM,
      quantity: 1,
      tileWidthMm: 600,
      tileHeightMm: 600,
      tileThicknessMm: 9,
      jointWidthMm: 3,
      wasteMargin: 10,
      tilesPerBox: 4,
      tilePricePerBox: 0,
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
      marketCode: SAMPLE_MARKET,
    } as never,
    BUNDLED_TILE_MATERIALS as never,
    SAMPLE_CURRENCY,
    SAMPLE_CURRENCY_SYMBOL,
  );
  const tilingStage: FullBuildingStage = {
    key: "tiling",
    label: "Floor tiling",
    lines: [
      {
        label: "Floor tiles, 600 x 600 porcelain",
        quantity: tiling.boxesNeeded,
        unit: "boxes",
        rate: null,
        cost: null,
        source: "Tile engine quantity",
        basis: `${floorAreaM2} m² at 4 tiles per box plus ${tiling.wasteAmount} waste`,
      },
      {
        label: "Tile adhesive",
        quantity: tiling.adhesiveNeeded,
        unit: "bags",
        rate: adhesive?.unitPrice ?? null,
        cost: tiling.adhesiveCost,
        source: adhesive ? `Bundled tile catalogue · ${adhesive.name}` : "unpriced",
        basis: `${adhesive?.coverageRate ?? 0} m² per bag`,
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
    ],
    total: round(tiling.adhesiveCost + tiling.groutCost + tiling.spacerCost, 2),
    priced: true,
    note: "Adhesive, grout and spacers are priced from the bundled catalogue. The tiles themselves carry no verified rate in this market, so their box price stays open and is entered in the tile calculator.",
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
  const electricalPrices: Record<string, number | null> = {};
  for (const slug of ELECTRICAL_MATERIAL_SLUGS) {
    electricalPrices[slug] = getBundledPrice(slug, SAMPLE_MARKET)?.p ?? null;
  }
  const electrical = calculateElectrical(
    {
      building_type: "bungalow",
      lighting_points: lightingPoints,
      socket_points: socketPoints,
      dedicated_points: toilets + 1,
      switches: lightingPoints,
      distribution_boards: 1,
      avg_run_lighting_m: 12,
      avg_run_socket_m: 10,
      avg_run_dedicated_m: 14,
      avg_run_earth_m: 8,
      avg_run_feeder_m: 15,
      labour: { mode: "none" },
    } as never,
    DEFAULT_ELECTRICAL_RULES,
    electricalPrices,
  );
  const electricalStage: FullBuildingStage = {
    key: "electrical",
    label: "Electrical installation",
    lines: electrical.lines
      .filter((line) => line.quantity !== null)
      .slice(0, 6)
      .map((line) => ({
      label: line.label,
        quantity: line.quantity as number,
        unit: line.unit,
        rate: line.unit_price,
        cost: line.line_total,
        source: line.unit_price
          ? "Bundled price book · electrical"
          : "unpriced in this market",
        basis: line.detail,
      })),
    total: electrical.material_subtotal,
    priced: electrical.material_subtotal !== null,
    note:
      electrical.material_subtotal === null
        ? "Sized in full; some cables or accessories have no verified rate in this market and stay out of the total."
        : undefined,
  };

  // Plumbing, sized by the plumbing engine. No verified plumbing rates exist in
  // this market's reference book, so the stage is sized and disclosed, never
  // guessed.
  const plumbing = calculatePlumbing(
    {
      taps: toilets + 1,
      wcs: toilets,
      showers: toilets,
      sinks: toilets,
      floor_drains: toilets,
      water_storage_tanks: 1,
      pumps: 0,
      cold_run_m: 18,
      hot_run_m: null,
      waste_run_m: 12,
      drainage_run_m: 10,
      labour: { mode: "none" },
    },
    DEFAULT_PLUMBING_RULES,
    {},
  );
  const plumbingStage: FullBuildingStage = {
    key: "plumbing",
    label: "Plumbing installation",
    lines: plumbing.lines
      .filter((line) => line.quantity !== null)
      .slice(0, 5)
      .map((line) => ({
      label: line.label,
        quantity: line.quantity as number,
        unit: line.unit,
        rate: line.unit_price,
        cost: line.line_total,
        source: line.unit_price
          ? "Material database"
          : "no verified rate in this market",
        basis: line.detail,
      })),
    total: plumbing.material_subtotal,
    priced: plumbing.material_subtotal !== null,
    note: "Sized in full by the plumbing engine. This market has no verified pipe, fitting or fixture rates in the reference book, so the stage is shown with quantities and left out of the priced total rather than invented.",
  };

  const servicesStages: FullBuildingStage[] = [
    tilingStage,
    plumbingStage,
    electricalStage,
  ];

  const tiers: FullBuildingTier[] = TIER_SPECS.map((spec) => {
    const ceiling = ceilingPackage(floorAreaM2, spec);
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
    const stages = [
      ...structureStages,
      plasterStage,
      ceilingStage,
      tilingStage,
      ...servicesStages.filter((stage) => stage.key !== "tiling"),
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
      note: spec.note,
      stages,
      pricedTotal,
      unpriced: [
        {
          label: "Reinforced-concrete frame and carpentry",
          detail: "Columns, beams, lintels, reinforcement, formwork and roof timber require a project-specific engineer/carpenter schedule; no quantities or prices are assumed here",
        },
        {
          label: "Doors and windows",
          detail: `${doors} doors and ${windows} windows counted, rate required`,
        },
        {
          label: "Electrical installation",
          detail: `${lightingPoints} lighting points, ${socketPoints} sockets and ${electrical.lines.length} materials sized by the electrical engine; this market has no verified cable or accessory rates`,
        },
        {
          label: "Plumbing",
          detail: `${toilets} bathroom set${toilets === 1 ? "" : "s"} sized by the plumbing engine; this market has no verified pipe, fitting or fixture rates`,
        },
        {
          label: "Floor tiles",
          detail: `${tiling.boxesNeeded} boxes of 600 x 600 counted; the tile price is the buyer's choice and is entered in the tile calculator`,
        },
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
    },
    structure: {
      materialsTotal: round(structure.materials_total, 2),
      labourTotal: round(structure.labour_total, 2),
      contingency: round(
        structure.materials_total +
          structure.labour_total -
          (structure.materials_total + structure.labour_total),
        2,
      ),
      grandTotal: round(structure.grand_total, 2),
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
    market: SAMPLE_MARKET,
    currency: SAMPLE_CURRENCY,
    currencySymbol: SAMPLE_CURRENCY_SYMBOL,
  };
}
