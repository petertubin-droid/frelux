/**
 * The pitch helper: rise and run, degrees and rise per 12 are one angle.
 *
 * A roofer checks a roof with a level and a tape and reports the rise over the
 * run; a drawing gives degrees; a US drawing gives rise per 12. Before this
 * helper the roof covering tool only accepted degrees, so a measured roof had
 * to be converted by hand before it could be priced.
 */
import { describe, expect, it } from "vitest";
import {
  calculateRoofCovering,
  pitchFromDegrees,
  pitchFromRiseRun,
  resolvePitch,
} from "../roof-covering-engine";
import { SpecialistInputError } from "../types";

const base = {
  lengthM: 12,
  widthM: 10,
  overhangM: 0.6,
  roofType: "gable" as const,
  material: "stone_coated" as const,
};

describe("pitch helper", () => {
  it("turns a measured rise and run into degrees, ratio and rise per 12", () => {
    const p = pitchFromRiseRun(1.5, 4);
    // atan(0.375) = 20.556°
    expect(p.deg).toBeCloseTo(20.6, 1);
    expect(p.ratio).toBe("1 : 2.67");
    expect(p.xIn12).toBeCloseTo(4.5, 2);
    expect(p.percent).toBeCloseTo(37.5, 1);
  });

  it("reads a pitch per 12 the way a US drawing gives it", () => {
    // 6 in 12 is the common US roof: 26.57°
    const p = pitchFromRiseRun(6, 12);
    expect(p.deg).toBeCloseTo(26.6, 1);
    expect(p.xIn12).toBeCloseTo(6, 2);
    expect(p.ratio).toBe("1 : 2");
  });

  it("states the same angle whichever way it was entered", () => {
    const fromDegrees = pitchFromDegrees(30);
    const fromRiseRun = pitchFromRiseRun(1, Math.sqrt(3));
    expect(fromRiseRun.deg).toBeCloseTo(fromDegrees.deg, 1);
    expect(fromRiseRun.xIn12).toBeCloseTo(fromDegrees.xIn12, 1);
  });

  it("prefers a typed angle and falls back to the measurements", () => {
    expect(resolvePitch({ pitchDeg: 25 }).source).toBe("degrees");
    expect(
      resolvePitch({ pitchRiseM: 1.5, pitchRunM: 4 }).pitch.deg,
    ).toBeCloseTo(20.6, 1);
    expect(
      resolvePitch({ pitchDeg: 25, pitchRiseM: 1.5, pitchRunM: 4 }).pitch.deg,
    ).toBe(25);
  });

  it("refuses half a measurement or none at all, and says what it needs", () => {
    expect(() => resolvePitch({ pitchRiseM: 1.5 })).toThrow(
      SpecialistInputError,
    );
    expect(() => resolvePitch({})).toThrow(
      /pitch in degrees, or the rise and run/i,
    );
    expect(() => pitchFromRiseRun(0, 4)).toThrow(SpecialistInputError);
    expect(() => pitchFromRiseRun(9, 1)).toThrow(/not a roof pitch/i);
  });

  it("prices the same roof from a measured rise and run as from degrees", () => {
    const degrees = calculateRoofCovering({ ...base, pitchDeg: 20.556 });
    const measured = calculateRoofCovering({
      ...base,
      pitchRiseM: 1.5,
      pitchRunM: 4,
    });
    expect(measured.roofAreaM2).toBeCloseTo(degrees.roofAreaM2, 1);
    expect(measured.purchaseSheets).toBe(degrees.purchaseSheets);
    expect(measured.pitch.ratio).toBe("1 : 2.67");
    expect(measured.pitch.xIn12).toBeCloseTo(4.5, 2);
  });

  it("keeps a flat roof flat and gives it no pitch to state", () => {
    const flat = calculateRoofCovering({ ...base, roofType: "flat" });
    expect(flat.pitch.deg).toBe(0);
    expect(flat.pitch.ratio).toBe("flat");
    expect(flat.summary.some((s) => s.label === "Roof pitch")).toBe(false);
  });

  it("prints the pitch in the summary and the assumptions", () => {
    const r = calculateRoofCovering({ ...base, pitchRiseM: 1.5, pitchRunM: 4 });
    expect(r.summary.find((s) => s.label === "Roof pitch")?.value).toBeCloseTo(
      20.6,
      1,
    );
    expect(
      r.assumptions.some(
        (a) =>
          a.includes("1 : 2.67") &&
          a.includes("worked out from the rise and run"),
      ),
    ).toBe(true);
  });
});
