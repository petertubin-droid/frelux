import { describe, expect, it } from "vitest";
import {
  marketTemplateCopy,
  marketTemplateTradeNames,
  usesDrywallCeiling,
} from "./template-names";

const screeding = {
  name: "Single Wall Screeding",
  slug: "single-wall-screeding",
  description: "Single wall screeding: 4m wide, 2.8m high.",
};

const pop = {
  name: "POP Ceiling Design",
  slug: "pop-ceiling-design-1",
  description: "POP ceiling with cornice.",
};

const painting = {
  name: "Standard Room Painting",
  slug: "standard-room-painting",
  description: "A 4 x 5 m living room repaint.",
};

describe("market template names", () => {
  it("calls a US wall drywall, not screeding", () => {
    const us = marketTemplateCopy(screeding, "US");
    expect(us.name).toBe("Single Wall Drywall Skim Coat");
    expect(us.name.toLowerCase()).not.toContain("screed");
    expect(us.description).toContain("Drywall Skim Coat");
    expect(us.note).toMatch(/joint compound and paper tape/i);
  });

  it("leaves the Nigerian and Ghanaian names alone", () => {
    for (const market of ["NG", "GH", "KE"]) {
      const local = marketTemplateCopy(screeding, market);
      expect(local.name, market).toBe("Single Wall Screeding");
      expect(local.note, market).toBeNull();
    }
  });

  it("calls a US POP ceiling a drywall ceiling", () => {
    const us = marketTemplateCopy(pop, "US");
    expect(us.name).toBe("Drywall Ceiling Design");
    expect(us.note).toMatch(/gypsum board|suspended grid/i);
  });

  it("keeps POP in the markets where POP is the trade", () => {
    expect(marketTemplateCopy(pop, "NG").name).toBe("POP Ceiling Design");
  });

  it("never touches a template whose trade name is the same everywhere", () => {
    const us = marketTemplateCopy(painting, "US");
    expect(us.name).toBe("Standard Room Painting");
    expect(us.note).toBeNull();
  });

  it("returns the template untouched when there is no market", () => {
    expect(marketTemplateCopy(screeding, null).name).toBe(
      "Single Wall Screeding",
    );
    expect(marketTemplateCopy(screeding, undefined).name).toBe(
      "Single Wall Screeding",
    );
  });

  it("advertises the market's own trades on the hub", () => {
    expect(marketTemplateTradeNames("US")).toEqual([
      "paint",
      "drywall skim coat",
      "drywall ceiling",
      "tile",
    ]);
    expect(marketTemplateTradeNames("NG")).toEqual([
      "paint",
      "screeding",
      "POP ceiling",
      "tile",
    ]);
    expect(usesDrywallCeiling("us")).toBe(true);
    expect(usesDrywallCeiling("NG")).toBe(false);
  });
});
