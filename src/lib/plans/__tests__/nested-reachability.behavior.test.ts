import { describe, expect, it } from "vitest";
import {
  addRoom,
  emptyPreset,
  validatePreset,
  type PresetOpening,
} from "@/lib/plans/preset-document";

function nestedPlan(
  innerPatch: { doors?: number; openings?: PresetOpening[] } = {},
) {
  let doc = emptyPreset("Nested reachability", "GB");
  doc = addRoom(doc, {
    id: "outer",
    name: "Master bedroom",
    spaceType: "bedroom",
    x: 0,
    y: 0,
    w: 5,
    h: 4.5,
    doors: 1,
    windows: 1,
  });
  doc = addRoom(doc, {
    id: "inner",
    name: "Ensuite",
    spaceType: "bathroom",
    x: 0,
    y: 0,
    w: 2,
    h: 2,
    doors: innerPatch.doors ?? 0,
    windows: 0,
    openings: innerPatch.openings,
  });
  return doc;
}

describe("nested room reachability warning (nested-no-door)", () => {
  it("warns when a nested inner room has no doors or non-window openings", () => {
    const issues = validatePreset(nestedPlan({ doors: 0 }));
    const warning = issues.find((i) => i.code === "nested-no-door");
    expect(warning).toBeDefined();
    expect(warning?.level).toBe("warning");
    expect(warning?.message).toContain("Ensuite");
    expect(warning?.message).toContain("Master bedroom");
    expect(warning?.roomIds).toEqual(["outer", "inner"]);
  });

  it("still warns when the nested room only has a window opening", () => {
    const doc = nestedPlan({
      doors: 0,
      openings: [
        {
          id: "w1",
          wall: "north",
          offsetMm: 400,
          widthMm: 800,
          heightMm: 1000,
          count: 1,
          category: "window",
          label: "Window",
        },
      ],
    });
    expect(validatePreset(doc).some((i) => i.code === "nested-no-door")).toBe(
      true,
    );
  });

  it("clears nested-no-door when a door count is recorded", () => {
    const doc = nestedPlan({ doors: 1 });
    expect(validatePreset(doc).some((i) => i.code === "nested-no-door")).toBe(
      false,
    );
    expect(validatePreset(doc).some((i) => i.code === "nested-room")).toBe(
      true,
    );
  });

  it("clears nested-no-door when a placed door opening is added", () => {
    const doc = nestedPlan({
      doors: 0,
      openings: [
        {
          id: "d1",
          wall: "east",
          offsetMm: 500,
          widthMm: 800,
          heightMm: 2000,
          count: 1,
          category: "internal_door",
          label: "Door",
        },
      ],
    });
    expect(validatePreset(doc).some((i) => i.code === "nested-no-door")).toBe(
      false,
    );
  });
});
