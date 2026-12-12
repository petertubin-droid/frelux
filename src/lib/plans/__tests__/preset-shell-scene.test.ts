import { describe, expect, it } from "vitest";

import {
  buildPresetShell,
  wallsForMarket,
} from "@/lib/plans/preset-shell-scene";
import {
  addOpening,
  emptyPreset,
  addRoom,
  measuresOf,
  type PresetDocument,
} from "@/lib/plans/preset-document";

const room = (over: Record<string, unknown> = {}) =>
  ({
    id: "r1",
    name: "Living Room",
    spaceType: "living_room",
    x: 0,
    y: 0,
    w: 5,
    h: 4,
    ceilingM: 3,
    doors: 0,
    windows: 0,
    floor: 0,
    ...over,
  }) as never;

const doc = (rooms: unknown[], over: Partial<PresetDocument> = {}) =>
  ({ ...emptyPreset("Test", "NG"), rooms, ...over }) as PresetDocument;

/**
 * The 3D shell is built from the drawing, so these tests pin it to the same
 * numbers the board shows: the market's wall, a real hole at every opening, and
 * floors that stack instead of sitting side by side.
 */
describe("the shell is the drawing", () => {
  it("builds the market's wall, not Nigeria's, in every market", () => {
    const ng = wallsForMarket("NG");
    const us = wallsForMarket("US");
    const ca = wallsForMarket("CA");
    const gb = wallsForMarket("GB");
    expect(ng.walls.externalThicknessMm).toBe(225);
    expect(us.walls.externalThicknessMm).toBe(203);
    expect(ca.walls.externalThicknessMm).toBe(140);
    expect(gb.walls.externalThicknessMm).toBe(275);
    // Every one of them is the verified methodology for its market.
    for (const market of [ng, us, ca, gb]) expect(market.verified).toBe(true);
  });

  it("draws the drawing's own thicknesses when it has them", () => {
    const shell = buildPresetShell(
      doc([room()], {
        walls: { externalThicknessMm: 300, internalThicknessMm: 100 },
      }),
      "US",
    );
    expect(shell.summary.externalThicknessMm).toBe(300);
    expect(shell.summary.internalThicknessMm).toBe(100);
  });

  it("says so when the market has no verified wall", () => {
    // The drawing's own market wins over the visitor's: a plan drawn in Lagos
    // must not be re-specified because it was reopened from Toronto.
    const shell = buildPresetShell(doc([room()], { marketCode: "XX" }), "NG");
    expect(shell.summary.thicknessVerified).toBe(false);
    expect(shell.summary.marketCode).toBe("XX");
    // It still draws, so the preview is never blank for an unknown market.
    expect(shell.boxes.length).toBeGreaterThan(0);
  });

  it("cuts a real hole for an opening, with a lintel over it", () => {
    const base = doc([room({ doors: 1, windows: 1 })]);
    const withDoor = addOpening(
      base,
      "r1",
      {
        category: "internal_door",
        wall: "south",
      } as never,
      "NG",
    );
    const shell = buildPresetShell(withDoor, "NG");
    const door = withDoor.rooms[0].openings?.find(
      (o) => o.category === "internal_door",
    );
    expect(door).toBeTruthy();
    // The south wall runs from x=0 to x=5 at z=4. The door leaves a gap.
    const south = shell.boxes.filter(
      (box) => box.kind === "wall" && Math.abs(box.z + box.d / 2 - 4) < 0.01,
    );
    const covered = south.reduce((total, box) => total + box.w, 0);
    expect(covered).toBeLessThan(5);
    const lintel = shell.boxes.find(
      (box) => box.kind === "lintel" && Math.abs(box.z + box.d / 2 - 4) < 0.01,
    );
    expect(lintel).toBeTruthy();
    // The lintel starts at the opening's head, so the hole is open below it.
    expect(lintel!.y).toBeGreaterThan(1.5);
  });

  it("stacks a second floor above the first, not beside it", () => {
    const shell = buildPresetShell(
      doc([
        room(),
        room({ id: "r2", floor: 1, name: "Bedroom", spaceType: "bedroom" }),
      ]),
      "NG",
    );
    const slabs = shell.boxes.filter((box) => box.kind === "slab");
    expect(slabs).toHaveLength(2);
    const ground = slabs.find((box) => box.y < 0.01)!;
    const upper = slabs.find((box) => box.y >= 0.01)!;
    expect(upper.y).toBeGreaterThanOrEqual(ground.y + 3 - 0.16);
    expect(shell.summary.floors).toBe(2);
    // The model's height is the ground ceiling plus the upper ceiling.
    expect(shell.bounds.heightM).toBeCloseTo(6, 1);
  });

  it("counts what the board counts", () => {
    const document = addOpening(
      doc([
        room(),
        room({ id: "r2", x: 5, name: "Bedroom", spaceType: "bedroom" }),
      ]),
      "r1",
      { category: "internal_door", wall: "east" } as never,
      "NG",
    );
    const shell = buildPresetShell(document, "NG");
    const measures = measuresOf(document);
    expect(shell.summary.rooms).toBe(2);
    expect(shell.summary.floorAreaM2).toBeCloseTo(measures.floorAreaM2, 2);
    expect(shell.summary.openings).toBe(
      document.rooms.reduce((n, r) => n + (r.openings?.length ?? 0), 0),
    );
  });

  it("is deterministic, so a re-render cannot move the walls", () => {
    const document = doc([room(), room({ id: "r2", x: 5 })]);
    expect(buildPresetShell(document, "NG")).toEqual(
      buildPresetShell(document, "NG"),
    );
  });
});
