/**
 * Suspended slab and stair takeoff for the dedicated page.
 *
 * The design and the quantities come from the same engine Build-to-Roof's
 * "Suspended Floors & Stairs" stage uses (calculateSuspendedFloorAndStair), so
 * the standalone page and the whole-building estimate can never disagree. This
 * module only reshapes that result into the shared specialist contract: one
 * measured line per material with the arithmetic behind it, the slab and stair
 * checks, warnings, assumptions and a summary, plus the labour measures the
 * Build-to-Roof stage prices (concrete m³, reinforcement tonnes, formwork m²).
 */

import {
  calculateSuspendedFloorAndStair,
  type SuspendedFloorStairInput,
  type SuspendedFloorStairResult,
} from "@/lib/engineering/suspended-floor-stair";
import {
  round,
  SpecialistInputError,
  type DesignCheck,
  type SpecialistResult,
  type TakeoffLine,
} from "./types";

export interface SuspendedSlabStairInput {
  marketCode: string;
  floorLengthM: number;
  floorWidthM: number;
  suspendedFloors: number;
  floorToFloorM: number;
  stairWidthM?: number;
  maxPanelSpanM?: number;
  concreteGrade?: string;
  concreteWastePercent?: number;
  rebarWastePercent?: number;
  coverMm?: number;
}

export interface SuspendedSlabStairResult extends SpecialistResult {
  takeoff: SuspendedFloorStairResult;
}

const finite = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

function need(value: number, label: string, min: number, max: number) {
  if (!finite(value) || value < min || value > max)
    throw new SpecialistInputError(
      `${label} must be between ${min} and ${max}.`,
    );
  return value;
}

function optional(
  value: number | undefined,
  label: string,
  min: number,
  max: number,
): number | undefined {
  if (value === undefined) return undefined;
  return need(value, label, min, max);
}

export function calculateSuspendedSlabStair(
  input: SuspendedSlabStairInput,
): SuspendedSlabStairResult {
  const engineInput: SuspendedFloorStairInput = {
    marketCode: input.marketCode || "NG",
    floorLengthM: need(input.floorLengthM, "Floor length", 1, 200),
    floorWidthM: need(input.floorWidthM, "Floor width", 1, 200),
    suspendedFloors: need(
      input.suspendedFloors,
      "Number of suspended floors",
      1,
      20,
    ),
    floorToFloorM: need(input.floorToFloorM, "Floor-to-floor height", 2, 6),
    stairWidthM: optional(input.stairWidthM, "Stair clear width", 0.6, 3),
    maxPanelSpanM: optional(input.maxPanelSpanM, "Largest panel span", 2, 8),
    concreteGrade: input.concreteGrade?.trim() || undefined,
    concreteWastePercent: optional(
      input.concreteWastePercent,
      "Concrete waste",
      0,
      25,
    ),
    rebarWastePercent: optional(
      input.rebarWastePercent,
      "Reinforcement waste",
      0,
      25,
    ),
    coverMm: optional(input.coverMm, "Cover to reinforcement", 15, 75),
  };
  if (!Number.isInteger(engineInput.suspendedFloors))
    throw new SpecialistInputError(
      "Number of suspended floors must be a whole number.",
    );

  let takeoff: SuspendedFloorStairResult;
  try {
    takeoff = calculateSuspendedFloorAndStair(engineInput);
  } catch (error) {
    if (error instanceof RangeError)
      throw new SpecialistInputError(error.message);
    throw error;
  }

  const { slab, stair, totals, floors, concrete } = takeoff;
  const layout = stair.layout;
  const lines: TakeoffLine[] = [];
  const add = (line: TakeoffLine) => lines.push(line);
  const per = floors === 1 ? "" : ` × ${floors} floors`;

  // ── Concrete ──
  add({
    key: "slab-concrete",
    label: `Suspended slab concrete, ${slab.thicknessMm} mm (${concrete.gradeLabel})`,
    quantity: round(slab.perFloor.concreteM3 * floors, 2),
    unit: "m³",
    category: "Concrete",
    basis: `Net area ${slab.netAreaM2} m² (gross ${slab.grossAreaM2} m² less stair opening ${slab.stairOpeningM2} m²) × ${slab.thicknessMm / 1000} m${per}`,
  });
  add({
    key: "stair-concrete",
    label: `Stair concrete, waist ${layout.waistMm} mm, steps and half landing`,
    quantity: round(stair.perStair.concreteM3 * floors, 2),
    unit: "m³",
    category: "Concrete",
    basis: `Two inclined waists + ${layout.treadsPerFlight[0] + layout.treadsPerFlight[1]} step triangles (½ × ${layout.riserMm} × ${layout.goingMm} mm × ${layout.widthM} m) + landing ${layout.landingLengthM} × ${layout.landingDepthM} m × waist${per}`,
  });
  add({
    key: "concrete-order",
    label: "Concrete to order or batch, including waste",
    quantity: totals.concreteOrderM3,
    unit: "m³",
    category: "Concrete",
    basis: `${totals.concreteM3} m³ placed × (1 + waste)`,
  });
  if (totals.cementBags !== null) {
    add({
      key: "cement",
      label: `Cement, ${totals.cementBagKg} kg bags`,
      quantity: totals.cementBags,
      unit: "bags",
      category: "Concrete",
      basis: `${totals.concreteOrderM3} m³ × 1.54 dry ratio × 1/5.5 cement share (1:1.5:3) × 1440 kg/m³ ÷ ${totals.cementBagKg} kg, rounded up`,
    });
    add({
      key: "sand",
      label: "Sand (fine aggregate)",
      quantity: totals.sandM3 ?? 0,
      unit: "m³",
      category: "Concrete",
      basis: `${totals.concreteOrderM3} m³ × 1.54 × 1.5/5.5`,
    });
    add({
      key: "aggregate",
      label: "Coarse aggregate (granite)",
      quantity: totals.aggregateM3 ?? 0,
      unit: "m³",
      category: "Concrete",
      basis: `${totals.concreteOrderM3} m³ × 1.54 × 3/5.5`,
    });
  }

  // ── Reinforcement ──
  for (const bar of totals.rebar) {
    add({
      key: `rebar-${bar.diameterMm}`,
      label: `${bar.diameterMm} mm bars, ${bar.stockLengthM} m stock lengths`,
      quantity: bar.stockLengths,
      unit: "lengths",
      category: "Reinforcement",
      basis: `${bar.lengthM} m of bar incl. anchorage and laps (${bar.massKg} kg net) × (1 + waste) ÷ ${bar.stockLengthM} m stock, rounded up`,
    });
  }
  add({
    key: "rebar-mass",
    label: "Reinforcement, total mass including waste",
    quantity: totals.rebarMassKg,
    unit: "kg",
    category: "Reinforcement",
    basis: "Σ bar length × mass per metre by diameter × (1 + waste)",
  });
  add({
    key: "binding-wire",
    label: "Binding wire",
    quantity: totals.bindingWireKg,
    unit: "kg",
    category: "Reinforcement",
    basis: `2% of ${totals.rebarMassKg} kg reinforcement`,
  });

  // ── Formwork and props ──
  add({
    key: "slab-formwork",
    label: "Formwork, slab soffit and edges",
    quantity: round(slab.perFloor.formworkM2 * floors, 2),
    unit: "m²",
    category: "Formwork",
    basis: `Net soffit ${slab.netAreaM2} m² + slab and opening edges × ${slab.thicknessMm / 1000} m${per}`,
  });
  add({
    key: "stair-formwork",
    label: "Formwork, stair soffit, risers, strings and landing edges",
    quantity: round(stair.perStair.formworkM2 * floors, 2),
    unit: "m²",
    category: "Formwork",
    basis: `Inclined and landing soffit + ${layout.risers} riser boards + both string sides + landing edges${per}`,
  });
  add({
    key: "props",
    label: "Adjustable steel props (reused floor to floor)",
    quantity: totals.props,
    unit: "pcs",
    category: "Formwork",
    basis: `Slab ${slab.perFloor.props} + stair ${stair.perStair.props} at a 1.2 m grid under every soffit; one set is re-used up the building`,
  });

  // ── Labour measures (the Build-to-Roof stage prices labour on these) ──
  add({
    key: "labour-concrete",
    label: "Labour: place and finish concrete",
    quantity: totals.concreteM3,
    unit: "m³",
    category: "Labour",
    basis: "Placed concrete volume, slab and stair",
  });
  add({
    key: "labour-steel",
    label: "Labour: cut, bend and fix reinforcement",
    quantity: round(totals.rebarMassKg / 1000, 3),
    unit: "t",
    category: "Labour",
    basis: `${totals.rebarMassKg} kg ÷ 1000`,
  });
  add({
    key: "labour-formwork",
    label: "Labour: erect and strike formwork",
    quantity: totals.formworkM2,
    unit: "m²",
    category: "Labour",
    basis: "Slab and stair formwork area",
  });

  const rules = layout.rules;
  const checks: DesignCheck[] = [
    {
      label: "Slab deflection (span/effective depth)",
      pass: slab.design.deflection_check_pass,
      detail: `${slab.thicknessMm} mm slab over ${slab.panels.spanXM} × ${slab.panels.spanYM} m panels to ${concrete.standard}.`,
    },
    {
      label: "Stair waist deflection",
      pass: stair.design.deflection_check_pass,
      detail: `${layout.waistMm} mm waist over the flight and half landing.`,
    },
    {
      label: `Riser height (${rules.code})`,
      pass:
        layout.riserMm <= rules.maxRiserMm + 0.05 &&
        layout.riserMm >= rules.minRiserMm - 0.05,
      detail: `${layout.riserMm} mm against ${rules.minRiserMm} to ${rules.maxRiserMm} mm.`,
    },
    {
      label: `Going (${rules.code})`,
      pass:
        layout.goingMm >= rules.minGoingMm - 0.05 &&
        layout.goingMm <= rules.maxGoingMm + 0.05,
      detail: `${layout.goingMm} mm against ${rules.minGoingMm} to ${rules.maxGoingMm} mm.`,
    },
    {
      label: "Stair clear width",
      pass: layout.widthM * 1000 >= rules.minWidthMm - 0.05,
      detail: `${round(layout.widthM * 1000, 0)} mm against a ${rules.minWidthMm} mm minimum.`,
    },
  ];
  if (rules.stepRuleMm) {
    checks.push({
      label: "Step rule 2R + G",
      pass:
        layout.stepRuleMm >= rules.stepRuleMm.min - 0.05 &&
        layout.stepRuleMm <= rules.stepRuleMm.max + 0.05,
      detail: `${layout.stepRuleMm} mm against ${rules.stepRuleMm.min} to ${rules.stepRuleMm.max} mm.`,
    });
  }
  if (rules.maxPitchDeg !== null) {
    checks.push({
      label: "Stair pitch",
      pass: layout.pitchDeg <= rules.maxPitchDeg + 0.05,
      detail: `${layout.pitchDeg}° against a ${rules.maxPitchDeg}° maximum.`,
    });
  }

  return {
    takeoff,
    lines,
    checks,
    warnings: takeoff.warnings,
    assumptions: takeoff.assumptions,
    summary: [
      { label: "Slab thickness", value: slab.thicknessMm, unit: "mm" },
      { label: "Stair waist", value: layout.waistMm, unit: "mm" },
      {
        label: "Risers per stair",
        value: layout.risers,
        unit: `× ${layout.riserMm} mm`,
      },
      { label: "Concrete to order", value: totals.concreteOrderM3, unit: "m³" },
      { label: "Reinforcement", value: totals.rebarMassKg, unit: "kg" },
      { label: "Formwork", value: totals.formworkM2, unit: "m²" },
      { label: "Props", value: totals.props, unit: "pcs" },
    ],
  };
}
