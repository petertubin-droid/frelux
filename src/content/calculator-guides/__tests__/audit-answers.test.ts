/**
 * The answers the search research asked for, checked against the engines.
 *
 * Each of these questions is a phrase people type ("1:3:6 mix bags per cubic
 * metre", "how many blocks in a bag of cement", "how many blocks to fence a
 * plot at 12 courses"). The answer is worth having only if it agrees with the
 * calculator on the same page, so every figure below is recomputed here from
 * the engine rather than trusted from the copy.
 */
import { describe, expect, it } from "vitest";
import { concreteTakeoffCalculatorGuide } from "../concrete-takeoff-calculator";
import { fenceBlockCalculatorGuide } from "../fence-block-calculator";
import { masonryCalculatorGuide } from "../masonry-calculator";
import { calculateFenceBlockwork } from "@/lib/estimation/fence-blockwork";
import { calculateMasonryTakeoff } from "@/lib/estimation/masonry-standalone-engine";

const answer = (guide: typeof masonryCalculatorGuide, question: RegExp) => {
  const faq = guide.faqs.find((f) => question.test(f.question));
  if (!faq) throw new Error(`No answer for ${question}`);
  return faq.answer;
};

describe("concrete: bags of cement per cubic metre", () => {
  it("states the 1:2:4, 1:1.5:3 and 1:3:6 counts the dry factor gives", () => {
    const text = answer(concreteTakeoffCalculatorGuide, /bags of cement/i);
    // 1.54 m³ dry per m³, 1,440 kg/m³ cement, 50 kg bags.
    const bags = (parts: number) =>
      Math.round(((1.54 * 1440) / parts / 50) * 10) / 10;
    expect(bags(7)).toBeCloseTo(6.3, 1); // 1:2:4
    expect(bags(5.5)).toBeCloseTo(8.1, 1); // 1:1.5:3
    expect(bags(10)).toBeCloseTo(4.4, 1); // 1:3:6
    expect(text).toContain("6.3 bags");
    expect(text).toContain("8.1 bags");
    expect(text).toContain("4.4 bags for 1:3:6");
  });
});

describe("masonry: blocks laid by one bag of cement", () => {
  const takeoff = (mix: "1:4" | "1:6") =>
    calculateMasonryTakeoff({
      marketCode: "NG",
      wallLengthM: 10,
      wallHeightM: 3,
      selectedUnitId: "ng-sandcrete-9in",
      openings: [],
      mortarMixRatio: mix,
    });

  it("matches the engine's own mortar count at 1:6 and 1:4", () => {
    const six = takeoff("1:6");
    const four = takeoff("1:4");
    const perBagSix = Math.round(six.unitsRequiredNet / six.cementBagsRequired);
    const perBagFour = Math.round(
      four.unitsRequiredNet / four.cementBagsRequired,
    );
    expect(perBagSix).toBe(69);
    expect(perBagFour).toBe(55);
    expect(six.unitsRequiredNet).toBe(274);
    expect(six.cementBagsRequired).toBe(4);
    expect(four.cementBagsRequired).toBe(5);

    const text = answer(masonryCalculatorGuide, /one bag of cement/i);
    expect(text).toContain("69 blocks");
    expect(text).toContain("55");
    expect(text).toContain("274 blocks");
    expect(text).toContain("4 bags");
  });
});

describe("fence block: a full plot at 9 and 12 courses", () => {
  const fence = (coaches: number) => {
    const out = calculateFenceBlockwork({
      market: "NG",
      lengthM: 30.48,
      widthM: 15.24,
      unitKey: "ng-block-6",
      coaches,
      mortarRatio: 4,
      wastage: 0.08,
    });
    if (!out.result) throw new Error(out.errors.join(" "));
    return out.result;
  };

  it("states the block, cement and sand counts the engine returns", () => {
    const nine = fence(9);
    const twelve = fence(12);
    const five = fence(5);
    expect(nine.blocks.total).toBe(1934);
    expect(nine.cement.bags).toBe(15);
    expect(twelve.blocks.total).toBe(2577);
    expect(twelve.cement.bags).toBe(19);
    expect(five.blocks.total).toBe(1074);

    const text = answer(fenceBlockCalculatorGuide, /9 or 12 courses/i);
    expect(text).toContain("1,934 blocks");
    expect(text).toContain("2,577 blocks");
    expect(text).toContain("15 bags");
    expect(text).toContain("19 bags");
    expect(text).toContain("1,074 blocks");
  });
});
