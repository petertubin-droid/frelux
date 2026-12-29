/**
 * The studio's drawing sheet: the plan the user is drawing, printed in exactly
 * the hand the published presets use (poched walls, door leaves and swings,
 * glazing lines, fittings, room names with sizes, outer dimensions, north point
 * and title block). It reuses `planSvg`, the presets' own renderer, so the two
 * cannot drift apart; the only difference is that the openings are drawn where
 * the user hung them rather than inferred from a room schedule.
 */
import { planSvg, type DrawnOpening } from "./plan-svg";
import type { PlanBay } from "./layout";
import { bayProjectionMm, isProjectingStyle } from "./opening-styles";
import {
  documentToGeometry,
  floorOf,
  roomCentre,
  roomOpenings,
  roomRotationDeg,
  translatePlan,
  type PresetDocument,
} from "./preset-document";

export interface StudioDrawingOptions {
  units?: "metric" | "imperial";
  title?: string;
  subtitle?: string;
}

/** Rooms set at an angle are drawn square to the sheet; say so rather than hide it. */
export function hasTurnedRooms(document: PresetDocument): boolean {
  return document.rooms.some((room) => roomRotationDeg(room) % 360 !== 0);
}

export function studioOpenings(document: PresetDocument): DrawnOpening[][] {
  return document.rooms.map((room) =>
    roomOpenings(room).map((opening) => ({
      category: opening.category === "window" ? "window" : "door",
      wall: opening.wall,
      offsetM: (opening.offsetMm ?? 0) / 1000,
      widthM: (opening.widthMm ?? 900) / 1000,
      hinge: opening.hinge,
      swing: opening.swing,
      style: opening.style,
    })),
  );
}

/**
 * Bay and bow windows on the drawing: each becomes a projection off its room,
 * drawn by the presets' own bay renderer, instead of a window in the wall.
 */
export function studioBays(document: PresetDocument): PlanBay[] {
  const bays: PlanBay[] = [];
  for (const room of document.rooms) {
    for (const opening of roomOpenings(room)) {
      if (opening.category !== "window" || !isProjectingStyle(opening.style))
        continue;
      const depth = bayProjectionMm(opening) / 1000;
      const w = opening.widthMm / 1000;
      const at = (opening.offsetMm ?? 0) / 1000;
      const base = {
        floor: floorOf(room),
        room: room.name,
        w,
        depth,
        shape: opening.style === "bow" ? ("bow" as const) : ("splayed" as const),
      };
      const angleDeg = roomRotationDeg(room);
      const centre = roomCentre(room);
      const rotatePoint = (px: number, py: number) => {
        if (Math.abs(angleDeg % 360) < 1e-6) return { x: px, y: py };
        const rad = (angleDeg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const dx = px - centre.x;
        const dy = py - centre.y;
        return {
          x: centre.x + dx * cos - dy * sin,
          y: centre.y + dx * sin + dy * cos,
        };
      };
      const SIDE_ORDER: PlanBay["side"][] = ["front", "left", "rear", "right"];
      const quarterTurns = ((Math.round(angleDeg / 90) % 4) + 4) % 4;
      const rotateSide = (side: PlanBay["side"]): PlanBay["side"] =>
        SIDE_ORDER[(SIDE_ORDER.indexOf(side) + quarterTurns) % 4];
      const pushRotated = (
        side: PlanBay["side"],
        ax: number,
        ay: number,
        bx: number,
        by: number,
      ) => {
        const p0 = rotatePoint(ax, ay);
        const p1 = rotatePoint(bx, by);
        bays.push({
          ...base,
          side: rotateSide(side),
          x: Math.min(p0.x, p1.x),
          y: Math.min(p0.y, p1.y),
        });
      };
      switch (opening.wall) {
        case "south":
          pushRotated("front", room.x + at, room.y + room.h, room.x + at + w, room.y + room.h);
          break;
        case "north":
          pushRotated("rear", room.x + at, room.y, room.x + at + w, room.y);
          break;
        case "east":
          pushRotated("right", room.x + room.w, room.y + at, room.x + room.w, room.y + at + w);
          break;
        case "west":
          pushRotated("left", room.x, room.y + at, room.x, room.y + at + w);
          break;
      }
    }
  }
  return bays;
}

function bayExtent(bay: PlanBay) {
  switch (bay.side) {
    case "front":
      return { x0: bay.x, x1: bay.x + bay.w, y0: bay.y, y1: bay.y + bay.depth };
    case "rear":
      return { x0: bay.x, x1: bay.x + bay.w, y0: bay.y - bay.depth, y1: bay.y };
    case "right":
      return { x0: bay.x, x1: bay.x + bay.depth, y0: bay.y, y1: bay.y + bay.w };
    default:
      return { x0: bay.x - bay.depth, x1: bay.x, y0: bay.y, y1: bay.y + bay.w };
  }
}

/**
 * The geometry the sheet draws: the rooms as placed, with any bay or bow that
 * stands out past the top or left edge making room for itself, and the sheet
 * grown to take projections on every side.
 */
export function studioDrawingGeometry(document: PresetDocument) {
  const first = studioBays(document).map(bayExtent);
  const dx = Math.max(0, ...first.map((e) => -e.x0));
  const dy = Math.max(0, ...first.map((e) => -e.y0));
  const shifted = translatePlan(document, dx, dy);
  const geometry = documentToGeometry(shifted);
  const bays = studioBays(shifted);
  const extents = bays.map(bayExtent);
  if (bays.length) {
    // The sheet is measured from the origin; with a projection pushing the
    // rooms down or right, the far edge is the rooms' own, not their span.
    for (const room of shifted.rooms) {
      extents.push({ x0: room.x, x1: room.x + room.w, y0: room.y, y1: room.y + room.h });
    }
  }
  return {
    document: shifted,
    geometry: {
      ...geometry,
      bays,
      lengthM: Math.max(geometry.lengthM, ...extents.map((e) => e.x1)),
      widthM: Math.max(geometry.widthM, ...extents.map((e) => e.y1)),
    },
  };
}

export function studioDrawingSvg(
  document: PresetDocument,
  options: StudioDrawingOptions = {},
): string {
  const drawn = studioDrawingGeometry(document);
  const geometry = drawn.geometry;
  document = drawn.document;
  const totalAreaM2 = geometry.placed.reduce(
    (sum, room) => sum + (room.room.areaM2 ?? room.w * room.h),
    0,
  );
  return planSvg(geometry, {
    title: options.title ?? (document.name?.trim() || "Studio plan"),
    subtitle: options.subtitle ?? "Drawn in Plan Studio",
    widthM: geometry.lengthM,
    depthM: geometry.widthM,
    totalAreaM2,
    units: options.units ?? "metric",
    walls: document.partitions ?? [],
    // Bays and bows are drawn as projections, not as windows in the wall.
    openings: studioOpenings(document).map((list, index) =>
      list.filter(
        (_, at) =>
          !isProjectingStyle(roomOpenings(document.rooms[index])[at]?.style) ||
          roomOpenings(document.rooms[index])[at]?.category !== "window",
      ),
    ),
  });
}

const FT = 3.28084;

/** The four figures printed under the sheet: floor area, footprint, rooms, openings. */
export function studioDrawingSummary(
  document: PresetDocument,
  units: "metric" | "imperial" = "metric",
): { label: string; value: string }[] {
  const geometry = documentToGeometry(document);
  const area = geometry.placed.reduce(
    (sum, room) => sum + (room.room.areaM2 ?? room.w * room.h),
    0,
  );
  const openings = document.rooms.reduce(
    (sum, room) => sum + roomOpenings(room).length,
    0,
  ) + (document.partitions ?? []).reduce((sum, wall) => sum + (wall.openings?.length ?? 0), 0);
  const imperial = units === "imperial";
  const len = (m: number) => (imperial ? `${(m * FT).toFixed(1)} ft` : `${m.toFixed(2)} m`);
  return [
    { label: "Floor area", value: imperial ? `${Math.round(area * FT * FT)} ft²` : `${area.toFixed(1)} m²` },
    { label: "Footprint", value: `${len(geometry.lengthM)} × ${len(geometry.widthM)}` },
    {
      label: document.rooms.length === 0 && (document.partitions?.length ?? 0) > 0 ? "Walls" : "Rooms",
      value: String(
        document.rooms.length === 0 && (document.partitions?.length ?? 0) > 0
          ? (document.partitions?.length ?? 0)
          : document.rooms.length,
      ),
    },
    { label: "Openings", value: String(openings) },
  ];
}
