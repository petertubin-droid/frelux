/**
 * What a bay or bow window's own works cost: the low wall under its glass, the
 * strip foundation under that wall, its own roof, and on an upper floor the
 * cantilevered floor it stands on.
 *
 * The Build-to-Roof engine prices a building as one rectangle, so it never
 * sees these. They are measured here from the same outline the 3D shell and
 * the elevations draw (`bayLocalOutline`), and priced from the engine input's
 * own price book, labour rates, wastage, mixes, block size and trench, so a
 * bay is never priced at a rate the rest of the house does not use.
 *
 * The roof and the upper floor are cantilevered slabs. Their thickness and
 * steel come from the site's slab designer (`designSlab`, cantilever case)
 * sized for the bay's projection and loads. That is a quantity allowance for
 * the estimate, not a structural design: an engineer has to design and detail
 * the cantilever before it is built.
 */
import {
  cementBagKgFor,
  concreteToMaterials,
  foundationCoursesFor,
  frameMix,
  getRebarPriceForDiameter,
  m3ToTrips,
  mortarPerM2For,
  mortarToMaterials,
  blocksPerM2,
  HOLLOW_BLOCK_CORE_FRACTION,
  resolvedRateBooks,
} from "@/lib/estimation/build-to-roof-engine";
import { rebarMassPerM } from "@/lib/estimation/shared/rebar-mass";
import { designSlab } from "@/lib/engineering/structural-calculator";
import {
  DEFAULT_PROP_GRID_M,
  concreteSpecForMarket,
  residentialLoadsForMarket,
} from "@/lib/engineering/suspended-floor-stair";
import type { BuildToRoofInput } from "@/types/build-to-roof";
import { isOpenSpace } from "./plan-walls";
import { bayAreaOutsideM2, bayLocalOutline, isBayOpening } from "./bay-geometry";
import { bayFloorAreaM2, bayProjectionMm } from "./opening-styles";
import {
  DEFAULT_SILL_MM,
  floorOf,
  roomOpenings,
  roomsExtent,
  type PresetDocument,
} from "./preset-document";

export type BayElement = "low_wall" | "foundation" | "roof" | "cantilever";

export interface BayCostLine {
  element: BayElement;
  label: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  /** Material or labour, so the two totals can be split as the engine does. */
  kind: "material" | "labour";
  total: number;
}

export interface BayWorks {
  /** Bays and bows with works of their own. */
  bays: number;
  lines: BayCostLine[];
  /** Money per element, materials and labour together. */
  byElement: Record<BayElement, number>;
  materialsTotal: number;
  labourTotal: number;
  /** The contractor's percentage, when the input charges one. */
  feeTotal: number;
  /** The engine input's contingency percentage on the bay works. */
  contingencyTotal: number;
  grandTotal: number;
  /** Measured quantities, for the notes and the tests. */
  measured: {
    lowWallAreaM2: number;
    foundationRunM: number;
    roofAreaM2: number;
    cantileverAreaM2: number;
  };
  notes: string[];
}

/** Bar length a stock length is bought in, m. */
const STOCK_LENGTH_M = 12;
/** Anchorage of a cantilever's top bars past the wall line, in diameters. */
const ANCHORAGE_DIAMETERS = 40;
/** A flat roof's imposed load for maintenance access, kN/m² (BS 6399-3). */
const ROOF_IMPOSED_KPA = 0.75;
/** Screed and waterproofing on the bay roof, kN/m². */
const ROOF_FINISHES_KPA = 1.0;
/** Floor finishes on the cantilevered floor, kN/m² (the suspended slab's). */
const FLOOR_FINISHES_KPA = 1.5;
/** Hollow blockwork with render, kN per m² of face. */
const BLOCKWALL_KPA = 2.5;
/** Glazing and frame, kN per m² of face. */
const GLAZING_KPA = 0.5;
/** Steel tied with binding wire at 2% of its mass, as the engine ties it. */
const BINDING_WIRE_SHARE = 0.02;
/** Concrete cover to the bay slabs' steel, mm. */
const COVER_MM = 25;

const round = (n: number, dp = 2) => {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
};

interface Slab {
  areaM2: number;
  edgeM: number;
  projectionM: number;
  widthM: number;
  liveKpa: number;
  deadKpa: number;
}

interface SlabTakeoff {
  concreteM3: number;
  formworkM2: number;
  props: number;
  steel: Map<number, number>; // diameter → metres
  thicknessMm: number;
}

/** Thickness and steel of a cantilevered bay slab, from the slab designer. */
function slabTakeoff(slab: Slab, marketCode: string): SlabTakeoff | null {
  if (!(slab.areaM2 > 0) || !(slab.projectionM > 0) || !(slab.widthM > 0))
    return null;
  const concrete = concreteSpecForMarket(marketCode);
  const design = designSlab({
    span_x: round(slab.projectionM, 3),
    span_y: round(Math.max(slab.widthM, slab.projectionM), 3),
    slab_type: "cantilever_slab",
    support_condition: "cantilever",
    live_load: slab.liveKpa,
    dead_load: slab.deadKpa,
    concrete_grade: concrete.gradeId as never,
    steel_grade: "Fe500",
    cover_mm: COVER_MM,
    market_code: marketCode,
  });
  const tMm = Math.max(100, design.recommended_thickness);
  const d = design.recommended_bar_diameter;
  const spacing = Math.max(50, design.recommended_bar_spacing) / 1000;
  const spacing2 =
    Math.max(50, design.recommended_bar_spacing_secondary ?? design.recommended_bar_spacing) / 1000;
  // Top bars across the width, each running the projection and back into the
  // floor by the projection or the anchorage, whichever is longer.
  const back = Math.max(slab.projectionM, (ANCHORAGE_DIAMETERS * d) / 1000);
  const mainBars = Math.ceil(slab.widthM / spacing) + 1;
  const mainM = mainBars * (slab.projectionM + back);
  // Distribution bars along the width, spaced out over the projection.
  const distBars = Math.ceil(slab.projectionM / spacing2) + 1;
  const distM = distBars * slab.widthM;
  const steel = new Map<number, number>([[d, mainM + distM]]);
  const t = tMm / 1000;
  return {
    concreteM3: slab.areaM2 * t,
    formworkM2: slab.areaM2 + slab.edgeM * t,
    props: Math.max(1, Math.ceil(slab.areaM2 / (DEFAULT_PROP_GRID_M * DEFAULT_PROP_GRID_M))),
    steel,
    thicknessMm: tMm,
  };
}

/**
 * The works each bay and bow window needs beyond the straight wall it opens in,
 * priced from the engine input. Empty when the drawing has none.
 */
export function bayWorks(
  document: PresetDocument,
  input: BuildToRoofInput,
): BayWorks {
  const empty: BayWorks = {
    bays: 0,
    lines: [],
    byElement: { low_wall: 0, foundation: 0, roof: 0, cantilever: 0 },
    materialsTotal: 0,
    labourTotal: 0,
    feeTotal: 0,
    contingencyTotal: 0,
    grandTotal: 0,
    measured: { lowWallAreaM2: 0, foundationRunM: 0, roofAreaM2: 0, cantileverAreaM2: 0 },
    notes: [],
  };
  const extent = roomsExtent(document.rooms);
  if (!extent) return empty;
  const market = input.market_code || "NG";
  const loads = residentialLoadsForMarket(market);

  let bays = 0;
  let lowWallAreaM2 = 0;
  let foundationRunM = 0;
  const roofSlabs: Slab[] = [];
  const cantileverSlabs: Slab[] = [];

  for (const room of document.rooms) {
    if (isOpenSpace(room.spaceType)) continue;
    for (const opening of roomOpenings(room)) {
      if (!isBayOpening(opening)) continue;
      const outline = bayLocalOutline(opening);
      if (outline.length < 3) continue;
      let glazingM = 0;
      for (let i = 0; i < outline.length - 1; i += 1)
        glazingM += Math.hypot(
          outline[i + 1].s - outline[i].s,
          outline[i + 1].n - outline[i].n,
        );
      const p = bayProjectionMm(opening) / 1000;
      const w = Math.max(0, opening.widthMm) / 1000;
      const whole = bayFloorAreaM2(opening);
      const outside = bayAreaOutsideM2(room, opening, extent);
      const share = whole > 0 ? Math.min(1, Math.max(0, outside / whole)) : 0;
      const ceiling = room.ceilingM;
      const sill = Math.min(
        Math.max(0, opening.sillMm ?? DEFAULT_SILL_MM.window) / 1000,
        ceiling,
      );
      const top = Math.min(sill + Math.max(300, opening.heightMm ?? 0) / 1000, ceiling);
      bays += 1;
      lowWallAreaM2 += glazingM * sill;
      // A bay that stands into a recess is on the house's own slab, under its
      // own roof: only the part outside the rectangle needs its own.
      if (!(share > 0)) continue;
      const edgeM = glazingM * share;
      roofSlabs.push({
        areaM2: outside,
        edgeM,
        projectionM: p * share,
        widthM: w,
        liveKpa: ROOF_IMPOSED_KPA,
        deadKpa: ROOF_FINISHES_KPA,
      });
      if (floorOf(room) === 0) {
        foundationRunM += edgeM;
      } else {
        // The low wall, the glass and half the bay roof bear on the tip of the
        // cantilever: a line load P whose moment P·p is carried as the
        // uniform load 2P/p, so the slab designer sees the same moment.
        const tipKnPerM =
          BLOCKWALL_KPA * sill +
          GLAZING_KPA * Math.max(0, top - sill) +
          ((ROOF_FINISHES_KPA + 0.12 * 24) * p) / 2;
        const projection = p * share;
        cantileverSlabs.push({
          areaM2: outside,
          edgeM,
          projectionM: projection,
          widthM: w,
          liveKpa: loads.floorImposedKpa,
          deadKpa: FLOOR_FINISHES_KPA + (projection > 0 ? (2 * tipKnPerM) / projection : 0),
        });
      }
    }
  }
  if (bays === 0) return empty;

  const { prices, labour, wastage } = resolvedRateBooks(input);
  const bag = cementBagKgFor(input);
  const lines: BayCostLine[] = [];
  const material = (
    element: BayElement,
    label: string,
    baseQty: number,
    wastagePct: number,
    unit: string,
    unitPrice: number,
  ) => {
    if (!(baseQty > 0)) return;
    const raw = baseQty * (1 + Math.max(0, wastagePct) / 100);
    const qty = unit === "pcs" || unit === "lengths" ? Math.ceil(raw) : round(raw);
    lines.push({ element, label, quantity: qty, unit, unitPrice, kind: "material", total: round(qty * unitPrice) });
  };
  const work = (element: BayElement, label: string, qty: number, unit: string, rate: number) => {
    if (!(qty > 0)) return;
    const q = round(qty, 3);
    lines.push({ element, label, quantity: q, unit, unitPrice: rate, kind: "labour", total: round(q * rate) });
  };
  const sandTrip = prices.sand_per_trip ?? 0;
  const graniteTrip = prices.granite_per_trip ?? 0;
  /** Concrete as the engine buys it: wastage on the wet volume, then the mix. */
  const concrete = (element: BayElement, what: string, wetM3: number, mix: { cement: number; sand: number; granite: number }) => {
    if (!(wetM3 > 0)) return;
    const ordered = wetM3 * (1 + Math.max(0, wastage.concrete ?? 0) / 100);
    const m = concreteToMaterials(ordered, mix.cement, mix.sand, mix.granite, bag);
    material(element, `Cement (${what})`, m.cement_bags, 0, "bags", prices.cement_per_bag);
    material(element, `Sand (${what})`, m3ToTrips(m.sand_m3), 0, "trips", sandTrip);
    material(element, `Granite (${what})`, m3ToTrips(m.granite_m3), 0, "trips", graniteTrip);
    work(element, `Concrete labour (${what})`, wetM3, "m³", labour.concrete_per_m3);
  };
  const blockwork = (element: BayElement, what: string, areaM2: number) => {
    if (!(areaM2 > 0)) return;
    const blocks = areaM2 * blocksPerM2(input.block_length, input.block_height);
    material(element, `Blocks (${what})`, blocks, wastage.blocks, "pcs", prices.block_per_piece);
    const mortar = areaM2 * mortarPerM2For(input);
    const m = mortarToMaterials(mortar, input.mortar_mix_cement, input.mortar_mix_sand, bag);
    material(element, `Cement (${what} mortar)`, m.cement_bags, wastage.cement, "bags", prices.cement_per_bag);
    material(element, `Sand (${what} mortar)`, m3ToTrips(m.sand_m3), wastage.sand, "trips", sandTrip);
    work(element, `Blocklaying (${what})`, Math.ceil(blocks), "blocks", labour.blockwork_per_block);
  };

  // Low wall under the glass, on every floor, from the floor to the sill.
  blockwork("low_wall", "bay low wall", lowWallAreaM2);

  // Strip foundation under a ground-floor bay's low wall, in the house's trench.
  if (foundationRunM > 0) {
    const fw = input.foundation_width;
    const excavation = foundationRunM * fw * input.foundation_depth;
    const blinding = foundationRunM * fw * input.blinding_thickness;
    const footing = foundationRunM * fw * input.footing_thickness;
    const { courseHeight, courses } = foundationCoursesFor({
      foundation_depth: input.foundation_depth,
      blinding_thickness: input.blinding_thickness,
      footing_thickness: input.footing_thickness,
      block_height: input.block_height,
      dpc_height_above_ground_m: input.dpc_height_above_ground_m,
    });
    const blockAreaM2 = foundationRunM * courseHeight * courses;
    const belowGround = Math.max(
      0,
      Math.min(courseHeight * courses, input.foundation_depth - input.blinding_thickness - input.footing_thickness),
    );
    work("foundation", "Excavation (bay trench)", excavation, "m³", labour.excavation_per_m3);
    concrete("foundation", "bay blinding", blinding, {
      cement: input.blinding_mix_cement ?? 1,
      sand: input.blinding_mix_sand ?? 3,
      granite: input.blinding_mix_granite ?? 6,
    });
    concrete("foundation", "bay footing", footing, {
      cement: input.concrete_mix_cement,
      sand: input.concrete_mix_sand,
      granite: input.concrete_mix_granite,
    });
    blockwork("foundation", "bay foundation", blockAreaM2);
    if (input.fill_foundation_block_cores !== false)
      concrete("foundation", "bay block core fill", blockAreaM2 * input.wall_thickness * HOLLOW_BLOCK_CORE_FRACTION, {
        cement: input.concrete_mix_cement,
        sand: input.concrete_mix_sand,
        granite: input.concrete_mix_granite,
      });
    work(
      "foundation",
      "Backfilling (bay trench)",
      Math.max(0, excavation - blinding - footing - foundationRunM * belowGround * input.wall_thickness),
      "m³",
      labour.backfilling_per_m3,
    );
    material("foundation", "DPC (bay low wall)", foundationRunM, 0, "m", prices.dpc_per_meter);
  }

  // Cantilevered slabs: the bay's roof, and an upper bay's floor.
  const priceSlabs = (element: BayElement, what: string, slabs: Slab[]) => {
    const steel = new Map<number, number>();
    let concreteM3 = 0;
    let formworkM2 = 0;
    let props = 0;
    const thicknesses: number[] = [];
    for (const slab of slabs) {
      const t = slabTakeoff(slab, market);
      if (!t) continue;
      concreteM3 += t.concreteM3;
      formworkM2 += t.formworkM2;
      props += t.props;
      thicknesses.push(t.thicknessMm);
      for (const [d, m] of t.steel) steel.set(d, (steel.get(d) ?? 0) + m);
    }
    concrete(element, what, concreteM3, frameMix(input));
    let steelKg = 0;
    for (const [d, metres] of [...steel.entries()].sort((a, b) => a[0] - b[0])) {
      const kg = metres * rebarMassPerM(d);
      steelKg += kg;
      material(
        element,
        `Y${d} bars (${what})`,
        metres / STOCK_LENGTH_M,
        wastage.reinforcement,
        "lengths",
        getRebarPriceForDiameter(d, prices),
      );
    }
    material(element, `Binding wire (${what})`, steelKg * BINDING_WIRE_SHARE, 0, "kg", prices.binding_wire_per_kg);
    work(element, `Steel fixing (${what})`, (steelKg * (1 + (wastage.reinforcement ?? 0) / 100)) / 1000, "t", labour.reinforcement_per_tonne);
    material(element, `Formwork (${what})`, formworkM2, 0, "m²", prices.formwork_per_m2);
    work(element, `Formwork labour (${what})`, formworkM2, "m²", labour.formwork_per_m2);
    const hire = prices.props_hire_per_piece_week ?? 0;
    if (hire > 0) {
      const weeks = Math.max(1, input.props_hire_weeks ?? 4);
      material(element, `Props hire (${what}, ${weeks} weeks)`, props * weeks, 0, "piece-weeks", hire);
    } else {
      material(element, `Props (${what})`, props, 0, "pcs", prices.props_per_piece ?? 0);
    }
    return thicknesses;
  };
  const roofT = priceSlabs("roof", "bay roof slab", roofSlabs);
  const cantT = priceSlabs("cantilever", "bay cantilever floor", cantileverSlabs);

  const byElement: Record<BayElement, number> = { low_wall: 0, foundation: 0, roof: 0, cantilever: 0 };
  let materialsTotal = 0;
  let labourTotal = 0;
  for (const line of lines) {
    byElement[line.element] = round(byElement[line.element] + line.total);
    if (line.kind === "material") materialsTotal += line.total;
    else labourTotal += line.total;
  }
  materialsTotal = round(materialsTotal);
  labourTotal = round(labourTotal);
  const feePct =
    labour.contractor_fee_type === "percent" ? Math.max(0, labour.contractor_fee_percent ?? 0) : 0;
  const feeTotal = round(((materialsTotal + labourTotal) * feePct) / 100);
  const contingencyTotal = round(
    ((materialsTotal + labourTotal + feeTotal) * Math.max(0, input.contingency_percent ?? 0)) / 100,
  );

  const roofAreaM2 = roofSlabs.reduce((s, r) => s + r.areaM2, 0);
  const cantileverAreaM2 = cantileverSlabs.reduce((s, r) => s + r.areaM2, 0);
  const range = (ts: number[]) =>
    ts.length === 0 ? "" : Math.min(...ts) === Math.max(...ts) ? `${Math.min(...ts)} mm` : `${Math.min(...ts)}–${Math.max(...ts)} mm`;
  const notes: string[] = [];
  if (lowWallAreaM2 > 0)
    notes.push(
      `The low wall under each bay's glass is priced as ${round(lowWallAreaM2)} m² of the house's external blockwork, from the floor to the sill.`,
    );
  if (foundationRunM > 0)
    notes.push(
      `${round(foundationRunM)} m of strip foundation is priced under the ground-floor bays' low walls, in the house's own trench, footing and foundation courses.`,
    );
  if (roofAreaM2 > 0)
    notes.push(
      `Each bay has its own flat concrete roof, ${round(roofAreaM2)} m² at ${range(roofT)}, priced as a slab cantilevered from the wall. Waterproofing and flashing to the main wall are not included.`,
    );
  if (cantileverAreaM2 > 0)
    notes.push(
      `The upper-floor bays stand on ${round(cantileverAreaM2)} m² of cantilevered floor slab at ${range(cantT)}, sized for the low wall, glass and roof at its tip, with top bars carried back into the floor. This is a priced allowance, not a design: have an engineer design and detail the cantilever before it is built.`,
    );
  if (roofAreaM2 > 0 && cantileverAreaM2 > 0)
    notes.push(
      "A ground-floor bay directly under an upper-floor bay is priced with its own roof as well; take it off if the bay above covers it.",
    );

  return {
    bays,
    lines,
    byElement,
    materialsTotal,
    labourTotal,
    feeTotal,
    contingencyTotal,
    grandTotal: round(materialsTotal + labourTotal + feeTotal + contingencyTotal),
    measured: {
      lowWallAreaM2: round(lowWallAreaM2, 3),
      foundationRunM: round(foundationRunM, 3),
      roofAreaM2: round(roofAreaM2, 3),
      cantileverAreaM2: round(cantileverAreaM2, 3),
    },
    notes,
  };
}
