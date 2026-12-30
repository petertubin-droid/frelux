/**
 * Indicative sizes for the roof's timber members, so the take-off prices a
 * rafter, a tie beam or a strut in a section that can plausibly carry the
 * roof, not in whatever the book's cheapest timber is.
 *
 * INDICATIVE ONLY. This is an estimator's check, not a structural design.
 * An engineer must confirm every size, the grade, the joints, the bracing and
 * the fixings before anything is built or ordered. It does not check wind
 * uplift, point loads (a water tank, solar panels), notches or holes, and
 * snow only as far as the roof load entered covers it.
 *
 * How each member is checked, Eurocode 5 style, strength class C16 softwood
 * (EN 338), service class 2, medium-term loads (kmod 0.8, γM 1.3), ULS
 * 1.35 G + 1.5 Q, final deflection with kdef 0.8. Each member is treated as
 * simply supported, which is on the safe side for a rafter continuous over a
 * strut. The smallest section in TIMBER_SECTIONS that passes is taken, and
 * never smaller than 50 x 100 mm.
 *
 * - Common rafter: bending, shear and deflection (span/250) over its plan
 *   span. Where a strut stands under every rafter (trusses no further apart
 *   than the rafters), the span is half the rafter; otherwise the whole run.
 * - Purlin: bending, shear and deflection (span/250) between rafters, loaded
 *   over the purlin spacing up the slope.
 * - Tie beam: tension from the truss's thrust with bending from the ceiling
 *   (combined), deflection span/300; hung at mid-span from the king post.
 * - Strut: compression with buckling (EC5 6.3.2) over its length, carrying the
 *   rafter's mid-support reaction.
 * - King post: tension from the two struts and the hung tie.
 * - Hip and valley rafters and the ridge: one size deeper than the common
 *   rafter (at least 25 mm deeper), the usual rule; not calculated.
 * - Wall plate: 50 x 100 mm (laid as 100 x 50), the usual rule.
 */

import type { RoofMaterialKey } from "./roof-parametric";
import type { RoofFraming } from "./roof-framing";
import { TIMBER_SECTIONS, type TimberSection } from "./timber-sections";

export type SizedMember =
  | "rafters"
  | "purlins"
  | "tie-beams"
  | "king-posts"
  | "struts"
  | "hip-rafters"
  | "valley-rafters"
  | "ridge-beam"
  | "wall-plate";

export type SizingCheck =
  | "bending"
  | "shear"
  | "deflection"
  | "tension"
  | "buckling"
  | "minimum"
  | "rule";

export interface MemberSize {
  member: SizedMember;
  section: string;
  /** The span or length the member was checked over, m; 0 for a rule. */
  spanM: number;
  /** The governing check's demand over capacity, 0..1 when it passes. */
  utilisation: number;
  governing: SizingCheck;
  /** No section in the list passes: the largest is used, flagged. */
  beyondTable: boolean;
}

export interface SizingInput {
  pitchDeg: number;
  material: RoofMaterialKey;
  rafterSpacingMm: number;
  purlinSpacingMm: number;
  trussSpacingMm: number;
  /** Imposed or snow load on plan, kN/m². */
  roofLoadKnM2: number;
  framing: RoofFraming;
}

export interface RoofSizing {
  members: MemberSize[];
  sections: Partial<Record<SizedMember, string>>;
  /** Members whose size is beyond the table. */
  beyondTable: SizedMember[];
}

/** A roof's imposed load where nothing says otherwise: maintenance access. */
export const DEFAULT_ROOF_LOAD_KN_M2 = 0.75;
export const ROOF_LOAD_RANGE = { min: 0.25, max: 6 } as const;

/** C16 (EN 338:2016), N/mm². */
export const C16 = {
  fmk: 16,
  ft0k: 8.5,
  fc0k: 17,
  fvk: 3.2,
  e0mean: 8000,
  e005: 5400,
} as const;
const KMOD = 0.8;
const GAMMA_M = 1.3;
const KDEF = 0.8;
/** EC5 6.1.7: the crack factor on shear. */
const KCR = 0.67;
const design = (fk: number) => (KMOD * fk) / GAMMA_M;

/** Covering self-weight on the slope, kN/m². */
export const COVERING_DEAD_KN_M2: Record<RoofMaterialKey, number> = {
  "longspan-045": 0.05,
  "longspan-055": 0.06,
  "stone-coated": 0.1,
  // Shingles are laid on boarding, which they weigh with.
  "asphalt-shingle": 0.25,
  "concrete-tile": 0.55,
  "natural-slate": 0.45,
  // A concrete roof carries itself on its beams: no timber to size.
  "concrete-slab": 0,
};
/** Purlins or battens and the rafters themselves, kN/m² of slope. */
const FRAMING_DEAD_KN_M2 = 0.1;
/** A ceiling hung from the ties, with insulation, and its access load. */
const CEILING_DEAD_KN_M2 = 0.25;
const CEILING_IMPOSED_KN_M2 = 0.25;

const MIN_SECTION = "50x100";

const area = (s: TimberSection) => s.breadthMm * s.depthMm;
const modulus = (s: TimberSection) => (s.breadthMm * s.depthMm ** 2) / 6;
const inertia = (s: TimberSection) => (s.breadthMm * s.depthMm ** 3) / 12;

const candidates = () => {
  const start = TIMBER_SECTIONS.findIndex((s) => s.key === MIN_SECTION);
  return TIMBER_SECTIONS.slice(start);
};

type Check = { check: SizingCheck; utilisation: number };

/** The smallest section all of whose checks pass. */
function smallest(
  member: SizedMember,
  spanM: number,
  checksOf: (s: TimberSection) => Check[],
): MemberSize {
  const list = candidates();
  let last: { s: TimberSection; worst: Check } | null = null;
  for (const s of list) {
    const checks = checksOf(s);
    const worst = checks.reduce((a, b) => (b.utilisation > a.utilisation ? b : a), {
      check: "minimum" as SizingCheck,
      utilisation: 0,
    });
    last = { s, worst };
    if (worst.utilisation <= 1)
      return {
        member,
        section: s.key,
        spanM: round(spanM),
        utilisation: round(worst.utilisation),
        governing: worst.utilisation > 0 ? worst.check : "minimum",
        beyondTable: false,
      };
  }
  return {
    member,
    section: last!.s.key,
    spanM: round(spanM),
    utilisation: round(last!.worst.utilisation),
    governing: last!.worst.check,
    beyondTable: true,
  };
}

const round = (v: number) => Math.round(v * 1000) / 1000;

/** A simply supported beam: bending, shear and final deflection. */
function beamChecks(
  s: TimberSection,
  spanMm: number,
  /** ULS line load, N/mm (= kN/m). */
  wUls: number,
  /** Characteristic permanent and imposed line loads, N/mm. */
  g: number,
  q: number,
  /** Deflection divides by this (the slope's cos² for a rafter). */
  stiffnessFactor: number,
  deflectionLimitMm: number,
): Check[] {
  const m = (wUls * spanMm ** 2) / 8;
  const v = (wUls * spanMm) / 2;
  const sigma = m / modulus(s);
  const tau = (1.5 * v) / (KCR * area(s));
  const ei = C16.e0mean * inertia(s) * stiffnessFactor;
  const d = (w: number) => (5 * w * spanMm ** 4) / (384 * ei);
  const fin = d(g) * (1 + KDEF) + d(q);
  return [
    { check: "bending", utilisation: sigma / design(C16.fmk) },
    { check: "shear", utilisation: tau / design(C16.fvk) },
    { check: "deflection", utilisation: fin / deflectionLimitMm },
  ];
}

/** EC5 6.3.2: the buckling factor for a column of this slenderness. */
export function bucklingFactor(lengthMm: number, leastDimMm: number): number {
  const lambda = (lengthMm * Math.sqrt(12)) / leastDimMm;
  const rel = (lambda / Math.PI) * Math.sqrt(C16.fc0k / C16.e005);
  if (rel <= 0.3) return 1;
  const k = 0.5 * (1 + 0.2 * (rel - 0.3) + rel ** 2);
  return 1 / (k + Math.sqrt(k ** 2 - rel ** 2));
}

/** The section one size deeper than `base`: at least 25 mm deeper. */
function deeperThan(base: string): { key: string; beyond: boolean } {
  const b = TIMBER_SECTIONS.find((s) => s.key === base)!;
  const found = TIMBER_SECTIONS.find(
    (s) => s.depthMm >= b.depthMm + 25 && s.breadthMm >= b.breadthMm,
  );
  return found
    ? { key: found.key, beyond: false }
    : { key: TIMBER_SECTIONS[TIMBER_SECTIONS.length - 1].key, beyond: true };
}

export function sizeRoofMembers(input: SizingInput): RoofSizing {
  const f = input.framing;
  const theta = (Math.max(0, input.pitchDeg) * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const q0 = Math.min(
    ROOF_LOAD_RANGE.max,
    Math.max(
      ROOF_LOAD_RANGE.min,
      Number.isFinite(input.roofLoadKnM2)
        ? input.roofLoadKnM2
        : DEFAULT_ROOF_LOAD_KN_M2,
    ),
  );
  const covering = COVERING_DEAD_KN_M2[input.material] ?? 0.1;
  const gSlope = covering + FRAMING_DEAD_KN_M2;
  const rs = input.rafterSpacingMm / 1000;
  const ps = input.purlinSpacingMm / 1000;
  const ts = input.trussSpacingMm / 1000;
  const members: MemberSize[] = [];

  // ---- common rafter ---------------------------------------------------
  const strutUnderEvery = f.strutCount > 0 && ts <= rs + 1e-9;
  const rafterPlan = f.maxRafterLengthM * cos;
  const rafterSpan = strutUnderEvery ? rafterPlan / 2 : rafterPlan;
  let rafter: MemberSize | null = null;
  if (f.rafterCount > 0 && rafterSpan > 0) {
    // Loads on plan, per metre of plan run (kN/m = N/mm).
    const g = ((gSlope / cos) * rs);
    const q = q0 * rs;
    const span = rafterSpan * 1000;
    rafter = smallest("rafters", rafterSpan, (s) =>
      beamChecks(
        s,
        span,
        1.35 * g + 1.5 * q,
        g,
        q,
        cos * cos,
        span / cos / 250,
      ),
    );
    members.push(rafter);
  }

  // ---- purlin ----------------------------------------------------------
  if (f.purlinRuns > 0 && rs > 0) {
    const g = (covering + 0.05) * ps;
    const q = q0 * cos * ps;
    const span = rs * 1000;
    members.push(
      smallest("purlins", rs, (s) =>
        beamChecks(s, span, 1.35 * g + 1.5 * q, g, q, 1, span / 250),
      ),
    );
  }

  // ---- truss members ---------------------------------------------------
  if (f.trussCount > 0 && f.maxTieLengthM > 0) {
    const tie = f.maxTieLengthM;
    const hung = f.kingPostCount > 0;
    const tieSpan = hung ? tie / 2 : tie;
    // The roof on one truss, per metre of plan, ULS.
    const roofUls = (1.35 * (gSlope / cos) + 1.5 * q0) * ts;
    const gc = CEILING_DEAD_KN_M2 * ts;
    const qc = CEILING_IMPOSED_KN_M2 * ts;
    const ceilingUls = 1.35 * gc + 1.5 * qc;
    const rise = Math.max(f.riseAtMaxTieM, 0.05);
    // The tie holds the rafter feet together: a three-pinned frame's thrust.
    const thrustN = ((roofUls * tie ** 2) / (8 * rise)) * 1000;
    members.push(
      smallest("tie-beams", tieSpan, (s) => {
        const span = tieSpan * 1000;
        const [bend, shear, defl] = beamChecks(
          s,
          span,
          ceilingUls,
          gc,
          qc,
          1,
          span / 300,
        );
        const tension = thrustN / area(s) / design(C16.ft0k);
        return [
          { check: "tension", utilisation: tension + bend.utilisation },
          shear,
          defl,
        ];
      }),
    );

    // The strut props the rafter at mid-run: the middle support of a
    // two-span rafter takes 1.25 w a, and the strut meets the rafter at
    // twice the pitch, so its force is that over 2 sin(pitch).
    const halfRun = tie / 4;
    const reactionN = 1.25 * roofUls * halfRun * 1000;
    if (f.strutCount > 0 && f.maxStrutLengthM > 0) {
      const strutN = reactionN / (2 * Math.max(sin, 0.1));
      const length = f.maxStrutLengthM * 1000;
      members.push(
        smallest("struts", f.maxStrutLengthM, (s) => {
          const kc = bucklingFactor(length, Math.min(s.breadthMm, s.depthMm));
          return [
            {
              check: "buckling",
              utilisation: strutN / (kc * area(s) * design(C16.fc0k)),
            },
          ];
        }),
      );
    }
    if (hung) {
      const postN =
        (f.strutCount > 0 ? reactionN : 0) +
        1.25 * ceilingUls * (tie / 2) * 1000;
      members.push(
        smallest("king-posts", f.maxKingPostLengthM, (s) => [
          {
            check: "tension",
            utilisation: postN / area(s) / design(C16.ft0k),
          },
        ]),
      );
    }
  }

  // ---- by rule ---------------------------------------------------------
  const base = rafter?.section ?? MIN_SECTION;
  const deeper = deeperThan(base);
  const rule = (member: SizedMember, present: boolean) => {
    if (!present) return;
    members.push({
      member,
      section: deeper.key,
      spanM: 0,
      utilisation: 0,
      governing: "rule",
      beyondTable: deeper.beyond || Boolean(rafter?.beyondTable),
    });
  };
  rule("hip-rafters", f.hipRafterLengthM > 0);
  rule("valley-rafters", f.valleyRafterLengthM > 0);
  rule("ridge-beam", f.rafterCount > 0);
  members.push({
    member: "wall-plate",
    section: MIN_SECTION,
    spanM: 0,
    utilisation: 0,
    governing: "rule",
    beyondTable: false,
  });

  const sections: RoofSizing["sections"] = {};
  for (const m of members) sections[m.member] = m.section;
  return {
    members,
    sections,
    beyondTable: members.filter((m) => m.beyondTable).map((m) => m.member),
  };
}
