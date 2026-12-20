/**
 * Beam analysis: reactions, shear, bending moment and deflection.
 *
 * The structural calculator SIZES a beam and checks it against a code. This
 * module answers the question a reader asks before any of that: for this span
 * and these loads, what are the reactions, where is the shear and moment
 * largest, and how far does it sag. The two cases covered are the two a
 * schedule actually presents, a simply supported span and a cantilever fixed at
 * one end, each with a single point load at any position and a uniform load
 * over the whole span. Superposition of those two load types is exact for
 * linear elastic behaviour, which is the only regime this module claims.
 *
 * Every result comes from the closed-form expressions, not from a numerical
 * solver, so a hand check matches to the last digit:
 *
 *   Simply supported, point load P at a from the left (b = L - a):
 *     R_left  = P b / L,  R_right = P a / L
 *     M_max   = P a b / L at the load
 *     delta   = P a^2 b^2 / (3 E I L) at the load
 *   Simply supported, UDL w over the span:
 *     R = w L / 2,  M_max = w L^2 / 8 at midspan
 *     delta   = 5 w L^4 / (384 E I) at midspan
 *   Cantilever, point load P at a from the fixed end:
 *     M_fix   = P a,  delta_tip = P a^2 (3 L - a) / (6 E I)
 *   Cantilever, UDL w:
 *     M_fix   = w L^2 / 2,  delta_tip = w L^4 / (8 E I)
 *
 * Sources: Roark's Formulas for Stress and Strain, Table 8.1 (cases 1, 2, 3 and
 * 4) and the AISC Steel Construction Manual Part 3 beam formulas; both give the
 * same expressions for these four cases.
 *
 * Sign convention: sagging moment is positive, upward reaction is positive, and
 * downward deflection is reported as a positive magnitude.
 */

export type BeamSupport = "simply_supported" | "cantilever";

export interface BeamPointLoad {
  /** Load magnitude, kN. */
  p: number;
  /** Distance from the left support (simply supported) or the fixed end
   * (cantilever), in metres. */
  a: number;
}

export interface BeamInput {
  /** Clear span, metres. */
  span: number;
  support: BeamSupport;
  /** Uniform load over the whole span, kN/m. */
  udl?: number;
  /** Point loads, kN at a distance in metres. */
  pointLoads?: BeamPointLoad[];
  /** Modulus of elasticity, GPa. Steel is about 200, C25 concrete about 25. */
  e_gpa: number;
  /** Second moment of area, mm^4. */
  i_mm4: number;
}

export interface BeamSample {
  /** Position along the span, metres. */
  x: number;
  /** Shear, kN. */
  v: number;
  /** Bending moment, kN·m, sagging positive. */
  m: number;
  /** Deflection magnitude, mm. */
  d: number;
}

export interface BeamAnalysis {
  ok: boolean;
  errors: string[];
  /** Reactions, kN. For a cantilever the second is zero. */
  reactions: { left: number; right: number };
  /** Fixed-end moment magnitude for a cantilever, kN·m; null when supported. */
  fixity_moment: number | null;
  max_shear: { value: number; at: number };
  max_moment: { value: number; at: number };
  max_deflection: { value: number; at: number };
  /** Deflection limit for the span (span/250 for a supported beam, span/180
   * for a cantilever, both taken as a serviceability guide and stated as such). */
  deflection_limit: { value: number; ratio: number; pass: boolean };
  samples: BeamSample[];
  steps: string[];
}

const round = (value: number, dp = 4) => {
  const f = 10 ** dp;
  return Math.round(value * f) / f;
};

export function analyseBeam(input: BeamInput): BeamAnalysis {
  const errors: string[] = [];
  const steps: string[] = [];
  const L = Number(input.span);
  const rawUdl = Number(input.udl ?? 0);
  const w = Math.max(0, rawUdl);
  const rawLoads = input.pointLoads ?? [];
  // A zero load carries nothing and is skipped. A negative load or position is
  // refused below: silently dropping it would analyse a different beam.
  const loads = rawLoads.filter(
    (load) => Number(load.p) > 0 && Number(load.a) >= 0,
  );
  const E = Number(input.e_gpa) * 1000; // N/mm^2
  const I = Number(input.i_mm4);

  if (!(L > 0)) errors.push("Enter a span greater than zero.");
  if (!(E > 0)) errors.push("Enter a modulus of elasticity in GPa.");
  if (!(I > 0)) errors.push("Enter a second moment of area in mm^4.");
  if (!Number.isFinite(rawUdl) || rawUdl < 0) {
    errors.push(
      "Enter a uniform load of zero or more: uplift and other upward loads are not analysed here.",
    );
  }
  for (const load of rawLoads) {
    if (!Number.isFinite(Number(load.p)) || Number(load.p) < 0) {
      errors.push(
        "Enter a point load of zero or more: upward point loads are not analysed here.",
      );
    }
    if (!Number.isFinite(Number(load.a)) || Number(load.a) < 0) {
      errors.push(
        "Enter the point load position as a distance of zero or more from the left end.",
      );
    }
  }
  for (const load of loads) {
    if (load.a > L) {
      errors.push(`A point load sits at ${load.a} m, beyond the ${L} m span.`);
    }
  }

  if (errors.length > 0) {
    return {
      ok: false,
      errors,
      reactions: { left: 0, right: 0 },
      fixity_moment: null,
      max_shear: { value: 0, at: 0 },
      max_moment: { value: 0, at: 0 },
      max_deflection: { value: 0, at: 0 },
      deflection_limit: { value: 0, ratio: 250, pass: false },
      samples: [],
      steps: [],
    };
  }

  // Metres and kilonewtons throughout, so EI is converted to kN·m^2.
  const EI = (E * I) / 1e9; // kN·m^2

  const shearAt = (x: number): number => {
    if (input.support === "cantilever") {
      // Shear at a section equals the load to its right, upward positive.
      let v = w * (L - x);
      for (const load of loads) if (load.a > x) v += load.p;
      return v;
    }
    // The section is taken just to the right of x, so a load at exactly x has
    // already been passed: its share of the reaction is deducted, not added.
    let v = w * (L / 2 - x);
    for (const load of loads) {
      const leftShare = (load.p * (L - load.a)) / L;
      v += leftShare - (load.a <= x ? load.p : 0);
    }
    return v;
  };

  const momentAt = (x: number): number => {
    if (input.support === "cantilever") {
      // Hogging over a cantilever: reported as a negative (hogging) moment.
      let m = -(w * (L - x) ** 2) / 2;
      for (const load of loads) if (load.a > x) m -= load.p * (load.a - x);
      return m;
    }
    let m = (w * x * (L - x)) / 2;
    for (const load of loads) {
      const a = load.a;
      const b = L - a;
      if (x <= a) m += (load.p * b * x) / L;
      else m += (load.p * a * (L - x)) / L;
    }
    return m;
  };

  const deflectionAt = (x: number): number => {
    let d = 0;
    if (input.support === "cantilever") {
      // Downward deflection, reported as a magnitude.
      d += (w * x ** 2 * (6 * L ** 2 - 4 * L * x + x ** 2)) / (24 * EI);
      for (const load of loads) {
        const a = load.a;
        d +=
          x <= a
            ? (load.p * x ** 2 * (3 * a - x)) / (6 * EI)
            : (load.p * a ** 2 * (3 * x - a)) / (6 * EI);
      }
      return d;
    }
    d += (w * x * (L ** 3 - 2 * L * x ** 2 + x ** 3)) / (24 * EI);
    for (const load of loads) {
      const a = load.a;
      const b = L - a;
      if (x <= a) {
        d += (load.p * b * x * (L ** 2 - b ** 2 - x ** 2)) / (6 * L * EI);
      } else {
        const y = L - x;
        d += (load.p * a * y * (L ** 2 - a ** 2 - y ** 2)) / (6 * L * EI);
      }
    }
    return d;
  };

  const reactions =
    input.support === "cantilever"
      ? {
          left: w * L + loads.reduce((sum, load) => sum + load.p, 0),
          right: 0,
        }
      : {
          left:
            (w * L) / 2 +
            loads.reduce((sum, load) => sum + (load.p * (L - load.a)) / L, 0),
          right:
            (w * L) / 2 +
            loads.reduce((sum, load) => sum + (load.p * load.a) / L, 0),
        };

  const STEPS = 100;
  const samples: BeamSample[] = [];
  for (let index = 0; index <= STEPS; index += 1) {
    const x = (L * index) / STEPS;
    samples.push({
      x: round(x, 4),
      v: round(shearAt(x), 4),
      m: round(momentAt(x), 4),
      d: round(Math.abs(deflectionAt(x)) * 1000, 4),
    });
  }
  // The load positions are not on the sampling grid in general, and the moment
  // peak sits exactly at a point load, so they are added explicitly.
  const extraX = new Set<number>([L / 2, ...loads.map((load) => load.a)]);
  for (const x of extraX) {
    if (x < 0 || x > L) continue;
    samples.push({
      x: round(x, 4),
      v: round(shearAt(x), 4),
      m: round(momentAt(x), 4),
      d: round(Math.abs(deflectionAt(x)) * 1000, 4),
    });
  }
  samples.sort((a, b) => a.x - b.x);

  const extreme = (key: "v" | "m" | "d") => {
    let best = samples[0];
    for (const sample of samples) {
      if (Math.abs(sample[key]) > Math.abs(best[key])) best = sample;
    }
    return { value: best[key], at: best.x };
  };

  const maxShear = extreme("v");
  const maxMoment = extreme("m");
  const maxDeflection = extreme("d");
  const ratio = input.support === "cantilever" ? 180 : 250;
  const limit = (L * 1000) / ratio;

  steps.push(
    `Span ${L} m, ${input.support === "cantilever" ? "cantilever fixed at the left end" : "simply supported"}.`,
  );
  if (w > 0) steps.push(`Uniform load ${w} kN/m over the whole span.`);
  for (const load of loads) {
    steps.push(`Point load ${load.p} kN at ${load.a} m from the left.`);
  }
  steps.push(
    `EI = ${round(EI, 2)} kN·m² from E ${input.e_gpa} GPa and I ${I} mm⁴.`,
  );
  steps.push(
    `Largest shear ${round(maxShear.value, 2)} kN at ${round(maxShear.at, 2)} m; largest moment ${round(maxMoment.value, 2)} kN·m at ${round(maxMoment.at, 2)} m.`,
  );
  steps.push(
    `Largest deflection ${round(maxDeflection.value, 1)} mm at ${round(maxDeflection.at, 2)} m against a span/${ratio} guide of ${round(limit, 1)} mm.`,
  );

  return {
    ok: true,
    errors: [],
    reactions: {
      left: round(reactions.left, 4),
      right: round(reactions.right, 4),
    },
    fixity_moment:
      input.support === "cantilever" ? round(Math.abs(momentAt(0)), 4) : null,
    max_shear: { value: round(maxShear.value, 4), at: round(maxShear.at, 4) },
    max_moment: {
      value: round(maxMoment.value, 4),
      at: round(maxMoment.at, 4),
    },
    max_deflection: {
      value: round(maxDeflection.value, 4),
      at: round(maxDeflection.at, 4),
    },
    deflection_limit: {
      value: round(limit, 2),
      ratio,
      pass: maxDeflection.value <= limit,
    },
    samples,
    steps,
  };
}

/** Second moment of area for a solid rectangle, mm^4 from mm. */
export function rectangleInertia(width_mm: number, depth_mm: number): number {
  return (width_mm * depth_mm ** 3) / 12;
}
