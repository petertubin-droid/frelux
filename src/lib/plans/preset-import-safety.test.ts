/**
 * Regressions for reading a plan file: a file is outside input, so what it
 * claims is checked before it reaches the board, the schedule or the costing.
 */
import { describe, expect, it } from "vitest";
import {
  PRESET_MAX_FLOORS,
  PRESET_MAX_ROOMS,
  parsePreset,
} from "./preset-document";

const room = (overrides: Record<string, unknown> = {}) => ({
  id: "living",
  name: "Living",
  spaceType: "living_room",
  x: 0,
  y: 0,
  w: 4,
  h: 3,
  ceilingM: 3,
  doors: 0,
  windows: 0,
  floor: 0,
  openings: [],
  ...overrides,
});
const file = (extra: Record<string, unknown>) =>
  JSON.stringify({ name: "Test", storeys: 1, rooms: [room()], ...extra });
const window = (overrides: Record<string, unknown> = {}) => ({
  id: "w1",
  category: "window",
  label: "Window",
  widthMm: 1200,
  heightMm: 1200,
  sillMm: 900,
  wall: "north",
  offsetMm: 500,
  ...overrides,
});

describe("parsePreset: limits on what a file may claim", () => {
  it("refuses a file claiming more floors than the studio draws, quickly", () => {
    const started = Date.now();
    expect(parsePreset(file({ storeys: 1_000_000 }))).toBeNull();
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it("refuses a room placed on a floor past the limit", () => {
    expect(
      parsePreset(file({ rooms: [room({ floor: PRESET_MAX_FLOORS + 5 })] })),
    ).toBeNull();
  });

  it("refuses a file with more rooms than the limit", () => {
    const rooms = Array.from({ length: PRESET_MAX_ROOMS + 1 }, (_, i) =>
      room({ id: `r${i}`, x: (i % 20) * 5, y: Math.floor(i / 20) * 4 }),
    );
    expect(parsePreset(file({ rooms }))).toBeNull();
  });

  it("still reads an ordinary two-storey file", () => {
    const parsed = parsePreset(
      file({ storeys: 2, rooms: [room(), room({ id: "bed", floor: 1 })] }),
    );
    expect(parsed?.rooms.length).toBe(2);
  });
});

describe("parsePreset: doors and windows that cannot exist", () => {
  const openingsOf = (openings: unknown[]) =>
    parsePreset(file({ rooms: [room({ openings })] }))!.rooms[0].openings ??
    [];

  it("drops openings with a zero or negative width or height", () => {
    expect(openingsOf([window({ widthMm: -900 })])).toHaveLength(0);
    expect(openingsOf([window({ heightMm: 0 })])).toHaveLength(0);
  });

  it("drops openings that start before the wall or run past its end", () => {
    // The north wall of a 4 m room is 4000 mm long.
    expect(openingsOf([window({ offsetMm: -100 })])).toHaveLength(0);
    expect(openingsOf([window({ offsetMm: 3500 })])).toHaveLength(0);
    expect(openingsOf([window({ offsetMm: 2800 })])).toHaveLength(1);
  });
});

describe("parsePreset: repeated ids", () => {
  it("gives a repeated room id a fresh one", () => {
    const parsed = parsePreset(
      file({ rooms: [room(), room({ x: 4 })] }),
    )!;
    const ids = parsed.rooms.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(2);
    expect(ids[0]).toBe("living");
  });

  it("gives a repeated opening id a fresh one, across rooms too", () => {
    const parsed = parsePreset(
      file({
        rooms: [
          room({ openings: [window(), window({ offsetMm: 2000 })] }),
          room({ id: "bed", x: 4, openings: [window()] }),
        ],
      }),
    )!;
    const ids = parsed.rooms.flatMap((entry) =>
      (entry.openings ?? []).map((opening) => opening.id),
    );
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
  });
});
