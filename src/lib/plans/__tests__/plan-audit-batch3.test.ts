/**
 * Audit batch 3 (2026-12-15): a cut through a door, and overlapping turned
 * rooms counted as walls.
 */
import { describe, expect, it } from "vitest";
import {
  addRoom,
  emptyPreset,
  internalWallRun,
  type PresetRoom,
} from "@/lib/plans/preset-document";
import { splitRoom } from "@/lib/plans/room-walls";

const box = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  rotationDeg = 0,
): PresetRoom =>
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
    rotationDeg,
  }) as PresetRoom;

describe("dividing a room through a door (item 20)", () => {
  const withDoor = () => {
    const doc = addRoom(emptyPreset("Split"), {
      id: "r",
      name: "Hall",
      x: 0,
      y: 0,
      w: 6,
      h: 4,
    });
    doc.rooms[0] = {
      ...doc.rooms[0],
      openings: [
        {
          id: "d1",
          category: "internal_door",
          wall: "north",
          offsetMm: 2600,
          widthMm: 900,
          heightMm: 2100,
          room: "Hall",
          count: 1,
        },
      ],
      doors: 1,
      windows: 0,
    };
    return doc;
  };

  it("refuses a cut through the door and says why", () => {
    const doc = withDoor();
    const result = splitRoom(doc, "r", "vertical", 3);
    expect(result.newRoomId).toBeNull();
    expect(result.document).toBe(doc);
    expect(result.reason).toMatch(/run through a door on the north wall/);
  });

  it("still divides beside the door, and the door keeps its place", () => {
    const doc = withDoor();
    const result = splitRoom(doc, "r", "vertical", 2);
    expect(result.newRoomId).not.toBeNull();
    const second = result.document.rooms.find(
      (r) => r.id === result.newRoomId,
    )!;
    expect(second.openings?.[0].offsetMm).toBe(600);
    expect(second.openings?.[0].widthMm).toBe(900);
  });
});

describe("overlapping turned rooms (item 18)", () => {
  it("counts no wall where two turned rooms only overlap", () => {
    // Two 4 m squares turned 30 degrees, the second overlapping the first by
    // a metre along the turned axis: they share floor, not a wall.
    const c = Math.cos(Math.PI / 6);
    const s = Math.sin(Math.PI / 6);
    const a = box("a", 0, 0, 4, 4, 30);
    const b = box("b", 3 * c, 3 * s, 4, 4, 30);
    expect(internalWallRun([a, b])).toBeLessThan(0.05);
  });

  it("still counts the wall turned rooms share edge to edge", () => {
    const c = Math.cos(Math.PI / 6);
    const s = Math.sin(Math.PI / 6);
    const a = box("a", 0, 0, 4, 4, 30);
    const b = box("b", 4 * c, 4 * s, 4, 4, 30);
    expect(internalWallRun([a, b])).toBeCloseTo(4, 1);
  });
});
