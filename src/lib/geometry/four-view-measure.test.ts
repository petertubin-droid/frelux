import { describe, it, expect } from "vitest";
import { emptyFace, measureFace } from "./four-view-measure";

describe("measureFace", () => {
  /**
   * The default handles: a wall spanning 76% of the photo's width, 65% of its
   * height. These cases use a square photo (aspect 1), so a fraction across
   * and a fraction down are the same number of pixels; the aspect cases are
   * in their own block below.
   */
  function face(overrides: Partial<ReturnType<typeof emptyFace>> = {}) {
    return {
      ...emptyFace(),
      image: "data:image/png;base64,AA",
      aspect: 1,
      ...overrides,
    };
  }

  it("turns one stated length into millimetres for the whole elevation", () => {
    const geometry = measureFace(face({ referenceMm: "12000" }));
    // The reference is the wall width, so the width is exactly the stated length.
    expect(geometry.widthMm).toBeCloseTo(12000, 6);
    // 650 rectified px against a 760 px width: 650 / 760 x 12000.
    expect(geometry.eaveHeightMm).toBeCloseTo((650 / 760) * 12000, 4);
    expect(geometry.ready).toBe(true);
  });

  it("scales from the eave height when that is the known length", () => {
    const geometry = measureFace(
      face({ referenceMm: "3000", referenceMode: "height" }),
    );
    expect(geometry.eaveHeightMm).toBeCloseTo(3000, 6);
    expect(geometry.widthMm).toBeCloseTo((760 / 650) * 3000, 4);
  });

  it("measures a ridge above the eave as a positive rise", () => {
    const geometry = measureFace(
      face({
        referenceMm: "12000",
        ridge: { x: 0.5, y: 0.05 },
      }),
    );
    expect(geometry.roofRiseMm).not.toBeNull();
    expect(geometry.roofRiseMm!).toBeGreaterThan(0);
  });

  it("measures each opening in millimetres and its offset along the wall", () => {
    const geometry = measureFace(
      face({
        referenceMm: "12000",
        openings: [
          {
            id: "o1",
            kind: "door",
            rect: { x: 0.2, y: 0.5, w: 0.1, h: 0.35 },
          },
        ],
      }),
    );
    expect(geometry.openings).toHaveLength(1);
    const door = geometry.openings[0];
    expect(door.kind).toBe("door");
    expect(door.widthMm).toBeCloseTo((100 / 760) * 12000, 3);
    expect(door.heightMm).toBeCloseTo((350 / 650) * (650 / 760) * 12000, 3);
    expect(door.offsetMm).toBeCloseTo((80 / 760) * 12000, 3);
    expect(door.areaMm2).toBeGreaterThan(0);
  });

  it("is not ready without a photograph or a stated length", () => {
    const noPhoto = measureFace(face({ image: null, referenceMm: "12000" }));
    expect(noPhoto.ready).toBe(false);
    expect(noPhoto.problems.join(" ")).toMatch(/No photograph loaded/);

    const noLength = measureFace(face({ referenceMm: "" }));
    expect(noLength.ready).toBe(false);
    expect(noLength.problems.join(" ")).toMatch(/known length in millimetres/);
  });

  it("refuses a degenerate quad instead of dividing by it", () => {
    const collapsed = face({
      referenceMm: "12000",
      quad: [
        { x: 0.5, y: 0.5 },
        { x: 0.5, y: 0.5 },
        { x: 0.5, y: 0.5 },
        { x: 0.5, y: 0.5 },
      ],
    });
    const geometry = measureFace(collapsed);
    expect(geometry.matrix).toBeNull();
    expect(geometry.ready).toBe(false);
  });

  describe("photo proportions", () => {
    /**
     * A 1200 × 800 px photo (aspect 1.5). The default handles cover 76% of
     * the width and 65% of the height: 912 × 520 px of wall. Stating the
     * 2,600 mm eave height gives 2,600 / 520 = 5 mm per px, so the wall is
     * 912 × 5 = 4,560 mm wide. The old code measured both fractions on the
     * same 1,000-unit ruler (760 × 650) and returned 760 × 4 = 3,040 mm.
     */
    it("reads a 3:2 photo in true proportion when the eave height is known", () => {
      const geometry = measureFace(
        face({ aspect: 1.5, referenceMode: "height", referenceMm: "2600" }),
      );
      expect(geometry.eaveHeightMm).toBeCloseTo(2600, 6);
      expect(geometry.widthMm).toBeCloseTo(4560, 6);
    });

    /** Same photo, 4,560 mm width stated: 4,560 / 912 = 5 mm per px, 520 × 5 = 2,600 mm (old: 3,900 mm). */
    it("reads a 3:2 photo in true proportion when the width is known", () => {
      const geometry = measureFace(face({ aspect: 1.5, referenceMm: "4560" }));
      expect(geometry.widthMm).toBeCloseTo(4560, 6);
      expect(geometry.eaveHeightMm).toBeCloseTo(2600, 6);
    });

    /** Window 0.16 × 0.16 of the photo = 192 × 128 px; at 5 mm/px 960 × 640 mm, offset (0.42 − 0.12) × 1200 × 5 = 1,800 mm. */
    it("measures openings in the same proportion", () => {
      const geometry = measureFace(
        face({
          aspect: 1.5,
          referenceMode: "height",
          referenceMm: "2600",
          openings: [
            {
              id: "w1",
              kind: "window",
              rect: { x: 0.42, y: 0.45, w: 0.16, h: 0.16 },
            },
          ],
        }),
      );
      expect(geometry.openings[0].widthMm).toBeCloseTo(960, 6);
      expect(geometry.openings[0].heightMm).toBeCloseTo(640, 6);
      expect(geometry.openings[0].offsetMm).toBeCloseTo(1800, 6);
      expect(geometry.openings[0].areaMm2).toBeCloseTo(960 * 640, 3);
    });

    it("waits for the photo's size instead of measuring with a guess", () => {
      const geometry = measureFace(face({ aspect: null, referenceMm: "4560" }));
      expect(geometry.ready).toBe(false);
      expect(geometry.widthMm).toBeNull();
      expect(geometry.problems.join(" ")).toMatch(
        /Reading the photograph's size/,
      );
    });
  });

  it("reads 12,000 with a thousands comma and names a length that is not a number", () => {
    expect(measureFace(face({ referenceMm: "12,000" })).widthMm).toBeCloseTo(
      12000,
      6,
    );
    const words = measureFace(face({ referenceMm: "twelve" }));
    expect(words.ready).toBe(false);
    expect(words.problems.join(" ")).toMatch(/"twelve" is not a length/);
    const negative = measureFace(face({ referenceMm: "-300" }));
    expect(negative.ready).toBe(false);
    expect(negative.problems.join(" ")).toMatch(/above 0/);
  });
});
