/**
 * A floor plan, drawn the way a draughtsman draws one.
 *
 * The rooms come from the layout, the doors from the access rules, and this
 * file is only the hand: walls are poched (solid, 150 mm), door leaves swing on
 * an arc into the room they serve, windows are glazed in the external wall, wet
 * rooms carry their fittings, a staircase shows its treads and direction, and
 * circulation is hatched so a lobby reads as a passage rather than a room. The
 * drawing is finished with overall dimensions, a north point, a scale and a
 * title block, because that is what makes a sheet readable on site.
 *
 * Nothing here decides anything: it renders the geometry and the door schedule
 * it is given, so a plan a visitor edits is drawn by the same hand as a
 * published one.
 */

import { doorSchedule, doorsForRoom, type DoorKind } from "./circulation";
import type { PlanGeometry, PlacedRoom } from "./layout";

export interface PlanDrawingOptions {
  title: string;
  subtitle: string;
  widthM: number;
  depthM: number;
  totalAreaM2: number;
}

const esc = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const n = (v: number) => Math.round(v * 10) / 10;
const FONT = "Inter, system-ui, -apple-system, sans-serif";

/** Wall thickness in metres, drawn as poche. */
const WALL = 0.15;
/** Door opening widths, in metres. */
const DOOR_W: Record<DoorKind, number> = {
  entrance: 1.0,
  internal: 0.9,
  wet: 0.75,
  service: 0.85,
  open: 1.4,
};

const INK = "#111827";
const HAIR = "#9ca3af";
const FIXTURE = "#4b5563";

const isCirculation = (t: string) => t === "corridor" || t === "staircase";
const isWet = (t: string) => t === "bathroom" || t === "toilet";

/** The shared boundary between two placed rooms, in metres. */
function sharedEdge(a: PlacedRoom, b: PlacedRoom) {
  const eps = 0.02;
  // Vertical wall: a's right edge meets b's left edge, or the reverse.
  for (const [left, right] of [
    [a, b],
    [b, a],
  ]) {
    if (Math.abs(left.x + left.w - right.x) < eps) {
      const y0 = Math.max(left.y, right.y);
      const y1 = Math.min(left.y + left.h, right.y + right.h);
      if (y1 - y0 > 0.4)
        return { axis: "v" as const, at: right.x, from: y0, to: y1 };
    }
    if (Math.abs(left.y + left.h - right.y) < eps) {
      const x0 = Math.max(left.x, right.x);
      const x1 = Math.min(left.x + left.w, right.x + right.w);
      if (x1 - x0 > 0.4)
        return { axis: "h" as const, at: right.y, from: x0, to: x1 };
    }
  }
  return null;
}

/** Fittings a room of this kind actually has. */
function fixtures(room: PlacedRoom, s: number): string {
  const { room: r, w, h } = room;
  const px = (m: number) => n(m * s);
  const stroke = `stroke="${FIXTURE}" stroke-width="1.1" fill="none"`;
  const out: string[] = [];
  const box = (x: number, y: number, bw: number, bh: number, rx = 0) =>
    `<rect x="${px(x)}" y="${px(y)}" width="${px(bw)}" height="${px(bh)}" rx="${rx}" ${stroke} />`;

  if (r.spaceType === "toilet" || r.spaceType === "bathroom") {
    // WC: cistern against the wall, pan in front of it.
    out.push(box(w * 0.08, h * 0.1, 0.36, 0.18, 1));
    out.push(
      `<ellipse cx="${px(w * 0.08 + 0.18)}" cy="${px(h * 0.1 + 0.36)}" rx="${px(0.16)}" ry="${px(0.2)}" ${stroke} />`,
    );
    // Basin.
    out.push(box(w * 0.62, h * 0.08, 0.42, 0.34, 3));
    out.push(
      `<circle cx="${px(w * 0.62 + 0.21)}" cy="${px(h * 0.08 + 0.17)}" r="${px(0.09)}" ${stroke} />`,
    );
    // Shower tray with drain, where there is room for one.
    if (r.spaceType === "bathroom" || w * h > 4.2) {
      out.push(box(w * 0.5, h * 0.55, 0.8, 0.8));
      out.push(
        `<line x1="${px(w * 0.5)}" y1="${px(h * 0.55)}" x2="${px(w * 0.5 + 0.8)}" y2="${px(h * 0.55 + 0.8)}" ${stroke} />`,
        `<circle cx="${px(w * 0.5 + 0.66)}" cy="${px(h * 0.55 + 0.66)}" r="2" fill="${FIXTURE}" />`,
      );
    }
  } else if (r.spaceType === "kitchen") {
    // Counter run along the back wall, sink and hob on it.
    const run = Math.min(h * 0.55, 0.6);
    out.push(box(0.05, 0.05, w - 0.1, run));
    out.push(
      `<rect x="${px(w * 0.14)}" y="${px(0.16)}" width="${px(0.5)}" height="${px(run - 0.22)}" rx="2" ${stroke} />`,
      `<circle cx="${px(w * 0.28)}" cy="${px(0.16 + (run - 0.22) / 2)}" r="${px(0.09)}" ${stroke} />`,
      `<circle cx="${px(w * 0.52)}" cy="${px(0.16 + (run - 0.22) / 2)}" r="${px(0.09)}" ${stroke} />`,
    );
    // Hob: four burners.
    const hx = w * 0.68;
    const hy = 0.14;
    for (const [dx, dy] of [
      [0.06, 0.08],
      [0.26, 0.08],
      [0.06, 0.3],
      [0.26, 0.3],
    ])
      out.push(
        `<circle cx="${px(hx + dx)}" cy="${px(hy + dy)}" r="${px(0.07)}" ${stroke} />`,
      );
  } else if (r.spaceType === "bedroom") {
    // Bed with pillows, wardrobe on the long wall.
    const bw = Math.min(w * 0.62, 1.6);
    const bh = Math.min(h * 0.72, 2.0);
    out.push(box((w - bw) / 2, h - bh - 0.12, bw, bh, 2));
    out.push(
      `<line x1="${px((w - bw) / 2)}" y1="${px(h - bh + 0.32)}" x2="${px((w + bw) / 2)}" y2="${px(h - bh + 0.32)}" ${stroke} />`,
    );
    const wd = Math.min(w * 0.5, 1.4);
    out.push(box(0.08, 0.08, wd, 0.55));
    out.push(
      `<line x1="${px(0.08)}" y1="${px(0.355)}" x2="${px(0.08 + wd)}" y2="${px(0.355)}" ${stroke} stroke-dasharray="2 2" />`,
    );
  } else if (r.spaceType === "parlour" || r.spaceType === "living_room") {
    // Sofa and a table, enough to read the room.
    out.push(box(w * 0.1, h * 0.62, Math.min(w * 0.5, 2.0), 0.85, 3));
    out.push(box(w * 0.62, h * 0.1, Math.min(w * 0.26, 0.9), Math.min(h * 0.3, 0.6), 2));
  } else if (r.spaceType === "dining") {
    const tw = Math.min(w * 0.44, 1.5);
    const th = Math.min(h * 0.4, 0.9);
    out.push(box((w - tw) / 2, (h - th) / 2, tw, th, 3));
    for (let i = 0; i < 3; i += 1) {
      const cx = (w - tw) / 2 + (tw / 3) * (i + 0.5);
      out.push(
        `<circle cx="${px(cx)}" cy="${px((h - th) / 2 - 0.22)}" r="${px(0.18)}" ${stroke} />`,
        `<circle cx="${px(cx)}" cy="${px((h + th) / 2 + 0.22)}" r="${px(0.18)}" ${stroke} />`,
      );
    }
  } else if (r.spaceType === "store") {
    for (let i = 1; i <= 3; i += 1)
      out.push(
        `<line x1="${px(0.06)}" y1="${px((h / 4) * i)}" x2="${px(w - 0.06)}" y2="${px((h / 4) * i)}" ${stroke} stroke-dasharray="4 3" />`,
      );
  }
  return out.join("");
}

/** Stair treads, direction arrow and the break line a plan shows. */
function stairs(room: PlacedRoom, s: number): string {
  const { w, h } = room;
  const px = (m: number) => n(m * s);
  const out: string[] = [];
  const along = w >= h;
  const span = along ? w : h;
  const treads = Math.max(3, Math.round(span / 0.28));
  for (let i = 1; i < treads; i += 1) {
    const p = (span / treads) * i;
    out.push(
      along
        ? `<line x1="${px(p)}" y1="${px(0.06)}" x2="${px(p)}" y2="${px(h - 0.06)}" stroke="${FIXTURE}" stroke-width="1" />`
        : `<line x1="${px(0.06)}" y1="${px(p)}" x2="${px(w - 0.06)}" y2="${px(p)}" stroke="${FIXTURE}" stroke-width="1" />`,
    );
  }
  // Direction of travel.
  const arrow = along
    ? `<line x1="${px(span * 0.2)}" y1="${px(h / 2)}" x2="${px(span * 0.78)}" y2="${px(h / 2)}" stroke="${INK}" stroke-width="1.2" marker-end="url(#up)" />`
    : `<line x1="${px(w / 2)}" y1="${px(span * 0.78)}" x2="${px(w / 2)}" y2="${px(span * 0.2)}" stroke="${INK}" stroke-width="1.2" marker-end="url(#up)" />`;
  out.push(arrow);
  return out.join("");
}

/** 45 degree hatch, so circulation reads as a passage and not a room. */
function hatch(room: PlacedRoom, s: number, id: string): string {
  return `<rect x="${n(room.x * s)}" y="${n(room.y * s)}" width="${n(room.w * s)}" height="${n(room.h * s)}" fill="url(#${id})" />`;
}

export function planSvg(
  geometry: PlanGeometry,
  options: PlanDrawingOptions,
): string {
  const W = options.widthM || geometry.lengthM;
  const D = options.depthM || geometry.widthM;
  const M = 54;
  const TB = 74;
  const scale = Math.min(760 / W, 560 / D);
  const pxW = W * scale;
  const pxD = D * scale;
  const ox = M;
  const oy = M;
  const svgW = Math.round(pxW + M * 2);
  const svgH = Math.round(pxD + M * 2 + TB);
  const x = (m: number) => n(ox + m * scale);
  const y = (m: number) => n(oy + m * scale);
  const t = WALL * scale;

  const schedule = doorSchedule(geometry.placed);
  const parts: string[] = [];

  // ---- Walls: fill every cell solid, then cut the room interiors out. ----
  const half = WALL / 2;
  const black = geometry.placed
    .map(
      (room) =>
        `<rect x="${x(room.x - half)}" y="${y(room.y - half)}" width="${n((room.w + WALL) * scale)}" height="${n((room.h + WALL) * scale)}" fill="${INK}" />`,
    )
    .join("");
  const white = geometry.placed
    .map(
      (room) =>
        `<rect x="${x(room.x + half)}" y="${y(room.y + half)}" width="${n((room.w - WALL) * scale)}" height="${n((room.h - WALL) * scale)}" fill="#ffffff" />`,
    )
    .join("");
  parts.push(black, white);

  // ---- Circulation floors. ----
  geometry.placed.forEach((room, index) => {
    if (isCirculation(room.room.spaceType))
      parts.push(hatch(room, scale, `circ-${index % 2}`));
  });

  // ---- Door openings, leaves and swings. ----
  const openings: string[] = [];
  for (const pair of schedule) {
    const a = geometry.placed[pair.a];
    const b = geometry.placed[pair.b];
    const edge = sharedEdge(a, b);
    if (!edge) continue;
    const doorW = Math.min(DOOR_W[pair.kind], (edge.to - edge.from) * 0.9);
    const mid = (edge.from + edge.to) / 2;
    const from = mid - doorW / 2;
    const to = mid + doorW / 2;
    // Swing into the room the door serves: a bedroom or wet room, not the
    // passage; between two rooms, into the larger one.
    const serveB = isCirculation(a.room.spaceType)
      ? true
      : isCirculation(b.room.spaceType)
        ? false
        : b.w * b.h >= a.w * a.h;
    const swing = serveB ? b : a;
    const dir = edge.axis === "v" ? (swing.x >= edge.at ? 1 : -1) : swing.y >= edge.at ? 1 : -1;

    if (edge.axis === "v") {
      // Cut the wall.
      openings.push(
        `<rect x="${n(x(edge.at) - t / 2 - 1)}" y="${y(from)}" width="${n(t + 2)}" height="${n(doorW * scale)}" fill="#ffffff" />`,
      );
      if (pair.kind === "open") {
        // A cased opening: jambs only.
        openings.push(
          `<line x1="${x(edge.at)}" y1="${y(from)}" x2="${x(edge.at)}" y2="${y(to)}" stroke="${HAIR}" stroke-width="1" stroke-dasharray="3 3" />`,
        );
      } else {
        const hx = x(edge.at);
        const hy = y(from);
        openings.push(
          `<line x1="${hx}" y1="${hy}" x2="${hx}" y2="${y(to)}" stroke="#ffffff" stroke-width="1" />`,
          `<line x1="${hx}" y1="${hy}" x2="${n(hx + dir * doorW * scale)}" y2="${hy}" stroke="${INK}" stroke-width="1.3" />`,
          `<path d="M ${n(hx + dir * doorW * scale)} ${hy} A ${n(doorW * scale)} ${n(doorW * scale)} 0 0 ${dir > 0 ? 1 : 0} ${hx} ${y(to)}" fill="none" stroke="${HAIR}" stroke-width="1" />`,
        );
      }
    } else {
      openings.push(
        `<rect x="${x(from)}" y="${n(y(edge.at) - t / 2 - 1)}" width="${n(doorW * scale)}" height="${n(t + 2)}" fill="#ffffff" />`,
      );
      if (pair.kind === "open") {
        openings.push(
          `<line x1="${x(from)}" y1="${y(edge.at)}" x2="${x(to)}" y2="${y(edge.at)}" stroke="${HAIR}" stroke-width="1" stroke-dasharray="3 3" />`,
        );
      } else {
        const hx = x(from);
        const hy = y(edge.at);
        openings.push(
          `<line x1="${hx}" y1="${hy}" x2="${hx}" y2="${n(hy + dir * doorW * scale)}" stroke="${INK}" stroke-width="1.3" />`,
          `<path d="M ${hx} ${n(hy + dir * doorW * scale)} A ${n(doorW * scale)} ${n(doorW * scale)} 0 0 ${dir > 0 ? 0 : 1} ${x(to)} ${hy}" fill="none" stroke="${HAIR}" stroke-width="1" />`,
        );
      }
    }
  }
  parts.push(...openings);

  // ---- Windows in the external walls. ----
  const windows: string[] = [];
  geometry.placed.forEach((room) => {
    const edges: Array<{ axis: "v" | "h"; at: number; from: number; to: number }> = [];
    if (Math.abs(room.x) < 0.02)
      edges.push({ axis: "v", at: room.x, from: room.y, to: room.y + room.h });
    if (Math.abs(room.x + room.w - W) < 0.02)
      edges.push({ axis: "v", at: W, from: room.y, to: room.y + room.h });
    if (Math.abs(room.y) < 0.02)
      edges.push({ axis: "h", at: room.y, from: room.x, to: room.x + room.w });
    if (Math.abs(room.y + room.h - D) < 0.02)
      edges.push({ axis: "h", at: D, from: room.x, to: room.x + room.w });
    const count = room.room.windows ?? 0;
    if (!count || !edges.length) return;
    const perEdge = Math.min(count, edges.length);
    for (let i = 0; i < perEdge; i += 1) {
      const edge = edges[i % edges.length];
      const span = edge.to - edge.from;
      const winW = Math.min(1.5, Math.max(0.8, span * 0.45));
      const centre = edge.from + span * ((i + 1) / (perEdge + 1));
      const from = centre - winW / 2;
      const to = centre + winW / 2;
      if (edge.axis === "v") {
        windows.push(
          `<rect x="${n(x(edge.at) - t / 2)}" y="${y(from)}" width="${n(t)}" height="${n(winW * scale)}" fill="#ffffff" />`,
          `<line x1="${x(edge.at)}" y1="${y(from)}" x2="${x(edge.at)}" y2="${y(to)}" stroke="${INK}" stroke-width="1" />`,
          `<line x1="${n(x(edge.at) - t / 4)}" y1="${y(from)}" x2="${n(x(edge.at) - t / 4)}" y2="${y(to)}" stroke="${HAIR}" stroke-width="0.9" />`,
          `<line x1="${n(x(edge.at) + t / 4)}" y1="${y(from)}" x2="${n(x(edge.at) + t / 4)}" y2="${y(to)}" stroke="${HAIR}" stroke-width="0.9" />`,
        );
      } else {
        windows.push(
          `<rect x="${x(from)}" y="${n(y(edge.at) - t / 2)}" width="${n(winW * scale)}" height="${n(t)}" fill="#ffffff" />`,
          `<line x1="${x(from)}" y1="${y(edge.at)}" x2="${x(to)}" y2="${y(edge.at)}" stroke="${INK}" stroke-width="1" />`,
          `<line x1="${x(from)}" y1="${n(y(edge.at) - t / 4)}" x2="${x(to)}" y2="${n(y(edge.at) - t / 4)}" stroke="${HAIR}" stroke-width="0.9" />`,
          `<line x1="${x(from)}" y1="${n(y(edge.at) + t / 4)}" x2="${x(to)}" y2="${n(y(edge.at) + t / 4)}" stroke="${HAIR}" stroke-width="0.9" />`,
        );
      }
    }
  });
  parts.push(...windows);

  // ---- Fittings and stairs. ----
  geometry.placed.forEach((room, index) => {
    const group = `<g transform="translate(${x(room.x + half)}, ${y(room.y + half)})">`;
    if (room.room.spaceType === "staircase")
      parts.push(group + stairs(room, scale) + "</g>");
    else parts.push(group + fixtures(room, scale) + "</g>");
    void index;
  });

  // ---- Room labels: name, dimensions, area. ----
  const labels: string[] = [];
  geometry.placed.forEach((room) => {
    const cx = x(room.x + room.w / 2);
    const cy = y(room.y + room.h / 2);
    const big = room.w * scale > 92 && room.h * scale > 54;
    const name = room.room.name.toUpperCase();
    const size = big ? 9.5 : 8;
    labels.push(
      `<text x="${cx}" y="${n(cy - (big ? 7 : 3))}" text-anchor="middle" font-family="${FONT}" font-size="${size}" font-weight="600" letter-spacing="0.4" fill="${INK}">${esc(name)}</text>`,
      `<text x="${cx}" y="${n(cy + (big ? 6 : 8))}" text-anchor="middle" font-family="${FONT}" font-size="${big ? 8 : 7}" fill="${FIXTURE}">${room.w.toFixed(2)} × ${room.h.toFixed(2)} m</text>`,
    );
    if (big)
      labels.push(
        `<text x="${cx}" y="${n(cy + 18)}" text-anchor="middle" font-family="${FONT}" font-size="8" fill="${FIXTURE}">${(room.w * room.h).toFixed(1)} m²</text>`,
      );
  });
  parts.push(...labels);

  // ---- Overall dimensions. ----
  const dims: string[] = [];
  const dimY = n(oy - 26);
  const dimX = n(ox - 26);
  dims.push(
    `<line x1="${x(0)}" y1="${dimY}" x2="${x(W)}" y2="${dimY}" stroke="${HAIR}" stroke-width="1" />`,
    `<line x1="${x(0)}" y1="${n(dimY - 4)}" x2="${x(0)}" y2="${n(dimY + 4)}" stroke="${HAIR}" stroke-width="1" />`,
    `<line x1="${x(W)}" y1="${n(dimY - 4)}" x2="${x(W)}" y2="${n(dimY + 4)}" stroke="${HAIR}" stroke-width="1" />`,
    `<text x="${n((x(0) + x(W)) / 2)}" y="${n(dimY - 7)}" text-anchor="middle" font-family="${FONT}" font-size="9.5" fill="${INK}">${W.toFixed(2)} m</text>`,
    `<line x1="${dimX}" y1="${y(0)}" x2="${dimX}" y2="${y(D)}" stroke="${HAIR}" stroke-width="1" />`,
    `<line x1="${n(dimX - 4)}" y1="${y(0)}" x2="${n(dimX + 4)}" y2="${y(0)}" stroke="${HAIR}" stroke-width="1" />`,
    `<line x1="${n(dimX - 4)}" y1="${y(D)}" x2="${n(dimX + 4)}" y2="${y(D)}" stroke="${HAIR}" stroke-width="1" />`,
    `<text x="${n(dimX - 8)}" y="${n((y(0) + y(D)) / 2)}" text-anchor="middle" transform="rotate(-90 ${n(dimX - 8)} ${n((y(0) + y(D)) / 2)})" font-family="${FONT}" font-size="9.5" fill="${INK}">${D.toFixed(2)} m</text>`,
  );
  parts.push(...dims);

  // ---- North point. ----
  const nx = n(svgW - 34);
  const ny = n(34);
  parts.push(
    `<g transform="translate(${nx}, ${ny})"><circle r="13" fill="none" stroke="${HAIR}" stroke-width="1" /><path d="M 0 -10 L 4 4 L 0 1 L -4 4 Z" fill="${INK}" /><text y="-16" text-anchor="middle" font-family="${FONT}" font-size="9" font-weight="600" fill="${INK}">N</text></g>`,
  );

  // ---- Title block. ----
  const tbY = n(oy + pxD + 22);
  parts.push(
    `<line x1="${M}" y1="${tbY}" x2="${n(svgW - M)}" y2="${tbY}" stroke="${INK}" stroke-width="1" />`,
    `<text x="${M}" y="${n(tbY + 22)}" font-family="${FONT}" font-size="14" font-weight="600" fill="${INK}">${esc(options.title)}</text>`,
    `<text x="${M}" y="${n(tbY + 38)}" font-family="${FONT}" font-size="10" fill="${FIXTURE}">${esc(options.subtitle)}</text>`,
    `<text x="${n(svgW - M)}" y="${n(tbY + 22)}" text-anchor="end" font-family="${FONT}" font-size="10" fill="${FIXTURE}">GROUND FLOOR PLAN · SCALE 1:100</text>`,
    `<text x="${n(svgW - M)}" y="${n(tbY + 38)}" text-anchor="end" font-family="${FONT}" font-size="10" fill="${FIXTURE}">${options.totalAreaM2.toFixed(2)} m² GROSS · ${geometry.placed.length} SPACES</text>`,
  );

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" role="img" aria-label="${esc(options.title)} floor plan">`,
    `<defs>`,
    `<pattern id="circ-0" width="7" height="7" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="0" y2="7" stroke="#e5e7eb" stroke-width="1" /></pattern>`,
    `<pattern id="circ-1" width="7" height="7" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="0" y2="7" stroke="#e5e7eb" stroke-width="1" /></pattern>`,
    `<marker id="up" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="${INK}" /></marker>`,
    `</defs>`,
    `<rect width="${svgW}" height="${svgH}" fill="#ffffff" />`,
    ...parts,
    `</svg>`,
  ].join("");
}

/** The doors of one room, for a schedule table under a plan. */
export function planDoors(geometry: PlanGeometry, index: number) {
  return doorsForRoom(doorSchedule(geometry.placed), index);
}
