import { describe, expect, it } from "vitest";
import {
  calculateCoolingLoad,
  type CoolingRoom,
} from "../cooling-load-engine";

const living: CoolingRoom = {
  label: "Living",
  floorAreaM2: 24,
  ceilingHeightM: 3,
  exposedWallLengthM: 10,
  windowAreaM2: 4,
  windowOrientation: "west",
  shadingFactor: 0.7,
  roofExposed: true,
  occupants: 4,
  equipmentW: 300,
};
const base = { outdoorDesignC: 35, outdoorMoistureGPerKg: 20 };

describe("calculateCoolingLoad", () => {
  it("works the living room heat balance term by term", () => {
    const r = calculateCoolingLoad({ ...base, rooms: [living] });
    const b = r.rooms[0].breakdown;
    expect(b.walls).toBe(832); // 2.0 × 26 m² × (11 + 5) K
    expect(b.roof).toBe(624); // 1.0 × 24 × (11 + 15)
    expect(b.glassConduction).toBe(255); // 5.8 × 4 × 11
    expect(b.solar).toBe(980); // 4 × 500 × 0.7 × 0.7
    expect(b.airSensible).toBe(541); // 1.23 × 40 L/s × 11
    expect(b.airLatent).toBe(1288); // 3.01 × 40 × 10.7
    expect(r.rooms[0].totalW).toBe(6086);
    expect(r.rooms[0].btuPerHour).toBe(20766); // 6,086 W × 3.412
    expect(r.rooms[0].unitBtu).toBe(24000);
  });

  it("sums rooms into tons and electrical input", () => {
    const r = calculateCoolingLoad({
      ...base,
      rooms: [
        living,
        {
          ...living,
          label: "Bed",
          floorAreaM2: 14,
          exposedWallLengthM: 7,
          windowAreaM2: 2,
          windowOrientation: "east",
          occupants: 2,
          equipmentW: 100,
        },
      ],
    });
    expect(r.totalW).toBe(9348);
    expect(r.tons).toBeCloseTo(2.66, 2);
    expect(r.electricalKw).toBeCloseTo(2.92, 2);
    expect(
      r.lines.find((l) => l.key === "refrigerant-pipe-sets")!.quantity,
    ).toBe(2);
  });

  it("drops the sun when the window faces away or is shaded out", () => {
    const pole = calculateCoolingLoad({
      ...base,
      rooms: [{ ...living, windowOrientation: "pole" }],
    });
    const shaded = calculateCoolingLoad({
      ...base,
      rooms: [{ ...living, shadingFactor: 0 }],
    });
    expect(pole.rooms[0].breakdown.solar).toBe(235); // 4 × 120 × 0.7 × 0.7
    expect(shaded.rooms[0].breakdown.solar).toBe(0);
  });

  it("counts several units when a room outgrows the largest size", () => {
    const r = calculateCoolingLoad({
      ...base,
      unitSizesBtu: [9000, 12000],
      rooms: [living],
    });
    expect(r.rooms[0].units).toBe(2);
    expect(r.warnings.join(" ")).toMatch(/largest unit size/);
  });

  it("rejects missing climate data and impossible rooms", () => {
    expect(() =>
      calculateCoolingLoad({
        outdoorDesignC: Number.NaN,
        outdoorMoistureGPerKg: 20,
        rooms: [living],
      }),
    ).toThrow(/Outdoor design temperature/);
    expect(() =>
      calculateCoolingLoad({ ...base, outdoorDesignC: 22, rooms: [living] }),
    ).toThrow(/above the indoor setpoint/);
    expect(() =>
      calculateCoolingLoad({
        ...base,
        rooms: [{ ...living, windowAreaM2: 40 }],
      }),
    ).toThrow(/larger than the exposed wall/);
    expect(() => calculateCoolingLoad({ ...base, rooms: [] })).toThrow(
      /at least one room/,
    );
  });
});
