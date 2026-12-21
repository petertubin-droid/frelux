import { describe, expect, it } from "vitest";
import {
  addOpeningToRoomWall,
  findRoomWall,
  moveRoomWall,
  removeRoomWall,
  roomWallFreeSpans,
  roomWallLength,
  roomWallsOnFloor,
  splitRoom,
} from "./room-walls";
import {
  addOpening,
  addRoom,
  emptyPreset,
  measuresOf,
  openingSchedule,
  roomsOverlap,
  type PresetDocument,
} from "./preset-document";

/** Lounge | Kitchen side by side, a Corridor along the bottom of both. */
function plan(): PresetDocument {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, { id: "lounge", name: "Lounge", x: 0, y: 0, w: 4, h: 4 });
  doc = addRoom(doc, {
    id: "kitchen",
    name: "Kitchen",
    x: 4,
    y: 0,
    w: 3,
    h: 4,
  });
  doc = addRoom(doc, {
    id: "corridor",
    name: "Corridor",
    spaceType: "corridor",
    x: 0,
    y: 4,
    w: 7,
    h: 1.2,
  });
  return doc;
}

const room = (doc: PresetDocument, id: string) =>
  doc.rooms.find((r) => r.id === id)!;
const noOverlaps = (doc: PresetDocument) =>
  doc.rooms.every((a) =>
    doc.rooms.every((b) => a === b || !roomsOverlap(a, b)),
  );

describe("finding the walls between rooms", () => {
  it("finds each shared wall once, with the rooms either side", () => {
    const walls = roomWallsOnFloor(plan(), 0);
    expect(walls).toHaveLength(2);
    const v = walls.find((w) => w.axis === "vertical")!;
    expect([v.at, v.from, v.to]).toEqual([4, 0, 4]);
    expect(v.before).toEqual(["lounge"]);
    expect(v.after).toEqual(["kitchen"]);
    const h = walls.find((w) => w.axis === "horizontal")!;
    // Two rooms above one corridor: one wall, 7 m, not two.
    expect([h.at, h.from, h.to]).toEqual([4, 0, 7]);
    expect(h.before.sort()).toEqual(["kitchen", "lounge"]);
    expect(h.after).toEqual(["corridor"]);
  });

  it("agrees with the takeoff's internal wall run", () => {
    const doc = plan();
    const total = roomWallsOnFloor(doc, 0).reduce(
      (sum, wall) => sum + roomWallLength(wall),
      0,
    );
    expect(total).toBeCloseTo(measuresOf(doc).internalWallM, 3);
  });

  it("leaves out rooms on other floors and turned rooms", () => {
    let doc = plan();
    doc = addRoom(doc, {
      id: "up",
      name: "Bed",
      x: 7,
      y: 0,
      w: 3,
      h: 4,
      floor: 1,
    });
    doc = {
      ...doc,
      rooms: doc.rooms.map((r) =>
        r.id === "kitchen" ? { ...r, rotationDeg: 15 } : r,
      ),
    };
    const walls = roomWallsOnFloor(doc, 0);
    expect(walls.every((w) => !w.before.includes("kitchen"))).toBe(true);
    expect(walls.every((w) => !w.after.includes("up"))).toBe(true);
  });
});

describe("sliding a room wall", () => {
  it("moves both rooms' sides together, keeping total area", () => {
    const doc = plan();
    const wall = roomWallsOnFloor(doc, 0).find((w) => w.axis === "vertical")!;
    const next = moveRoomWall(doc, wall.key, 4.5);
    expect(room(next, "lounge").w).toBe(4.5);
    expect(room(next, "kitchen").x).toBe(4.5);
    expect(room(next, "kitchen").w).toBe(2.5);
    expect(measuresOf(next).floorAreaM2).toBeCloseTo(
      measuresOf(doc).floorAreaM2,
      3,
    );
    expect(noOverlaps(next)).toBe(true);
    // The same wall, by the same key, after the move.
    expect(findRoomWall(next, wall.key)?.at).toBe(4.5);
  });

  it("stops before squeezing a room under its minimum", () => {
    const doc = plan();
    const wall = roomWallsOnFloor(doc, 0).find((w) => w.axis === "vertical")!;
    const next = moveRoomWall(doc, wall.key, 6.9);
    expect(room(next, "kitchen").w).toBe(1.5);
    expect(room(next, "lounge").w).toBe(5.5);
  });

  it("moves a long wall with every room along it", () => {
    const doc = plan();
    const wall = roomWallsOnFloor(doc, 0).find((w) => w.axis === "horizontal")!;
    const next = moveRoomWall(doc, wall.key, 3.6);
    expect(room(next, "lounge").h).toBe(3.6);
    expect(room(next, "kitchen").h).toBe(3.6);
    expect(room(next, "corridor").y).toBe(3.6);
    expect(room(next, "corridor").h).toBe(1.6);
    expect(noOverlaps(next)).toBe(true);
  });

  it("keeps a door across the move where it was on the plan", () => {
    let doc = plan();
    doc = addOpening(doc, "kitchen", {
      category: "internal_door",
      wall: "north",
      offsetMm: 1500,
    });
    const before = room(doc, "kitchen").openings!.find(
      (o) => o.offsetMm === 1500,
    )!;
    const absolute = 4 + 1.5;
    const wall = roomWallsOnFloor(doc, 0).find((w) => w.axis === "vertical")!;
    const next = moveRoomWall(doc, wall.key, 4.5);
    const after = room(next, "kitchen").openings!.find(
      (o) => o.id === before.id,
    )!;
    expect(room(next, "kitchen").x + after.offsetMm / 1000).toBeCloseTo(
      absolute,
      3,
    );
  });

  it("ignores a wall that is gone and a non-number", () => {
    const doc = plan();
    expect(moveRoomWall(doc, "v:0:gone|none", 3)).toBe(doc);
    const wall = roomWallsOnFloor(doc, 0)[0];
    expect(moveRoomWall(doc, wall.key, Number.NaN)).toBe(doc);
  });
});

describe("doors in room walls", () => {
  it("hangs a door centred on the shared wall, counted once", () => {
    const doc = plan();
    const wall = roomWallsOnFloor(doc, 0).find((w) => w.axis === "vertical")!;
    const next = addOpeningToRoomWall(doc, wall.key, "internal_door");
    const placed = room(next, "lounge").openings!.filter(
      (o) => o.wall === "east",
    );
    expect(placed).toHaveLength(1);
    expect(placed[0].offsetMm + placed[0].widthMm / 2).toBeCloseTo(2000, -1);
    expect(room(next, "kitchen").openings ?? []).toHaveLength(0);
    const scheduled = openingSchedule(next, "NG").filter(
      (g) => g.category === "internal_door",
    );
    expect(scheduled.reduce((n, g) => n + g.count, 0)).toBeGreaterThanOrEqual(
      1,
    );
  });

  it("puts a door on the corridor wall inside the shared stretch", () => {
    const doc = plan();
    const wall = roomWallsOnFloor(doc, 0).find((w) => w.axis === "horizontal")!;
    const next = addOpeningToRoomWall(doc, wall.key, "internal_door");
    const owner = next.rooms.find((r) =>
      (r.openings ?? []).some((o) => o.wall === "south"),
    )!;
    const door = owner.openings!.find((o) => o.wall === "south")!;
    expect(door.offsetMm).toBeGreaterThanOrEqual(0);
    expect(door.offsetMm + door.widthMm).toBeLessThanOrEqual(owner.w * 1000);
  });
});

describe("dividing a room", () => {
  it("cuts a room in two, the new wall counted by the takeoff", () => {
    const doc = plan();
    const { document: next, newRoomId } = splitRoom(
      doc,
      "lounge",
      "horizontal",
      2,
    );
    expect(newRoomId).not.toBeNull();
    expect(room(next, "lounge").h).toBe(2);
    const fresh = room(next, newRoomId!);
    expect([fresh.x, fresh.y, fresh.w, fresh.h]).toEqual([0, 2, 4, 2]);
    expect(fresh.name).toBe("Lounge 2");
    expect(noOverlaps(next)).toBe(true);
    expect(measuresOf(next).internalWallM).toBeCloseTo(
      measuresOf(doc).internalWallM + 4,
      3,
    );
    expect(
      findRoomWall(
        next,
        roomWallsOnFloor(next, 0).find((w) => w.at === 2)!.key,
      ),
    ).not.toBeNull();
  });

  it("sends each door with the part it sits in", () => {
    // A lounge with nothing counted, so the two windows are the only ones on
    // the north wall: its counted window would otherwise be carried onto the
    // north wall at 0-1200 mm, and the window asked for at 500 mm now goes
    // in the first gap instead of on top of it.
    let doc = plan();
    doc = {
      ...doc,
      rooms: doc.rooms.map((r) =>
        r.id === "lounge" ? { ...r, doors: 0, windows: 0 } : r,
      ),
    };
    doc = addOpening(doc, "lounge", {
      category: "window",
      wall: "north",
      offsetMm: 500,
    });
    doc = addOpening(doc, "lounge", {
      category: "window",
      wall: "north",
      offsetMm: 2800,
    });
    const { document: next, newRoomId } = splitRoom(
      doc,
      "lounge",
      "vertical",
      2,
    );
    const left = room(next, "lounge").openings!.filter(
      (o) => o.wall === "north",
    );
    const right = room(next, newRoomId!).openings!.filter(
      (o) => o.wall === "north",
    );
    // The window at 2.8 m is past the 2 m cut: 0.8 m into the new room.
    expect(left.map((o) => o.offsetMm)).toContain(500);
    expect(left.map((o) => o.offsetMm)).not.toContain(2800);
    expect(right.map((o) => o.offsetMm)).toEqual([800]);
    // Nothing lost, nothing doubled.
    const total = (room(doc, "lounge").openings ?? []).length;
    expect(
      (room(next, "lounge").openings ?? []).length +
        (room(next, newRoomId!).openings ?? []).length,
    ).toBe(total);
  });

  it("refuses a cut that leaves a room too small", () => {
    const doc = plan();
    expect(splitRoom(doc, "lounge", "vertical", 1).newRoomId).toBeNull();
    expect(splitRoom(doc, "lounge", "vertical", 3).newRoomId).toBeNull();
    expect(splitRoom(doc, "lounge", "vertical", 3).document).toBe(doc);
  });
});

describe("taking a room wall away", () => {
  it("joins two rooms of the same depth into one", () => {
    const doc = plan();
    const wall = roomWallsOnFloor(doc, 0).find((w) => w.axis === "vertical")!;
    const { document: next, reason } = removeRoomWall(doc, wall.key);
    expect(reason).toBeNull();
    expect(next.rooms).toHaveLength(2);
    expect(room(next, "lounge").w).toBe(7);
    expect(measuresOf(next).internalWallM).toBeCloseTo(7, 3);
  });

  it("says why it will not leave an L-shaped room", () => {
    const doc = plan();
    const wall = roomWallsOnFloor(doc, 0).find((w) => w.axis === "horizontal")!;
    const { document: next, reason } = removeRoomWall(doc, wall.key);
    expect(next).toBe(doc);
    expect(reason).toMatch(/L-shaped/);
  });

  it("undoes a division exactly", () => {
    const doc = plan();
    const { document: cut } = splitRoom(doc, "lounge", "vertical", 2);
    const wall = roomWallsOnFloor(cut, 0).find(
      (w) => w.axis === "vertical" && w.at === 2,
    )!;
    const { document: joined } = removeRoomWall(cut, wall.key);
    const l = room(joined, "lounge");
    expect([l.x, l.y, l.w, l.h]).toEqual([0, 0, 4, 4]);
    expect(joined.rooms).toHaveLength(3);
  });
});

describe("where the board takes hold of a room wall", () => {
  it("leaves a door in the wall clear for the door's own drag", () => {
    const doc = plan();
    const wall = roomWallsOnFloor(doc, 0).find((w) => w.axis === "vertical")!;
    expect(roomWallFreeSpans(doc, wall)).toEqual([[0, 4]]);
    const next = addOpeningToRoomWall(doc, wall.key, "internal_door");
    const door = room(next, "lounge").openings!.find((o) => o.wall === "east")!;
    const spans = roomWallFreeSpans(next, findRoomWall(next, wall.key)!);
    expect(spans).toHaveLength(2);
    expect(spans[0][1]).toBeCloseTo(door.offsetMm / 1000 - 0.05, 3);
    expect(spans[1][0]).toBeCloseTo(
      (door.offsetMm + door.widthMm) / 1000 + 0.05,
      3,
    );
  });
});
