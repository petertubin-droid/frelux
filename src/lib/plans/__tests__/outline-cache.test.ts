/**
 * Regressions for audit item 5: a large plan slowed the editor because every
 * drag frame traced the outline of the rooms several times over (the board,
 * its floor measures, the sidebar's measures and the whole-plan measures).
 * The outline is now kept by the geometry that decides it, so one frame traces
 * at most the floor under the pointer, once.
 */
import { beforeEach, describe, expect, it } from "vitest";

import {
  clearOutlineCache,
  emptyPreset,
  floorOf,
  measuresOf,
  measuresOfFloor,
  outlineComputationCount,
  outlineOf,
  type PresetDocument,
  type PresetRoom,
} from "../preset-document";

const room = (
  id: string,
  x: number,
  y: number,
  floor = 0,
  extra: Partial<PresetRoom> = {},
): PresetRoom => ({
  id,
  name: id,
  spaceType: "bedroom",
  x,
  y,
  w: 3,
  h: 3,
  ceilingM: 3,
  doors: 1,
  windows: 1,
  floor,
  ...extra,
});

/** A two-storey plan of 2 × 36 rooms in a 6 × 6 grid on each floor. */
const largePlan = (): PresetDocument => {
  const rooms: PresetRoom[] = [];
  for (const floor of [0, 1]) {
    for (let i = 0; i < 36; i += 1) {
      rooms.push(
        room(`f${floor}-r${i}`, (i % 6) * 3, Math.floor(i / 6) * 3, floor),
      );
    }
  }
  return { ...emptyPreset("Large plan"), storeys: 2, rooms };
};

const moveRoom = (document: PresetDocument, id: string, dx: number) => ({
  ...document,
  rooms: document.rooms.map((each) =>
    each.id === id ? { ...each, x: each.x + dx } : each,
  ),
});

describe("outline cache", () => {
  beforeEach(() => clearOutlineCache());

  it("hands back the same outline for the same geometry in new objects", () => {
    const a = [room("a", 0, 0), room("b", 3, 0)];
    const first = outlineOf(a);
    const again = outlineOf(a.map((each) => ({ ...each, name: "renamed" })));
    expect(again).toBe(first);
    expect(outlineComputationCount()).toBe(1);
  });

  it("traces again when any room moves, resizes or turns", () => {
    const base = [room("a", 0, 0), room("b", 3, 0)];
    const first = outlineOf(base);
    const moved = outlineOf([base[0], { ...base[1], x: 3.5 }]);
    const resized = outlineOf([base[0], { ...base[1], w: 4 }]);
    const turned = outlineOf([base[0], { ...base[1], rotationDeg: 30 }]);
    expect(new Set([first, moved, resized, turned]).size).toBe(4);
    expect(outlineComputationCount()).toBe(4);
    // A detached room changes the measure, not only the identity.
    expect(moved.perimeterM).toBeGreaterThan(first.perimeterM);
  });

  it("gives the same answer cached as traced fresh", () => {
    const rooms = largePlan().rooms.filter((each) => floorOf(each) === 0);
    const cached = outlineOf(rooms);
    clearOutlineCache();
    const fresh = outlineOf(rooms.map((each) => ({ ...each })));
    expect(fresh).not.toBe(cached);
    expect(fresh).toEqual(cached);
  });

  it("stays bounded: an old geometry is traced again after many others", () => {
    const first = [room("a", 0, 0)];
    outlineOf(first);
    for (let i = 1; i <= 40; i += 1) outlineOf([room("a", i, 0)]);
    const before = outlineComputationCount();
    outlineOf(first);
    expect(outlineComputationCount()).toBe(before + 1);
  });
});

describe("a drag on a large plan", () => {
  beforeEach(() => clearOutlineCache());

  it("traces the dragged floor once per frame and the other floor not at all", () => {
    let document = largePlan();
    // What one frame of the page asks for: the board's floor outline and
    // measures, the sidebar's floor measures. The other floor is warmed once.
    const frame = (doc: PresetDocument) => {
      const onFloor = doc.rooms.filter((each) => floorOf(each) === 0);
      outlineOf(onFloor);
      measuresOfFloor(doc, 0);
      measuresOfFloor(doc, 0);
    };
    measuresOf(document);
    frame(document);
    const warmed = outlineComputationCount();

    for (let step = 1; step <= 30; step += 1) {
      document = moveRoom(document, "f0-r35", 0.05);
      frame(document);
    }
    expect(outlineComputationCount() - warmed).toBe(30);

    // Letting go measures the whole plan once: floor 1 never moved and floor 0
    // is already traced, so only the all-floor footprint is new.
    const beforeRelease = outlineComputationCount();
    measuresOf(document);
    expect(outlineComputationCount()).toBe(beforeRelease + 1);
    measuresOf({ ...document, rooms: [...document.rooms] });
    expect(outlineComputationCount()).toBe(beforeRelease + 1);
  });
});
