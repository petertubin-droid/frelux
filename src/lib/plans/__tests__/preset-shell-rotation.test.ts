/**
 * The 3D shell of a turned room (Plan Studio, 2026-12-13).
 *
 * The shell used to be axis-aligned all the way through: slabs and walls were
 * boxes placed on the drawing's axes, so a room turned by 30 degrees would have
 * come out square. A turned room is now built in its own frame and each box
 * carries the angle it must be drawn at.
 */
import { describe, expect, it } from "vitest";

import { buildPresetShell } from "../preset-shell-scene";
import {
  addOpening,
  addRoom,
  emptyPreset,
  setRoomRotation,
  type PresetDocument,
} from "../preset-document";

function plan(rotationDeg: number, withDoor = false): PresetDocument {
  let doc = emptyPreset("Shell");
  doc = addRoom(doc, {
    id: "a",
    name: "Living Room",
    x: 0,
    y: 0,
    w: 4,
    h: 4,
    ceilingM: 3,
    // No counted doors or windows: the placed door is the only opening, so the
    // wall it cuts is the only wall that should be split.
    doors: 0,
    windows: 0,
  });
  doc = setRoomRotation(doc, "a", rotationDeg);
  if (withDoor) {
    doc = addOpening(doc, "a", {
      category: "door",
      wall: "north",
      offsetMm: 1000,
      widthMm: 900,
      heightMm: 2100,
      sillMm: 0,
    } as never);
  }
  return doc;
}

describe("the shell of a turned room", () => {
  it("leaves a square room with no angle anywhere", () => {
    const shell = buildPresetShell(plan(0), "NG");
    expect(shell.boxes.length).toBeGreaterThan(0);
    expect(shell.boxes.every((box) => box.rotY === undefined)).toBe(true);
  });

  it("turns the slab and the walls of the room with it", () => {
    const shell = buildPresetShell(plan(90), "NG");
    const turned = shell.boxes.filter((box) => box.rotY === 90);
    expect(turned.length).toBeGreaterThan(0);
    const slabs = shell.boxes.filter((box) => box.kind === "slab");
    expect(slabs).toHaveLength(1);
    expect(slabs[0].rotY).toBe(90);
    // The slab keeps the room's real size; only its angle changes.
    expect(slabs[0].w).toBe(4);
    expect(slabs[0].d).toBe(4);
  });

  it("keeps the wall above a door and cuts the door itself", () => {
    const shell = buildPresetShell(plan(30, true), "NG");
    const walls = shell.boxes.filter((box) => box.kind === "wall");
    const lintels = shell.boxes.filter((box) => box.kind === "lintel");
    expect(lintels).toHaveLength(1);
    // 2100 mm head in a 3 m room, over a 900 mm door.
    expect(lintels[0].h).toBeCloseTo(0.9, 3);
    expect(lintels[0].w).toBeCloseTo(0.9, 3);
    // The four edges stay walls, with the door edge split around the opening.
    expect(walls.length).toBeGreaterThanOrEqual(5);
    expect(walls.every((box) => box.rotY === 30)).toBe(true);
  });

  it("measures the same floor area as the drawing", () => {
    const shell = buildPresetShell(plan(45), "NG");
    // The union works on a rounded grid, so a diagonal edge lands within a few
    // thousandths of a square metre of the drawn size.
    expect(shell.summary.floorAreaM2).toBeCloseTo(16, 1);
  });
});
