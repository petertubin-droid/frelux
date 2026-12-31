/**
 * The drawn plan as a solid shell.
 *
 * The studio draws rooms, walls and openings in two dimensions; this builds the
 * same plan as boxes so it can be looked at in three: floors as slabs, the outer
 * wall and the partitions at the market's own thicknesses, and a real gap where
 * every opening was placed, with the lintel above it and the wall below a
 * window's sill.
 *
 * Walls are measured line by line, not room by room. A wall belongs to the line
 * it sits on: the stretch with a solid room on both sides is a partition, the
 * stretch with a room on one side only is an outer wall, and every opening on
 * that line is cut out of it whichever room it was placed from. Measuring per
 * room instead lost half of a wall shared with two neighbours, and left a door
 * on a shared wall drawn solid because the room that owned the opening was not
 * the room that emitted the wall.
 *
 * Everything is derived from the document. Nothing is invented: thicknesses are
 * the document's (or the market's verified methodology), heights are each room's
 * own ceiling, and the floors stack at the storey height the drawing states.
 */

import {
  DEFAULT_SILL_MM,
  DEFAULT_WALLS,
  measuresOf,
  partitionSharedSpans,
  roomRotationDeg,
  type PresetDocument,
  type PresetRoom,
  type PresetWalls,
} from "./preset-document";
import { isOpenSpace } from "./plan-walls";
import { planWallSpecFor } from "./plan-wall-spec";
import type { SpaceType } from "@/lib/measurement/types";
import {
  openingDefaultsForMarket,
  type OpeningCategory,
} from "@/lib/estimation/openings";
import {
  resolvedWallHeightMm,
  wallArc,
  wallCentrePoints,
  wallLengthM,
  type PresetWall,
  type PresetWallOpening,
} from "./partition-walls";
import { openingStyleOf, panesOf, type OpeningStyle } from "./opening-styles";
import {
  bayFrame,
  bayLocalOutline,
  isBayOpening,
  type BayLocalPoint,
  type PlanPoint,
} from "./bay-geometry";

export type ShellBoxKind =
  | "slab"
  | "wall"
  | "lintel"
  /** A square post holding up the roof over a porch, veranda or sit-out. */
  | "column"
  /** A balustrade's rails and balusters round a balcony or terrace. */
  | "rail"
  /** A tread down from a raised porch to the ground. */
  | "step";

export interface ShellBox {
  kind: ShellBoxKind;
  /** Minimum corner, metres, plan coordinates (x across, z down the drawing). */
  x: number;
  z: number;
  /** Bottom of the box, metres above the plan's ground. */
  y: number;
  /** Size in metres. */
  w: number;
  d: number;
  h: number;
  /**
   * Degrees the box is turned about its own centre, in plan space. Absent means
   * square to the drawing, which is every box until a room is turned.
   */
  rotY?: number;
  /** A slab's room use, so the floor can be finished as that room is. */
  spaceType?: SpaceType;
}

/**
 * What fills an opening once it is cut: glass and a frame in a window, a leaf
 * and a frame in a door. Kept apart from the shell's boxes, which are the
 * measured masonry; a fill is the joinery that sits in a hole of it.
 */
export type ShellFillKind =
  | "glass"
  | "frame"
  | "door"
  /** Lever, pull or flush grip: metal, on both faces. */
  | "handle"
  /** The weathered sill under a window, proud of both faces of the wall. */
  | "sill"
  /**
   * The moulded casing round a door or window on each face of the wall,
   * covering the joint between frame and plaster (2026-12-31).
   */
  | "architrave";

export interface ShellFill extends Omit<ShellBox, "kind" | "spaceType"> {
  kind: ShellFillKind;
  /** The opening it fills. */
  category: OpeningCategory;
}

/** Frame section of doors and windows, metres. */
export const FRAME_M = 0.05;
/** Glass and door leaf thickness, metres. */
export const PANE_M = 0.012;
export const LEAF_M = 0.04;

export interface PresetShell {
  boxes: ShellBox[];
  /** Joinery in the openings: frames, glass and door leaves. */
  fills: ShellFill[];
  /** What the caption prints, all measured from the document. */
  summary: {
    rooms: number;
    floors: number;
    /** Openings placed on a wall, which are the ones drawn as gaps. */
    openings: number;
    /**
     * Doors and windows a room counts but has not placed on a wall. They are
     * real to the estimators, so the shell says they are not drawn rather than
     * pretending the wall is solid or inventing a position for them.
     */
    unplacedOpenings: number;
    floorAreaM2: number;
    externalThicknessMm: number;
    internalThicknessMm: number;
    /** Highest ceiling in the drawing, which sets the model's height. */
    ceilingM: number;
    /** True when the thicknesses are the market's verified methodology. */
    thicknessVerified: boolean;
    marketCode: string;
  };
  bounds: { widthM: number; depthM: number; heightM: number };
}

/**
 * The wall thicknesses a market builds in.
 *
 * A drawing made in the United States is not a 9-inch sandcrete house. The
 * thicknesses come from the same verified wall methodology the plans are
 * specified with. A market without a verified figure keeps the document's own
 * thicknesses and the caption says so, rather than presenting a Nigerian wall as
 * that market's — including a verified profile that carries no thickness, which
 * must not borrow one silently.
 */
export function wallsForMarket(marketCode: string): {
  walls: PresetWalls;
  verified: boolean;
  marketCode: string;
} {
  const spec = planWallSpecFor(marketCode);
  const usable =
    spec.external.verified &&
    spec.external.thicknessMm > 0 &&
    spec.internal.thicknessMm > 0;
  if (!usable) {
    return {
      walls: DEFAULT_WALLS,
      verified: false,
      marketCode: spec.marketCode,
    };
  }
  return {
    walls: {
      externalThicknessMm: spec.external.thicknessMm,
      internalThicknessMm: spec.internal.thicknessMm,
    },
    verified: true,
    marketCode: spec.marketCode,
  };
}

/** Slab thickness under every floor, metres. */
export const SLAB_M = 0.15;

/** Round to the millimetre so the geometry carries no float noise. */
const mm = (value: number) => Math.round(value * 1000) / 1000;
/** Coordinates are compared at the millimetre, which is the drafting grid. */
const key = (value: number) => Math.round(value * 1000) / 1000;

interface Interval {
  from: number;
  to: number;
}

interface Hole {
  span: Interval;
  sillM: number;
  topM: number;
  category: OpeningCategory;
  /** What kind of door or window: decides leaves, sashes, blades, handles. */
  style: OpeningStyle;
  /** Sashes across a window or leaves in a door, as the drawing counts them. */
  panes: number;
  /** Which jamb a hinged leaf hangs on, along the run. */
  hinge: "start" | "end";
  /**
   * A bay or bow window. The wall is still cut for it, but its glass stands
   * out on its own outline (`bayShellPieces`), not flat in the wall.
   */
  bay?: boolean;
}

/** What the joinery needs to know about an opening. */
type JoineryOf = Pick<Hole, "category" | "style" | "panes" | "hinge">;

/** The style facts of a placed opening, read once. */
function joineryFacts(opening: {
  category: OpeningCategory;
  widthMm: number;
  style?: OpeningStyle;
  panes?: number;
  hinge?: "start" | "end";
}): JoineryOf {
  return {
    category: opening.category,
    style: openingStyleOf(opening),
    panes: panesOf(opening),
    hinge: opening.hinge === "end" ? "end" : "start",
  };
}

/** Lever height above the floor, metres. */
export const HANDLE_Y_M = 1.0;
/** A handle's size: along the leaf, up, and out from each face, metres. */
const HANDLE_W = 0.13;
const HANDLE_H = 0.025;
const HANDLE_PROUD = 0.06;
/** Louvre blades: depth of one blade seen face-on, and the pitch they repeat at. */
export const LOUVRE_BLADE_M = 0.085;
/** Architrave face width round a window and a door, and its projection, metres. */
export const ARCHITRAVE_M = { window: 0.06, door: 0.07, proud: 0.02 } as const;
export const LOUVRE_PITCH_M = 0.1;

type JoineryBox = (
  kind: ShellFillKind,
  from: number,
  to: number,
  y: number,
  h: number,
  depth: number,
  /** Shift across the wall from its centre line, metres. */
  offset?: number,
) => void;

/**
 * The joinery for one opening, given along its wall run (from, to), from the
 * floor at y = sill to the head at y = top, centred in a wall of the given
 * thickness. `box` turns a run-relative piece into a placed box, so the same
 * frame serves straight lines and turned rooms.
 *
 * Each style is built the way it is made: a casement is split by mullions into
 * its sashes, a slider has two sashes on two tracks, a louvre is a stack of
 * glass blades, a fixed light is one sheet. A door leaf carries two raised
 * panels and a lever on its latch side; a pair meets in the middle with a lever
 * on each leaf; a sliding door is glazed panels in their own frames on two
 * tracks; a bifold is its leaves side by side; an archway is a plastered
 * opening with no frame and no door. Windows sit on a sill proud of the wall.
 */
function joinery(
  opening: JoineryOf,
  from: number,
  to: number,
  sill: number,
  top: number,
  thickness: number,
  box: JoineryBox,
) {
  const width = to - from;
  const height = top - sill;
  if (width <= 2 * FRAME_M + 0.01 || height <= FRAME_M + 0.01) return;
  const { category, style } = opening;
  // An archway is the wall's own opening: plastered reveals, nothing in it.
  if (style === "archway") return;
  if (
    category === "window" &&
    (style === "frameless" || style === "frameless_tall")
  ) {
    // Frameless glass: toughened panels standing in a channel hidden in the
    // floor (or sill) and head, butted with a 6 mm silicone joint. No frame,
    // no mullion and no projecting sill: that is the look.
    const panes = Math.max(1, opening.panes);
    const joint = 0.006;
    const channel = 0.02;
    const glassH = height - 2 * channel;
    if (glassH <= 0.02) return;
    box("frame", from, to, sill, channel, Math.min(thickness, 0.06));
    box("frame", from, to, top - channel, channel, Math.min(thickness, 0.06));
    const panel = (width - joint * (panes - 1)) / panes;
    for (let i = 0; i < panes; i += 1) {
      const a = from + i * (panel + joint);
      box("glass", a, a + panel, sill + channel, glassH, 0.015);
    }
    return;
  }
  const frameDepth = Math.min(thickness, 0.1);
  // The architrave: a casing round the opening on both faces of the wall,
  // jambs and a head. A window stands on its sill, so it has no bottom piece.
  {
    const face = category === "window" ? ARCHITRAVE_M.window : ARCHITRAVE_M.door;
    const proud = ARCHITRAVE_M.proud;
    const across = thickness / 2 + proud / 2;
    for (const side of [-1, 1]) {
      const off = side * across;
      box("architrave", from - face, from, sill, height + face, proud, off);
      box("architrave", to, to + face, sill, height + face, proud, off);
      box("architrave", from, to, top, face, proud, off);
    }
  }
  const inFrom = from + FRAME_M;
  const inTo = to - FRAME_M;
  const inner = inTo - inFrom;
  // Jambs and head; a window has a bottom rail too, a door does not.
  box("frame", from, inFrom, sill, height, frameDepth);
  box("frame", inTo, to, sill, height, frameDepth);
  box("frame", inFrom, inTo, top - FRAME_M, FRAME_M, frameDepth);

  if (category === "window") {
    box("frame", inFrom, inTo, sill, FRAME_M, frameDepth);
    // The sill: a weathered ledge proud of both faces, a little wider than
    // the opening, sitting just under it.
    if (sill >= 0.06) {
      box("sill", from - 0.04, to + 0.04, sill - 0.04, 0.04, thickness + 0.06);
    }
    const y0 = sill + FRAME_M;
    const h0 = height - 2 * FRAME_M;
    if (h0 <= 0.02) return;
    const panes = Math.max(1, opening.panes);
    if (style === "sliding") {
      // Two (or more) sashes on alternate tracks, each overlapping the next
      // by a frame's width, so the window reads as one that slides.
      const sash = (inner + FRAME_M * (panes - 1)) / panes;
      const track = Math.min(0.025, frameDepth / 4);
      for (let i = 0; i < panes; i += 1) {
        const a = inFrom + i * (sash - FRAME_M);
        const b = a + sash;
        const off = i % 2 === 0 ? -track : track;
        const rail = FRAME_M * 0.7;
        box("frame", a, a + rail, y0, h0, 0.03, off);
        box("frame", b - rail, b, y0, h0, 0.03, off);
        box("frame", a + rail, b - rail, y0, rail, 0.03, off);
        box("frame", a + rail, b - rail, y0 + h0 - rail, rail, 0.03, off);
        box("glass", a + rail, b - rail, y0 + rail, h0 - 2 * rail, PANE_M, off);
        // A finger pull on the meeting stile.
        const pullAt = i % 2 === 0 ? b - rail - 0.03 : a + rail + 0.01;
        box(
          "handle",
          pullAt,
          pullAt + 0.02,
          y0 + h0 / 2 - 0.06,
          0.12,
          0.05,
          off,
        );
      }
      return;
    }
    // Casement, fixed and louvre: mullions split the light into its panes.
    const mullion = FRAME_M * 0.8;
    const pane = (inner - mullion * (panes - 1)) / panes;
    for (let i = 0; i < panes; i += 1) {
      const a = inFrom + i * (pane + mullion);
      const b = a + pane;
      if (i > 0) box("frame", a - mullion, a, y0, h0, frameDepth * 0.8);
      if (style === "louvre") {
        // Glass blades in their clips, top to bottom.
        const blades = Math.max(1, Math.floor(h0 / LOUVRE_PITCH_M));
        const used = blades * LOUVRE_PITCH_M;
        const start = y0 + (h0 - used) / 2 + (LOUVRE_PITCH_M - LOUVRE_BLADE_M);
        for (let k = 0; k < blades; k += 1) {
          box(
            "glass",
            a,
            b,
            start + k * LOUVRE_PITCH_M,
            LOUVRE_BLADE_M,
            PANE_M,
          );
        }
        box("frame", a, a + 0.015, y0, h0, 0.03);
        box("frame", b - 0.015, b, y0, h0, 0.03);
        continue;
      }
      if (style === "casement") {
        // Each casement is a sash in its own frame, with a stay handle.
        const rail = FRAME_M * 0.6;
        box("frame", a, a + rail, y0, h0, 0.04);
        box("frame", b - rail, b, y0, h0, 0.04);
        box("frame", a + rail, b - rail, y0, rail, 0.04);
        box("frame", a + rail, b - rail, y0 + h0 - rail, rail, 0.04);
        box("glass", a + rail, b - rail, y0 + rail, h0 - 2 * rail, PANE_M);
        const latch = i % 2 === 0 ? b - rail - 0.02 : a + rail;
        box("handle", latch, latch + 0.02, y0 + h0 / 2 - 0.05, 0.1, 0.07);
        continue;
      }
      box("glass", a, b, y0, h0, PANE_M);
    }
    return;
  }

  // ---- Doors.
  const leafTop = height - FRAME_M;
  const handleY = Math.min(HANDLE_Y_M, leafTop * 0.6);
  const handleDepth = LEAF_M + 2 * HANDLE_PROUD;
  /** A hinged leaf with two raised panels and its lever on the latch side. */
  const leaf = (a: number, b: number, latch: "a" | "b" | null) => {
    box("door", a, b, sill, leafTop, LEAF_M);
    const w = b - a;
    const margin = Math.min(0.12, w * 0.15);
    if (w > 2 * margin + 0.1 && leafTop > 0.9) {
      const panelDepth = LEAF_M + 0.012;
      const upperH = leafTop * 0.42;
      const lowerH = leafTop * 0.3;
      box(
        "door",
        a + margin,
        b - margin,
        sill + leafTop - margin - upperH,
        upperH,
        panelDepth,
      );
      box("door", a + margin, b - margin, sill + margin, lowerH, panelDepth);
    }
    if (latch) {
      const at = latch === "b" ? b - 0.06 - HANDLE_W : a + 0.06;
      box("handle", at, at + HANDLE_W, sill + handleY, HANDLE_H, handleDepth);
      // The lock's rose under the lever.
      const rose = latch === "b" ? b - 0.075 : a + 0.055;
      box(
        "handle",
        rose,
        rose + 0.02,
        sill + handleY - 0.09,
        0.04,
        LEAF_M + 0.02,
      );
    }
  };
  const hingeAtStart = opening.hinge !== "end";
  if (style === "double") {
    const mid = (inFrom + inTo) / 2;
    leaf(inFrom, mid - 0.002, "b");
    leaf(mid + 0.002, inTo, "a");
    return;
  }
  if (style === "bifold") {
    const leaves = Math.max(2, opening.panes);
    const w = (inner - 0.004 * (leaves - 1)) / leaves;
    for (let i = 0; i < leaves; i += 1) {
      const a = inFrom + i * (w + 0.004);
      const last = hingeAtStart ? i === leaves - 1 : i === 0;
      leaf(a, a + w, last ? (hingeAtStart ? "b" : "a") : null);
    }
    return;
  }
  if (style === "sliding") {
    // Glazed panels in their own frames on two tracks, with a pull bar.
    const panes = Math.max(2, opening.panes);
    const panel = (inner + FRAME_M * (panes - 1)) / panes;
    const track = Math.min(0.03, frameDepth / 3);
    for (let i = 0; i < panes; i += 1) {
      const a = inFrom + i * (panel - FRAME_M);
      const b = a + panel;
      const off = i % 2 === 0 ? -track : track;
      const rail = FRAME_M * 0.9;
      box("frame", a, a + rail, sill, leafTop, 0.035, off);
      box("frame", b - rail, b, sill, leafTop, 0.035, off);
      box("frame", a + rail, b - rail, sill, rail * 2, 0.035, off);
      box("frame", a + rail, b - rail, sill + leafTop - rail, rail, 0.035, off);
      box(
        "glass",
        a + rail,
        b - rail,
        sill + rail * 2,
        leafTop - rail * 3,
        PANE_M,
        off,
      );
      const pullAt = i % 2 === 0 ? b - rail - 0.035 : a + rail + 0.015;
      box(
        "handle",
        pullAt,
        pullAt + 0.02,
        sill + handleY - 0.2,
        0.4,
        0.035 + 2 * 0.03,
        off,
      );
    }
    return;
  }
  if (style === "pocket") {
    // Closed, with a flush pull set into the leaf rather than a lever.
    box("door", inFrom, inTo, sill, leafTop, LEAF_M);
    const at = hingeAtStart ? inTo - 0.09 : inFrom + 0.05;
    box("handle", at, at + 0.04, sill + handleY - 0.06, 0.12, LEAF_M + 0.006);
    return;
  }
  leaf(inFrom, inTo, hingeAtStart ? "b" : "a");
}

const overlapOf = (a: Interval, b: Interval): Interval | null => {
  const from = Math.max(a.from, b.from);
  const to = Math.min(a.to, b.to);
  return to - from > 0.001 ? { from, to } : null;
};

const subtract = (base: Interval[], holes: Interval[]): Interval[] => {
  let pieces = base;
  for (const hole of holes) {
    const next: Interval[] = [];
    for (const piece of pieces) {
      const cut = overlapOf(piece, hole);
      if (!cut) {
        next.push(piece);
        continue;
      }
      if (cut.from - piece.from > 0.001)
        next.push({ from: piece.from, to: cut.from });
      if (piece.to - cut.to > 0.001) next.push({ from: cut.to, to: piece.to });
    }
    pieces = next;
  }
  return pieces;
};

/** Where one room's openings sit along one of its walls, in plan metres. */
function holesFor(
  room: PresetRoom,
): Map<"north" | "south" | "east" | "west", Hole[]> {
  const byWall = new Map<"north" | "south" | "east" | "west", Hole[]>();
  for (const opening of room.openings ?? []) {
    const lengthMm =
      (opening.wall === "north" || opening.wall === "south" ? room.w : room.h) *
      1000;
    const widthMm = Math.min(opening.widthMm, Math.max(0, lengthMm - 10));
    const start = Math.min(
      Math.max(0, opening.offsetMm),
      Math.max(0, lengthMm - widthMm),
    );
    const sillM = Math.max(0, opening.sillMm ?? 0) / 1000;
    const topM = sillM + Math.max(300, opening.heightMm) / 1000;
    const list = byWall.get(opening.wall) ?? [];
    list.push({
      span: { from: start / 1000, to: (start + widthMm) / 1000 },
      sillM,
      topM,
      ...joineryFacts(opening),
      ...(isBayOpening(opening) ? { bay: true } : {}),
    });
    byWall.set(opening.wall, list);
  }
  return byWall;
}

/** One wall line on one floor: where it is, what is on each side, its holes. */
interface WallLine {
  vertical: boolean;
  at: number;
  spans: { from: number; to: number; solid: boolean; ceilingM: number }[];
  holes: Hole[];
  /** Offset along the wall where the room's own coordinates start. */
  origin: number;
}

/**
 * Wall runs for one floor.
 *
 * Every room edge is filed against the line it lies on. Each elementary stretch
 * of a line is then classified once — partition where a solid room is on both
 * sides, outer wall where only one is — and every opening filed on that line is
 * cut out of it. Adjacent stretches of the same class merge, so a straight wall
 * is one box rather than a row of fragments.
 */
/**
 * Walls for one room that is turned.
 *
 * The merged-line path cannot help here: a line is either vertical or
 * horizontal, and a turned wall is neither. So the room is built in its own
 * frame — four edges, each split by its own openings — and every box is placed
 * by turning its local centre about the room's centre. The renderer turns the
 * box by the same angle, so the wall ends up exactly where the drawing has it.
 */
function rotatedRoomBoxes(
  room: PresetRoom,
  floorY: number,
  walls: PresetWalls,
  fills: ShellFill[] = [],
): ShellBox[] {
  const angle = roomRotationDeg(room);
  const boxes: ShellBox[] = [];
  const externalM = walls.externalThicknessMm / 1000;
  const internalM = walls.internalThicknessMm / 1000;
  const solid = !isOpenSpace(room.spaceType);
  const ceiling = room.ceilingM;
  const centre = { x: room.x + room.w / 2, y: room.y + room.h / 2 };
  const rad = (angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  /** A box given in room-local coordinates, turned into a placed box. */
  const place = (
    kind: ShellBoxKind | ShellFillKind,
    x: number,
    z: number,
    w: number,
    d: number,
    y: number,
    h: number,
    category?: OpeningCategory,
  ) => {
    const cx = x + w / 2;
    const cz = z + d / 2;
    const wx = centre.x + (cx - centre.x) * cos - (cz - centre.y) * sin;
    const wz = centre.y + (cx - centre.x) * sin + (cz - centre.y) * cos;
    if (category) {
      fills.push({
        kind: kind as ShellFillKind,
        category,
        x: mm(wx - w / 2),
        z: mm(wz - d / 2),
        y: mm(y),
        w: mm(w),
        d: mm(d),
        h: mm(h),
        rotY: angle,
      });
      return;
    }
    boxes.push({
      kind: kind as ShellBoxKind,
      x: mm(wx - w / 2),
      z: mm(wz - d / 2),
      y: mm(y),
      w: mm(w),
      d: mm(d),
      h: mm(h),
      rotY: angle,
    });
  };

  // The slab under the room, turned with it.
  place("slab", room.x, room.y, room.w, room.h, floorY - SLAB_M, SLAB_M);
  boxes[boxes.length - 1].spaceType = room.spaceType;

  if (!solid) return boxes;

  const holes = holesFor(room);
  const edges: Array<{
    wall: "north" | "south" | "east" | "west";
    length: number;
    thickness: number;
    /** A wall piece in local coordinates, along its own run. */
    at: (
      from: number,
      to: number,
    ) => { x: number; z: number; w: number; d: number };
  }> = [
    {
      wall: "north",
      length: room.w,
      thickness: externalM,
      at: (from, to) => ({
        x: room.x + from,
        z: room.y - externalM / 2,
        w: to - from,
        d: externalM,
      }),
    },
    {
      wall: "south",
      length: room.w,
      thickness: externalM,
      at: (from, to) => ({
        x: room.x + from,
        z: room.y + room.h - externalM / 2,
        w: to - from,
        d: externalM,
      }),
    },
    {
      wall: "west",
      length: room.h,
      thickness: internalM,
      at: (from, to) => ({
        x: room.x - internalM / 2,
        z: room.y + from,
        w: internalM,
        d: to - from,
      }),
    },
    {
      wall: "east",
      length: room.h,
      thickness: internalM,
      at: (from, to) => ({
        x: room.x + room.w - internalM / 2,
        z: room.y + from,
        w: internalM,
        d: to - from,
      }),
    },
  ];

  for (const edge of edges) {
    const cuts = (holes.get(edge.wall) ?? [])
      .map((hole) => ({
        from: Math.max(0, Math.min(hole.span.from, edge.length)),
        to: Math.max(0, Math.min(hole.span.to, edge.length)),
        sillM: hole.sillM,
        topM: hole.topM,
        category: hole.category,
        style: hole.style,
        panes: hole.panes,
        hinge: hole.hinge,
        bay: hole.bay,
      }))
      .filter((hole) => hole.to - hole.from > 0.001)
      .sort((a, b) => a.from - b.from);

    let cursor = 0;
    for (const cut of cuts) {
      if (cut.from > cursor + 0.001) {
        const piece = edge.at(cursor, cut.from);
        place("wall", piece.x, piece.z, piece.w, piece.d, floorY, ceiling);
      }
      // Below the sill and above the head, the wall is still there.
      if (cut.sillM > 0.001 && !cut.bay) {
        const piece = edge.at(cut.from, cut.to);
        place("wall", piece.x, piece.z, piece.w, piece.d, floorY, cut.sillM);
      }
      if (!cut.bay) {
        const vertical = edge.wall === "east" || edge.wall === "west";
        joinery(
          cut,
          cut.from,
          cut.to,
          cut.sillM,
          Math.min(cut.topM, ceiling),
          edge.thickness,
          (kind, from, to, y, h, depth, offset = 0) => {
            const piece = edge.at(from, to);
            // Centre the joinery in the wall's thickness, then shift it to
            // its own track when it has one.
            const inset = (edge.thickness - depth) / 2 + offset;
            place(
              kind,
              vertical ? piece.x + inset : piece.x,
              vertical ? piece.z : piece.z + inset,
              vertical ? depth : piece.w,
              vertical ? piece.d : depth,
              floorY + y,
              h,
              cut.category,
            );
          },
        );
      }
      if (cut.topM < ceiling - 0.001) {
        const piece = edge.at(cut.from, cut.to);
        place(
          "lintel",
          piece.x,
          piece.z,
          piece.w,
          piece.d,
          floorY + cut.topM,
          ceiling - cut.topM,
        );
      }
      cursor = Math.max(cursor, cut.to);
    }
    if (cursor < edge.length - 0.001) {
      const piece = edge.at(cursor, edge.length);
      place("wall", piece.x, piece.z, piece.w, piece.d, floorY, ceiling);
    }
  }

  return boxes;
}

function wallBoxes(
  rooms: PresetRoom[],
  floorY: number,
  walls: PresetWalls,
  fills: ShellFill[] = [],
): ShellBox[] {
  const boxes: ShellBox[] = [];
  const externalM = walls.externalThicknessMm / 1000;
  const internalM = walls.internalThicknessMm / 1000;
  const lines = new Map<string, WallLine>();

  const lineFor = (vertical: boolean, at: number): WallLine => {
    const id = `${vertical ? "v" : "h"}@${key(at)}`;
    let line = lines.get(id);
    if (!line) {
      line = { vertical, at: key(at), spans: [], holes: [], origin: 0 };
      lines.set(id, line);
    }
    return line;
  };

  for (const room of rooms) {
    const solid = !isOpenSpace(room.spaceType);
    const holes = holesFor(room);
    const edges = {
      north: { vertical: false, at: room.y, from: room.x, to: room.x + room.w },
      south: {
        vertical: false,
        at: room.y + room.h,
        from: room.x,
        to: room.x + room.w,
      },
      west: { vertical: true, at: room.x, from: room.y, to: room.y + room.h },
      east: {
        vertical: true,
        at: room.x + room.w,
        from: room.y,
        to: room.y + room.h,
      },
    } as const;
    for (const wall of ["north", "south", "east", "west"] as const) {
      const edge = edges[wall];
      const line = lineFor(edge.vertical, edge.at);
      line.spans.push({
        from: key(edge.from),
        to: key(edge.to),
        solid,
        ceilingM: room.ceilingM,
      });
      // A veranda or porch has no wall of its own, but a front door placed
      // from the porch side still opens through the house wall it stands
      // against. A hole on a stretch with no wall behind it cuts nothing.
      {
        for (const hole of holes.get(wall) ?? []) {
          line.holes.push({
            span: {
              from: key(edge.from + hole.span.from),
              to: key(edge.from + hole.span.to),
            },
            sillM: hole.sillM,
            topM: hole.topM,
            category: hole.category,
            style: hole.style,
            panes: hole.panes,
            hinge: hole.hinge,
            ...(hole.bay ? { bay: true } : {}),
          });
        }
      }
    }
  }

  const emit = (
    line: WallLine,
    run: Interval,
    thickness: number,
    height: number,
    holes: Hole[],
  ) => {
    const place = (
      from: number,
      to: number,
      y: number,
      h: number,
      kind: ShellBoxKind,
    ) => {
      if (to - from <= 0.001 || h <= 0.001) return;
      boxes.push({
        kind,
        x: mm(line.vertical ? line.at - thickness / 2 : from),
        z: mm(line.vertical ? from : line.at - thickness / 2),
        y: mm(floorY + y),
        w: mm(line.vertical ? thickness : to - from),
        d: mm(line.vertical ? to - from : thickness),
        h: mm(h),
      });
    };
    for (const piece of subtract(
      [run],
      holes.map((hole) => hole.span),
    )) {
      place(piece.from, piece.to, 0, height, "wall");
    }
    for (const hole of holes) {
      const cut = overlapOf(hole.span, run);
      if (!cut) continue;
      const top = Math.min(hole.topM, height);
      if (top < height - 0.001)
        place(cut.from, cut.to, top, height - top, "lintel");
      // Under a bay the room runs on into the bay; its low wall stands on the
      // bay's own outline instead.
      if (hole.sillM > 0.001 && !hole.bay)
        place(cut.from, cut.to, 0, Math.min(hole.sillM, height), "wall");
      if (!hole.bay) joinery(
        hole,
        cut.from,
        cut.to,
        Math.min(hole.sillM, height),
        top,
        thickness,
        (kind, from, to, y, h, depth, offset = 0) => {
          if (to - from <= 0.001 || h <= 0.001) return;
          fills.push({
            kind,
            category: hole.category,
            x: mm(line.vertical ? line.at - depth / 2 + offset : from),
            z: mm(line.vertical ? from : line.at - depth / 2 + offset),
            y: mm(floorY + y),
            w: mm(line.vertical ? depth : to - from),
            d: mm(line.vertical ? to - from : depth),
            h: mm(h),
          });
        },
      );
    }
  };

  for (const line of lines.values()) {
    const marks = [
      ...new Set(line.spans.flatMap((span) => [span.from, span.to])),
    ].sort((a, b) => a - b);
    // Classify each elementary stretch, then merge neighbours of one class.
    type Run = { from: number; to: number; thickness: number; height: number };
    const runs: Run[] = [];
    for (let i = 0; i < marks.length - 1; i += 1) {
      const from = marks[i];
      const to = marks[i + 1];
      if (to - from <= 0.001) continue;
      const covering = line.spans.filter(
        (span) => span.from <= from + 0.001 && span.to >= to - 0.001,
      );
      const solidCount = covering.filter((span) => span.solid).length;
      // A wall needs a solid room; a stretch between two verandas has none.
      if (solidCount === 0) continue;
      const thickness = solidCount >= 2 ? internalM : externalM;
      const height = Math.max(...covering.map((span) => span.ceilingM));
      const last = runs[runs.length - 1];
      if (
        last &&
        Math.abs(last.to - from) < 0.001 &&
        Math.abs(last.thickness - thickness) < 0.001 &&
        Math.abs(last.height - height) < 0.001
      ) {
        last.to = to;
      } else {
        runs.push({ from, to, thickness, height });
      }
    }
    for (const run of runs) {
      emit(
        line,
        { from: run.from, to: run.to },
        run.thickness,
        run.height,
        line.holes.filter((hole) => overlapOf(hole.span, run) !== null),
      );
    }
  }

  return boxes;
}

/** Column section, metres: a 225 mm square post, a 9-inch block pier. */
export const COLUMN_M = 0.225;
/** Widest clear span between two posts along an open edge, metres. */
export const COLUMN_SPACING_M = 3.0;
/** Balustrade height, rail section and baluster pitch, metres. */
export const RAIL_HEIGHT_M = 1.0;
const RAIL_M = 0.05;
const BALUSTER_M = 0.03;
export const BALUSTER_PITCH_M = 0.15;
/** A porch tread: going and rise down to the ground, metres. */
export const STEP_GOING_M = 0.3;

/** Spaces open to the air that hold up the main roof on posts. */
const POSTED = new Set(["veranda", "sitout", "porch"]);

/**
 * The open edges of an outdoor space: its four edges, less every stretch that
 * runs against a walled room on the same floor.
 */
export function openEdgesOf(
  room: PresetRoom,
  solids: PresetRoom[],
): Array<{
  vertical: boolean;
  at: number;
  from: number;
  to: number;
  outward: -1 | 1;
}> {
  const tol = 0.02;
  const edges = [
    {
      vertical: false,
      at: room.y,
      from: room.x,
      to: room.x + room.w,
      outward: -1 as const,
    },
    {
      vertical: false,
      at: room.y + room.h,
      from: room.x,
      to: room.x + room.w,
      outward: 1 as const,
    },
    {
      vertical: true,
      at: room.x,
      from: room.y,
      to: room.y + room.h,
      outward: -1 as const,
    },
    {
      vertical: true,
      at: room.x + room.w,
      from: room.y,
      to: room.y + room.h,
      outward: 1 as const,
    },
  ];
  const out: ReturnType<typeof openEdgesOf> = [];
  for (const edge of edges) {
    const covers: Interval[] = [];
    for (const other of solids) {
      const lo = edge.vertical ? other.x : other.y;
      const hi = edge.vertical ? other.x + other.w : other.y + other.h;
      const touches =
        Math.abs(edge.at - lo) < tol || Math.abs(edge.at - hi) < tol;
      if (!touches) continue;
      const a = edge.vertical ? other.y : other.x;
      const b = edge.vertical ? other.y + other.h : other.x + other.w;
      covers.push({ from: a, to: b });
    }
    for (const piece of subtract([{ from: edge.from, to: edge.to }], covers)) {
      if (piece.to - piece.from > 0.05) out.push({ ...edge, ...piece });
    }
  }
  return out;
}

/**
 * Where the posts of a roofed outdoor space stand: at each free corner and at
 * no more than three metres along every open side, set inside the space so
 * their outer faces are flush with its edge. A corner against the house stands
 * on the house wall and needs no post.
 */
export function postsOf(
  room: PresetRoom,
  solids: PresetRoom[],
): Array<{ x: number; z: number; w: number }> {
  const inSolid = (px: number, py: number) =>
    solids.some(
      (r) =>
        px > r.x - 0.03 &&
        px < r.x + r.w + 0.03 &&
        py > r.y - 0.03 &&
        py < r.y + r.h + 0.03,
    );
  const posts = new Map<string, { x: number; z: number; w: number }>();
  for (const edge of openEdgesOf(room, solids)) {
    const length = edge.to - edge.from;
    const bays = Math.max(1, Math.ceil(length / COLUMN_SPACING_M - 1e-9));
    for (let i = 0; i <= bays; i += 1) {
      const t = edge.from + (length * i) / bays;
      const px = edge.vertical ? edge.at : t;
      const py = edge.vertical ? t : edge.at;
      if ((i === 0 || i === bays) && inSolid(px, py)) continue;
      const x = Math.min(
        Math.max(px - COLUMN_M / 2, room.x),
        room.x + room.w - COLUMN_M,
      );
      const z = Math.min(
        Math.max(py - COLUMN_M / 2, room.y),
        room.y + room.h - COLUMN_M,
      );
      posts.set(`${mm(x)}:${mm(z)}`, { x: mm(x), z: mm(z), w: COLUMN_M });
    }
  }
  return [...posts.values()];
}

/**
 * What makes an outdoor space read as built: posts holding up the roof over a
 * veranda, sit-out or porch, with a beam along each open side under it; a
 * balustrade round a balcony, a terrace and anything open on an upper floor;
 * and a step down from a porch to the ground. All of it stands on the open
 * edges only: a side against the house is the house's wall.
 */
function outdoorBoxes(
  room: PresetRoom,
  solids: PresetRoom[],
  floorY: number,
  ground: boolean,
): ShellBox[] {
  const boxes: ShellBox[] = [];
  const type = room.spaceType ?? "";
  const open = openEdgesOf(room, solids);
  if (open.length === 0) return boxes;
  const posted = POSTED.has(type);
  const railed = !posted || !ground;
  const along = (
    edge: (typeof open)[number],
    kind: ShellBoxKind,
    from: number,
    to: number,
    y: number,
    h: number,
    depth: number,
  ) => {
    // Inside the space, flush with its open edge.
    const inner = edge.outward === 1 ? edge.at - depth : edge.at;
    boxes.push({
      kind,
      x: mm(edge.vertical ? inner : from),
      z: mm(edge.vertical ? from : inner),
      y: mm(floorY + y),
      w: mm(edge.vertical ? depth : to - from),
      d: mm(edge.vertical ? to - from : depth),
      h: mm(h),
    });
  };
  if (posted) {
    const height = room.ceilingM;
    const beamH = Math.min(0.3, height * 0.12);
    for (const edge of open) {
      // The beam the roof sits on, along the open side.
      along(
        edge,
        "lintel",
        edge.from,
        edge.to,
        height - beamH,
        beamH,
        COLUMN_M,
      );
    }
    for (const post of postsOf(room, solids)) {
      boxes.push({
        kind: "column",
        x: post.x,
        z: post.z,
        y: mm(floorY),
        w: COLUMN_M,
        d: COLUMN_M,
        h: mm(room.ceilingM - Math.min(0.3, room.ceilingM * 0.12)),
      });
    }
  }

  if (railed) {
    for (const edge of open) {
      along(
        edge,
        "rail",
        edge.from,
        edge.to,
        RAIL_HEIGHT_M - RAIL_M,
        RAIL_M,
        RAIL_M * 1.6,
      );
      along(edge, "rail", edge.from, edge.to, 0.08, RAIL_M * 0.8, RAIL_M);
      const length = edge.to - edge.from;
      const count = Math.max(1, Math.floor(length / BALUSTER_PITCH_M));
      const gap = length / count;
      for (let i = 1; i < count; i += 1) {
        const c = edge.from + i * gap;
        along(
          edge,
          "rail",
          c - BALUSTER_M / 2,
          c + BALUSTER_M / 2,
          0.08 + RAIL_M * 0.8,
          RAIL_HEIGHT_M - RAIL_M - 0.08 - RAIL_M * 0.8,
          BALUSTER_M,
        );
      }
    }
  }

  if (type === "porch" && ground) {
    // A tread down to the ground along the porch's longest open side.
    const front = [...open].sort((a, b) => b.to - b.from - (a.to - a.from))[0];
    const outer = front.outward === 1 ? front.at : front.at - STEP_GOING_M;
    const lift = SLAB_M + 0.01;
    boxes.push({
      kind: "step",
      x: mm(front.vertical ? outer : front.from),
      z: mm(front.vertical ? front.from : outer),
      y: mm(floorY - lift),
      w: mm(front.vertical ? STEP_GOING_M : front.to - front.from),
      d: mm(front.vertical ? front.to - front.from : STEP_GOING_M),
      h: mm(lift / 2),
    });
  }
  return boxes;
}

/** A drawn wall's door, window or plain opening, as the shell's categories. */
function partitionOpeningCategory(
  opening: Pick<PresetWallOpening, "category">,
): OpeningCategory {
  return opening.category === "window" ? "window" : "internal_door";
}

/**
 * Walls drawn by hand, in 3D.
 *
 * A drawn wall is a straight line at any angle, so each is built in its own
 * frame, like a turned room's edge: solid from its start to its first opening,
 * wall under each window's sill and a lintel over every head, solid again to
 * the next. Every box is placed by turning its centre to the wall's direction,
 * and the renderer turns it by the same angle.
 *
 * Thickness is the wall's own, or the drawing's partition thickness; height is
 * the wall's own, or the ceiling of its floor (`resolvedWallHeightMm`, which the
 * quantities use too). A stretch drawn over a room wall is that room wall, which
 * is already built: it is left out here exactly as it is left out of the
 * quantities, so the two never disagree and nothing is doubled.
 *
 * A plain opening (category "opening") is a hole with nothing in it; a door
 * gets its leaf and frame and a window its glass, in the style it was placed
 * with. A reshaped wall is already its pieces, so a shift, bend or curve shows
 * as it is drawn.
 */
export function partitionWallBoxes(
  document: PresetDocument,
  wall: PresetWall,
  floorY: number,
  walls: PresetWalls,
  fills: ShellFill[],
  marketCode: string,
  /** Stretches already built as room walls, metres from the wall's start. */
  shared: ReadonlyArray<readonly [number, number]> = [],
): ShellBox[] {
  const boxes: ShellBox[] = [];
  // A curved piece is built as short straight runs along its true arc, a turn
  // of three degrees at most each; it carries no doors or windows.
  if (wallArc(wall)) {
    const points = wallCentrePoints(wall, 3);
    for (let index = 1; index < points.length; index += 1) {
      const a = points[index - 1];
      const b = points[index];
      boxes.push(
        ...partitionWallBoxes(
          document,
          {
            ...wall,
            x1: a.x,
            y1: a.y,
            x2: b.x,
            y2: b.y,
            sagittaMm: undefined,
            openings: [],
          },
          floorY,
          walls,
          fills,
          marketCode,
        ),
      );
    }
    return boxes;
  }
  const length = wallLengthM(wall);
  if (!(length > 0.001)) return boxes;
  const thickness =
    (wall.thicknessMm && wall.thicknessMm > 0
      ? wall.thicknessMm
      : walls.internalThicknessMm) / 1000;
  const height = resolvedWallHeightMm(document, wall) / 1000;
  const ux = (wall.x2 - wall.x1) / length;
  const uy = (wall.y2 - wall.y1) / length;
  const angle = mm((Math.atan2(uy, ux) * 180) / Math.PI);
  const defaults = openingDefaultsForMarket(marketCode);

  /** A box along the run (from, to), shifted across it by `across`. */
  const place = (
    kind: ShellBoxKind | ShellFillKind,
    from: number,
    to: number,
    y: number,
    h: number,
    depth: number,
    across = 0,
    category?: OpeningCategory,
  ) => {
    const along = (from + to) / 2;
    // Across the wall is the run turned a quarter: (−uy, ux).
    const cx = wall.x1 + ux * along - uy * across;
    const cz = wall.y1 + uy * along + ux * across;
    const w = to - from;
    const placed = {
      x: mm(cx - w / 2),
      z: mm(cz - depth / 2),
      y: mm(y),
      w: mm(w),
      d: mm(depth),
      h: mm(h),
      ...(angle ? { rotY: angle } : {}),
    };
    if (category) {
      fills.push({ kind: kind as ShellFillKind, category, ...placed });
      return;
    }
    boxes.push({ kind: kind as ShellBoxKind, ...placed });
  };

  // Solid stretches: the run less what a room wall already builds.
  const solid = subtract(
    [{ from: 0, to: length }],
    shared.map(([from, to]) => ({ from, to })),
  );
  const solidWall = (from: number, to: number, y: number, h: number) => {
    for (const piece of subtract(solid, [
      { from: -Infinity, to: from },
      { from: to, to: Infinity },
    ])) {
      place("wall", piece.from, piece.to, y, h, thickness);
    }
  };

  const cuts = (wall.openings ?? [])
    .map((opening) => {
      const category = partitionOpeningCategory(opening);
      const widthM = Math.max(0, opening.widthMm) / 1000;
      const from = Math.min(
        Math.max(0, opening.offsetMm / 1000),
        Math.max(0, length - widthM),
      );
      const sillM =
        Math.max(0, opening.sillMm ?? DEFAULT_SILL_MM[category]) / 1000;
      const tall = Math.max(
        300,
        opening.heightMm ?? defaults[category].heightMm,
      );
      return {
        from,
        to: Math.min(length, from + widthM),
        sillM: Math.min(sillM, height),
        topM: Math.min(height, sillM + tall / 1000),
        ...joineryFacts({
          category,
          widthMm: opening.widthMm,
          // A plain opening is an archway: a hole with nothing in it.
          style: opening.category === "opening" ? "archway" : opening.style,
          hinge: opening.hinge,
        }),
      };
    })
    .filter((cut) => cut.to - cut.from > 0.001)
    .sort((a, b) => a.from - b.from);

  let cursor = 0;
  for (const cut of cuts) {
    if (cut.from > cursor + 0.001) solidWall(cursor, cut.from, floorY, height);
    if (cut.sillM > 0.001) solidWall(cut.from, cut.to, floorY, cut.sillM);
    joinery(
      cut,
      cut.from,
      cut.to,
      cut.sillM,
      cut.topM,
      thickness,
      (kind, from, to, y, h, depth, offset = 0) =>
        place(kind, from, to, floorY + y, h, depth, offset, cut.category),
    );
    if (cut.topM < height - 0.001) {
      for (const piece of subtract(solid, [
        { from: -Infinity, to: cut.from },
        { from: cut.to, to: Infinity },
      ])) {
        place(
          "lintel",
          piece.from,
          piece.to,
          floorY + cut.topM,
          height - cut.topM,
          thickness,
        );
      }
    }
    cursor = Math.max(cursor, cut.to);
  }
  if (cursor < length - 0.001) solidWall(cursor, length, floorY, height);
  return boxes;
}

/**
 * Build the shell for a drawing.
 *
 * Floors stack at the storey height the document states: each floor sits on the
 * one below at its own ceiling height, so a duplex's upper floor is above the
 * ground floor rather than beside it.
 */
/** The low wall under a bay's glass, metres thick. */
export const BAY_RISER_M = 0.1;
/** The bay's own roof over its glass, metres deep. */
export const BAY_ROOF_M = 0.12;
/** Strips a bay's floor, seat board and roof are built from, out from the wall. */
export const BAY_STRIPS = 6;

/** Where the glazing line crosses a line `n` out from the wall: its s range. */
function bayWidthAt(
  outline: BayLocalPoint[],
  n: number,
): { from: number; to: number } | null {
  let from = Infinity;
  let to = -Infinity;
  for (let i = 0; i < outline.length - 1; i += 1) {
    const a = outline[i];
    const b = outline[i + 1];
    const lo = Math.min(a.n, b.n);
    const hi = Math.max(a.n, b.n);
    if (n < lo - 1e-9 || n > hi + 1e-9) continue;
    const s =
      Math.abs(b.n - a.n) < 1e-9
        ? null
        : a.s + ((n - a.n) / (b.n - a.n)) * (b.s - a.s);
    for (const value of s === null ? [a.s, b.s] : [s]) {
      from = Math.min(from, value);
      to = Math.max(to, value);
    }
  }
  return to - from > 0.001 ? { from, to } : null;
}

/**
 * A bay or bow window standing out from its room, as the shell's boxes and
 * fills: the floor under it, the low wall under the glass, a frame post at
 * every facet joint with rails and glass between them, a sill and a seat board,
 * and a small roof over the head. The wall it stands in is cut by `holesFor`
 * as for any window; only the joinery moves out onto the bay's outline.
 */
export function bayShellPieces(
  room: PresetRoom,
  floorY: number,
): { boxes: ShellBox[]; fills: ShellFill[] } {
  const boxes: ShellBox[] = [];
  const fills: ShellFill[] = [];
  if (isOpenSpace(room.spaceType)) return { boxes, fills };
  for (const opening of room.openings ?? []) {
    if (!isBayOpening(opening)) continue;
    const outline = bayLocalOutline(opening);
    if (outline.length < 3) continue;
    const { toPlan, alongDeg } = bayFrame(room, opening);
    const ceiling = room.ceilingM;
    const sill = Math.min(Math.max(0, opening.sillMm ?? 0) / 1000, ceiling);
    const top = Math.min(
      sill + Math.max(300, opening.heightMm) / 1000,
      ceiling,
    );
    if (top - sill <= 0.05) continue;

    /** A box centred on a plan point, `length` along a heading, `depth` across. */
    const piece = (
      centre: PlanPoint,
      length: number,
      depth: number,
      deg: number,
    ) => {
      const turn = ((deg % 180) + 180) % 180;
      if (turn < 0.01 || turn > 179.99)
        return { x: mm(centre.x - length / 2), z: mm(centre.y - depth / 2), w: mm(length), d: mm(depth) };
      if (Math.abs(turn - 90) < 0.01)
        return { x: mm(centre.x - depth / 2), z: mm(centre.y - length / 2), w: mm(depth), d: mm(length) };
      return {
        x: mm(centre.x - length / 2),
        z: mm(centre.y - depth / 2),
        w: mm(length),
        d: mm(depth),
        rotY: mm(deg),
      };
    };
    const fill = (
      kind: ShellFillKind,
      centre: PlanPoint,
      length: number,
      depth: number,
      deg: number,
      y: number,
      h: number,
    ) => {
      if (length <= 0.001 || h <= 0.001) return;
      fills.push({
        kind,
        category: "window",
        ...piece(centre, length, depth, deg),
        y: mm(floorY + y),
        h: mm(h),
      });
    };
    const box = (
      kind: ShellBoxKind,
      centre: PlanPoint,
      length: number,
      depth: number,
      deg: number,
      y: number,
      h: number,
    ) => {
      if (length <= 0.001 || h <= 0.001) return;
      boxes.push({
        kind,
        ...piece(centre, length, depth, deg),
        y: mm(y),
        h: mm(h),
      });
    };

    // Facets: the low wall, rails, glass and the sill under it.
    for (let i = 0; i < outline.length - 1; i += 1) {
      const a = toPlan(outline[i]);
      const b = toPlan(outline[i + 1]);
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      if (length <= 0.001) continue;
      const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (sill > 0.001) box("wall", mid, length, BAY_RISER_M, deg, floorY, sill);
      fill("sill", mid, length, BAY_RISER_M + 0.06, deg, Math.max(0, sill - 0.03), 0.03);
      fill("frame", mid, length, FRAME_M, deg, sill, FRAME_M);
      fill("frame", mid, length, FRAME_M, deg, top - FRAME_M, FRAME_M);
      fill(
        "glass",
        mid,
        Math.max(0.001, length - FRAME_M),
        PANE_M,
        deg,
        sill + FRAME_M,
        top - sill - 2 * FRAME_M,
      );
    }
    // A post at every joint, the two ends against the wall included.
    for (const point of outline) {
      fill("frame", toPlan(point), FRAME_M, FRAME_M, alongDeg, sill, top - sill);
    }

    // Floor, seat board and roof, in strips out from the wall.
    const depth = Math.max(...outline.map((point) => point.n));
    const step = depth / BAY_STRIPS;
    for (let k = 0; k < BAY_STRIPS; k += 1) {
      const n = (k + 0.5) * step;
      const span = bayWidthAt(outline, n);
      if (!span) continue;
      const centre = toPlan({ s: (span.from + span.to) / 2, n });
      const width = span.to - span.from;
      box("slab", centre, width, step, alongDeg, floorY - SLAB_M, SLAB_M);
      boxes[boxes.length - 1].spaceType = room.spaceType;
      if (sill > 0.05)
        fill("sill", centre, width, step, alongDeg, sill, 0.025);
      box("lintel", centre, width + 0.04, step, alongDeg, floorY + top, BAY_ROOF_M);
    }
  }
  return { boxes, fills };
}

export function buildPresetShell(
  document: PresetDocument,
  marketCode?: string | null,
): PresetShell {
  const market = wallsForMarket(document.marketCode ?? marketCode ?? "NG");
  const walls = document.walls ?? market.walls;
  const rooms = document.rooms ?? [];
  const partitions = document.partitions ?? [];
  const floors = Math.max(
    1,
    ...rooms.map((room) => (room.floor ?? 0) + 1),
    ...partitions.map((wall) => (wall.floor ?? 0) + 1),
  );
  const boxes: ShellBox[] = [];
  const fills: ShellFill[] = [];
  // What of each drawn wall a room wall already builds.
  const sharedSpans = partitionSharedSpans(rooms, partitions);

  // Storey height per floor: the tallest ceiling drawn on it.
  const floorTops: number[] = [];
  let running = 0;
  for (let floor = 0; floor < floors; floor += 1) {
    const onFloor = rooms.filter((room) => (room.floor ?? 0) === floor);
    const ceiling = Math.max(2.4, ...onFloor.map((room) => room.ceilingM));
    floorTops.push(running);
    running += ceiling;
  }

  for (let floor = 0; floor < floors; floor += 1) {
    const onFloor = rooms.filter((room) => (room.floor ?? 0) === floor);
    const base = floorTops[floor];
    for (const wall of partitions) {
      if ((wall.floor ?? 0) !== floor) continue;
      boxes.push(
        ...partitionWallBoxes(
          document,
          wall,
          base,
          walls,
          fills,
          market.marketCode,
          sharedSpans.get(wall.id) ?? [],
        ),
      );
    }
    if (onFloor.length === 0) continue;
    const square: PresetRoom[] = [];
    for (const room of onFloor) {
      if (roomRotationDeg(room) !== 0) {
        boxes.push(...rotatedRoomBoxes(room, base, walls, fills));
        continue;
      }
      square.push(room);
      boxes.push({
        kind: "slab",
        x: mm(room.x),
        z: mm(room.y),
        y: mm(base - SLAB_M),
        w: mm(room.w),
        d: mm(room.h),
        h: SLAB_M,
        spaceType: room.spaceType,
      });
    }
    boxes.push(...wallBoxes(square, base, walls, fills));
    for (const room of onFloor) {
      const bay = bayShellPieces(room, base);
      boxes.push(...bay.boxes);
      fills.push(...bay.fills);
    }
    const solids = square.filter((room) => !isOpenSpace(room.spaceType));
    for (const room of square) {
      if (isOpenSpace(room.spaceType)) {
        boxes.push(...outdoorBoxes(room, solids, base, floor === 0));
      }
    }
  }

  const measures = measuresOf(document);
  const placed =
    rooms.reduce((total, room) => total + (room.openings?.length ?? 0), 0) +
    partitions.reduce((total, wall) => total + (wall.openings?.length ?? 0), 0);
  const counted = rooms.reduce(
    (total, room) =>
      total + Math.max(0, room.doors ?? 0) + Math.max(0, room.windows ?? 0),
    0,
  );
  const heightM =
    floorTops[floors - 1] +
    Math.max(2.4, ...rooms.map((room) => room.ceilingM));

  return {
    boxes,
    fills,
    summary: {
      rooms: rooms.length,
      floors,
      openings: placed,
      unplacedOpenings: Math.max(0, counted - placed),
      floorAreaM2: measures.floorAreaM2,
      externalThicknessMm: walls.externalThicknessMm,
      internalThicknessMm: walls.internalThicknessMm,
      ceilingM: Math.max(2.4, ...rooms.map((room) => room.ceilingM)),
      thicknessVerified: market.verified,
      marketCode: market.marketCode,
    },
    bounds: {
      widthM: measures.widthM,
      depthM: measures.depthM,
      heightM: mm(heightM),
    },
  };
}
