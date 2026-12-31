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
import {
  DEFAULT_PRICES,
  calculateBuildToRoof,
} from "@/lib/estimation/build-to-roof-engine";
import { defaultBuildToRoofInput } from "@/lib/ai-foundation/engines-registry";
import type {
  BuildToRoofInput,
  MeasuredRoof,
  RoofingMaterial,
} from "@/types/build-to-roof";
import {
  bayAreaBeyondExtent,
  floorCount,
  floorOf,
  measuresOf,
  openingSchedule,
  partitionBuiltLengths,
  wallsOf,
  type PresetDocument,
} from "./preset-document";
import { bayWorks, type BayWorks } from "./bay-costing";
import { wallRunLengthM } from "./partition-walls";
import { roofOf } from "./roof-model";
import {
  buildParametricRoof,
  ROOF_MATERIAL_OPTIONS,
  roofSettingsOf,
  type RoofMaterialKey,
} from "./roof-parametric";
import { PARAPET_HEIGHT_M, roofTakeoff } from "./roof-takeoff";
import { timberSection } from "./timber-sections";

const sectionArea = (key: string) => {
  const s = timberSection(key);
  return s.breadthMm * s.depthMm;
};
import { leanToTakeoff, porchRoofs } from "./roof-porch";

export interface PlanCost {
  /**
   * True when the market has a price book of its own and the totals below are
   * in its currency. False means the drawing was measured but not priced.
   */
  priced: boolean;
  /** What the engine says the building costs, in the market's currency. */
  grandTotal: number | null;
  materialsTotal: number | null;
  labourTotal: number | null;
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
  /**
   * The area plain openings take out of the walls. A way through with no leaf
   * and no frame is never in the priced schedule, but the wall it cuts is still
   * not built there.
   */
  plainOpeningAreaM2: number;
  /** The same wall area after those openings are taken out. */
  netWallAreaM2: number;
  storeys: number;
  /**
   * The bays' and bows' own works (low wall, foundation, roof, cantilevered
   * floor), priced from the engine input's rates and already in the totals.
   * Null when the drawing has none.
   */
  bayWorks: BayWorks | null;
  /** Itemized Build-to-Roof stage breakdown when available. */
  stageBreakdown: { stage: string; label: string; total: number }[];
  /** Every default the engine had to apply, so nothing is silently assumed. */
  assumptions: string[];
}

/**
 * Whether the engine holds reference prices for this market. Only the Nigerian
 * book ships with the engine; every other market is measured, not priced, until
 * it has a book of its own. This mirrors the engine's own refusal, so the panel
 * and the engine cannot disagree about which markets carry a price.
 */
export function planMarketIsPriced(marketCode: string): boolean {
  return (marketCode || "NG").trim().toUpperCase() === "NG";
}

/**
 * Every material price at zero. Handed to the engine for a market without a
 * book, so it still quantifies the building (blocks, cement, steel) without
 * borrowing another country's prices; the zero total is never shown.
 */
function unpricedBook(): BuildToRoofInput["prices"] {
  return Object.fromEntries(
    Object.entries(DEFAULT_PRICES).map(([key, value]) => [
      key,
      typeof value === "number" ? 0 : value,
    ]),
  ) as unknown as BuildToRoofInput["prices"];
}

/**
 * The engine input for a drawing. Pure and exported, because a test can then
 * assert what the drawing says about itself without running the whole engine.
 */
/** The engine's name for each roof covering the drawing can choose. */
export function engineRoofingMaterial(
  material: RoofMaterialKey,
): RoofingMaterial {
  if (material.startsWith("longspan")) return "long_span_aluminium";
  if (material === "stone-coated") return "stone_coated";
  if (material === "asphalt-shingle") return "shingle";
  return "custom";
}

export interface PlanCostOptions {
  /**
   * The market book's price for one piece of the chosen covering, when the
   * covering is not longspan (a stone-coated tile, a shingle bundle, a
   * concrete tile or a slate). Without it such a covering is counted, not
   * costed, rather than charged at the longspan sheet's price.
   */
  roofCoveringRate?: number | null;
  /**
   * The market book's price for a metre of valley gutter. Without it the
   * engine falls back to its flashing price, as it always has.
   */
  valleyGutterRate?: number | null;
}

/**
 * The drawn roof, measured: the generated roof's sloped faces, creases and
 * classified edges, and its take-off, in the engine's terms. Null for a roof
 * left off or a plan the generator cannot roof.
 */
export function measuredRoofOf(
  document: PresetDocument,
  options: PlanCostOptions = {},
): MeasuredRoof | null {
  const stored = roofOf(document);
  if (stored.style === "none") return null;
  const settings = roofSettingsOf(document.roof);
  const roof = buildParametricRoof(document.rooms, settings);
  if (!roof.ok) return null;
  const takeoff = roofTakeoff(roof);
  // A lower veranda or porch that stands out beyond the top floor has its own
  // lean-to, priced with the main roof.
  const porches = porchRoofs(document.rooms, settings);
  const porchTakeoffs = porches.map((porch) => leanToTakeoff(porch));
  const allTakeoffs = [takeoff, ...porchTakeoffs];
  const qty = (key: string) =>
    allTakeoffs.reduce(
      (sum, item) =>
        sum + (item.lines.find((line) => line.key === key)?.quantity ?? 0),
      0,
    );
  const roofs = [roof, ...porches.map((porch) => porch.roof)];
  const total = (pick: (item: typeof roof) => number) =>
    roofs.reduce((sum, item) => sum + pick(item), 0);
  // The masonry above the eaves stands on the wall line, not out at the
  // overhang: the gables and mono high wall of the same roof with none, or a
  // flat roof's parapet.
  let wallAbove = 0;
  if (settings.style === "flat") {
    wallAbove = roof.wallPerimeterM * PARAPET_HEIGHT_M;
  } else if (settings.style !== "hip") {
    const atWall = buildParametricRoof(document.rooms, {
      ...settings,
      overhangMm: 0,
    });
    wallAbove = atWall.ok
      ? atWall.infills.reduce((sum, infill) => sum + infill.areaM2, 0)
      : 0;
  }
  const option =
    ROOF_MATERIAL_OPTIONS.find((item) => item.key === settings.material) ??
    ROOF_MATERIAL_OPTIONS[0];
  const covering = takeoff.lines.find((line) => line.key === "covering");
  const coveringPieces = allTakeoffs.reduce((sum, item) => {
    const line = item.lines.find((entry) => entry.key === "covering");
    return sum + (line && line.unit === "no" ? Math.round(line.quantity) : 0);
  }, 0);
  const longspan = option.key.startsWith("longspan");
  const rate = options.roofCoveringRate;
  const mainIsDeck = settings.style === "flat" || covering?.unit === "m3";
  // Each member in its indicative section; where a porch's lean-to needs a
  // bigger one than the main roof, the bigger one, so no member is priced
  // lighter than the heaviest of its kind.
  const timberSections: Record<string, string> = {};
  for (const item of allTakeoffs)
    for (const line of item.lines) {
      if (!line.section) continue;
      const held = timberSections[line.key];
      if (!held || sectionArea(line.section) > sectionArea(held))
        timberSections[line.key] = line.section;
    }
  const indicative = allTakeoffs.some((item) => item.sizing !== null);
  const timberBasis = `rafters at ${takeoff.settings.rafterSpacingMm} mm, purlins at ${takeoff.settings.purlinSpacingMm} mm, trusses at ${takeoff.settings.trussSpacingMm} mm, each member measured where it lies on the roof`;
  return {
    source: "the Plan Studio roof",
    sloped_area_m2: round3(total((item) => item.slopedAreaM2)),
    plan_area_m2: round3(total((item) => item.planAreaM2)),
    // A porch is open, so its lean-to has no insulated ceiling.
    ceiling_area_m2: round3(roof.wallAreaM2),
    ridge_m: round3(total((item) => item.ridgeLengthM)),
    hip_m: round3(total((item) => item.hipLengthM)),
    valley_m: round3(total((item) => item.valleyLengthM)),
    gutter_m: round3(total((item) => item.gutterRunM)),
    verge_m: round3(total((item) => item.vergeLengthM)),
    top_edge_m: round3(total((item) => item.topEdgeM)),
    wall_above_eaves_m2: round3(wallAbove),
    covering_pieces: coveringPieces,
    covering_label: covering?.label ?? option.label,
    // A flat or concrete main roof is a deck; a lean-to beside it is sheeted
    // or tiled in the chosen covering, so the two are measured apart.
    ...(mainIsDeck && coveringPieces > 0 && option.coverageM2 !== null
      ? {
          covering_coverage_m2: option.coverageM2,
          deck_area_m2: round3(roof.slopedAreaM2),
        }
      : { covering_coverage_m2: mainIsDeck ? null : option.coverageM2 }),
    covering_priced: longspan,
    ...(!longspan && typeof rate === "number" && rate > 0
      ? { covering_unit_price: rate, covering_priced: true }
      : {}),
    rafter_m: round3(qty("rafters")),
    purlin_m: round3(qty("purlins")),
    tie_beam_m: round3(qty("tie-beams")),
    strut_m: round3(qty("struts")),
    king_post_m: round3(qty("king-posts")),
    hip_rafter_m: round3(qty("hip-rafters")),
    valley_rafter_m: round3(qty("valley-rafters")),
    ridge_beam_m: round3(qty("ridge-beam")),
    wall_plate_m: round3(qty("wall-plate")),
    timber_basis: timberBasis,
    timber_sections: timberSections,
    timber_sizes_indicative: indicative,
    porch_names: porches.map((porch) => porch.roomName || "a porch"),
  };
}

/**
 * The book's valley gutter price laid over the engine's prices, when it has
 * one. The engine merges a partial price set onto its market defaults.
 */
function withValleyGutterRate(
  prices: BuildToRoofInput["prices"] | undefined,
  rate: number | null | undefined,
): { prices?: BuildToRoofInput["prices"] } {
  if (!(rate && rate > 0)) return prices ? { prices } : {};
  return {
    prices: {
      ...(prices ?? {}),
      valley_gutter_per_meter: rate,
    } as BuildToRoofInput["prices"],
  };
}

export function planEngineInput(
  document: PresetDocument,
  marketCode: string,
  options: PlanCostOptions = {},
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
  const blockInches = Math.max(1, Math.round(walls.externalThicknessMm / 25.4));
  const namedBlock = `${blockInches}inch`;
  const roofPatch: Partial<BuildToRoofInput> = {};
  // A drawing with no roof settings shows the default hip roof in the 2D roof
  // plan and in 3D, so it is priced as that roof, not as the engine's gable.
  {
    const storedRoof = roofOf(document);
    const roofSettings = roofSettingsOf(storedRoof);
    if (storedRoof.style === "none" || roofSettings.style === "flat") {
      roofPatch.roof_type = "flat";
      roofPatch.roof_pitch_degrees = 0;
    } else if (roofSettings.style === "mono") {
      roofPatch.roof_type = "mono_pitch";
      roofPatch.roof_pitch_degrees = roofSettings.pitchDeg;
    } else if (roofSettings.style === "gable") {
      roofPatch.roof_type = "gable";
      roofPatch.roof_pitch_degrees = roofSettings.pitchDeg;
    } else {
      roofPatch.roof_type = "hip";
      roofPatch.roof_pitch_degrees = roofSettings.pitchDeg;
    }
    roofPatch.roof_overhang = round3(roofSettings.overhangMm / 1000);
    roofPatch.roofing_material = engineRoofingMaterial(roofSettings.material);
    if (roofSettings.style === "flat")
      roofPatch.parapet_height_m = PARAPET_HEIGHT_M;
    const measured = measuredRoofOf(document, options);
    if (measured) roofPatch.roof_measured = measured;
  }

  return {
    ...base,
    ...roofPatch,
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
    // The run stays whole: the DPC and footings under a partition run under
    // its plain openings and under a low wall too. The face nobody builds
    // comes off the wall area instead, through the engine's unbuilt-face input.
    internal_wall_length: measures.internalWallM,
    internal_wall_void_area: partitionVoidAreaM2(document, ceiling * storeys),
    internal_wall_thickness: walls.internalThicknessMm / 1000,
    // Blocks are sold by width in inches, and the engine names the unit that way.
    block_width: blockInches,
    // The named size the engine validates, kept in step with the width so a
    // 6 inch outer wall is not reported as a 9 inch block.
    block_size: (["9inch", "6inch", "5inch"].includes(namedBlock)
      ? namedBlock
      : "custom") as BuildToRoofInput["block_size"],
    // A market without a book is quantified at zero prices and reported as
    // unpriced, never priced at Nigerian rates.
    ...withValleyGutterRate(
      planMarketIsPriced(marketCode) ? undefined : unpricedBook(),
      options.valleyGutterRate,
    ),
    // The drawn openings, in the shared model's millimetres, are authoritative.
    openingGroups: openingSchedule(document, marketCode),
    // Bay and bow floors stand out past the rectangle the engine prices, so
    // the part outside it is handed over as floor of its own.
    ...bayEngineAreas(document),
  };
}

/** What the estimate says about the roof it priced. */
export function roofNotes(input: BuildToRoofInput): string[] {
  const measured = input.roof_measured;
  if (!measured) return [];
  const notes = [
    ...(measured.porch_names && measured.porch_names.length > 0
      ? [
          `Lean-to roofs over ${measured.porch_names.join(", ")} are priced with the main roof.`,
        ]
      : []),
    `The roof is priced from the generated roof: ${measured.sloped_area_m2.toFixed(2)} m² of slope, ${measured.ridge_m.toFixed(2)} m of ridge, ${measured.hip_m.toFixed(2)} m of hip, ${measured.valley_m.toFixed(2)} m of valley and ${measured.gutter_m.toFixed(2)} m of gutter.`,
  ];
  if (measured.covering_coverage_m2 === null)
    notes.push(
      "The concrete roof deck is measured, not priced, in the roofing stage.",
    );
  else if (!measured.covering_priced)
    notes.push(
      `${measured.covering_label} have no piece price in this book, so the covering is counted, not costed.`,
    );
  return notes;
}

/** Bay floor outside the engine's rectangle, as the engine's inputs. */
function bayEngineAreas(document: PresetDocument): {
  ground_floor_extra_area?: number;
  upper_floor_extra_area?: number;
} {
  const beyond = bayAreaBeyondExtent(document);
  return {
    ...(beyond.groundM2 > 0
      ? { ground_floor_extra_area: round3(beyond.groundM2) }
      : {}),
    ...(beyond.upperM2 > 0
      ? { upper_floor_extra_area: round3(beyond.upperM2) }
      : {}),
  };
}

/** What the estimate says about the bay and bow floors it counted. */
export function bayFloorNotes(document: PresetDocument): string[] {
  const measures = measuresOf(document);
  if (!(measures.bayAreaM2 > 0)) return [];
  const beyond = bayAreaBeyondExtent(document);
  const notes = [
    `Bay and bow windows add ${measures.bayAreaM2.toFixed(2)} m² of floor to the measured floor area.`,
  ];
  if (beyond.groundM2 > 0)
    notes.push(
      `${beyond.groundM2.toFixed(2)} m² of ground-floor bay stands outside the building rectangle and is added to the hardcore, sand bed, DPM and ground slab.`,
    );
  if (beyond.upperM2 > 0)
    notes.push(
      `${beyond.upperM2.toFixed(2)} m² of upper-floor bay is priced as a cantilevered floor slab under the bay works below.`,
    );
  return notes;
}

const round3 = (value: number) => Math.round(value * 1000) / 1000;

/**
 * The internal wall face the engine would count but nobody builds, in m².
 *
 * The engine prices the whole internal run at one height, the storey height
 * times the number of storeys. A hand-drawn partition only stands to its own
 * height (or its floor's ceiling), so everything above it is taken off; and
 * every plain opening in it is taken off at its own height. Doors and windows
 * are not here: they are in the opening schedule, which the engine deducts
 * itself.
 */
export function partitionVoidAreaM2(
  document: PresetDocument,
  engineWallHeightM: number,
): number {
  if (!(engineWallHeightM > 0)) return 0;
  const ceilingOf = new Map<number, number>();
  for (const room of document.rooms) {
    const floor = floorOf(room);
    ceilingOf.set(floor, Math.max(ceilingOf.get(floor) ?? 0, room.ceilingM));
  }
  let area = 0;
  // Only the wall's own blockwork: a stretch along a room wall is that room
  // wall, which stands full height and is not in the partitions' run.
  const built = partitionBuiltLengths(document);
  for (const wall of document.partitions ?? []) {
    const lengthM = built.get(wall.id) ?? 0;
    if (!(lengthM > 0)) continue;
    const ceiling = ceilingOf.get(wall.floor ?? 0) ?? 3;
    const ownHeightM = Math.min(
      engineWallHeightM,
      wall.heightMm && wall.heightMm > 0 ? wall.heightMm / 1000 : ceiling,
    );
    area += lengthM * (engineWallHeightM - ownHeightM);
  }
  area += plainOpeningDeduction(document).areaM2;
  return round3(area);
}

/**
 * The run a part-height partition does not have.
 *
 * The engine builds every metre of internal run to the full floor-to-floor
 * height, so a 1.2 m screen wall in a 3 m storey was priced as 3 m of wall.
 * Kept as the equivalent run, for display and for the thickness adjustment;
 * the engine itself now gets the unbuilt face as an area (see
 * `partitionVoidAreaM2`), so the DPC and footings keep the full run.
 */
export function partitionHeightDeduction(
  document: PresetDocument,
  storeyHeightM: number,
): number {
  if (!(storeyHeightM > 0)) return 0;
  let runM = 0;
  const built = partitionBuiltLengths(document);
  for (const wall of document.partitions ?? []) {
    if (!(wall.heightMm && wall.heightMm > 0)) continue;
    const lengthM = built.get(wall.id) ?? 0;
    if (!(lengthM > 0)) continue;
    const heightM = Math.min(wall.heightMm / 1000, storeyHeightM);
    runM += lengthM * (1 - heightM / storeyHeightM);
  }
  return round3(runM);
}

/**
 * The hand-drawn wall run built in a block other than the plan's internal one,
 * grouped by thickness. Each run is the full-height equivalent the engine
 * builds, so a part-height wall in another block is not counted at full height.
 */
export function offThicknessRuns(
  document: PresetDocument,
): { thicknessMm: number; lengthM: number; runM: number }[] {
  const internalMm = wallsOf(document).internalThicknessMm;
  const ceilingOf = new Map<number, number>();
  for (const room of document.rooms) {
    const floor = floorOf(room);
    ceilingOf.set(floor, Math.max(ceilingOf.get(floor) ?? 0, room.ceilingM));
  }
  const defaultStoreyHeight = document.rooms.length
    ? Math.max(...document.rooms.map((room) => room.ceilingM))
    : 3;
  const byThickness = new Map<number, { lengthM: number; runM: number }>();
  const built = partitionBuiltLengths(document);
  for (const wall of document.partitions ?? []) {
    const thickness = wall.thicknessMm;
    if (!(thickness && thickness > 0) || thickness === internalMm) continue;
    const lengthM = built.get(wall.id) ?? 0;
    if (!(lengthM > 0)) continue;
    const floorCeiling = ceilingOf.get(wall.floor ?? 0) ?? defaultStoreyHeight;
    const heightShare =
      wall.heightMm && wall.heightMm > 0 && floorCeiling > 0
        ? Math.min(wall.heightMm / 1000, floorCeiling) / floorCeiling
        : 1;
    const entry = byThickness.get(thickness) ?? { lengthM: 0, runM: 0 };
    entry.lengthM += lengthM;
    entry.runM += lengthM * heightShare;
    byThickness.set(thickness, entry);
  }
  return [...byThickness.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([thicknessMm, { lengthM, runM }]) => ({
      thicknessMm,
      lengthM: round3(lengthM),
      runM: round3(runM),
    }));
}

/** The engine's accepted range for a wall thickness, in millimetres. */
const MIN_ENGINE_THICKNESS_MM = 50;
const MAX_ENGINE_THICKNESS_MM = 600;

/**
 * What building the off-thickness runs in their own thickness changes, from
 * the engine itself.
 *
 * The engine takes one internal thickness, so the main run prices every
 * hand-drawn wall in the plan's internal block. For each other thickness the
 * same building is run twice with only that run as its internal walls: once at
 * the wall's own thickness and once at the internal one. The difference is
 * what the thickness changes (the footing under the wall and everything priced
 * from it), so the plan stays priced by the one engine rather than by a second
 * set of rates kept here.
 */
export function thicknessAdjustment(
  document: PresetDocument,
  marketCode: string,
  base: BuildToRoofInput = planEngineInput(document, marketCode),
): {
  grandTotal: number;
  materialsTotal: number;
  labourTotal: number;
  runs: { thicknessMm: number; lengthM: number; runM: number }[];
} {
  const runs = offThicknessRuns(document).filter(
    (run) =>
      run.runM > 0 &&
      run.thicknessMm >= MIN_ENGINE_THICKNESS_MM &&
      run.thicknessMm <= MAX_ENGINE_THICKNESS_MM,
  );
  let grandTotal = 0;
  let materialsTotal = 0;
  let labourTotal = 0;
  for (const run of runs) {
    const only = (thicknessM: number) =>
      calculateBuildToRoof({
        ...base,
        internal_wall_length: run.runM,
        // Keep unrelated void area from other walls/plain openings out of the
        // thickness delta comparison so only thickness changes are measured.
        internal_wall_void_area: 0,
        internal_wall_thickness: thicknessM,
      });
    const own = only(run.thicknessMm / 1000);
    const internal = only(base.internal_wall_thickness);
    grandTotal += own.grand_total - internal.grand_total;
    materialsTotal += own.materials_total - internal.materials_total;
    labourTotal += own.labour_total - internal.labour_total;
  }
  return { grandTotal, materialsTotal, labourTotal, runs };
}

/**
 * Hand-drawn walls built in a block other than the plan's internal one, named
 * in the assumptions so the reader knows what the adjustment covers.
 */
export function partitionThicknessNotes(document: PresetDocument): string[] {
  const internalMm = wallsOf(document).internalThicknessMm;
  return offThicknessRuns(document).map(({ thicknessMm, lengthM }) =>
    thicknessMm >= MIN_ENGINE_THICKNESS_MM &&
    thicknessMm <= MAX_ENGINE_THICKNESS_MM
      ? `${lengthM} m of hand-drawn wall is ${thicknessMm} mm thick; its footing is priced at ${thicknessMm} mm rather than the plan's ${internalMm} mm internal block. Blocks are counted by wall face at the plan's one block price, so check the unit price of a ${thicknessMm} mm block.`
      : `${lengthM} m of hand-drawn wall is ${thicknessMm} mm thick, outside the ${MIN_ENGINE_THICKNESS_MM}–${MAX_ENGINE_THICKNESS_MM} mm the estimator prices; it is quantified in the plan's ${internalMm} mm internal block, so price that run separately.`,
  );
}

/**
 * What the plain openings in the hand-drawn walls remove.
 *
 * A plain opening is a way through with no leaf and no frame, so it is kept out
 * of the priced schedule rather than sold as a door. The wall it cuts is still
 * not built, so its area comes out of the wall area (here, and through
 * `partitionVoidAreaM2` in the engine). The run is left whole: the DPC and
 * footing carry on under it. Measured at the opening's own height, or the full
 * wall height where none was given. `runM` is the same area as a length of wall
 * at that floor's ceiling, for display only.
 */
export function plainOpeningDeduction(document: PresetDocument): {
  areaM2: number;
  runM: number;
} {
  const ceilingOf = new Map<number, number>();
  for (const room of document.rooms) {
    const floor = floorOf(room);
    ceilingOf.set(floor, Math.max(ceilingOf.get(floor) ?? 0, room.ceilingM));
  }
  let areaM2 = 0;
  let runM = 0;
  for (const wall of document.partitions ?? []) {
    const ceiling = ceilingOf.get(wall.floor ?? 0) ?? 3;
    const wallHeightM =
      wall.heightMm && wall.heightMm > 0 ? wall.heightMm / 1000 : ceiling;
    const lengthM = wallRunLengthM(wall);
    if (!(lengthM > 0)) continue;
    for (const opening of wall.openings ?? []) {
      if (opening.category !== "opening") continue;
      const widthM = Math.min(opening.widthMm / 1000, lengthM);
      const heightM =
        opening.heightMm && opening.heightMm > 0
          ? Math.min(opening.heightMm / 1000, wallHeightM)
          : wallHeightM;
      if (!(widthM > 0) || !(heightM > 0)) continue;
      const area = widthM * heightM;
      areaM2 += area;
      if (ceiling > 0) runM += area / ceiling;
    }
  }
  return { areaM2: round3(areaM2), runM: round3(runM) };
}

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
 * Measure and, where the market has a book, price the drawing. Null only when
 * there is nothing to measure or the engine refuses the input; a market without
 * prices still gets its quantities, with `priced: false` and no totals.
 */
export function planCost(
  document: PresetDocument,
  marketCode: string,
  options: PlanCostOptions = {},
): PlanCost | null {
  return planCostDetailed(document, marketCode, options).cost;
}

/**
 * Same authoritative pricing as planCost, but also returns a human-readable
 * error string if the engine refuses the drawing instead of failing silently.
 */
export function planCostDetailed(
  document: PresetDocument,
  marketCode: string,
  options: PlanCostOptions = {},
): { cost: PlanCost | null; error: string | null } {
  const measures = measuresOf(document);
  const standaloneOnly =
    document.rooms.length === 0 &&
    (document.partitions?.length ?? 0) > 0 &&
    measures.internalWallM > 0;
  if (
    !standaloneOnly &&
    (document.rooms.length === 0 || !(measures.floorAreaM2 > 0))
  ) {
    return { cost: null, error: null };
  }

  try {
    const input = planEngineInput(document, marketCode, options);
    const priced = planMarketIsPriced(marketCode);
    if (standaloneOnly) {
      // Price standalone walls through the same Build-to-Roof engine by taking
      // the delta between the wall run and zero internal walls, so roof, slab
      // and site overheads cancel to zero. Standalone walls stand one storey
      // tall even if placed on an upper floor tab.
      const shellLength = Math.max(1, measures.widthM);
      const shellWidth = Math.max(1, measures.depthM);
      const singleStoreyVoid = partitionVoidAreaM2(
        document,
        input.floor_to_floor_height,
      );
      const withWallsInput: BuildToRoofInput = {
        ...input,
        number_of_floors: 1,
        building_type: "bungalow",
        building_length: shellLength,
        building_width: shellWidth,
        internal_wall_void_area: singleStoreyVoid,
      };
      const withoutWallsInput: BuildToRoofInput = {
        ...withWallsInput,
        internal_wall_length: 0,
        internal_wall_void_area: 0,
        openingGroups: [],
      };
      const withWalls = calculateBuildToRoof(withWallsInput);
      const withoutWalls = calculateBuildToRoof(withoutWallsInput);
      const adjustment = thicknessAdjustment(
        document,
        marketCode,
        withWallsInput,
      );
      const openingsAreaM2 = round3(
        withWalls.openings_schedule?.totalAreaM2 ?? 0,
      );
      const plain = plainOpeningDeduction(document);
      const withLines = blockLinesFrom(withWalls.shopping_list ?? []);
      const baseMap = new Map(
        blockLinesFrom(withoutWalls.shopping_list ?? []).map((line) => [
          line.label,
          line.quantity,
        ]),
      );
      const blockLines = withLines
        .map((line) => ({
          label: line.label,
          quantity: Math.max(
            0,
            round3(line.quantity - (baseMap.get(line.label) ?? 0)),
          ),
        }))
        .filter((line) => line.quantity > 0);
      const blocks = blockLines.length
        ? Math.round(
            blockLines.reduce((total, line) => total + line.quantity, 0),
          )
        : null;
      const baseStageMap = new Map(
        (withoutWalls.stages ?? []).map((stage) => [
          stage.stage,
          stage.stage_total,
        ]),
      );
      const stageBreakdown: PlanCost["stageBreakdown"] = (
        withWalls.stages ?? []
      )
        .map((stage) => ({
          stage: stage.stage,
          label: stage.stage_label,
          total: round3(
            stage.stage_total - (baseStageMap.get(stage.stage) ?? 0),
          ),
        }))
        .filter((stage) => Math.abs(stage.total) >= 0.01);
      if (priced) {
        const withRoleLabour = (withWalls.role_labour ?? []).reduce(
          (sum, line) => sum + line.total,
          0,
        );
        const withoutRoleLabour = (withoutWalls.role_labour ?? []).reduce(
          (sum, line) => sum + line.total,
          0,
        );
        const roleLabourDelta = round3(withRoleLabour - withoutRoleLabour);
        if (roleLabourDelta >= 0.01) {
          stageBreakdown.push({
            stage: "role_labour",
            label: "Role labour and supervision",
            total: roleLabourDelta,
          });
        }
        const contingencyDelta = round3(
          (withWalls.contingency ?? 0) - (withoutWalls.contingency ?? 0),
        );
        if (contingencyDelta >= 0.01) {
          stageBreakdown.push({
            stage: "contingency",
            label: "Contingency",
            total: contingencyDelta,
          });
        }
        if (Math.abs(adjustment.grandTotal) >= 0.01) {
          stageBreakdown.push({
            stage: "wall_thickness_adjustment",
            label: "Wall thickness adjustment",
            total: round3(adjustment.grandTotal),
          });
        }
      }
      return {
        error: null,
        cost: {
          priced,
          grandTotal: priced
            ? Math.max(
                0,
                withWalls.grand_total -
                  withoutWalls.grand_total +
                  adjustment.grandTotal,
              )
            : null,
          materialsTotal: priced
            ? Math.max(
                0,
                withWalls.materials_total -
                  withoutWalls.materials_total +
                  adjustment.materialsTotal,
              )
            : null,
          labourTotal: priced
            ? Math.max(
                0,
                withWalls.labour_total -
                  withoutWalls.labour_total +
                  adjustment.labourTotal,
              )
            : null,
          bayWorks: null,
          blocks,
          blockLines,
          floorAreaM2: 0,
          grossWallAreaM2: measures.grossWallAreaM2,
          openingsAreaM2,
          plainOpeningAreaM2: plain.areaM2,
          netWallAreaM2: Math.max(
            0,
            round3(measures.grossWallAreaM2 - openingsAreaM2 - plain.areaM2),
          ),
          storeys: floorCount(document),
          stageBreakdown,
          assumptions: [
            "Standalone wall estimate: roof, floor slab and external perimeter are excluded.",
            ...partitionThicknessNotes(document),
          ],
        },
      };
    }
    const result = calculateBuildToRoof(input);
    const adjustment = thicknessAdjustment(document, marketCode, input);
    const openingsAreaM2 = round3(result.openings_schedule?.totalAreaM2 ?? 0);
    const plain = plainOpeningDeduction(document);
    const blockLines = blockLinesFrom(result.shopping_list ?? []);
    const blocks = blockLines.length
      ? Math.round(blockLines.reduce((total, line) => total + line.quantity, 0))
      : null;
    const bay = bayWorks(document, input);
    const bayShown = bay.bays > 0 ? bay : null;
    const stageBreakdown: PlanCost["stageBreakdown"] = (result.stages ?? [])
      .map((stage) => ({
        stage: stage.stage,
        label: stage.stage_label,
        total: round3(stage.stage_total),
      }))
      .filter((stage) => stage.total > 0);
    if (priced) {
      const roleLabourTotal = round3(
        (result.role_labour ?? []).reduce((sum, line) => sum + line.total, 0),
      );
      if (roleLabourTotal >= 0.01) {
        stageBreakdown.push({
          stage: "role_labour",
          label: "Role labour and supervision",
          total: roleLabourTotal,
        });
      }
      const contingencyTotal = round3(result.contingency ?? 0);
      if (contingencyTotal >= 0.01) {
        stageBreakdown.push({
          stage: "contingency",
          label: "Contingency",
          total: contingencyTotal,
        });
      }
      if (Math.abs(adjustment.grandTotal) >= 0.01) {
        stageBreakdown.push({
          stage: "wall_thickness_adjustment",
          label: "Wall thickness adjustment",
          total: round3(adjustment.grandTotal),
        });
      }
      if (bay.grandTotal >= 0.01) {
        stageBreakdown.push({
          stage: "bay_window_works",
          label: "Bay and bow window works",
          total: round3(bay.grandTotal),
        });
      }
    }
    return {
      error: null,
      cost: {
        priced,
        grandTotal: priced
          ? result.grand_total + adjustment.grandTotal + bay.grandTotal
          : null,
        materialsTotal: priced
          ? result.materials_total +
            adjustment.materialsTotal +
            bay.materialsTotal
          : null,
        // The contractor's percentage on the bay works is labour paid on top,
        // as the engine reports its own fee under labour.
        labourTotal: priced
          ? result.labour_total +
            adjustment.labourTotal +
            bay.labourTotal +
            bay.feeTotal
          : null,
        bayWorks: bayShown,
        blocks,
        blockLines,
        floorAreaM2: measures.floorAreaM2,
        grossWallAreaM2: measures.grossWallAreaM2,
        openingsAreaM2,
        plainOpeningAreaM2: plain.areaM2,
        // Gross less what every opening removes, doors, windows and the plain
        // ways through alike: the wall a blocklayer actually builds, and the
        // figure the estimator prints.
        netWallAreaM2: Math.max(
          0,
          round3(measures.grossWallAreaM2 - openingsAreaM2 - plain.areaM2),
        ),
        storeys: floorCount(document),
        stageBreakdown,
        assumptions: [
          ...(result.assumptions ?? []),
          ...partitionThicknessNotes(document),
          ...bayFloorNotes(document),
          ...bay.notes,
          ...roofNotes(input),
        ],
      },
    };
  } catch (err) {
    return {
      cost: null,
      error:
        err instanceof Error
          ? err.message
          : "The estimator could not price this drawing.",
    };
  }
}
