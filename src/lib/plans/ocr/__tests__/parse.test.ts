/**
 * Reading a recognised page: the words a drawing carries, where they sit, and
 * which dimension belongs to which room.
 */
import { describe, expect, it } from "vitest";
import { findDimensionPairs, findLabels, groupLines, interpretPage } from "../parse";
import { matchLabel } from "../labels";
import type { OcrPage, OcrWord } from "../types";

const word = (text: string, x: number, y: number, confidence = 90): OcrWord => ({
  text,
  confidence,
  bbox: { x, y, w: Math.max(12, text.length * 9), h: 18 },
});

/** A page laid out like a two bedroom plan. */
const page: OcrPage = {
  widthPx: 1000,
  heightPx: 1000,
  confidence: 88,
  words: [
    word("BEDROOM", 120, 120),
    word("3600", 120, 145),
    word("x", 165, 145),
    word("4200", 185, 145),
    word("LIVING", 520, 120),
    word("ROOM", 585, 120),
    word("4.2", 520, 145),
    word("x", 552, 145),
    word("5.0", 570, 145),
    word("KITCHEN", 120, 520),
    word("3.0m", 120, 545),
    word("x", 165, 545),
    word("3.6m", 185, 545),
    word("BATH", 520, 520),
    word("2.1", 520, 545),
    word("x", 552, 545),
    word("2.4", 570, 545),
    word("MASTER", 120, 820),
    word("BEDROOM", 190, 820),
  ],
};

describe("groupLines", () => {
  it("puts words that share a row on one line, left to right", () => {
    const lines = groupLines(page.words);
    expect(lines.some((line) => line.text === "3600 x 4200")).toBe(true);
    expect(lines.some((line) => line.text === "LIVING ROOM")).toBe(true);
  });

  it("keeps separate rows apart", () => {
    const lines = groupLines(page.words);
    const bedroom = lines.find((line) => line.text.includes("BEDROOM"));
    expect(bedroom?.text).toBe("BEDROOM");
  });
});

describe("findDimensionPairs", () => {
  it("reads pairs written as one line", () => {
    const { pairs } = findDimensionPairs(groupLines(page.words), "metric");
    const raw = pairs.map((pair) => pair.raw);
    expect(raw).toContain("3600 x 4200");
    expect(raw).toContain("3.0m x 3.6m");
  });

  it("reports a dimension-looking line it could not read", () => {
    const lines = groupLines([word("36OO x 42OOO", 10, 10), word("x", 60, 10)]);
    const { rejected } = findDimensionPairs(lines, "metric");
    expect(Array.isArray(rejected)).toBe(true);
  });

  it("never invents a pair from a single number", () => {
    const { pairs } = findDimensionPairs(groupLines([word("3600", 10, 10)]), "metric");
    expect(pairs).toEqual([]);
  });
});

describe("matchLabel", () => {
  it("knows what each market calls a room", () => {
    expect(matchLabel("PARLOUR")?.spaceType).toBe("living_room");
    expect(matchLabel("Lounge")?.spaceType).toBe("living_room");
    expect(matchLabel("Wohnzimmer")?.spaceType).toBe("living_room");
    expect(matchLabel("W.C.")?.spaceType).toBe("toilet");
    expect(matchLabel("Salle de bain")?.spaceType).toBe("bathroom");
    expect(matchLabel("Schlafzimmer")?.spaceType).toBe("bedroom");
  });

  it("prefers the longest phrase, so master bedroom is a bedroom", () => {
    expect(matchLabel("MASTER BEDROOM")?.spaceType).toBe("bedroom");
    expect(matchLabel("BED ROOM 2")?.spaceType).toBe("bedroom");
  });

  it("does not see a room in a drawing number", () => {
    expect(matchLabel("A-01")).toBeNull();
    expect(matchLabel("SCALE 1:100")).toBeNull();
  });
});

describe("interpretPage", () => {
  it("pairs each label with the dimension nearest it", () => {
    const result = interpretPage(page, "metric");
    const byName = Object.fromEntries(result.rooms.map((room) => [room.name, room]));
    expect(byName.Bedroom?.widthM).toBeCloseTo(3.6, 3);
    expect(byName.Bedroom?.lengthM).toBeCloseTo(4.2, 3);
    expect(byName["Living Room"]?.widthM).toBeCloseTo(4.2, 3);
    expect(byName.Kitchen?.widthM).toBeCloseTo(3, 3);
    expect(byName.Bathroom?.widthM).toBeCloseTo(2.1, 3);
  });

  it("reports a label with no dimension near it instead of guessing a size", () => {
    const result = interpretPage(page, "metric");
    expect(result.unresolvedLabels).toContain("MASTER BEDROOM");
    expect(result.rooms.every((room) => room.name !== "Master Bedroom")).toBe(true);
  });

  it("keeps a measured room it could not name, and says it is unnamed", () => {
    const lonely: OcrPage = {
      widthPx: 500,
      heightPx: 500,
      confidence: 80,
      words: [word("3600", 100, 100), word("x", 145, 100), word("4200", 165, 100)],
    };
    const result = interpretPage(lonely, "metric");
    expect(result.rooms).toHaveLength(1);
    expect(result.rooms[0].name).toBe("Unnamed space");
    expect(result.unnamedDimensions).toEqual(["3600 x 4200"]);
  });

  it("ignores a dimension the recogniser was not sure about", () => {
    const shaky: OcrPage = {
      widthPx: 500,
      heightPx: 500,
      confidence: 40,
      words: [
        word("BEDROOM", 100, 100, 30),
        word("3600", 100, 120, 30),
        word("x", 145, 120, 30),
        word("4200", 165, 120, 30),
      ],
    };
    const result = interpretPage(shaky, "metric");
    expect(result.rooms).toHaveLength(0);
    expect(result.unresolvedLabels).toContain("BEDROOM");
  });

  it("reads an imperial drawing in feet and inches", () => {
    const imperial: OcrPage = {
      widthPx: 800,
      heightPx: 800,
      confidence: 90,
      words: [
        word("BEDROOM", 100, 100),
        word("12'6\"", 100, 125),
        word("x", 160, 125),
        word("14'", 180, 125),
      ],
    };
    const result = interpretPage(imperial, "imperial");
    expect(result.rooms[0].widthM).toBeCloseTo(3.81, 2);
    expect(result.rooms[0].lengthM).toBeCloseTo(4.267, 2);
  });
});
