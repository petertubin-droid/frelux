/**
 * The studio's drawing sheet: the plan the user is drawing, printed in exactly
 * the hand the published presets use (poched walls, door leaves and swings,
 * glazing lines, fittings, room names with sizes, outer dimensions, north point
 * and title block). It reuses `planSvg`, the presets' own renderer, so the two
 * cannot drift apart; the only difference is that the openings are drawn where
 * the user hung them rather than inferred from a room schedule.
 */
import { planSvg, type DrawnOpening } from "./plan-svg";
import {
  documentToGeometry,
  roomOpenings,
  roomRotationDeg,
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

export function studioDrawingSvg(
  document: PresetDocument,
  options: StudioDrawingOptions = {},
): string {
  const geometry = documentToGeometry(document);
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
    openings: studioOpenings(document),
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
    { label: "Rooms", value: String(document.rooms.length) },
    { label: "Openings", value: String(openings) },
  ];
}
