/**
 * The drawn plan as a solid shell.
 *
 * The studio draws rooms, walls and openings in two dimensions; this builds the
 * same plan as boxes so it can be looked at in three: floors as slabs, the
 * outer wall and the partitions at the market's own thicknesses, and a real gap
 * where every opening was placed, with the lintel above it.
 *
 * Everything here is derived from the document. Nothing is invented: the wall
 * thicknesses are the document's (or the market's verified methodology when the
 * document has none), the heights are each room's own ceiling, and the floors
 * stack at the storey height the drawing already states. The scene is built
 * headless and tested without WebGL, so the numbers a visitor reads in the
 * caption are the numbers the geometry was built from.
 */

import {
  DEFAULT_WALLS,
  measuresOf,
  type PresetDocument,
  type PresetRoom,
  type PresetWalls,
} from "./preset-document";
import { planWallSpecFor } from "./plan-wall-spec";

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
}

export interface PresetShell {
  boxes: ShellBox[];
  /** What the caption prints, all measured from the document. */
  summary: {
    rooms: number;
    floors: number;
    openings: number;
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
 * specified with; a market without one keeps the document's own figures and the
 * caption says the thickness is not verified for it, rather than presenting a
 * Nigerian wall as that market's.
 */
export function wallsForMarket(marketCode: string): {
  walls: PresetWalls;
  verified: boolean;
  marketCode: string;
} {
  const spec = planWallSpecFor(marketCode);
  if (!spec.external.verified) {
    return {
      walls: DEFAULT_WALLS,
      verified: false,
      marketCode: spec.marketCode,
    };
  }
  return {
    walls: {
      externalThicknessMm:
        spec.external.thicknessMm || DEFAULT_WALLS.externalThicknessMm,
      internalThicknessMm:
        spec.internal.thicknessMm || DEFAULT_WALLS.internalThicknessMm,
    },
    verified: true,
    marketCode: spec.marketCode,
  };
}

/** Slab thickness under every floor, metres. */
export const SLAB_M = 0.15;

/** Round to the millimetre so the geometry carries no float noise. */
const mm = (value: number) => Math.round(value * 1000) / 1000;

interface Interval {
  from: number;
  to: number;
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

/** Every opening on one room's wall, as an interval along that wall. */
function openingsOn(
  room: PresetRoom,
  wall: "north" | "south" | "east" | "west",
): { span: Interval; sillMm: number; topMm: number }[] {
  const groups = (room.openings ?? []).filter(
    (opening) => opening.wall === wall,
  );
  const lengthMm =
    (wall === "north" || wall === "south" ? room.w : room.h) * 1000;
  return groups.flatMap((group) => {
    const widthMm = Math.min(group.widthMm, Math.max(0, lengthMm - 10));
    const start = Math.min(
      Math.max(0, group.offsetMm),
      Math.max(0, lengthMm - widthMm),
    );
    const sillMm = Math.max(0, group.sillMm ?? 0);
    const topMm = sillMm + Math.max(300, group.heightMm);
    return [
      {
        span: { from: start / 1000, to: (start + widthMm) / 1000 },
        sillMm,
        topMm,
      },
    ];
  });
}

/** The edges of a room, in plan coordinates. */
function edgesOf(room: PresetRoom) {
  return {
    north: { at: room.y, from: room.x, to: room.x + room.w, vertical: false },
    south: {
      at: room.y + room.h,
      from: room.x,
      to: room.x + room.w,
      vertical: false,
    },
    west: { at: room.x, from: room.y, to: room.y + room.h, vertical: true },
    east: {
      at: room.x + room.w,
      from: room.y,
      to: room.y + room.h,
      vertical: true,
    },
  } as const;
}

/**
 * Wall runs for one floor.
 *
 * An edge shared by two rooms is a partition and is built once; an edge with no
 * room on its far side is an outer wall. Openings are cut out of the run, and
 * the strip above each opening is built as a lintel so the wall reads as a wall
 * with a hole in it rather than as a gap.
 */
function wallBoxes(
  rooms: PresetRoom[],
  floorY: number,
  walls: PresetWalls,
): ShellBox[] {
  const boxes: ShellBox[] = [];
  const externalM = walls.externalThicknessMm / 1000;
  const internalM = walls.internalThicknessMm / 1000;

  /** One run of wall between two coordinates, with its openings removed. */
  const emit = (
    vertical: boolean,
    at: number,
    from: number,
    to: number,
    thickness: number,
    height: number,
    holes: { span: Interval; sillMm: number; topMm: number }[],
  ) => {
    const full: Interval = { from, to };
    const spans = holes.map((hole) => hole.span);
    for (const piece of subtract([full], spans)) {
      boxes.push({
        kind: "wall",
        x: mm(vertical ? at - thickness / 2 : piece.from),
        z: mm(vertical ? piece.from : at - thickness / 2),
        y: mm(floorY),
        w: mm(vertical ? thickness : piece.to - piece.from),
        d: mm(vertical ? piece.to - piece.from : thickness),
        h: mm(height),
      });
    }
    // The strip above every opening, and below a window's sill.
    for (const hole of holes) {
      const width = hole.span.to - hole.span.from;
      if (width <= 0.001) continue;
      const top = Math.min(hole.topMm / 1000, height);
      if (top < height - 0.001) {
        boxes.push({
          kind: "lintel",
          x: mm(vertical ? at - thickness / 2 : hole.span.from),
          z: mm(vertical ? hole.span.from : at - thickness / 2),
          y: mm(floorY + top),
          w: mm(vertical ? thickness : width),
          d: mm(vertical ? width : thickness),
          h: mm(height - top),
        });
      }
      const sill = hole.sillMm / 1000;
      if (sill > 0.001) {
        boxes.push({
          kind: "wall",
          x: mm(vertical ? at - thickness / 2 : hole.span.from),
          z: mm(vertical ? hole.span.from : at - thickness / 2),
          y: mm(floorY),
          w: mm(vertical ? thickness : width),
          d: mm(vertical ? width : thickness),
          h: mm(Math.min(sill, height)),
        });
      }
    }
  };

  for (const room of rooms) {
    const height = room.ceilingM;
    const edges = edgesOf(room);
    for (const wall of ["north", "south", "east", "west"] as const) {
      const edge = edges[wall];
      const holes = openingsOn(room, wall);
      // The far side of this edge, which decides outer wall or partition.
      const across =
        wall === "north"
          ? { at: edge.at - 0.001, from: edge.from, to: edge.to }
          : wall === "south"
            ? { at: edge.at + 0.001, from: edge.from, to: edge.to }
            : wall === "west"
              ? { at: edge.at - 0.001, from: edge.from, to: edge.to }
              : { at: edge.at + 0.001, from: edge.from, to: edge.to };
      const neighbours = rooms.filter((other) => {
        if (other.id === room.id) return false;
        const otherEdges = edgesOf(other);
        return Object.values(otherEdges).some(
          (candidate) =>
            candidate.vertical === edge.vertical &&
            Math.abs(candidate.at - across.at) < 0.01 &&
            overlapOf(
              { from: candidate.from, to: candidate.to },
              { from: edge.from, to: edge.to },
            ) !== null,
        );
      });
      // A partition is emitted once, by the room on the near side of it.
      const isPartition = neighbours.length > 0;
      if (isPartition) {
        const outwardIsPositive = wall === "south" || wall === "east";
        if (outwardIsPositive) continue;
      }
      const thickness = isPartition ? internalM : externalM;
      // Only the stretch with no neighbour is an outer wall.
      const covered: Interval[] = neighbours.flatMap((other) => {
        const otherEdges = edgesOf(other);
        const match = Object.values(otherEdges).find(
          (candidate) =>
            candidate.vertical === edge.vertical &&
            Math.abs(candidate.at - across.at) < 0.01,
        );
        return match ? [{ from: match.from, to: match.to }] : [];
      });
      const runs = isPartition
        ? [
            overlapOf({ from: edge.from, to: edge.to }, covered[0]) ?? {
              from: edge.from,
              to: edge.to,
            },
          ]
        : subtract([{ from: edge.from, to: edge.to }], covered);
      for (const run of runs) {
        if (run.to - run.from <= 0.001) continue;
        emit(
          edge.vertical,
          edge.at,
          run.from,
          run.to,
          thickness,
          height,
          holes.filter((hole) => overlapOf(hole.span, run) !== null),
        );
      }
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
    for (const room of onFloor) {
      boxes.push({
        kind: "slab",
        x: mm(room.x),
        z: mm(room.y),
        y: mm(base - SLAB_M),
        w: mm(room.w),
        d: mm(room.h),
        h: SLAB_M,
      });
    }
    boxes.push(...wallBoxes(onFloor, base, walls));
  }

  const measures = measuresOf(document);
  const openings = rooms.reduce(
    (total, room) => total + (room.openings?.length ?? 0),
    0,
  );
  const heightM =
    floorTops[floors - 1] +
    Math.max(2.4, ...rooms.map((room) => room.ceilingM));

  return {
    boxes,
    summary: {
      rooms: rooms.length,
      floors,
      openings,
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
