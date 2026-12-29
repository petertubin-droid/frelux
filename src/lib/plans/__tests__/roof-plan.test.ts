/**
 * The roof plan sheet: what a builder reads, and what a screen reader says.
 *
 * The drawing has to carry the geometry the engine found, not a second version
 * of it: one dashed eaves outline, one bold line per crease, one slope arrow per
 * face, the pitch written once, and a title block whose figures match the
 * take-off. The description is the same roof in words.
 */
import { describe, expect, it } from "vitest";
import { buildParametricRoof } from "../roof-parametric";
import { describeRoof, roofPlanSheet, ROOF_PLAN_SCALES } from "../roof-plan";
import { SHEET_PAPER_MM } from "../plan-sheet";
import type { PresetRoom } from "../preset-document";

const room = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  floor = 0,
): PresetRoom =>
  ({
    id,
    name: id,
    spaceType: "bedroom",
    x,
    y,
    w,
    h,
    ceilingM: 3,
    doors: 1,
    windows: 1,
    floor,
  }) as PresetRoom;

const rooms = [room("a", 0, 0, 10, 4), room("b", 0, 4, 4, 6)];
const hip = buildParametricRoof(rooms, {
  style: "hip",
  pitchDeg: 25,
  overhangMm: 750,
  material: "longspan-045",
});
const sheet = roofPlanSheet(hip, rooms, {
  paper: "A3",
  title: "12 Adeola Street",
});

const count = (pattern: RegExp) => (sheet.svg.match(pattern) ?? []).length;

describe("the roof plan drawing", () => {
  it("is an SVG at a paper size and a standard scale", () => {
    expect(sheet.svg.startsWith("<svg")).toBe(true);
    expect(sheet.svg.endsWith("</svg>")).toBe(true);
    expect(sheet.widthMm).toBe(SHEET_PAPER_MM.A3.w);
    expect(sheet.heightMm).toBe(SHEET_PAPER_MM.A3.h);
    expect(ROOF_PLAN_SCALES).toContain(sheet.scale);
    expect(sheet.svg).toContain(`data-scale="${sheet.scale}"`);
  });

  it("draws the overhang as a dashed line outside the wall line", () => {
    expect(count(/data-eaves-line="true"/g)).toBe(1);
    expect(count(/data-wall-line="true"/g)).toBe(1);
    expect(sheet.svg).toMatch(/data-eaves-line="true"[^>]*stroke-dasharray=/);
    // The wall line is not dashed.
    expect(sheet.svg).not.toMatch(/data-wall-line="true"[^>]*stroke-dasharray/);
  });

  it("draws every crease the engine found, as a solid bold line", () => {
    expect(count(/data-crease="/g)).toBe(hip.creases.length);
    expect(count(/data-crease="ridge"/g)).toBe(
      hip.creases.filter((crease) => crease.kind === "ridge").length,
    );
    expect(count(/data-crease="hip"/g)).toBe(
      hip.creases.filter((crease) => crease.kind === "hip").length,
    );
    for (const kind of ["ridge", "hip", "valley"]) {
      const pattern = new RegExp(
        `data-crease="${kind}"[^>]*stroke-width="([0-9.]+)"`,
        "g",
      );
      for (const match of sheet.svg.matchAll(pattern))
        expect(Number(match[1])).toBeGreaterThanOrEqual(0.6);
    }
  });

  it("gives every valley a gutter line beside it", () => {
    const valleys = hip.creases.filter(
      (crease) => crease.kind === "valley",
    ).length;
    expect(count(/data-crease-gutter="true"/g)).toBe(valleys);
    expect(valleys).toBe(1);
  });

  it("puts a slope arrow on every face, pointing at its eave", () => {
    expect(count(/data-slope-arrow="true"/g)).toBe(hip.faces.length);
    expect(hip.faces.length).toBe(6);
  });

  it("writes the pitch and the overhang on the drawing", () => {
    expect(sheet.svg).toMatch(/data-pitch-label="true"[^>]*>25°/);
    expect(sheet.svg).toMatch(
      /data-overhang-label="true"[^>]*>750 mm overhang/,
    );
  });

  it("states the figures in the title block", () => {
    expect(sheet.svg).toContain("12 Adeola Street");
    expect(sheet.svg).toContain("Sloped area 106.20 m²");
    expect(sheet.svg).toContain("ridge 12.00 m");
    expect(sheet.svg).toContain("valley 4.10 m");
    expect(sheet.svg).toContain("Eaves run 46.00 m");
    expect(sheet.svg).toContain(`1:${sheet.scale}`);
  });

  it("carries a title and a description for a screen reader", () => {
    expect(sheet.svg).toContain('role="img"');
    expect(sheet.svg).toContain(
      'aria-labelledby="roof-plan-title roof-plan-desc"',
    );
    expect(sheet.svg).toContain(
      '<title id="roof-plan-title">12 Adeola Street</title>',
    );
    expect(sheet.svg).toContain(`<desc id="roof-plan-desc">`);
  });

  it("never draws a NaN or an undefined", () => {
    expect(sheet.svg).not.toMatch(/NaN|undefined|Infinity/);
  });

  it("draws a flat roof without creases or arrows", () => {
    const flat = buildParametricRoof(rooms, {
      style: "flat",
      pitchDeg: 25,
      overhangMm: 750,
    });
    const flatSheet = roofPlanSheet(flat, rooms, { paper: "A4" });
    expect(flatSheet.svg).not.toMatch(/data-crease=/);
    expect(flatSheet.svg).not.toMatch(/data-slope-arrow/);
    expect(flatSheet.svg).toContain("m² deck");
    expect(flatSheet.svg).not.toMatch(/NaN|undefined/);
  });

  it("draws a gable roof's full-length ridge", () => {
    const gable = buildParametricRoof([room("a", 0, 0, 10, 4)], {
      style: "gable",
      pitchDeg: 30,
      overhangMm: 600,
    });
    const gableSheet = roofPlanSheet(gable, [room("a", 0, 0, 10, 4)], {
      paper: "A4",
    });
    expect(gableSheet.svg).toMatch(/data-crease="ridge"/);
    expect(gableSheet.svg).toMatch(/>30°/);
    expect(gableSheet.svg).not.toMatch(/NaN|undefined/);
  });
});

describe("the roof plan in words", () => {
  it("describes the shape, the run, the areas and the creases", () => {
    expect(sheet.description).toContain("a hip roof at 25 degrees");
    expect(sheet.description).toContain("750 millimetre overhang");
    expect(sheet.description).toContain("runs 46.0 metres");
    expect(sheet.description).toContain("106.2 square metres of sloping roof");
    expect(sheet.description).toContain("2 ridges totalling 12.00 metres");
    expect(sheet.description).toContain("5 hips");
    expect(sheet.description).toContain("1 valley totalling 4.10 metres");
    expect(sheet.description).toContain("rises 1.28 metres");
  });

  it("says what a flat roof is instead of counting creases", () => {
    const flat = buildParametricRoof(rooms, { style: "flat" });
    const text = describeRoof(flat, null);
    expect(text).toContain("level deck inside a parapet");
    expect(text).not.toContain("ridges totalling");
  });

  it("passes the engine's own error through when there is nothing to roof", () => {
    const none = buildParametricRoof([], {});
    expect(describeRoof(none, null)).toMatch(/Add a room/);
    const emptySheet = roofPlanSheet(none, [], { paper: "A4" });
    expect(emptySheet.svg).not.toMatch(/NaN|undefined/);
  });
});
