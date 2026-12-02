import { describe, expect, it } from "vitest";
import {
  calculateCarpentryFrame,
  priceFrameRoles,
} from "@/lib/estimation/carpentry-frame-engine";

/**
 * Hand-computed expectations. The arithmetic is written out here so a failure
 * points at the engine, not at a number copied back from it.
 *
 *   studs      = ceil(length / spacing) + 1
 *   stud m     = studs x height x waste factor
 *   plate m    = length x plates x waste factor
 *   nogging m  = rows x (studs - 1) x spacing x waste factor
 *   sheets     = ceil(net face x waste factor / 2.44 x 1.22)
 */

describe("carpentry frame engine", () => {
  it("counts a plain wall: 26 studs, 68.64 m of stud, 33 m of plate", () => {
    const out = calculateCarpentryFrame({
      marketCode: "NG",
      walls: [{ lengthM: 10, heightM: 2.4 }],
      studSpacingMm: 400,
      studDepthMm: 89,
      studWidthMm: 38,
      plateCount: 3,
      noggingSpacingMm: 1350,
      sheathing: "osb",
      wastePercent: 10,
    });
    expect(out.ok).toBe(true);
    const data = out.data!;
    expect(data.totals.studs).toBe(26);
    expect(data.totals.studLengthM).toBe(68.64);
    expect(data.totals.plateLengthM).toBe(33);
    expect(data.totals.noggingLengthM).toBe(11);
    expect(data.totals.netFaceM2).toBe(24);
    expect(data.totals.sheathingM2).toBe(26.4);
    expect(data.totals.sheathingSheets).toBe(9);
    expect(data.totals.fixingsKg).toBe(3.247);
  });

  it("deducts openings from the face and counts a lintel for each one", () => {
    const out = calculateCarpentryFrame({
      marketCode: "NG",
      walls: [
        {
          lengthM: 6,
          heightM: 2.4,
          openings: [{ widthM: 1.2, heightM: 1.2 }],
        },
      ],
      sheathing: "ply",
      wastePercent: 10,
    });
    const data = out.data!;
    expect(data.totals.netFaceM2).toBe(12.96);
    expect(data.totals.lintels).toBe(1);
    // 1.2 m opening plus 0.3 m of bearing, then the 10% waste factor.
    expect(data.totals.lintelLengthM).toBe(1.65);
    expect(data.totals.sheathingM2).toBe(14.26);
    expect(data.totals.sheathingSheets).toBe(5);
  });

  it("reports a role for every priced line", () => {
    const out = calculateCarpentryFrame({
      marketCode: "GB",
      walls: [
        { lengthM: 5, heightM: 2.4, openings: [{ widthM: 1, heightM: 2.1 }] },
      ],
      sheathing: "osb",
    });
    const roles = out.data!.roles.map((role) => role.role);
    expect(roles).toContain("timber-stud");
    expect(roles).toContain("timber-plate");
    expect(roles).toContain("timber-lintel");
    expect(roles).toContain("sheathing-board");
    expect(roles).toContain("frame-fixing");
    for (const role of out.data!.roles) {
      expect(role.quantity).toBeGreaterThan(0);
      expect(role.basis.length).toBeGreaterThan(0);
    }
  });

  it("flags a slender stud with the ratio it used", () => {
    const out = calculateCarpentryFrame({
      marketCode: "NG",
      walls: [{ lengthM: 5, heightM: 3 }],
      studDepthMm: 50,
      studWidthMm: 38,
    });
    const checks = out.data!.checks.join(" ");
    expect(checks).toContain("60");
    expect(checks).toContain("engineer");
  });

  it("flags a lintel span past three metres", () => {
    const out = calculateCarpentryFrame({
      marketCode: "NG",
      walls: [
        { lengthM: 8, heightM: 2.4, openings: [{ widthM: 3.6, heightM: 2.1 }] },
      ],
    });
    expect(out.data!.checks.join(" ")).toContain("3.6");
  });

  it("refuses an empty takeoff instead of returning zeros", () => {
    const out = calculateCarpentryFrame({ marketCode: "NG", walls: [] });
    expect(out.ok).toBe(false);
    expect(out.errors[0]).toMatch(/at least one wall/i);
  });

  it("refuses a run with no height", () => {
    const out = calculateCarpentryFrame({
      marketCode: "NG",
      walls: [{ lengthM: 4, heightM: 0 }],
    });
    expect(out.ok).toBe(false);
  });

  it("adds sheathing only when a board is chosen", () => {
    const out = calculateCarpentryFrame({
      marketCode: "NG",
      walls: [{ lengthM: 4, heightM: 2.4 }],
      sheathing: "none",
    });
    expect(out.data!.totals.sheathingM2).toBe(0);
    expect(out.data!.roles.map((r) => r.role)).not.toContain("sheathing-board");
  });

  it("prices the roles it can and names the ones it cannot", () => {
    const out = calculateCarpentryFrame({
      marketCode: "NG",
      walls: [
        {
          lengthM: 10,
          heightM: 2.4,
          openings: [{ widthM: 1.2, heightM: 1.2 }],
        },
      ],
      sheathing: "osb",
    });
    const priced = priceFrameRoles(
      out.data!,
      {
        "timber-stud": 1550,
        "timber-plate": 1550,
        "timber-nogging": 1550,
        "timber-lintel": 1550,
      },
      "NGN",
    );
    // 68.64 + 33 + 11 + 1.65 metres at 1550 per metre.
    expect(priced.lines.find((l) => l.role === "timber-stud")!.amount).toBe(
      106392,
    );
    expect(priced.total).toBeGreaterThan(0);
    expect(priced.unpriced).toContain("sheathing-board");
    expect(priced.unpriced).toContain("frame-fixing");
    expect(priced.currency).toBe("NGN");
  });
});
