import { describe, expect, it } from "vitest";
import {
  DPC_ABOVE_GROUND_M,
  foundationCoursesFor,
} from "@/lib/estimation/build-to-roof-engine";

/**
 * Foundation blockwork used to be a fixed four courses whatever the trench, so
 * a 1.2 m trench with a 225 mm footing was left about 200 mm short and a shallow
 * trench was over-ordered. The courses now follow the geometry.
 */
const cases = [
  {
    name: "typical 0.9 m trench, 225 mm footing, 9 inch block",
    depth: 0.9,
    blinding: 0.05,
    footing: 0.225,
    block: 9,
  },
  {
    name: "deep 1.2 m trench",
    depth: 1.2,
    blinding: 0.05,
    footing: 0.225,
    block: 9,
  },
  {
    name: "shallow 0.6 m trench",
    depth: 0.6,
    blinding: 0.05,
    footing: 0.225,
    block: 9,
  },
  {
    name: "6 inch block in a 1.0 m trench",
    depth: 1.0,
    blinding: 0.05,
    footing: 0.225,
    block: 6,
  },
];

describe("foundation blockwork courses", () => {
  for (const c of cases) {
    it(`covers the trench: ${c.name}`, () => {
      const input = {
        foundation_depth: c.depth,
        blinding_thickness: c.blinding,
        footing_thickness: c.footing,
        block_height: c.block,
      };
      const { courseHeight, courses } = foundationCoursesFor(input);
      const needed = c.depth - c.blinding - c.footing + DPC_ABOVE_GROUND_M;
      expect(courseHeight * courses).toBeGreaterThanOrEqual(needed - 1e-9);
      expect(courseHeight * (courses - 1)).toBeLessThan(needed);
      expect(courses).toBeGreaterThanOrEqual(1);
    });
  }

  it("keeps a typical Nigerian trench at four courses", () => {
    expect(
      foundationCoursesFor({
        foundation_depth: 0.9,
        blinding_thickness: 0.05,
        footing_thickness: 0.225,
        block_height: 9,
      }).courses,
    ).toBe(4);
  });

  it("adds a course for a 1.2 m trench instead of stopping at four", () => {
    expect(
      foundationCoursesFor({
        foundation_depth: 1.2,
        blinding_thickness: 0.05,
        footing_thickness: 0.225,
        block_height: 9,
      }).courses,
    ).toBe(5);
  });
});
