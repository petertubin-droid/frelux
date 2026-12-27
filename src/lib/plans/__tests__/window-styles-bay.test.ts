/**
 * Window styles beyond the first six, and bay and bow windows that stand out
 * from the wall: the rules, the saved plan, the board marks and the sheet.
 */
import { describe, expect, it } from "vitest";
import {
  WINDOW_STYLES,
  bayFloorAreaM2,
  bayProjectionMm,
  glazedRunMm,
  openingStyleIssues,
  sizeForStyleChange,
  styleOptionsFor,
} from "@/lib/plans/opening-styles";
import { projectionOutline, openingMarks } from "@/lib/plans/preset-marks";
import {
  emptyPreset,
  parsePreset,
  serializePreset,
  updateOpening,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import {
  studioBays,
  studioDrawingGeometry,
  studioDrawingSvg,
} from "@/lib/plans/studio-drawing";

function withWindow(style: string, wall = "south", extra = {}): PresetDocument {
  const doc = emptyPreset();
  return {
    ...doc,
    rooms: [
      {
        id: "r1",
        name: "Living room",
        type: "living_room",
        x: 0,
        y: 0,
        w: 5,
        h: 4,
        openings: [
          {
            id: "w1",
            category: "window",
            wall,
            offsetMm: 1000,
            widthMm: 2100,
            heightMm: 1200,
            sillMm: 900,
            style,
            ...extra,
          },
        ],
      },
    ],
  } as unknown as PresetDocument;
}

describe("window styles", () => {
  it("offers every common window type, bay and bow included", () => {
    const values = styleOptionsFor("window").map((option) => option.value);
    for (const style of [
      "casement", "sliding", "fixed", "louvre", "frameless", "frameless_tall",
      "awning", "hopper", "tilt_turn", "pivot", "sash", "clerestory", "bay", "bow",
    ]) {
      expect(values).toContain(style);
    }
    expect(WINDOW_STYLES).toHaveLength(14);
  });

  it("moves a clerestory high in the wall, its head 100 mm under the ceiling", () => {
    const size = sizeForStyleChange(
      { category: "window", heightMm: 1200, sillMm: 900, style: "casement" },
      "clerestory",
      2700,
      { heightMm: 1200, sillMm: 900 },
    );
    expect(size.heightMm).toBe(600);
    expect((size.sillMm ?? 0) + size.heightMm).toBe(2600);
  });
});

describe("bay and bow windows", () => {
  it("measures a splayed bay: front light, 45° cheeks, glass run and floor", () => {
    const bay = { category: "window" as const, widthMm: 2100, style: "bay" as const };
    expect(bayProjectionMm(bay)).toBe(600);
    // 900 mm front plus two cheeks of 600·√2.
    expect(glazedRunMm(bay)).toBe(Math.round(900 + 2 * 600 * Math.SQRT2));
    expect(bayFloorAreaM2(bay)).toBeCloseTo(0.9, 5);
  });

  it("keeps a projection between 300 and 1200 mm, and none for a flat window", () => {
    expect(bayProjectionMm({ category: "window", style: "bow", projectionMm: 5000 })).toBe(1200);
    expect(bayProjectionMm({ category: "window", style: "bay", projectionMm: 50 })).toBe(300);
    expect(bayProjectionMm({ category: "window", style: "casement", projectionMm: 900 })).toBe(0);
  });

  it("refuses a bay too narrow to leave a front light between its cheeks", () => {
    const issues = openingStyleIssues(
      { id: "w", category: "window", wall: "south", offsetMm: 0, widthMm: 1500, style: "bay" },
      5000,
      [],
    );
    expect(issues.map((issue) => issue.code)).toContain("bay-front-too-narrow");
  });

  it("draws a bow as an arc that rises by its projection at the middle", () => {
    const outline = projectionOutline("bow", 2.4, 0.6);
    expect(outline[0]).toEqual([0, 0]);
    expect(outline[outline.length - 1][0]).toBeCloseTo(2.4, 3);
    expect(outline[6][1]).toBeCloseTo(0.6, 3);
  });

  it("draws the bay on the board outside the room, not inside the wall", () => {
    const doc = withWindow("bay");
    const room = doc.rooms[0];
    const marks = openingMarks(room, room.openings![0]);
    const frame = marks.find((mark) => mark.type === "path" && mark.role === "frame");
    expect(frame).toBeTruthy();
    const ys = [...(frame as { d: string }).d.matchAll(/[ML] [-\d.]+ ([-\d.]+)/g)].map((m) => Number(m[1]));
    // South wall at y = 4 m: the bay reaches 600 mm beyond it.
    expect(Math.max(...ys)).toBeCloseTo(4.6, 2);
    expect(Math.min(...ys)).toBeCloseTo(4, 2);
  });

  it("saves and reopens the projection, and drops it when the window is made flat", () => {
    const doc = withWindow("bow", "south", { projectionMm: 800 });
    const reopened = parsePreset(serializePreset(doc));
    expect(reopened?.rooms[0].openings?.[0].projectionMm).toBe(800);
    const flat = updateOpening(doc, "r1", "w1", { style: "casement" });
    expect(flat.rooms[0].openings?.[0].projectionMm).toBeUndefined();
    const clamped = updateOpening(doc, "r1", "w1", { projectionMm: 4000 });
    expect(clamped.rooms[0].openings?.[0].projectionMm).toBe(1200);
  });

  it("puts each bay on the drawing on the side of its wall", () => {
    const sides = (["south", "north", "east", "west"] as const).map(
      (wall) => studioBays(withWindow("bay", wall))[0].side,
    );
    expect(sides).toEqual(["front", "rear", "right", "left"]);
  });

  it("makes room on the sheet for a bay that stands out past the top", () => {
    const drawn = studioDrawingGeometry(withWindow("bay", "north"));
    expect(drawn.document.rooms[0].y).toBeCloseTo(0.6, 5);
    expect(drawn.geometry.widthM).toBeGreaterThanOrEqual(4.6 - 1e-9);
    const svg = studioDrawingSvg(withWindow("bay", "north"));
    expect(svg).toContain("<svg");
  });
});
