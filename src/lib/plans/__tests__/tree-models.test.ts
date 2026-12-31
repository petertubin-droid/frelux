/** Modelled garden trees (2026-12-31). */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildTree, seedAt, seededRandom } from "../tree-models";

const extent = (g: THREE.BufferGeometry) => {
  g.computeBoundingBox();
  return g.boundingBox!;
};

describe("garden trees", () => {
  it("grows a broadleaf with a trunk, limbs and an irregular crown of clusters", () => {
    const tree = buildTree("round", { seed: 42, trunkM: 2.2 });
    expect(tree.species).toBe("round");
    expect(tree.leafUnits).toBeGreaterThanOrEqual(16);
    // A garden tree 5–7 m tall with a crown 1.4–2.4 m from the trunk.
    expect(tree.heightM).toBeGreaterThan(5);
    expect(tree.heightM).toBeLessThan(7);
    expect(tree.radiusM).toBeGreaterThan(1.4);
    expect(tree.radiusM).toBeLessThan(2.4);
    // The crown sits above head height; the trunk stands on the ground.
    expect(extent(tree.foliage).min.y).toBeGreaterThan(1.8);
    expect(extent(tree.bark).min.y).toBeCloseTo(0, 1);
    expect(tree.foliage.getAttribute("color").count).toBe(
      tree.foliage.getAttribute("position").count,
    );
  });

  it("grows a palm with a curved trunk, a head of fronds and coconuts", () => {
    const tree = buildTree("palm", { seed: 7, trunkM: 4.6 });
    expect(tree.leafUnits).toBeGreaterThanOrEqual(12);
    expect(tree.fruit).not.toBeNull();
    const fronds = extent(tree.foliage);
    // Fronds 2.1–2.6 m long arch out and droop below the crown.
    expect(fronds.max.x - fronds.min.x).toBeGreaterThan(3.5);
    expect(fronds.min.y).toBeLessThan(4.6);
    expect(tree.heightM).toBeGreaterThan(4.6);
    // Leaflets: hundreds of triangles, not eight boards.
    expect(tree.foliage.getAttribute("position").count / 3).toBeGreaterThan(300);
  });

  it("grows a cypress as a tall slender spindle", () => {
    const tree = buildTree("cypress", { seed: 3, trunkM: 1.2 });
    expect(tree.heightM).toBeGreaterThan(6);
    expect(tree.radiusM).toBeLessThan(1.1);
    expect(tree.heightM / (2 * tree.radiusM)).toBeGreaterThan(3);
  });

  it("draws the same tree from the same place, and a different one elsewhere", () => {
    const a = buildTree("round", { seed: seedAt(3, 4) });
    const b = buildTree("round", { seed: seedAt(3, 4) });
    const c = buildTree("round", { seed: seedAt(9, -2) });
    const pa = Array.from(a.foliage.getAttribute("position").array);
    expect(Array.from(b.foliage.getAttribute("position").array)).toEqual(pa);
    expect(Array.from(c.foliage.getAttribute("position").array)).not.toEqual(pa);
  });

  it("adds detail in HD", () => {
    const standard = buildTree("palm", { seed: 1, hd: false });
    const hd = buildTree("palm", { seed: 1, hd: true });
    expect(hd.foliage.getAttribute("position").count).toBeGreaterThan(
      standard.foliage.getAttribute("position").count,
    );
  });

  it("seeds a stable generator", () => {
    const r1 = seededRandom(5);
    const r2 = seededRandom(5);
    for (let i = 0; i < 5; i += 1) {
      const v = r1();
      expect(v).toBe(r2());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
