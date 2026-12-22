import { describe, expect, it } from "vitest";
import { scaffold } from "./scaffolding";

/**
 * Hand arithmetic, 48 m perimeter, 6 m high, 2.0 m lifts, 2.4 m bays, 4 boards
 * per bay, ties on a 4 m grid:
 *
 *   face      = 48 x 6 = 288.00 m2
 *   lifts     = ceil(6 / 2.0) = 3
 *   bays      = ceil(48 / 2.4) = 20
 *   standards = 2 x (20 + 1) = 42
 *   ledgers   = 2 x 20 x 3 = 120   (one tube per bay, per row, per lift)
 *   transoms  = (20 + 1) x 3 = 63  (a transom at every standard, per lift)
 *   boards    = 3 x 20 x 4 = 240
 *   ties      = ceil(48 / 4) x ceil(6 / 4) = 12 x 2 = 24
 */
describe("scaffolding", () => {
  it("matches the hand arithmetic for a 48 m by 6 m face", () => {
    const r = scaffold({ perimeter_m: 48, height_m: 6 });
    expect(r.face_area_m2).toBeCloseTo(288, 10);
    expect(r.lifts).toBe(3);
    expect(r.bays).toBe(20);
    expect(r.standards).toBe(42);
    expect(r.ledgers).toBe(120);
    expect(r.transoms).toBe(63);
    expect(r.boards).toBe(240);
    expect(r.ties).toBe(24);
  });

  it("rounds lifts and bays up, never down", () => {
    const r = scaffold({ perimeter_m: 49, height_m: 6.1 });
    expect(r.lifts).toBe(4);
    expect(r.bays).toBe(21);
  });

  it("prices the hire on the face area", () => {
    const r = scaffold({
      perimeter_m: 48,
      height_m: 6,
      hire_rate_per_m2_week: 2.5,
      weeks: 4,
    });
    expect(r.hire_cost).toBeCloseTo(288 * 2.5 * 4, 10);
  });

  it("returns no hire cost without a rate and a period", () => {
    expect(scaffold({ perimeter_m: 48, height_m: 6 }).hire_cost).toBeNull();
  });

  it("uses a 3 m bay when the caller asks for one", () => {
    const r = scaffold({ perimeter_m: 48, height_m: 6, bay_length_m: 3 });
    expect(r.bays).toBe(16);
    expect(r.standards).toBe(34);
  });

  it("rejects a non-positive height", () => {
    expect(() => scaffold({ perimeter_m: 48, height_m: 0 })).toThrow(/Height/);
  });

  it("refuses part of a board", () => {
    expect(() => scaffold({ perimeter_m: 48, height_m: 6, boards_per_bay: 4.5 })).toThrow(
      /whole number/,
    );
  });
});
