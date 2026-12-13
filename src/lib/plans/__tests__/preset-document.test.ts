/**
 * The arithmetic the preset editor stands on.
 *
 * Every figure the editor prints is derived from the room rectangles, so these
 * tests check the derivation rather than a stored number: the union's area is the
 * sum of the rooms, the external run is the union's perimeter, the internal run is
 * the shared edge counted once, and a reshape moves the rooms it touches without
 * breaking any of those identities.
 */

import { describe, expect, it } from "vitest";
import {
  PRESET_MIN_ROOM_M,
  addRoom,
  documentFromPlan,
  documentToGeometry,
  documentToRoomDrafts,
  emptyPreset,
  internalWallRun,
  measuresOf,
  moveOutlineSegment,
  outlineOf,
  parsePreset,
  removeRoom,
  roomsOverlap,
  serializePreset,
  setRoomRect,
  shiftToOrigin,
  signedArea,
  snapToGrid,
  validatePreset,
  type PresetDocument,
  type PresetRoom,
} from "../preset-document";
import { buildPlanSpecifications } from "../plan-presets";
import { findBuildingTypeProgramme } from "@/lib/measurement/building-type-catalogue";
import {
  draftsToSchedule,
  scheduleTotals,
} from "@/lib/measurement/building-schedule";

const room = (
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  spaceType: PresetRoom["spaceType"] = "bedroom",
): PresetRoom => ({
  id: name.toLowerCase().replace(/\s+/g, "-"),
  name,
  spaceType,
  x,
  y,
  w,
  h,
  ceilingM: 3,
  doors: 1,
  windows: 1,
});

const doc = (rooms: PresetRoom[]): PresetDocument => ({
  ...emptyPreset("Test plan"),
  rooms,
});

/** Two 4 × 3 rooms side by side: 8 × 3 overall. */
const pair = doc([room("A", 0, 0, 4, 3), room("B", 4, 0, 4, 3)]);

describe("the drafting grid", () => {
  it("snaps to 50 mm and never goes negative", () => {
    expect(snapToGrid(3.624)).toBe(3.6);
    expect(snapToGrid(3.626)).toBe(3.65);
    expect(snapToGrid(-2)).toBe(0);
    expect(snapToGrid(Number.NaN)).toBe(0);
  });
});

describe("the outline is measured, not stored", () => {
  it("gives a two room plan the area and perimeter of its union", () => {
    const outline = outlineOf(pair.rooms);
    expect(outline.areaM2).toBe(24);
    // 8 wide, 3 deep: 2 × (8 + 3).
    expect(outline.perimeterM).toBe(22);
  });

  it("counts a step in the outline, not just its bounding box", () => {
    // An L: 6 × 4 with a 2 × 2 bite taken out of the bottom right.
    const ell = doc([room("A", 0, 0, 4, 4), room("B", 4, 0, 2, 2)]);
    const outline = outlineOf(ell.rooms);
    expect(outline.areaM2).toBe(20);
    // 6 across the top, 2 down the right, 2 + 2 round the notch, 4 + 4 back.
    expect(outline.perimeterM).toBe(20);
    // The bounding box would have claimed 6 × 4 = 24 m². It is not.
    expect(outline.areaM2).not.toBe(24);
  });

  it("agrees with the shoelace area of the cycle it traces", () => {
    const outline = outlineOf(pair.rooms);
    expect(Math.abs(signedArea(outline.outer))).toBeCloseTo(outline.areaM2, 6);
  });

  it("reports a courtyard as a hole rather than as floor", () => {
    // Four rooms in a ring: the middle is open air, not floor area.
    const ring = doc([
      room("N", 0, 0, 8, 2),
      room("S", 0, 6, 8, 2),
      room("W", 0, 2, 2, 4),
      room("E", 6, 2, 2, 4),
    ]);
    const outline = outlineOf(ring.rooms);
    expect(outline.areaM2).toBe(48);
    expect(outline.holes.length).toBe(1);
    expect(Math.abs(signedArea(outline.holes[0]))).toBeCloseTo(16, 6);
  });

  it("keeps the union's area equal to the sum of the rooms", () => {
    const sum = pair.rooms.reduce((total, r) => total + r.w * r.h, 0);
    expect(outlineOf(pair.rooms).areaM2).toBeCloseTo(sum, 6);
  });
});

describe("the wall runs", () => {
  it("counts the shared edge between two rooms once", () => {
    // 4 m of shared edge, 3 m tall.
    expect(internalWallRun(pair.rooms)).toBe(3);
  });

  it("does not count a hairline touch as a wall", () => {
    const apart = doc([room("A", 0, 0, 4, 3), room("B", 4.5, 0, 4, 3)]);
    expect(internalWallRun(apart.rooms)).toBe(0);
  });

  it("measures a four room grid exactly", () => {
    // 2 × 2 grid of 3 × 3 rooms: shared edges are 3 + 3 vertical, 3 + 3 horizontal.
    const grid = doc([
      room("A", 0, 0, 3, 3),
      room("B", 3, 0, 3, 3),
      room("C", 0, 3, 3, 3),
      room("D", 3, 3, 3, 3),
    ]);
    expect(internalWallRun(grid.rooms)).toBe(12);
    expect(outlineOf(grid.rooms).perimeterM).toBe(24);
    expect(measuresOf(grid).floorAreaM2).toBe(36);
  });
});

describe("what the editor refuses", () => {
  it("catches two rooms on the same floor area", () => {
    const overlapping = doc([room("A", 0, 0, 4, 3), room("B", 2, 1, 4, 3)]);
    expect(roomsOverlap(overlapping.rooms[0], overlapping.rooms[1])).toBe(true);
    const codes = validatePreset(overlapping).map((issue) => issue.code);
    expect(codes).toContain("overlap");
  });

  it("catches a room nobody could build", () => {
    const tiny = doc([room("A", 0, 0, 1.2, 3)]);
    const issue = validatePreset(tiny).find((i) => i.code === "too-small");
    expect(issue?.level).toBe("error");
    expect(issue?.message).toContain("1.2");
  });

  it("says so when there is nothing drawn yet", () => {
    expect(validatePreset(emptyPreset()).map((i) => i.code)).toEqual([
      "no-rooms",
    ]);
  });

  it("warns about a room with no way in and no corridor", () => {
    const codes = validatePreset(
      doc([room("A", 0, 0, 4, 3), room("B", 9, 0, 4, 3)]),
    ).map((i) => i.code);
    expect(codes).toContain("no-circulation");
    expect(codes).toContain("detached-room");
  });

  it("passes a plan that is drawn properly", () => {
    const good = doc([
      room("Living", 0, 0, 5, 4, "living_room"),
      room("Hall", 5, 0, 1.5, 4, "corridor"),
      room("Bed", 6.5, 0, 4, 4, "bedroom"),
    ]);
    expect(validatePreset(good)).toEqual([]);
  });
});

describe("reshaping an edge", () => {
  it("grows the rooms along the edge and nothing else", () => {
    const outline = outlineOf(pair.rooms);
    const right = outline.segments.find(
      (s) => s.axis === "vertical" && s.at === 8,
    )!;
    const wider = moveOutlineSegment(pair, right, 1);
    const a = wider.rooms.find((r) => r.name === "A")!;
    const b = wider.rooms.find((r) => r.name === "B")!;
    // Only B touches the right edge, so only B moves.
    expect(a.w).toBe(4);
    expect(b.w).toBe(5);
    expect(measuresOf(wider).floorAreaM2).toBe(27);
  });

  it("stops at the minimum room size instead of collapsing a room", () => {
    const outline = outlineOf(pair.rooms);
    const right = outline.segments.find(
      (s) => s.axis === "vertical" && s.at === 8,
    )!;
    const squeezed = moveOutlineSegment(pair, right, -100);
    expect(squeezed.rooms.find((r) => r.name === "B")!.w).toBe(
      PRESET_MIN_ROOM_M,
    );
  });

  it("moves only the floor it was drawn from", () => {
    // An upper floor added as a copy has every wall on the same lines. Moving
    // its outer wall used to move the ground floor's wall too, unseen.
    const upper = pair.rooms.map((r) => ({ ...r, id: `${r.id}-up`, floor: 1 }));
    const two = { ...pair, rooms: [...pair.rooms, ...upper] };
    const right = outlineOf(upper).segments.find(
      (s) => s.axis === "vertical" && s.at === 8,
    )!;
    const moved = moveOutlineSegment(two, right, 1, 1);
    const widths = (floor: number) =>
      moved.rooms.filter((r) => (r.floor ?? 0) === floor).map((r) => r.w);
    expect(widths(0)).toEqual(pair.rooms.map((r) => r.w));
    expect(widths(1)).toEqual([4, 5]);
  });

  it("keeps the area identity after a reshape", () => {
    const outline = outlineOf(pair.rooms);
    const bottom = outline.segments.find(
      (s) => s.axis === "horizontal" && s.at === 3,
    )!;
    const deeper = moveOutlineSegment(pair, bottom, 1.5);
    const sum = deeper.rooms.reduce((total, r) => total + r.w * r.h, 0);
    expect(measuresOf(deeper).floorAreaM2).toBeCloseTo(sum, 6);
  });
});

describe("past the board's origin", () => {
  it("moves the whole plan, every floor, back onto the origin", () => {
    const upper = pair.rooms.map((r) => ({ ...r, id: `${r.id}-up`, floor: 1 }));
    const two = { ...pair, rooms: [...pair.rooms, ...upper] };
    const pulled = setRoomRect(
      two,
      pair.rooms[0].id,
      { y: -0.5 },
      undefined,
      true,
    );
    expect(pulled.rooms[0].y).toBe(-0.5);
    const back = shiftToOrigin(pulled);
    expect(Math.min(...back.rooms.map((r) => r.y))).toBe(0);
    // Everything else stepped down by the same half metre.
    expect(back.rooms.find((r) => r.id === pair.rooms[1].id)!.y).toBe(0.5);
    expect(back.rooms.filter((r) => r.floor === 1).map((r) => r.y)).toEqual([
      0.5, 0.5,
    ]);
  });

  it("leaves a plan on the origin as it is", () => {
    expect(shiftToOrigin(pair)).toBe(pair);
  });

  it("still holds a typed position at the origin", () => {
    const typed = setRoomRect(pair, pair.rooms[0].id, { x: -2 });
    expect(typed.rooms[0].x).toBe(0);
  });
});

describe("rooms", () => {
  it("lands a new room clear of the drawing", () => {
    const added = addRoom(pair, {
      name: "Store",
      spaceType: "store",
      w: 2,
      h: 2,
    });
    const store = added.rooms.find((r) => r.name === "Store")!;
    expect(store.x).toBe(8);
    expect(validatePreset(added).some((i) => i.code === "overlap")).toBe(false);
  });

  it("resizes on the grid", () => {
    const resized = setRoomRect(pair, "a", { w: 4.333 });
    expect(resized.rooms[0].w).toBe(4.35);
    expect(resized.rooms[1].w).toBe(4);
  });

  it("removes a room and leaves the rest measured", () => {
    const fewer = removeRoom(pair, "b");
    expect(fewer.rooms).toHaveLength(1);
    expect(measuresOf(fewer).floorAreaM2).toBe(12);
  });
});

describe("from a published plan", () => {
  const type = findBuildingTypeProgramme("3br-bungalow")!;
  const plan = buildPlanSpecifications(type, "NG").find(
    (p) => p.tier === "standard" && p.variant === "A",
  )!;

  it("seeds a document whose area is the floor it draws", () => {
    const seeded = documentFromPlan(plan);
    expect(seeded.rooms.length).toBeGreaterThan(5);
    // The identity: the document's area is the sum of the rooms it carries,
    // which are the ground floor's placed rooms at their drawn sizes.
    const drawn = plan.geometry.placed
      .filter((entry) => (entry.floor ?? 0) === 0)
      .reduce((total, entry) => total + entry.w * entry.h, 0);
    expect(measuresOf(seeded).floorAreaM2).toBeCloseTo(drawn, 2);
    // The published total may be larger only by what a document cannot hold: a
    // splayed bay off a room, or a second storey.
    const bays = (plan.geometry.bays ?? []).reduce(
      (total, bay) => total + Math.max(0, (bay.w - bay.depth) * bay.depth),
      0,
    );
    expect(
      Math.abs(plan.floorAreaM2 - measuresOf(seeded).floorAreaM2 - bays),
    ).toBeLessThan(0.05);
  });

  it("hands the drawing to the engines unchanged", () => {
    const seeded = documentFromPlan(plan);
    const geometry = documentToGeometry(seeded);
    expect(geometry.placed).toHaveLength(seeded.rooms.length);
    // The drawing is the document: no layout runs again.
    seeded.rooms.forEach((room, index) => {
      expect(geometry.placed[index].x).toBe(room.x);
      expect(geometry.placed[index].w).toBe(room.w);
    });
  });

  it("measures the same building in the takeoff engines", () => {
    const seeded = documentFromPlan(plan);
    const schedule = draftsToSchedule(documentToRoomDrafts(seeded), "meters", {
      label: seeded.name,
      marketCode: "NG",
    });
    const totals = scheduleTotals(schedule);
    expect(totals.floorAreaM2).toBeCloseTo(measuresOf(seeded).floorAreaM2, 0);
    expect(totals.netWallAreaM2).toBeGreaterThan(0);
  });
});

describe("saving and importing", () => {
  it("round-trips a preset", () => {
    const parsed = parsePreset(serializePreset(pair));
    expect(parsed?.rooms).toHaveLength(2);
    expect(measuresOf(parsed!)).toEqual(measuresOf(pair));
  });

  it("refuses a file that is not a preset", () => {
    expect(parsePreset("not json")).toBeNull();
    expect(parsePreset(JSON.stringify({ name: "x" }))).toBeNull();
    expect(
      parsePreset(JSON.stringify({ name: "x", rooms: [{ name: "A", x: 0 }] })),
    ).toBeNull();
  });
});
