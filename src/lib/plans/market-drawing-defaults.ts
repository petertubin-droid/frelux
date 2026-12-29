/**
 * What a new drawing starts with, in the visitor's market.
 *
 * A blank board used to be a Nigerian house whichever country opened it: a
 * 225 mm (9 inch) block outer wall, 150 mm partitions and a 25° hip roof in
 * longspan aluminium. A drawing made in the United States starts as a US
 * building instead, one made in the UK as a UK building, and so on.
 *
 * The wall is the market's engineering wall profile (the same source the plan
 * cards and the quantities read), so there is no second wall table to drift.
 * The roof is the market's usual house roof: a starting point the visitor can
 * change, never a rule. A market with no verified wall and no roof entry keeps
 * the long-standing defaults rather than an invented figure.
 *
 * Only fields the drawing does not already hold are filled: a saved plan keeps
 * the walls and roof it was drawn with.
 */

import {
  DEFAULT_WALLS,
  WALL_PRESETS,
  type PresetDocument,
  type PresetWalls,
} from "./preset-document";
import type { PresetRoof } from "./roof-model";
import { DEFAULT_ROOF_SETTINGS, type RoofMaterialKey } from "./roof-parametric";
import { planWallSpecFor } from "./plan-wall-spec";

export interface MarketRoofDefault {
  style: "hip" | "gable" | "mono" | "flat";
  pitchDeg: number;
  overhangMm: number;
  material: RoofMaterialKey;
}

const NIGERIAN_ROOF: MarketRoofDefault = {
  style: DEFAULT_ROOF_SETTINGS.style,
  pitchDeg: DEFAULT_ROOF_SETTINGS.pitchDeg,
  overhangMm: DEFAULT_ROOF_SETTINGS.overhangMm,
  material: DEFAULT_ROOF_SETTINGS.material,
};

/**
 * The usual pitched house roof, by market. US and Canada: a 6-in-12 gable
 * (26.6°, drawn at 27°) in asphalt shingles with an 18 inch (450 mm) eave.
 * Britain and Ireland: a 35° gable in concrete interlocking tiles with a
 * 300 mm eave. Germany: a 40° gable in concrete tiles. France: a 35° gable in
 * tiles. Australia and New Zealand: a 22° hip, tiled. Every other market
 * starts from the West African hip roof in longspan sheets, the site's
 * original default.
 */
const ROOF_BY_MARKET: Record<string, MarketRoofDefault> = {
  US: {
    style: "gable",
    pitchDeg: 27,
    overhangMm: 450,
    material: "asphalt-shingle",
  },
  CA: {
    style: "gable",
    pitchDeg: 27,
    overhangMm: 450,
    material: "asphalt-shingle",
  },
  GB: {
    style: "gable",
    pitchDeg: 35,
    overhangMm: 300,
    material: "concrete-tile",
  },
  UK: {
    style: "gable",
    pitchDeg: 35,
    overhangMm: 300,
    material: "concrete-tile",
  },
  IE: {
    style: "gable",
    pitchDeg: 35,
    overhangMm: 300,
    material: "concrete-tile",
  },
  DE: {
    style: "gable",
    pitchDeg: 40,
    overhangMm: 500,
    material: "concrete-tile",
  },
  FR: {
    style: "gable",
    pitchDeg: 35,
    overhangMm: 500,
    material: "concrete-tile",
  },
  AU: {
    style: "hip",
    pitchDeg: 22,
    overhangMm: 450,
    material: "concrete-tile",
  },
  NZ: {
    style: "hip",
    pitchDeg: 22,
    overhangMm: 450,
    material: "concrete-tile",
  },
};

const code = (marketCode: string | null | undefined) =>
  (marketCode || "NG").trim().toUpperCase();

/** The roof a new drawing starts with in this market. */
export function marketRoofFor(
  marketCode: string | null | undefined,
): MarketRoofDefault {
  return { ...(ROOF_BY_MARKET[code(marketCode)] ?? NIGERIAN_ROOF) };
}

/** The outer wall and partition a new drawing starts with in this market. */
export function marketWallsFor(
  marketCode: string | null | undefined,
): PresetWalls {
  const market = code(marketCode) === "UK" ? "GB" : code(marketCode);
  const spec = planWallSpecFor(market);
  const external = spec.external.thicknessMm;
  const internal = spec.internal.thicknessMm;
  if (!spec.external.verified || !(external > 0) || !(internal > 0)) {
    return { ...DEFAULT_WALLS };
  }
  return { externalThicknessMm: external, internalThicknessMm: internal };
}

export interface WallThicknessOption {
  key: string;
  label: string;
  thicknessMm: number;
}

/**
 * The wall thicknesses the drawing offers: the market's own wall first, then
 * the common block sizes, then whatever the drawing already holds, so a select
 * always shows the value in force.
 */
export function wallThicknessOptions(
  marketCode: string | null | undefined,
  kind: "external" | "internal",
  current?: number,
): WallThicknessOption[] {
  const market = code(marketCode) === "UK" ? "GB" : code(marketCode);
  const spec = planWallSpecFor(market);
  const own = kind === "external" ? spec.external : spec.internal;
  const options: WallThicknessOption[] = [];
  const add = (option: WallThicknessOption) => {
    if (!(option.thicknessMm > 0)) return;
    if (options.some((entry) => entry.thicknessMm === option.thicknessMm))
      return;
    options.push(option);
  };
  if (own.verified && own.thicknessMm > 0) {
    add({
      key: `market-${kind}`,
      label: `${own.thicknessMm} mm, ${own.material} (local standard)`,
      thicknessMm: own.thicknessMm,
    });
  }
  for (const preset of WALL_PRESETS) {
    if (kind === "external" && preset.key === "5inch") continue;
    if (kind === "internal" && preset.key === "9inch") continue;
    add({
      key: preset.key,
      label: preset.label,
      thicknessMm: preset.thicknessMm,
    });
  }
  if (current !== undefined && Number.isFinite(current)) {
    add({
      key: `current-${kind}`,
      label: `${current} mm`,
      thicknessMm: current,
    });
  }
  return options;
}

/**
 * Fill the walls, roof and market a drawing does not hold yet from its own
 * market, or the visitor's when the drawing names none. Stored values win.
 */
export function withMarketDefaults(
  document: PresetDocument,
  marketCode: string | null | undefined,
): PresetDocument {
  const market = document.marketCode || marketCode || "NG";
  if (document.walls && document.roof && document.marketCode) return document;
  const roof = marketRoofFor(market);
  return {
    ...document,
    marketCode: market,
    walls: document.walls ?? marketWallsFor(market),
    roof: document.roof ?? (roof as PresetRoof),
  };
}
