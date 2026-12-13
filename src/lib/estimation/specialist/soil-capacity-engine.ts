/**
 * Soil bearing and pile capacity from site investigation data.
 *
 * This engine never estimates the ground. Every soil strength, unit weight,
 * friction coefficient, factor of safety and, for a pile toe in sand, the base
 * bearing factor and base limit, is an input taken from the soil report or set
 * by the geotechnical engineer. What it does is the capacity arithmetic, in
 * the open, so each step can be checked by hand.
 *
 * Footing: the general bearing capacity equation on effective stresses,
 *   qult = c' Nc sc dc + q Nq sq dq + ½ γ' B Nγ sγ
 * with Vesić factors (Nq = e^{π tanφ} tan²(45 + φ/2), Nc = (Nq − 1) cot φ,
 * Nγ = 2 (Nq + 1) tan φ), De Beer shape factors and Hansen depth factors. The
 * width term uses the submerged unit weight when the water table is at or
 * above the base, interpolated when it lies within one width below. The
 * allowable net pressure is (qult − q) ÷ FoS.
 *
 * Pile: a bored pile through soil layers. Clay layers carry shaft friction
 * α cu and sand layers β times the layer's average σ'v (split at the water table); the base carries 9 cu in clay or
 * Nq σ'v in sand. For a pile toe in sand the bearing factor Nq and the limit
 * on base resistance are entered from the soil report, because the shallow
 * footing Nq overstates deep base resistance and bored pile bases mobilise
 * far less than driven ones. Allowable load is (shaft + base) ÷ FoS.
 */
import {
  type DesignCheck,
  requireInRange,
  requireNonNegative,
  requirePositive,
  round,
  type SpecialistResult,
  SpecialistInputError,
  type SummaryItem,
  type TakeoffLine,
} from "./types";

const GAMMA_W = 9.81;
const rad = (d: number) => (d * Math.PI) / 180;

/** Vesić bearing capacity factors for an effective friction angle. */
export function bearingFactors(phiDeg: number) {
  if (phiDeg === 0) return { Nc: Math.PI + 2, Nq: 1, Ng: 0 };
  const t = Math.tan(rad(phiDeg));
  const Nq = Math.exp(Math.PI * t) * Math.tan(rad(45 + phiDeg / 2)) ** 2;
  return { Nc: (Nq - 1) / t, Nq, Ng: 2 * (Nq + 1) * t };
}

export interface FootingInput {
  widthM: number;
  /** The longer side; a long length models a strip footing. */
  lengthM: number;
  depthM: number;
  cohesionKPa: number;
  frictionAngleDeg: number;
  unitWeightKNm3: number;
  /** Depth of the water table below ground; blank means well below. */
  waterTableM?: number;
  factorOfSafety: number;
  appliedLoadKN?: number;
}

export interface PileLayer {
  thicknessM: number;
  type: "clay" | "sand";
  unitWeightKNm3: number;
  /** Clay: undrained shear strength, kPa. */
  cuKPa?: number;
  /** Clay: adhesion factor α. */
  alpha?: number;
  /** Sand: effective friction angle, degrees (recorded and range checked). */
  phiDeg?: number;
  /** Sand: shaft coefficient β = K tan δ. */
  beta?: number;
}

export interface PileInput {
  diameterM: number;
  lengthM: number;
  layers: PileLayer[];
  waterTableM?: number;
  factorOfSafety: number;
  /** Base bearing factor Nq for a toe in sand, from the soil report. */
  baseNq?: number;
  /** Ceiling on base resistance for a toe in sand, kPa, from the soil report. */
  maxBaseKPa?: number;
  /** Ceiling on unit shaft friction, kPa; blank applies none. */
  maxShaftKPa?: number;
  workingLoadKN?: number;
}

export interface SoilInput {
  footing?: FootingInput;
  pile?: PileInput;
}

export interface FootingResult {
  Nc: number;
  Nq: number;
  Ng: number;
  overburdenKPa: number;
  ultimateKPa: number;
  allowableNetKPa: number;
  appliedKPa: number | null;
}

export interface PileLayerResult {
  fromM: number;
  toM: number;
  type: "clay" | "sand";
  unitShaftKPa: number;
  shaftKN: number;
}

export interface PileResult {
  layers: PileLayerResult[];
  shaftKN: number;
  baseKN: number;
  ultimateKN: number;
  allowableKN: number;
}

export interface SoilResult extends SpecialistResult {
  footing: FootingResult | null;
  pile: PileResult | null;
}

/** Effective vertical stress at depth z through layers, kPa. */
function effectiveStress(
  z: number,
  layers: { top: number; bottom: number; gamma: number }[],
  waterTable: number,
) {
  let s = 0;
  for (const l of layers) {
    const a = l.top;
    const b = Math.min(l.bottom, z);
    if (b <= a) break;
    const dry = Math.max(0, Math.min(b, waterTable) - a);
    const wet = b - a - dry;
    s += l.gamma * dry + (l.gamma - GAMMA_W) * wet;
  }
  return s;
}

/**
 * Average effective vertical stress between two depths. Stress is linear in
 * depth within a layer except for a kink at the water table, so splitting
 * there and averaging the ends of each piece is exact.
 */
function meanEffectiveStress(
  from: number,
  to: number,
  layers: { top: number; bottom: number; gamma: number }[],
  waterTable: number,
) {
  const points = [from, to];
  if (waterTable > from && waterTable < to) points.splice(1, 0, waterTable);
  let area = 0;
  for (let k = 1; k < points.length; k++) {
    const a = points[k - 1];
    const b = points[k];
    area +=
      ((effectiveStress(a, layers, waterTable) +
        effectiveStress(b, layers, waterTable)) /
        2) *
      (b - a);
  }
  return area / (to - from);
}

function footing(f: FootingInput) {
  const B = requireInRange(f.widthM, "Footing width", 0.3, 50);
  const L = requireInRange(f.lengthM, "Footing length", 0.3, 200);
  if (L < B)
    throw new SpecialistInputError(
      "Enter the footing length as the longer side.",
    );
  const D = requireInRange(f.depthM, "Founding depth", 0, 30);
  const c = requireNonNegative(f.cohesionKPa, "Effective cohesion");
  const phi = requireInRange(f.frictionAngleDeg, "Friction angle", 0, 45);
  const g = requireInRange(f.unitWeightKNm3, "Soil unit weight", 10, 25);
  const fos = requireInRange(
    f.factorOfSafety,
    "Footing factor of safety",
    1,
    6,
  );
  const zw =
    f.waterTableM === undefined
      ? Infinity
      : requireNonNegative(f.waterTableM, "Water table depth");

  const { Nc, Nq, Ng } = bearingFactors(phi);
  const t = Math.tan(rad(phi));
  const q = effectiveStress(D, [{ top: 0, bottom: Infinity, gamma: g }], zw);
  const ratio = B / L;
  const sc = 1 + ratio * (Nq / Nc);
  const sq = 1 + ratio * t;
  const sg = Math.max(0.6, 1 - 0.4 * ratio);
  const k = D / B <= 1 ? D / B : Math.atan(D / B);
  const dc = 1 + 0.4 * k;
  const dq = 1 + 2 * t * (1 - Math.sin(rad(phi))) ** 2 * k;
  // Unit weight under the footing for the width term.
  let ge = g;
  if (zw <= D) ge = g - GAMMA_W;
  else if (zw < D + B) ge = g - GAMMA_W * (1 - (zw - D) / B);
  const qult = c * Nc * sc * dc + q * Nq * sq * dq + 0.5 * ge * B * Ng * sg;
  const allow = (qult - q) / fos;
  const applied =
    f.appliedLoadKN !== undefined
      ? requireNonNegative(f.appliedLoadKN, "Column load") / (B * L)
      : null;
  return { B, L, D, phi, c, fos, zw, Nc, Nq, Ng, q, qult, allow, applied };
}

function pile(p: PileInput) {
  const d = requireInRange(p.diameterM, "Pile diameter", 0.2, 3);
  const Lp = requireInRange(p.lengthM, "Pile length", 2, 80);
  const fos = requireInRange(p.factorOfSafety, "Pile factor of safety", 1, 6);
  const zw =
    p.waterTableM === undefined
      ? Infinity
      : requireNonNegative(p.waterTableM, "Water table depth");
  const maxShaft =
    p.maxShaftKPa === undefined
      ? Infinity
      : requirePositive(p.maxShaftKPa, "Shaft friction limit");
  if (!p.layers.length)
    throw new SpecialistInputError(
      "Add the soil layers from the borehole log.",
    );
  let top = 0;
  const geo = p.layers.map((l, i) => {
    const th = requirePositive(l.thicknessM, `Layer ${i + 1} thickness`);
    const g = requireInRange(
      l.unitWeightKNm3,
      `Layer ${i + 1} unit weight`,
      10,
      25,
    );
    const row = { ...l, top, bottom: top + th, gamma: g };
    top += th;
    return row;
  });
  if (top < Lp)
    throw new SpecialistInputError(
      `The layers reach ${round(top, 2)} m but the pile is ${Lp} m long. Extend the log below the pile toe.`,
    );
  const per = Math.PI * d;
  const layers: PileLayerResult[] = [];
  let shaft = 0;
  let shaftCapped = false;
  for (const [i, l] of geo.entries()) {
    if (l.top >= Lp) break;
    const bottom = Math.min(l.bottom, Lp);
    let fs: number;
    if (l.type === "clay") {
      const cu = requirePositive(
        l.cuKPa ?? Number.NaN,
        `Layer ${i + 1} undrained strength`,
      );
      const alpha = requireInRange(
        l.alpha ?? Number.NaN,
        `Layer ${i + 1} adhesion factor`,
        0.1,
        1,
      );
      fs = alpha * cu;
    } else {
      requireInRange(
        l.phiDeg ?? Number.NaN,
        `Layer ${i + 1} friction angle`,
        15,
        45,
      );
      const beta = requireInRange(
        l.beta ?? Number.NaN,
        `Layer ${i + 1} shaft coefficient`,
        0.05,
        2,
      );
      fs = beta * meanEffectiveStress(l.top, bottom, geo, zw);
    }
    if (fs > maxShaft) shaftCapped = true;
    fs = Math.min(fs, maxShaft);
    const qs = fs * per * (bottom - l.top);
    shaft += qs;
    layers.push({
      fromM: round(l.top, 2),
      toM: round(bottom, 2),
      type: l.type,
      unitShaftKPa: round(fs, 1),
      shaftKN: round(qs, 1),
    });
  }
  // The toe bears on the layer below it: a toe exactly on a boundary sits on
  // the lower layer, unless the log ends there.
  const toe =
    geo.find((l) => l.top <= Lp && Lp < l.bottom) ?? geo[geo.length - 1];
  let qb: number;
  let capped = false;
  let maxBase = Infinity;
  let baseNq: number | null = null;
  if (toe.type === "clay") {
    qb =
      9 * requirePositive(toe.cuKPa ?? Number.NaN, "Toe layer undrained strength");
  } else {
    baseNq = requireInRange(
      p.baseNq ?? Number.NaN,
      "Base bearing factor Nq",
      5,
      300,
    );
    maxBase = requirePositive(
      p.maxBaseKPa ?? Number.NaN,
      "Base resistance limit",
    );
    qb = baseNq * effectiveStress(Lp, geo, zw);
    capped = qb > maxBase;
    qb = Math.min(qb, maxBase);
  }
  const base = qb * ((Math.PI * d * d) / 4);
  return {
    d,
    Lp,
    fos,
    layers,
    shaft,
    base,
    qb,
    capped,
    baseNq,
    maxShaft,
    shaftCapped,
    ult: shaft + base,
    allow: (shaft + base) / fos,
    toe,
  };
}

export function calculateSoilCapacity(input: SoilInput): SoilResult {
  if (!input.footing && !input.pile)
    throw new SpecialistInputError("Choose a footing, a pile or both.");
  const lines: TakeoffLine[] = [];
  const checks: DesignCheck[] = [];
  const warnings: string[] = [];
  const assumptions: string[] = [
    "Every soil value, coefficient and factor of safety is taken as entered from the site investigation report; none is estimated.",
  ];
  const summary: SummaryItem[] = [];
  let fRes: FootingResult | null = null;
  let pRes: PileResult | null = null;

  if (input.footing) {
    const f = footing(input.footing);
    fRes = {
      Nc: round(f.Nc, 2),
      Nq: round(f.Nq, 2),
      Ng: round(f.Ng, 2),
      overburdenKPa: round(f.q, 1),
      ultimateKPa: round(f.qult, 0),
      allowableNetKPa: round(f.allow, 0),
      appliedKPa: f.applied === null ? null : round(f.applied, 0),
    };
    summary.push(
      { label: "Ultimate bearing", value: fRes.ultimateKPa, unit: "kPa" },
      { label: "Allowable net bearing", value: fRes.allowableNetKPa, unit: "kPa" },
    );
    if (f.applied !== null)
      checks.push({
        label: "Footing bearing",
        pass: f.applied <= f.allow,
        detail: `${round(f.applied, 0)} kPa applied against ${round(f.allow, 0)} kPa allowable net.`,
      });
    assumptions.push(
      `Footing ${f.B} × ${f.L} m at ${f.D} m, c' ${f.c} kPa, φ' ${f.phi}°: Nc ${round(f.Nc, 2)}, Nq ${round(f.Nq, 2)}, Nγ ${round(f.Ng, 2)} (Vesić), De Beer shape and Hansen depth factors, factor of safety ${f.fos}.`,
    );
    if (f.applied !== null)
      assumptions.push(
        "The column load is compared with the allowable net pressure, taking the footing and backfill to weigh about the same as the soil dug out. Add their extra weight to the load if the footing is much heavier.",
      );
    if (f.D < 0.5)
      warnings.push(
        "Founding shallower than about 0.5 m sits in the zone of seasonal moisture change and topsoil in most climates.",
      );
    warnings.push(
      "Bearing capacity is not settlement. The geotechnical engineer must check that the footing does not settle too much under its working load.",
    );
    lines.push({
      key: "plate-load",
      label: "Confirm bearing on site (plate load or probe test)",
      quantity: 1,
      unit: "item",
      category: "Site investigation",
      basis: `Design allowable ${round(f.allow, 0)} kPa to be verified at formation`,
    });
  }

  if (input.pile) {
    const p = pile(input.pile);
    pRes = {
      layers: p.layers,
      shaftKN: round(p.shaft, 0),
      baseKN: round(p.base, 0),
      ultimateKN: round(p.ult, 0),
      allowableKN: round(p.allow, 0),
    };
    summary.push(
      { label: "Pile shaft capacity", value: pRes.shaftKN, unit: "kN" },
      { label: "Pile base capacity", value: pRes.baseKN, unit: "kN" },
      { label: "Pile allowable load", value: pRes.allowableKN, unit: "kN" },
    );
    const wl = input.pile.workingLoadKN;
    if (wl !== undefined)
      checks.push({
        label: "Pile working load",
        pass: wl <= p.allow,
        detail: `${wl} kN working load against ${round(p.allow, 0)} kN allowable.`,
      });
    if (p.capped)
      warnings.push(
        `The sand base resistance was capped at ${round(p.qb, 0)} kPa, the limit you entered.`,
      );
    if (p.shaftCapped)
      warnings.push(
        `Shaft friction in at least one layer was capped at ${p.maxShaft} kPa, the limit you entered.`,
      );
    if (input.pile.waterTableM === undefined)
      warnings.push(
        "No water table was entered for the pile, so stresses assume dry ground. If the borehole struck water, enter its depth: it lowers sand shaft and base resistance.",
      );
    assumptions.push(
      `Bored pile ${p.d} m diameter, ${p.Lp} m long, toe in ${p.toe.type}. Clay shaft α cu, sand shaft β times the layer's average σ'v, base ${p.toe.type === "clay" ? "9 cu" : `Nq σ'v with Nq ${p.baseNq}`}, one factor of safety ${p.fos} on shaft plus base. Pile self weight is not deducted.`,
    );
    warnings.push(
      "Pile capacity is static and ignores group effects, negative skin friction and settlement. Load test working piles as your code requires.",
    );
    const area = (Math.PI * p.d * p.d) / 4;
    lines.push(
      {
        key: "pile-concrete",
        label: `Pile concrete, ${p.d} m diameter`,
        quantity: round(area * p.Lp, 2),
        unit: "m³",
        category: "Piling",
        basis: `π × ${p.d}² ÷ 4 × ${p.Lp} m per pile, before overbreak`,
      },
      {
        key: "pile-bore",
        label: "Pile boring",
        quantity: p.Lp,
        unit: "m",
        category: "Piling",
        basis: "Per pile",
      },
      {
        key: "pile-test",
        label: "Pile load test",
        quantity: 1,
        unit: "item",
        category: "Site investigation",
        basis: `To prove ${round(p.allow, 0)} kN allowable`,
      },
    );
  }

  return {
    footing: fRes,
    pile: pRes,
    lines,
    checks,
    warnings,
    assumptions,
    summary,
  };
}
