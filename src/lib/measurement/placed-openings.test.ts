import { describe, expect, it } from "vitest";
import { draftsToSchedule, scheduleTotals } from "./building-schedule";
import type { RoomDraft } from "./building-presets";

/**
 * The size that was drawn is the size that is priced.
 *
 * A preset from Plan Studio places a door on a named wall at its own width and
 * height. The calculators used to receive only a count and price every door at
 * the market's standard size, so a drawn 900 mm door and a drawn 1000 mm door
 * cost the same. These tests pin the two behaviours that must both hold: placed
 * openings win, and a draft that was never placed keeps the counted standard.
 */

const room = (over: Partial<RoomDraft> = {}): RoomDraft => ({
  id: "r1",
  spaceType: "bedroom",
  label: "Bedroom",
  length: 5,
  width: 4,
  height: 3,
  quantity: 1,
  doors: 1,
  windows: 1,
  ...over,
});

type Placed = {
  id: string;
  label?: string;
  kind: string;
  width: number;
  height: number;
};

function allOpenings(schedule: ReturnType<typeof draftsToSchedule>): Placed[] {
  const rooms = (
    schedule as unknown as {
      rooms: Array<{ walls: Array<{ openings: Placed[] }> }>;
    }
  ).rooms;
  return rooms.flatMap((r) => r.walls.flatMap((w) => w.openings ?? []));
}

describe("placed openings reach the schedule at their drawn size", () => {
  it("prices a drawn door and window, not the standard ones", () => {
    const schedule = draftsToSchedule(
      [
        room({
          doors: 1,
          windows: 1,
          openings: [
            {
              id: "o1",
              category: "internal_door",
              widthMm: 900,
              heightMm: 2100,
              wall: "north",
              offsetMm: 600,
            },
            {
              id: "o2",
              category: "window",
              widthMm: 1500,
              heightMm: 1200,
              sillMm: 900,
              wall: "east",
              offsetMm: 300,
            },
          ],
        }),
      ],
      "meters",
      { marketCode: "NG" },
    );

    // 0.9 x 2.1 = 1.89 m2, plus 1.5 x 1.2 = 1.80 m2.
    expect(scheduleTotals(schedule).openingsAreaM2).toBeCloseTo(3.69, 6);
    const placed = allOpenings(schedule);
    expect(placed).toHaveLength(2);
    const door = placed.find((o) => o.kind === "door");
    const window = placed.find((o) => o.kind === "window");
    expect(door?.width).toBeCloseTo(0.9, 6);
    expect(door?.height).toBeCloseTo(2.1, 6);
    expect(window?.width).toBeCloseTo(1.5, 6);
    expect(window?.height).toBeCloseTo(1.2, 6);
  });

  it("puts a placed opening on the wall it names", () => {
    const schedule = draftsToSchedule(
      [
        room({
          openings: [
            {
              id: "o1",
              category: "window",
              widthMm: 1200,
              heightMm: 1000,
              wall: "east",
            },
          ],
        }),
      ],
      "meters",
      { marketCode: "NG" },
    );
    const walls = (
      schedule as unknown as {
        rooms: Array<{ walls: Array<{ id: string; openings: Placed[] }> }>;
      }
    ).rooms[0].walls;
    const host = walls.find((w) => (w.openings ?? []).length > 0);
    // East is the room's width side, which the schedule calls wall 3.
    expect(host?.id).toBe("room-0-0-w3");
  });

  it("keeps the market standard when nothing was placed", () => {
    const schedule = draftsToSchedule(
      [room({ doors: 1, windows: 1 })],
      "meters",
      {
        marketCode: "NG",
      },
    );
    const placed = allOpenings(schedule);
    expect(placed).toHaveLength(2);
    // A Nigerian internal door is 750 mm in the shared openings defaults, and a
    // window is not a door: the two must not be the same size.
    const door = placed.find((o) => o.kind === "door");
    const window = placed.find((o) => o.kind === "window");
    expect(door?.width).toBeCloseTo(0.75, 6);
    expect(window?.width).not.toBeCloseTo(0.75, 6);
  });

  it("ignores an opening with no measurable size instead of pricing a zero", () => {
    const schedule = draftsToSchedule(
      [
        room({
          doors: 1,
          windows: 0,
          openings: [
            {
              id: "bad",
              category: "internal_door",
              widthMm: 0,
              heightMm: 2100,
            },
          ],
        }),
      ],
      "meters",
      { marketCode: "NG" },
    );
    // The list is present but nothing in it can be measured, so the counted door
    // stands rather than a zero-area opening being deducted.
    expect(scheduleTotals(schedule).openingsAreaM2).toBeGreaterThan(0);
  });

  it("carries the counts a placed list implies, not the stored ones", () => {
    const schedule = draftsToSchedule(
      [
        room({
          doors: 3,
          windows: 3,
          openings: [
            {
              id: "o1",
              category: "entrance_door",
              widthMm: 1000,
              heightMm: 2100,
            },
          ],
        }),
      ],
      "meters",
      { marketCode: "NG" },
    );
    // One drawn opening means one opening in the schedule.
    expect(allOpenings(schedule)).toHaveLength(1);
    expect(scheduleTotals(schedule).openingsAreaM2).toBeCloseTo(2.1, 6);
  });
});
