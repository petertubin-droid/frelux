/**
 * The roof a plan makes, generated from the plan itself.
 *
 * Four stages, in the order the roof is drawn:
 *
 * 1. Footprint. The top floor's rooms are merged into one outline and grown by
 *    the eaves overhang, so a party wall inside the plan never shows up in the
 *    roof and a turned room is measured by its true corners.
 * 2. Geometry. Every roof face is the plane of one eaves edge, rising at the
 *    chosen pitch. Which plane governs a point is decided by the nearest
 *    visible eaves edge, which is what a straight skeleton finds: the creases
 *    where two planes meet are the ridges, hips and valleys, and at an internal
 *    corner the two planes meet in a valley rather than a rounded dip.
 * 3. The faces, creases and the vertical infill under a gable or a mono-pitch
 *    are handed to the 3D shell and to the 2D roof plan as the same numbers.
 * 4. Quantities come from the geometry: true sloped area, ridge and hip caps,
 *    valley gutters, the eaves run for fascia and gutter, and the rafter and
 *    purlin lengths behind them.
 *
 * Every rule is stated in `assumptions` and every figure is a length in metres
 * or an area in square metres. Nothing is guessed: a plan the engine cannot
 * roof comes back with an error instead of a shape.
 */

import { roomCorners, type PresetRoom } from "./preset-document";
import {
  boundaryEdges,
  decomposeRegion,
  distanceToSegment,
  expandRings,
  ringArea,
  ringPerimeter,
  unionOfRings,
  type BoundaryEdge,
  type Pt,
  type Region,
  type Ring,
} from "./polygon-kernel";

export type ParamRoofStyle = "hip" | "gable" | "mono" | "flat";

export type RoofMaterialKey =
  "longspan-045" | "longspan-055" | "stone-coated" | "concrete-slab";

export interface RoofSettings {
  style: ParamRoofStyle;
  /** Degrees from horizontal, 10 to 45. */
  pitchDeg: number;
  /** Eaves overhang, millimetres, 0 to 1,200. */
  overhangMm: number;
  material: RoofMaterialKey;
}

export const DEFAULT_ROOF_SETTINGS: RoofSettings = {
  style: "hip",
  pitchDeg: 25,
  overhangMm: 750,
  material: "longspan-045",
};

export const ROOF_PITCH_RANGE = { min: 10, max: 45 } as const;
export const ROOF_OVERHANG_RANGE = { min: 0, max: 1200 } as const;

export const ROOF_STYLE_OPTIONS: readonly {
  key: ParamRoofStyle;
  label: string;
  does: string;
}[] = [
  {
    key: "hip",
    label: "Hip roof",
    does: "Every side slopes. Ridges and hips, no vertical ends.",
  },
  {
    key: "gable",
    label: "Gable roof",
    does: "Two long slopes with a wall filling each end.",
  },
  {
    key: "mono",
    label: "Mono-pitch",
    does: "One plane falling from the high side to the eave.",
  },
  {
    key: "flat",
    label: "Flat / parapet",
    does: "A level deck with a parapet around it.",
  },
];

export const ROOF_MATERIAL_OPTIONS: readonly {
  key: RoofMaterialKey;
  label: string;
  /**
   * Effective coverage of one sheet or tile in square metres, the overlap
   * already taken off: a 0.9 m sheet covers 0.762 m over 3.6 m.
   */
  coverageM2: number | null;
}[] = [
  {
    key: "longspan-045",
    label: "Longspan aluminium 0.45 mm",
    coverageM2: 2.74,
  },
  {
    key: "longspan-055",
    label: "Longspan aluminium 0.55 mm",
    coverageM2: 2.74,
  },
  {
    key: "stone-coated",
    label: "Stone-coated steel tiles",
    coverageM2: 0.44,
  },
  { key: "concrete-slab", label: "Concrete slab", coverageM2: null },
];

export interface RoofPiece {
  /** The piece in plan. */
  ring: Ring;
  /** Height above the eaves at each corner of `ring`, metres. */
  heights: number[];
}

export interface RoofFace {
  /** The eaves edge this face rises from, by index into `eaves`. */
  edge: number;
  /** The face in plan, as convex pieces that tile it exactly. */
  pieces: RoofPiece[];
  /** Plan area of the face, m². */
  planAreaM2: number;
  /** True sloped area, m²: plan area divided by the cosine of the pitch. */
  slopedAreaM2: number;
  /** Height above the eaves at the highest point of this face, metres. */
  riseM: number;
}

export interface RoofCrease {
  kind: "ridge" | "hip" | "valley";
  a: Pt;
  b: Pt;
  /** Height above the eaves at each end, metres. */
  za: number;
  zb: number;
  /** Length along the roof surface, metres. */
  lengthM: number;
}

export interface RoofEave {
  a: Pt;
  b: Pt;
  lengthM: number;
  /** Which way the water runs off this edge, as a unit vector in plan. */
  outX: number;
  outY: number;
}

export interface RoofInfill {
  /** The line along the eave this face stands on, as a closed plan ring. */
  plan: Ring;
  /** Height above the eaves at each point of `plan`, matching it. */
  heights: number[];
  /** The face's own area, m²: its length times its height profile. */
  areaM2: number;
  kind: "gable" | "mono-high";
}

export interface ParametricRoof {
  ok: boolean;
  errors: string[];
  warnings: string[];
  assumptions: string[];
  settings: RoofSettings;
  /** The eaves outline the roof covers, overhang included. */
  outline: Region | null;
  faces: RoofFace[];
  creases: RoofCrease[];
  eaves: RoofEave[];
  infills: RoofInfill[];
  /** Highest point of the roof above the eaves, metres. */
  riseM: number;
  /** Plan area under the roof, m². */
  planAreaM2: number;
  /** True sloped area, m². */
  slopedAreaM2: number;
  ridgeLengthM: number;
  hipLengthM: number;
  valleyLengthM: number;
  eavesPerimeterM: number;
  /** The outer wall line under the roof, before the overhang, m. */
  wallPerimeterM: number;
  /** Floors the roof sits on: the top one only. */
  topFloor: number;
  roomsOnTopFloor: number;
}

const clean = (v: number) => Math.round(v * 1e6) / 1e6;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** The settings, made safe: an unknown style falls back, numbers are clamped. */
/** What a drawing may hold: the four styles, or "none" for a roof left off. */
export interface StoredRoofSettings {
  style?: RoofSettings["style"] | "none";
  pitchDeg?: number;
  overhangMm?: number;
  material?: string;
}

export function roofSettingsOf(
  raw: StoredRoofSettings | undefined,
): RoofSettings {
  const style = ROOF_STYLE_OPTIONS.some((option) => option.key === raw?.style)
    ? (raw?.style as RoofSettings["style"])
    : DEFAULT_ROOF_SETTINGS.style;
  const pitch = Number(raw?.pitchDeg);
  const overhang = Number(raw?.overhangMm);
  const material = ROOF_MATERIAL_OPTIONS.some(
    (option) => option.key === raw?.material,
  )
    ? (raw as RoofSettings).material
    : DEFAULT_ROOF_SETTINGS.material;
  return {
    style,
    pitchDeg: Number.isFinite(pitch)
      ? Math.min(ROOF_PITCH_RANGE.max, Math.max(ROOF_PITCH_RANGE.min, pitch))
      : DEFAULT_ROOF_SETTINGS.pitchDeg,
    overhangMm: Number.isFinite(overhang)
      ? Math.min(
          ROOF_OVERHANG_RANGE.max,
          Math.max(ROOF_OVERHANG_RANGE.min, overhang),
        )
      : DEFAULT_ROOF_SETTINGS.overhangMm,
    material,
  };
}

/** Open-air spaces the roof does not reach. A veranda stays covered. */
const OPEN_AIR = new Set<string>(["balcony", "terrace"]);

const isRoofed = (room: PresetRoom) => !OPEN_AIR.has(room.spaceType ?? "");

/**
 * Stage 1: the top floor's rooms as rings, and the floor they are on. A plan
 * with no indoor room on its top floor falls back to the floor below, so a
 * first floor that is all terrace still gets the roof over the house.
 */
export function topFloorRooms(rooms: PresetRoom[]): {
  rooms: PresetRoom[];
  floor: number;
} {
  const indoor = rooms.filter(isRoofed);
  const source = indoor.length > 0 ? indoor : rooms;
  if (source.length === 0) return { rooms: [], floor: 0 };
  const floor = Math.max(...source.map((room) => room.floor ?? 0));
  const onFloor = source.filter((room) => (room.floor ?? 0) === floor);
  return {
    rooms: onFloor.length > 0 ? onFloor : source,
    floor,
  };
}

/** Stage 1: the merged, overhang-grown outline the roof covers. */
export function roofOutline(
  rooms: PresetRoom[],
  overhangMm: number,
): { outline: Region | null; floor: number; count: number } {
  const top = topFloorRooms(rooms);
  const rings = top.rooms.map((room) =>
    roomCorners(room).map((p) => ({ x: clean(p.x), y: clean(p.y) })),
  );
  if (rings.length === 0) return { outline: null, floor: top.floor, count: 0 };
  const overhang = Math.max(0, overhangMm) / 1000;
  const outline =
    overhang > 0 ? expandRings(rings, overhang) : unionOfRings(rings);
  return { outline, floor: top.floor, count: top.rooms.length };
}

interface Plane {
  edge: number;
  /** Signed distance from the edge's line, positive into the material. */
  at: (p: Pt) => number;
}

interface Piece {
  ring: Ring;
  plane: number;
}

const SLOPING = (edge: BoundaryEdge, style: ParamRoofStyle, axis: Pt) => {
  if (style === "hip") return true;
  if (style !== "gable") return false;
  // A gable roof slopes from the edges parallel to its ridge; the ends are
  // vertical walls, not slopes.
  const dx = edge.b.x - edge.a.x;
  const dy = edge.b.y - edge.a.y;
  const length = Math.hypot(dx, dy) || 1;
  return Math.abs((dx / length) * axis.x + (dy / length) * axis.y) >= 0.5;
};

/** The direction of the longest boundary edge: the ridge axis of a gable. */
function ridgeAxis(edges: BoundaryEdge[]): Pt {
  const longest = [...edges].sort((a, b) => b.length - a.length)[0];
  const dx = longest.b.x - longest.a.x;
  const dy = longest.b.y - longest.a.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: dx / length, y: dy / length };
}

/**
 * Stage 2: the roof surface. Each piece of the plan is given the plane of the
 * eaves edge nearest to it, and the pieces are refined until every piece has one
 * plane, so the creases between them are exact.
 */
export function buildParametricRoof(
  rooms: PresetRoom[],
  rawSettings: Partial<RoofSettings> | undefined,
): ParametricRoof {
  const settings = roofSettingsOf(rawSettings);
  const errors: string[] = [];
  const warnings: string[] = [];
  const assumptions: string[] = [];

  const { outline, floor, count } = roofOutline(rooms, settings.overhangMm);
  const base: ParametricRoof = {
    ok: false,
    errors,
    warnings,
    assumptions,
    settings,
    outline,
    faces: [],
    creases: [],
    eaves: [],
    infills: [],
    riseM: 0,
    planAreaM2: 0,
    slopedAreaM2: 0,
    ridgeLengthM: 0,
    hipLengthM: 0,
    valleyLengthM: 0,
    eavesPerimeterM: 0,
    wallPerimeterM: 0,
    topFloor: floor,
    roomsOnTopFloor: count,
  };

  if (count === 0) {
    errors.push("Add a room on the top floor and the roof follows it.");
    return base;
  }
  if (!outline) {
    errors.push(
      "The top floor's rooms do not make an outline, so there is nothing to roof.",
    );
    return base;
  }

  const edges = boundaryEdges(outline);
  if (edges.length < 3) {
    errors.push("The roof outline needs at least three edges.");
    return base;
  }

  const pitch = rad(settings.pitchDeg);
  const slope = Math.tan(pitch);
  const planAreaM2 = Math.abs(
    ringArea(outline.outer) -
      outline.holes.reduce((sum, hole) => sum + Math.abs(ringArea(hole)), 0),
  );
  const eavesPerimeterM =
    ringPerimeter(outline.outer) +
    outline.holes.reduce((sum, hole) => sum + ringPerimeter(hole), 0);
  // The wall line under the roof, which carries the wall plate. It is the same
  // rooms before the overhang grows them.
  const wallOutline = roofOutline(rooms, 0).outline;
  const wallPerimeterM = wallOutline
    ? ringPerimeter(wallOutline.outer) +
      wallOutline.holes.reduce((sum, hole) => sum + ringPerimeter(hole), 0)
    : 0;

  assumptions.push(
    `Pitch ${settings.pitchDeg}° and an eaves overhang of ${settings.overhangMm} mm on every side, measured square to the wall.`,
    "The roof covers the top floor's rooms only, merged into one outline; a balcony or terrace is left open to the sky.",
    "Every face rises at the same pitch, so its true area is its plan area divided by the cosine of the pitch.",
    "Quantities are geometry, not a structural design: rafter and purlin sizes, truss spacing and fixings are a separate calculation.",
  );

  if (settings.style === "flat") {
    warnings.push(
      "A flat roof has no slopes or creases: the deck area is the plan area, and the parapet runs the outline's perimeter.",
    );
    return {
      ...base,
      ok: true,
      planAreaM2: clean(planAreaM2),
      slopedAreaM2: clean(planAreaM2),
      eavesPerimeterM: clean(eavesPerimeterM),
      wallPerimeterM: clean(wallPerimeterM),
    };
  }

  // ---- the planes -------------------------------------------------------
  const axis = ridgeAxis(edges);
  const sloping = edges
    .map((edge, index) => ({ edge, index }))
    .filter(({ edge }) => SLOPING(edge, settings.style, axis));

  let planes: Plane[] = [];
  let highEdge: BoundaryEdge | null = null;
  let maxFromHigh = 0;

  if (settings.style === "mono") {
    // One plane falling from the longest edge to the far side.
    highEdge = edges[sloping.length > 0 ? sloping[0].index : 0] ?? edges[0];
    const normal = { x: highEdge.nx, y: highEdge.ny };
    const fromHigh = (p: Pt) =>
      (p.x - highEdge!.a.x) * normal.x + (p.y - highEdge!.a.y) * normal.y;
    maxFromHigh = Math.max(
      ...outline.outer.map((p) => fromHigh(p)),
      ...outline.holes.flatMap((hole) => hole.map((p) => fromHigh(p))),
      0,
    );
    planes = [
      {
        edge: sloping.length > 0 ? sloping[0].index : 0,
        at: (p) => Math.max(0, maxFromHigh - fromHigh(p)),
      },
    ];
  } else {
    planes = sloping.map(({ edge, index }) => ({
      edge: index,
      at: (p: Pt) => (p.x - edge.a.x) * edge.nx + (p.y - edge.a.y) * edge.ny,
    }));
  }

  if (planes.length === 0) {
    errors.push("No eaves edge could carry a slope for this roof style.");
    return base;
  }

  const slopingEdges = planes.map((plane) => edges[plane.edge]);
  /**
   * Which plane governs a point, and its height above the eaves.
   *
   * The plane is the one whose eaves edge is nearest to the point, which is what
   * a straight skeleton finds: two edges equidistant from the point meet in a
   * crease. Over a convex corner the two planes meet in a hip and the lower one
   * wins; over an internal corner they meet in a valley, and the planes are
   * carried past the corner, which is why a valley is a straight line rather
   * than a rounded dip. Only sloping edges count, so a gable end and a mono
   * high side are walls, not slopes.
   */
  const classify = (p: Pt): { plane: number; height: number } => {
    const distances = slopingEdges.map(
      (edge) => distanceToSegment(p, edge.a, edge.b).distance,
    );
    const nearest = Math.min(...distances);
    const tied = distances
      .map((distance, index) => ({ distance, index }))
      .filter((entry) => entry.distance <= nearest + 1e-6)
      .map((entry) => entry.index);

    if (tied.length === 1) {
      const value = Math.max(0, planes[tied[0]].at(p));
      return { plane: tied[0], height: slope * value };
    }

    // Two features are equally near: a corner, or two parallel eaves (a ridge).
    const values = tied.map((index) => planes[index].at(p));
    let reflex = false;
    for (let a = 0; a < tied.length && !reflex; a += 1) {
      for (let b = a + 1; b < tied.length; b += 1) {
        const first = slopingEdges[tied[a]];
        const second = slopingEdges[tied[b]];
        const shared = [
          { v: first.b, out: second.a, back: first.a },
          { v: second.b, out: first.a, back: second.a },
        ].find(
          (candidate) =>
            Math.abs(candidate.v.x - candidate.out.x) < 1e-9 &&
            Math.abs(candidate.v.y - candidate.out.y) < 1e-9,
        );
        if (!shared) continue;
        const inDir = {
          x: shared.v.x - shared.back.x,
          y: shared.v.y - shared.back.y,
        };
        const outDir = {
          x: second.b.x - second.a.x,
          y: second.b.y - second.a.y,
        };
        const cross = inDir.x * outDir.y - inDir.y * outDir.x;
        // A left turn is a convex corner; a right turn is an internal one.
        if (cross < 0) reflex = true;
      }
    }

    let chosen = tied[0];
    tied.forEach((index, position) => {
      const value = values[position];
      const current = planes[chosen].at(p);
      if (reflex ? value > current : value < current) chosen = index;
    });
    return { plane: chosen, height: slope * Math.max(0, planes[chosen].at(p)) };
  };

  // ---- refine the plan into single-plane pieces -------------------------
  //
  // Every crease is where two planes are equally far, so splitting the plan on
  // all of those lines first leaves pieces that only need a check, not a search.
  let cells = decomposeRegion(outline);
  const areaOf = (ring: Ring) =>
    ring.length >= 3 ? Math.abs(ringArea(ring)) : 0;
  const boundsOf = (ring: Ring) => {
    const xs = ring.map((p) => p.x);
    const ys = ring.map((p) => p.y);
    return {
      x0: Math.min(...xs),
      x1: Math.max(...xs),
      y0: Math.min(...ys),
      y1: Math.max(...ys),
    };
  };
  for (let i = 0; i < planes.length; i += 1) {
    for (let j = i + 1; j < planes.length; j += 1) {
      const side = (p: Pt) => planes[i].at(p) - planes[j].at(p);
      const next: Ring[] = [];
      for (const cell of cells) {
        const a = clip(cell, side);
        const b = clip(cell, (p) => -side(p));
        if (areaOf(a) > 1e-6) next.push(a);
        if (areaOf(b) > 1e-6) next.push(b);
      }
      cells = next;
    }
  }
  const seeds = cells;
  const pieces: Piece[] = [];
  const MAX_DEPTH = 16;

  const refine = (ring: Ring, depth: number): void => {
    if (ring.length < 3) return;
    const area = Math.abs(ringArea(ring));
    if (area < 1e-7) return;
    const samples = [...ring, centroidOf(ring)];
    const labels = samples.map((p) => classify(p).plane);
    const uniform = labels.every((label) => label === labels[0]);
    if (uniform) {
      pieces.push({ ring: snapRing(ring), plane: labels[0] });
      return;
    }
    if (depth >= MAX_DEPTH) {
      // Keep the piece with the plane at its centre rather than dropping area.
      pieces.push({
        ring: snapRing(ring),
        plane: classify(centroidOf(ring)).plane,
      });
      warnings.push(
        "Part of the roof outline is too intricate to split exactly; that piece is roofed from its nearest edge.",
      );
      return;
    }
    // Split on the line where the two disagreeing planes are equally far, which
    // is the crease between them.
    const first = labels[0];
    const otherIndex = labels.findIndex((label) => label !== first);
    if (otherIndex < 0) {
      pieces.push({ ring, plane: first });
      return;
    }
    const other = labels[otherIndex];
    const side = (p: Pt) => planes[first].at(p) - planes[other].at(p);
    const left = clip(ring, (p) => side(p));
    const right = clip(ring, (p) => -side(p));
    const leftArea = left.length >= 3 ? Math.abs(ringArea(left)) : 0;
    const rightArea = right.length >= 3 ? Math.abs(ringArea(right)) : 0;
    if (leftArea < 1e-5 || rightArea < 1e-5) {
      // The crease only shaves a sliver off this piece, so the piece belongs to
      // the plane at its own centre. The sliver keeps the other plane and is
      // smaller than a square centimetre.
      pieces.push({
        ring: snapRing(ring),
        plane: classify(centroidOf(ring)).plane,
      });
      return;
    }
    refine(left, depth + 1);
    refine(right, depth + 1);
  };

  for (const seed of seeds) refine(seed, 0);

  if (pieces.length === 0) {
    errors.push("The roof outline could not be split into faces.");
    return base;
  }

  // ---- faces, creases, infills -----------------------------------------
  const byPlane = new Map<number, Piece[]>();
  for (const piece of pieces) {
    const list = byPlane.get(piece.plane) ?? [];
    list.push(piece);
    byPlane.set(piece.plane, list);
  }
  const cos = Math.cos(pitch);
  const faces: RoofFace[] = [...byPlane.entries()].map(
    ([planeIndex, group]) => {
      const planArea = group.reduce(
        (sum, piece) => sum + Math.abs(ringArea(piece.ring)),
        0,
      );
      // A face can hold thousands of pieces on a complex plan, so the highest
      // point is folded out rather than spread into Math.max.
      let rise = 0;
      for (const piece of group) {
        for (const point of piece.ring) {
          const value = planes[planeIndex].at(point);
          if (value > rise) rise = value;
        }
      }
      return {
        edge: planes[planeIndex].edge,
        pieces: group.map((piece) => ({
          ring: piece.ring,
          heights: piece.ring.map((p) =>
            clean(slope * Math.max(0, planes[planeIndex].at(p))),
          ),
        })),
        planAreaM2: clean(planArea),
        slopedAreaM2: clean(planArea / cos),
        riseM: clean(slope * rise),
      };
    },
  );

  const creases = mergeCreases(creasesOf(pieces, planes, slope));
  const ridgeLengthM = creases
    .filter((crease) => crease.kind === "ridge")
    .reduce((sum, crease) => sum + crease.lengthM, 0);
  const hipLengthM = creases
    .filter((crease) => crease.kind === "hip")
    .reduce((sum, crease) => sum + crease.lengthM, 0);
  const valleyLengthM = creases
    .filter((crease) => crease.kind === "valley")
    .reduce((sum, crease) => sum + crease.lengthM, 0);

  const eaves: RoofEave[] = edges.map((edge) => ({
    a: edge.a,
    b: edge.b,
    lengthM: clean(edge.length),
    outX: clean(-edge.nx),
    outY: clean(-edge.ny),
  }));

  const infills = infillsOf(outline, edges, classify, settings.style, highEdge);

  const slopedAreaM2 = faces.reduce((sum, face) => sum + face.slopedAreaM2, 0);
  const riseM = faces.reduce(
    (top, face) => (face.riseM > top ? face.riseM : top),
    0,
  );

  if (settings.style === "gable" && settings.overhangMm === 0) {
    warnings.push(
      "A gable roof with no overhang leaves the gable walls flush with the roof edge; a 600 to 750 mm overhang is usual in Nigeria for the gutter and the shade.",
    );
  }
  if (valleyLengthM > 0) {
    assumptions.push(
      `The plan has ${valleyLengthM.toFixed(2)} m of valley, which needs valley gutter and a water check: it is where a roof leaks first.`,
    );
  }

  return {
    ...base,
    ok: true,
    faces,
    creases,
    eaves,
    infills,
    riseM: clean(riseM),
    planAreaM2: clean(planAreaM2),
    slopedAreaM2: clean(slopedAreaM2),
    ridgeLengthM: clean(ridgeLengthM),
    hipLengthM: clean(hipLengthM),
    valleyLengthM: clean(valleyLengthM),
    eavesPerimeterM: clean(eavesPerimeterM),
    wallPerimeterM: clean(wallPerimeterM),
  };
}

/** Round a piece's corners to 0.1 mm so shared creases match exactly. */
function snapRing(ring: Ring): Ring {
  const out: Ring = [];
  for (const p of ring) {
    const q = {
      x: Math.round(p.x * 1e4) / 1e4,
      y: Math.round(p.y * 1e4) / 1e4,
    };
    const last = out[out.length - 1];
    if (!last || Math.abs(last.x - q.x) > 1e-9 || Math.abs(last.y - q.y) > 1e-9)
      out.push(q);
  }
  if (
    out.length > 1 &&
    Math.abs(out[0].x - out[out.length - 1].x) < 1e-9 &&
    Math.abs(out[0].y - out[out.length - 1].y) < 1e-9
  )
    out.pop();
  return out;
}

function centroidOf(ring: Ring): Pt {
  const sum = ring.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), {
    x: 0,
    y: 0,
  });
  return { x: sum.x / ring.length, y: sum.y / ring.length };
}

/** Keep the part of a convex ring where `side(p) <= 0`. */
function clip(ring: Ring, side: (p: Pt) => number): Ring {
  const out: Ring = [];
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const da = side(a);
    const db = side(b);
    if (da <= 1e-9) out.push(a);
    if (da <= 1e-9 !== db <= 1e-9) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

const pointKey = (p: Pt) => `${Math.round(p.x * 1e6)}:${Math.round(p.y * 1e6)}`;
const edgeKey = (a: Pt, b: Pt) => {
  const ka = pointKey(a);
  const kb = pointKey(b);
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
};

const samePoint = (a: Pt, b: Pt) =>
  Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;

/**
 * Join the pieces of one crease into a single line.
 *
 * The plan is split on every bisector, so a straight ridge arrives as several
 * collinear segments. A drawing wants one line, a take-off wants one length,
 * and a count of ridges wants one ridge, so they are joined here.
 */
export function mergeCreases(creases: RoofCrease[]): RoofCrease[] {
  let working = [...creases];
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < working.length && !merged; i += 1) {
      for (let j = i + 1; j < working.length && !merged; j += 1) {
        const first = working[i];
        const second = working[j];
        if (first.kind !== second.kind) continue;
        // They must share an end and continue in the same direction.
        const joins: [Pt, Pt, Pt, Pt][] = [];
        if (samePoint(first.b, second.a))
          joins.push([first.a, first.b, second.a, second.b]);
        else if (samePoint(first.b, second.b))
          joins.push([first.a, first.b, second.b, second.a]);
        else if (samePoint(first.a, second.a))
          joins.push([first.b, first.a, second.a, second.b]);
        else if (samePoint(first.a, second.b))
          joins.push([first.b, first.a, second.b, second.a]);
        if (joins.length === 0) continue;
        const [start, joint, , end] = joins[0];
        const inDir = { x: joint.x - start.x, y: joint.y - start.y };
        const outDir = { x: end.x - joint.x, y: end.y - joint.y };
        const cross = inDir.x * outDir.y - inDir.y * outDir.x;
        const dot = inDir.x * outDir.x + inDir.y * outDir.y;
        if (dot <= 0) continue; // a doubling back, not a continuation
        if (
          Math.abs(cross) >
          1e-6 *
            Math.max(
              1,
              Math.hypot(inDir.x, inDir.y) * Math.hypot(outDir.x, outDir.y),
            )
        )
          continue;
        // The height at a point comes from whichever segment owns it.
        const heightAt = (point: Pt) =>
          samePoint(point, first.a)
            ? first.za
            : samePoint(point, first.b)
              ? first.zb
              : samePoint(point, second.a)
                ? second.za
                : second.zb;
        const za = heightAt(start);
        const zb = heightAt(end);
        working = [
          ...working.filter((_, index) => index !== i && index !== j),
          {
            kind: first.kind,
            a: start,
            b: end,
            za,
            zb,
            // A crease that rises and falls is longer than its chord, so the
            // two lengths are added rather than measured across the join.
            lengthM: clean(first.lengthM + second.lengthM),
          },
        ];
        merged = true;
      }
    }
  }
  return working;
}

/** The lines where two faces meet, named by what they do. */
function creasesOf(
  pieces: Piece[],
  planes: Plane[],
  slope: number,
): RoofCrease[] {
  const shared = new Map<string, { a: Pt; b: Pt; planes: Set<number> }>();
  for (const piece of pieces) {
    for (let i = 0; i < piece.ring.length; i += 1) {
      const a = piece.ring[i];
      const b = piece.ring[(i + 1) % piece.ring.length];
      if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-6) continue;
      const key = edgeKey(a, b);
      const entry = shared.get(key);
      if (entry) entry.planes.add(piece.plane);
      else shared.set(key, { a, b, planes: new Set([piece.plane]) });
    }
  }

  const creases: RoofCrease[] = [];
  for (const { a, b, planes: pair } of shared.values()) {
    if (pair.size < 2) continue;
    const [first, second] = [...pair];
    const za = slope * planes[first].at(a);
    const zb = slope * planes[first].at(b);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const planLength = Math.hypot(dx, dy);
    if (planLength < 1e-6) continue;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const nx = -dy / planLength;
    const ny = dx / planLength;
    const step = 0.01;
    const heightAtMid = slope * planes[first].at(mid);
    const left =
      slope * planes[first].at({ x: mid.x + nx * step, y: mid.y + ny * step });
    const right =
      slope * planes[second].at({ x: mid.x - nx * step, y: mid.y - ny * step });
    const convex = left <= heightAtMid + 1e-9 && right <= heightAtMid + 1e-9;
    const level = Math.abs(za - zb) < 1e-6;
    const kind = convex ? (level ? "ridge" : "hip") : "valley";
    creases.push({
      kind,
      a: { x: clean(a.x), y: clean(a.y) },
      b: { x: clean(b.x), y: clean(b.y) },
      za: clean(za),
      zb: clean(zb),
      lengthM: clean(Math.hypot(planLength, zb - za)),
    });
  }
  return creases;
}

/**
 * The vertical walls under the roof: a gable end, or the high side of a
 * mono-pitch. A hip roof has none, because every edge is an eave.
 */
function infillsOf(
  outline: Region,
  edges: BoundaryEdge[],
  classify: (p: Pt) => { plane: number; height: number },
  style: ParamRoofStyle,
  highEdge: BoundaryEdge | null,
): RoofInfill[] {
  const infills: RoofInfill[] = [];
  for (const edge of edges) {
    const heightA = classify(edge.a).height;
    const heightB = classify(edge.b).height;
    const mid = {
      x: (edge.a.x + edge.b.x) / 2,
      y: (edge.a.y + edge.b.y) / 2,
    };
    const heightMid = classify(mid).height;
    const raised = Math.max(heightA, heightB, heightMid) > 1e-6;
    if (!raised) continue;
    // Sample the roof line along the edge so a crease crossing it is followed.
    const steps = 8;
    const top: Pt[] = [];
    const heights: number[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const p = {
        x: edge.a.x + (edge.b.x - edge.a.x) * t,
        y: edge.a.y + (edge.b.y - edge.a.y) * t,
      };
      top.push(p);
      heights.push(clean(classify(p).height));
    }
    const plan: Ring = [edge.a, edge.b, ...[...top].reverse()].map((p) => ({
      x: clean(p.x),
      y: clean(p.y),
    }));
    const cornerHeights = [0, 0, ...[...heights].reverse()];
    const isHighEdge =
      style === "mono" &&
      highEdge !== null &&
      Math.abs(highEdge.a.x - edge.a.x) < 1e-9 &&
      Math.abs(highEdge.a.y - edge.a.y) < 1e-9 &&
      Math.abs(highEdge.b.x - edge.b.x) < 1e-9 &&
      Math.abs(highEdge.b.y - edge.b.y) < 1e-9;
    // A vertical face is its length times its height, so the area comes from
    // the profile along the eave rather than from the plan polygon.
    let areaM2 = 0;
    for (let i = 0; i + 1 < top.length; i += 1) {
      const run = Math.hypot(top[i + 1].x - top[i].x, top[i + 1].y - top[i].y);
      areaM2 += ((heights[i] + heights[i + 1]) / 2) * run;
    }
    infills.push({
      plan,
      heights: cornerHeights,
      areaM2: clean(areaM2),
      kind: isHighEdge ? "mono-high" : "gable",
    });
  }
  return infills;
}

/** Stage 4: the sheet or tile count for a sloped area, waste included. */
export function roofCoverage(
  slopedAreaM2: number,
  material: RoofMaterialKey,
  wastePercent = 10,
): { coverageM2: number | null; units: number | null; detail: string } {
  const option = ROOF_MATERIAL_OPTIONS.find((entry) => entry.key === material);
  if (!option || option.coverageM2 === null) {
    return {
      coverageM2: null,
      units: null,
      detail: "A concrete slab is measured by volume, not by sheet.",
    };
  }
  const withWaste = slopedAreaM2 * (1 + wastePercent / 100);
  return {
    coverageM2: option.coverageM2,
    units: Math.ceil(withWaste / option.coverageM2),
    detail: `${slopedAreaM2.toFixed(2)} m² of roof at ${wastePercent}% waste is ${withWaste.toFixed(2)} m², at ${option.coverageM2} m² a unit.`,
  };
}
