/**
 * Roof geometry for the dedicated 3D editor page.
 *
 * Two measurements live side by side and are reported separately:
 *
 * 1. The roof model: a rectangular footprint with one roof type, pitch and
 *    overhang. Its planes come from Build-to-Roof's decomposeRoofPlanes and its
 *    ridge, hip and fascia lengths from the same helpers, so the 3D model, this
 *    page and the whole-building estimate describe one roof. It also returns
 *    the edges a roofer orders against: eaves, verges (rakes), ridge, hips,
 *    rise and common rafter length.
 * 2. Traced sections: polygons drawn in the editor (or over Roof View imagery)
 *    at a scale the user sets. Each section's plan area comes from the shoelace
 *    formula and its sloped area from its own pitch, so an L-shaped house or a
 *    porch can be measured where the rectangular model cannot.
 *
 * Nothing traced is assumed correct: a section counts only when it has at
 * least three points, and the page shows the difference between the traced
 * total and the model so a wrong scale or pitch is visible.
 */

import {
  calculateFasciaLength,
  calculateHipLength,
  calculateRidgeLength,
  decomposeRoofPlanes,
  type RoofPlane,
} from "@/lib/estimation/build-to-roof-engine";
import type { RoofGeometry } from "@/lib/roof/geometry-types";
import {
  isValidSection,
  pixelAreaToM2,
  pixelLengthToM,
  polygonArea,
  polygonPerimeter,
} from "@/lib/roof/geometry-engine";
import { pitchAdjustedArea } from "@/lib/roof/section-model";
import {
  requireInRange,
  requireNonNegative,
  requirePositive,
  round,
  SpecialistInputError,
  type SpecialistResult,
  type TakeoffLine,
} from "./types";

export type ModelRoofType = "gable" | "hip" | "mono_pitch" | "flat";

export interface RoofModelInput {
  lengthM: number;
  widthM: number;
  overhangM: number;
  pitchDeg: number;
  roofType: ModelRoofType;
  /** Eave height above ground, metres; drawn in 3D only. */
  eaveHeightM?: number;
}

export interface TracedInput {
  geometry: RoofGeometry;
  /** How many metres the full width of the tracing canvas represents. */
  canvasWidthM: number;
  canvasWidthPx: number;
  /** Pitch per section id, degrees; a missing section uses the model pitch. */
  pitches: Record<string, number>;
}

export interface TracedSectionResult {
  id: string;
  name: string;
  valid: boolean;
  planAreaM2: number;
  pitchDeg: number;
  slopedAreaM2: number;
  perimeterM: number;
}

export interface RoofGeometryResult extends SpecialistResult {
  planes: RoofPlane[];
  model: {
    planAreaM2: number;
    slopedAreaM2: number;
    riseM: number;
    rafterM: number;
    eavesM: number;
    vergesM: number;
    ridgeM: number;
    hipsM: number;
    fasciaM: number;
  };
  traced: TracedSectionResult[];
  tracedSlopedAreaM2: number;
}

export function roofModelEdges(input: RoofModelInput) {
  const { lengthM: L, widthM: W, overhangM: oh, roofType } = input;
  const pitch = roofType === "flat" ? 0 : input.pitchDeg;
  const Le = L + 2 * oh;
  const We = W + 2 * oh;
  const tan = Math.tan((pitch * Math.PI) / 180);
  const cos = Math.cos((pitch * Math.PI) / 180);
  let run = 0;
  let eaves = 0;
  let verges = 0;
  if (roofType === "gable") {
    run = We / 2;
    eaves = 2 * Le;
    verges = 4 * (run / cos);
  } else if (roofType === "hip") {
    run = Math.min(Le, We) / 2;
    eaves = 2 * (Le + We);
  } else if (roofType === "mono_pitch") {
    run = We;
    eaves = Le; // the low edge; the high edge is a top flashing
    verges = 2 * (run / cos);
  } else {
    eaves = 2 * (Le + We);
  }
  const rise = run * tan;
  const rafter = roofType === "flat" ? 0 : run / cos;
  const ridge = calculateRidgeLength(L, W, roofType, oh);
  const hips = roofType === "hip" ? calculateHipLength(L, W, pitch, oh) : 0;
  const fascia = calculateFasciaLength(L, W, oh);
  return { Le, We, pitch, rise, rafter, eaves, verges, ridge, hips, fascia };
}

export function calculateRoofGeometryTakeoff(
  model: RoofModelInput,
  traced?: TracedInput,
): RoofGeometryResult {
  const L = requirePositive(model.lengthM, "Building length");
  const W = requirePositive(model.widthM, "Building width");
  const oh = requireNonNegative(model.overhangM, "Eave overhang");
  if (oh > 3)
    throw new SpecialistInputError("Eave overhang must be 3 m or less.");
  if (!["gable", "hip", "mono_pitch", "flat"].includes(model.roofType))
    throw new SpecialistInputError("Choose a roof type.");
  const pitch =
    model.roofType === "flat"
      ? 0
      : requireInRange(model.pitchDeg, "Roof pitch", 1, 75);

  const planes = decomposeRoofPlanes(L, W, pitch, oh, model.roofType);
  const e = roofModelEdges({ ...model, pitchDeg: pitch });
  const planArea = e.Le * e.We;
  const sloped = planes.reduce((s, p) => s + p.sloped_area_m2, 0);

  const lines: TakeoffLine[] = planes.map((p) => ({
    key: `plane-${p.id}`,
    label: p.label,
    quantity: round(p.sloped_area_m2),
    unit: "m²",
    category: "Roof model planes",
    basis: `${p.boundary}; plan ${round(p.projected_area_m2)} m² ÷ cos(${round(p.pitch_degrees)}°)`,
  }));
  const edge = (
    key: string,
    label: string,
    quantity: number,
    basis: string,
  ) => {
    if (quantity > 0)
      lines.push({
        key,
        label,
        quantity: round(quantity),
        unit: "m",
        category: "Roof model edges",
        basis,
      });
  };
  edge(
    "eaves",
    model.roofType === "mono_pitch" ? "Eave (low edge)" : "Eaves (gutter line)",
    e.eaves,
    model.roofType === "gable"
      ? `2 × (L + 2 × overhang) = 2 × ${round(e.Le)} m`
      : model.roofType === "mono_pitch"
        ? `L + 2 × overhang = ${round(e.Le)} m`
        : `2 × (${round(e.Le)} + ${round(e.We)}) m`,
  );
  edge(
    "verges",
    "Verges (rakes)",
    e.verges,
    model.roofType === "gable"
      ? `4 × half-span ${round(e.We / 2)} m ÷ cos(pitch)`
      : `2 × span ${round(e.We)} m ÷ cos(pitch)`,
  );
  if (model.roofType === "mono_pitch")
    edge("top-edge", "High edge (top flashing)", e.Le, `L + 2 × overhang`);
  edge(
    "ridge",
    "Ridge",
    e.ridge,
    model.roofType === "hip" ? "|L − W|" : "L + 2 × overhang",
  );
  edge(
    "hips",
    "Hips (4)",
    e.hips,
    "4 × (min(L, W)/2 + overhang) × √(2 + tan²(pitch))",
  );
  edge("fascia", "Fascia (eave perimeter)", e.fascia, "2 × (Le + We)");
  if (e.rafter > 0)
    lines.push({
      key: "rafter",
      label: "Common rafter length (eave to ridge, incl. overhang)",
      quantity: round(e.rafter),
      unit: "m",
      category: "Roof model edges",
      basis: `Run ${round(model.roofType === "mono_pitch" ? e.We : model.roofType === "hip" ? Math.min(e.Le, e.We) / 2 : e.We / 2)} m ÷ cos(${round(pitch)}°)`,
    });

  // ── Traced sections ──
  const tracedResults: TracedSectionResult[] = [];
  const warnings: string[] = [];
  let tracedSloped = 0;
  if (traced && traced.geometry.sections.some((s) => s.vertices.length > 0)) {
    const canvasM = requirePositive(
      traced.canvasWidthM,
      "Canvas width in metres",
    );
    const ppm = traced.canvasWidthPx / canvasM;
    for (const section of traced.geometry.sections) {
      const valid = isValidSection(section);
      const sectionPitch = traced.pitches[section.id] ?? pitch;
      if (
        !Number.isFinite(sectionPitch) ||
        sectionPitch < 0 ||
        sectionPitch >= 80
      )
        throw new SpecialistInputError(
          `Pitch for ${section.name} must be between 0 and 80 degrees.`,
        );
      const planArea = valid
        ? pixelAreaToM2(polygonArea(section.vertices), ppm)
        : 0;
      const slopedArea = pitchAdjustedArea(
        planArea,
        sectionPitch,
        sectionPitch === 0 ? "flat" : "gable",
      );
      const perimeter = valid
        ? pixelLengthToM(polygonPerimeter(section.vertices), ppm)
        : 0;
      tracedResults.push({
        id: section.id,
        name: section.name,
        valid,
        planAreaM2: round(planArea),
        pitchDeg: sectionPitch,
        slopedAreaM2: round(slopedArea),
        perimeterM: round(perimeter),
      });
      if (!valid) {
        if (section.vertices.length > 0)
          warnings.push(
            `${section.name} has fewer than three points, so it is not counted.`,
          );
        continue;
      }
      tracedSloped += slopedArea;
      lines.push(
        {
          key: `traced-${section.id}-area`,
          label: `${section.name}: sloped roof area`,
          quantity: round(slopedArea),
          unit: "m²",
          category: "Traced sections",
          basis: `Plan ${round(planArea)} m² (shoelace over ${section.vertices.length} points at ${round(ppm, 3)} px/m) ÷ cos(${round(sectionPitch)}°)`,
        },
        {
          key: `traced-${section.id}-perimeter`,
          label: `${section.name}: outline length`,
          quantity: round(perimeter),
          unit: "m",
          category: "Traced sections",
          basis: `Σ edge lengths ÷ ${round(ppm, 3)} px/m`,
        },
      );
    }
    if (tracedSloped > 0) {
      const diff = (tracedSloped - sloped) / sloped;
      if (Math.abs(diff) > 0.15)
        warnings.push(
          `The traced sections total ${round(tracedSloped)} m², ${round(diff * 100, 0)}% away from the ${round(sloped)} m² model. Check the canvas scale, the section pitches, or whether the roof is not a simple rectangle.`,
        );
    }
    if (!traced.geometry.confirmed && tracedSloped > 0)
      warnings.push(
        "The traced outline is not confirmed yet. Confirm it in the editor once every point sits on the roof edge.",
      );
  }

  return {
    planes,
    model: {
      planAreaM2: round(planArea),
      slopedAreaM2: round(sloped),
      riseM: round(e.rise),
      rafterM: round(e.rafter),
      eavesM: round(e.eaves),
      vergesM: round(e.verges),
      ridgeM: round(e.ridge),
      hipsM: round(e.hips),
      fasciaM: round(e.fascia),
    },
    traced: tracedResults,
    tracedSlopedAreaM2: round(tracedSloped),
    lines,
    checks: [],
    warnings,
    assumptions: [
      `Rectangular ${round(L)} × ${round(W)} m footprint, one uniform ${round(oh)} m overhang, ${model.roofType === "flat" ? "flat roof" : `${round(pitch)}° on every plane`}.`,
      "Hip roofs put the ridge along the longer side; equal sides give a pyramid with no ridge.",
      "Traced sections are measured in plan at the scale you set and sloped by their own pitch; overlaps between sections are not removed.",
      "Geometry only: the Roof Covering and Roof Framing calculators turn these areas and lengths into sheets, trims and timber.",
    ],
    summary: [
      { label: "Model roof area (sloped)", value: round(sloped), unit: "m²" },
      { label: "Model plan area", value: round(planArea), unit: "m²" },
      { label: "Ridge height above eave", value: round(e.rise), unit: "m" },
      { label: "Common rafter", value: round(e.rafter), unit: "m" },
      ...(tracedSloped > 0
        ? [
            {
              label: "Traced roof area (sloped)",
              value: round(tracedSloped),
              unit: "m²",
            },
          ]
        : []),
    ],
  };
}
