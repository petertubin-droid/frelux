/**
 * What kind of door or window an opening is, not only how big.
 *
 * The shared openings model knows three categories (window, internal door,
 * entrance door) and millimetre sizes, which is all the engines price from. A
 * drawing needs one more fact: a pair of French doors, a patio slider, a pocket
 * door and a plain leaf are all "a door 1.5 m wide" to a quantity surveyor and
 * four different things to the person reading the plan. The style is that
 * fact. It changes the mark on the drawing, the label in the schedule and the
 * checks the opening has to pass, and it never changes a price: arithmetic
 * still reads category, width, height and count.
 *
 * Pure: no React, no DOM.
 */
import {
  openingConventionForMarket,
  type OpeningCategory,
  type OpeningWall,
} from "@/lib/estimation/openings";

export type DoorStyle =
  "single" | "double" | "sliding" | "pocket" | "bifold" | "archway";

export type WindowStyle =
  | "casement"
  | "sliding"
  | "fixed"
  | "louvre"
  | "frameless"
  | "frameless_tall"
  | "awning"
  | "hopper"
  | "tilt_turn"
  | "pivot"
  | "sash"
  | "clerestory"
  | "bay"
  | "bow";

export type OpeningStyle = DoorStyle | WindowStyle;

export const DOOR_STYLES: readonly DoorStyle[] = [
  "single",
  "double",
  "sliding",
  "pocket",
  "bifold",
  "archway",
];

export const WINDOW_STYLES: readonly WindowStyle[] = [
  "casement",
  "sliding",
  "fixed",
  "louvre",
  "frameless",
  "frameless_tall",
  "awning",
  "hopper",
  "tilt_turn",
  "pivot",
  "sash",
  "clerestory",
  "bay",
  "bow",
];

export const DOOR_STYLE_LABELS: Record<DoorStyle, string> = {
  single: "Single leaf",
  double: "Double (pair of leaves)",
  sliding: "Sliding (two panels)",
  pocket: "Pocket (slides into the wall)",
  bifold: "Bifold",
  archway: "Archway (no door)",
};

export const WINDOW_STYLE_LABELS: Record<WindowStyle, string> = {
  casement: "Casement",
  sliding: "Sliding",
  fixed: "Fixed",
  louvre: "Louvre",
  frameless: "Frameless glass",
  frameless_tall: "Tall frameless glass (floor to ceiling)",
  awning: "Awning (top-hung)",
  hopper: "Hopper (bottom-hung)",
  tilt_turn: "Tilt and turn",
  pivot: "Pivot",
  sash: "Sash (double-hung)",
  clerestory: "Clerestory (high-level)",
  bay: "Bay (splayed, projects out)",
  bow: "Bow (curved, projects out)",
};

/** Short nouns for schedules: "Double door", "Louvre window". */
const DOOR_NOUNS: Record<DoorStyle, string> = {
  single: "Door",
  double: "Double door",
  sliding: "Sliding door",
  pocket: "Pocket door",
  bifold: "Bifold door",
  archway: "Archway",
};

const WINDOW_NOUNS: Record<WindowStyle, string> = {
  casement: "Casement window",
  sliding: "Sliding window",
  fixed: "Fixed window",
  louvre: "Louvre window",
  frameless: "Frameless glass window",
  frameless_tall: "Tall frameless glass",
  awning: "Awning window",
  hopper: "Hopper window",
  tilt_turn: "Tilt-and-turn window",
  pivot: "Pivot window",
  sash: "Sash window",
  clerestory: "Clerestory window",
  bay: "Bay window",
  bow: "Bow window",
};

/**
 * The narrowest each style can be built at, mm. A pair of leaves under 500 mm
 * each is not a door anyone walks through; a two-panel slider needs each panel
 * to clear 600 mm; a bifold folds in at least two 450 mm leaves.
 */
export const STYLE_MIN_WIDTH_MM: Record<string, number> = {
  "door:single": 600,
  "door:double": 1000,
  "door:sliding": 1200,
  "door:pocket": 600,
  "door:bifold": 900,
  "door:archway": 600,
  "window:casement": 300,
  "window:sliding": 900,
  "window:fixed": 300,
  "window:louvre": 300,
  "window:frameless": 300,
  "window:frameless_tall": 300,
  "window:awning": 300,
  "window:hopper": 300,
  "window:tilt_turn": 400,
  "window:pivot": 400,
  "window:sash": 400,
  "window:clerestory": 300,
  // A bay needs a front light of at least 600 mm between two 45° cheeks of the
  // default 600 mm projection; a bow needs room for at least three curved lights.
  "window:bay": 1500,
  "window:bow": 1800,
};

/**
 * Bay and bow windows stand out from the wall face, on their own small floor,
 * instead of sitting in the wall's thickness. They are drawn as a projection
 * on the board and on the drawing sheet.
 */
export const BAY_DEFAULT_PROJECTION_MM = 600;
export const BAY_MIN_PROJECTION_MM = 300;
export const BAY_MAX_PROJECTION_MM = 1200;
/** The front light of a splayed bay, between its two cheeks. */
export const BAY_MIN_FRONT_MM = 600;

export function isProjectingStyle(style: unknown): style is "bay" | "bow" {
  return style === "bay" || style === "bow";
}

/** How far a bay or bow stands out from the wall, mm (0 for any other window). */
export function bayProjectionMm(opening: {
  category: OpeningCategory;
  style?: OpeningStyle;
  projectionMm?: number;
}): number {
  if (opening.category !== "window" || !isProjectingStyle(opening.style))
    return 0;
  const raw = Number(opening.projectionMm);
  if (!Number.isFinite(raw) || raw <= 0) return BAY_DEFAULT_PROJECTION_MM;
  return Math.round(
    Math.min(BAY_MAX_PROJECTION_MM, Math.max(BAY_MIN_PROJECTION_MM, raw)),
  );
}

/**
 * The glass run of a projecting window, mm: a splayed bay's front light plus
 * its two 45° cheeks; a bow's arc. Other windows: their width.
 */
export function glazedRunMm(opening: {
  category: OpeningCategory;
  widthMm: number;
  style?: OpeningStyle;
  projectionMm?: number;
}): number {
  const p = bayProjectionMm(opening);
  if (!p) return opening.widthMm;
  const w = opening.widthMm;
  if (opening.style === "bay") {
    const front = Math.max(0, w - 2 * p);
    return Math.round(front + 2 * p * Math.SQRT2);
  }
  // Bow: arc length for chord w and rise p.
  const r = (w * w) / (8 * p) + p / 2;
  const theta = 2 * Math.asin(Math.min(1, w / (2 * r)));
  return Math.round(r * theta);
}

/** Bay floor area, m²: the trapezium of a splayed bay, the segment of a bow. */
export function bayFloorAreaM2(opening: {
  category: OpeningCategory;
  widthMm: number;
  style?: OpeningStyle;
  projectionMm?: number;
}): number {
  const p = bayProjectionMm(opening) / 1000;
  if (!p) return 0;
  const w = opening.widthMm / 1000;
  if (opening.style === "bay") {
    const front = Math.max(0, w - 2 * p);
    return ((w + front) / 2) * p;
  }
  const r = (w * w) / (8 * p) + p / 2;
  const theta = 2 * Math.asin(Math.min(1, w / (2 * r)));
  return (r * r * (theta - Math.sin(theta))) / 2;
}

/**
 * Frameless glass: toughened panels held in a hidden floor and head channel
 * with no frame or mullion round them, the glass that wraps the corners and
 * stair walls of duplexes. A single panel is commonly cut up to about 2400 mm
 * wide, wider than a framed pane.
 */
export const FRAMELESS_PANEL_MAX_MM = 2400;

/**
 * Tall frameless glass runs from the floor (or a low upstand) to the ceiling.
 * One whose sill or head stops short of that is a normal frameless window.
 */
export const FRAMELESS_TALL_MAX_SILL_MM = 300;
export const FRAMELESS_TALL_MIN_HEIGHT_MM = 1800;

export function isFramelessStyle(style: unknown): boolean {
  return style === "frameless" || style === "frameless_tall";
}

/**
 * The height and sill a window takes when its style changes. Tall frameless
 * glass fills the wall from the floor to the ceiling; a window switched back
 * from it returns to the market's normal window size and sill, so it does not
 * stay a 2.7 m sheet called a casement.
 */
export function sizeForStyleChange(
  current: {
    heightMm: number;
    sillMm?: number;
    style?: OpeningStyle;
    category: OpeningCategory;
  },
  style: OpeningStyle,
  ceilingMm: number,
  categoryDefaults: { heightMm: number; sillMm: number },
): { heightMm: number; sillMm: number } {
  const sill = current.sillMm ?? categoryDefaults.sillMm;
  if (current.category !== "window")
    return { heightMm: current.heightMm, sillMm: sill };
  if (style === "frameless_tall") {
    return { heightMm: Math.max(300, Math.round(ceilingMm)), sillMm: 0 };
  }
  if (style === "clerestory") {
    // A strip of glass high in the wall, its head 100 mm under the ceiling.
    const heightMm = Math.min(600, Math.max(300, Math.round(ceilingMm) - 1900));
    return {
      heightMm,
      sillMm: Math.max(1800, Math.round(ceilingMm) - 100 - heightMm),
    };
  }
  if (current.style === "frameless_tall" || current.style === "clerestory") {
    return {
      heightMm: categoryDefaults.heightMm,
      sillMm: categoryDefaults.sillMm,
    };
  }
  return { heightMm: current.heightMm, sillMm: sill };
}

/** A casement or fixed pane outside this range is a drawing slip. */
export const PANE_MIN_MM = 250;
export const PANE_MAX_MM = 1500;
export const MAX_PANES = 8;

function isDoorCategory(category: OpeningCategory): boolean {
  return category !== "window";
}

export function isDoorStyle(value: unknown): value is DoorStyle {
  return DOOR_STYLES.includes(value as DoorStyle);
}

export function isWindowStyle(value: unknown): value is WindowStyle {
  return WINDOW_STYLES.includes(value as WindowStyle);
}

/** Whether a style belongs to a category: no louvre doors, no pocket windows. */
export function styleFitsCategory(
  style: unknown,
  category: OpeningCategory,
): boolean {
  return isDoorCategory(category) ? isDoorStyle(style) : isWindowStyle(style);
}

export interface StyledOpeningLike {
  category: OpeningCategory;
  widthMm: number;
  style?: OpeningStyle;
  panes?: number;
}

/**
 * The style in force. An opening saved before styles existed, or one whose
 * category changed under it, reads as the plain style of its category, which
 * is exactly how it was drawn before.
 */
export function openingStyleOf(opening: StyledOpeningLike): OpeningStyle {
  if (styleFitsCategory(opening.style, opening.category)) {
    return opening.style as OpeningStyle;
  }
  return isDoorCategory(opening.category) ? "single" : "casement";
}

/** The style options a category offers, with labels, for a select. */
export function styleOptionsFor(
  category: OpeningCategory,
): Array<{ value: OpeningStyle; label: string }> {
  return isDoorCategory(category)
    ? DOOR_STYLES.map((value) => ({ value, label: DOOR_STYLE_LABELS[value] }))
    : WINDOW_STYLES.map((value) => ({
        value,
        label: WINDOW_STYLE_LABELS[value],
      }));
}

/** Name for the schedule and the board's accessible label. */
export function openingStyleNoun(opening: StyledOpeningLike): string {
  const style = openingStyleOf(opening);
  if (isDoorCategory(opening.category)) {
    const noun = DOOR_NOUNS[style as DoorStyle];
    if (opening.category === "entrance_door" && style === "single") {
      return "Entrance door";
    }
    return opening.category === "entrance_door" && style !== "archway"
      ? `Entrance ${noun.toLowerCase()}`
      : noun;
  }
  return WINDOW_NOUNS[style as WindowStyle];
}

/**
 * Panes in a window, or leaves in a door. A window that has not said how many
 * is divided at about 600 mm a pane, which is how a casement is commonly made;
 * a slider always has two sashes; a fixed light is one sheet unless told
 * otherwise. Doors: a pair has two leaves, a bifold folds in leaves of about
 * 450 to 600 mm.
 */
export function panesOf(opening: StyledOpeningLike): number {
  const style = openingStyleOf(opening);
  const requested =
    Number.isFinite(opening.panes) && (opening.panes as number) >= 1
      ? Math.min(MAX_PANES, Math.round(opening.panes as number))
      : null;
  switch (style) {
    case "single":
    case "pocket":
    case "archway":
      return 1;
    case "double":
      return 2;
    case "sliding":
      return Math.max(2, requested ?? 2);
    case "bifold": {
      const auto = Math.max(2, Math.round(opening.widthMm / 550));
      return Math.max(2, requested ?? auto);
    }
    case "fixed":
      return requested ?? 1;
    case "bay":
      // A front light and two cheeks.
      return 3;
    case "bow":
      return Math.max(
        3,
        requested ?? Math.max(3, Math.min(MAX_PANES, Math.round(opening.widthMm / 600))),
      );
    case "frameless":
    case "frameless_tall":
      // As few panels as glass is cut in: one up to 2400 mm, then split.
      return (
        requested ??
        Math.max(
          1,
          Math.min(
            MAX_PANES,
            Math.ceil(opening.widthMm / FRAMELESS_PANEL_MAX_MM),
          ),
        )
      );
    case "casement":
    case "louvre":
    default:
      return (
        requested ??
        Math.max(1, Math.min(MAX_PANES, Math.round(opening.widthMm / 600)))
      );
  }
}

/** Whether the inspector should offer a pane count for this style. */
export function styleHasPaneChoice(opening: StyledOpeningLike): boolean {
  const style = openingStyleOf(opening);
  return (
    style === "casement" ||
    style === "fixed" ||
    style === "louvre" ||
    isFramelessStyle(style) ||
    style === "sliding" ||
    style === "bifold" ||
    style === "awning" ||
    style === "hopper" ||
    style === "tilt_turn" ||
    style === "pivot" ||
    style === "sash" ||
    style === "clerestory" ||
    style === "bow"
  );
}

/**
 * The width a style starts at in a market, mm. Single leaves keep the market's
 * own category size from the shared model; the wide styles come from the sizes
 * the market sells them in: 60 in French doors and 72 in patio sliders in North
 * America, 1500 mm and 1800 mm in metric markets.
 */
export function styleDefaultWidthMm(
  style: OpeningStyle,
  category: OpeningCategory,
  marketCode: string | null | undefined,
  categoryDefaultMm: number,
): number {
  const imperial = openingConventionForMarket(marketCode) === "imperial_na";
  if (isDoorCategory(category)) {
    switch (style) {
      case "double":
        return imperial ? 1524 : 1500;
      case "sliding":
        return imperial ? 1829 : 1800;
      case "bifold":
        return imperial ? 1829 : 1800;
      case "archway":
        return imperial ? 914 : 900;
      default:
        return categoryDefaultMm;
    }
  }
  if (style === "sliding") return imperial ? 1524 : 1500;
  if (style === "bay") return imperial ? 2134 : 2100;
  if (style === "bow") return imperial ? 2438 : 2400;
  return categoryDefaultMm;
}

/**
 * The width to use after a style change: unchanged if it already suits the
 * new style, otherwise the style's market default so a door switched to a pair
 * does not stay 750 mm wide and fail its own check.
 */
export function widthForStyleChange(
  current: StyledOpeningLike,
  style: OpeningStyle,
  marketCode: string | null | undefined,
  categoryDefaultMm: number,
): number {
  const min = styleMinWidthMm({ ...current, style });
  if (current.widthMm >= min) return current.widthMm;
  return Math.max(
    min,
    styleDefaultWidthMm(style, current.category, marketCode, categoryDefaultMm),
  );
}

export function styleMinWidthMm(opening: StyledOpeningLike): number {
  const style = openingStyleOf(opening);
  const kind = isDoorCategory(opening.category) ? "door" : "window";
  return STYLE_MIN_WIDTH_MM[`${kind}:${style}`] ?? 300;
}

export interface WallNeighbour {
  offsetMm: number;
  widthMm: number;
  id: string;
}

export interface StyleIssue {
  code:
    | "opening-style-too-narrow"
    | "pocket-no-wall"
    | "entrance-archway"
    | "window-panes"
    | "frameless-tall-short"
    | "bay-front-too-narrow";
  message: string;
}

/**
 * The checks a style adds on top of "fits its wall" and "does not overlap":
 * wide enough to be built as that style, a pocket door with a run of solid wall
 * to slide into, a front door that can be locked, and panes of a size glass is
 * actually cut to.
 */
export function openingStyleIssues(
  opening: StyledOpeningLike & {
    id: string;
    wall: OpeningWall;
    offsetMm: number;
    hinge?: "start" | "end";
    heightMm?: number;
    sillMm?: number;
    projectionMm?: number;
  },
  wallMm: number,
  neighbours: WallNeighbour[],
): StyleIssue[] {
  const issues: StyleIssue[] = [];
  const style = openingStyleOf(opening);
  const isDoor = isDoorCategory(opening.category);
  const min = styleMinWidthMm(opening);
  const noun = openingStyleNoun(opening).toLowerCase();
  if (opening.widthMm < min) {
    issues.push({
      code: "opening-style-too-narrow",
      message: `a ${noun} needs at least ${min} mm; this one is ${Math.round(opening.widthMm)} mm. Widen it or choose another style.`,
    });
  }
  if (isDoor && style === "pocket") {
    const others = neighbours.filter((entry) => entry.id !== opening.id);
    const towardsStart = opening.hinge !== "end";
    let clear: number;
    if (towardsStart) {
      const blocker = others
        .filter(
          (entry) => entry.offsetMm + entry.widthMm <= opening.offsetMm + 0.5,
        )
        .reduce(
          (edge, entry) => Math.max(edge, entry.offsetMm + entry.widthMm),
          0,
        );
      clear = opening.offsetMm - blocker;
    } else {
      const end = opening.offsetMm + opening.widthMm;
      const blocker = others
        .filter((entry) => entry.offsetMm >= end - 0.5)
        .reduce((edge, entry) => Math.min(edge, entry.offsetMm), wallMm);
      clear = blocker - end;
    }
    if (clear + 0.5 < opening.widthMm) {
      issues.push({
        code: "pocket-no-wall",
        message: `a pocket door slides into the wall beside it and needs ${Math.round(opening.widthMm)} mm of solid wall on its ${towardsStart ? "near" : "far"} side; there is ${Math.max(0, Math.round(clear))} mm. Move it, or flip the side it slides to.`,
      });
    }
  }
  if (opening.category === "entrance_door" && style === "archway") {
    issues.push({
      code: "entrance-archway",
      message:
        "an entrance drawn as an archway has no door to lock. Choose a door style for the way in.",
    });
  }
  if (!isDoor && styleHasPaneChoice(opening)) {
    const panes = panesOf(opening);
    const pane = opening.widthMm / panes;
    const paneMax = isFramelessStyle(style)
      ? FRAMELESS_PANEL_MAX_MM
      : PANE_MAX_MM;
    if (style !== "louvre" && (pane < PANE_MIN_MM || pane > paneMax)) {
      issues.push({
        code: "window-panes",
        message: `${panes} pane${panes === 1 ? "" : "s"} across ${Math.round(opening.widthMm)} mm makes each ${Math.round(pane)} mm wide; glass is normally cut between ${PANE_MIN_MM} and ${paneMax} mm. Change the pane count.`,
      });
    }
  }
  if (style === "frameless_tall" && opening.heightMm !== undefined) {
    const sill = opening.sillMm ?? 0;
    if (
      sill > FRAMELESS_TALL_MAX_SILL_MM ||
      opening.heightMm < FRAMELESS_TALL_MIN_HEIGHT_MM
    ) {
      issues.push({
        code: "frameless-tall-short",
        message: `tall frameless glass runs from the floor to the ceiling; this one is ${Math.round(opening.heightMm)} mm tall on a ${Math.round(sill)} mm sill. Bring it down to the floor and up to the ceiling, or choose Frameless glass.`,
      });
    }
  }
  if (!isDoor && style === "bay") {
    const projection = bayProjectionMm({ ...opening, style });
    const front = opening.widthMm - 2 * projection;
    if (front < BAY_MIN_FRONT_MM) {
      issues.push({
        code: "bay-front-too-narrow",
        message: `a bay window ${Math.round(opening.widthMm)} mm wide that stands out ${projection} mm leaves a front light of ${Math.max(0, Math.round(front))} mm between its 45° cheeks; it needs at least ${BAY_MIN_FRONT_MM} mm. Widen the bay or bring it in.`,
      });
    }
  }
  return issues;
}
