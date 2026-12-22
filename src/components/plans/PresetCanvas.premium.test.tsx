/**
 * The board drawn as a drawing office draws it.
 *
 * Doors and windows were drawn room by room, under the next room's wall and
 * under the outer wall that is painted over everything, so a window on an
 * outside wall could not be seen at all. These tests hold the layering, the
 * look that tells an opening from a wall, and the clean board that writes
 * only what a reader needs.
 */
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { PresetCanvas } from "@/components/plans/PresetCanvas";
import {
  addOpening,
  addRoom,
  emptyPreset,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import type { PresetWall } from "@/lib/plans/partition-walls";

/** Two rooms side by side, a window on the lounge's outside north wall and a
 *  door in the wall the two rooms share. */
function plan(): PresetDocument {
  let d = emptyPreset("Test");
  d = addRoom(d, {
    id: "a",
    name: "Lounge",
    x: 0,
    y: 0,
    w: 4,
    h: 4,
    doors: 0,
    windows: 0,
  });
  d = addRoom(d, {
    id: "b",
    name: "Kitchen",
    x: 4,
    y: 0,
    w: 3,
    h: 4,
    doors: 0,
    windows: 0,
  });
  d = addOpening(d, "a", {
    category: "window",
    wall: "north",
    offsetMm: 1000,
    widthMm: 1200,
  });
  d = addOpening(d, "a", {
    category: "internal_door",
    wall: "east",
    offsetMm: 1000,
    widthMm: 900,
  });
  return d;
}

function board(
  props: Partial<React.ComponentProps<typeof PresetCanvas>> = {},
  document = plan(),
) {
  return render(
    <PresetCanvas
      document={document}
      selectedId={null}
      onSelect={() => {}}
      onMoveRoom={() => {}}
      onResizeRoom={() => {}}
      onMoveSegment={() => {}}
      {...props}
    />,
  );
}

const after = (later: Element, earlier: Element) =>
  Boolean(
    earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING,
  );

const outerWall = () =>
  [...document.querySelectorAll("polygon")].find(
    (p) => !p.getAttribute("data-testid"),
  )!;

describe("doors and windows are never painted over", () => {
  it("draws a window on an outside wall after the outer wall", () => {
    board();
    const window = document.querySelector(
      '[data-category="window"][data-opening-id]',
    )!;
    expect(window).not.toBeNull();
    expect(after(window, outerWall())).toBe(true);
  });

  it("draws every opening after every room, the chosen one included", () => {
    board({ selectedId: "b" });
    const rooms = [...document.querySelectorAll("[data-room-id]")];
    const openings = [...document.querySelectorAll("[data-opening-id]")];
    expect(openings).toHaveLength(2);
    for (const opening of openings)
      for (const room of rooms) expect(after(opening, room)).toBe(true);
  });

  it("draws counted, not yet placed, openings over the walls too", () => {
    let d = emptyPreset("Test");
    d = addRoom(d, {
      id: "a",
      name: "Bedroom",
      x: 0,
      y: 0,
      w: 4,
      h: 4,
      doors: 1,
      windows: 1,
    });
    board({}, d);
    const counted = [...document.querySelectorAll("[data-counted-opening]")];
    expect(counted.length).toBe(2);
    for (const mark of counted) expect(after(mark, outerWall())).toBe(true);
  });

  it("keeps the chosen room's grips above the openings", () => {
    board({ selectedId: "a" });
    const grip = document.querySelector(
      '[data-room-handles="a"] [data-handle="n"]',
    )!;
    const layer = document.querySelector("[data-opening-layer]")!;
    expect(grip).not.toBeNull();
    expect(after(grip, layer)).toBe(true);
  });

  it("cuts the wall wider than the outer wall is drawn", () => {
    board();
    const wall = Number(outerWall().getAttribute("stroke-width"));
    const cut = document.querySelector("[data-opening-id] > line")!;
    expect(Number(cut.getAttribute("stroke-width"))).toBeGreaterThan(wall);
    // Walls at their drawn thickness: 225 mm outside, 150 mm partitions.
    expect(wall).toBeCloseTo(0.225, 3);
    const partition = document.querySelector('[data-room-id="a"] > rect')!;
    expect(Number(partition.getAttribute("stroke-width"))).toBeCloseTo(0.15, 3);
  });
});

describe("an opening looks different from a wall", () => {
  it("gives a window a glass band and blue ink, a door violet ink and no glass", () => {
    board();
    const window = document.querySelector(
      '[data-category="window"][data-opening-id]',
    )!;
    const door = document.querySelector(
      '[data-category="internal_door"][data-opening-id]',
    )!;
    expect(window.querySelector("[data-opening-glass]")).not.toBeNull();
    expect(door.querySelector("[data-opening-glass]")).toBeNull();
    const ink = (g: Element) =>
      new Set(
        [...g.querySelectorAll("[data-mark]")].map((m) =>
          m.getAttribute("stroke"),
        ),
      );
    expect([...ink(window)]).toEqual(["#0284c7"]);
    expect([...ink(door)]).toEqual(["#7c3aed"]);
    const wallInk = document
      .querySelector('[data-room-id="a"] > rect')!
      .getAttribute("stroke");
    expect(ink(window).has(wallInk)).toBe(false);
    expect(ink(door).has(wallInk)).toBe(false);
  });

  it("draws a window in a hand-drawn wall in glass and blue, not in wall ink", () => {
    const walls: PresetWall[] = [
      {
        id: "w1",
        x1: 0,
        y1: 6,
        x2: 4,
        y2: 6,
        openings: [
          { id: "o1", category: "window", offsetMm: 1000, widthMm: 1200 },
          { id: "o2", category: "door", offsetMm: 2600, widthMm: 900 },
        ],
      } as PresetWall,
    ];
    board({ walls });
    const window = document.querySelector('[data-wall-opening-id="o1"]')!;
    expect(window.querySelector("[data-opening-glass]")).not.toBeNull();
    const strokes = [...window.querySelectorAll("line")]
      .slice(2)
      .map((l) => l.getAttribute("stroke"));
    expect(strokes).toEqual(["#0284c7", "#0284c7"]);
    const door = document.querySelector('[data-wall-opening-id="o2"]')!;
    const leaf = [...door.querySelectorAll("line")][1];
    expect(leaf.getAttribute("stroke")).toBe("#7c3aed");
  });
});

describe("a clean board writes only what a reader needs", () => {
  const roomText = (id: string) =>
    [...document.querySelectorAll(`[data-room-id="${id}"] text`)].map(
      (t) => t.textContent,
    );

  it("writes each room's name and area, and no wall lengths", () => {
    board({ measurements: "clean" });
    // 4 × 4 = 16 m²; 3 × 4 = 12 m².
    expect(roomText("a")).toEqual(["Lounge", "16.00 m²"]);
    expect(roomText("b")).toEqual(["Kitchen", "12.00 m²"]);
    expect(document.querySelectorAll("[data-segment-label]")).toHaveLength(0);
    expect(document.body.textContent).not.toMatch(/4\.00 × 4\.00/);
  });

  it("keeps the chosen room's full size", () => {
    board({ measurements: "clean", selectedId: "b" });
    expect(roomText("b")).toEqual(["Kitchen", "3.00 × 4.00 · 12.0 m²"]);
    expect(roomText("a")).toEqual(["Lounge", "16.00 m²"]);
  });

  it("keeps the overall dimensions on a clean board", () => {
    board({ measurements: "clean" });
    // 7 m wide (4 + 3), 4 m deep, 28 m² of floor.
    expect(document.body.textContent).toContain("7.00 m");
    expect(document.body.textContent).toContain("28.00 m² floor");
  });

  it("writes every size and wall length on the full board", () => {
    board({ measurements: "full" });
    expect(roomText("a")).toEqual(["Lounge", "4.00 × 4.00 · 16.0 m²"]);
    expect(
      document.querySelectorAll("[data-segment-label]").length,
    ).toBeGreaterThan(0);
  });
});
