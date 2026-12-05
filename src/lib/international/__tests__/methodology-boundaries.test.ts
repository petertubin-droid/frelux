import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  boundaryViolations,
  ceilingMethodForMarket,
  methodologyForMaterial,
  priceGapsForMarkets,
} from "@/lib/international/methodology-boundaries";
import {
  ceilingSystemFor,
  POP_CEILING_SPECS,
} from "@/lib/home/bungalow-sample";
import {
  CONSTRUCTION_TOOLS,
  toolOfferedInMarket,
} from "@/config/construction-tools";
import { BUNDLED_POP_MATERIALS } from "@/lib/international/bundled-price-books";
import {
  collectScanSources,
  scanSourcesForMarket,
} from "@/lib/international/scan-sources";

/**
 * No engine may price another method's material, and no market may be handed
 * another market's method. These are the two ways the site has already gone
 * wrong once: a Nigerian ceiling sample that named gypsum boards, and a plaster
 * quote that carried a bonding agent Nigeria does not buy.
 */

const read = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8");

describe("material belongs to one method", () => {
  it("names the method a defining material belongs to", () => {
    expect(methodologyForMaterial("pop-cement-40kg")?.methodology).toBe(
      "pop_ceiling",
    );
    expect(
      methodologyForMaterial("polystyrene-ceiling-board")?.methodology,
    ).toBe("polystyrene_ceiling");
    expect(methodologyForMaterial("us-gypsum-board-4x8")?.methodology).toBe(
      "drywall_ceiling",
    );
    // Shared materials are not constrained.
    expect(methodologyForMaterial("drywall-screw-1-1-4")).toBeNull();
    expect(methodologyForMaterial("cornice-2m")).toBeNull();
  });

  it("keeps a drywall board out of a POP takeoff", () => {
    for (const [tier, spec] of Object.entries(POP_CEILING_SPECS)) {
      expect(
        boundaryViolations("pop_ceiling", spec.materials),
        `POP ${tier}`,
      ).toEqual([]);
    }
  });

  it("keeps POP and polystyrene out of the US drywall assemblies", () => {
    const assemblies = read("src/lib/us-market/assemblies.ts");
    expect(assemblies).not.toMatch(/\bpop[-\s]?cement\b/i);
    expect(assemblies).not.toMatch(/polystyrene/i);
    // And it does price the board its own method uses.
    expect(assemblies).toMatch(/gypsum|drywall/i);
  });

  it("keeps a board and a POP bag out of the plastering engines", () => {
    for (const file of [
      "src/lib/estimation/plastering-standalone-engine.ts",
      "src/lib/estimation/plaster-render-engine.ts",
    ]) {
      const source = read(file);
      expect(source, file).not.toMatch(/gypsum[-\s]?board/i);
      expect(source, file).not.toMatch(/\bpop[-\s]?cement\b/i);
      expect(source, file).not.toMatch(/polystyrene/i);
    }
  });
});

describe("market builds its own ceiling method", () => {
  it("agrees with the homepage sample on every market's method", () => {
    const markets = new Set<string>();
    for (const material of Object.values(BUNDLED_POP_MATERIALS)) {
      const market = String((material as { market?: string }).market ?? "");
      if (market) markets.add(market.toUpperCase());
    }
    for (const market of [
      "NG",
      "US",
      "GB",
      "CA",
      "DE",
      "AU",
      "GH",
      "KE",
      "FR",
      "IT",
    ]) {
      expect(ceilingMethodForMarket(market), market).toBe(
        ceilingSystemFor(market),
      );
    }
    expect(ceilingMethodForMarket("NG")).toBe("pop");
    for (const market of ["US", "GB", "CA", "DE", "AU"]) {
      expect(ceilingMethodForMarket(market), market).toBe("gypsum");
    }
  });

  it("resolves Ghana to POP now that its POP cement is priced", () => {
    // Seeded 2026-12-05 on the owner's blanket approval of price updates. The
    // method follows the price, so the calculator Ghana is offered and the method
    // its book resolves to agree.
    expect(ceilingMethodForMarket("GH")).toBe("pop");
    expect(ceilingSystemFor("GH")).toBe("pop");
    // Kenya's POP cement is still unpriced, so it still resolves to a board.
    expect(ceilingMethodForMarket("KE")).toBe("gypsum");
  });

  it("does not offer the POP tool to a market that builds a board ceiling", () => {
    const pop = CONSTRUCTION_TOOLS.find((tool) => tool.slug === "pop-ceiling");
    expect(pop).toBeTruthy();
    for (const market of ["NG", "GH", "KE"]) {
      expect(toolOfferedInMarket(pop!, market), market).toBe(true);
    }
    for (const market of ["US", "GB", "CA", "DE", "AU", "FR", "JP"]) {
      expect(toolOfferedInMarket(pop!, market), market).toBe(false);
    }
  });
});

describe("a seeded price carries the page it came from", () => {
  it("registers the Ghana and Kenya rows as scan targets", () => {
    const gh = scanSourcesForMarket("GH");
    const ke = scanSourcesForMarket("KE");
    expect(gh.some((s) => /pop/i.test(s.materialName))).toBe(true);
    expect(gh.some((s) => /cornice/i.test(s.materialName))).toBe(true);
    expect(ke.some((s) => /furring/i.test(s.materialName))).toBe(true);
    for (const source of [...gh, ...ke]) {
      expect(source.url).toMatch(/^https:\/\//);
      expect(source.observedAt).toBe("2026-12-05");
      expect(source.evidence).toBe("low");
    }
  });

  it("keeps every scan target on a market that owns it", () => {
    for (const source of collectScanSources()) {
      expect(source.market).toMatch(/^[A-Z]{2}$/);
      expect(source.materialName.length).toBeGreaterThan(0);
    }
  });
});

describe("price gaps are reported, never invented", () => {
  it("lists what a market's POP method needs and the index lacks", () => {
    const gaps = priceGapsForMarkets(
      ["NG"],
      ["POP Cement", "Main Channels", "Furring Channels", "Cornices"],
    );
    // Nigeria prices all four; a gap here would mean a takeoff priced at zero.
    expect(gaps).toEqual([]);
  });

  it("reports a gap rather than a derived price", () => {
    const gaps = priceGapsForMarkets(["US"], ["POP Cement"]);
    expect(gaps).toEqual([
      {
        market: "US",
        material: "POP Cement",
        reason: "no price recorded for this market",
      },
    ]);
  });
});
