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

  it("keeps floor screeds named as floor screeds in every market (balcony-screed regression)", () => {
    const floors = [
      { name: "Balcony Screed", slug: "balcony-screed", description: "3m x 1.5m floor, 40mm thickness, standard mix." },
      { name: "Bathroom Floor Screed", slug: "bathroom-floor-screed", description: "2.5m x 2m floor, 40mm thickness, standard mix." },
      { name: "Large Hall Screed", slug: "large-hall-screed", description: "8m x 10m floor, 50mm thickness, standard mix." },
      { name: "Standard Room Floor Screed", slug: "standard-room-floor-screed", description: "4m x 5m floor, 50mm thickness, standard mix." },
    ];
    for (const market of ["US", "CA", "GB", "NG", "AU"]) {
      for (const t of floors) {
        const copy = marketTemplateCopy(t, market);
        expect(copy.name, `${market} ${t.slug}`).toBe(t.name);
        expect(copy.name.toLowerCase(), `${market} ${t.slug}`).not.toMatch(/drywall|skim/);
        expect(copy.description, `${market} ${t.slug}`).toBe(t.description);
        expect(copy.note, `${market} ${t.slug}`).toBeNull();
      }
    }
  });

  it("still renames wall screeding for US, Canadian and UK visitors", () => {
    expect(marketTemplateCopy({ name: "Corridor Walls", slug: "corridor-walls-screeding" }, "US").note).toMatch(/drywall/i);
    expect(marketTemplateCopy({ name: "Dining Room Screeding", slug: "dining-room-screeding" }, "GB").name).toBe("Dining Room Wall Skimming");
    expect(marketTemplateCopy({ name: "Dining Room Screeding", slug: "dining-room-screeding" }, "CA").name).toBe("Dining Room Drywall Skim Coat");
  });
});
