/**
 * Turned rooms keep the wall they share through every edit (2026-12-16).
 *
 * The frame a turned pair is edited in used to round each side to the
 * millimetre going in and coming out, the loader snapped a turned room's box
 * back to the plan grid, and a slide moved each room's side on its own. Each
 * of these drifted the two sides of a shared wall apart until the studio no
 * longer found it. These tests run the whole loop at many angles.
 */
import { describe, expect, it } from "vitest";

import {
  emptyPreset,
  parsePreset,
  roomRotationDeg,
  serializePreset,
  type PresetDocument,
  type PresetRoom,
} from "../preset-document";
import {
  moveRoomWall,
  roomWallDepth,
  roomWallsOnFloor,
  splitRoom,
} from "../room-walls";

const room = (id: string, x: number, w: number): PresetRoom => ({
  id,
  name: id === "a" ? "Living" : "Bed",
  spaceType: "bedroom",
  x,
  y: 0,
  w,
  h: 8,
  ceilingM: 3,
  doors: 0,
  windows: 0,
  floor: 0,
  rotationDeg: 0,
});

/** A 10 x 8 m pair turned as one plan about the origin. */
const turnedPair = (deg: number, split = 5): PresetDocument => {
  const rad = (deg * Math.PI) / 180;
  const turn = (box: PresetRoom): PresetRoom => {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    return {
      ...box,
      x: cx * Math.cos(rad) - cy * Math.sin(rad) - box.w / 2,
      y: cx * Math.sin(rad) + cy * Math.cos(rad) - box.h / 2,
      rotationDeg: deg,
    };
  };
  return {
    ...emptyPreset("Turned pair"),
    rooms: [turn(room("a", 0, split)), turn(room("b", split, 10 - split))],
  };
};

const reopen = (document: PresetDocument) =>
  parsePreset(serializePreset(document))!;

const ANGLES = [7, 15, 22.5, 30, 37, 45, 60, 75, 135];

describe("a turned shared wall survives save and reopen", () => {
  for (const deg of ANGLES) {
    it(`at ${deg} degrees`, () => {
      const plan = turnedPair(deg);
      expect(roomWallsOnFloor(plan, 0)).toHaveLength(1);
      const loaded = reopen(plan);
      expect(loaded.rooms.map((r) => roomRotationDeg(r))).toEqual([deg, deg]);
      const walls = roomWallsOnFloor(loaded, 0);
      expect(walls).toHaveLength(1);
      expect(walls[0].to - walls[0].from).toBeCloseTo(8, 3);
    });
  }

  it("keeps a square room on the plan grid when it is reopened", () => {
    const plan: PresetDocument = {
      ...emptyPreset("Square"),
      rooms: [{ ...room("a", 0.0004, 5) }],
    };
    expect(reopen(plan).rooms[0].x).toBe(0);
  });
});

describe("dividing a turned room", () => {
  for (const deg of [15, 30, 45, 60]) {
    it(`divides at the length asked for and keeps the new wall at ${deg} degrees`, () => {
      const plan = turnedPair(deg);
      const a = plan.rooms[0];
      // 2 m into the room, measured along its own box from its own side.
      const at = a.x + 2;
      const result = splitRoom(plan, a.id, "vertical", at);
      expect(result.newRoomId).not.toBeNull();
      const first = result.document.rooms.find((r) => r.id === a.id)!;
      const second = result.document.rooms.find(
        (r) => r.id === result.newRoomId,
      )!;
      expect(first.w).toBeCloseTo(2, 3);
      expect(second.w).toBeCloseTo(3, 3);
      const reloaded = reopen(result.document);
      // The old wall and the new one are both still shared walls.
      expect(roomWallsOnFloor(reloaded, 0)).toHaveLength(2);
    });
  }
});

describe("sliding a turned wall again and again", () => {
  it("does not drift: forty nudges out and back leave the rooms as they were", () => {
    let plan = turnedPair(37);
    const start = plan.rooms.map((r) => r.w);
    for (let i = 0; i < 40; i += 1) {
      const [wall] = roomWallsOnFloor(plan, 0);
      expect(wall).toBeDefined();
      plan = moveRoomWall(plan, wall.key, wall.at + (i < 20 ? 0.1 : -0.1));
      plan = reopen(plan);
    }
    expect(roomWallsOnFloor(plan, 0)).toHaveLength(1);
    plan.rooms.forEach((r, index) => expect(r.w).toBeCloseTo(start[index], 3));
  });

  it("stops at the minimum size and keeps the wall shared", () => {
    let plan = turnedPair(22.5);
    for (let i = 0; i < 80; i += 1) {
      const [wall] = roomWallsOnFloor(plan, 0);
      plan = moveRoomWall(plan, wall.key, wall.at + 0.1);
    }
    const [wall] = roomWallsOnFloor(plan, 0);
    expect(wall).toBeDefined();
    const b = plan.rooms.find((r) => r.id === "b")!;
    expect(b.w).toBeGreaterThan(0.5);
    const total = plan.rooms.reduce((sum, r) => sum + r.w * r.h, 0);
    expect(total).toBeCloseTo(80, 2);
  });
});

describe("where a turned wall sits", () => {
  it("is the depth of the room before it, not a frame coordinate", () => {
    const plan = turnedPair(135, 4);
    const [wall] = roomWallsOnFloor(plan, 0);
    const depth = roomWallDepth(plan, wall)!;
    expect(depth.depthM).toBeCloseTo(4, 3);
  });

  it("is not given for a square wall", () => {
    const plan = turnedPair(0);
    const [wall] = roomWallsOnFloor(plan, 0);
    expect(roomWallDepth(plan, wall)).toBeNull();
  });
});
