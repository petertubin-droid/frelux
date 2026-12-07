/**
 * The bridge between a market's building template and its design plans.
 *
 * A template is a market's version of a building type ("wa-2br-bungalow"),
 * while the six design plans are authored once per catalogue type
 * ("2br-bungalow"). The calculators hold a template, so they need a reliable way
 * to reach the plans for it: an exact key after the market prefix, then the
 * dwelling kind and the number of storeys, then bedrooms alone.
 */

import {
  BUILDING_TYPE_CATALOGUE,
  findBuildingTypeProgramme,
  type BuildingTypeProgramme,
} from "@/lib/measurement/building-type-catalogue";
import type { BuildingPreset } from "@/lib/measurement/building-presets";

const KIND_WORDS: Array<[RegExp, string]> = [
  [/bungalow/, "bungalow"],
  [/duplex/, "duplex"],
  [/terrace/, "terrace"],
  [/semi[- ]detached/, "semi-detached"],
  [/detached/, "detached"],
  [/maisonette/, "maisonette"],
  [/penthouse/, "penthouse"],
  [/townhouse/, "townhouse"],
  [/studio/, "studio"],
  [/flat|apartment/, "apartment"],
];

function kindOf(text: string): string | null {
  const lower = text.toLowerCase();
  for (const [pattern, kind] of KIND_WORDS) {
    if (pattern.test(lower)) return kind;
  }
  return null;
}

/**
 * The catalogue type a market template belongs to, when there is one.
 *
 * A cascade of exact matches could not answer the common cases: a market
 * publishes a 4 bedroom duplex where the catalogue carries 2, 3 and 5, so
 * "nearest bedroom count of the same kind" served the 3 bedroom duplex plans;
 * a 3 bedroom semi-detached house was served the 4 bedroom semi. Both are a
 * different house from the one the visitor is building.
 *
 * So candidates are scored instead. Bedrooms matter most, then the number of
 * storeys, then how close the dwelling kind is, then the building category.
 * A plan with the right bedrooms and the wrong storey count beats a plan with
 * the wrong bedrooms and the right storey count, which is the ordering a
 * household would choose for itself.
 */
const KIND_RELATIVES: Record<string, string[]> = {
  bungalow: ["detached", "semi-detached"],
  duplex: ["maisonette", "townhouse", "detached"],
  terrace: ["townhouse", "semi-detached", "duplex"],
  "semi-detached": ["terrace", "detached", "townhouse"],
  detached: ["semi-detached", "terrace", "bungalow"],
  maisonette: ["duplex", "apartment", "penthouse"],
  penthouse: ["apartment", "maisonette", "duplex"],
  townhouse: ["terrace", "duplex", "semi-detached"],
  studio: ["apartment", "flat"],
  apartment: ["flat", "studio", "penthouse"],
  flat: ["apartment", "studio"],
};

function kindCloseness(kind: string | null, type: BuildingTypeProgramme): number {
  if (!kind) return 0;
  const typeKind = kindOf(`${type.key} ${type.label}`);
  if (!typeKind) return 0;
  if (typeKind === kind) return 30;
  // The order of a kind's relatives is a preference, not a set: for a detached
  // house a semi is the nearest neighbour and a terrace the next, so a
  // four-bedroom detached home gets the semi-detached plans, not the terraced.
  const rank = KIND_RELATIVES[kind]?.indexOf(typeKind) ?? -1;
  if (rank >= 0) return 18 - rank * 6;
  return 0;
}

/**
 * Storeys a catalogue type implies. The catalogue records a shape signature
 * rather than a storey count, so this reads the dwelling kind: a bungalow is one
 * floor, a duplex or a maisonette is two, a townhouse is three.
 */
function storeysOfType(type: BuildingTypeProgramme): number {
  return storeysOfKind(kindOf(`${type.key} ${type.label}`));
}

function storeysOfKind(kind: string | null): number {
  if (kind === "townhouse") return 3;
  if (
    kind === "duplex" ||
    kind === "maisonette" ||
    kind === "penthouse" ||
    kind === "terrace" ||
    kind === "semi-detached" ||
    kind === "detached"
  )
    return 2;
  return 1;
}

function scoreProgramme(
  preset: Pick<BuildingPreset, "id" | "label" | "bedrooms" | "storeys" | "units" | "residential" | "category">,
  type: BuildingTypeProgramme,
  kind: string | null,
): number {
  let score = 0;
  if (type.bedrooms === preset.bedrooms) score += 100;
  // A template that names storeys must match them. One that does not is read
  // from its dwelling kind: a "semi-detached house" is two storeys even when the
  // preset leaves the field out, and a block of flats is measured per unit, so
  // the unit is one floor however tall the block is.
  const presetStoreys = isMultiUnitPreset(preset)
    ? 1
    : Math.max(preset.storeys ?? 1, storeysOfKind(kind));
  if (storeysOfType(type) === presetStoreys) score += 60;
  // A block of dwellings wants the plan of one dwelling, not a house plan.
  if (isMultiUnitPreset(preset)) {
    const typeKind = kindOf(`${type.key} ${type.label}`);
    if (typeKind === "apartment" || typeKind === "flat" || typeKind === "studio")
      score += 45;
  }
  score += kindCloseness(kind, type);
  if (preset.category && type.category === preset.category) score += 20;
  // Residential templates belong to residential types and vice versa.
  const presetResidential = preset.residential !== false;
  if (presetResidential === type.residential) score += 25;
  return score;
}

export function programmeForPreset(
  preset: Pick<
    BuildingPreset,
    "id" | "label" | "bedrooms" | "storeys" | "units" | "residential" | "category"
  >,
): BuildingTypeProgramme | null {
  // 1. The id without its market prefix is usually the catalogue key.
  const bare = preset.id.replace(/^[a-z]{2,3}-/, "");
  const exact = findBuildingTypeProgramme(bare);
  if (exact) return exact;

  const kind = kindOf(`${preset.id} ${preset.label}`);

  // 2. Best scored type. Commercial templates score against commercial types,
  // so a shop is never served a bungalow because both report zero bedrooms.
  const best = BUILDING_TYPE_CATALOGUE.map((type) => ({
    type,
    score: scoreProgramme(preset, type, kind),
  })).sort((a, b) => b.score - a.score)[0];

  if (best && best.score > 0) return best.type;
  return null;
}

/** True when a template is a block of dwellings rather than one home. */
export function isMultiUnitPreset(
  preset: Pick<BuildingPreset, "units" | "label">,
): boolean {
  if ((preset.units ?? 1) > 1) return true;
  // "4 x 2br Flats", "Room and Parlour Block (8 Units)", "a block of flats".
  return /\b\d+\s*x\s*\d+br\b|block of|flats|\bblock\s*\(|\b\d+\s*units\b/i.test(
    preset.label,
  );
}
