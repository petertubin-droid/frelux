/**
 * Stairs on their own: the riser and going layout for one flight, checked
 * against the market's stair code, then the concrete, formwork and
 * reinforcement that layout needs.
 *
 * The geometry, the code rules, the waist design and the takeoff are the same
 * code the Suspended Slab & Stair Takeoff uses, so a stair measured here and a
 * stair measured inside the slab tool cannot disagree. What this engine does
 * not do is design the floor the stair serves: it measures the stair alone.
 */
import {
  calculateSuspendedFloorAndStair,
  layoutStair,
  stairRulesForMarket,
  type ConcreteSpec,
  type ElementTakeoff,
  type StairLayout,
} from "@/lib/engineering/suspended-floor-stair";
import type { SlabDesignResult } from "@/lib/engineering/structural-calculator";
import {
  CEMENT_BULK_DENSITY_KG_M3,
  DRY_WET_RATIO,
} from "@/lib/estimation/build-to-roof-engine";
import { resolveCementBag } from "@/config/cement-bag";
import { resolveRebarStockLength } from "@/config/steel-stock";
import {
  SpecialistInputError,
  round,
  type DesignCheck,
  type SpecialistResult,
  type TakeoffLine,
} from "./types";

export interface StairCalculatorInput {
  marketCode?: string;
  /** Floor to floor: the total rise the stair has to climb. */
  floorToFloorM: number;
  /** Clear width between the strings; raised to the code minimum when narrower. */
  stairWidthM?: number;
  coverMm?: number;
  concreteGrade?: string;
  concreteWastePercent?: number;
  rebarWastePercent?: number;
}

export interface StairCalculatorResult extends SpecialistResult {
  layout: StairLayout;
  design: SlabDesignResult;
  concrete: ConcreteSpec;
  /** Concrete placed, m³, before waste. */
  concreteM3: number;
  formworkM2: number;
  props: number;
  cementBags: number | null;
  cementBagKg: number;
  sandM3: number | null;
  aggregateM3: number | null;
  rebarMassKg: number;
  bindingWireKg: number;
}

const finite = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

function need(value: number, label: string, min: number, max: number): number {
  if (!finite(value) || value < min || value > max) {
    throw new SpecialistInputError(
      `${label} must be between ${min} and ${max}.`,
    );
  }
  return value;
}

function optional(
  value: number | undefined,
  label: string,
  min: number,
  max: number,
): number | undefined {
  if (value === undefined || !finite(value)) return undefined;
  if (value < min || value > max) {
    throw new SpecialistInputError(
      `${label} must be between ${min} and ${max}.`,
    );
  }
  return value;
}

/**
 * The stair's own plan footprint: two flights end to end plus the half landing,
 * as wide as the stair. The shared engine wants a floor because it also
 * measures one; the stair quantities it returns depend only on the stair, so
 * this only has to be large enough for the floor check to be meaningful.
 */
function footprintFor(
  flightRunM: number,
  landingLengthM: number,
  widthM: number,
) {
  return {
    floorLengthM: round(2 * flightRunM + landingLengthM, 2),
    floorWidthM: round(Math.max(widthM, landingLengthM), 2),
  };
}

export function calculateStair(
  input: StairCalculatorInput,
): StairCalculatorResult {
  const marketCode = (input.marketCode || "NG").trim().toUpperCase();
  const floorToFloorM = need(
    input.floorToFloorM,
    "Floor-to-floor height",
    2,
    6,
  );
  const width = optional(input.stairWidthM, "Clear stair width", 0.6, 3);
  const cover = optional(input.coverMm, "Cover to reinforcement", 15, 75);
  const concreteWaste = optional(
    input.concreteWastePercent,
    "Concrete waste",
    0,
    25,
  );
  const rebarWaste = optional(
    input.rebarWastePercent,
    "Reinforcement waste",
    0,
    25,
  );

  const rules = stairRulesForMarket(marketCode);
  const base = layoutStair(marketCode, floorToFloorM, width);
  const footprint = footprintFor(
    base.flightRunM,
    base.landingLengthM,
    base.widthM,
  );

  let takeoff;
  try {
    takeoff = calculateSuspendedFloorAndStair({
      marketCode,
      floorLengthM: footprint.floorLengthM,
      floorWidthM: footprint.floorWidthM,
      suspendedFloors: 1,
      floorToFloorM,
      stairWidthM: width,
      concreteGrade: input.concreteGrade?.trim() || undefined,
      coverMm: cover,
      concreteWastePercent: concreteWaste,
      rebarWastePercent: rebarWaste,
    });
  } catch (error) {
    if (error instanceof RangeError)
      throw new SpecialistInputError(error.message);
    throw error;
  }

  const { layout, design, perStair } = takeoff.stair;
  const concrete = takeoff.concrete;
  const wastePercent = concreteWaste ?? 5;
  const steelWaste = rebarWaste ?? 5;

  // Concrete, cement, sand and aggregate for the stair alone.
  const orderM3 = perStair.concreteM3 * (1 + wastePercent / 100);
  const dry = orderM3 * DRY_WET_RATIO;
  const bag = resolveCementBag(marketCode);
  const mix = concrete.nominalMix;
  const parts = mix ? mix.cement + mix.sand + mix.aggregate : 0;
  const cementBags = mix
    ? Math.ceil(
        (dry * (mix.cement / parts) * CEMENT_BULK_DENSITY_KG_M3) / bag.bagKg,
      )
    : null;
  const sandM3 = mix ? round(dry * (mix.sand / parts), 2) : null;
  const aggregateM3 = mix ? round(dry * (mix.aggregate / parts), 2) : null;

  // Reinforcement, by diameter, from the same bar lines the slab tool prints.
  const byDia = new Map<
    number,
    { lengthM: number; massKg: number; bars: number }
  >();
  for (const bar of perStair.bars) {
    const entry = byDia.get(bar.diameterMm) ?? {
      lengthM: 0,
      massKg: 0,
      bars: 0,
    };
    entry.lengthM += bar.totalLengthM;
    entry.massKg += bar.massKg;
    entry.bars += bar.bars;
    byDia.set(bar.diameterMm, entry);
  }
  const rebarMassKg = round(
    [...byDia.values()].reduce((s, e) => s + e.massKg, 0) *
      (1 + steelWaste / 100),
    1,
  );
  const bindingWireKg = round(rebarMassKg * 0.02, 1);
  const stock = resolveRebarStockLength(marketCode);
  const stockLengthM = stock.lengthM;
  const totalBarLengthM = round(
    [...byDia.values()].reduce((sum, e) => sum + e.lengthM, 0) *
      (1 + steelWaste / 100),
    1,
  );

  const lines: TakeoffLine[] = [];
  lines.push({
    key: "stair-concrete",
    label: `Stair concrete, waist ${layout.waistMm} mm, ${layout.risers} steps and half landing`,
    quantity: round(perStair.concreteM3, 2),
    unit: "m³",
    category: "Concrete",
    basis: `Two inclined waists + ${layout.treadsPerFlight[0] + layout.treadsPerFlight[1]} step triangles (½ × ${layout.riserMm} × ${layout.goingMm} mm × ${layout.widthM} m) + landing ${layout.landingLengthM} × ${layout.landingDepthM} m × waist`,
  });
  lines.push({
    key: "stair-concrete-order",
    label: "Concrete to order or batch, including waste",
    quantity: round(orderM3, 2),
    unit: "m³",
    category: "Concrete",
    basis: `${round(perStair.concreteM3, 2)} m³ placed × (1 + ${wastePercent}% waste)`,
  });
  if (cementBags !== null && sandM3 !== null && aggregateM3 !== null) {
    lines.push(
      {
        key: "stair-cement",
        label: `Cement in ${bag.bagKg} kg bags`,
        quantity: cementBags,
        unit: "bags",
        category: "Materials",
        basis: `${round(orderM3, 2)} m³ × ${DRY_WET_RATIO} dry factor × ${mix!.cement}/${parts} cement × ${CEMENT_BULK_DENSITY_KG_M3} kg/m³ ÷ ${bag.bagKg} kg`,
      },
      {
        key: "stair-sand",
        label: "Sharp sand",
        quantity: sandM3,
        unit: "m³",
        category: "Materials",
        basis: `${round(orderM3, 2)} m³ × ${DRY_WET_RATIO} × ${mix!.sand}/${parts}`,
      },
      {
        key: "stair-aggregate",
        label: "Granite or coarse aggregate",
        quantity: aggregateM3,
        unit: "m³",
        category: "Materials",
        basis: `${round(orderM3, 2)} m³ × ${DRY_WET_RATIO} × ${mix!.aggregate}/${parts}`,
      },
    );
  }
  lines.push({
    key: "stair-formwork",
    label: "Soffit, riser and side formwork",
    quantity: round(perStair.formworkM2, 2),
    unit: "m²",
    category: "Formwork",
    basis: `Inclined soffits + landing soffit + ${layout.risers} riser boards + stringer sides + landing edges`,
  });
  lines.push({
    key: "stair-props",
    label: "Props under the flights and landing",
    quantity: perStair.props,
    unit: "no.",
    category: "Formwork",
    basis: "1.2 m prop grid under every soffit",
  });
  for (const [diameterMm, entry] of [...byDia.entries()].sort(
    (a, b) => a[0] - b[0],
  )) {
    lines.push({
      key: `stair-rebar-${diameterMm}`,
      label: `${diameterMm} mm reinforcement`,
      quantity: round(entry.lengthM * (1 + steelWaste / 100), 1),
      unit: "m",
      category: "Reinforcement",
      basis: `${entry.bars} bars cut, with anchorage and laps, + ${steelWaste}% offcut waste; about ${round(entry.massKg * (1 + steelWaste / 100), 1)} kg`,
    });
  }
  lines.push({
    key: "stair-stock-lengths",
    label: `Bars to buy in ${stockLengthM} m stock lengths`,
    quantity: Math.ceil(totalBarLengthM / stockLengthM),
    unit: "lengths",
    category: "Reinforcement",
    basis: `Total bar length after waste ÷ ${stockLengthM} m`,
  });
  lines.push({
    key: "stair-binding-wire",
    label: "Binding wire",
    quantity: bindingWireKg,
    unit: "kg",
    category: "Reinforcement",
    basis: "2% of the reinforcement mass",
  });

  const checks: DesignCheck[] = [
    {
      label: `Rise within ${rules.code}`,
      pass:
        layout.riserMm <= rules.maxRiserMm + 1e-6 &&
        layout.riserMm >= rules.minRiserMm - 1e-6,
      detail: `${layout.riserMm.toFixed(1)} mm per riser over ${layout.risers} risers; ${rules.code} allows ${rules.minRiserMm} to ${rules.maxRiserMm} mm.`,
    },
    {
      label: "Going within the code",
      pass:
        layout.goingMm >= rules.minGoingMm - 1e-6 &&
        layout.goingMm <= rules.maxGoingMm + 1e-6,
      detail: `${layout.goingMm.toFixed(1)} mm tread; allowed ${rules.minGoingMm} to ${rules.maxGoingMm} mm.`,
    },
  ];
  if (rules.stepRuleMm) {
    checks.push({
      label: "2R + G comfort rule",
      pass:
        layout.stepRuleMm >= rules.stepRuleMm.min - 1e-6 &&
        layout.stepRuleMm <= rules.stepRuleMm.max + 1e-6,
      detail: `2 × ${layout.riserMm.toFixed(1)} + ${layout.goingMm.toFixed(1)} = ${layout.stepRuleMm.toFixed(1)} mm; the rule asks for ${rules.stepRuleMm.min} to ${rules.stepRuleMm.max} mm.`,
    });
  }
  if (rules.maxPitchDeg !== null) {
    checks.push({
      label: "Pitch within the code",
      pass: layout.pitchDeg <= rules.maxPitchDeg + 1e-6,
      detail: `${layout.pitchDeg.toFixed(1)}°, allowed up to ${rules.maxPitchDeg}°.`,
    });
  }
  checks.push({
    label: "Clear width",
    pass: layout.widthM * 1000 >= rules.minWidthMm - 1e-6,
    detail: `${Math.round(layout.widthM * 1000)} mm clear; ${rules.code} asks for at least ${rules.minWidthMm} mm.`,
  });
  checks.push({
    label: "Waist deflection",
    pass: design.deflection_check_pass,
    detail: `${layout.waistMm} mm waist, designed as a simply supported inclined slab over ${base.flightRunM.toFixed(2)} m.`,
  });

  const assumptions = [
    `Stair: dog-leg with a half landing, ${layout.risers} risers of ${layout.riserMm.toFixed(1)} mm and ${layout.goingMm.toFixed(1)} mm goings to ${rules.code} (${rules.reference}).`,
    `Flights of ${layout.flights[0]} and ${layout.flights[1]} risers, ${layout.treadsPerFlight[0]} and ${layout.treadsPerFlight[1]} treads, half landing ${layout.landingLengthM} × ${layout.landingDepthM} m, clear width ${layout.widthM} m.`,
    `Waist ${layout.waistMm} mm designed to ${concrete.standard} as a simply supported inclined slab, ${design.recommended_bar_diameter} mm main bars at ${design.recommended_bar_spacing} mm.`,
    `Concrete: ${concrete.mixNote}; ${wastePercent}% waste.`,
    `Reinforcement: anchorage 40 and laps 45 bar diameters, ${stockLengthM} m stock lengths, ${steelWaste}% offcut waste; binding wire at 2% of bar mass.`,
    concrete.nominalMix
      ? `Cement in ${bag.bagKg} kg bags${bag.isMarketSpecific ? "" : " (fallback; no local bag size configured)"}.`
      : "Ready-mixed concrete: no cement, sand or aggregate split is given.",
  ];

  const warnings: string[] = [];
  if (!rules.isMarketSpecific) warnings.push(rules.reference);
  warnings.push(...layout.checks);
  if (!design.deflection_check_pass)
    warnings.push("The waist fails its deflection check at this thickness.");
  warnings.push(
    "Preliminary layout and takeoff. A structural engineer must design the stair, its supports and its reinforcement before construction or ordering.",
  );

  return {
    layout,
    design,
    concrete,
    concreteM3: round(perStair.concreteM3, 2),
    formworkM2: round(perStair.formworkM2, 2),
    props: perStair.props,
    cementBags,
    cementBagKg: bag.bagKg,
    sandM3,
    aggregateM3,
    rebarMassKg,
    bindingWireKg,
    lines,
    checks,
    warnings,
    assumptions,
    summary: [
      { label: "Risers", value: layout.risers, unit: "no." },
      { label: "Riser height", value: round(layout.riserMm, 1), unit: "mm" },
      { label: "Going (tread)", value: round(layout.goingMm, 1), unit: "mm" },
      { label: "Total going", value: round(base.flightRunM * 2, 2), unit: "m" },
      { label: "Pitch", value: round(layout.pitchDeg, 1), unit: "°" },
      {
        label: "Stair concrete",
        value: round(perStair.concreteM3, 2),
        unit: "m³",
      },
      { label: "Formwork", value: round(perStair.formworkM2, 2), unit: "m²" },
    ],
  };
}
