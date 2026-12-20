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
 *   Euler load     Pcr = pi^2 E I_min / (K L)^2
 *
 * Minor (weak) axis, about the vertical centre line:
 *
 *   rectangle      I_y = h b^3 / 12
 *   circle         I_y = I_x
 *   hollow rect    I_y = (h b^3 - h_i b_i^3) / 12
 *   I section      I_y = 2 t_f B^3 / 12 + h_w t_w^3 / 12
 *
 * A pin-ended column with no intermediate restraint buckles about the axis
 * with the smaller second moment of area, so the Euler load uses I_min and
 * r_min. Using the strong-axis I overstates the load (4 times for a 150 x 300
 * rectangle, 13 times for a 150 x 300 I section).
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
  /** Second moment of area about the minor (weak) axis, mm^4. */
  inertia_minor: number;
  /** Elastic section modulus about the minor axis, mm^3. */
  modulus_minor: number;
  /** Radius of gyration about the minor axis, mm. */
  gyration_minor: number;
  /** Width used for the minor-axis modulus, mm. */
  width: number;
}

export interface BucklingResult {
  /** Effective length factor K. */
  k: number;
  /** Effective length K L, mm. */
  effective_length: number;
  /** Slenderness ratio K L / r, on the axis it buckles about. */
  slenderness: number;
  /** The axis the column buckles about: the one with the smaller I. */
  axis: "major" | "minor";
  /** Radius of gyration used, mm. */
  gyration: number;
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
  let area: number;
  let inertia: number;
  let inertiaMinor: number;
  let depth: number;
  let width: number;

  if (input.kind === "circle") {
    // A circle has no width or depth of its own: only the diameter is read.
    const d = positive(input.d ?? input.h, "Diameter");
    area = (Math.PI * d ** 2) / 4;
    inertia = (Math.PI * d ** 4) / 64;
    inertiaMinor = inertia;
    depth = d;
    width = d;
  } else {
    const b = positive(input.b, "Width");
    const h = positive(input.h, "Depth");
    depth = h;
    width = b;
    switch (input.kind) {
      case "rectangle": {
        area = b * h;
        inertia = (b * h ** 3) / 12;
        inertiaMinor = (h * b ** 3) / 12;
        break;
      }
      case "hollow_rectangle": {
        const t = positive(input.t ?? 0, "Wall thickness");
        if (2 * t >= b || 2 * t >= h) {
          throw new Error(
            "Wall thickness must be less than half the width and depth.",
          );
        }
        const bi = b - 2 * t;
        const hi = h - 2 * t;
        area = b * h - bi * hi;
        inertia = (b * h ** 3 - bi * hi ** 3) / 12;
        inertiaMinor = (h * b ** 3 - hi * bi ** 3) / 12;
        break;
      }
      case "i_section": {
        const tw = positive(input.tw ?? 0, "Web thickness");
        const tf = positive(input.tf ?? 0, "Flange thickness");
        if (2 * tf >= h)
          throw new Error("Flange thickness must be less than half the depth.");
        if (tw >= b)
          throw new Error("Web thickness must be less than the flange width.");
        const hw = h - 2 * tf;
        area = 2 * b * tf + hw * tw;
        inertia = (b * h ** 3 - (b - tw) * hw ** 3) / 12;
        inertiaMinor = (2 * tf * b ** 3) / 12 + (hw * tw ** 3) / 12;
        break;
      }
      default: {
        const exhaustive: never = input.kind as never;
        throw new Error(`Unknown section kind: ${String(exhaustive)}`);
      }
    }
  }

  if (!(area > 0) || !(inertia > 0) || !(inertiaMinor > 0)) {
    throw new Error(
      "The dimensions give no section: check the wall or flange thickness.",
    );
  }

  return {
    area,
    inertia,
    modulus: inertia / (depth / 2),
    gyration: Math.sqrt(inertia / area),
    depth,
    inertia_minor: inertiaMinor,
    modulus_minor: inertiaMinor / (width / 2),
    gyration_minor: Math.sqrt(inertiaMinor / area),
    width,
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
  // Buckling happens about the weaker axis. A section built before the minor
  // axis was reported carries only the strong-axis figures; use those then.
  const major = params.section.inertia;
  const minor = params.section.inertia_minor ?? major;
  const axis: "major" | "minor" = minor < major ? "minor" : "major";
  const inertia = Math.min(major, minor);
  const gyration = Math.sqrt(inertia / params.section.area);
  const critical = (Math.PI ** 2 * e * inertia) / effective ** 2;
  const stress = critical / params.section.area;
  const yieldStrength = params.yield_strength ?? 0;

  return {
    k,
    effective_length: effective,
    slenderness: effective / gyration,
    axis,
    gyration,
    critical_load_kn: critical / 1000,
    critical_stress: stress,
    yields_before_buckling: yieldStrength > 0 && stress > yieldStrength,
  };
}
