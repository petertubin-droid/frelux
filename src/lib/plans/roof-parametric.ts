/**
 * The roof a plan makes, generated from the plan itself.
 *
 * Four stages, in the order the roof is drawn:
 *
 * 1. Footprint. The top floor's rooms are merged into one outline and grown by
 *    the eaves overhang, so a party wall inside the plan never shows up in the
 *    roof and a turned room is measured by its true corners.
 * 2. Geometry. The roof is the straight skeleton of that outline: every eave
 *    moves inward at the pitch, and where two moving eaves meet they trace a
 *    crease. A convex corner gives a hip, an internal corner a valley, and two
 *    parallel eaves meeting in the middle a level ridge. A gable holds its end
 *    edges still, so the slopes rise against a vertical wall instead.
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
  decomposeRegion,
  expandRings,
  ringArea,
  ringPerimeter,
  unionOfRings,
  type Pt,
  type Region,
  type Ring,
} from "./polygon-kernel";
import {
  ringsOf,
  skeletonEdgesOf,
  straightSkeleton,
  type SkeletonEdge,
  type SkeletonFace,
  type StraightSkeleton,
} from "./straight-skeleton";

export type ParamRoofStyle = "hip" | "gable" | "mono" | "flat";

export type RoofMaterialKey =
  | "longspan-045"
  | "longspan-055"
  | "stone-coated"
  | "asphalt-shingle"
  | "concrete-tile"
  | "natural-slate"
  | "concrete-slab";

export interface RoofSettings {
  style: ParamRoofStyle;
  /** Degrees from horizontal, 10 to 45. */
  pitchDeg: number;
  /** Eaves overhang, millimetres, 0 to 1,200. */
  overhangMm: number;
  material: RoofMaterialKey;
  /**
   * Imposed or snow load on plan for the indicative timber sizes, kN/m².
   * Absent means 0.75 kN/m².
   */
  loadKnM2?: number;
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
  /** What one piece is called in the take-off: sheets, tiles or bundles. */
  noun?: "sheets" | "tiles" | "bundles" | "slates";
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
    label: "Stone-coated steel tiles (Gerard / Milano)",
    coverageM2: 0.44,
  },
  {
    // A bundle of three-tab or architectural shingles covers a third of a
    // 100 sq ft roofing square: 33.3 sq ft, 3.1 m².
    key: "asphalt-shingle",
    label: "Asphalt shingles",
    coverageM2: 3.1,
    noun: "bundles",
  },
  {
    // An interlocking concrete tile laid at its standard gauge: about ten a
    // square metre (420 x 330 mm, 0.099 m² covered).
    key: "concrete-tile",
    label: "Concrete interlocking tiles",
    coverageM2: 0.099,
    noun: "tiles",
  },
  {
    // A 500 x 250 mm natural slate at a 100 mm headlap: 20 a square metre.
    key: "natural-slate",
    label: "Natural slate",
    coverageM2: 0.05,
    noun: "slates",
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
  /**
   * What the edge is on site. An eave sheds water into a gutter and carries a
   * fascia; a verge is a raked edge over a gable or the side of a mono-pitch
   * and carries a barge board and flashing, never a gutter; a top edge is the
   * high side of a mono-pitch, closed with flashing against its wall.
   */
  kind: "eave" | "verge" | "top";
  /**
   * The length of the roof's own edge along this side, metres: the plan
   * length for an eave or a top edge, the raked length up and over a verge.
   */
  edgeLengthM: number;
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
  /** Eaves that shed water: the gutter and fascia run, m. */
  gutterRunM: number;
  /** Raked verges over gables and mono-pitch sides: the barge board run, m. */
  vergeLengthM: number;
  /** The high side of a mono-pitch, closed with flashing, m. */
  topEdgeM: number;
  /** The outer wall line under the roof, before the overhang, m. */
  wallPerimeterM: number;
  /** The floor area inside that wall line, which the trusses span, m². */
  wallAreaM2: number;
  /** The wall line the roof stands on, before the overhang: the trusses span it. */
  wallOutline: Region | null;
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
  loadKnM2?: number;
}

/** The roof load a drawing may hold, kN/m² on plan. */
export const ROOF_LOAD_SETTING_RANGE = { min: 0.25, max: 6 } as const;

export function roofSettingsOf(
  raw: StoredRoofSettings | undefined,
): RoofSettings {
  const style = ROOF_STYLE_OPTIONS.some((option) => option.key === raw?.style)
    ? (raw?.style as RoofSettings["style"])
    : DEFAULT_ROOF_SETTINGS.style;
  const pitch = Number(raw?.pitchDeg);
  const overhang = Number(raw?.overhangMm);
  const load = Number(raw?.loadKnM2);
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
    ...(raw?.loadKnM2 !== undefined && Number.isFinite(load)
      ? {
          loadKnM2: Math.min(
            ROOF_LOAD_SETTING_RANGE.max,
            Math.max(ROOF_LOAD_SETTING_RANGE.min, load),
          ),
        }
      : {}),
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

/**
 * Stages 2 and 3: the roof surface, its creases and the walls it stands on,
 * worked out from the plan's own outline.
 */
export function buildParametricRoof(
  rooms: PresetRoom[],
  rawSettings: Partial<RoofSettings> | undefined,
): ParametricRoof {
  const settings = roofSettingsOf(rawSettings);
  const errors: string[] = [];
  const warnings: string[] = [];
  const assumptions: string[] = [];

  // A flat roof is a deck inside a parapet, so it stops at the wall line: a
  // parapet has nothing to overhang. Its overhang setting is kept, not used.
  const flat = settings.style === "flat";
  const { outline, floor, count } = roofOutline(
    rooms,
    flat ? 0 : settings.overhangMm,
  );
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
    gutterRunM: 0,
    vergeLengthM: 0,
    topEdgeM: 0,
    wallPerimeterM: 0,
    wallAreaM2: 0,
    wallOutline: null,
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

  if (ringsOf(outline)[0].length < 3) {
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
  const wallAreaM2 = wallOutline
    ? Math.abs(
        ringArea(wallOutline.outer) -
          wallOutline.holes.reduce(
            (sum, hole) => sum + Math.abs(ringArea(hole)),
            0,
          ),
      )
    : 0;

  assumptions.push(
    flat
      ? "A flat roof is a deck inside a parapet: it stops at the wall line, so the eaves overhang does not apply."
      : `Pitch ${settings.pitchDeg}° and an eaves overhang of ${settings.overhangMm} mm on every side, measured square to the wall.`,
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
      wallAreaM2: clean(wallAreaM2),
      wallOutline: wallOutline ?? null,
    };
  }

  // ---- the surface ------------------------------------------------------
  const cos = Math.cos(pitch);
  const region = cleanRegion(outline);
  const edges = skeletonEdgesOf(region);
  let eaves: RoofEave[] = edges.map((edge) => {
    const lengthM = clean(Math.hypot(edge.b.x - edge.a.x, edge.b.y - edge.a.y));
    return {
      a: edge.a,
      b: edge.b,
      lengthM,
      kind: "eave" as const,
      edgeLengthM: lengthM,
      outX: clean(-edge.nx),
      outY: clean(-edge.ny),
    };
  });

  let faces: RoofFace[] = [];
  let creases: RoofCrease[] = [];
  let infills: RoofInfill[] = [];

  if (settings.style === "mono") {
    const built = monoRoof(region, edges, slope, cos);
    faces = built.faces;
    infills = built.infills;
    assumptions.push(
      "A mono-pitch roof is highest along its longest outside eave and falls to the far side; the wall under its high side and its raked ends are built up to the roof.",
    );
  } else {
    let weights = edges.map(() => 1);
    if (settings.style === "gable") {
      const hipped = straightSkeleton(region, weights);
      if (hipped.ok) weights = gableWeights(region, hipped);
    }
    let skeleton = straightSkeleton(region, weights);
    if (!skeleton.ok && settings.style === "gable") {
      warnings.push(
        "This outline cannot carry gable ends cleanly, so its ends are hipped instead.",
      );
      weights = edges.map(() => 1);
      skeleton = straightSkeleton(region, weights);
    }
    if (!skeleton.ok) {
      errors.push(
        "The roof could not be worked out for this outline. Check for rooms that only just touch, then try again.",
      );
      return base;
    }
    const height = (edge: number, p: Pt) => {
      const e = skeleton.edges[edge];
      const t = ((p.x - e.a.x) * e.nx + (p.y - e.a.y) * e.ny) / e.weight;
      return slope * Math.max(0, t);
    };
    faces = skeleton.faces.map((face) => {
      const planArea = Math.abs(ringArea(face.ring));
      const rise = Math.max(0, ...face.ring.map((p) => height(face.edge, p)));
      return {
        edge: face.edge,
        pieces: decomposeRegion({ outer: face.ring, holes: [] }).map(
          (ring) => ({
            ring,
            heights: ring.map((p) => clean(height(face.edge, p))),
          }),
        ),
        planAreaM2: clean(planArea),
        slopedAreaM2: clean(planArea / cos),
        riseM: clean(rise),
      };
    });
    creases = mergeCreases(
      skeleton.arcs
        .filter(
          (arc) =>
            !arc.flat &&
            skeleton.edges[arc.left].weight > 0 &&
            skeleton.edges[arc.right].weight > 0,
        )
        .map((arc): RoofCrease => {
          const za = slope * arc.ta;
          const zb = slope * arc.tb;
          const planLength = Math.hypot(arc.b.x - arc.a.x, arc.b.y - arc.a.y);
          const level = Math.abs(za - zb) < 1e-6;
          return {
            kind: level ? "ridge" : arc.reflex ? "valley" : "hip",
            a: { x: clean(arc.a.x), y: clean(arc.a.y) },
            b: { x: clean(arc.b.x), y: clean(arc.b.y) },
            za: clean(za),
            zb: clean(zb),
            lengthM: clean(Math.hypot(planLength, zb - za)),
          };
        })
        .filter((crease) => crease.lengthM > 1e-6),
    );
    infills = gableInfills(skeleton, slope);
    if (settings.style === "gable" && infills.length === 0) {
      warnings.push(
        "No end of this outline can stand as a gable, so every side is hipped.",
      );
    }
  }

  if (faces.length === 0) {
    errors.push("The roof outline could not be split into faces.");
    return base;
  }

  eaves = classifyEaves(eaves, infills);
  const runOf = (kind: RoofEave["kind"]) =>
    eaves
      .filter((eave) => eave.kind === kind)
      .reduce((sum, eave) => sum + eave.edgeLengthM, 0);

  const sumOf = (kind: RoofCrease["kind"]) =>
    creases
      .filter((crease) => crease.kind === kind)
      .reduce((sum, crease) => sum + crease.lengthM, 0);
  const ridgeLengthM = sumOf("ridge");
  const hipLengthM = sumOf("hip");
  const valleyLengthM = sumOf("valley");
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
    outline: region,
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
    gutterRunM: clean(runOf("eave")),
    vergeLengthM: clean(runOf("verge")),
    topEdgeM: clean(runOf("top")),
    wallPerimeterM: clean(wallPerimeterM),
    wallAreaM2: clean(wallAreaM2),
    wallOutline: wallOutline ?? null,
  };
}

/**
 * Which outline edges are eaves, verges and top edges. An edge with no infill
 * standing on it is an eave. An edge under a gable or a mono-pitch's raked end
 * is a verge, measured along the sloping top of its infill; the level high
 * side of a mono-pitch is a top edge.
 */
export function classifyEaves(
  eaves: RoofEave[],
  infills: RoofInfill[],
): RoofEave[] {
  const onEdge = (eave: RoofEave, p: Pt) => {
    const dx = eave.b.x - eave.a.x;
    const dy = eave.b.y - eave.a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) return false;
    const off = Math.abs((p.x - eave.a.x) * dy - (p.y - eave.a.y) * dx) / len;
    const t = ((p.x - eave.a.x) * dx + (p.y - eave.a.y) * dy) / (len * len);
    return off < 1e-4 && t > -1e-4 && t < 1 + 1e-4;
  };
  return eaves.map((eave) => {
    const standing = infills.filter(
      (infill) =>
        infill.plan.length >= 3 && infill.plan.every((p) => onEdge(eave, p)),
    );
    if (standing.length === 0) return eave;
    const top = standing.some((infill) => infill.kind === "mono-high");
    // The roof's edge along the infill: every segment of its outline that is
    // neither the foot on the eave line (both ends at height 0) nor a
    // vertical end (no run in plan).
    let raked = 0;
    for (const infill of standing) {
      const n = infill.plan.length;
      for (let i = 0; i < n; i += 1) {
        const j = (i + 1) % n;
        const p = infill.plan[i];
        const q = infill.plan[j];
        const run = Math.hypot(q.x - p.x, q.y - p.y);
        const hp = infill.heights[i] ?? 0;
        const hq = infill.heights[j] ?? 0;
        if (run < 1e-9) continue;
        if (Math.abs(hp) < 1e-9 && Math.abs(hq) < 1e-9) continue;
        raked += Math.hypot(run, hq - hp);
      }
    }
    return {
      ...eave,
      kind: top ? ("top" as const) : ("verge" as const),
      edgeLengthM: clean(top ? eave.lengthM : raked),
    };
  });
}

/** The outline with its corners cleaned the way the skeleton reads them. */
function cleanRegion(outline: Region): Region {
  const [outer, ...holes] = ringsOf(outline);
  return { outer, holes };
}

/**
 * A mono-pitch roof: one plane, highest along the high-side eave and falling
 * to nothing at the point of the outline farthest from it.
 */
function monoRoof(
  region: Region,
  edges: SkeletonEdge[],
  slope: number,
  cos: number,
): { faces: RoofFace[]; infills: RoofInfill[] } {
  const lengthOf = (edge: SkeletonEdge) =>
    Math.hypot(edge.b.x - edge.a.x, edge.b.y - edge.a.y);
  // The high side is the longest eave with the whole roof in front of it, so
  // the plane falls one way only; the first of equals. An eave set back into
  // the plan, such as the inside of an L, cannot be the high side.
  const points = [region.outer, ...region.holes].flat();
  const across = (edge: SkeletonEdge) => (p: Pt) =>
    (p.x - edge.a.x) * edge.nx + (p.y - edge.a.y) * edge.ny;
  let high = -1;
  for (let i = 0; i < region.outer.length; i += 1) {
    const measure = across(edges[i]);
    if (points.some((p) => measure(p) < -1e-6)) continue;
    if (high < 0 || lengthOf(edges[i]) > lengthOf(edges[high]) + 1e-9) high = i;
  }
  if (high < 0) high = 0;
  const highEdge = edges[high];
  const fromHigh = across(highEdge);
  const far = Math.max(0, ...points.map(fromHigh));
  const height = (p: Pt) => slope * Math.max(0, far - fromHigh(p));
  const planArea =
    Math.abs(ringArea(region.outer)) -
    region.holes.reduce((sum, hole) => sum + Math.abs(ringArea(hole)), 0);
  const face: RoofFace = {
    edge: high,
    pieces: decomposeRegion(region).map((ring) => ({
      ring,
      heights: ring.map((p) => clean(height(p))),
    })),
    planAreaM2: clean(planArea),
    slopedAreaM2: clean(planArea / cos),
    riseM: clean(slope * far),
  };
  // Every edge the roof stands above is filled down to the wall plate; the
  // plane is straight, so the fill along an edge is a trapezoid.
  const infills: RoofInfill[] = [];
  edges.forEach((edge, index) => {
    const ha = height(edge.a);
    const hb = height(edge.b);
    if (Math.max(ha, hb) < 1e-6) return;
    const run = lengthOf(edge);
    infills.push({
      plan: [edge.a, edge.b, edge.b, edge.a].map((p) => ({
        x: clean(p.x),
        y: clean(p.y),
      })),
      heights: [0, 0, clean(hb), clean(ha)],
      areaM2: clean(((ha + hb) / 2) * run),
      kind: index === high ? "mono-high" : "gable",
    });
  });
  return { faces: [face], infills };
}

/**
 * Which edges of a hipped roof become gable ends. A hip end is the triangle a
 * short edge makes up to the end of a ridge; a gable roof stands that edge up
 * as a wall instead. A plan with no ridge at all (a square) gets its gables on
 * the pair of sides across its first edge, the way a square house is roofed.
 * Two gable ends never meet at a corner: the shorter of a touching pair hips.
 */
function gableWeights(region: Region, hipped: StraightSkeleton): number[] {
  const { edges, faces, arcs } = hipped;
  const ridgeEnds: Pt[] = arcs
    .filter((arc) => !arc.flat && Math.abs(arc.ta - arc.tb) < 1e-9)
    .flatMap((arc) => [arc.a, arc.b]);
  const near = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-5;
  const corners = (ring: Ring) =>
    ring.filter((p, i) => {
      const a = ring[(i - 1 + ring.length) % ring.length];
      const c = ring[(i + 1) % ring.length];
      const turn = (p.x - a.x) * (c.y - p.y) - (p.y - a.y) * (c.x - p.x);
      return Math.abs(turn) > 1e-9;
    });
  const triangles = faces.filter((face) => corners(face.ring).length === 3);
  const apexOf = (face: SkeletonFace) =>
    corners(face.ring).find(
      (p) => !near(p, edges[face.edge].a) && !near(p, edges[face.edge].b),
    );
  let ends = triangles
    .filter((face) => {
      const apex = apexOf(face);
      return apex !== undefined && ridgeEnds.some((end) => near(end, apex));
    })
    .map((face) => face.edge);
  if (ends.length === 0 && triangles.length > 0) {
    const first = edges[0];
    const ux = first.b.x - first.a.x;
    const uy = first.b.y - first.a.y;
    const length = Math.hypot(ux, uy) || 1;
    ends = triangles
      .map((face) => face.edge)
      .filter((index) => {
        const e = edges[index];
        const dx = e.b.x - e.a.x;
        const dy = e.b.y - e.a.y;
        const run = Math.hypot(dx, dy) || 1;
        return Math.abs((dx * ux + dy * uy) / (run * length)) < 0.5;
      });
  }
  const weights = edges.map(() => 1);
  for (const index of ends) weights[index] = 0;
  // Neighbours in each ring: a gable at both ends of one corner would hold
  // that corner still and the roof could not close over it.
  const lengthOf = (index: number) =>
    Math.hypot(
      edges[index].b.x - edges[index].a.x,
      edges[index].b.y - edges[index].a.y,
    );
  let offset = 0;
  for (const ring of [region.outer, ...region.holes]) {
    const count = ring.length;
    for (let i = 0; i < count; i += 1) {
      const here = offset + i;
      const next = offset + ((i + 1) % count);
      if (weights[here] === 0 && weights[next] === 0)
        weights[lengthOf(here) < lengthOf(next) ? here : next] = 1;
    }
    offset += count;
  }
  return weights;
}

/** The vertical gable walls: the roof line along each edge held still. */
function gableInfills(skeleton: StraightSkeleton, slope: number): RoofInfill[] {
  const infills: RoofInfill[] = [];
  skeleton.edges.forEach((edge, index) => {
    if (edge.weight > 0) return;
    const dx = edge.b.x - edge.a.x;
    const dy = edge.b.y - edge.a.y;
    const run = Math.hypot(dx, dy);
    // The roof line is traced by the corners that ran along this edge.
    const profile: { s: number; p: Pt; h: number }[] = [
      { s: 0, p: edge.a, h: 0 },
      { s: run, p: edge.b, h: 0 },
    ];
    for (const arc of skeleton.arcs) {
      if (arc.left !== index && arc.right !== index) continue;
      for (const [p, t] of [
        [arc.a, arc.ta],
        [arc.b, arc.tb],
      ] as const) {
        const s = ((p.x - edge.a.x) * dx + (p.y - edge.a.y) * dy) / run;
        profile.push({ s, p, h: slope * t });
      }
    }
    profile.sort((first, second) => first.s - second.s);
    const top: { s: number; p: Pt; h: number }[] = [];
    for (const point of profile) {
      const last = top[top.length - 1];
      if (last && Math.abs(last.s - point.s) < 1e-6) {
        if (point.h > last.h) top[top.length - 1] = point;
      } else top.push(point);
    }
    let areaM2 = 0;
    for (let i = 0; i + 1 < top.length; i += 1)
      areaM2 += ((top[i].h + top[i + 1].h) / 2) * (top[i + 1].s - top[i].s);
    if (areaM2 < 1e-6) return;
    const reversed = [...top].reverse();
    infills.push({
      plan: [edge.a, edge.b, ...reversed.map((point) => point.p)].map((p) => ({
        x: clean(p.x),
        y: clean(p.y),
      })),
      heights: [0, 0, ...reversed.map((point) => clean(point.h))],
      areaM2: clean(areaM2),
      kind: "gable",
    });
  });
  return infills;
}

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
        // A hip that rises to an apex and falls away on the far side is two
        // hips, not one: only a crease that keeps going the same way joins.
        const zj = heightAt(joint);
        if (first.kind !== "ridge" && (zj - za) * (zb - zj) <= 1e-12) continue;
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
