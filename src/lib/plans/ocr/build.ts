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
    rooms.push({
      id: `room-ocr-${entry.index + 1}`,
      name: entry.draft.name,
      spaceType: entry.draft.spaceType as PresetRoom["spaceType"],
      x: snapToGrid(x, grid),
      y: snapToGrid(y, grid),
      w: entry.w,
      h: entry.h,
      ceilingM: OCR_DEFAULT_CEILING_M,
      doors: 0,
      windows: 0,
      floor: 0,
    });
    x = snapToGrid(x + entry.w, grid);
    rowDepth = Math.max(rowDepth, entry.h);
  }

  const document: PresetDocument = {
    id: `preset-ocr-${Date.now().toString(36)}`,
    name: options.name?.trim() || "Plan read from a drawing",
    description: `Read from a drawing by OCR: ${rooms.length} room${rooms.length === 1 ? "" : "s"}, ${Math.round(totalArea * 10) / 10} m². Openings are not read from the drawing, so place them in the studio.`,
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
