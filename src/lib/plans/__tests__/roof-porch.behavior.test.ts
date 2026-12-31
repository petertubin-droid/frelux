/**
 * A lower veranda or porch that stands out beyond the floor above gets its
 * own lean-to (the spec's exception to "roof the top floor only"), and that
 * lean-to is drawn on the roof plan, built in 3D and priced with the roof.
 */
import { describe, expect, it } from "vitest";
import type { PresetDocument, PresetRoom } from "../preset-document";
import { emptyPreset } from "../preset-document";
import { ringArea } from "../polygon-kernel";
import {
  LEAN_TO_MAX_PITCH_DEG,
  SILL_CLEARANCE_M,
  leanToTakeoff,
  lowerPorches,
  porchRoofs,
} from "../roof-porch";
import { buildParametricRoof } from "../roof-parametric";
import { roofOverlayOf, roofPlanSheet } from "../roof-plan";
import { roofModelFromParametric } from "../roof-shell";
import { measuredRoofOf, planCostDetailed } from "../plan-costing";

const room = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  floor = 0,
  spaceType: PresetRoom["spaceType"] = "bedroom",
): PresetRoom => ({
  id,
  name: id,
  spaceType,
  x,
  y,
  w,
  h,
  ceilingM: 3,
  doors: 1,
  windows: 1,
  floor,
});

/** Two storeys, 10 x 6 m, with a 3 m deep ground-floor veranda in front. */
const duplex = () => [
  room("living", 0, 0, 10, 6),
  room("upstairs", 0, 0, 10, 6, 1),
  room("Veranda", 0, 6, 10, 3, 0, "veranda"),
];
const settings = { style: "hip", pitchDeg: 25, overhangMm: 750 } as const;
const tan = (deg: number) => Math.tan((deg * Math.PI) / 180);
const cos = (deg: number) => Math.cos((deg * Math.PI) / 180);

describe("which spaces get a lean-to", () => {
  it("a veranda standing out on the ground floor of a storey building", () => {
    expect(lowerPorches(duplex()).map((r) => r.id)).toEqual(["Veranda"]);
  });

  it("none on a bungalow: the main roof already covers its veranda", () => {
    const bungalow = [
      room("living", 0, 0, 10, 6),
      room("v", 0, 6, 10, 3, 0, "veranda"),
    ];
    expect(lowerPorches(bungalow)).toEqual([]);
    expect(buildParametricRoof(bungalow, settings).wallAreaM2).toBeCloseTo(
      90,
      3,
    );
  });

  it("none for a veranda under the floor above", () => {
    const tucked = [
      room("living", 0, 0, 10, 9),
      room("upstairs", 0, 0, 10, 9, 1),
      room("v", 0, 6, 10, 3, 0, "veranda"),
    ];
    expect(lowerPorches(tucked)).toEqual([]);
  });

  it("a ground-floor bedroom standing out is not a porch", () => {
    const rooms = [
      room("living", 0, 0, 10, 6),
      room("upstairs", 0, 0, 10, 6, 1),
      room("study", 0, 6, 10, 3),
    ];
    expect(lowerPorches(rooms)).toEqual([]);
  });
});

describe("the lean-to over a veranda", () => {
  const [porch] = porchRoofs(duplex(), settings);

  it("leans on the house wall and falls to a gutter at the front", () => {
    const kinds = porch.roof.eaves.map((eave) => eave.kind).sort();
    expect(kinds).toEqual(["eave", "top", "verge", "verge"]);
    const top = porch.roof.eaves.find((eave) => eave.kind === "top")!;
    // The high side is on the house wall at y = 6, with no overhang there.
    expect(top.a.y).toBeCloseTo(6, 6);
    expect(top.b.y).toBeCloseTo(6, 6);
    const low = porch.roof.eaves.find((eave) => eave.kind === "eave")!;
    expect(low.a.y).toBeCloseTo(9.75, 6);
  });

  it("is overhung on its three open sides only", () => {
    // 10 m + 2 x 0.75 wide, 3 m + 0.75 deep.
    expect(porch.roof.planAreaM2).toBeCloseTo(11.5 * 3.75, 4);
    expect(porch.roof.slopedAreaM2).toBeCloseTo(
      (11.5 * 3.75) / cos(LEAN_TO_MAX_PITCH_DEG),
      3,
    );
  });

  it("is kept to a low pitch so it sits under the upper windows", () => {
    expect(porch.roof.settings.pitchDeg).toBe(LEAN_TO_MAX_PITCH_DEG);
    expect(porch.roof.riseM).toBeCloseTo(3.75 * tan(15), 4);
    const shallow = porchRoofs(duplex(), { ...settings, pitchDeg: 12 })[0];
    expect(shallow.roof.settings.pitchDeg).toBe(12);
  });

  it("sits on the ground-floor wall top, not the top floor's", () => {
    expect(porch.eaveM).toBeCloseTo(3, 6);
    const model = roofModelFromParametric(porch.roof, { eaveM: porch.eaveM });
    const ys = model.slopes.filter((_, i) => i % 3 === 1);
    expect(Math.min(...ys)).toBeCloseTo(3, 3);
    expect(Math.max(...ys)).toBeCloseTo(3 + porch.roof.riseM, 3);
  });

  it("has rafters and purlins but no truss members", () => {
    const takeoff = leanToTakeoff(porch);
    const keys = takeoff.lines.map((line) => line.key);
    expect(keys).toContain("rafters");
    expect(keys).toContain("purlins");
    expect(keys).toContain("rainwater-gutter");
    expect(keys).toContain("flashing");
    expect(keys).not.toContain("tie-beams");
    expect(keys).not.toContain("struts");
    expect(keys).not.toContain("ridge-beam");
  });

  it("follows the covering chosen for the main roof", () => {
    const tiles = porchRoofs(duplex(), {
      ...settings,
      material: "stone-coated",
    })[0];
    expect(tiles.roof.settings.material).toBe("stone-coated");
  });
});

describe("the lean-to on the drawing, in 3D terms and on the bill", () => {
  const doc = (): PresetDocument => ({
    ...emptyPreset("Duplex"),
    rooms: duplex(),
    roof: { ...settings },
  });

  it("is drawn on the roof plan sheet with its fall", () => {
    const rooms = duplex();
    const sheet = roofPlanSheet(buildParametricRoof(rooms, settings), rooms);
    expect(sheet.svg).toContain('data-porch-eaves-line="Veranda"');
    expect(sheet.svg).toContain('data-porch-slope-arrow="Veranda"');
    expect(sheet.svg).toContain("Lean-to 15°");
    expect(sheet.description).toMatch(/Veranda has a lean-to/);
  });

  it("a plan without one draws none", () => {
    const rooms = [room("a", 0, 0, 10, 6)];
    const sheet = roofPlanSheet(buildParametricRoof(rooms, settings), rooms);
    expect(sheet.svg).not.toContain("data-porch-");
  });

  it("is priced with the main roof", () => {
    const main = buildParametricRoof(duplex(), settings);
    const [porch] = porchRoofs(duplex(), settings);
    const measured = measuredRoofOf(doc())!;
    expect(measured.sloped_area_m2).toBeCloseTo(
      main.slopedAreaM2 + porch.roof.slopedAreaM2,
      2,
    );
    expect(measured.gutter_m).toBeCloseTo(
      main.gutterRunM + porch.roof.gutterRunM,
      2,
    );
    expect(measured.top_edge_m).toBeCloseTo(porch.roof.topEdgeM, 2);
    expect(measured.porch_names).toEqual(["Veranda"]);
    const notes = planCostDetailed(doc(), "NG").cost!.assumptions.join(" ");
    expect(notes).toMatch(/Lean-to roofs over Veranda/);
  });

  it("removing the veranda takes its lean-to off the bill", () => {
    const without: PresetDocument = {
      ...doc(),
      rooms: duplex().filter((r) => r.id !== "Veranda"),
    };
    const a = planCostDetailed(doc(), "NG").cost!;
    const b = planCostDetailed(without, "NG").cost!;
    const roofing = (cost: typeof a) =>
      cost.stageBreakdown.find((stage) => stage.stage === "roofing")?.total ??
      0;
    expect(roofing(a)).toBeGreaterThan(roofing(b));
  });
});

describe("the roof layer over the 2D board", () => {
  it("adds the lean-to's eaves and its fall to the main roof's", () => {
    const rooms = duplex();
    const main = buildParametricRoof(rooms, settings);
    const overlay = roofOverlayOf(main, rooms)!;
    expect(overlay.eaves).toHaveLength(2);
    expect(overlay.creases).toHaveLength(main.creases.length);
    // Four hip faces and the lean-to.
    expect(overlay.arrows).toHaveLength(5);
    const lean = overlay.arrows[4];
    expect(lean.tip.y).toBeGreaterThan(lean.start.y);
    expect(lean.start.y).toBeGreaterThan(6);
    expect(lean.tip.y).toBeLessThan(9.75);
  });

  it("every arrow points downhill, toward its gutter", () => {
    const rooms = [room("a", 0, 0, 10, 6)];
    const overlay = roofOverlayOf(buildParametricRoof(rooms, settings), rooms)!;
    for (const arrow of overlay.arrows) {
      const d = (p: { x: number; y: number }) =>
        Math.min(p.x + 0.75, 10.75 - p.x, p.y + 0.75, 6.75 - p.y);
      expect(d(arrow.tip)).toBeLessThan(d(arrow.start));
    }
  });

  it("no roof, no layer", () => {
    expect(roofOverlayOf(buildParametricRoof([], settings), [])).toBeNull();
  });
});

describe("verandas that are not one plain rectangle in front of the house", () => {
  const house = () => [
    room("living", 0, 0, 10, 6),
    room("upstairs", 0, 0, 10, 6, 1),
  ];

  it("a veranda half under the floor above is roofed over the exposed half only", () => {
    // 10 x 5 m veranda from y = 4: its back 2 m is under the upstairs.
    const rooms = [...house(), room("V", 0, 4, 10, 5, 0, "veranda")];
    const [porch] = porchRoofs(rooms, settings);
    expect(Math.abs(ringArea(porch.wallRing))).toBeCloseTo(30, 4);
    expect(porch.roof.wallAreaM2).toBeCloseTo(30, 4);
    expect(porch.roof.planAreaM2).toBeCloseTo(11.5 * 3.75, 4);
    // It leans on the upstairs wall line at y = 6, not on the room's own edge.
    const top = porch.roof.eaves.find((eave) => eave.kind === "top")!;
    expect(top.a.y).toBeCloseTo(6, 6);
  });

  it("a veranda wholly under the floor above has none, and a sliver is ignored", () => {
    expect(
      porchRoofs([...house(), room("V", 0, 3, 10, 3, 0, "veranda")], settings),
    ).toEqual([]);
    expect(
      porchRoofs(
        [...house(), room("V", 0, 0, 10, 6.02, 0, "veranda")],
        settings,
      ),
    ).toEqual([]);
  });

  it("a veranda wider than the house is flashed only where it meets the wall", () => {
    const rooms = [...house(), room("V", -2, 6, 14, 3, 0, "veranda")];
    const [porch] = porchRoofs(rooms, settings);
    // Flashing along the 10 m of house wall; the 2 m stubs past each corner
    // are overhung like any open side.
    expect(porch.roof.topEdgeM).toBeCloseTo(10, 3);
    expect(porch.roof.gutterRunM).toBeCloseTo(15.5, 3);
    expect(porch.roof.planAreaM2).toBeCloseTo(15.5 * 3.75 + 2 * 2.75 * 0.75, 3);
    const stubs = porch.roof.eaves.filter(
      (eave) => eave.kind === "verge" && Math.abs(eave.lengthM - 2.75) < 1e-3,
    );
    expect(stubs).toHaveLength(2);
  });

  it("a veranda wrapping a corner falls away from both walls, with a hip", () => {
    const rooms = [
      ...house(),
      room("Front", 0, 6, 12, 3, 0, "veranda"),
      room("Side", 10, 0, 2, 6, 0, "veranda"),
    ];
    const porches = porchRoofs(rooms, settings);
    expect(porches).toHaveLength(1);
    const [porch] = porches;
    expect(porch.roomIds).toEqual(["Front", "Side"]);
    expect(porch.roomName).toBe("Front & Side");
    expect(porch.roof.faces).toHaveLength(2);
    expect(porch.roof.creases.map((crease) => crease.kind)).toEqual(["hip"]);
    expect(porch.roof.hipLengthM).toBeGreaterThan(0);
    // Each wing rises only across its own depth: no plane climbs along the side.
    expect(porch.roof.riseM).toBeCloseTo(3.75 * tan(15), 4);
    expect(porch.roof.warnings).toEqual([]);
    // Gutters on the front and the far side; flashing on both walls.
    expect(porch.roof.gutterRunM).toBeCloseTo(13.5 + 10.5, 3);
    expect(porch.roof.topEdgeM).toBeGreaterThan(16);
    // The faces tile the outline, and the sloped area follows the pitch.
    const faceArea = porch.roof.faces.reduce((s, f) => s + f.planAreaM2, 0);
    expect(faceArea).toBeCloseTo(porch.roof.planAreaM2, 3);
    expect(porch.roof.slopedAreaM2).toBeCloseTo(
      porch.roof.planAreaM2 / cos(15),
      3,
    );
  });

  it("the wraparound hip is drawn and costed", () => {
    const rooms = [
      ...house(),
      room("Front", 0, 6, 12, 3, 0, "veranda"),
      room("Side", 10, 0, 2, 6, 0, "veranda"),
    ];
    const main = buildParametricRoof(rooms, settings);
    const sheet = roofPlanSheet(main, rooms);
    expect(sheet.svg).toContain('data-porch-crease="hip"');
    expect(sheet.svg.match(/data-porch-slope-arrow=/g)).toHaveLength(2);
    expect(sheet.svg.match(/data-porch-label=/g)).toHaveLength(1);
    const overlay = roofOverlayOf(main, rooms)!;
    expect(overlay.creases.length).toBe(main.creases.length + 1);
    const measured = measuredRoofOf({
      ...emptyPreset("Wrap"),
      rooms,
      roof: { ...settings },
    })!;
    const [porch] = porchRoofs(rooms, settings);
    expect(measured.hip_m).toBeCloseTo(
      main.hipLengthM + porch.roof.hipLengthM,
      2,
    );
  });

  it("a rotated house and veranda get the same lean-to as a square one", () => {
    const turn = (r: PresetRoom, deg: number): PresetRoom => {
      const rad = (deg * Math.PI) / 180;
      const cx = r.x + r.w / 2;
      const cy = r.y + r.h / 2;
      const x = cx * Math.cos(rad) - cy * Math.sin(rad);
      const y = cx * Math.sin(rad) + cy * Math.cos(rad);
      return { ...r, x: x - r.w / 2, y: y - r.h / 2, rotationDeg: deg };
    };
    const square = duplex();
    const turned = square.map((r) => turn(r, 30));
    const [a] = porchRoofs(square, settings);
    const [b] = porchRoofs(turned, settings);
    expect(b.roof.planAreaM2).toBeCloseTo(a.roof.planAreaM2, 2);
    expect(b.roof.topEdgeM).toBeCloseTo(a.roof.topEdgeM, 2);
    expect(b.roof.gutterRunM).toBeCloseTo(a.roof.gutterRunM, 2);
    expect(b.roof.riseM).toBeCloseTo(a.roof.riseM, 3);
  });

  it("a veranda clear of the house falls away from it, on its own posts", () => {
    const rooms = [...house(), room("V", 0, 8, 10, 3, 0, "veranda")];
    const [porch] = porchRoofs(rooms, settings);
    expect(porch.roof.topEdgeM).toBe(0);
    expect(porch.roof.warnings.join(" ")).toMatch(/does not touch the house/);
    const low = porch.roof.eaves.find((eave) => eave.kind === "eave")!;
    expect(low.a.y).toBeCloseTo(11.75, 6);
  });

  it("a balcony slab above covers the part of the veranda under it", () => {
    const rooms = [...duplex(), room("Balcony", 0, 6, 4, 3, 1, "balcony")];
    const [porch] = porchRoofs(rooms, settings);
    expect(Math.abs(ringArea(porch.wallRing))).toBeCloseTo(18, 4);
  });

  it("warns when a deep lean-to would run across the upstairs windows", () => {
    const rooms = [...house(), room("V", 0, 6, 10, 5, 0, "veranda")];
    const [porch] = porchRoofs(rooms, settings);
    expect(porch.roof.riseM).toBeGreaterThan(SILL_CLEARANCE_M);
    expect(porch.roof.warnings.join(" ")).toMatch(/clears the windows/);
    const [standard] = porchRoofs(duplex(), settings);
    expect(standard.roof.warnings).toEqual([]);
  });

  it("a flat main roof keeps its deck and still prices the lean-to's sheets", () => {
    const flat = { ...settings, style: "flat" as const };
    const measured = measuredRoofOf({
      ...emptyPreset("Flat"),
      rooms: duplex(),
      roof: flat,
    })!;
    const main = buildParametricRoof(duplex(), flat);
    expect(measured.covering_pieces).toBeGreaterThan(0);
    expect(measured.covering_coverage_m2).toBeGreaterThan(0);
    expect(measured.deck_area_m2).toBeCloseTo(main.slopedAreaM2, 2);
  });
});
