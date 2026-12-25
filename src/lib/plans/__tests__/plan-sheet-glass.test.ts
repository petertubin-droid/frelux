/**
 * The printed sheet glazes its windows the way the Plan Studio board does
 * (2026-12-25): a pale band of glass across the cut, and the window drawn in
 * window blue. Before, a printed window was two bare lines, so in a black and
 * white wall it read as a gap.
 */
import { describe, expect, it } from "vitest";

import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import {
  GLASS_BAND_SHARE,
  WINDOW_GLASS,
  WINDOW_INK,
} from "@/lib/plans/opening-ink";
import { addWall, addWallOpening } from "@/lib/plans/partition-walls";
import { planSheet } from "@/lib/plans/plan-sheet";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import { documentFromPlan, type PresetDocument } from "@/lib/plans/preset-document";

const parse = (svg: string) => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
  return doc.documentElement;
};

const bungalow = (): PresetDocument => {
  const type = BUILDING_TYPE_CATALOGUE.find((e) => e.key === "3br-bungalow")!;
  return documentFromPlan(buildPlanSpecifications(type, "NG")[0]);
};

describe("windows on the printed sheet", () => {
  it("lays a pale glass band under every window in a room wall, and none under a door", () => {
    const svg = parse(planSheet(bungalow()).svg);
    const windows = [...svg.querySelectorAll('[data-opening][data-category="window"]')];
    const doors = [...svg.querySelectorAll('[data-opening]:not([data-category="window"])')];
    expect(windows.length).toBeGreaterThan(0);
    expect(doors.length).toBeGreaterThan(0);
    const glass = [...svg.querySelectorAll("[data-opening-glass]")];
    expect(glass).toHaveLength(windows.length);
    for (const band of glass) {
      expect(band.getAttribute("stroke")).toBe(WINDOW_GLASS);
      expect(band.getAttribute("stroke-linecap")).toBe("butt");
      // Narrower than the white cut, so the cut's edges still show the wall opened.
      expect(Number(band.getAttribute("stroke-width"))).toBeCloseTo(
        0.9 * GLASS_BAND_SHARE,
        2,
      );
    }
  });

  it("puts the glass under the window's marks, never over them", () => {
    const svg = planSheet(bungalow()).svg;
    const doc = parse(svg);
    const first = doc.querySelector('[data-opening][data-category="window"]')!;
    const band = first.previousElementSibling!;
    expect(band.hasAttribute("data-opening-glass")).toBe(true);
  });

  it("draws every part of a window in the board's window blue", () => {
    const svg = parse(planSheet(bungalow()).svg);
    const marks = [
      ...svg.querySelectorAll('[data-opening][data-category="window"] [data-mark]'),
    ];
    expect(marks.length).toBeGreaterThan(0);
    for (const mark of marks) expect(mark.getAttribute("stroke")).toBe(WINDOW_INK);
  });

  it("leaves doors in their own ink", () => {
    const svg = parse(planSheet(bungalow()).svg);
    const leaf = svg.querySelector('[data-opening]:not([data-category="window"]) [data-mark="leaf"]');
    expect(leaf?.getAttribute("stroke")).not.toBe(WINDOW_INK);
  });

  it("glazes a window in a hand-drawn wall between two blue lines", () => {
    const base = bungalow();
    const drawn = addWall(base, { x: 1, y: 1 }, { x: 1, y: 5 });
    const wall = drawn.partitions![drawn.partitions!.length - 1];
    const withWindow = addWallOpening(drawn, wall.id, {
      category: "window",
      widthMm: 1200,
    });
    const svg = parse(planSheet(withWindow).svg);
    const roomWindows = svg.querySelectorAll('[data-opening][data-category="window"]').length;
    const glass = [...svg.querySelectorAll("[data-opening-glass]")];
    // One more band than the rooms' windows: the hand-drawn wall's.
    expect(glass).toHaveLength(roomWindows + 1);
    const lines = [...svg.querySelectorAll("[data-wall-window-line]")];
    expect(lines).toHaveLength(2);
    for (const line of lines) expect(line.getAttribute("stroke")).toBe(WINDOW_INK);
  });

  it("matches the board's glass colour exactly", () => {
    expect(WINDOW_GLASS).toBe("#e0f2fe");
    expect(WINDOW_INK).toBe("#0284c7");
  });
});
