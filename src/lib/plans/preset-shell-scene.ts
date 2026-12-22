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
  DEFAULT_WALLS,
  measuresOf,
  roomRotationDeg,
  type PresetDocument,
  type PresetRoom,
  type PresetWalls,
} from "./preset-document";
import { isOpenSpace } from "./plan-walls";
import { planWallSpecFor } from "./plan-wall-spec";
import type { SpaceType } from "@/lib/measurement/types";
import type { OpeningCategory } from "@/lib/estimation/openings";

export type ShellBoxKind = "slab" | "wall" | "lintel";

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
export type ShellFillKind = "glass" | "frame" | "door";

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
}

/**
 * The joinery for one opening, given along its wall run (from, to), from the
 * floor at y = sill to the head at y = top, centred in a wall of the given
 * thickness. `box` turns a run-relative piece into a placed box, so the same
 * frame serves straight lines and turned rooms.
 */
function joinery(
  category: OpeningCategory,
  from: number,
  to: number,
  sill: number,
  top: number,
  thickness: number,
  box: (
    kind: ShellFillKind,
    from: number,
    to: number,
    y: number,
    h: number,
    depth: number,
  ) => void,
) {
  const width = to - from;
  const height = top - sill;
  if (width <= 2 * FRAME_M + 0.01 || height <= FRAME_M + 0.01) return;
  const frameDepth = Math.min(thickness, 0.1);
  // Jambs, then the head; a window has a sill rail too, a door does not.
  box("frame", from, from + FRAME_M, sill, height, frameDepth);
  box("frame", to - FRAME_M, to, sill, height, frameDepth);
  box(
    "frame",
    from + FRAME_M,
    to - FRAME_M,
    top - FRAME_M,
    FRAME_M,
    frameDepth,
  );
  if (category === "window") {
    box("frame", from + FRAME_M, to - FRAME_M, sill, FRAME_M, frameDepth);
    box(
      "glass",
      from + FRAME_M,
      to - FRAME_M,
      sill + FRAME_M,
      height - 2 * FRAME_M,
      PANE_M,
    );
  } else {
    // The leaf stands closed in its frame, so the doorway reads as a door.
    box("door", from + FRAME_M, to - FRAME_M, sill, height - FRAME_M, LEAF_M);
  }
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
      category: opening.category,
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
      if (cut.sillM > 0.001) {
        const piece = edge.at(cut.from, cut.to);
        place("wall", piece.x, piece.z, piece.w, piece.d, floorY, cut.sillM);
      }
      {
        const vertical = edge.wall === "east" || edge.wall === "west";
        joinery(
          cut.category,
          cut.from,
          cut.to,
          cut.sillM,
          Math.min(cut.topM, ceiling),
          edge.thickness,
          (kind, from, to, y, h, depth) => {
            const piece = edge.at(from, to);
            // Centre the joinery in the wall's thickness.
            const inset = (edge.thickness - depth) / 2;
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
      // Only a solid room's openings cut a wall: a veranda has no wall of its
      // own for a hole to sit in.
      if (solid) {
        for (const hole of holes.get(wall) ?? []) {
          line.holes.push({
            span: {
              from: key(edge.from + hole.span.from),
              to: key(edge.from + hole.span.to),
            },
            sillM: hole.sillM,
            topM: hole.topM,
            category: hole.category,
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
      if (hole.sillM > 0.001)
        place(cut.from, cut.to, 0, Math.min(hole.sillM, height), "wall");
      joinery(
        hole.category,
        cut.from,
        cut.to,
        Math.min(hole.sillM, height),
        top,
        thickness,
        (kind, from, to, y, h, depth) => {
          if (to - from <= 0.001 || h <= 0.001) return;
          fills.push({
            kind,
            category: hole.category,
            x: mm(line.vertical ? line.at - depth / 2 : from),
            z: mm(line.vertical ? from : line.at - depth / 2),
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

/**
 * Build the shell for a drawing.
 *
 * Floors stack at the storey height the document states: each floor sits on the
 * one below at its own ceiling height, so a duplex's upper floor is above the
 * ground floor rather than beside it.
 */
export function buildPresetShell(
  document: PresetDocument,
  marketCode?: string | null,
): PresetShell {
  const market = wallsForMarket(document.marketCode ?? marketCode ?? "NG");
  const walls = document.walls ?? market.walls;
  const rooms = document.rooms ?? [];
  const floors = Math.max(1, ...rooms.map((room) => (room.floor ?? 0) + 1));
  const boxes: ShellBox[] = [];
  const fills: ShellFill[] = [];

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
    if (onFloor.length === 0) continue;
    const base = floorTops[floor];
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
  }

  const measures = measuresOf(document);
  const placed = rooms.reduce(
    (total, room) => total + (room.openings?.length ?? 0),
    0,
  );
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
