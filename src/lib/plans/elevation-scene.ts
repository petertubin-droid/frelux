/**
 * Projects a drawn Plan Studio building onto all four cardinal 2D elevations
 * (front/south, rear/north, right side/east, left side/west).
 *
 * Pure geometry with no DOM or WebGL dependencies so it stays fast, exact and
 * independently testable. Uses the exact same roof silhouette and storey
 * levels as the 3D view (lib/plans/roof-model.ts).
 */

import type { PresetDocument, PresetOpening, PresetRoom } from "./preset-document";
import { isOpenSpace } from "./plan-walls";
import {
  bayLocalOutline,
  bayPlanPolygon,
  isBayOpening,
  type BayOpeningLike,
} from "./bay-geometry";
import { bayProjectionMm } from "./opening-styles";
import {
  roofElevation,
  storeyLevels,
  type RoofModel,
} from "./roof-model";

export type FullElevationSide = "front" | "rear" | "side" | "left";

export const ELEVATION_SIDES: readonly {
  key: FullElevationSide;
  label: string;
  shortLabel: string;
  compass: string;
}[] = [
  { key: "front", label: "Front elevation (south)", shortLabel: "Front (S)", compass: "S" },
  { key: "rear", label: "Rear elevation (north)", shortLabel: "Rear (N)", compass: "N" },
  { key: "side", label: "Side elevation (east)", shortLabel: "Right (E)", compass: "E" },
  { key: "left", label: "Side elevation (west)", shortLabel: "Left (W)", compass: "W" },
];

export interface ProjectedOpening {
  id: string;
  category: "window" | "internal_door" | "entrance_door";
  style: string;
  panes: number;
  /** Horizontal offset along the elevation axis (same frame as roof/wall). */
  x: number;
  /** Bottom edge height in metres above ground datum (0.00 m). */
  y: number;
  width: number;
  height: number;
  /** Distance recessed behind the outermost facade face on this side (m). */
  depthOffset: number;
  roomName: string;
  floor: number;
  /**
   * A bay or bow window seen face on: its facets as they read across the
   * elevation. Absent for every flat window and door.
   */
  bay?: ProjectedBay;
}

export interface ProjectedBay {
  shape: "bay" | "bow";
  /** How far it stands out from the wall, metres. */
  projectionM: number;
  /** Floor level of the room it belongs to, metres above datum. */
  baseY: number;
  /**
   * Each facet of glass: where it starts across the elevation, how wide it
   * reads, and how squarely it faces the viewer (1 = front light, about 0.71
   * = a 45° cheek), which sets its shading.
   */
  facets: { x: number; width: number; facing: number }[];
}

/**
 * A bay or bow window on a wall square to the viewer, seen end on where it
 * stands out past the end of the facade: the low wall, the glass and its roof
 * as one narrow block beside the building.
 */
export interface ProjectedBayProfile {
  id: string;
  shape: "bay" | "bow";
  x: number;
  width: number;
  /** Floor level, sill and head, metres above datum. */
  baseY: number;
  sillY: number;
  headY: number;
  depthOffset: number;
  roomName: string;
  floor: number;
}

export interface ProjectedWallBand {
  roomId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  depthOffset: number;
  floor: number;
}

export interface ElevationProjection {
  side: FullElevationSide;
  compass: string;
  start: number;
  length: number;
  wallTopM: number;
  highestM: number;
  levels: number[];
  roofOutline: [number, number][];
  wallBands: ProjectedWallBand[];
  openings: ProjectedOpening[];
  /** Bays on the walls square to this view that stand out past its ends. */
  bayProfiles: ProjectedBayProfile[];
  isGableEnd: boolean;
}

const WALL_FOR_SIDE: Record<FullElevationSide, PresetOpening["wall"]> = {
  front: "south",
  rear: "north",
  side: "east",
  left: "west",
};

/** How far behind the frontmost face a room edge lies on this cardinal side. */
function recessOf(
  room: PresetRoom,
  side: FullElevationSide,
  footprint: NonNullable<RoofModel["footprint"]>,
): number {
  switch (side) {
    case "front":
      return Math.max(0, footprint.z1 - (room.y + room.h));
    case "rear":
      return Math.max(0, room.y - footprint.z0);
    case "side":
      return Math.max(0, footprint.x1 - (room.x + room.w));
    case "left":
      return Math.max(0, room.x - footprint.x0);
  }
}

/**
 * Computes the horizontal span [xStart, width] along the viewer's left-to-right
 * axis for a room viewed from a given cardinal side.
 */
function roomSpanOnSide(
  room: PresetRoom,
  side: FullElevationSide,
  footprint: NonNullable<RoofModel["footprint"]>,
): { x: number; width: number } {
  switch (side) {
    case "front":
      // Looking north at the south face: x increases left -> right.
      return { x: room.x, width: room.w };
    case "rear":
      // Looking south at the north face: mirror x across the footprint.
      return {
        x: footprint.x0 + (footprint.x1 - (room.x + room.w)),
        width: room.w,
      };
    case "side":
      // Looking west at the east face: matches roofElevation("side"): z1 - z.
      return { x: footprint.z1 - (room.y + room.h), width: room.h };
    case "left":
      // Looking east at the west face: north (z0) on left, south (z1) on right.
      return { x: room.y - footprint.z0, width: room.h };
  }
}

/**
 * Maps an opening's wall-local offset (mm from the wall's start corner) into
 * the viewer's horizontal elevation coordinate.
 *
 * In Plan Studio's opening convention (opening-position.ts):
 * - north/south walls start at west (left, smaller x)
 * - east/west walls start at north (top, smaller y)
 */
function openingXOnSide(
  room: PresetRoom,
  opening: PresetOpening,
  side: FullElevationSide,
  footprint: NonNullable<RoofModel["footprint"]>,
): number {
  const offsetM = (opening.offsetMm ?? 0) / 1000;
  const widthM = (opening.widthMm ?? 900) / 1000;
  switch (side) {
    case "front":
      return room.x + offsetM;
    case "rear":
      return footprint.x0 + (footprint.x1 - (room.x + offsetM + widthM));
    case "side":
      return footprint.z1 - (room.y + offsetM + widthM);
    case "left":
      return room.y - footprint.z0 + offsetM;
  }
}

function defaultPanesFor(opening: PresetOpening): number {
  if (opening.panes && opening.panes >= 1) return Math.min(8, Math.round(opening.panes));
  const widthM = (opening.widthMm ?? 1200) / 1000;
  if (opening.style === "fixed" || opening.style === "frameless") return 1;
  if (opening.style === "sliding") return 2;
  if (opening.style === "double" || opening.style === "bifold") {
    return opening.style === "bifold" ? 4 : 2;
  }
  if (opening.category === "window") return widthM >= 1.6 ? 3 : widthM >= 0.9 ? 2 : 1;
  return 1;
}

/** An opening's along-wall distance s (m from its start) across this elevation. */
function alongOnSide(
  room: PresetRoom,
  opening: PresetOpening,
  side: FullElevationSide,
  footprint: NonNullable<RoofModel["footprint"]>,
): (s: number) => number {
  const offsetM = (opening.offsetMm ?? 0) / 1000;
  switch (side) {
    case "front":
      return (s) => room.x + offsetM + s;
    case "rear":
      return (s) => footprint.x0 + (footprint.x1 - (room.x + offsetM + s));
    case "side":
      return (s) => footprint.z1 - (room.y + offsetM + s);
    case "left":
      return (s) => room.y - footprint.z0 + offsetM + s;
  }
}

function asBay(opening: PresetOpening): BayOpeningLike {
  return {
    category: opening.category,
    wall: opening.wall,
    offsetMm: opening.offsetMm ?? 0,
    widthMm: opening.widthMm ?? 1200,
    style: opening.style,
    projectionMm: opening.projectionMm,
  };
}

/** The facets of a bay as they read across the elevation, left to right. */
function bayFacets(
  room: PresetRoom,
  opening: PresetOpening,
  side: FullElevationSide,
  footprint: NonNullable<RoofModel["footprint"]>,
): ProjectedBay["facets"] {
  const outline = bayLocalOutline(asBay(opening));
  const along = alongOnSide(room, opening, side, footprint);
  const facets: ProjectedBay["facets"] = [];
  for (let i = 0; i < outline.length - 1; i += 1) {
    const a = outline[i];
    const b = outline[i + 1];
    const length = Math.hypot(b.s - a.s, b.n - a.n);
    if (length <= 1e-6) continue;
    const xa = along(a.s);
    const xb = along(b.s);
    const width = Math.abs(xb - xa);
    if (width <= 1e-6) continue;
    facets.push({
      x: Math.min(xa, xb),
      width,
      facing: Math.round((Math.abs(b.s - a.s) / length) * 1000) / 1000,
    });
  }
  return facets.sort((p, q) => p.x - q.x);
}

const PERPENDICULAR: Record<FullElevationSide, PresetOpening["wall"][]> = {
  front: ["east", "west"],
  rear: ["east", "west"],
  side: ["north", "south"],
  left: ["north", "south"],
};

/** A bay on a wall square to the view, where it shows past the facade's ends. */
function bayProfileOnSide(
  room: PresetRoom,
  opening: PresetOpening,
  side: FullElevationSide,
  footprint: NonNullable<RoofModel["footprint"]>,
  start: number,
  length: number,
): { x: number; width: number; depthOffset: number } | null {
  const polygon = bayPlanPolygon(room, asBay(opening));
  if (polygon.length < 3) return null;
  const xs = polygon.map((p) => p.x);
  const zs = polygon.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  let from: number;
  let to: number;
  let depthOffset: number;
  switch (side) {
    case "front":
      [from, to] = [minX, maxX];
      depthOffset = footprint.z1 - maxZ;
      break;
    case "rear":
      [from, to] = [footprint.x0 + footprint.x1 - maxX, footprint.x0 + footprint.x1 - minX];
      depthOffset = minZ - footprint.z0;
      break;
    case "side":
      [from, to] = [footprint.z1 - maxZ, footprint.z1 - minZ];
      depthOffset = footprint.x1 - maxX;
      break;
    case "left":
    default:
      [from, to] = [minZ - footprint.z0, maxZ - footprint.z0];
      depthOffset = minX - footprint.x0;
      break;
  }
  // Only the part past the facade's ends shows; the rest is behind the house.
  const end = start + length;
  const outside: [number, number] | null =
    to <= start + 1e-6
      ? [from, to]
      : from >= end - 1e-6
        ? [from, to]
        : from < start
          ? [from, start]
          : to > end
            ? [end, to]
            : null;
  if (!outside || outside[1] - outside[0] <= 0.01) return null;
  return {
    x: outside[0],
    width: outside[1] - outside[0],
    depthOffset: Math.max(0, depthOffset),
  };
}

export function buildElevation(
  document: PresetDocument,
  roof: RoofModel,
  side: FullElevationSide,
): ElevationProjection | null {
  const footprint = roof.footprint;
  if (!footprint) return null;

  const rooms = document.rooms ?? [];
  const { bases, topM } = storeyLevels(rooms);
  const isFrontBack = side === "front" || side === "rear";
  const start = isFrontBack ? footprint.x0 : 0;
  const length = isFrontBack
    ? footprint.x1 - footprint.x0
    : footprint.z1 - footprint.z0;

  // Reuse roofElevation directly for front and side so silhouette stays exact;
  // mirror horizontally for rear and left.
  const baseSide = isFrontBack ? "front" : "side";
  const rawRoof = roofElevation(roof, baseSide);
  const roofOutline: [number, number][] =
    side === "front" || side === "side"
      ? rawRoof
      : rawRoof.map(([rx, ry]) => [start + start + length - rx, ry]);

  // Sort roofOutline clockwise/consistent when mirrored (preserves polygon fill).
  if (side === "rear" || side === "left") {
    roofOutline.reverse();
  }

  const targetWall = WALL_FOR_SIDE[side];
  const wallBands: ProjectedWallBand[] = [];
  const openings: ProjectedOpening[] = [];
  const bayProfiles: ProjectedBayProfile[] = [];

  for (const room of rooms) {
    const floorIdx = Math.max(0, Math.trunc(room.floor ?? 0));
    const baseM = bases[floorIdx] ?? 0;
    const heightM = Math.max(room.ceilingM || 2.8, 2.0);
    const span = roomSpanOnSide(room, side, footprint);
    const recess = recessOf(room, side, footprint);

    wallBands.push({
      roomId: room.id,
      x: span.x,
      y: baseM,
      width: span.width,
      height: heightM,
      depthOffset: recess,
      floor: floorIdx,
    });

    for (const opening of room.openings ?? []) {
      if (opening.wall !== targetWall) continue;
      // Only show openings that actually sit on the outer envelope or within
      // a modest recessed bay (avoid projecting interior partition doors from
      // the middle of the house straight onto the exterior facade).
      if (recess > Math.max(room.w, room.h) * 0.2 && recess > 0.35) continue;

      const isWindow = opening.category === "window";
      const widthM = Math.max(0.35, (opening.widthMm ?? (isWindow ? 1200 : 900)) / 1000);
      const openHeightM = Math.max(
        0.4,
        (opening.heightMm ?? (isWindow ? 1200 : 2100)) / 1000,
      );
      const sillM = isWindow
        ? Math.max(0, (opening.sillMm ?? 900) / 1000)
        : 0;
      const clampedSill = isWindow ? Math.min(sillM, Math.max(0, heightM - openHeightM)) : 0;

      const projecting = isWindow && isBayOpening(opening);
      const projectionM = projecting ? bayProjectionMm(opening) / 1000 : 0;
      openings.push({
        id: `${room.id}:${opening.id}`,
        category: opening.category,
        style:
          opening.style ?? (isWindow ? "casement" : "single"),
        panes: defaultPanesFor(opening),
        x: openingXOnSide(room, opening, side, footprint),
        y: baseM + clampedSill,
        width: widthM,
        height: Math.min(openHeightM, heightM),
        // A bay stands proud of the wall it is in, so it draws in front of it.
        depthOffset: recess - projectionM,
        roomName: room.name,
        floor: floorIdx,
        ...(projecting
          ? {
              bay: {
                shape: opening.style === "bow" ? ("bow" as const) : ("bay" as const),
                projectionM,
                baseY: baseM,
                facets: bayFacets(room, opening, side, footprint),
              },
            }
          : {}),
      });
    }

    // Bays on the walls square to this view, seen end on past the facade.
    if (!isOpenSpace(room.spaceType)) {
      for (const opening of room.openings ?? []) {
        if (!isBayOpening(opening)) continue;
        if (!PERPENDICULAR[side].includes(opening.wall)) continue;
        const profile = bayProfileOnSide(room, opening, side, footprint, start, length);
        if (!profile) continue;
        const openHeightM = Math.max(0.4, (opening.heightMm ?? 1200) / 1000);
        const sillM = Math.min(
          Math.max(0, (opening.sillMm ?? 900) / 1000),
          Math.max(0, heightM - openHeightM),
        );
        bayProfiles.push({
          id: `${room.id}:${opening.id}`,
          shape: opening.style === "bow" ? "bow" : "bay",
          ...profile,
          baseY: baseM,
          sillY: baseM + sillM,
          headY: baseM + Math.min(sillM + openHeightM, heightM),
          roomName: room.name,
          floor: floorIdx,
        });
      }
    }
  }

  // Sort recessed layers back-to-front so nearer facades draw cleanly on top.
  wallBands.sort((a, b) => b.depthOffset - a.depthOffset);
  openings.sort((a, b) => b.depthOffset - a.depthOffset);

  const highestM = Math.max(topM, roof.topM);
  const meta = ELEVATION_SIDES.find((s) => s.key === side)!;

  return {
    side,
    compass: meta.compass,
    start,
    length,
    wallTopM: topM,
    highestM,
    levels: bases,
    roofOutline,
    wallBands,
    openings,
    bayProfiles,
    isGableEnd: roof.style === "gable" && roofOutline.length === 3,
  };
}
