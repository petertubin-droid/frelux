/**
 * Section properties and Euler column buckling.
 *
 * Two questions that belong together: what a section is worth (area, second
 * moment of area, section modulus, radius of gyration) and whether a column of
 * that section buckles before it crushes.
 *
 * Every figure here is a closed form from first principles, not a table lookup:
 *
 *   rectangle      I = b h^3 / 12
 *   circle         I = pi d^4 / 64
 *   hollow rect    I = (b h^3 - b_i h_i^3) / 12
 *   I section      I = (B H^3 - (B - t_w) h_w^3) / 12
 *   section mod    Z = I / (h / 2)
 *   gyration       r = sqrt(I / A)
 *   Euler load     Pcr = pi^2 E I / (K L)^2
 *
 * The effective length factor K follows the standard end conditions: pinned
 * 1.0, fixed-fixed 0.5, fixed-pinned 0.7, fixed-free 2.0. Those four values are
 * the ones printed in every steel code's effective length table, and the engine
 * refuses any other input rather than guessing.
 */

export type SectionKind =
  | "rectangle"
  | "circle"
  | "hollow_rectangle"
  | "i_section";

export type EndCondition = "pinned_pinned" | "fixed_fixed" | "fixed_pinned" | "fixed_free";

export const EFFECTIVE_LENGTH_FACTOR: Record<EndCondition, number> = {
  pinned_pinned: 1.0,
  fixed_fixed: 0.5,
  fixed_pinned: 0.7,
  fixed_free: 2.0,
};

export interface SectionInput {
  kind: SectionKind;
  /** Overall width B, mm. */
  b: number;
  /** Overall depth H, mm. */
  h: number;
  /** Wall thickness t, mm, for hollow sections. */
  t?: number;
  /** Web thickness, mm, for an I section. */
  tw?: number;
  /** Flange thickness, mm, for an I section. */
  tf?: number;
  /** Diameter, mm, for a circle. */
  d?: number;
}

export interface SectionProperties {
  /** Cross sectional area, mm^2. */
  area: number;
  /** Second moment of area about the strong axis, mm^4. */
  inertia: number;
  /** Elastic section modulus, mm^3. */
  modulus: number;
  /** Radius of gyration, mm. */
  gyration: number;
  /** Depth used for the modulus, mm. */
  depth: number;
}

export interface BucklingResult {
  /** Effective length factor K. */
  k: number;
  /** Effective length K L, mm. */
  effective_length: number;
  /** Slenderness ratio K L / r. */
  slenderness: number;
  /** Euler critical load, kN. */
  critical_load_kn: number;
  /** Euler critical stress, N/mm^2. */
  critical_stress: number;
  /** True when the critical stress exceeds the yield strength, which is where
   * Euler stops being the governing mode and yielding does. */
  yields_before_buckling: boolean;
}

function positive(value: number, label: string): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a positive number.`);
  }
  return value;
}

/** Section properties for the four common shapes. */
export function sectionProperties(input: SectionInput): SectionProperties {
  const b = positive(input.b, "Width");
  const h = positive(input.h, "Depth");
  let area: number;
  let inertia: number;
  let depth = h;

  switch (input.kind) {
    case "rectangle": {
      area = b * h;
      inertia = (b * h ** 3) / 12;
      break;
    }
    case "circle": {
      const d = positive(input.d ?? h, "Diameter");
      area = (Math.PI * d ** 2) / 4;
      inertia = (Math.PI * d ** 4) / 64;
      depth = d;
      break;
    }
    case "hollow_rectangle": {
      const t = positive(input.t ?? 0, "Wall thickness");
      if (2 * t >= b || 2 * t >= h) {
        throw new Error("Wall thickness must be less than half the width and depth.");
      }
      const bi = b - 2 * t;
      const hi = h - 2 * t;
      area = b * h - bi * hi;
      inertia = (b * h ** 3 - bi * hi ** 3) / 12;
      break;
    }
    case "i_section": {
      const tw = positive(input.tw ?? 0, "Web thickness");
      const tf = positive(input.tf ?? 0, "Flange thickness");
      if (2 * tf >= h) throw new Error("Flange thickness must be less than half the depth.");
      if (tw >= b) throw new Error("Web thickness must be less than the flange width.");
      const hw = h - 2 * tf;
      area = 2 * b * tf + hw * tw;
      inertia = (b * h ** 3 - (b - tw) * hw ** 3) / 12;
      break;
    }
    default: {
      const exhaustive: never = input.kind;
      throw new Error(`Unknown section kind: ${String(exhaustive)}`);
    }
  }

  if (!(area > 0) || !(inertia > 0)) {
    throw new Error("The dimensions give no section: check the wall or flange thickness.");
  }

  return {
    area,
    inertia,
    modulus: inertia / (depth / 2),
    gyration: Math.sqrt(inertia / area),
    depth,
  };
}

/**
 * Euler critical load for a column of the given section.
 *
 * E in N/mm^2 (steel 200,000, concrete far lower and not covered here), length
 * in mm. The result is in kN because that is how column loads are scheduled.
 */
export function columnBuckling(params: {
  section: SectionProperties;
  e_modulus: number;
  length: number;
  end_condition: EndCondition;
  yield_strength?: number;
}): BucklingResult {
  const e = positive(params.e_modulus, "Modulus of elasticity");
  const length = positive(params.length, "Column length");
  const k = EFFECTIVE_LENGTH_FACTOR[params.end_condition];
  if (k === undefined) {
    throw new Error("Unknown end condition: choose one of the four standard cases.");
  }

  const effective = k * length;
  const inertia = params.section.inertia;
  const critical = (Math.PI ** 2 * e * inertia) / effective ** 2;
  const stress = critical / params.section.area;
  const yieldStrength = params.yield_strength ?? 0;

  return {
    k,
    effective_length: effective,
    slenderness: effective / params.section.gyration,
    critical_load_kn: critical / 1000,
    critical_stress: stress,
    yields_before_buckling: yieldStrength > 0 && stress > yieldStrength,
  };
}
