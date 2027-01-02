/**
 * Slipped decimals after the 60 m limit (2027-01-02).
 *
 * Raising the limit from 30 m to 60 m let a real 45 m hall through, but also a
 * bedroom typed as 36 instead of 3.6. These tests follow both through the two
 * paths a person types or reads sizes into: publishing a template and reading a
 * plan from an image. A compact room (bedroom, toilet, kitchen, stair...) over
 * 30 m is refused with the likely intended size; a space that can be long is
 * allowed but flagged for a check; nothing at or under 30 m changes.
 */
import { describe, expect, it } from "vitest";

import { buildDocumentFromOcr } from "../ocr/build";
import type { OcrInterpretation } from "../ocr/types";
import { LONG_SPAN_REVIEW_M, judgeLongSpan } from "../preset-document";
import {
  canPublish,
  draftFromExtraction,
  isLongSpanConfirmed,
  validateDraft,
  type PresetDraft,
} from "../published-presets";
import { extractionFixture } from "./plan-preset-fixtures";

describe("judging a long side", () => {
  it("leaves every side up to 30 m alone, whatever the room", () => {
    expect(LONG_SPAN_REVIEW_M).toBe(30);
    for (const spaceType of ["bedroom", "toilet", "kitchen", "other"]) {
      expect(judgeLongSpan({ spaceType, name: "X" }, [30, 4]).kind).toBe("ok");
      expect(judgeLongSpan({ spaceType, name: "X" }, [3.6, 4.2]).kind).toBe("ok");
    }
  });

  it("calls a 36 m bedroom a slipped decimal and suggests 3.6 m", () => {
    expect(judgeLongSpan({ spaceType: "bedroom", name: "Bedroom 1" }, [36, 4])).toEqual({
      kind: "slipped-decimal",
      sideM: 36,
      suggestedM: 3.6,
    });
  });

  it("treats toilets, kitchens, stairs and balconies the same way", () => {
    for (const spaceType of ["toilet", "bathroom", "kitchen", "staircase", "balcony", "porch"]) {
      expect(judgeLongSpan({ spaceType, name: "Room" }, [42, 2]).kind).toBe("slipped-decimal");
    }
  });

  it("allows a long hall, warehouse or corridor but asks for a check", () => {
    expect(judgeLongSpan({ spaceType: "other", name: "Church Hall" }, [45, 18])).toEqual({
      kind: "long-span",
      sideM: 45,
    });
    expect(judgeLongSpan({ spaceType: "store", name: "Warehouse" }, [55, 20]).kind).toBe("long-span");
    expect(judgeLongSpan({ spaceType: "corridor", name: "Corridor" }, [34, 1.5]).kind).toBe("long-span");
  });

  it("lets a name say a compact type is really a large space", () => {
    expect(judgeLongSpan({ spaceType: "kitchen", name: "Banquet kitchen" }, [32, 8]).kind).toBe("long-span");
    expect(judgeLongSpan({ spaceType: "bedroom", name: "Dormitory ward" }, [40, 8]).kind).toBe("long-span");
  });

  it("ignores missing sizes instead of guessing", () => {
    expect(judgeLongSpan({ spaceType: "bedroom" }, [Number.NaN]).kind).toBe("ok");
    expect(judgeLongSpan({ spaceType: "bedroom" }, []).kind).toBe("ok");
  });
});

describe("publishing a template", () => {
  const base = (): PresetDraft => {
    const { draft } = draftFromExtraction(extractionFixture(), {
      name: "Typo check",
      typeKey: "1br-bungalow",
      tier: "economy",
      variantLabel: "C",
      sourceImageUrl: "https://storage.example/plan-presets/drawings/a.png",
      sourceImagePath: "drawings/a.png",
    });
    return {
      ...draft,
      rooms: draft.rooms.map((room) => ({
        ...room,
        lengthM: room.lengthM ?? 3,
        widthM: room.widthM ?? 3,
        confidence: null,
      })),
    };
  };
  const withRoom = (patch: Partial<PresetDraft["rooms"][number]>) => {
    const draft = base();
    return {
      ...draft,
      rooms: draft.rooms.map((room, i) => (i === 0 ? { ...room, ...patch } : room)),
    };
  };
  const issue = (draft: PresetDraft, code: string) =>
    validateDraft(draft).filter((entry) => entry.code === code);

  it("the fixture publishes as it is", () => {
    expect(canPublish(base())).toBe(true);
  });

  it("refuses a bedroom typed as 36 instead of 3.6 and names the fix", () => {
    const draft = withRoom({ name: "Bedroom 1", spaceType: "bedroom", lengthM: 36, widthM: 3.6 });
    const found = issue(draft, "room-side-suspect");
    expect(found).toHaveLength(1);
    expect(found[0].level).toBe("error");
    expect(found[0].message).toContain("36 m");
    expect(found[0].message).toContain("3.6 m");
    expect(found[0].target).toBe(draft.rooms[0].id);
    expect(canPublish(draft)).toBe(false);
  });

  it("publishes once the typo is corrected", () => {
    const draft = withRoom({ name: "Bedroom 1", spaceType: "bedroom", lengthM: 3.6, widthM: 3.6 });
    expect(issue(draft, "room-side-suspect")).toEqual([]);
    expect(canPublish(draft)).toBe(true);
  });

  it("publishes a real 45 m hall, with a warning to check it", () => {
    const draft = withRoom({ name: "Main hall", spaceType: "other", lengthM: 45, widthM: 18 });
    expect(issue(draft, "room-side-suspect")).toEqual([]);
    const warning = issue(draft, "long-span");
    expect(warning).toHaveLength(1);
    expect(warning[0].level).toBe("warning");
    expect(warning[0].message).toContain("45 m");
    expect(canPublish(draft)).toBe(true);
  });

  it("lets a bedroom-typed space publish when its name says it is a ward", () => {
    const draft = withRoom({ name: "Female ward", spaceType: "bedroom", lengthM: 36, widthM: 8 });
    expect(issue(draft, "room-side-suspect")).toEqual([]);
    expect(canPublish(draft)).toBe(true);
  });

  it("publishes a compact-typed room once its exact size is confirmed", () => {
    const draft = withRoom({ name: "Room 1", spaceType: "bedroom", lengthM: 36, widthM: 12, longSpanConfirmedM: 36 });
    expect(isLongSpanConfirmed(draft.rooms[0])).toBe(true);
    expect(issue(draft, "room-side-suspect")).toEqual([]);
    const note = issue(draft, "long-span-confirmed");
    expect(note).toHaveLength(1);
    expect(note[0].level).toBe("warning");
    expect(canPublish(draft)).toBe(true);
  });

  it("drops a confirmation when the size changes afterwards", () => {
    const draft = withRoom({ name: "Room 1", spaceType: "bedroom", lengthM: 38, widthM: 12, longSpanConfirmedM: 36 });
    expect(isLongSpanConfirmed(draft.rooms[0])).toBe(false);
    expect(issue(draft, "room-side-suspect")).toHaveLength(1);
    expect(canPublish(draft)).toBe(false);
  });

  it("ignores a malformed saved confirmation", () => {
    for (const bad of [null, Number.NaN, "36" as unknown as number]) {
      const draft = withRoom({ name: "Room 1", spaceType: "bedroom", lengthM: 36, widthM: 4, longSpanConfirmedM: bad });
      expect(canPublish(draft)).toBe(false);
    }
  });

  it("cannot confirm past the 60 m limit", () => {
    const draft = withRoom({ name: "Room 1", spaceType: "bedroom", lengthM: 3600, widthM: 4, longSpanConfirmedM: 3600 });
    expect(issue(draft, "room-too-large")).toHaveLength(1);
    expect(canPublish(draft)).toBe(false);
  });

  it("does not add a second error on top of the 60 m or millimetre refusal", () => {
    const draft = withRoom({ name: "Bedroom 1", spaceType: "bedroom", lengthM: 3600 });
    expect(issue(draft, "room-too-large")).toHaveLength(1);
    expect(issue(draft, "room-side-suspect")).toEqual([]);
  });

  it("raises nothing new for ordinary rooms at 30 m or less", () => {
    const draft = withRoom({ name: "Bedroom 1", spaceType: "bedroom", lengthM: 30, widthM: 4 });
    expect(issue(draft, "room-side-suspect")).toEqual([]);
    expect(issue(draft, "long-span")).toEqual([]);
  });
});

describe("reading a plan from an image", () => {
  const room = (name: string, spaceType: string, widthM: number, lengthM: number) => ({
    name,
    spaceType,
    widthM,
    lengthM,
    confidence: 88,
    raw: `${name} ${widthM} x ${lengthM}`,
  });
  const reading = (rooms: OcrInterpretation["rooms"]): OcrInterpretation => ({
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

  it("lists a bedroom read at 36 m with the likely 3.6 m, without changing it", () => {
    const result = buildDocumentFromOcr(reading([room("BEDROOM 1", "bedroom", 3.6, 36)]));
    expect(result.suspectDecimal).toEqual(["BEDROOM 1 (36 m, maybe 3.6 m)"]);
    expect(result.longSpan).toEqual([]);
    expect(result.capped).toEqual([]);
    const drawn = result.document.rooms[0];
    expect(Math.max(drawn.w, drawn.h)).toBeCloseTo(36, 3);
  });

  it("lists a 45 m hall for a check, not as a misread", () => {
    const result = buildDocumentFromOcr(reading([room("HALL", "other", 18, 45)]));
    expect(result.longSpan).toEqual(["HALL (45 m)"]);
    expect(result.suspectDecimal).toEqual([]);
  });

  it("keeps capped readings out of the new lists", () => {
    const result = buildDocumentFromOcr(reading([room("BEDROOM 2", "bedroom", 4, 80)]));
    expect(result.capped).toEqual(["BEDROOM 2"]);
    expect(result.suspectDecimal).toEqual([]);
    expect(result.longSpan).toEqual([]);
  });

  it("flags nothing in an ordinary house", () => {
    const result = buildDocumentFromOcr(
      reading([room("BEDROOM 1", "bedroom", 3.6, 4.2), room("KITCHEN", "kitchen", 3, 3.6)]),
    );
    expect(result.suspectDecimal).toEqual([]);
    expect(result.longSpan).toEqual([]);
  });
});
