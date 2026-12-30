/**
 * The roof plan: the drawing a builder reads, made from the same geometry the
 * 3D shell and the take-off use.
 *
 * It draws the eaves overhang as a dashed line outside the wall line, the
 * ridges, hips and valleys as bold solid lines, a slope arrow on every face
 * pointing the way the water runs to the gutter, and a title block that states
 * the pitch, the overhang, the true sloped area and the lengths of trim. It is
 * an SVG at a stated scale, so it exports as PNG or PDF through the same
 * rasteriser the floor plan uses and prints to scale.
 *
 * The sheet also carries a written description of everything on it, which is
 * what a screen reader reads out and what the browser test asserts, because a
 * drawing of lines is nothing to someone who cannot see it.
 */

import {
  SHEET_PAPER_MM,
  SHEET_SCALES,
  chooseScale,
  escapeXml,
  paperForMarket,
  type SheetPaper,
} from "./plan-sheet";
import { roofOutline, type ParametricRoof } from "./roof-parametric";
import { roomCorners, type PresetRoom } from "./preset-document";
import { porchRoofs, type PorchRoof } from "./roof-porch";
import { roofCoverage } from "./roof-parametric";
import { ROOF_STYLE_OPTIONS } from "./roof-parametric";
import { roofTakeoff } from "./roof-takeoff";
import type { Pt, Ring } from "./polygon-kernel";

export interface RoofPlanSheet {
  svg: string;
  /** The "100" in 1:100. */
  scale: number;
  paper: SheetPaper;
  widthMm: number;
  heightMm: number;
  /** Everything the drawing shows, in words, for a screen reader. */
  description: string;
  /** The storey the roof sits on, which the printed page names. */
  floor: number;
  /** What the drawing cannot show, in words. */
  warnings: string[];
}

export interface RoofPlanOptions {
  paper?: SheetPaper;
  marketCode?: string;
  title?: string;
  /** Draw the room fills under the roof, for a combined plan. */
  showRooms?: boolean;
}

const n = (value: number) => (Math.round(value * 100) / 100).toString();

const STYLE_LABEL = new Map(
  ROOF_STYLE_OPTIONS.map((option) => [option.key, option.label]),
);

/** The outline of the walls under the roof, before the overhang. */
function wallRings(rooms: PresetRoom[]): Ring[] {
  const outline = roofOutline(rooms, 0).outline;
  if (!outline) return [];
  return [outline.outer, ...outline.holes];
}

/** A slope arrow in plan metres: where it starts, its tip, its direction. */
export interface SlopeArrow {
  start: Pt;
  tip: Pt;
  ux: number;
  uy: number;
}

/** One arrow per roof face, from its high middle down to its own eave. */
export function faceArrows(roof: ParametricRoof): SlopeArrow[] {
  const arrows: SlopeArrow[] = [];
  for (const face of roof.faces) {
    const eave = roof.eaves[face.edge];
    if (!eave || face.pieces.length === 0) continue;
    const piece = [...face.pieces].sort(
      (a, b) => ringAreaOf(b.ring) - ringAreaOf(a.ring),
    )[0];
    const centre = centroidOf(piece.ring);
    const toEave = nearestOnSegment(centre, eave.a, eave.b);
    const dx = toEave.x - centre.x;
    const dy = toEave.y - centre.y;
    const length = Math.hypot(dx, dy);
    if (length < 0.15) continue;
    const ux = dx / length;
    const uy = dy / length;
    arrows.push({
      start: {
        x: centre.x + ux * Math.min(0.15, length / 3),
        y: centre.y + uy * Math.min(0.15, length / 3),
      },
      tip: { x: toEave.x - ux * 0.08, y: toEave.y - uy * 0.08 },
      ux,
      uy,
    });
  }
  return arrows;
}

/** A lean-to's fall, from the house wall to its gutter. */
export function leanToArrow(porch: PorchRoof): SlopeArrow | null {
  const top = porch.roof.eaves.find((eave) => eave.kind === "top");
  const low = porch.roof.eaves.find((eave) => eave.kind === "eave");
  if (!top || !low) return null;
  const from = { x: (top.a.x + top.b.x) / 2, y: (top.a.y + top.b.y) / 2 };
  const to = { x: (low.a.x + low.b.x) / 2, y: (low.a.y + low.b.y) / 2 };
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  return {
    start: { x: from.x + ux * 0.2, y: from.y + uy * 0.2 },
    tip: { x: to.x - ux * 0.12, y: to.y - uy * 0.12 },
    ux,
    uy,
  };
}

/**
 * The roof as a layer over the 2D drawing: eaves (dashed), creases (bold) and
 * the fall of every face, lean-tos included. Null when there is no roof.
 */
export function roofOverlayOf(
  roof: ParametricRoof,
  rooms: PresetRoom[],
): {
  eaves: Pt[][];
  creases: { kind: "ridge" | "hip" | "valley"; a: Pt; b: Pt }[];
  arrows: { start: Pt; tip: Pt }[];
} | null {
  if (!roof.ok || !roof.outline) return null;
  const porches = porchRoofs(rooms, roof.settings);
  const pt = (p: Pt) => ({ x: p.x, y: p.y });
  return {
    eaves: [
      roof.outline.outer,
      ...roof.outline.holes,
      ...porches.flatMap((porch) =>
        porch.roof.outline ? [porch.roof.outline.outer] : [],
      ),
    ].map((ring) => ring.map(pt)),
    creases: roof.creases.map((crease) => ({
      kind: crease.kind,
      a: pt(crease.a),
      b: pt(crease.b),
    })),
    arrows: [
      ...faceArrows(roof),
      ...porches.flatMap((porch) => {
        const arrow = leanToArrow(porch);
        return arrow ? [arrow] : [];
      }),
    ].map((arrow) => ({ start: pt(arrow.start), tip: pt(arrow.tip) })),
  };
}

export function roofPlanSheet(
  roof: ParametricRoof,
  rooms: PresetRoom[],
  options: RoofPlanOptions = {},
): RoofPlanSheet {
  const paper = options.paper ?? paperForMarket(options.marketCode);
  const { w: W, h: H } = SHEET_PAPER_MM[paper];
  const margin = 10;
  const porches = roof.ok ? porchRoofs(rooms, roof.settings) : [];
  const titleH = porches.length > 0 ? 36 : 30;
  const area = {
    x: margin + 14,
    y: margin + 14,
    w: W - 2 * margin - 22,
    h: H - 2 * margin - titleH - 22,
  };

  const walls = wallRings(rooms);
  const eaves = roof.outline ? [roof.outline.outer, ...roof.outline.holes] : [];
  // Lean-tos over a lower veranda or porch are drawn on the same sheet, with
  // their own wall line, eaves and fall.
  const porchWalls = porches.map((porch) => {
    const room = rooms.find((item) => item.id === porch.roomId);
    return room ? roomCorners(room) : [];
  });
  const points: Pt[] = [
    ...walls.flat(),
    ...eaves.flat(),
    ...porchWalls.flat(),
    ...porches.flatMap((porch) => porch.roof.outline?.outer ?? []),
  ];
  const minX = points.length ? Math.min(...points.map((p) => p.x)) : 0;
  const minY = points.length ? Math.min(...points.map((p) => p.y)) : 0;
  const maxX = points.length ? Math.max(...points.map((p) => p.x)) : 1;
  const maxY = points.length ? Math.max(...points.map((p) => p.y)) : 1;
  const planW = Math.max(0.5, maxX - minX);
  const planH = Math.max(0.5, maxY - minY);
  const scale = chooseScale(planW, planH, area.w, area.h);
  const k = 1000 / scale; // sheet millimetres per plan metre
  const ox = area.x + (area.w - planW * k) / 2;
  const oy = area.y + (area.h - planH * k) / 2;
  const tx = (x: number) => ox + (x - minX) * k;
  const ty = (y: number) => oy + (y - minY) * k;
  const poly = (ring: Ring) =>
    ring.map((p) => `${n(tx(p.x))},${n(ty(p.y))}`).join(" ");

  const parts: string[] = [];
  const styleLabel = STYLE_LABEL.get(roof.settings.style) ?? "Roof";
  const takeoff = roofTakeoff(roof);
  const covering = takeoff.lines.find((line) => line.key === "covering");
  const coverage = roofCoverage(
    roof.slopedAreaM2,
    roof.settings.material,
    takeoff.settings.wastePercent,
  );

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}" font-family="Inter, Helvetica, Arial, sans-serif" data-scale="${scale}" data-roof-style="${escapeXml(roof.settings.style)}" role="img" aria-labelledby="roof-plan-title roof-plan-desc">`,
    `<title id="roof-plan-title">${escapeXml(options.title ?? "Roof plan")}</title>`,
  );

  // The wall line, then the rooms' fills where the drawing shows them.
  if (options.showRooms) {
    for (const ring of walls)
      parts.push(
        `<polygon data-wall-outline="true" points="${poly(ring)}" fill="#eef2f7" stroke="none"/>`,
      );
  }
  for (const ring of walls)
    parts.push(
      `<polygon data-wall-line="true" points="${poly(ring)}" fill="none" stroke="#0f172a" stroke-width="0.35"/>`,
    );

  // The eaves overhang: a clean dashed line outside the walls.
  for (const ring of eaves)
    parts.push(
      `<polygon data-eaves-line="true" points="${poly(ring)}" fill="none" stroke="#0f172a" stroke-width="0.5" stroke-dasharray="4 1.5" stroke-linejoin="miter"/>`,
    );

  // The creases. Solid and bold, with the ridge heaviest: a hip and a valley
  // are the same weight, and a valley carries a second line a millimetre away
  // so it reads as the gutter it is.
  for (const crease of roof.creases) {
    const width = crease.kind === "ridge" ? 1 : 0.65;
    parts.push(
      `<line data-crease="${crease.kind}" x1="${n(tx(crease.a.x))}" y1="${n(ty(crease.a.y))}" x2="${n(tx(crease.b.x))}" y2="${n(ty(crease.b.y))}" stroke="#0f172a" stroke-width="${width}" stroke-linecap="round"/>`,
    );
    if (crease.kind === "valley") {
      const dx = crease.b.x - crease.a.x;
      const dy = crease.b.y - crease.a.y;
      const length = Math.hypot(dx, dy) || 1;
      const offX = (-dy / length) * 0.08;
      const offY = (dx / length) * 0.08;
      parts.push(
        `<line data-crease-gutter="true" x1="${n(tx(crease.a.x + offX))}" y1="${n(ty(crease.a.y + offY))}" x2="${n(tx(crease.b.x + offX))}" y2="${n(ty(crease.b.y + offY))}" stroke="#0f172a" stroke-width="0.3"/>`,
      );
    }
  }

  // A slope arrow on every face, from the highest part of the face to its eave.
  for (const arrow of faceArrows(roof)) {
    const { start, tip, ux, uy } = arrow;
    const head = 0.16;
    const left = {
      x: tip.x - ux * head - uy * head * 0.45,
      y: tip.y - uy * head + ux * head * 0.45,
    };
    const right = {
      x: tip.x - ux * head + uy * head * 0.45,
      y: tip.y - uy * head - ux * head * 0.45,
    };
    parts.push(
      `<g data-slope-arrow="true"><line x1="${n(tx(start.x))}" y1="${n(ty(start.y))}" x2="${n(tx(tip.x))}" y2="${n(ty(tip.y))}" stroke="#0f172a" stroke-width="0.35"/><polygon points="${n(tx(tip.x))},${n(ty(tip.y))} ${n(tx(left.x))},${n(ty(left.y))} ${n(tx(right.x))},${n(ty(right.y))}" fill="#0f172a"/></g>`,
    );
  }

  // The pitch, written once in the middle of the roof.
  if (roof.faces.length > 0 && roof.settings.style !== "flat") {
    const centre = centroidOf(roof.outline?.outer ?? []);
    parts.push(
      `<text data-pitch-label="true" x="${n(tx(centre.x))}" y="${n(ty(centre.y))}" text-anchor="middle" font-size="4" font-weight="700" fill="#0f172a">${roof.settings.pitchDeg}°</text>`,
    );
  }

  // The overhang, called out where the eaves line runs.
  if (roof.outline && roof.settings.overhangMm > 0) {
    const ring = roof.outline.outer;
    const edge = ring[0];
    const next = ring[1] ?? ring[0];
    parts.push(
      `<text data-overhang-label="true" x="${n(tx((edge.x + next.x) / 2))}" y="${n(ty((edge.y + next.y) / 2) - 1.5)}" text-anchor="middle" font-size="2.6" fill="#475569">${roof.settings.overhangMm} mm overhang</text>`,
    );
  }

  porches.forEach((porch, index) => {
    const ring = porch.roof.outline?.outer ?? [];
    if (ring.length === 0) return;
    parts.push(
      `<polygon data-porch-wall-line="${escapeXml(porch.roomId)}" points="${poly(porchWalls[index])}" fill="none" stroke="#0f172a" stroke-width="0.3"/>`,
      `<polygon data-porch-eaves-line="${escapeXml(porch.roomId)}" points="${poly(ring)}" fill="none" stroke="#0f172a" stroke-width="0.45" stroke-dasharray="4 1.5"/>`,
    );
    const arrow = leanToArrow(porch);
    if (arrow) {
      const { start, tip, ux, uy } = arrow;
      const head = 0.16;
      parts.push(
        `<g data-porch-slope-arrow="${escapeXml(porch.roomId)}"><line x1="${n(tx(start.x))}" y1="${n(ty(start.y))}" x2="${n(tx(tip.x))}" y2="${n(ty(tip.y))}" stroke="#0f172a" stroke-width="0.35"/><polygon points="${n(tx(tip.x))},${n(ty(tip.y))} ${n(tx(tip.x - ux * head - uy * head * 0.45))},${n(ty(tip.y - uy * head + ux * head * 0.45))} ${n(tx(tip.x - ux * head + uy * head * 0.45))},${n(ty(tip.y - uy * head - ux * head * 0.45))}" fill="#0f172a"/></g>`,
      );
      const mid = { x: (start.x + tip.x) / 2, y: (start.y + tip.y) / 2 };
      parts.push(
        `<text data-porch-label="${escapeXml(porch.roomId)}" x="${n(tx(mid.x) + 2)}" y="${n(ty(mid.y))}" font-size="2.8" font-weight="700" fill="#0f172a">Lean-to ${porch.roof.settings.pitchDeg}°</text>`,
      );
    }
  });

  const description = [
    describeRoof(roof, coverage.units, styleLabel),
    ...porches.map(
      (porch) =>
        `${porch.roomName || "The porch"} has a lean-to of ${porch.roof.slopedAreaM2.toFixed(2)} m² at ${porch.roof.settings.pitchDeg}°.`,
    ),
  ].join(" ");
  parts.push(`<desc id="roof-plan-desc">${escapeXml(description)}</desc>`);

  // Title block: what the sheet is, then the figures that matter to a builder.
  const blockTop = H - margin - titleH;
  parts.push(
    `<rect x="${margin}" y="${margin}" width="${W - 2 * margin}" height="${H - 2 * margin}" fill="none" stroke="#0f172a" stroke-width="0.5"/>`,
    `<line x1="${margin}" y1="${blockTop}" x2="${W - margin}" y2="${blockTop}" stroke="#0f172a" stroke-width="0.5"/>`,
  );
  const lines: string[][] = [
    [options.title ?? "Roof plan", `1:${scale}`],
    [
      `${styleLabel} · ${roof.settings.pitchDeg}° pitch · ${roof.settings.overhangMm} mm overhang`,
      roof.settings.material.replace(/-/g, " "),
    ],
    [
      `Sloped area ${roof.slopedAreaM2.toFixed(2)} m² · ridge ${roof.ridgeLengthM.toFixed(2)} m · hip ${roof.hipLengthM.toFixed(2)} m · valley ${roof.valleyLengthM.toFixed(2)} m`,
      covering
        ? `${covering.quantity} sheets`
        : `${roof.planAreaM2.toFixed(2)} m² deck`,
    ],
    [
      `Eaves run ${roof.eavesPerimeterM.toFixed(2)} m · wall line ${roof.wallPerimeterM.toFixed(2)} m · rise ${roof.riseM.toFixed(2)} m`,
      `Top floor ${roof.topFloor + 1}`,
    ],
  ];
  if (porches.length > 0)
    lines.push([
      porches
        .map(
          (porch) =>
            `Lean-to over ${porch.roomName || "porch"} ${porch.roof.slopedAreaM2.toFixed(2)} m² at ${porch.roof.settings.pitchDeg}°`,
        )
        .join(" · "),
      `${porches.length} lean-to${porches.length === 1 ? "" : "s"}`,
    ]);
  lines.forEach((row, index) => {
    const y = blockTop + 6.5 + index * 6;
    parts.push(
      `<text x="${margin + 3}" y="${n(y)}" font-size="${index === 0 ? 4.2 : 2.9}" font-weight="${index === 0 ? 700 : 400}" fill="#0f172a">${escapeXml(row[0])}</text>`,
      `<text x="${W - margin - 3}" y="${n(y)}" text-anchor="end" font-size="${index === 0 ? 3.4 : 2.9}" fill="#475569">${escapeXml(row[1])}</text>`,
    );
  });
  parts.push(
    `<text x="${margin + 3}" y="${n(H - margin - 2)}" font-size="2.4" fill="#64748b">Generated by FRELUX Plan Studio from the drawn plan. Not a structural design.</text>`,
  );
  parts.push("</svg>");

  return {
    svg: parts.join(""),
    scale,
    paper,
    widthMm: W,
    heightMm: H,
    description,
    floor: roof.topFloor,
    warnings: roof.warnings,
  };
}

/** Everything the roof plan shows, in the order a reader meets it. */
export function describeRoof(
  roof: ParametricRoof,
  sheetCount: number | null,
  styleLabel = STYLE_LABEL.get(roof.settings.style) ?? "Roof",
  coveringNoun: string = "sheets",
): string {
  if (!roof.ok) return roof.errors.join(" ");
  const ridges = roof.creases.filter(
    (crease) => crease.kind === "ridge",
  ).length;
  const hips = roof.creases.filter((crease) => crease.kind === "hip").length;
  const valleys = roof.creases.filter(
    (crease) => crease.kind === "valley",
  ).length;
  const parts = [
    `Roof plan: a ${styleLabel.toLowerCase()} at ${roof.settings.pitchDeg} degrees with a ${roof.settings.overhangMm} millimetre overhang over the top floor's ${roof.roomsOnTopFloor} room${roof.roomsOnTopFloor === 1 ? "" : "s"}.`,
    `The eaves outline runs ${roof.eavesPerimeterM.toFixed(1)} metres and encloses ${roof.planAreaM2.toFixed(1)} square metres in plan, which is ${roof.slopedAreaM2.toFixed(1)} square metres of sloping roof.`,
    `The roof rises ${roof.riseM.toFixed(2)} metres above the eaves.`,
  ];
  if (roof.settings.style === "flat") {
    parts.push(
      "A flat roof: a level deck inside a parapet, with no slopes, ridges or valleys.",
    );
  } else {
    parts.push(
      `${ridges} ridge${ridges === 1 ? "" : "s"} totalling ${roof.ridgeLengthM.toFixed(2)} metres, ${hips} hip${hips === 1 ? "" : "s"} totalling ${roof.hipLengthM.toFixed(2)} metres, and ${valleys} valley${valleys === 1 ? "" : "s"} totalling ${roof.valleyLengthM.toFixed(2)} metres.`,
    );
  }
  if (sheetCount !== null)
    parts.push(
      `It needs ${sheetCount} ${coveringNoun} of covering with waste allowed.`,
    );
  if (roof.infills.length > 0)
    parts.push(
      `${roof.infills.length} vertical face${roof.infills.length === 1 ? "" : "s"} fills the roof to the wall line.`,
    );
  return parts.join(" ");
}

function ringAreaOf(ring: Ring): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum / 2);
}

function centroidOf(ring: Ring): Pt {
  if (ring.length === 0) return { x: 0, y: 0 };
  let area2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const cross = a.x * b.y - b.x * a.y;
    area2 += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  if (Math.abs(area2) < 1e-9) {
    const sum = ring.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), {
      x: 0,
      y: 0,
    });
    return { x: sum.x / ring.length, y: sum.y / ring.length };
  }
  return { x: cx / (3 * area2), y: cy / (3 * area2) };
}

function nearestOnSegment(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t =
    lengthSq < 1e-12
      ? 0
      : Math.max(
          0,
          Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq),
        );
  return { x: a.x + dx * t, y: a.y + dy * t };
}

/** The scales the roof plan may be printed at, for a test to check against. */
export const ROOF_PLAN_SCALES = SHEET_SCALES;
