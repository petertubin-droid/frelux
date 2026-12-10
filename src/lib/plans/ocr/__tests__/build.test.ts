/**
 * The board the studio will open: grid-snapped, legal, non-overlapping, and
 * honest about what it had to change.
 */
import { describe, expect, it } from "vitest";
import { buildDocumentFromOcr } from "../build";
import {
  roomArea,
  roomsOverlap,
  validatePreset,
} from "@/lib/plans/preset-document";
import type { OcrInterpretation } from "../types";

const draft = (
  name: string,
  spaceType: string,
  widthM: number,
  lengthM: number,
): OcrInterpretation["rooms"][number] => ({
  name,
  spaceType,
  widthM,
  lengthM,
  confidence: 88,
  raw: `${name} ${widthM} x ${lengthM}`,
});

const interpretation = (
  rooms: OcrInterpretation["rooms"],
): OcrInterpretation => ({
  rooms,
  unresolvedLabels: [],
  unnamedDimensions: [],
  rejectedText: [],
  unsizedOpenings: [],
  areaOnlyRooms: [],
  duplicateDimensions: [],
  faintDimensions: [],
  confidence: 88,
});

describe("buildDocumentFromOcr", () => {
  it("snaps every side to the board's grid", () => {
    const { document } = buildDocumentFromOcr(
      interpretation([draft("Bedroom", "bedroom", 3.62, 4.18)]),
    );
    const room = document.rooms[0];
    expect(room.w * 20).toBeCloseTo(Math.round(room.w * 20), 6);
    expect(room.h * 20).toBeCloseTo(Math.round(room.h * 20), 6);
    expect(room.w).toBeCloseTo(3.6, 2);
    expect(room.h).toBeCloseTo(4.2, 2);
  });

  it("uses the inch grid in an imperial market", () => {
    const { document } = buildDocumentFromOcr(
      interpretation([draft("Bedroom", "bedroom", 3.81, 4.267)]),
      { system: "imperial" },
    );
    const room = document.rooms[0];
    // An inch grid, stored to the millimetre the board keeps: 3.81 m is 150 in,
    // 4.267 m is 168 in, and the stored value is within a millimetre of both.
    expect(
      Math.abs(room.w / 0.0254 - Math.round(room.w / 0.0254)),
    ).toBeLessThan(0.05);
    expect(
      Math.abs(room.h / 0.0254 - Math.round(room.h / 0.0254)),
    ).toBeLessThan(0.05);
    expect(Math.round(room.w / 0.0254)).toBe(150);
    expect(Math.round(room.h / 0.0254)).toBe(168);
  });

  it("enlarges a room that is below the smallest legal size, and says which", () => {
    const { document, enlarged } = buildDocumentFromOcr(
      interpretation([draft("Store", "store", 0.4, 0.5)]),
    );
    expect(document.rooms[0].w).toBeGreaterThanOrEqual(1);
    expect(enlarged).toContain("Store");
  });

  it("caps a room over the board's maximum, and says which", () => {
    const { document, capped } = buildDocumentFromOcr(
      interpretation([draft("Hall", "other", 45, 4)]),
    );
    expect(document.rooms[0].w).toBeLessThanOrEqual(30);
    expect(capped).toContain("Hall");
  });

  it("places rooms without overlapping any of them", () => {
    const { document } = buildDocumentFromOcr(
      interpretation([
        draft("Bedroom", "bedroom", 3.6, 4.2),
        draft("Living Room", "living_room", 4.2, 5),
        draft("Kitchen", "kitchen", 3, 3.6),
        draft("Bathroom", "bathroom", 2.1, 2.4),
      ]),
    );
    const rooms = document.rooms;
    for (let i = 0; i < rooms.length; i += 1) {
      for (let j = i + 1; j < rooms.length; j += 1) {
        expect(
          roomsOverlap(rooms[i], rooms[j]),
          `${rooms[i].name}/${rooms[j].name}`,
        ).toBe(false);
      }
    }
  });

  it("produces a board the studio's own validator accepts", () => {
    const { document } = buildDocumentFromOcr(
      interpretation([
        draft("Bedroom", "bedroom", 3.6, 4.2),
        draft("Living Room", "living_room", 4.2, 5),
        draft("Kitchen", "kitchen", 3, 3.6),
      ]),
    );
    const errors = validatePreset(document).filter(
      (issue) => issue.level === "error",
    );
    expect(errors).toEqual([]);
  });

  it("invents no openings and keeps the area it reports", () => {
    const { document, floorAreaM2 } = buildDocumentFromOcr(
      interpretation([
        draft("Bedroom", "bedroom", 3.6, 4.2),
        draft("Kitchen", "kitchen", 3, 3.6),
      ]),
    );
    expect(
      document.rooms.every((room) => room.doors === 0 && room.windows === 0),
    ).toBe(true);
    const sum = document.rooms.reduce(
      (total, room) => total + roomArea(room),
      0,
    );
    expect(floorAreaM2).toBeCloseTo(sum, 2);
    expect(document.description).toMatch(
      /Doors and windows the drawing marked are placed/,
    );
  });

  it("keeps an unnamed room obviously unnamed", () => {
    const { document } = buildDocumentFromOcr(
      interpretation([draft("Unnamed space", "other", 3, 3)]),
    );
    expect(document.rooms[0].name).toBe("Unnamed space");
  });
});
