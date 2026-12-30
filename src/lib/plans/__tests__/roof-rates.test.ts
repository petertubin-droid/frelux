/**
 * The rates adapter, with the price book mocked: the point is that a rate is
 * used only when the market's own book holds it.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";

const fetchEstimationMaterials = vi.fn();
const fetchMarketPriceBook = vi.fn();

vi.mock("@/lib/estimation/queries", () => ({
  fetchEstimationMaterials: (...args: unknown[]) =>
    fetchEstimationMaterials(...args),
  fetchMarketPriceBook: (...args: unknown[]) => fetchMarketPriceBook(...args),
}));

const { resolveRoofTakeoffRates } = await import("../roof-rates");

const materials = (slugs: string[]) => ({
  data: slugs.map((slug, index) => ({ slug, id: `id-${index}` })),
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("roof rates from the price book", () => {
  it("reads a rate per take-off key from the market's own prices", async () => {
    fetchEstimationMaterials.mockResolvedValue(
      materials([
        "roofing-sheet-per-piece",
        "timber-per-m",
        "fascia-per-meter",
      ]),
    );
    fetchMarketPriceBook.mockResolvedValue({
      byRef: new Map([
        ["id-0", 6500],
        ["id-1", 1200],
        ["id-2", 2800],
      ]),
      fromReference: new Set<string>(),
      asOf: new Map(),
      stale: new Set(),
    });

    const result = await resolveRoofTakeoffRates("NG");
    expect(result.rates.covering).toBe(6500);
    // The 50 x 100 mm timber is the reference section every member can be
    // priced from; a section the book does not price is not "missing".
    expect(result.rates["timber:50x100"]).toBe(1200);
    expect(result.rates.rafters).toBeUndefined();
    expect(result.missing).not.toContain("timber:50x150");
    expect(result.rates.fascia).toBe(2800);
    expect(result.missing).toContain("screws");
    expect(result.missing).not.toContain("covering");
    // A market with no valley gutter price reports it, never borrows one.
    expect(result.missing).toContain("valley-gutter");
  });

  it("reads the valley gutter from its own book item", async () => {
    fetchEstimationMaterials.mockResolvedValue(
      materials(["valley-gutter-per-meter", "ridge-cap-per-meter"]),
    );
    fetchMarketPriceBook.mockResolvedValue({
      byRef: new Map([
        ["id-0", 610],
        ["id-1", 900],
      ]),
      fromReference: new Set<string>(),
      asOf: new Map(),
      stale: new Set(),
    });
    const result = await resolveRoofTakeoffRates("KE");
    expect(result.rates["valley-gutter"]).toBe(610);
    expect(result.rates["ridge-caps"]).toBe(900);
    expect(result.missing).not.toContain("valley-gutter");
  });

  it("reads each covering's own book item under its own key", async () => {
    fetchEstimationMaterials.mockResolvedValue(
      materials([
        "roofing-sheet-per-piece",
        "asphalt-shingle-per-bundle",
        "concrete-roof-tile-per-piece",
        "natural-slate-per-piece",
      ]),
    );
    fetchMarketPriceBook.mockResolvedValue({
      byRef: new Map([
        ["id-0", 14],
        ["id-1", 38],
        // id-2 (concrete tile) has no price in this book.
        ["id-3", 3.2],
      ]),
      // The slate price is the Nigerian reference, not this market's own.
      fromReference: new Set(["id-3"]),
      asOf: new Map(),
      stale: new Set(),
    });

    const result = await resolveRoofTakeoffRates("US");
    expect(result.rates.covering).toBe(14);
    expect(result.rates["covering:asphalt-shingle"]).toBe(38);
    expect(result.rates["covering:concrete-tile"]).toBeUndefined();
    expect(result.rates["covering:natural-slate"]).toBeUndefined();
    expect(result.borrowed).toContain("id-3");
    // A covering the drawing may not use is not counted as a missing price.
    expect(result.missing.some((key) => key.startsWith("covering:"))).toBe(
      false,
    );
  });

  it("reports a reference-book price as missing rather than using it", async () => {
    fetchEstimationMaterials.mockResolvedValue(
      materials(["roofing-sheet-per-piece"]),
    );
    fetchMarketPriceBook.mockResolvedValue({
      byRef: new Map([["id-0", 6500]]),
      fromReference: new Set(["id-0"]),
      asOf: new Map(),
      stale: new Set(),
    });

    const result = await resolveRoofTakeoffRates("KE");
    expect(result.rates.covering).toBeUndefined();
    expect(result.missing).toContain("covering");
    expect(result.borrowed).toContain("id-0");
  });

  it("treats a zero price as no price", async () => {
    fetchEstimationMaterials.mockResolvedValue(materials(["timber-per-m"]));
    fetchMarketPriceBook.mockResolvedValue({
      byRef: new Map([["id-0", 0]]),
      fromReference: new Set<string>(),
      asOf: new Map(),
      stale: new Set(),
    });
    const result = await resolveRoofTakeoffRates("NG");
    expect(result.rates["timber:50x100"]).toBeUndefined();
    expect(result.missing).toContain("timber:50x100");
  });

  it("asks the book for the market it was given, defaulting to NG", async () => {
    fetchEstimationMaterials.mockResolvedValue(materials([]));
    fetchMarketPriceBook.mockResolvedValue({
      byRef: new Map(),
      fromReference: new Set<string>(),
      asOf: new Map(),
      stale: new Set(),
    });
    await resolveRoofTakeoffRates("");
    expect(fetchMarketPriceBook).toHaveBeenCalledWith("NG");
  });

  it("reads a timber section's own book price when the market has one", async () => {
    fetchEstimationMaterials.mockResolvedValue(
      materials(["timber-per-m", "timber-50x150-per-m", "timber-50x200-per-m"]),
    );
    fetchMarketPriceBook.mockResolvedValue({
      byRef: new Map([
        ["id-0", 1500],
        ["id-1", 2600],
      ]),
      fromReference: new Set<string>(["id-2"]),
      asOf: new Map(),
      stale: new Set(),
    });
    const result = await resolveRoofTakeoffRates("NG");
    expect(result.rates["timber:50x100"]).toBe(1500);
    expect(result.rates["timber:50x150"]).toBe(2600);
    // A section priced only in the NG reference book is never borrowed.
    expect(result.rates["timber:50x200"]).toBeUndefined();
    expect(result.borrowed).toContain("id-2");
  });
});
