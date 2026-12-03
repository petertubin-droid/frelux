/**
 * The wall has to be the market's own. Hand figures below are for a 100 m² wall
 * 2.7 m high with 8 m² of openings, which is roughly the sample's two bedroom
 * type, so a regression in either engine shows up here.
 */
import { describe, expect, it } from "vitest";
import {
  buildWallPackage,
  cementBagLabelFor,
  wallSystemFor,
} from "./wall-system";

const INPUT = {
  perimeterM: 40,
  wallHeightM: 2.7,
  wallAreaM2: 100,
  grossWallAreaM2: 108,
  openingsAreaM2: 8,
};

describe("wall system per market", () => {
  it("builds a timber frame where a timber frame is the normal wall", () => {
    expect(wallSystemFor("US")).toBe("timber_frame");
    expect(wallSystemFor("CA")).toBe("timber_frame");
    expect(wallSystemFor("NZ")).toBe("timber_frame");
  });

  it("builds masonry everywhere else, in the market's own unit", () => {
    expect(wallSystemFor("DE")).toBe("masonry");
    expect(wallSystemFor("NG")).toBe("masonry");
    const de = buildWallPackage({ ...INPUT, marketCode: "DE" });
    const ng = buildWallPackage({ ...INPUT, marketCode: "NG" });
    const fr = buildWallPackage({ ...INPUT, marketCode: "FR" });
    expect(de.label).toMatch(/Normalformat|NF/);
    expect(ng.label).toMatch(/Sandcrete/);
    expect(fr.label).toMatch(/Parpaing/);
  });

  it("counts cement in the bag the market sells", () => {
    expect(cementBagLabelFor("US")).toBe("94 lb bags");
    expect(cementBagLabelFor("DE")).toBe("25 kg bags");
    expect(cementBagLabelFor("FR")).toBe("25 kg bags");
    expect(cementBagLabelFor("NG")).toBe("50 kg bags");
    const de = buildWallPackage({ ...INPUT, marketCode: "DE" });
    expect(de.lines[1].unit).toBe("25 kg bags");
  });

  it("prices a United States wall by the piece, not by the block", () => {
    const us = buildWallPackage({ ...INPUT, marketCode: "US" });
    expect(us.system).toBe("timber_frame");
    const slugs = us.lines.map((line) => line.slug);
    expect(slugs).toContain("timber-stud");
    expect(slugs).toContain("sheathing-board");
    expect(slugs).toContain("drywall-board");
    expect(slugs).not.toContain("block-per-piece");

    // 40 m of run at 406 mm centres is 100 studs; bought as 2.44 m lengths that
    // is 122 pieces, which is what the merchant sells and what is priced.
    expect(us.quantities.units).toBe(100);
    const studs = us.lines.find((line) => line.slug === "timber-stud")!;
    expect(studs.quantity).toBe(122);
    // Sheathing is the gross face less the 8 m² of openings, at 2.9729 m² a
    // 4 x 8 sheet, plus 10% waste.
    expect(us.quantities.sheathingSheets).toBe(38);
    expect(us.quantities.boardSheets).toBe(38);
  });

  it("uses the exact 4 x 8 sheet area of 2.9729 m²", () => {
    const sheet = 1.2192 * 2.4384;
    expect(sheet).toBeCloseTo(2.9729, 4);
    const us = buildWallPackage({ ...INPUT, marketCode: "US" });
    const sheathing = us.lines.find((line) => line.slug === "sheathing-board")!;
    expect(sheathing.basis).toContain("2.9729");
  });

  it("keeps the timber frame out of the masonry quantities", () => {
    const us = buildWallPackage({ ...INPUT, marketCode: "US" });
    expect(us.quantities.cementBags).toBe(0);
    expect(us.quantities.sandM3).toBe(0);
    expect(us.quantities.mortarMix).toBe("n/a");
  });
});
