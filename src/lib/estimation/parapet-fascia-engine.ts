/**
 * Parapet and concrete fascia takeoff.
 *
 * A parapet is the low wall that stands on the edge of a roof, a terrace or a
 * balcony; a fascia is the beam that closes the edge of the slab and carries
 * the gutter or the parapet above it. They are taken off together because on
 * site they are built together: the same concrete pour, the same formwork
 * gang, the same scaffold lift.
 *
 * What this engine decides, and what it refuses to decide:
 *
 *   - It measures. Length, height and thickness become wall area, concrete
 *     volume, formwork area, block count, steel weight and the finishing areas.
 *   - It does not design. Wind uplift, overturning, anchorage and the
 *     reinforcement actually required are a structural engineer's numbers.
 *     The page says so, and the steel content is a stated assumption the user
 *     can replace with the engineer's figure.
 *   - It does not price. Prices arrive from the shared material database as a
 *     slug map, and a slug with no price keeps its quantity and loses its
 *     money. Nothing here invents a rate.
 *
 * Global awareness lives in three places: the typology profile chosen, the
 * market's standard cited for it, and the market's cement pack size. A 25 kg
 * bag in Berlin and a 50 kg bag in Lagos produce different bag counts for the
 * same cubic metre, and both are correct where they are sold.
 */

import {
  MASONRY_UNITS,
  MORTAR_JOINT_M,
  CEMENT_DENSITY_KG_M3,
  unitFaceAreaM2,
  type MasonryUnitKey,
} from "@/config/masonry-units";
import { cementBagKg } from "@/config/cement-bag";
import { CONCRETE_MIXES, type ConcreteMixKey } from "./german-floor";
import { CONCRETE_DRY_FACTOR, MORTAR_DRY_FACTOR } from "./fence-blockwork";
import {
  TAX_NOT_DETERMINED,
  ceilQty,
  emptyResult,
  money,
  priceLines,
  ruleNumber,
  unpricedWarnings,
  type CalcRuleLike,
  type SpecialtyLine,
  type SpecialtyPriceMap,
  type SpecialtyResult,
  type SpecialtyStep,
} from "./specialty";

/* ------------------------------------------------------------------ typology */

export type ParapetTypology =
  "masonry" | "reinforced_concrete" | "precast_panel";
export type FasciaTypology = "none" | "in_situ" | "precast";

export const PARAPET_TYPOLOGY_LABELS: Record<ParapetTypology, string> = {
  masonry: "Masonry parapet (block or brick)",
  reinforced_concrete: "Reinforced concrete parapet (cast in situ)",
  precast_panel: "Precast concrete panel parapet",
};

export const FASCIA_TYPOLOGY_LABELS: Record<FasciaTypology, string> = {
  none: "No fascia",
  in_situ: "Concrete fascia, cast in situ",
  precast: "Precast concrete fascia",
};

/**
 * How each typology is built, in the words a quantity surveyor would use, and
 * what it does to the takeoff. `unitRateNote` is printed under the inputs so a
 * reader can see why a number moved when they changed typology.
 */
export interface ParapetProfile {
  typology: ParapetTypology;
  summary: string;
  /** Default stem thickness in millimetres, used when the user states none. */
  defaultThicknessMm: number;
  /** Whether the typology consumes blocks and mortar. */
  usesMasonry: boolean;
  /** Whether concrete is poured on this site (and so formwork is needed). */
  usesSiteConcrete: boolean;
  unitRateNote: string;
}

export const PARAPET_PROFILES: Record<ParapetTypology, ParapetProfile> = {
  masonry: {
    typology: "masonry",
    summary:
      "Blocks or bricks laid in mortar on the slab edge, with a damp proof course at the base and a coping on top. The usual choice where the parapet is a guard, not a structural element.",
    defaultThicknessMm: 225,
    usesMasonry: true,
    usesSiteConcrete: false,
    unitRateNote:
      "Blocks are counted from the face area of the unit you choose, joint included.",
  },
  reinforced_concrete: {
    typology: "reinforced_concrete",
    summary:
      "A cast-in-place stem poured with the slab or keyed into it, reinforced, and struck two days later. Carries its own wind load and can be detailed as the upstand of the waterproofing.",
    defaultThicknessMm: 150,
    usesMasonry: false,
    usesSiteConcrete: true,
    unitRateNote:
      "Concrete volume is length x height x thickness; formwork is counted on both faces of the stem.",
  },
  precast_panel: {
    typology: "precast_panel",
    summary:
      "Factory panels lifted onto the slab edge and fixed to cast-in anchors, with the joints sealed on site. Fast, consistent, and priced per panel rather than per cubic metre.",
    defaultThicknessMm: 100,
    usesMasonry: false,
    usesSiteConcrete: false,
    unitRateNote:
      "Panels are counted from the run divided by the panel length you state; no site concrete or formwork is added.",
  },
};

/* ---------------------------------------------------------------- standards */

export interface ParapetStandard {
  code: string;
  name: string;
  geography: string;
  /** What the code is being used for here, not a claim of compliance. */
  use: string;
}

/**
 * The standard cited for a typology in a market.
 *
 * These are the documents a designer in that market would work to. Citing them
 * is not a claim that this takeoff complies with them: it tells the reader
 * which rules the thickness and cover assumptions lean on, so an engineer can
 * check the number against the document they are actually bound by.
 */
export function parapetStandardFor(
  marketCode: string,
  typology: ParapetTypology,
): ParapetStandard {
  const market = (marketCode || "").toUpperCase();
  const europe = new Set([
    "GB",
    "IE",
    "DE",
    "FR",
    "NL",
    "BE",
    "AT",
    "CH",
    "IT",
    "ES",
    "PT",
    "SE",
    "NO",
    "DK",
    "FI",
    "PL",
    "CZ",
    "GR",
    "TR",
    "AE",
    "SA",
    "QA",
    "KW",
    "OM",
    "BH",
  ]);

  if (typology === "masonry") {
    if (market === "US" || market === "CA") {
      return {
        code: "TMS 402/602",
        name: "Building code requirements for masonry structures",
        geography: "United States and Canada",
        use: "Masonry parapet height, thickness and anchorage practice.",
      };
    }
    if (market === "AU" || market === "NZ") {
      return {
        code: "AS 3700",
        name: "Masonry structures",
        geography: "Australia and New Zealand",
        use: "Masonry parapet construction and articulation.",
      };
    }
    if (market === "ZA") {
      return {
        code: "SANS 10164",
        name: "Structural use of masonry",
        geography: "South Africa",
        use: "Masonry parapet thickness and lateral support.",
      };
    }
    if (
      market === "NG" ||
      market === "GH" ||
      market === "KE" ||
      market === "TZ"
    ) {
      return {
        code: "BS 5628-3",
        name: "Code of practice for the use of masonry, materials and components",
        geography: "Nigeria and Commonwealth practice",
        use: "Blockwork parapet thickness, mortar and movement joints.",
      };
    }
    if (europe.has(market)) {
      return {
        code: "EN 1996-1-1",
        name: "Eurocode 6: Design of masonry structures",
        geography: "United Kingdom and European Union",
        use: "Masonry parapet design and detailing.",
      };
    }
    return {
      code: "EN 1996-1-1",
      name: "Eurocode 6: Design of masonry structures",
      geography: "International reference",
      use: "Masonry parapet design and detailing, where no local code is named.",
    };
  }

  if (typology === "reinforced_concrete") {
    if (market === "US" || market === "CA") {
      return {
        code: "ACI 318",
        name: "Building code requirements for structural concrete",
        geography: "United States and Canada",
        use: "Stem thickness, cover and reinforcement practice.",
      };
    }
    if (market === "AU" || market === "NZ") {
      return {
        code: "AS 3600",
        name: "Concrete structures",
        geography: "Australia and New Zealand",
        use: "Cast-in-place parapet stem and edge beam detailing.",
      };
    }
    if (
      market === "NG" ||
      market === "GH" ||
      market === "KE" ||
      market === "TZ"
    ) {
      return {
        code: "BS 8110",
        name: "Structural use of concrete",
        geography: "Nigeria and Commonwealth practice",
        use: "Parapet stem thickness, cover and steel content.",
      };
    }
    return {
      code: "EN 1992-1-1",
      name: "Eurocode 2: Design of concrete structures",
      geography: "United Kingdom, European Union and international reference",
      use: "Parapet stem thickness, cover and steel content.",
    };
  }

  return {
    code: "EN 13369",
    name: "Common rules for precast concrete products",
    geography: "International reference",
    use: "Precast panel tolerances, lifting and joint sealing.",
  };
}

/* ------------------------------------------------------------------- inputs */

export interface ParapetFasciaInput {
  /** Run of parapet, metres. */
  length_m: number;
  /** Height of the parapet above the finished roof or deck, metres. */
  height_m: number;
  typology: ParapetTypology;
  marketCode: string;
  /** Masonry unit, when the typology is masonry. */
  block_key?: MasonryUnitKey;
  /** Stem thickness in millimetres. Blank falls back to the typology default. */
  thickness_mm?: number | null;
  /** Concrete mix for any site concrete. */
  mix_key?: ConcreteMixKey;
  /** Steel content, kg per cubic metre of concrete. Engineer's figure replaces it. */
  steel_kg_per_m3?: number | null;
  /** A concrete coping cast on top, which keeps water out of the joint. */
  coping_included?: boolean;
  /** Coping projection beyond each face, millimetres. */
  coping_projection_mm?: number | null;
  /** Coping thickness, millimetres. */
  coping_thickness_mm?: number | null;
  /** Cast the coping on site. False means it arrives with the panels or is bought in. */
  coping_in_situ?: boolean;
  /** Damp proof course at the base, masonry only. */
  dpc_included?: boolean;
  /** Render to one or both faces. */
  render_faces?: 0 | 1 | 2;
  /** Render thickness, millimetres. */
  render_thickness_mm?: number | null;
  /** Fascia beam at the slab edge. */
  fascia_typology?: FasciaTypology;
  /** Fascia depth, millimetres. */
  fascia_depth_mm?: number | null;
  /** Fascia width (the slab edge thickness), millimetres. */
  fascia_width_mm?: number | null;
  /** Movement joint spacing, metres. Zero or blank means none are counted. */
  movement_joint_spacing_m?: number | null;
  /** Site loss allowance, 0.05 means five percent. */
  wastage?: number | null;
  /** Precast panel length, metres, for the precast typology. */
  panel_length_m?: number | null;
}

export interface ParapetFasciaRules {
  waste_pct: number;
  mortar_ratio: number;
  render_mix_ratio: number;
  render_thickness_mm: number;
  steel_kg_per_m3: number;
  /** Steel per cubic metre for the fascia, which is usually lighter than the stem. */
  fascia_steel_kg_per_m3: number;
  /** 12 mm bar: 0.888 kg per metre, sold in 12 m lengths. */
  bar_kg_per_length: number;
}

export const DEFAULT_PARAPET_FASCIA_RULES: ParapetFasciaRules = {
  waste_pct: 5,
  mortar_ratio: 4,
  render_mix_ratio: 4,
  render_thickness_mm: 15,
  steel_kg_per_m3: 90,
  fascia_steel_kg_per_m3: 110,
  bar_kg_per_length: 0.888 * 12,
};

export function parseParapetFasciaRules(
  rows: CalcRuleLike[],
): ParapetFasciaRules {
  const d = DEFAULT_PARAPET_FASCIA_RULES;
  const num = (key: string, fallback: number) =>
    ruleNumber(rows, key) ?? fallback;
  return {
    waste_pct: num("parapet_waste_pct", d.waste_pct),
    mortar_ratio: num("parapet_mortar_ratio", d.mortar_ratio),
    render_mix_ratio: num("parapet_render_mix_ratio", d.render_mix_ratio),
    render_thickness_mm: num(
      "parapet_render_thickness_mm",
      d.render_thickness_mm,
    ),
    steel_kg_per_m3: num("parapet_steel_kg_per_m3", d.steel_kg_per_m3),
    fascia_steel_kg_per_m3: num(
      "fascia_steel_kg_per_m3",
      d.fascia_steel_kg_per_m3,
    ),
    bar_kg_per_length: num("rebar_bar_kg_12m", d.bar_kg_per_length),
  };
}

/* ----------------------------------------------------------------- geometry */

export interface ParapetGeometry {
  length_m: number;
  height_m: number;
  /** Face area of the parapet on one side, square metres. */
  face_area_m2: number;
  /** Area of both faces, which is what render and formwork are measured on. */
  both_faces_m2: number;
  thickness_mm: number;
  /** Parapet stem volume, cubic metres, before coping. */
  stem_volume_m3: number;
  coping_length_m: number;
  coping_volume_m3: number;
  fascia_length_m: number;
  fascia_volume_m3: number;
  movement_joints: number;
  panels: number;
  standard: ParapetStandard;
  profile: ParapetProfile;
}

/**
 * Quantities are not money. `money()` rounds to cents, which turned a 0.16875 m³
 * coping into 0.17 m³ and moved every figure derived from it. Geometry keeps
 * six decimals and only the priced line totals are rounded to currency.
 */
function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

function positive(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * The measurements the page shows while the user is still typing.
 *
 * Deliberately the same arithmetic the priced run uses, so the preview cannot
 * disagree with the estimate it precedes.
 */
export function parapetGeometry(
  input: ParapetFasciaInput,
  rules: ParapetFasciaRules = DEFAULT_PARAPET_FASCIA_RULES,
): ParapetGeometry {
  const profile = PARAPET_PROFILES[input.typology] ?? PARAPET_PROFILES.masonry;
  const length = positive(input.length_m);
  const height = positive(input.height_m);
  const statedThickness = positive(input.thickness_mm);
  const thicknessMm = statedThickness || profile.defaultThicknessMm;
  const thicknessM = thicknessMm / 1000;

  const faceArea = length * height;
  const bothFaces = faceArea * 2;

  const copingIncluded = input.coping_included !== false;
  const copingProjection = positive(input.coping_projection_mm);
  const copingThickness = positive(input.coping_thickness_mm) || 75;
  const copingWidthM =
    profile.usesMasonry || input.typology === "reinforced_concrete"
      ? thicknessM + (2 * copingProjection) / 1000
      : thicknessM;
  const copingVolume =
    copingIncluded && length > 0
      ? length * copingWidthM * (copingThickness / 1000)
      : 0;

  const stemVolume =
    input.typology === "reinforced_concrete" ? length * height * thicknessM : 0;

  const fasciaType: FasciaTypology = input.fascia_typology ?? "none";
  const fasciaDepth = positive(input.fascia_depth_mm) || 250;
  const fasciaWidth = positive(input.fascia_width_mm) || thicknessMm;
  const fasciaVolume =
    fasciaType === "in_situ"
      ? length * (fasciaDepth / 1000) * (fasciaWidth / 1000)
      : 0;

  const jointSpacing = positive(input.movement_joint_spacing_m);
  const movementJoints =
    jointSpacing > 0 && length > 0
      ? Math.max(0, Math.ceil(length / jointSpacing) - 1)
      : 0;

  const panelLength = positive(input.panel_length_m) || 1.2;
  const panels =
    input.typology === "precast_panel" && length > 0
      ? Math.ceil(length / panelLength)
      : 0;

  void rules;

  return {
    length_m: round6(length),
    height_m: round6(height),
    face_area_m2: round6(faceArea),
    both_faces_m2: round6(bothFaces),
    thickness_mm: thicknessMm,
    stem_volume_m3: round6(stemVolume),
    coping_length_m: copingIncluded ? round6(length) : 0,
    coping_volume_m3: round6(copingVolume),
    fascia_length_m: fasciaType === "none" ? 0 : round6(length),
    fascia_volume_m3: round6(fasciaVolume),
    movement_joints: movementJoints,
    panels,
    standard: parapetStandardFor(input.marketCode, input.typology),
    profile,
  };
}

/* ------------------------------------------------------------------ cement */

/**
 * Cement bags for a mortar or concrete volume, in the market's own pack size.
 *
 * One cubic metre of 1:4 mortar is not four fifths sand by weight and one
 * fifth cement by volume once the dry factor is applied, so this keeps the two
 * steps separate: wet volume, dry volume, then the mix split, then the bag.
 */
function cementBagsForMix(args: {
  wetM3: number;
  parts: number;
  bagKg: number;
}): { bags: number; cementM3: number } {
  const { wetM3, parts, bagKg } = args;
  if (wetM3 <= 0 || parts <= 0 || bagKg <= 0) return { bags: 0, cementM3: 0 };
  const cementM3 = wetM3 / parts;
  const bagM3 = bagKg / CEMENT_DENSITY_KG_M3;
  return { bags: Math.ceil(cementM3 / bagM3), cementM3 };
}

/* ---------------------------------------------------------------- calculate */

/**
 * The priced takeoff.
 *
 * Every line carries the quantity, the unit and a sentence saying where the
 * quantity came from. A line whose material has no configured price keeps its
 * quantity and reports no money, and the subtotal becomes null rather than
 * quietly under-reporting: a partial total shown as a total is how an estimate
 * misleads the person holding it.
 */
export function calculateParapetFascia(
  input: ParapetFasciaInput,
  rules: ParapetFasciaRules,
  prices: SpecialtyPriceMap,
): SpecialtyResult {
  const geometry = parapetGeometry(input, rules);
  const errors: string[] = [];
  const warnings: string[] = [];
  const steps: SpecialtyStep[] = [];

  if (geometry.length_m <= 0) errors.push("Enter the parapet run in metres.");
  if (geometry.height_m <= 0)
    errors.push("Enter the parapet height in metres.");
  if (errors.length > 0) return emptyResult(errors);

  const profile = geometry.profile;
  const statedWastage =
    input.wastage === null || input.wastage === undefined
      ? Number.NaN
      : Number(input.wastage);
  const wastage = Math.min(
    Math.max(
      Number.isFinite(statedWastage) && statedWastage >= 0
        ? statedWastage
        : rules.waste_pct / 100,
      0,
    ),
    0.25,
  );
  const bagKg = cementBagKg(input.marketCode);
  const mixKey: ConcreteMixKey = input.mix_key ?? "1:2:4";
  const mix = CONCRETE_MIXES[mixKey];
  const mixParts = mix.cement + mix.sand + mix.aggregate;

  const lines: SpecialtyLine[] = [];
  let cementBags = 0;
  let sandM3 = 0;
  let aggregateM3 = 0;
  let blockCount = 0;

  /* ---- masonry ------------------------------------------------------- */
  if (profile.usesMasonry) {
    const unit =
      MASONRY_UNITS[input.block_key ?? "ng-block-9"] ??
      MASONRY_UNITS["ng-block-9"];
    const faceArea = unitFaceAreaM2(unit);
    const netBlocks = Math.ceil(geometry.face_area_m2 / faceArea);
    blockCount = netBlocks + Math.ceil(netBlocks * wastage);

    // Joint volume of the blocks actually laid: a bed joint along each block
    // and a head joint up its height, both at the wall thickness.
    const bedJoint =
      (unit.lengthM + MORTAR_JOINT_M) * unit.thicknessM * MORTAR_JOINT_M;
    const headJoint = unit.heightM * unit.thicknessM * MORTAR_JOINT_M;
    const mortarWetM3 = netBlocks * (bedJoint + headJoint);
    const mortarDryM3 = mortarWetM3 * MORTAR_DRY_FACTOR;
    const mortarParts = 1 + rules.mortar_ratio;
    const mortarCement = cementBagsForMix({
      wetM3: mortarDryM3,
      parts: mortarParts,
      bagKg,
    });
    cementBags += mortarCement.bags;
    sandM3 += (mortarDryM3 * rules.mortar_ratio) / mortarParts;

    lines.push({
      key: "blocks",
      label: `Blocks (${unit.label})`,
      material_slug: "block-per-piece",
      quantity: blockCount,
      quantity_source: "rule_derived",
      unit: "pcs",
      detail: `${geometry.face_area_m2} m² of face at ${(1 / faceArea).toFixed(2)} blocks per m², joint included, plus ${(wastage * 100).toFixed(0)}% for breakage and cutting.`,
      unit_price: null,
      line_total: null,
    });

    steps.push({
      label: "Blockwork",
      detail: `${geometry.length_m} m x ${geometry.height_m} m = ${geometry.face_area_m2} m² of parapet face. At ${(1 / faceArea).toFixed(2)} ${unit.noun} per m² that is ${netBlocks} laid, ${blockCount} to buy with ${(wastage * 100).toFixed(0)}% waste.`,
    });
    steps.push({
      label: "Mortar",
      detail: `${mortarWetM3.toFixed(3)} m³ of wet joint, ${mortarDryM3.toFixed(3)} m³ dry at 1:${rules.mortar_ratio}, giving ${mortarCement.bags} bags of cement and ${((mortarDryM3 * rules.mortar_ratio) / mortarParts).toFixed(3)} m³ of sand.`,
    });

    if (input.dpc_included !== false) {
      lines.push({
        key: "dpc",
        label: "Damp proof course",
        material_slug: "dpc-per-meter",
        quantity: ceilQty(geometry.length_m),
        quantity_source: "user_derived",
        unit: "m",
        detail:
          "One continuous course at the base of the parapet, cut around the joints, with 100 mm laps at every stop.",
        unit_price: null,
        line_total: null,
      });
    }
  }

  /* ---- site concrete (stem, coping, fascia) -------------------------- */
  // A coping is concrete too. For masonry and cast-in-place parapets it is
  // poured with the wall, so its cement and sand belong in the same shopping
  // list; for a precast system it arrives with the panels and is not counted.
  const copingCastInSitu =
    input.typology !== "precast_panel" &&
    geometry.coping_volume_m3 > 0 &&
    input.coping_in_situ !== false;
  const copingConcreteM3 = copingCastInSitu ? geometry.coping_volume_m3 : 0;
  const concreteM3 = geometry.stem_volume_m3 + copingConcreteM3;
  let steelKg = 0;
  let formworkM2 = 0;

  if (concreteM3 > 0) {
    const dryM3 = concreteM3 * CONCRETE_DRY_FACTOR;
    const cement = cementBagsForMix({ wetM3: dryM3, parts: mixParts, bagKg });
    cementBags += cement.bags;
    sandM3 += (dryM3 * mix.sand) / mixParts;
    aggregateM3 += (dryM3 * mix.aggregate) / mixParts;

    const statedSteel = positive(input.steel_kg_per_m3);
    const steelPerM3 = statedSteel || rules.steel_kg_per_m3;
    // A poured stem carries the engineer's reinforcement. A masonry wall's
    // coping is bedded, not designed, so counting 90 kg/m³ of bar in it would
    // invent a line the bricklayer never orders.
    if (profile.usesSiteConcrete) steelKg += concreteM3 * steelPerM3;

    // Both faces of a poured stem, plus the edges of a coping cast with it. A
    // masonry wall needs no wall formwork, only the coping's.
    if (profile.usesSiteConcrete) formworkM2 += geometry.both_faces_m2;
    if (copingCastInSitu) {
      formworkM2 +=
        geometry.coping_length_m *
        2 *
        ((positive(input.coping_thickness_mm) || 75) / 1000);
    }

    steps.push({
      label: "Parapet concrete",
      detail: profile.usesSiteConcrete
        ? `${geometry.length_m} m x ${geometry.height_m} m x ${(geometry.thickness_mm / 1000).toFixed(3)} m = ${geometry.stem_volume_m3} m³ of stem concrete at ${mixKey}${copingCastInSitu ? `, plus ${copingConcreteM3} m³ in the coping` : ""}.`
        : `The masonry stem carries no site concrete; ${copingConcreteM3} m³ is counted for the coping cast on top of it.`,
    });
    steps.push({
      label: "Concrete materials",
      detail: `${concreteM3} m³ wet needs ${dryM3.toFixed(3)} m³ of dry materials at ${mixKey}: ${cement.bags} bags of ${bagKg} kg cement, ${((dryM3 * mix.sand) / mixParts).toFixed(3)} m³ sand and ${((dryM3 * mix.aggregate) / mixParts).toFixed(3)} m³ coarse aggregate.`,
    });
    steps.push({
      label: "Reinforcement",
      detail: `${concreteM3} m³ at ${steelPerM3} kg/m³ (your figure, or the default assumption) = ${steelKg.toFixed(1)} kg, about ${Math.ceil(steelKg / rules.bar_kg_per_length)} lengths of 12 mm bar.`,
    });
    steps.push({
      label: "Formwork",
      detail: `${geometry.both_faces_m2} m² for both faces of the stem${geometry.coping_volume_m3 > 0 ? ", plus the coping edges" : ""}, struck after two days.`,
    });
  }

  if (geometry.coping_volume_m3 > 0) {
    steps.push({
      label: "Coping",
      detail: `${geometry.coping_length_m} m of coping, ${Number(input.coping_thickness_mm) > 0 ? input.coping_thickness_mm : 75} mm thick, projecting ${Number(input.coping_projection_mm) > 0 ? input.coping_projection_mm : 0} mm past each face: ${geometry.coping_volume_m3} m³.`,
    });
  }

  /* ---- fascia -------------------------------------------------------- */
  if (geometry.fascia_volume_m3 > 0) {
    const dryM3 = geometry.fascia_volume_m3 * CONCRETE_DRY_FACTOR;
    const cement = cementBagsForMix({ wetM3: dryM3, parts: mixParts, bagKg });
    cementBags += cement.bags;
    sandM3 += (dryM3 * mix.sand) / mixParts;
    aggregateM3 += (dryM3 * mix.aggregate) / mixParts;
    steelKg += geometry.fascia_volume_m3 * rules.fascia_steel_kg_per_m3;
    // Soffit and outer face of the edge beam.
    formworkM2 +=
      geometry.fascia_length_m *
      ((positive(input.fascia_width_mm) || geometry.thickness_mm) / 1000 +
        (positive(input.fascia_depth_mm) || 250) / 1000);

    steps.push({
      label: "Fascia",
      detail: `${geometry.fascia_length_m} m x ${(positive(input.fascia_depth_mm) || 250) / 1000} m deep x ${((positive(input.fascia_width_mm) || geometry.thickness_mm) / 1000).toFixed(3)} m wide = ${geometry.fascia_volume_m3} m³, reinforced at ${rules.fascia_steel_kg_per_m3} kg/m³.`,
    });
  }

  /* ---- precast ------------------------------------------------------- */
  if (input.typology === "precast_panel" && geometry.panels > 0) {
    lines.push({
      key: "precast-panels",
      label: "Precast parapet panels",
      material_slug: "precast-parapet-panel",
      quantity: geometry.panels,
      quantity_source: "rule_derived",
      unit: "pcs",
      detail: `${geometry.length_m} m at ${positive(input.panel_length_m) || 1.2} m per panel, ${geometry.thickness_mm} mm thick and ${geometry.height_m} m high. Lifting inserts, anchors and joint sealant are the supplier's scope.`,
      unit_price: null,
      line_total: null,
    });
    steps.push({
      label: "Precast panels",
      detail: `${geometry.panels} panels with ${Math.max(geometry.panels - 1, 0)} joints to seal. No site concrete or formwork is counted for this typology.`,
    });
  }

  if (input.fascia_typology === "precast" && geometry.fascia_length_m > 0) {
    lines.push({
      key: "precast-fascia",
      label: "Precast concrete fascia",
      material_slug: "precast-fascia",
      quantity: ceilQty(geometry.fascia_length_m),
      quantity_source: "user_derived",
      unit: "m",
      detail: `${geometry.fascia_length_m} m of precast edge beam, ${positive(input.fascia_depth_mm) || 250} mm deep. Bedding and fixing are the supplier's scope.`,
      unit_price: null,
      line_total: null,
    });
  }

  /* ---- render -------------------------------------------------------- */
  const renderFaces =
    input.render_faces === 1 ? 1 : input.render_faces === 0 ? 0 : 2;
  let renderArea = 0;
  if (renderFaces > 0) {
    renderArea = geometry.face_area_m2 * renderFaces;
    const thicknessMm =
      positive(input.render_thickness_mm) || rules.render_thickness_mm;
    const wetM3 = renderArea * (thicknessMm / 1000);
    const dryM3 = wetM3 * MORTAR_DRY_FACTOR;
    const parts = 1 + rules.render_mix_ratio;
    const cement = cementBagsForMix({ wetM3: dryM3, parts, bagKg });
    cementBags += cement.bags;
    sandM3 += (dryM3 * rules.render_mix_ratio) / parts;
    steps.push({
      label: "Render",
      detail: `${renderArea} m² on ${renderFaces} face${renderFaces > 1 ? "s" : ""} at ${thicknessMm} mm, 1:${rules.render_mix_ratio}, needs ${wetM3.toFixed(3)} m³ wet (${dryM3.toFixed(3)} m³ dry): ${cement.bags} bags of cement and ${((dryM3 * rules.render_mix_ratio) / parts).toFixed(3)} m³ sand.`,
    });
  }

  /* ---- priced lines -------------------------------------------------- */
  if (cementBags > 0) {
    lines.push({
      key: "cement",
      label: `Cement (${bagKg} kg bags)`,
      material_slug: "cement-per-bag",
      quantity: cementBags,
      quantity_source: "rule_derived",
      unit: "bags",
      detail: `Mortar, concrete and render combined, counted in the ${input.marketCode.toUpperCase()} market's ${bagKg} kg pack.`,
      unit_price: null,
      line_total: null,
    });
  }
  if (sandM3 > 0) {
    lines.push({
      key: "sand",
      label: "Sand",
      material_slug: "sand-per-m3",
      quantity: Number(sandM3.toFixed(3)),
      quantity_source: "rule_derived",
      unit: "m³",
      detail: "Sharp sand for mortar, concrete and render, dry volume basis.",
      unit_price: null,
      line_total: null,
    });
  }
  if (aggregateM3 > 0) {
    lines.push({
      key: "aggregate",
      label: "Coarse aggregate",
      material_slug: "granite-per-m3",
      quantity: Number(aggregateM3.toFixed(3)),
      quantity_source: "rule_derived",
      unit: "m³",
      detail: `Coarse aggregate for ${concreteM3 + geometry.fascia_volume_m3} m³ of ${mixKey} concrete.`,
      unit_price: null,
      line_total: null,
    });
  }
  if (steelKg > 0) {
    lines.push({
      key: "rebar",
      label: "Reinforcement, 12 mm bar",
      material_slug: "rebar-12mm-per-length",
      quantity: Math.ceil(steelKg / rules.bar_kg_per_length),
      quantity_source: "rule_derived",
      unit: "lengths",
      detail: `${steelKg.toFixed(1)} kg at ${rules.bar_kg_per_length} kg per 12 m length. Replace the kg/m³ assumption with the engineer's schedule where one exists.`,
      unit_price: null,
      line_total: null,
    });
  }
  if (formworkM2 > 0) {
    lines.push({
      key: "formwork",
      label: "Formwork",
      material_slug: "formwork-per-m2",
      quantity: Number(formworkM2.toFixed(2)),
      quantity_source: "rule_derived",
      unit: "m²",
      detail:
        "Plywood and bearers to the stem faces and the edge beam, counted once per use.",
      unit_price: null,
      line_total: null,
    });
  }

  const priced = priceLines(lines, prices);

  /* ---- assumptions and limits ---------------------------------------- */
  if (profile.usesMasonry) {
    warnings.push(
      "Masonry parapets above 1.4 m, and any parapet carrying a screen or railing, need a structural check for wind and overturning before they are built.",
    );
  }
  if (input.typology === "reinforced_concrete" && geometry.thickness_mm < 100) {
    warnings.push(
      `${geometry.thickness_mm} mm is thinner than the usual minimum for a cast-in-place parapet stem; confirm the section with the engineer.`,
    );
  }
  if (geometry.coping_length_m === 0) {
    warnings.push(
      "No coping is counted. An uncapped parapet takes water straight into the joint at the top, which is where most parapet failures start.",
    );
  }
  if (geometry.movement_joints > 0) {
    warnings.push(
      `${geometry.movement_joints} movement joint${geometry.movement_joints > 1 ? "s" : ""} counted at ${input.movement_joint_spacing_m} m centres. Sealant and backing rod are not priced here.`,
    );
  }
  warnings.push(
    "This is a material takeoff, not a structural design. Stem thickness, anchorage, wind loading and the reinforcement schedule are engineering decisions.",
  );
  warnings.push(...unpricedWarnings(priced.missing));

  steps.push({
    label: "Standard cited",
    detail: `${geometry.standard.code} (${geometry.standard.name}), ${geometry.standard.geography}: ${geometry.standard.use}`,
  });

  return {
    ok: true,
    errors: [],
    warnings,
    steps,
    lines: priced.lines,
    priced_subtotal: priced.priced_subtotal,
    material_subtotal: priced.material_subtotal,
    labour_total: 0,
    grand_total: priced.material_subtotal,
    incomplete: priced.missing.length > 0,
    missing: priced.missing,
    tax_status: TAX_NOT_DETERMINED,
  };
}
