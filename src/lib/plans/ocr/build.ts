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
  judgeLongSpan,
  minSideForRoom,
  presetGridFor,
  roomArea,
  snapToGrid,
  type PresetDocument,
  type PresetRoom,
} from "@/lib/plans/preset-document";
import { openingDefaultsFor, openingFits, wallForOpening } from "./openings";
import { formatLengthFor } from "./units";
import type { OcrInterpretation, OcrRoomDraft, UnitSystem } from "./types";

/** The ceiling a plan read from a photo starts with, before the reader edits it. */
export const OCR_DEFAULT_CEILING_M = 3;

export interface OcrBuildResult {
  document: PresetDocument;
  /** Rooms that had to be enlarged to the smallest legal size. */
  enlarged: string[];
  /** Rooms whose size was capped at the board's maximum. */
  capped: string[];
  /** Rooms kept with a side over 30 m that is plausible but should be checked. */
  longSpan: string[];
  /**
   * Rooms of a kind that is never 30 m long (bedroom, toilet...) read with a
   * side over 30 m: almost always a lost decimal point. Kept as read, never
   * silently changed, and listed with the likely intended size.
   */
  suspectDecimal: string[];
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
  const longSpan: string[] = [];
  const suspectDecimal: string[] = [];

  const sized = interpretation.rooms.map((draft, index) => {
    const minimum = Math.max(
      minSideForRoom({ spaceType: draft.spaceType }),
      grid,
    );
    const w = clampSide(draft.widthM, draft.spaceType, grid);
    const h = clampSide(draft.lengthM, draft.spaceType, grid);
    if (draft.widthM < minimum || draft.lengthM < minimum)
      enlarged.push(draft.name);
    if (draft.widthM > PRESET_MAX_ROOM_M || draft.lengthM > PRESET_MAX_ROOM_M) {
      capped.push(draft.name);
    } else {
      const verdict = judgeLongSpan(draft, [draft.widthM, draft.lengthM]);
      if (verdict.kind === "slipped-decimal") {
        suspectDecimal.push(
          `${draft.name} (${verdict.sideM} m, maybe ${verdict.suggestedM} m)`,
        );
      } else if (verdict.kind === "long-span") {
        longSpan.push(`${draft.name} (${verdict.sideM} m)`);
      }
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
    // Openings the drawing marked are placed on walls, at the size the drawing
    // wrote beside each mark (or the market size it names in the review); a
    // room the drawing gave no marks keeps zero rather than the board's default
    // of one of each.
    type Wanted = {
      category: "internal_door" | "entrance_door" | "window";
      widthMm: number;
      heightMm: number;
    };
    const wanted: Wanted[] = entry.draft.openings?.length
      ? entry.draft.openings.map((opening) => ({
          category: opening.category,
          widthMm: opening.widthMm,
          heightMm: opening.heightMm,
        }))
      : [
          ...Array.from(
            { length: Math.max(0, Math.trunc(entry.draft.doors ?? 0)) },
            () => ({
              category: "internal_door" as const,
              ...defaults.door,
            }),
          ),
          ...Array.from(
            { length: Math.max(0, Math.trunc(entry.draft.windows ?? 0)) },
            () => ({
              category: "window" as const,
              ...defaults.window,
            }),
          ),
        ];
    const placedOpenings: NonNullable<PresetRoom["openings"]> = [];
    const perWall = new Map<string, Wanted[]>();
    const indexInCategory = new Map<string, number>();
    const assigned = wanted.map((opening) => {
      const index = indexInCategory.get(opening.category) ?? 0;
      indexInCategory.set(opening.category, index + 1);
      const wall = wallForOpening(opening.category, index);
      perWall.set(wall, [...(perWall.get(wall) ?? []), opening]);
      return { opening, wall };
    });
    const usedOnWall = new Map<string, number>();
    assigned.forEach(({ opening, wall }, order) => {
      const wallM = wall === "north" || wall === "south" ? entry.w : entry.h;
      if (!openingFits(wallM, opening.widthMm)) return;
      const onWall = perWall.get(wall) ?? [opening];
      const slot = usedOnWall.get(wall) ?? 0;
      usedOnWall.set(wall, slot + 1);
      const spanMm = wallM * 1000;
      const offsetMm = Math.round(
        Math.max(
          100,
          Math.min(
            (spanMm * (slot + 1)) / (onWall.length + 1) - opening.widthMm / 2,
            spanMm - opening.widthMm - 100,
          ),
        ),
      );
      placedOpenings.push({
        id: `opening-ocr-${entry.index + 1}-${opening.category}-${order + 1}`,
        category: opening.category,
        widthMm: opening.widthMm,
        heightMm: opening.heightMm,
        count: 1,
        wall,
        offsetMm,
        room: entry.draft.name,
      });
    });
    const doorCount = wanted.filter((o) => o.category !== "window").length;
    const windowCount = wanted.length - doorCount;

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
    description: `Read from a drawing by OCR: ${rooms.length} room${rooms.length === 1 ? "" : "s"}, ${formatAreaFor(system, totalArea)}. Doors and windows the drawing marked are placed on walls; check them against the drawing before measuring.`,
    typeKey: null,
    storeys: 1,
    rooms,
  };

  return {
    document,
    enlarged,
    capped,
    longSpan,
    suspectDecimal,
    floorAreaM2:
      Math.round(rooms.reduce((sum, room) => sum + roomArea(room), 0) * 100) /
      100,
  };
}

/** A floor area in the visitor's own system. */
export function formatAreaFor(
  system: UnitSystem,
  squareMetres: number,
): string {
  if (system === "imperial")
    return `${Math.round(squareMetres / 0.09290304)} sq ft`;
  return `${Math.round(squareMetres * 10) / 10} m²`;
}

/** The lines the review screen shows before a document is committed, in the visitor's units. */
export function describeDrafts(
  rooms: OcrRoomDraft[],
  system: UnitSystem = "metric",
): string[] {
  return rooms.map(
    (room) =>
      `${room.name}: ${formatLengthFor(system, room.widthM)} × ${formatLengthFor(system, room.lengthM)} (${Math.round(room.confidence)}% confidence)`,
  );
}
