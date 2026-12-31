/** The house in its compound: hand-checked layout rules for the 3D site. */
import { describe, expect, it } from "vitest";
import {
  BOUNDARY_WALL,
  DEFAULT_MARGINS,
  DESIGN_STYLES,
  buildCompound,
  compoundSite,
  designStyleOf,
  type CompoundPiece,
} from "@/lib/plans/compound-scene";

const house = { widthM: 12, depthM: 9 };
const inside = (p: CompoundPiece, site: ReturnType<typeof compoundSite>) => {
  const half = p.shape === "box" ? 0 : p.w / 2;
  const x0 = p.shape === "box" ? p.x : p.x - half;
  const z0 = p.shape === "box" ? p.z : p.z - half;
  const x1 = p.shape === "box" ? p.x + p.w : p.x + half;
  const z1 = p.shape === "box" ? p.z + p.d : p.z + half;
  return x0 >= site.minX - 0.05 && x1 <= site.maxX + 0.05 && z0 >= site.minZ - 0.05 && z1 <= site.maxZ + 0.05;
};
const overlapsHouse = (p: CompoundPiece) => {
  const half = p.shape === "box" ? 0 : p.w / 2;
  const x0 = p.shape === "box" ? p.x : p.x - half;
  const z0 = p.shape === "box" ? p.z : p.z - half;
  const x1 = p.shape === "box" ? p.x + p.w : p.x + half;
  const z1 = p.shape === "box" ? p.z + p.d : p.z + half;
  return x0 < house.widthM - 0.01 && x1 > 0.01 && z0 < house.depthM - 0.01 && z1 > 0.01;
};

describe("compound around the house", () => {
  it("without a plot, lays a yard with a deeper front for the drive", () => {
    const site = compoundSite(house, null);
    expect(site).toEqual({
      minX: -DEFAULT_MARGINS.side,
      maxX: 12 + DEFAULT_MARGINS.side,
      minZ: -DEFAULT_MARGINS.rear,
      maxZ: 9 + DEFAULT_MARGINS.front,
      fromPlot: false,
    });
  });

  it("with a plot, places the house behind its side and rear setbacks", () => {
    const plot = { widthM: 20, depthM: 30, frontSetbackM: 6, sideSetbackM: 3, rearSetbackM: 9 };
    const site = compoundSite(house, plot);
    expect(site).toEqual({ minX: -3, maxX: 17, minZ: -9, maxZ: 21, fromPlot: true });
  });

  it("still encloses a house bigger than its plot", () => {
    const site = compoundSite(house, { widthM: 8, depthM: 6, frontSetbackM: 0, sideSetbackM: 0, rearSetbackM: 0 });
    expect(site.maxX).toBeGreaterThan(house.widthM);
    expect(site.maxZ).toBeGreaterThan(house.depthM);
  });

  it("walls the land on four sides with a gate gap in the front only", () => {
    const { site, pieces } = buildCompound(house, null);
    const walls = pieces.filter((p) => p.kind === "boundary-wall");
    expect(walls).toHaveLength(5);
    for (const w of walls) expect(w.h).toBe(BOUNDARY_WALL.heightM);
    const front = walls.filter((w) => Math.abs(w.z - (site.maxZ - BOUNDARY_WALL.thicknessM)) < 1e-6);
    expect(front).toHaveLength(2);
    const gap = front[1].x - (front[0].x + front[0].w);
    const gate = pieces.find((p) => p.kind === "gate")!;
    expect(gate.w).toBeCloseTo(gap, 6);
    expect(gate.x).toBeCloseTo(front[0].x + front[0].w, 6);
    // Front wall plus gate spans the whole land width.
    expect(front[0].w + gap + front[1].w).toBeCloseTo(site.maxX - site.minX, 6);
    // Every wall carries a coping.
    expect(pieces.filter((p) => p.kind === "coping")).toHaveLength(5);
  });

  it("runs the driveway from the gate to the house front", () => {
    const { site, pieces } = buildCompound(house, null);
    const drive = pieces.find((p) => p.kind === "driveway")!;
    const gate = pieces.find((p) => p.kind === "gate")!;
    expect(drive.x).toBeGreaterThanOrEqual(gate.x - 1e-6);
    expect(drive.x + drive.w).toBeLessThanOrEqual(gate.x + gate.w + 1e-6);
    expect(drive.z).toBeCloseTo(house.depthM + 0.75, 6);
    expect(drive.z + drive.d).toBeCloseTo(site.maxZ - BOUNDARY_WALL.thicknessM, 6);
  });

  it("joins the walkway from the middle of the front to the drive", () => {
    const { pieces } = buildCompound(house, null);
    const walks = pieces.filter((p) => p.kind === "walkway");
    const drive = pieces.find((p) => p.kind === "driveway")!;
    expect(walks.length).toBeGreaterThanOrEqual(1);
    const out = walks[0];
    expect(out.x + out.w / 2).toBeCloseTo(house.widthM / 2, 6);
    if (walks[1]) {
      const across = walks[1];
      const touches =
        Math.abs(across.x + across.w - drive.x) < 1e-6 || Math.abs(across.x - (drive.x + drive.w)) < 1e-6;
      expect(touches).toBe(true);
    }
  });

  it("keeps everything inside the land and nothing but the band on the house", () => {
    const { site, pieces } = buildCompound(house, null, { eaveM: 3 });
    for (const p of pieces) {
      expect(inside(p, site), `${p.kind} outside the compound`).toBe(true);
      if (p.kind !== "lawn" && p.kind !== "accent-band") {
        expect(overlapsHouse(p), `${p.kind} on the house`).toBe(false);
      }
    }
  });

  it("keeps trees off the driveway and gate", () => {
    const { pieces } = buildCompound(house, null);
    const drive = pieces.find((p) => p.kind === "driveway")!;
    for (const tree of pieces.filter((p) => p.kind === "tree-trunk")) {
      const clear = tree.x + 1.4 <= drive.x || tree.x - 1.4 >= drive.x + drive.w || tree.z < drive.z;
      expect(clear).toBe(true);
    }
  });

  it("adds a pool only when the back garden takes it with its deck", () => {
    const shallow = buildCompound(house, null).pieces;
    expect(shallow.some((p) => p.kind === "pool-water")).toBe(false);
    const plot = { widthM: 20, depthM: 30, frontSetbackM: 6, sideSetbackM: 3, rearSetbackM: 9 };
    const deep = buildCompound(house, plot).pieces;
    const water = deep.find((p) => p.kind === "pool-water")!;
    const deck = deep.find((p) => p.kind === "pool-deck")!;
    expect(water.w * water.d).toBeCloseTo(18, 6);
    // The deck surrounds the water by 1.2 m on every side.
    expect(water.x - deck.x).toBeCloseTo(1.2, 6);
    expect(deck.x + deck.w - (water.x + water.w)).toBeCloseTo(1.2, 6);
    // And it sits clear of the house.
    expect(deck.z + deck.d).toBeLessThanOrEqual(-1.5 + 1e-6);
    expect(buildCompound(house, plot, { pool: false }).pieces.some((p) => p.kind === "pool-water")).toBe(false);
  });

  it("is the same every time for the same house", () => {
    expect(buildCompound(house, null, { eaveM: 3 })).toEqual(buildCompound(house, null, { eaveM: 3 }));
  });

  it("grows trees to suit the design style", () => {
    const plot = { widthM: 20, depthM: 30, frontSetbackM: 6, sideSetbackM: 3, rearSetbackM: 9 };
    const palms = buildCompound(house, plot, { tree: "palm" }).pieces;
    const cypress = buildCompound(house, plot, { tree: "cypress" }).pieces;
    expect(palms.filter((p) => p.kind === "tree-trunk").every((p) => p.h > 4)).toBe(true);
    expect(cypress.filter((p) => p.kind === "tree-crown").every((p) => p.shape === "cone")).toBe(true);
  });

  it("offers five design styles and falls back to classic", () => {
    expect(DESIGN_STYLES.map((s) => s.key)).toEqual([
      "classic",
      "modern-minimal",
      "tropical-contemporary",
      "mediterranean-modern",
      "dark-luxe",
    ]);
    expect(designStyleOf("nope").key).toBe("classic");
    expect(designStyleOf("dark-luxe").tree).toBe("round");
  });
});
