/**
 * Structural timber frame and carpentry takeoff.
 *
 * Counts what a stud wall consumes from measured runs: studs at your spacing,
 * top and bottom plates, noggings between them, lintels over every opening,
 * sheathing to the net face, and the fixings that hold it together. Every line
 * is reported as a role so the market price book can cost it, and the geometry
 * is arithmetic from your dimensions, never a design.
 *
 * The engine refuses to invent what it cannot know. It does not size members
 * for load, choose a grade, or approve a lintel span: it flags the heights and
 * openings where an engineer has to decide, and reports the ratio it used so
 * the flag can be checked.
 */

export interface FrameOpening {
  widthM: number;
  heightM: number;
  count?: number;
}

export interface FrameWallRun {
  label?: string;
  lengthM: number;
  heightM: number;
  openings?: FrameOpening[];
}

export interface CarpentryFrameInput {
  marketCode: string;
  walls: FrameWallRun[];
  /** Stud centres in mm. 400 or 600 are the common values. */
  studSpacingMm?: number;
  studWidthMm?: number;
  studDepthMm?: number;
  /** Bottom plate plus however many top plates the wall carries. */
  plateCount?: number;
  /** Horizontal nogging rows, spaced by this height in mm. 0 disables them. */
  noggingSpacingMm?: number;
  sheathing?: "none" | "osb" | "ply";
  sheathingThicknessMm?: number;
  wastePercent?: number;
}

export interface CarpentryFrameRole {
  role: string;
  quantity: number;
  unit: string;
  basis: string;
}

export interface CarpentryFrameWall {
  label: string;
  netFaceM2: number;
  studs: number;
  studLengthM: number;
  plateLengthM: number;
  noggingLengthM: number;
  lintels: number;
  /** Opening width plus 150 mm bearing each side, per lintel. */
  lintelLengthM: number;
  sheathingM2: number;
  sheathingSheets: number;
}

export interface CarpentryFrameResult {
  marketCode: string;
  walls: CarpentryFrameWall[];
  totals: {
    netFaceM2: number;
    studs: number;
    studLengthM: number;
    plateLengthM: number;
    noggingLengthM: number;
    lintels: number;
    lintelLengthM: number;
    sheathingM2: number;
    sheathingSheets: number;
    fixingsKg: number;
  };
  roles: CarpentryFrameRole[];
  /** Arithmetic flags, not design decisions. */
  checks: string[];
  assumptions: string[];
}

export interface CarpentryFrameOutcome {
  ok: boolean;
  errors: string[];
  data: CarpentryFrameResult | null;
}

const SHEET_AREA_M2 = 2.44 * 1.22;
/** Fixings per stud, per nogging end and per sheet edge, converted with 4.4 g each. */
const FIXINGS_PER_STUD = 12;
const FIXINGS_PER_NOGGING = 6;
const FIXINGS_PER_SHEET = 40;
const FIXING_MASS_KG = 0.0044;
/** Height to depth ratio above which a stud needs an engineer, not a table. */
const SLENDERNESS_LIMIT = 50;

const round = (value: number, places = 2) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

const fail = (...errors: string[]): CarpentryFrameOutcome => ({
  ok: false,
  errors,
  data: null,
});

export function calculateCarpentryFrame(
  input: CarpentryFrameInput,
): CarpentryFrameOutcome {
  const errors: string[] = [];
  const walls = (input.walls ?? []).filter(
    (wall) => Number.isFinite(wall.lengthM) && Number.isFinite(wall.heightM),
  );

  if (!walls.length) {
    return fail("Enter at least one wall run with a length and a height.");
  }
  if (walls.some((wall) => wall.lengthM <= 0 || wall.heightM <= 0)) {
    return fail(
      "Every wall run needs a length and a height greater than zero.",
    );
  }

  const spacingMm = input.studSpacingMm ?? 400;
  const studWidthMm = input.studWidthMm ?? 38;
  const studDepthMm = input.studDepthMm ?? 89;
  const plateCount = Math.max(2, input.plateCount ?? 3);
  const noggingSpacingMm = input.noggingSpacingMm ?? 1350;
  const sheathing = input.sheathing ?? "none";
  const waste = Math.max(0, input.wastePercent ?? 10);

  if (spacingMm < 200 || spacingMm > 1200) {
    errors.push("Stud centres must be between 200 mm and 1200 mm.");
  }
  if (studDepthMm <= 0 || studWidthMm <= 0) {
    errors.push("Enter a stud width and depth greater than zero.");
  }
  if (errors.length) return fail(...errors);

  const checks: string[] = [];
  const spacingM = spacingMm / 1000;
  const wasteFactor = 1 + waste / 100;

  const built: CarpentryFrameWall[] = walls.map((wall, index) => {
    const label = wall.label?.trim() || `Wall ${index + 1}`;
    const openings = wall.openings ?? [];
    const openingArea = openings.reduce(
      (sum, opening) =>
        sum +
        Math.max(0, opening.widthM) *
          Math.max(0, opening.heightM) *
          Math.max(1, opening.count ?? 1),
      0,
    );
    const grossFace = wall.lengthM * wall.heightM;
    const netFace = Math.max(0, grossFace - openingArea);

    // Studs follow the run, with one at each end. Openings do not reduce the
    // count, because a trimmed opening still needs a stud either side of it.
    const studs = Math.ceil(wall.lengthM / spacingM) + 1;
    const studLengthM = studs * wall.heightM;

    // Plates run the full length: the bottom plate is continuous, the top
    // plates lap the corners.
    const plateLengthM = wall.lengthM * plateCount;

    // Noggings sit between studs, one row per spacing band up the height.
    const rows =
      noggingSpacingMm > 0
        ? Math.max(
            0,
            Math.ceil(
              wall.heightM / (noggingspacingOrZero(noggingSpacingMm) / 1000),
            ) - 1,
          )
        : 0;
    const noggingLengthM = rows * (studs - 1) * spacingM;

    const lintels = openings.reduce(
      (sum, opening) => sum + Math.max(1, opening.count ?? 1),
      0,
    );
    // A lintel is the opening width plus a bearing at each end, which is the
    // length a carpenter actually cuts.
    const lintelLengthM = openings.reduce(
      (sum, opening) =>
        sum +
        (Math.max(0, opening.widthM) + 0.3) * Math.max(1, opening.count ?? 1),
      0,
    );

    const sheathingM2 =
      sheathing === "none" ? 0 : round(netFace * wasteFactor, 2);
    const sheathingSheets =
      sheathing === "none" ? 0 : Math.ceil(sheathingM2 / SHEET_AREA_M2);

    return {
      label,
      netFaceM2: round(netFace, 2),
      studs,
      studLengthM: round(studLengthM * wasteFactor, 2),
      plateLengthM: round(plateLengthM * wasteFactor, 2),
      noggingLengthM: round(noggingLengthM * wasteFactor, 2),
      lintels,
      lintelLengthM: round(lintelLengthM * wasteFactor, 2),
      sheathingM2,
      sheathingSheets,
    };
  });

  const total = built.reduce(
    (acc, wall) => ({
      netFaceM2: acc.netFaceM2 + wall.netFaceM2,
      studs: acc.studs + wall.studs,
      studLengthM: acc.studLengthM + wall.studLengthM,
      plateLengthM: acc.plateLengthM + wall.plateLengthM,
      noggingLengthM: acc.noggingLengthM + wall.noggingLengthM,
      lintels: acc.lintels + wall.lintels,
      lintelLengthM: acc.lintelLengthM + wall.lintelLengthM,
      sheathingM2: acc.sheathingM2 + wall.sheathingM2,
      sheathingSheets: acc.sheathingSheets + wall.sheathingSheets,
    }),
    {
      netFaceM2: 0,
      studs: 0,
      studLengthM: 0,
      plateLengthM: 0,
      noggingLengthM: 0,
      lintels: 0,
      lintelLengthM: 0,
      sheathingM2: 0,
      sheathingSheets: 0,
    },
  );

  const fixingsKg = round(
    (total.studs * FIXINGS_PER_STUD +
      total.noggingLengthM * FIXINGS_PER_NOGGING +
      total.sheathingSheets * FIXINGS_PER_SHEET) *
      FIXING_MASS_KG,
    3,
  );

  // Arithmetic flags. A ratio is reported with the number that produced it, so
  // the reader can check the claim instead of trusting it.
  const tallest = Math.max(...walls.map((wall) => wall.heightM));
  const ratio = (tallest * 1000) / studDepthMm;
  if (ratio > SLENDERNESS_LIMIT) {
    checks.push(
      `Height to depth ratio is ${round(ratio, 1)} against a ${SLENDERNESS_LIMIT} limit for a ${studDepthMm} mm deep stud. An engineer must confirm the member, the grade and the restraint before this frame is built.`,
    );
  }
  const widestOpening = Math.max(
    0,
    ...walls.flatMap((wall) =>
      (wall.openings ?? []).map((opening) => opening.widthM),
    ),
  );
  if (widestOpening > 3) {
    checks.push(
      `The widest opening is ${round(widestOpening, 2)} m. Lintels over 3 m are engineered members, and the count below is a quantity, not a size.`,
    );
  }
  if (spacingMm === 600 && studDepthMm < 89) {
    checks.push(
      `At ${spacingMm} mm centres a ${studDepthMm} mm deep stud is light for a load bearing wall. The quantity is correct; the section needs checking.`,
    );
  }

  const roles: CarpentryFrameRole[] = [
    {
      role: "timber-stud",
      quantity: total.studLengthM,
      unit: "m",
      basis: `${total.studs} studs at ${studDepthMm}x${studWidthMm} mm, ${spacingMm} mm centres, ${waste}% waste`,
    },
    {
      role: "timber-plate",
      quantity: total.plateLengthM,
      unit: "m",
      basis: `${plateCount} plates per wall, ${waste}% waste`,
    },
    {
      role: "timber-nogging",
      quantity: total.noggingLengthM,
      unit: "m",
      basis: `Noggings at ${noggingSpacingMm} mm vertical centres, ${waste}% waste`,
    },
  ];

  if (total.lintels > 0) {
    roles.push({
      role: "timber-lintel",
      quantity: total.lintelLengthM,
      unit: "m",
      basis: `${total.lintels} lintels at opening width plus 150 mm bearing each side, size left to the engineer`,
    });
  }
  if (sheathing !== "none" && total.sheathingM2 > 0) {
    roles.push({
      role: "sheathing-board",
      quantity: total.sheathingM2,
      unit: "m2",
      basis: `${sheathing.toUpperCase()} ${input.sheathingThicknessMm ?? 9} mm to the net face plus ${waste}% waste`,
    });
  }
  if (fixingsKg > 0) {
    roles.push({
      role: "frame-fixing",
      quantity: fixingsKg,
      unit: "kg",
      basis: `${FIXINGS_PER_STUD} per stud, ${FIXINGS_PER_NOGGING} per nogging length, ${FIXINGS_PER_SHEET} per sheet`,
    });
  }

  return {
    ok: true,
    errors: [],
    data: {
      marketCode: input.marketCode,
      walls: built,
      totals: { ...total, fixingsKg },
      roles,
      checks,
      assumptions: [
        "Studs are counted at your centres with one at each end of every run, and openings do not reduce the count because each one is trimmed with a stud either side.",
        "Plates run the full length of each wall: one bottom plate plus the top plates you specified.",
        "Sheathing covers the net face after openings, because an opening is a hole in the board as well as in the frame.",
        "Fixings are converted from a stated count per stud, nogging and sheet at 4.4 g each. This is a purchasing allowance, not a fixing specification.",
        "The engine does not size members for load, grade the timber or approve a lintel span. It counts and prices what you describe.",
      ],
    },
  };
}

function noggingspacingOrZero(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export interface PricedFrameLine {
  role: string;
  quantity: number;
  unit: string;
  unitPrice: number | null;
  amount: number | null;
  basis: string;
}

export interface PricedFrame {
  lines: PricedFrameLine[];
  total: number;
  currency: string;
  /** Roles the market could not price, named so the gap is visible. */
  unpriced: string[];
}

/**
 * Prices the frame roles against a market's rate map.
 *
 * A role with no rate is reported as unpriced rather than dropped or filled
 * with a guess, so a market that has timber but no fixings shows a total for
 * what it knows and names what it does not.
 */
export function priceFrameRoles(
  result: CarpentryFrameResult,
  rates: Record<string, number | null | undefined>,
  currency: string,
): PricedFrame {
  const lines: PricedFrameLine[] = result.roles.map((role) => {
    const rate = rates[role.role];
    const unitPrice =
      typeof rate === "number" && Number.isFinite(rate) && rate >= 0
        ? rate
        : null;
    return {
      role: role.role,
      quantity: role.quantity,
      unit: role.unit,
      unitPrice,
      amount: unitPrice === null ? null : round(unitPrice * role.quantity, 2),
      basis: role.basis,
    };
  });
  const total = round(
    lines.reduce((sum, line) => sum + (line.amount ?? 0), 0),
    2,
  );
  return {
    lines,
    total,
    currency,
    unpriced: lines
      .filter((line) => line.amount === null)
      .map((line) => line.role),
  };
}
