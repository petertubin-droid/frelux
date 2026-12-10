/**
 * Reading the doors and windows a drawing marks, and placing them on the board.
 */
import { describe, expect, it } from "vitest";
import {
  classifyOpeningCode,
  findOpenings,
  openingDefaultsFor,
  openingFits,
  parseOpeningSize,
  wallForOpening,
} from "../openings";
import { interpretPage } from "../parse";
import { buildDocumentFromOcr } from "../build";
import { validatePreset } from "@/lib/plans/preset-document";
import type { OcrPage } from "../types";

const word = (text: string, x: number, y: number, confidence = 92) => ({
  text,
  confidence,
  bbox: { x, y, w: Math.max(12, text.length * 9), h: 18 },
});

const line = (text: string, x = 100, y = 100, confidence = 92) => ({
  text,
  centre: { x, y },
  confidence,
});

describe("classifyOpeningCode", () => {
  it("knows door, window and entrance marks", () => {
    expect(classifyOpeningCode("D")).toBe("internal_door");
    expect(classifyOpeningCode("D1")).toBe("internal_door");
    expect(classifyOpeningCode("DR2")).toBe("internal_door");
    expect(classifyOpeningCode("W")).toBe("window");
    expect(classifyOpeningCode("W3")).toBe("window");
    expect(classifyOpeningCode("window")).toBe("window");
    expect(classifyOpeningCode("ED")).toBe("entrance_door");
    expect(classifyOpeningCode("main door")).toBe("entrance_door");
  });

  it("does not see an opening in a room label or a size", () => {
    expect(classifyOpeningCode("BEDROOM")).toBeNull();
    expect(classifyOpeningCode("3600")).toBeNull();
    expect(classifyOpeningCode("x")).toBeNull();
  });
});

describe("parseOpeningSize", () => {
  it("reads a size in millimetres and in feet and inches", () => {
    expect(parseOpeningSize("900 x 2100", "metric")).toEqual({
      widthMm: 900,
      heightMm: 2100,
    });
    expect(parseOpeningSize("36\" x 80\"", "imperial")).toEqual({
      widthMm: 914,
      heightMm: 2032,
    });
  });

  it("returns nothing when there is no size to read", () => {
    expect(parseOpeningSize("D1", "metric")).toBeNull();
  });
});

describe("findOpenings", () => {
  it("reads a mark with its size", () => {
    const { openings, unsized } = findOpenings([line("D1 900 x 2100")], "metric");
    expect(openings).toHaveLength(1);
    expect(openings[0].category).toBe("internal_door");
    expect(openings[0].widthMm).toBe(900);
    expect(openings[0].sizedByDefault).toBe(false);
    expect(unsized).toEqual([]);
  });

  it("gives a mark with no size the market's own size, and says so", () => {
    const { openings, unsized } = findOpenings([line("W2")], "imperial");
    expect(openings[0].widthMm).toBe(openingDefaultsFor("imperial").window.widthMm);
    expect(openings[0].sizedByDefault).toBe(true);
    expect(unsized.join(" ")).toMatch(/size assumed/);
  });

  it("does not treat a room dimension as an opening", () => {
    const { openings } = findOpenings([line("3600 x 4200")], "metric");
    expect(openings).toEqual([]);
  });
});

describe("placement", () => {
  it("keeps a door off the wall it would not fit in", () => {
    expect(openingFits(0.6, 900)).toBe(false);
    expect(openingFits(3.6, 900)).toBe(true);
  });

  it("puts windows on the outside walls and the entrance at the front", () => {
    expect(wallForOpening("window", 0)).toBe("north");
    expect(wallForOpening("window", 1)).toBe("east");
    expect(wallForOpening("entrance_door", 0)).toBe("south");
  });
});

describe("from a drawing to a board with openings", () => {
  const page: OcrPage = {
    widthPx: 1000,
    heightPx: 1000,
    confidence: 90,
    words: [
      word("BEDROOM", 100, 100),
      word("3600", 100, 125),
      word("x", 145, 125),
      word("4200", 165, 125),
      word("D1", 150, 200),
      word("W1", 150, 300),
      word("LIVING", 600, 100),
      word("ROOM", 665, 100),
      word("4.2", 600, 125),
      word("x", 632, 125),
      word("5.0", 650, 125),
      word("D2", 660, 200),
    ],
  };

  it("counts the marks each room carries", () => {
    const result = interpretPage(page, "metric");
    const bedroom = result.rooms.find((room) => room.name === "Bedroom");
    const living = result.rooms.find((room) => room.name === "Living Room");
    expect(bedroom?.doors).toBe(1);
    expect(bedroom?.windows).toBe(1);
    expect(living?.doors).toBe(1);
    expect(result.unsizedOpenings.length).toBe(3);
  });

  it("places them on walls of the room, inside the wall", () => {
    const result = interpretPage(page, "metric");
    const { document } = buildDocumentFromOcr(result);
    const bedroom = document.rooms.find((room) => room.name === "Bedroom")!;
    expect(bedroom.doors).toBe(1);
    expect(bedroom.windows).toBe(1);
    expect(bedroom.openings?.length).toBe(2);
    for (const opening of bedroom.openings ?? []) {
      const wallM = opening.wall === "north" || opening.wall === "south" ? bedroom.w : bedroom.h;
      expect(opening.offsetMm).toBeGreaterThanOrEqual(0);
      expect(opening.offsetMm + opening.widthMm).toBeLessThanOrEqual(Math.round(wallM * 1000) + 1);
    }
    const errors = validatePreset(document).filter((issue) => issue.level === "error");
    expect(errors).toEqual([]);
  });

  it("keeps a room with no marks free of openings", () => {
    const bare: OcrPage = {
      widthPx: 600,
      heightPx: 600,
      confidence: 90,
      words: [
        word("STORE", 100, 100),
        word("2.4", 100, 125),
        word("x", 132, 125),
        word("3.0", 150, 125),
      ],
    };
    const { document } = buildDocumentFromOcr(interpretPage(bare, "metric"));
    expect(document.rooms[0].doors).toBe(0);
    expect(document.rooms[0].windows).toBe(0);
    expect(document.rooms[0].openings).toBeUndefined();
  });
});
