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

/** The catalogue type a market template belongs to, when there is one. */
export function programmeForPreset(
  preset: Pick<BuildingPreset, "id" | "label" | "bedrooms">,
): BuildingTypeProgramme | null {
  // 1. The id without its market prefix is usually the catalogue key.
  const bare = preset.id.replace(/^[a-z]{2,3}-/, "");
  const exact = findBuildingTypeProgramme(bare);
  if (exact) return exact;

  // 2. Same dwelling kind and bedroom count.
  const kind = kindOf(`${preset.id} ${preset.label}`);
  const candidates = BUILDING_TYPE_CATALOGUE.filter(
    (type) =>
      type.residential &&
      type.bedrooms === preset.bedrooms &&
      (!kind || kindOf(`${type.key} ${type.label}`) === kind),
  );
  if (candidates.length === 1) return candidates[0];
  if (candidates.length > 1) {
    const stored = candidates.find(
      (type) => /storey/.test(type.key) === /storey/.test(preset.id),
    );
    return stored ?? candidates[0];
  }

  // 2b. The same dwelling kind at the nearest bedroom count: a market may
  // publish a 4 bedroom duplex where the catalogue carries 3 and 5.
  const byKind = BUILDING_TYPE_CATALOGUE.filter(
    (type) =>
      type.residential && kind && kindOf(`${type.key} ${type.label}`) === kind,
  );
  if (byKind.length) {
    return byKind.reduce((best, type) =>
      Math.abs(type.bedrooms - preset.bedrooms) <
      Math.abs(best.bedrooms - preset.bedrooms)
        ? type
        : best,
    );
  }

  // 3. Bedrooms alone, when the kind is not published as a type.
  const byBedrooms = BUILDING_TYPE_CATALOGUE.filter(
    (type) => type.residential && type.bedrooms === preset.bedrooms,
  );
  return byBedrooms.length === 1 ? byBedrooms[0] : null;
}
