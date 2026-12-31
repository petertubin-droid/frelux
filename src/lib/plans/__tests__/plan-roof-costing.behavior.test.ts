/**
 * The roof the drawing shows is the roof the estimate prices.
 *
 * Plan Studio generates the roof from the plan (union of the top-floor rooms,
 * straight skeleton, classified edges). Before this suite the cost engine
 * still priced a length x width rectangle, so an L-shaped house paid for the
 * roof over its bounding box and every edge of a gable roof got a gutter.
 */
import { describe, expect, it } from "vitest";
import {
  emptyPreset,
  type PresetDocument,
  type PresetRoom,
} from "../preset-document";
import {
  engineRoofingMaterial,
  measuredRoofOf,
  planCostDetailed,
  planEngineInput,
} from "../plan-costing";
import { buildParametricRoof, roofSettingsOf } from "../roof-parametric";
import { roofTakeoff } from "../roof-takeoff";
import { calculateBuildToRoof } from "@/lib/estimation/build-to-roof-engine";
import type { BuildToRoofInput } from "@/types/build-to-roof";

const room = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  floor = 0,
): PresetRoom => ({
  id,
  name: id,
  spaceType: "bedroom",
  x,
  y,
  w,
  h,
  ceilingM: 3,
  doors: 1,
  windows: 1,
  floor,
});

const doc = (
  rooms: PresetRoom[],
  roof?: PresetDocument["roof"],
): PresetDocument => ({
  ...emptyPreset("Roof"),
  rooms,
  ...(roof ? { roof } : {}),
});

const box = () => [room("a", 0, 0, 5, 6), room("b", 5, 0, 5, 6)];
const ell = () => [room("a", 0, 0, 10, 4), room("b", 0, 4, 4, 6)];

const roofingStage = (input: BuildToRoofInput) =>
  calculateBuildToRoof(input).stages.find((stage) => stage.stage === "roofing");
const qty = (
  stage: ReturnType<typeof roofingStage>,
  label: string,
): number | undefined =>
  stage?.quantities.find((line) => line.label === label)?.base_quantity;
const mat = (stage: ReturnType<typeof roofingStage>, label: string) =>
  stage?.materials.find((line) => line.label === label);

describe("the estimate prices the generated roof", () => {
  it("a drawing with no roof settings is priced as the default hip it shows", () => {
    const input = planEngineInput(doc(box()), "NG");
    expect(input.roof_type).toBe("hip");
    expect(input.roof_pitch_degrees).toBe(25);
    expect(input.roof_overhang).toBe(0.75);
    expect(input.roof_measured).toBeDefined();
  });

  it("the roof surface on the bill is the generated roof's sloped area", () => {
    const document = doc(box(), {
      style: "hip",
      pitchDeg: 25,
      overhangMm: 750,
    });
    const roof = buildParametricRoof(
      document.rooms,
      roofSettingsOf(document.roof),
    );
    const stage = roofingStage(planEngineInput(document, "NG"));
    expect(qty(stage, "Roof surface area")).toBeCloseTo(roof.slopedAreaM2, 1);
    // 11.5 x 7.5 m eaves outline over cos 25°.
    expect(roof.slopedAreaM2).toBeCloseTo(
      (11.5 * 7.5) / Math.cos((25 * Math.PI) / 180),
      1,
    );
  });

  it("an L-shaped house pays for its L, not for the bounding box", () => {
    const lShape = doc(ell(), { style: "hip", pitchDeg: 25, overhangMm: 750 });
    const input = planEngineInput(lShape, "NG");
    const bounding = { ...input, roof_measured: undefined };
    const measured = qty(roofingStage(input), "Roof surface area") ?? 0;
    const rectangle = qty(roofingStage(bounding), "Roof surface area") ?? 0;
    expect(measured).toBeGreaterThan(0);
    expect(measured).toBeLessThan(rectangle * 0.85);
    // An L has a valley; the rectangle path has none to price.
    expect(qty(roofingStage(input), "Valley gutter")).toBeGreaterThan(0);
  });

  it("a gable roof gutters its eaves only and bargeboards its verges", () => {
    const document = doc(box(), {
      style: "gable",
      pitchDeg: 25,
      overhangMm: 750,
    });
    const stage = roofingStage(planEngineInput(document, "NG"));
    expect(qty(stage, "Gutter length")).toBeCloseTo(23, 1);
    expect(qty(stage, "Barge boards")).toBeGreaterThan(16);
    expect(qty(stage, "Hip accessories")).toBeUndefined();
    expect(qty(stage, "Ridge caps")).toBeCloseTo(11.5, 1);
  });

  it("gable walls are built at the wall line, not out at the overhang", () => {
    const document = doc(box(), {
      style: "gable",
      pitchDeg: 25,
      overhangMm: 750,
    });
    const input = planEngineInput(document, "NG");
    const rise = 3 * Math.tan((25 * Math.PI) / 180);
    // Two triangles, 6 m wide, rising 3 tan 25° each.
    expect(input.roof_measured?.wall_above_eaves_m2).toBeCloseTo(6 * rise, 1);
    const walls = calculateBuildToRoof(input).stages.find(
      (stage) => stage.stage === "walls",
    );
    expect(
      walls?.quantities.find((line) => line.label === "Gable wall area")
        ?.base_quantity,
    ).toBeCloseTo(6 * rise, 1);
  });

  it("a hip roof has no wall above the eaves", () => {
    const input = planEngineInput(doc(box()), "NG");
    expect(input.roof_measured?.wall_above_eaves_m2).toBe(0);
  });

  it("a flat roof has no gutter, fascia or timber and a parapet at the wall line", () => {
    const document = doc(box(), {
      style: "flat",
      pitchDeg: 25,
      overhangMm: 750,
    });
    const input = planEngineInput(document, "NG");
    expect(input.roof_type).toBe("flat");
    expect(input.roof_measured?.wall_above_eaves_m2).toBeCloseTo(32 * 0.9, 1);
    const stage = roofingStage(input);
    expect(qty(stage, "Gutter length")).toBeUndefined();
    expect(qty(stage, "Fascia board")).toBeUndefined();
    expect(
      stage?.materials.some((line) => line.label.startsWith("Timber")),
    ).toBe(false);
    expect(qty(stage, "Concrete roof deck")).toBeCloseTo(60 * 0.15, 2);
  });

  it("a flat roof over the upstairs and a lean-to over the veranda are both priced", () => {
    const rooms: PresetRoom[] = [
      room("down", 0, 0, 10, 6),
      room("up", 0, 0, 10, 6, 1),
      { ...room("veranda", 0, 6, 10, 3), spaceType: "veranda" },
    ];
    const document = doc(rooms, {
      style: "flat",
      pitchDeg: 25,
      overhangMm: 750,
      material: "longspan-045",
    });
    const input = planEngineInput(document, "NG");
    const measured = input.roof_measured!;
    const main = buildParametricRoof(rooms, roofSettingsOf(document.roof));
    expect(measured.deck_area_m2).toBeCloseTo(main.slopedAreaM2, 2);
    const stage = roofingStage(input);
    // The deck under the flat roof only, not the veranda.
    expect(qty(stage, "Concrete roof deck")).toBeCloseTo(
      main.slopedAreaM2 * 0.15,
      2,
    );
    // The veranda's sheets and its gutter.
    expect(mat(stage, measured.covering_label)?.final_quantity).toBeGreaterThan(
      0,
    );
    expect(qty(stage, "Gutter length")).toBeGreaterThan(0);
  });

  it("the timber on the bill is the take-off's members", () => {
    const document = doc(box(), {
      style: "hip",
      pitchDeg: 25,
      overhangMm: 750,
    });
    const takeoff = roofTakeoff(
      buildParametricRoof(document.rooms, roofSettingsOf(document.roof)),
    );
    const rafters = takeoff.lines.find((line) => line.key === "rafters")!;
    const stage = roofingStage(planEngineInput(document, "NG"));
    expect(qty(stage, "Timber 2×4 (rafters)")).toBeCloseTo(rafters.quantity, 1);
    expect(mat(stage, "Timber 2×4 (rafters)")?.total_cost).toBeGreaterThan(0);
  });

  it("raising the pitch raises the roof cost", () => {
    const at = (pitchDeg: number) =>
      roofingStage(
        planEngineInput(
          doc(box(), { style: "hip", pitchDeg, overhangMm: 750 }),
          "NG",
        ),
      )?.stage_total ?? 0;
    expect(at(35)).toBeGreaterThan(at(15));
  });

  it("a wider overhang raises the covering and fascia", () => {
    const at = (overhangMm: number) =>
      roofingStage(
        planEngineInput(
          doc(box(), { style: "hip", pitchDeg: 25, overhangMm }),
          "NG",
        ),
      );
    expect(qty(at(1200), "Roof surface area")!).toBeGreaterThan(
      qty(at(0), "Roof surface area")!,
    );
    expect(qty(at(1200), "Fascia board")!).toBeGreaterThan(
      qty(at(0), "Fascia board")!,
    );
  });

  it("the roof is drawn over the top floor only", () => {
    const twoStorey = doc([...box(), room("up", 0, 0, 5, 6, 1)], {
      style: "hip",
      pitchDeg: 25,
      overhangMm: 750,
    });
    const measured = measuredRoofOf(twoStorey)!;
    // 6.5 x 7.5 m eaves outline, not the 11.5 x 7.5 m ground floor.
    expect(measured.plan_area_m2).toBeCloseTo(6.5 * 7.5, 1);
  });
});

describe("the covering on the bill is the covering the roof card chose", () => {
  it("maps each roof covering to the engine's material", () => {
    expect(engineRoofingMaterial("longspan-045")).toBe("long_span_aluminium");
    expect(engineRoofingMaterial("stone-coated")).toBe("stone_coated");
    expect(engineRoofingMaterial("asphalt-shingle")).toBe("shingle");
    expect(engineRoofingMaterial("natural-slate")).toBe("custom");
  });

  it("stone-coated tiles are priced at the book's tile price, not a sheet price", () => {
    const document = doc(box(), {
      style: "hip",
      pitchDeg: 25,
      overhangMm: 750,
      material: "stone-coated",
    });
    const unpriced = planCostDetailed(document, "NG").cost!;
    expect(unpriced.assumptions.join(" ")).toMatch(/counted, not costed/);
    const input = planEngineInput(document, "NG", { roofCoveringRate: 4200 });
    const covering = roofingStage(input)?.materials.find(
      (line) => line.label === input.roof_measured?.covering_label,
    );
    expect(covering?.unit_price).toBe(4200);
    expect(covering?.final_quantity).toBe(input.roof_measured?.covering_pieces);
  });

  it("a valley is priced at the book's valley gutter price when it has one", () => {
    const lShape = doc(ell(), { style: "hip", pitchDeg: 25, overhangMm: 750 });
    const before = roofingStage(planEngineInput(lShape, "NG"));
    const fallback = mat(before, "Valley gutter");
    const after = roofingStage(
      planEngineInput(lShape, "NG", { valleyGutterRate: 5000 }),
    );
    const valley = mat(after, "Valley gutter");
    expect(valley?.unit_price).toBe(5000);
    expect(valley?.final_quantity).toBe(fallback?.final_quantity);
    expect(fallback?.unit_price).not.toBe(5000);
    // Every other price stays the engine's own.
    expect(mat(after, "Ridge caps")?.unit_price).toBe(
      mat(before, "Ridge caps")?.unit_price,
    );
  });

  it("without a valley price the valley keeps the engine's trim price", () => {
    const lShape = doc(ell(), { style: "hip", pitchDeg: 25, overhangMm: 750 });
    const input = planEngineInput(lShape, "NG", { valleyGutterRate: 0 });
    expect(input.prices).toBeUndefined();
    const stage = roofingStage(input);
    const valley = mat(stage, "Valley gutter")?.unit_price;
    expect(valley).toBeGreaterThan(0);
    expect([
      mat(stage, "Verge flashing")?.unit_price,
      mat(stage, "Ridge caps")?.unit_price,
    ]).toContain(valley);
  });

  it("longspan sheets are priced by the cover they put on the roof", () => {
    const input = planEngineInput(doc(box()), "NG");
    const covering = roofingStage(input)?.materials.find(
      (line) => line.label === input.roof_measured?.covering_label,
    );
    expect(covering?.total_cost).toBeGreaterThan(0);
    expect(
      planCostDetailed(doc(box()), "NG").cost!.assumptions.join(" "),
    ).toMatch(/priced from the generated roof/);
  });
});

describe("other engine callers are untouched", () => {
  it("without a measured roof the engine prices the rectangle as before", () => {
    const input = planEngineInput(doc(box()), "NG");
    const plain = { ...input, roof_measured: undefined };
    const stage = roofingStage(plain);
    expect(
      stage?.quantities.some((line) => line.label.includes("measured")),
    ).toBe(false);
    expect(
      stage?.quantities.every(
        (line) => !line.formula.includes("Plan Studio roof"),
      ),
    ).toBe(true);
  });
});
