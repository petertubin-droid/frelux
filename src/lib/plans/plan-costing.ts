/**
 * What the drawing costs, from the engine that prices a building.
 *
 * The plan is not priced here. This module only translates a drawing into the
 * input Build-to-Roof already takes, and reads back what it says: the block
 * count, the wall area and the total. That keeps one pricing authority in the
 * product, so a figure in the Plan Studio sidebar and the same figure on the
 * estimator page cannot disagree, because they are the same calculation.
 *
 * The geometry comes from the drawing, never from a form: the overall width and
 * depth, the internal partition run, the storey count, the wall thicknesses and
 * the opening schedule are all measured from the rooms. The rest of the input
 * (foundation, roof, mixes, prices) is the engine's own documented default set,
 * which the result reports as assumptions rather than hiding.
 */
import { calculateBuildToRoof } from "@/lib/estimation/build-to-roof-engine";
import { defaultBuildToRoofInput } from "@/lib/ai-foundation/engines-registry";
import type { BuildToRoofInput } from "@/types/build-to-roof";
import {
  floorCount,
  measuresOf,
  openingSchedule,
  wallsOf,
  type PresetDocument,
} from "./preset-document";

export interface PlanCost {
  /** What the engine says the building costs, in the market's currency. */
  grandTotal: number;
  materialsTotal: number;
  labourTotal: number;
  /**
   * Blocks the engine quantified, both the foundation course and the walls, or
   * null when it reported no block line at all.
   */
  blocks: number | null;
  /** The same count, split the way the engine splits it. */
  blockLines: { label: string; quantity: number }[];
  floorAreaM2: number;
  /** External and internal wall area, before openings are deducted. */
  grossWallAreaM2: number;
  /** The area the drawn openings take out of the walls. */
  openingsAreaM2: number;
  /** The same wall area after those openings are taken out. */
  netWallAreaM2: number;
  storeys: number;
  /** Every default the engine had to apply, so nothing is silently assumed. */
  assumptions: string[];
}

/**
 * The engine input for a drawing. Pure and exported, because a test can then
 * assert what the drawing says about itself without running the whole engine.
 */
export function planEngineInput(
  document: PresetDocument,
  marketCode: string,
): BuildToRoofInput {
  const measures = measuresOf(document);
  const walls = wallsOf(document);
  const storeys = floorCount(document);
  const ceiling = document.rooms.length
    ? Math.max(...document.rooms.map((room) => room.ceilingM))
    : 3;

  // The AI layer's documented baseline: foundation, roof, mixes and wastage at
  // the values the engine would otherwise fall back to. Only geometry is ours.
  const base = defaultBuildToRoofInput() as unknown as BuildToRoofInput;

  return {
    ...base,
    project_name: document.name || "Plan Studio drawing",
    location: "",
    market_code: marketCode,
    building_type: storeys > 1 ? "duplex" : "bungalow",
    number_of_floors: storeys,
    measurement_unit: "m",
    building_length: measures.widthM,
    building_width: measures.depthM,
    floor_to_floor_height: ceiling,
    wall_thickness: walls.externalThicknessMm / 1000,
    internal_wall_length: measures.internalWallM,
    internal_wall_thickness: walls.internalThicknessMm / 1000,
    // Blocks are sold by width in inches, and the engine names the unit that way.
    block_width: Math.max(1, Math.round(walls.externalThicknessMm / 25.4)),
    // The drawn openings, in the shared model's millimetres, are authoritative.
    openingGroups: openingSchedule(document, marketCode),
  };
}

const round3 = (value: number) => Math.round(value * 1000) / 1000;

/**
 * Every block line the engine produced. It reports the foundation course and the
 * walls separately, and a plan that quoted only the first would understate the
 * building by two thirds.
 */
function blockLinesFrom(
  shoppingList: { label: string; unit: string; total_quantity: number }[],
) {
  return shoppingList
    .filter(
      (entry) => /block/i.test(entry.label) && /pcs|piece/i.test(entry.unit),
    )
    .map((entry) => ({
      label: entry.label,
      quantity: entry.total_quantity,
    }));
}

/**
 * Price the drawing. Null when there is nothing to price or the engine refuses
 * the input, so the page shows a dash rather than a made-up zero.
 */
export function planCost(
  document: PresetDocument,
  marketCode: string,
): PlanCost | null {
  if (document.rooms.length === 0) return null;
  const measures = measuresOf(document);
  if (!(measures.floorAreaM2 > 0)) return null;

  try {
    const result = calculateBuildToRoof(planEngineInput(document, marketCode));
    const openingsAreaM2 = round3(result.openings_schedule?.totalAreaM2 ?? 0);
    const blockLines = blockLinesFrom(result.shopping_list ?? []);
    const blocks = blockLines.length
      ? Math.round(blockLines.reduce((total, line) => total + line.quantity, 0))
      : null;
    return {
      grandTotal: result.grand_total,
      materialsTotal: result.materials_total,
      labourTotal: result.labour_total,
      blocks,
      blockLines,
      floorAreaM2: measures.floorAreaM2,
      grossWallAreaM2: measures.grossWallAreaM2,
      openingsAreaM2,
      // Gross less what the openings remove: the wall a blocklayer actually
      // builds, and the figure the estimator prints.
      netWallAreaM2: Math.max(
        0,
        round3(measures.grossWallAreaM2 - openingsAreaM2),
      ),
      storeys: floorCount(document),
      assumptions: result.assumptions ?? [],
    };
  } catch {
    return null;
  }
}
