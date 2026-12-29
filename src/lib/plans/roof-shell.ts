/**
 * The generated roof as the 3D shell draws it.
 *
 * The shell takes flat triangles, vertical infill triangles and boxes, and it
 * already knows how to light and texture them. This adapter converts the
 * parametric roof into exactly that, so the roof the visitor sees in 3D is the
 * same geometry the roof plan draws and the take-off prices, with no second
 * roof model to drift out of step.
 *
 * A piece of a face is a convex polygon in plan with a height at each corner,
 * so it fans into triangles without any further work.
 */

import type { ParametricRoof } from "./roof-parametric";
import type { RoofBox, RoofModel, RoofStyle } from "./roof-model";
import type { Pt } from "./polygon-kernel";

/** Height of the eaves above the ground, from the plan's storeys. */
export interface RoofShellOptions {
  /** Height of the wall top above the plan's origin, metres. */
  eaveM: number;
}

const STYLE: Record<ParametricRoof["settings"]["style"], RoofStyle> = {
  hip: "hip",
  gable: "gable",
  mono: "gable",
  flat: "flat",
};

const round = (value: number) => Math.round(value * 1000) / 1000;

export function roofModelFromParametric(
  roof: ParametricRoof,
  options: RoofShellOptions,
): RoofModel {
  const eaveM = options.eaveM;
  const style = STYLE[roof.settings.style];
  const empty: RoofModel = {
    style,
    pitchDeg: roof.settings.pitchDeg,
    slopes: [],
    gables: [],
    boxes: [],
    eaveM: round(eaveM),
    topM: round(eaveM),
    footprint: null,
  };
  if (!roof.ok || !roof.outline) return empty;

  const xs = roof.outline.outer.map((p) => p.x);
  const ys = roof.outline.outer.map((p) => p.y);
  const footprint = {
    x0: round(Math.min(...xs)),
    z0: round(Math.min(...ys)),
    x1: round(Math.max(...xs)),
    z1: round(Math.max(...ys)),
  };

  if (roof.settings.style === "flat") {
    // A deck inside a parapet: the same box the shell already knows.
    const lip = 0.1;
    const x0 = footprint.x0 - lip;
    const z0 = footprint.z0 - lip;
    const w = footprint.x1 - footprint.x0 + lip * 2;
    const d = footprint.z1 - footprint.z0 + lip * 2;
    const deck = 0.2;
    const parapet = 0.9;
    const t = 0.2;
    const top = eaveM + deck;
    const boxes: RoofBox[] = [
      { x: x0, y: eaveM, z: z0, w, h: deck, d },
      { x: x0, y: top, z: z0, w, h: parapet, d: t },
      { x: x0, y: top, z: z0 + d - t, w, h: parapet, d: t },
      { x: x0, y: top, z: z0 + t, w: t, h: parapet, d: d - t * 2 },
      { x: x0 + w - t, y: top, z: z0 + t, w: t, h: parapet, d: d - t * 2 },
    ];
    return {
      ...empty,
      footprint,
      boxes: boxes.map((box) => ({
        x: round(box.x),
        y: round(box.y),
        z: round(box.z),
        w: round(box.w),
        h: round(box.h),
        d: round(box.d),
      })),
      topM: round(top + parapet),
    };
  }

  const slopes: number[] = [];
  const gables: number[] = [];
  const push = (out: number[], ...corners: [number, number, number][]) => {
    for (const corner of corners)
      out.push(round(corner[0]), round(corner[1]), round(corner[2]));
  };
  const at = (p: Pt, height: number): [number, number, number] => [
    p.x,
    eaveM + height,
    p.y,
  ];

  for (const face of roof.faces) {
    for (const piece of face.pieces) {
      const ring = piece.ring;
      if (ring.length < 3) continue;
      // Fan from the first corner: every piece is convex by construction.
      for (let i = 1; i + 1 < ring.length; i += 1) {
        push(
          slopes,
          at(ring[0], piece.heights[0] ?? 0),
          at(ring[i], piece.heights[i] ?? 0),
          at(ring[i + 1], piece.heights[i + 1] ?? 0),
        );
      }
    }
  }

  for (const infill of roof.infills) {
    const ring = infill.plan;
    if (ring.length < 3) continue;
    for (let i = 1; i + 1 < ring.length; i += 1) {
      push(
        gables,
        at(ring[0], infill.heights[0] ?? 0),
        at(ring[i], infill.heights[i] ?? 0),
        at(ring[i + 1], infill.heights[i + 1] ?? 0),
      );
    }
  }

  return {
    ...empty,
    footprint,
    slopes,
    gables,
    topM: round(eaveM + roof.riseM),
  };
}
