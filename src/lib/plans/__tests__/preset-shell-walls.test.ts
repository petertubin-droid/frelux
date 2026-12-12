import { describe, expect, it } from "vitest";

import {
  buildPresetShell,
  wallsForMarket,
} from "@/lib/plans/preset-shell-scene";
import {
  addOpening,
  emptyPreset,
  measuresOf,
  type PresetDocument,
} from "@/lib/plans/preset-document";

const r = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  over: Record<string, unknown> = {},
) =>
  ({
    id,
    name: id,
    spaceType: "living_room",
    x,
    y,
    w,
    h,
    ceilingM: 3,
    doors: 0,
    windows: 0,
    floor: 0,
    ...over,
  }) as never;

const doc = (rooms: unknown[], over: Partial<PresetDocument> = {}) =>
  ({ ...emptyPreset("Shell walls", "NG"), rooms, ...over }) as PresetDocument;

/** Walls on one horizontal line, which is what a plan's partitions sit on. */
const horizontal = (shell: ReturnType<typeof buildPresetShell>, at: number) =>
  shell.boxes.filter(
    (box) =>
      box.kind !== "slab" &&
      box.d < box.w &&
      Math.abs(box.z + box.d / 2 - at) < 0.02,
  );
/** Walls on one vertical line. */
const vertical = (shell: ReturnType<typeof buildPresetShell>, at: number) =>
  shell.boxes.filter(
    (box) =>
      box.kind !== "slab" &&
      box.w < box.d &&
      Math.abs(box.x + box.w / 2 - at) < 0.02,
  );

const runLength = (boxes: { w: number; d: number }[], axis: "h" | "v") =>
  boxes.reduce((total, box) => total + (axis === "h" ? box.w : box.d), 0);

/**
 * A wall belongs to the line it sits on, not to a room. These tests pin the
 * shell to the drawing's own measured wall runs, which is what makes the 3D
 * view trustworthy: if the solid disagrees with the takeoff, one of them is
 * lying about the building.
 */
describe("the shell measures walls the way the drawing does", () => {
  it("builds the outer wall at the perimeter the plan measures", () => {
    const document = doc([r("A", 0, 0, 4, 3), r("B", 0, 3, 4, 3)]);
    const shell = buildPresetShell(document, "NG");
    const measures = measuresOf(document);
    expect(measures.externalWallM).toBe(20);
    // Two 4 m ends and two 6 m sides, counted on their own lines.
    const ends =
      runLength(horizontal(shell, 0), "h") +
      runLength(horizontal(shell, 6), "h");
    const sides =
      runLength(vertical(shell, 0), "v") + runLength(vertical(shell, 4), "v");
    expect(ends).toBeCloseTo(8, 2);
    expect(sides).toBeCloseTo(12, 2);
    expect(ends + sides).toBeCloseTo(measures.externalWallM, 2);
  });

  it("builds a partition once, at the length the plan measures", () => {
    const document = doc([r("A", 0, 0, 4, 3), r("B", 0, 3, 4, 3)]);
    const shell = buildPresetShell(document, "NG");
    expect(measuresOf(document).internalWallM).toBe(4);
    expect(runLength(horizontal(shell, 3), "h")).toBeCloseTo(4, 2);
  });

  it("keeps the whole of a wall shared with two neighbours", () => {
    // The wall at y = 3 has B on its left half and C on its right, so a
    // per-room pass emitted one neighbour's half and lost the other.
    const document = doc([
      r("A", 0, 3, 4, 3),
      r("B", 0, 0, 2, 3),
      r("C", 2, 0, 2, 3),
    ]);
    const shell = buildPresetShell(document, "NG");
    expect(runLength(horizontal(shell, 3), "h")).toBeCloseTo(4, 2);
  });

  it("cuts a door placed on a shared wall, whichever room owns it", () => {
    // The door belongs to the room above the partition, but the wall is built
    // for the line: it must still be a hole, with the lintel over it.
    let document = doc([r("A", 0, 0, 4, 3), r("B", 0, 3, 4, 3)]);
    document = addOpening(
      document,
      "A",
      { category: "internal_door", wall: "south" } as never,
      "NG",
    );
    const door = document.rooms[0].openings!.find(
      (opening) => opening.category === "internal_door",
    )!;
    const shell = buildPresetShell(document, "NG");
    const wall = horizontal(shell, 3).filter((box) => box.kind === "wall");
    const lintel = horizontal(shell, 3).filter((box) => box.kind === "lintel");
    expect(runLength(wall, "h")).toBeCloseTo(4 - door.widthMm / 1000, 2);
    expect(lintel).toHaveLength(1);
    expect(lintel[0].w).toBeCloseTo(door.widthMm / 1000, 2);
    // The hole is open below the head, so the lintel starts at the door height.
    expect(lintel[0].y).toBeCloseTo(door.heightMm / 1000, 2);
  });

  it("gives a veranda a floor but no walls, and keeps the room beside it enclosed", () => {
    const document = doc([
      r("A", 0, 0, 4, 3),
      r("V", 0, 3, 4, 2, { name: "Veranda", spaceType: "veranda" }),
    ]);
    const shell = buildPresetShell(document, "NG");
    const slabs = shell.boxes.filter((box) => box.kind === "slab");
    expect(slabs).toHaveLength(2);
    // The veranda's own outer edges carry nothing.
    expect(horizontal(shell, 5)).toHaveLength(0);
    // The wall between the room and the veranda is an outer wall, not a partition.
    const shared = horizontal(shell, 3);
    expect(shared).toHaveLength(1);
    expect(shared[0].d).toBeCloseTo(0.225, 3);
  });

  it("says how many counted openings are not placed on a wall yet", () => {
    const document = doc([r("A", 0, 0, 4, 3, { doors: 2, windows: 1 })]);
    const shell = buildPresetShell(document, "NG");
    expect(shell.summary.openings).toBe(0);
    expect(shell.summary.unplacedOpenings).toBe(3);
  });

  it("never borrows a thickness for a market whose profile has none", () => {
    // A verified profile with no thickness must not be presented as 225 mm.
    const market = wallsForMarket("XX");
    expect(market.verified).toBe(false);
    const shell = buildPresetShell(
      doc([r("A", 0, 0, 4, 3)], { marketCode: "XX" }),
      "XX",
    );
    expect(shell.summary.thicknessVerified).toBe(false);
  });
});
