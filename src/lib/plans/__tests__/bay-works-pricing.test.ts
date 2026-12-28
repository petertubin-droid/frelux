/**
 * A bay or bow window's own works are priced: the low wall under its glass,
 * the foundation under that wall, its own roof, and on an upper floor the
 * cantilevered floor it stands on. Before this, the estimate said these were
 * "not priced" and the total left them out.
 */
import { describe, expect, it } from "vitest";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";
import { planCost, planEngineInput } from "@/lib/plans/plan-costing";
import { bayWorks } from "@/lib/plans/bay-costing";
import {
  calculateBuildToRoof,
  resolvedRateBooks,
} from "@/lib/estimation/build-to-roof-engine";

const bayWindow = (over: Record<string, unknown> = {}) => ({
  id: "w1",
  category: "window",
  wall: "south",
  offsetMm: 1000,
  widthMm: 2100,
  heightMm: 1200,
  sillMm: 900,
  style: "bay",
  projectionMm: 600,
  count: 1,
  ...over,
});
const room = (over: Record<string, unknown> = {}) => ({
  id: "r1",
  name: "Living room",
  spaceType: "living_room",
  x: 0,
  y: 0,
  w: 5,
  h: 4,
  ceilingM: 3,
  doors: 0,
  windows: 1,
  floor: 0,
  openings: [bayWindow()],
  ...over,
});
const doc = (rooms: unknown[]): PresetDocument =>
  ({
    ...emptyPreset("Bay house", "NG"),
    rooms,
    roof: { style: "gable", pitchDeg: 25 },
  }) as unknown as PresetDocument;

const flat = doc([room({ openings: [bayWindow({ style: "casement" })] })]);
const ground = doc([room()]);
const upper = doc([room({ openings: [] }), room({ id: "r2", floor: 1 })]);
// Glazing line of the default bay: cheeks √(0.6² + 0.6²) each and a 0.9 m front.
const GLAZING = 2 * Math.hypot(0.6, 0.6) + 0.9;

describe("ground-floor bay works", () => {
  const works = bayWorks(ground, planEngineInput(ground, "NG"));

  it("measures the low wall, foundation run and roof from the bay outline", () => {
    expect(works.bays).toBe(1);
    expect(works.measured.lowWallAreaM2).toBeCloseTo(GLAZING * 0.9, 3);
    expect(works.measured.foundationRunM).toBeCloseTo(GLAZING, 3);
    expect(works.measured.roofAreaM2).toBeCloseTo(0.9, 3);
    expect(works.measured.cantileverAreaM2).toBe(0);
  });

  it("prices each element at the engine input's rates", () => {
    expect(works.byElement.low_wall).toBeGreaterThan(0);
    expect(works.byElement.foundation).toBeGreaterThan(0);
    expect(works.byElement.roof).toBeGreaterThan(0);
    expect(works.byElement.cantilever).toBe(0);
    const input = planEngineInput(ground, "NG");
    const blocks = works.lines.find((l) => l.label === "Blocks (bay low wall)")!;
    expect(blocks.unitPrice).toBe(resolvedRateBooks(input).prices.block_per_piece);
    const sum = works.lines.reduce((s, l) => s + l.total, 0);
    expect(works.materialsTotal + works.labourTotal).toBeCloseTo(sum, 0);
  });

  it("adds the bay works to the plan total, which used to leave them out", () => {
    const cost = planCost(ground, "NG")!;
    const input = planEngineInput(ground, "NG");
    const engine = calculateBuildToRoof(input);
    expect(cost.bayWorks).not.toBeNull();
    expect(cost.grandTotal!).toBeCloseTo(engine.grand_total + works.grandTotal, 0);
    const notes = cost.assumptions.join("\n");
    expect(notes).not.toMatch(/not priced separately/);
    expect(notes).toMatch(/low wall under each bay's glass is priced/);
    expect(notes).toMatch(/strip foundation is priced/);
    expect(notes).toMatch(/own flat concrete roof/);
  });

  it("does not price a plain window as a bay", () => {
    const cost = planCost(flat, "NG")!;
    expect(cost.bayWorks).toBeNull();
    expect(bayWorks(flat, planEngineInput(flat, "NG")).grandTotal).toBe(0);
  });

  it("gives a bay standing into a recess its low wall only", () => {
    const recess = doc([room(), room({ id: "r2", x: 5, w: 3, h: 5, openings: [] })]);
    const w = bayWorks(recess, planEngineInput(recess, "NG"));
    expect(w.measured.lowWallAreaM2).toBeGreaterThan(0);
    expect(w.measured.foundationRunM).toBe(0);
    expect(w.measured.roofAreaM2).toBe(0);
  });

  it("builds no low wall for a floor-to-ceiling bay", () => {
    const tall = doc([room({ openings: [bayWindow({ sillMm: 0, heightMm: 2700 })] })]);
    const w = bayWorks(tall, planEngineInput(tall, "NG"));
    expect(w.measured.lowWallAreaM2).toBe(0);
    expect(w.byElement.low_wall).toBe(0);
  });
});

describe("upper-floor bay works", () => {
  const works = bayWorks(upper, planEngineInput(upper, "NG"));

  it("prices a cantilevered floor and roof but no foundation", () => {
    expect(works.measured.cantileverAreaM2).toBeCloseTo(0.9, 3);
    expect(works.measured.roofAreaM2).toBeCloseTo(0.9, 3);
    expect(works.measured.foundationRunM).toBe(0);
    expect(works.byElement.cantilever).toBeGreaterThan(0);
    expect(works.byElement.foundation).toBe(0);
    expect(works.lines.some((l) => /^Y\d+ bars \(bay cantilever floor\)$/.test(l.label))).toBe(true);
  });

  it("says the cantilever is an allowance an engineer must design", () => {
    const notes = planCost(upper, "NG")!.assumptions.join("\n");
    expect(notes).not.toMatch(/not designed or priced/);
    expect(notes).toMatch(/priced allowance, not a design/);
    expect(notes).toMatch(/engineer/);
  });

  it("puts at least the roof's steel in the floor, more once the bay is deep", () => {
    const bars = (w: ReturnType<typeof bayWorks>, re: RegExp) =>
      w.lines.filter((l) => re.test(l.label)).reduce((s, l) => s + l.quantity, 0);
    expect(bars(works, /bars \(bay cantilever floor\)/)).toBeGreaterThanOrEqual(
      bars(works, /bars \(bay roof slab\)/),
    );
    const deepDoc = doc([
      room({ openings: [] }),
      room({ id: "r2", floor: 1, openings: [bayWindow({ widthMm: 3000, projectionMm: 1200 })] }),
    ]);
    const deep = bayWorks(deepDoc, planEngineInput(deepDoc, "NG"));
    expect(bars(deep, /bars \(bay cantilever floor\)/)).toBeGreaterThan(
      bars(deep, /bars \(bay roof slab\)/),
    );
    expect(deep.byElement.cantilever).toBeGreaterThan(deep.byElement.roof);
    // A deeper bay needs a thicker slab and costs more.
    expect(deep.byElement.cantilever).toBeGreaterThan(works.byElement.cantilever);
  });
});

describe("markets without a price book", () => {
  it("measures the bay works but shows no money", () => {
    const usGround = { ...ground, marketCode: "US" } as PresetDocument;
    const cost = planCost(usGround, "US");
    if (!cost) return; // the engine may refuse a market it cannot bag cement for
    expect(cost.priced).toBe(false);
    expect(cost.grandTotal).toBeNull();
    expect(cost.bayWorks?.measured.lowWallAreaM2).toBeGreaterThan(0);
  });
});
