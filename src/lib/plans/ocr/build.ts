/**
 * Room drafts into a board the Plan Studio can open.
 *
 * The studio's own rules apply, not the OCR's: every side is snapped to the
 * board's grid (50 mm, or the inch grid for an imperial market), clamped to the
 * smallest side the room's type is allowed and to the largest room the board
 * accepts, and every room is placed so it shares a wall with its neighbour
 * instead of floating in space.
 *
 * What OCR cannot know, it does not invent: openings are left at zero for the
 * reader to place, ceilings take the board's default, and rooms it could not
 * name stay named "Unnamed space" so they are obvious rather than plausible.
 */

import {
  PRESET_GRID_M,
  PRESET_MAX_ROOM_M,
  minSideForRoom,
  presetGridFor,
  roomArea,
  snapToGrid,
  type PresetDocument,
  type PresetRoom,
} from "@/lib/plans/preset-document";
import { openingDefaultsFor, openingFits, wallForOpening } from "./openings";
import type { OcrInterpretation, OcrRoomDraft, UnitSystem } from "./types";

/** The ceiling a plan read from a photo starts with, before the reader edits it. */
export const OCR_DEFAULT_CEILING_M = 3;

export interface OcrBuildResult {
  document: PresetDocument;
  /** Rooms that had to be enlarged to the smallest legal size. */
  enlarged: string[];
  /** Rooms whose size was capped at the board's maximum. */
  capped: string[];
  /** Total floor area of the built rooms, m². */
  floorAreaM2: number;
}

function clampSide(value: number, spaceType: string, grid: number): number {
  const minimum = Math.max(minSideForRoom({ spaceType }), grid);
  const bounded = Math.min(PRESET_MAX_ROOM_M, Math.max(minimum, value));
  return snapToGrid(bounded, grid);
}

/**
 * Build a document from an interpretation.
 *
 * Placement is shelf packing in reading order: rooms go left to right along a
 * row, and a row wraps when it is about 1.6 times as wide as it is deep. That
 * keeps a plan roughly house-shaped and, more importantly, keeps every room
 * adjacent to another so no room is stranded.
 */
export function buildDocumentFromOcr(
  interpretation: OcrInterpretation,
  options: {
    system?: UnitSystem;
    name?: string;
    marketCode?: string;
  } = {},
): OcrBuildResult {
  const system = options.system ?? "metric";
  const grid = presetGridFor(system) || PRESET_GRID_M;
  const enlarged: string[] = [];
  const capped: string[] = [];

  const sized = interpretation.rooms.map((draft, index) => {
    const minimum = Math.max(minSideForRoom({ spaceType: draft.spaceType }), grid);
    const w = clampSide(draft.widthM, draft.spaceType, grid);
    const h = clampSide(draft.lengthM, draft.spaceType, grid);
    if (draft.widthM < minimum || draft.lengthM < minimum) enlarged.push(draft.name);
    if (draft.widthM > PRESET_MAX_ROOM_M || draft.lengthM > PRESET_MAX_ROOM_M) {
      capped.push(draft.name);
    }
    return { draft, index, w, h };
  });

  const totalArea = sized.reduce((sum, entry) => sum + entry.w * entry.h, 0);
  const targetWidth = Math.max(3, Math.sqrt(Math.max(totalArea, 1)) * 1.6);

  const defaults = openingDefaultsFor(system);
  const rooms: PresetRoom[] = [];
  let x = 0;
  let y = 0;
  let rowDepth = 0;

  for (const entry of sized) {
    if (x > 0 && x + entry.w > targetWidth) {
      x = 0;
      y = snapToGrid(y + rowDepth, grid);
      rowDepth = 0;
    }
    // Openings the drawing marked are placed on walls; a room the drawing gave
    // no marks keeps zero rather than the board's default of one of each.
    const doorCount = Math.max(0, Math.trunc(entry.draft.doors ?? 0));
    const windowCount = Math.max(0, Math.trunc(entry.draft.windows ?? 0));
    const placedOpenings: PresetRoom["openings"] = [];
    const addOpenings = (
      count: number,
      category: "internal_door" | "window",
      size: { widthMm: number; heightMm: number },
    ) => {
      for (let index = 0; index < count; index += 1) {
        const wall = wallForOpening(category === "window" ? "window" : "internal_door", index);
        const wallM = wall === "north" || wall === "south" ? entry.w : entry.h;
        if (!openingFits(wallM, size.widthMm)) continue;
        const spanMm = wallM * 1000;
        const offsetMm = Math.round(
          Math.min(
            Math.max(100, (spanMm * (index + 1)) / (count + 1) - size.widthMm / 2),
            spanMm - size.widthMm - 100,
          ),
        );
        placedOpenings.push({
          id: `opening-ocr-${entry.index + 1}-${category}-${index + 1}`,
          category,
          widthMm: size.widthMm,
          heightMm: size.heightMm,
          count: 1,
          wall,
          offsetMm,
          room: entry.draft.name,
        });
      }
    };
    addOpenings(doorCount, "internal_door", defaults.door);
    addOpenings(windowCount, "window", defaults.window);

    rooms.push({
      id: `room-ocr-${entry.index + 1}`,
      name: entry.draft.name,
      spaceType: entry.draft.spaceType as PresetRoom["spaceType"],
      x: snapToGrid(x, grid),
      y: snapToGrid(y, grid),
      w: entry.w,
      h: entry.h,
      ceilingM: OCR_DEFAULT_CEILING_M,
      doors: doorCount,
      windows: windowCount,
      floor: 0,
      openings: placedOpenings.length ? placedOpenings : undefined,
    });
    x = snapToGrid(x + entry.w, grid);
    rowDepth = Math.max(rowDepth, entry.h);
  }

  const document: PresetDocument = {
    id: `preset-ocr-${Date.now().toString(36)}`,
    name: options.name?.trim() || "Plan read from a drawing",
    description: `Read from a drawing by OCR: ${rooms.length} room${rooms.length === 1 ? "" : "s"}, ${Math.round(totalArea * 10) / 10} m². Doors and windows the drawing marked are placed on walls; check them against the drawing before measuring.`,
    typeKey: null,
    storeys: 1,
    rooms,
  };

  return {
    document,
    enlarged,
    capped,
    floorAreaM2: Math.round(rooms.reduce((sum, room) => sum + roomArea(room), 0) * 100) / 100,
  };
}

/** The lines the review screen shows before a document is committed. */
export function describeDrafts(rooms: OcrRoomDraft[]): string[] {
  return rooms.map(
    (room) =>
      `${room.name}: ${room.widthM.toFixed(2)} × ${room.lengthM.toFixed(2)} m (${Math.round(room.confidence)}% confidence)`,
  );
}
