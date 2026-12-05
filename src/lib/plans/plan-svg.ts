/**
 * The floor plan drawing.
 *
 * Drawn the way a draughtsman draws one: the walls are poché'd (the footprint is
 * filled and each room is cut out of it, so the wall between two rooms is the
 * wall), doors carry their swing, windows sit in the external wall as glazing
 * lines, every wet room has its fixtures, and each room is named with its size
 * and area. Overall dimensions, a north point, a scale bar and a title block
 * frame the sheet.
 *
 * The geometry comes from `layout.ts`, and the plan's room schedule is measured
 * from those same rectangles, so the drawing is the takeoff.
 */

import type { PlanGeometry, PlacedRoom } from "./layout";
import { doorSchedule, doorsForRoom } from "./circulation";

const PX_PER_M = 30;
const WALL = 0.225; // external wall, metres
const PARTITION = 0.15; // internal partition, metres
const INK = "#0f172a";
const MUTED = "#64748b";
const WALL_FILL = "#111827";
const FIXTURE = "#94a3b8";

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

const WET = new Set(["bathroom", "toilet", "kitchen"]);

/** Where a room touches the outside, and how much of that edge it owns. */
function exteriorEdges(room: PlacedRoom, width: number, depth: number) {
  const edges: { side: "top" | "left" | "right" | "bottom"; length: number }[] =
    [];
  if (room.y < 0.01) edges.push({ side: "top", length: room.w });
  if (room.x < 0.01) edges.push({ side: "left", length: room.h });
  if (Math.abs(room.x + room.w - width) < 0.01)
    edges.push({ side: "right", length: room.h });
  if (Math.abs(room.y + room.h - depth) < 0.01)
    edges.push({ side: "bottom", length: room.w });
  return edges.sort((a, b) => b.length - a.length);
}

/** Fixtures, in the room's own pixel frame. */
function fixtures(room: PlacedRoom, w: number, h: number): string {
  const stroke = `fill="none" stroke="${FIXTURE}" stroke-width="1"`;
  const parts: string[] = [];
  const type = room.room.spaceType;
  if (type === "bathroom" || type === "toilet") {
    const panW = Math.min(w * 0.3, 16);
    const panH = Math.min(h * 0.34, 22);
    parts.push(
      `<rect x="${n(w * 0.1)}" y="${n(h * 0.12)}" width="${n(panW)}" height="${n(panH)}" rx="2" ${stroke} />`,
      `<ellipse cx="${n(w * 0.1 + panW / 2)}" cy="${n(h * 0.12 + panH * 0.62)}" rx="${n(panW * 0.3)}" ry="${n(panH * 0.26)}" ${stroke} />`,
      `<circle cx="${n(w * 0.62)}" cy="${n(h * 0.2)}" r="${n(Math.min(w, h) * 0.11)}" ${stroke} />`,
    );
    if (w > 46 && h > 40) {
      const s = Math.min(w * 0.4, h * 0.42);
      parts.push(
        `<rect x="${n(w * 0.5)}" y="${n(h * 0.52)}" width="${n(s)}" height="${n(s)}" ${stroke} />`,
        `<line x1="${n(w * 0.5)}" y1="${n(h * 0.52)}" x2="${n(w * 0.5 + s)}" y2="${n(h * 0.52 + s)}" ${stroke} />`,
        `<line x1="${n(w * 0.5 + s)}" y1="${n(h * 0.52)}" x2="${n(w * 0.5)}" y2="${n(h * 0.52 + s)}" ${stroke} />`,
      );
    }
  } else if (type === "kitchen") {
    const run = Math.min(h * 0.3, 20);
    parts.push(
      `<rect x="0" y="${n(h - run)}" width="${n(w)}" height="${n(run)}" ${stroke} />`,
      `<circle cx="${n(w * 0.3)}" cy="${n(h - run / 2)}" r="${n(Math.min(run * 0.28, 6))}" ${stroke} />`,
      `<rect x="${n(w * 0.55)}" y="${n(h - run * 0.85)}" width="${n(Math.min(w * 0.35, run * 2))}" height="${n(run * 0.7)}" ${stroke} />`,
    );
  } else if (type === "bedroom") {
    const bw = Math.min(w * 0.55, 44);
    const bh = Math.min(h * 0.5, 56);
    parts.push(
      `<rect x="${n((w - bw) / 2)}" y="${n(h * 0.16)}" width="${n(bw)}" height="${n(bh)}" rx="1.5" ${stroke} />`,
      `<line x1="${n((w - bw) / 2)}" y1="${n(h * 0.16 + bh * 0.22)}" x2="${n((w + bw) / 2)}" y2="${n(h * 0.16 + bh * 0.22)}" ${stroke} />`,
      `<line x1="${n((w - bw) / 2)}" y1="${n(h * 0.16 + bh * 0.22)}" x2="${n((w - bw) / 2)}" y2="${n(h * 0.16 + bh)}" ${stroke} />`,
      `<line x1="${n((w + bw) / 2)}" y1="${n(h * 0.16 + bh * 0.22)}" x2="${n((w + bw) / 2)}" y2="${n(h * 0.16 + bh)}" ${stroke} />`,
    );
  } else if (type === "parlour" || type === "living_room") {
    parts.push(
      `<rect x="${n(w * 0.14)}" y="${n(h * 0.14)}" width="${n(Math.min(w * 0.42, 52))}" height="${n(Math.min(h * 0.22, 20))}" rx="2" ${stroke} />`,
      `<rect x="${n(w * 0.14)}" y="${n(h * 0.62)}" width="${n(Math.min(w * 0.34, 40))}" height="${n(Math.min(h * 0.2, 18))}" rx="2" ${stroke} />`,
      `<rect x="${n(w * 0.74)}" y="${n(h * 0.3)}" width="3" height="${n(Math.min(h * 0.3, 28))}" ${stroke} />`,
    );
  } else if (type === "dining") {
    const tw = Math.min(w * 0.5, 44);
    const th = Math.min(h * 0.34, 26);
    parts.push(
      `<rect x="${n((w - tw) / 2)}" y="${n(h * 0.3)}" width="${n(tw)}" height="${n(th)}" rx="2" ${stroke} />`,
    );
  } else if (type === "store") {
    parts.push(
      `<line x1="0" y1="${n(h * 0.3)}" x2="${n(w)}" y2="${n(h * 0.3)}" ${stroke} />`,
      `<line x1="0" y1="${n(h * 0.6)}" x2="${n(w)}" y2="${n(h * 0.6)}" ${stroke} />`,
    );
  }
  return parts.join("");
}

export function planSvg(
  geometry: PlanGeometry,
  options: PlanDrawingOptions,
): string {
  const scale = PX_PER_M;
  const planW = options.widthM * scale;
  const planH = options.depthM * scale;
  const margin = { left: 64, top: 48, right: 54, bottom: 104 };
  const sheetW = planW + margin.left + margin.right;
  const sheetH = planH + margin.top + margin.bottom;
  const ox = margin.left;
  const oy = margin.top;
  const px = (m: number) => ox + m * scale;
  const py = (m: number) => oy + m * scale;

  const rooms: string[] = [];
  const fixturesLayer: string[] = [];
  const doors: string[] = [];
  const windows: string[] = [];

  // Doors follow the access rules, not the longest shared wall: wet rooms open
  // onto circulation, bedrooms onto the lobby, the entrance into the living
  // room. See ./circulation for the rules themselves.
  const schedule = doorSchedule(geometry.placed);

  for (const placed of geometry.placed) {
    const { room } = placed;
    const roomIndex = geometry.placed.indexOf(placed);
    const scheduled = doorsForRoom(schedule, roomIndex).map(
      (door) => door.other,
    );
    const left = px(placed.x);
    const top = py(placed.y);
    const right = px(placed.x + placed.w);
    const bottom = py(placed.y + placed.h);
    // Each room is cut out of the poché, leaving the wall bands behind. The
    // outer edge keeps the thicker external wall.
    const insetLeft = placed.x < 0.01 ? WALL / 2 : PARTITION / 2;
    const insetTop = placed.y < 0.01 ? WALL / 2 : PARTITION / 2;
    const insetRight =
      Math.abs(placed.x + placed.w - options.widthM) < 0.01
        ? WALL / 2
        : PARTITION / 2;
    const insetBottom =
      Math.abs(placed.y + placed.h - options.depthM) < 0.01
        ? WALL / 2
        : PARTITION / 2;
    const fx = px(placed.x + insetLeft);
    const fy = py(placed.y + insetTop);
    const fw = Math.max(3, px(placed.x + placed.w - insetRight) - fx);
    const fh = Math.max(3, py(placed.y + placed.h - insetBottom) - fy);

    rooms.push(
      `<rect x="${n(fx)}" y="${n(fy)}" width="${n(fw)}" height="${n(fh)}" fill="#ffffff" />`,
    );
    fixturesLayer.push(
      `<g transform="translate(${n(fx)} ${n(fy)})">${fixtures(placed, fw, fh)}</g>`,
    );

    const label = esc(room.name);
    const fit = Math.min(fw / Math.max(label.length, 6), fh / 3);
    const nameSize = Math.max(7, Math.min(10.5, fit * 1.5));
    const showDims = fw > 62 && fh > 46;
    rooms.push(
      `<text x="${n(fx + fw / 2)}" y="${n(fy + fh / 2 - (showDims ? 8 : 0) + nameSize / 3)}" text-anchor="middle" font-family="${FONT}" font-size="${n(nameSize)}" font-weight="600" fill="${INK}">${label}</text>`,
    );
    if (showDims) {
      rooms.push(
        `<text x="${n(fx + fw / 2)}" y="${n(fy + fh / 2 + 4)}" text-anchor="middle" font-family="${FONT}" font-size="7.5" fill="${MUTED}">${room.lengthM.toFixed(2)} × ${room.widthM.toFixed(2)} m</text>`,
        `<text x="${n(fx + fw / 2)}" y="${n(fy + fh / 2 + 14)}" text-anchor="middle" font-family="${FONT}" font-size="7.5" fill="${MUTED}">${room.areaM2.toFixed(1)} m²</text>`,
      );
    }

    // A door on the longest wall this room shares with another room.
    const shared: {
      side: "top" | "bottom" | "left" | "right";
      from: number;
      to: number;
      /** Index of the room on the other side of this wall. */
      neighbour: number;
    }[] = [];
    for (const other of geometry.placed) {
      if (other === placed) continue;
      const neighbour = geometry.placed.indexOf(other);
      if (Math.abs(other.y + other.h - placed.y) < 0.01) {
        const from = Math.max(placed.x, other.x);
        const to = Math.min(placed.x + placed.w, other.x + other.w);
        if (to - from > 0.7) shared.push({ side: "top", from, to, neighbour });
      }
      if (Math.abs(other.y - (placed.y + placed.h)) < 0.01) {
        const from = Math.max(placed.x, other.x);
        const to = Math.min(placed.x + placed.w, other.x + other.w);
        if (to - from > 0.7) shared.push({ side: "bottom", from, to, neighbour });
      }
      if (Math.abs(other.x + other.w - placed.x) < 0.01) {
        const from = Math.max(placed.y, other.y);
        const to = Math.min(placed.y + placed.h, other.y + other.h);
        if (to - from > 0.7) shared.push({ side: "left", from, to, neighbour });
      }
      if (Math.abs(other.x - (placed.x + placed.w)) < 0.01) {
        const from = Math.max(placed.y, other.y);
        const to = Math.min(placed.y + placed.h, other.y + other.h);
        if (to - from > 0.7) shared.push({ side: "right", from, to, neighbour });
      }
    }
    // A wall shared with a room the access rules join to this one wins; only
    // when no such wall exists does the longest shared wall stand in, so a room
    // is never left sealed.
    const scheduledShared = shared.filter((edge) =>
      scheduled.includes(edge.neighbour),
    );
    const candidates = scheduledShared.length > 0 ? scheduledShared : shared;
    candidates.sort((a, b) => b.to - b.from - (a.to - a.from));
    const doorOn = candidates[0];
    if (doorOn) {
      const leafM =
        room.spaceType === "bathroom" || room.spaceType === "toilet"
          ? 0.75
          : 0.9;
      const leaf = leafM * scale;
      const span = (doorOn.to - doorOn.from) * scale;
      const along = (span - leaf) / 2;
      if (doorOn.side === "top" || doorOn.side === "bottom") {
        const x0 = px(doorOn.from) + along;
        const yLine =
          doorOn.side === "top" ? py(placed.y) : py(placed.y + placed.h);
        doors.push(
          `<rect x="${n(x0)}" y="${n(yLine - 2)}" width="${n(leaf)}" height="4" fill="#ffffff" />`,
          `<path d="M ${n(x0)} ${n(yLine)} L ${n(x0)} ${n(doorOn.side === "top" ? yLine + leaf : yLine - leaf)}" stroke="${INK}" stroke-width="1" />`,
          `<path d="M ${n(x0)} ${n(doorOn.side === "top" ? yLine + leaf : yLine - leaf)} A ${n(leaf)} ${n(leaf)} 0 0 ${doorOn.side === "top" ? 0 : 1} ${n(x0 + leaf)} ${n(yLine)}" fill="none" stroke="${INK}" stroke-width="0.7" stroke-dasharray="2 2" />`,
        );
      } else {
        const y0 = py(doorOn.from) + along;
        const xLine =
          doorOn.side === "left" ? px(placed.x) : px(placed.x + placed.w);
        doors.push(
          `<rect x="${n(xLine - 2)}" y="${n(y0)}" width="4" height="${n(leaf)}" fill="#ffffff" />`,
          `<path d="M ${n(xLine)} ${n(y0)} L ${n(doorOn.side === "left" ? xLine + leaf : xLine - leaf)} ${n(y0)}" stroke="${INK}" stroke-width="1" />`,
          `<path d="M ${n(doorOn.side === "left" ? xLine + leaf : xLine - leaf)} ${n(y0)} A ${n(leaf)} ${n(leaf)} 0 0 ${doorOn.side === "left" ? 1 : 0} ${n(xLine)} ${n(y0 + leaf)}" fill="none" stroke="${INK}" stroke-width="0.7" stroke-dasharray="2 2" />`,
        );
      }
    }

    // A window on the longest external edge, if the room has one.
    const edge = exteriorEdges(placed, options.widthM, options.depthM)[0];
    if (
      edge && !WET.has(room.spaceType)
        ? edge.length > 1.2
        : edge && edge.length > 0.9
    ) {
      const spanM = Math.min(1.8, edge.length * 0.55);
      if (edge.side === "top" || edge.side === "bottom") {
        const x0 = px(placed.x + (placed.w - spanM) / 2);
        const yLine =
          edge.side === "top" ? py(placed.y) : py(placed.y + placed.h);
        windows.push(
          `<rect x="${n(x0)}" y="${n(yLine - WALL * scale * 0.5)}" width="${n(spanM * scale)}" height="${n(WALL * scale)}" fill="#ffffff" />`,
          `<line x1="${n(x0)}" y1="${n(yLine - 2)}" x2="${n(x0 + spanM * scale)}" y2="${n(yLine - 2)}" stroke="${INK}" stroke-width="1" />`,
          `<line x1="${n(x0)}" y1="${n(yLine + 2)}" x2="${n(x0 + spanM * scale)}" y2="${n(yLine + 2)}" stroke="${INK}" stroke-width="1" />`,
        );
      } else {
        const y0 = py(placed.y + (placed.h - spanM) / 2);
        const xLine =
          edge.side === "left" ? px(placed.x) : px(placed.x + placed.w);
        windows.push(
          `<rect x="${n(xLine - WALL * scale * 0.5)}" y="${n(y0)}" width="${n(WALL * scale)}" height="${n(spanM * scale)}" fill="#ffffff" />`,
          `<line x1="${n(xLine - 2)}" y1="${n(y0)}" x2="${n(xLine - 2)}" y2="${n(y0 + spanM * scale)}" stroke="${INK}" stroke-width="1" />`,
          `<line x1="${n(xLine + 2)}" y1="${n(y0)}" x2="${n(xLine + 2)}" y2="${n(y0 + spanM * scale)}" stroke="${INK}" stroke-width="1" />`,
        );
      }
    }
  }

  const dimLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    label: string,
    vertical: boolean,
  ) => `<g stroke="${INK}" stroke-width="0.6" fill="none">
    <line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" />
    <line x1="${n(x1 - 3)}" y1="${n(y1 - 3)}" x2="${n(x1 + 3)}" y2="${n(y1 + 3)}" />
    <line x1="${n(x2 - 3)}" y1="${n(y2 - 3)}" x2="${n(x2 + 3)}" y2="${n(y2 + 3)}" />
  </g>
  <text ${
    vertical
      ? `x="${n(x1 - 8)}" y="${n((y1 + y2) / 2)}" transform="rotate(-90 ${n(x1 - 8)} ${n((y1 + y2) / 2)})"`
      : `x="${n((x1 + x2) / 2)}" y="${n(y1 + 14)}"`
  } text-anchor="middle" font-family="${FONT}" font-size="9" fill="${INK}">${label}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(sheetW)} ${n(sheetH)}" width="100%" role="img" aria-label="${esc(options.title)} floor plan, ${options.widthM.toFixed(2)} by ${options.depthM.toFixed(2)} metres">
  <rect x="0" y="0" width="${n(sheetW)}" height="${n(sheetH)}" fill="#f8fafc" />
  <rect x="${n(ox)}" y="${n(oy)}" width="${n(planW)}" height="${n(planH)}" fill="${WALL_FILL}" />
  <g>${rooms.join("")}</g>
  <g>${fixturesLayer.join("")}</g>
  <g>${doors.join("")}</g>
  <g>${windows.join("")}</g>
  <rect x="${n(ox)}" y="${n(oy)}" width="${n(planW)}" height="${n(planH)}" fill="none" stroke="${INK}" stroke-width="1.6" />
  ${dimLine(ox, oy + planH + 26, ox + planW, oy + planH + 26, `${options.widthM.toFixed(2)} m`, false)}
  ${dimLine(ox - 28, oy, ox - 28, oy + planH, `${options.depthM.toFixed(2)} m`, true)}
  <g transform="translate(${n(sheetW - 30)} ${n(oy + 4)})">
    <circle cx="0" cy="0" r="11" fill="#ffffff" stroke="${INK}" stroke-width="0.8" />
    <path d="M 0 -8 L 3.5 4 L 0 1.5 L -3.5 4 Z" fill="${INK}" />
    <text x="0" y="21" text-anchor="middle" font-family="${FONT}" font-size="8" font-weight="600" fill="${INK}">N</text>
  </g>
  <g transform="translate(${n(ox)} ${n(sheetH - 66)})" font-family="${FONT}">
    <line x1="0" y1="0" x2="${n(2 * scale)}" y2="0" stroke="${INK}" stroke-width="1.4" />
    <line x1="0" y1="-4" x2="0" y2="4" stroke="${INK}" stroke-width="1" />
    <line x1="${n(scale)}" y1="-2.5" x2="${n(scale)}" y2="2.5" stroke="${INK}" stroke-width="1" />
    <line x1="${n(2 * scale)}" y1="-4" x2="${n(2 * scale)}" y2="4" stroke="${INK}" stroke-width="1" />
    <text x="${n(2 * scale + 8)}" y="3" font-size="8" fill="${MUTED}">0 — 2 m</text>
    <text x="0" y="28" font-size="11.5" font-weight="700" fill="${INK}">${esc(options.title)}</text>
    <text x="0" y="42" font-size="8.5" fill="${MUTED}">${esc(options.subtitle)} · ${options.totalAreaM2.toFixed(1)} m² gross · 225 mm external walls · scale 1:100 at A3</text>
  </g>
</svg>`;
}
