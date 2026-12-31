/** The house in its compound: hand-checked layout rules for the 3D site. */
import { describe, expect, it } from "vitest";
import {
  BOUNDARY_WALL,
  DEFAULT_MARGINS,
  DESIGN_STYLES,
  buildCompound,
  compoundSite,
  designStyleOf,
  PILLAR_BAY_M,
  STREET,
  STREET_KINDS,
  type CompoundPiece,
} from "@/lib/plans/compound-scene";

const house = { widthM: 12, depthM: 9 };
const bigPlot = {
  widthM: 20,
  depthM: 30,
  frontSetbackM: 6,
  sideSetbackM: 3,
  rearSetbackM: 9,
};

/**
 * A piece's footprint in plan, turned pieces included: the eight corners of
 * the box turned X then Y then Z about its centre, as three.js turns a mesh
 * with Euler order XYZ.
 */
const footprint = (p: CompoundPiece) => {
  if (!p.rot) {
    const half = p.shape === "box" ? 0 : p.w / 2;
    const x0 = p.shape === "box" ? p.x : p.x - half;
    const z0 = p.shape === "box" ? p.z : p.z - half;
    const x1 = p.shape === "box" ? p.x + p.w : p.x + half;
    const z1 = p.shape === "box" ? p.z + p.d : p.z + half;
    return { x0, x1, z0, z1 };
  }
  const box = p.shape === "box";
  const cx = box ? p.x + p.w / 2 : p.x;
  const cz = box ? p.z + p.d / 2 : p.z;
  // Round shapes stand on their axis: a cylinder's length is its height.
  const [hw, hh, hd] = box
    ? [p.w / 2, p.h / 2, p.d / 2]
    : [p.w / 2, p.h / 2, p.w / 2];
  const [ax, ay, az] = p.rot;
  const xs: number[] = [];
  const zs: number[] = [];
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) {
        let x = sx * hw;
        let y = sy * hh;
        let z = sz * hd;
        // Matrix for Euler XYZ is Rx * Ry * Rz: apply Z first, then Y, then X.
        [x, y] = [
          x * Math.cos(az) - y * Math.sin(az),
          x * Math.sin(az) + y * Math.cos(az),
        ];
        [x, z] = [
          x * Math.cos(ay) + z * Math.sin(ay),
          -x * Math.sin(ay) + z * Math.cos(ay),
        ];
        [y, z] = [
          y * Math.cos(ax) - z * Math.sin(ax),
          y * Math.sin(ax) + z * Math.cos(ax),
        ];
        xs.push(cx + x);
        zs.push(cz + z);
      }
  return {
    x0: Math.min(...xs),
    x1: Math.max(...xs),
    z0: Math.min(...zs),
    z1: Math.max(...zs),
  };
};
const inside = (p: CompoundPiece, site: ReturnType<typeof compoundSite>) => {
  const { x0, x1, z0, z1 } = footprint(p);
  return (
    x0 >= site.minX - 0.05 &&
    x1 <= site.maxX + 0.05 &&
    z0 >= site.minZ - 0.05 &&
    z1 <= site.maxZ + 0.05
  );
};
const overlapsHouse = (p: CompoundPiece) => {
  const { x0, x1, z0, z1 } = footprint(p);
  return (
    x0 < house.widthM - 0.01 &&
    x1 > 0.01 &&
    z0 < house.depthM - 0.01 &&
    z1 > 0.01
  );
};
const overlap = (a: CompoundPiece, b: CompoundPiece) => {
  const fa = footprint(a);
  const fb = footprint(b);
  return (
    fa.x0 < fb.x1 - 1e-6 &&
    fa.x1 > fb.x0 + 1e-6 &&
    fa.z0 < fb.z1 - 1e-6 &&
    fa.z1 > fb.z0 + 1e-6
  );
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
    const plot = {
      widthM: 20,
      depthM: 30,
      frontSetbackM: 6,
      sideSetbackM: 3,
      rearSetbackM: 9,
    };
    const site = compoundSite(house, plot);
    expect(site).toEqual({
      minX: -3,
      maxX: 17,
      minZ: -9,
      maxZ: 21,
      fromPlot: true,
    });
  });

  it("still encloses a house bigger than its plot", () => {
    const site = compoundSite(house, {
      widthM: 8,
      depthM: 6,
      frontSetbackM: 0,
      sideSetbackM: 0,
      rearSetbackM: 0,
    });
    expect(site.maxX).toBeGreaterThan(house.widthM);
    expect(site.maxZ).toBeGreaterThan(house.depthM);
  });

  it("walls the land on four sides with a gate gap in the front only", () => {
    const { site, pieces } = buildCompound(house, null);
    const walls = pieces.filter((p) => p.kind === "boundary-wall");
    expect(walls).toHaveLength(5);
    for (const w of walls) expect(w.h).toBe(BOUNDARY_WALL.heightM);
    const front = walls.filter(
      (w) => Math.abs(w.z - (site.maxZ - BOUNDARY_WALL.thicknessM)) < 1e-6,
    );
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
    expect(drive.z + drive.d).toBeCloseTo(
      site.maxZ - BOUNDARY_WALL.thicknessM,
      6,
    );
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
        Math.abs(across.x + across.w - drive.x) < 1e-6 ||
        Math.abs(across.x - (drive.x + drive.w)) < 1e-6;
      expect(touches).toBe(true);
    }
  });

  it("keeps everything but the street inside the land and nothing but the band on the house", () => {
    for (const [plot, tree] of [
      [null, "round"],
      [bigPlot, "round"],
      [bigPlot, "palm"],
      [bigPlot, "cypress"],
      [null, "palm"],
    ] as const) {
      const { site, pieces } = buildCompound(house, plot, { eaveM: 3, tree });
      for (const p of pieces) {
        if (STREET_KINDS.has(p.kind)) continue;
        expect(
          inside(p, site),
          `${p.kind} (${tree}) outside the compound`,
        ).toBe(true);
        if (p.kind !== "lawn" && p.kind !== "accent-band") {
          expect(overlapsHouse(p), `${p.kind} (${tree}) on the house`).toBe(
            false,
          );
        }
      }
    }
    const { site, pieces } = buildCompound(house, null, { eaveM: 3 });
    for (const p of pieces) {
      if (STREET_KINDS.has(p.kind)) continue;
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
      const clear =
        tree.x + 1.4 <= drive.x ||
        tree.x - 1.4 >= drive.x + drive.w ||
        tree.z < drive.z;
      expect(clear).toBe(true);
    }
  });

  it("adds a pool only when the back garden takes it with its deck", () => {
    const shallow = buildCompound(house, null).pieces;
    expect(shallow.some((p) => p.kind === "pool-water")).toBe(false);
    const plot = {
      widthM: 20,
      depthM: 30,
      frontSetbackM: 6,
      sideSetbackM: 3,
      rearSetbackM: 9,
    };
    const deep = buildCompound(house, plot).pieces;
    const water = deep.find((p) => p.kind === "pool-water")!;
    const deck = deep.find((p) => p.kind === "pool-deck")!;
    expect(water.w * water.d).toBeCloseTo(18, 6);
    // The deck surrounds the water by 1.2 m on every side.
    expect(water.x - deck.x).toBeCloseTo(1.2, 6);
    expect(deck.x + deck.w - (water.x + water.w)).toBeCloseTo(1.2, 6);
    // And it sits clear of the house.
    expect(deck.z + deck.d).toBeLessThanOrEqual(-1.5 + 1e-6);
    expect(
      buildCompound(house, plot, { pool: false }).pieces.some(
        (p) => p.kind === "pool-water",
      ),
    ).toBe(false);
  });

  it("is the same every time for the same house", () => {
    expect(buildCompound(house, null, { eaveM: 3 })).toEqual(
      buildCompound(house, null, { eaveM: 3 }),
    );
  });

  it("grows trees to suit the design style", () => {
    const plot = {
      widthM: 20,
      depthM: 30,
      frontSetbackM: 6,
      sideSetbackM: 3,
      rearSetbackM: 9,
    };
    const palms = buildCompound(house, plot, { tree: "palm" }).pieces;
    const cypress = buildCompound(house, plot, { tree: "cypress" }).pieces;
    expect(
      palms.filter((p) => p.kind === "tree-trunk").every((p) => p.h > 4),
    ).toBe(true);
    expect(
      cypress
        .filter((p) => p.kind === "tree-crown")
        .every((p) => p.shape === "cone"),
    ).toBe(true);
  });

  it("offers eight design styles, three faced in real materials, and falls back to classic", () => {
    expect(DESIGN_STYLES.map((s) => s.key)).toEqual([
      "classic",
      "modern-minimal",
      "tropical-contemporary",
      "mediterranean-modern",
      "dark-luxe",
      "brick-traditional",
      "stone-villa",
      "nordic-timber",
    ]);
    expect(designStyleOf("nope").key).toBe("classic");
    expect(designStyleOf("dark-luxe").tree).toBe("round");
    expect(designStyleOf("brick-traditional").wallMaterial).toBe("brick");
    expect(designStyleOf("stone-villa").wallMaterial).toBe("stone");
    expect(designStyleOf("nordic-timber").wallMaterial).toBe("cladding");
    // Every style is complete: no missing colour or material.
    for (const style of DESIGN_STYLES) {
      for (const value of [
        style.accent,
        style.frame,
        style.fence,
        style.paving,
        style.car,
      ]) {
        expect(Number.isInteger(value), style.key).toBe(true);
      }
      expect(["plaster", "brick", "stone", "cladding"]).toContain(
        style.fenceMaterial,
      );
      expect(["interlock", "paving", "concrete"]).toContain(style.drive);
    }
  });

  it("stands pillars along the boundary wall no more than a bay apart", () => {
    const { site, pieces } = buildCompound(house, bigPlot);
    const pillars = pieces.filter((p) => p.kind === "pillar");
    expect(pieces.filter((p) => p.kind === "pillar-cap")).toHaveLength(
      pillars.length,
    );
    const rear = pillars
      .filter((p) => Math.abs(p.z - site.minZ) < 1e-6)
      .sort((a, b) => a.x - b.x);
    expect(rear[0].x).toBeCloseTo(site.minX, 6);
    expect(rear[rear.length - 1].x + rear[rear.length - 1].w).toBeCloseTo(
      site.maxX,
      6,
    );
    for (let i = 1; i < rear.length; i++) {
      expect(rear[i].x - rear[i - 1].x).toBeLessThanOrEqual(
        PILLAR_BAY_M * 1.25,
      );
    }
    // No pillar stands in the gate opening.
    const gate = pieces.find((p) => p.kind === "gate")!;
    for (const p of pillars) {
      const inGap =
        p.x + p.w > gate.x + 1e-6 &&
        p.x < gate.x + gate.w - 1e-6 &&
        p.z > site.maxZ - 1;
      expect(inGap).toBe(false);
    }
  });

  it("faces the gate with slats inside the leaf", () => {
    const { pieces } = buildCompound(house, null);
    const gate = pieces.find((p) => p.kind === "gate")!;
    const slats = pieces.filter((p) => p.kind === "gate-slat");
    expect(slats.length).toBeGreaterThanOrEqual(4);
    for (const s of slats) {
      expect(s.x).toBeGreaterThanOrEqual(gate.x);
      expect(s.x + s.w).toBeLessThanOrEqual(gate.x + gate.w + 1e-6);
      expect(s.y + s.h).toBeLessThanOrEqual(gate.y + gate.h + 1e-6);
    }
  });

  it("lays the street outside the front wall, across the whole land, and can leave it out", () => {
    const { site, pieces } = buildCompound(house, null);
    const road = pieces.find((p) => p.kind === "road")!;
    const kerb = pieces.find((p) => p.kind === "kerb")!;
    const apron = pieces.find((p) => p.kind === "street-apron")!;
    const drive = pieces.find((p) => p.kind === "driveway")!;
    expect(kerb.z).toBeCloseTo(site.maxZ + STREET.vergeM, 6);
    expect(road.z).toBeCloseTo(kerb.z + kerb.d, 6);
    expect(road.d).toBe(STREET.widthM);
    expect(road.x).toBeLessThan(site.minX);
    expect(road.x + road.w).toBeGreaterThan(site.maxX);
    // The apron carries the drive across the verge to the kerb.
    expect(apron.x).toBeCloseTo(drive.x, 6);
    expect(apron.w).toBeCloseTo(drive.w, 6);
    expect(apron.z).toBeCloseTo(site.maxZ, 6);
    expect(apron.z + apron.d).toBeCloseTo(kerb.z, 6);
    expect(
      buildCompound(house, null, { street: false }).pieces.some((p) =>
        STREET_KINDS.has(p.kind),
      ),
    ).toBe(false);
  });

  it("parks the sample car on the drive, clear of the house and the gate", () => {
    const { site, pieces } = buildCompound(house, null);
    const drive = pieces.find((p) => p.kind === "driveway")!;
    const body = pieces.find((p) => p.kind === "car-body")!;
    const glass = pieces.find((p) => p.kind === "car-glass")!;
    const wheels = pieces.filter((p) => p.kind === "car-wheel");
    expect(wheels).toHaveLength(4);
    expect(body.x).toBeGreaterThanOrEqual(drive.x);
    expect(body.x + body.w).toBeLessThanOrEqual(drive.x + drive.w + 1e-6);
    expect(body.z).toBeGreaterThan(drive.z);
    expect(body.z + body.d).toBeLessThan(site.maxZ - BOUNDARY_WALL.thicknessM);
    expect(glass.y).toBeCloseTo(body.y + body.h, 6);
    for (const wheel of wheels) {
      // Axle level and across the car, wheel standing on the drive.
      expect(wheel.rot).toEqual([
        0,
        0,
        Math.round((Math.PI / 2) * 1000) / 1000,
      ]);
      expect(wheel.y + wheel.h / 2 - wheel.w / 2).toBeCloseTo(-0.205, 3);
    }
    expect(
      buildCompound(house, null, { car: false }).pieces.some(
        (p) => p.kind === "car-body",
      ),
    ).toBe(false);
    // A drive too short to park in gets no car.
    const shallow = {
      widthM: 20,
      depthM: 13,
      frontSetbackM: 0,
      sideSetbackM: 3,
      rearSetbackM: 0,
    };
    expect(
      buildCompound(house, shallow).pieces.some((p) => p.kind === "car-body"),
    ).toBe(false);
  });

  it("plants beds along the house front, off the walkway and the drive", () => {
    const { pieces } = buildCompound(house, null);
    const beds = pieces.filter((p) => p.kind === "flower-bed");
    expect(beds.length).toBe(2);
    const paths = pieces.filter(
      (p) => p.kind === "walkway" || p.kind === "driveway",
    );
    for (const bed of beds) {
      expect(bed.z).toBeGreaterThanOrEqual(house.depthM);
      for (const path of paths)
        expect(overlap(bed, path), `bed on ${path.kind}`).toBe(false);
    }
    const plants = pieces.filter(
      (p) => p.kind === "shrub" || p.kind === "flower",
    );
    expect(plants.length).toBeGreaterThan(4);
    for (const plant of plants) {
      expect(
        beds.some((bed) => plant.x >= bed.x && plant.x <= bed.x + bed.w),
      ).toBe(true);
    }
  });

  it("gives every palm eight arching fronds and every broadleaf a layered crown", () => {
    const palms = buildCompound(house, bigPlot, { tree: "palm" }).pieces;
    const trunks = palms.filter((p) => p.kind === "tree-trunk").length;
    const fronds = palms.filter((p) => p.kind === "tree-crown" && p.rot);
    expect(fronds).toHaveLength(trunks * 8);
    for (const frond of fronds) expect(frond.rot![0]).toBeGreaterThan(0);
    const broadleaf = buildCompound(house, bigPlot).pieces;
    expect(broadleaf.filter((p) => p.kind === "tree-crown")).toHaveLength(
      broadleaf.filter((p) => p.kind === "tree-trunk").length * 3,
    );
  });

  it("sets two loungers on the pool deck, off the water", () => {
    const { pieces } = buildCompound(house, bigPlot);
    const deck = pieces.find((p) => p.kind === "pool-deck")!;
    const water = pieces.find((p) => p.kind === "pool-water")!;
    const loungers = pieces.filter((p) => p.kind === "lounger");
    expect(loungers).toHaveLength(2);
    for (const l of loungers) {
      expect(l.x).toBeGreaterThanOrEqual(deck.x);
      expect(l.x + l.w).toBeLessThanOrEqual(deck.x + deck.w);
      expect(l.z + l.d).toBeLessThanOrEqual(deck.z + deck.d + 1e-6);
      expect(overlap(l, water)).toBe(false);
    }
    expect(overlap(loungers[0], loungers[1])).toBe(false);
  });
});

describe("compoundFrame", () => {
  it("stays centred on the house and widens to take in the compound", async () => {
    const { compoundFrame } = await import("../compound-scene");
    const site = { minX: -10, maxX: 22, minZ: -12, maxZ: 18, fromPlot: true };
    const f = compoundFrame({ widthM: 12, depthM: 6 }, site);
    expect(f.offsetX + f.widthM / 2).toBeCloseTo(6, 3);
    expect(f.offsetZ + f.depthM / 2).toBeCloseTo(3, 3);
    expect(f.widthM).toBeGreaterThan(12);
    expect(f.depthM).toBeGreaterThan(6);
  });
  it("never frames tighter than the house itself", async () => {
    const { compoundFrame } = await import("../compound-scene");
    const f = compoundFrame(
      { widthM: 30, depthM: 20 },
      { minX: 0, maxX: 30, minZ: 0, maxZ: 20, fromPlot: true },
    );
    expect(f.widthM).toBe(30);
    expect(f.depthM).toBe(20);
  });
});
