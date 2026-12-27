/**
 * A floor plan, drawn the way a draughtsman draws one.
 *
 * The rooms come from the layout, the doors from the access rules, and this
 * file is only the hand: walls are poched (solid, 150 mm), door leaves swing on
 * an arc into the room they serve, windows are glazed in the external wall, wet
 * rooms carry their fittings, a staircase shows its treads and direction, and
 * circulation is hatched so a lobby reads as a passage rather than a room. The
 * drawing is finished with overall dimensions, a north point, a scale and a
 * title block, because that is what makes a sheet readable on site. A house
 * of two storeys is drawn as two plans side by side on one sheet, the stair
 * well shown open on the floor above; porches and balconies are drawn open,
 * with posts, and bay windows as splayed glazed projections.
 *
 * Nothing here decides anything: it renders the geometry and the door schedule
 * it is given, so a plan a visitor edits is drawn by the same hand as a
 * published one.
 */

import { doorSchedule, doorsForRoom, type DoorKind } from "./circulation";
import type { PlanBay, PlanGeometry, PlacedRoom } from "./layout";
import { externalSegments, isOpenSpace } from "./plan-walls";
import { wallLengthMm, type PresetWall } from "./partition-walls";
import { wallDoorSymbol } from "./preset-marks";

export interface PlanDrawingOptions {
  title: string;
  subtitle: string;
  widthM: number;
  depthM: number;
  totalAreaM2: number;
  /**
   * Units printed on the drawing. Geometry is metres either way; an imperial
   * reader gets feet and square feet on the dimension lines and room tags.
   */
  units?: "metric" | "imperial";
  /**
   * Walls drawn by hand in the studio. They are part of the drawing like any
   * other wall: poched, with their own doors and windows cut through them, so
   * a printed sheet shows the screen the draughtsman drew and not only the
   * rooms the schedule implies.
   */
  walls?: PresetWall[];
  /**
   * Doors, windows and plain openings exactly where they were placed, one list
   * per entry of `geometry.placed` (same index). A studio drawing passes this so
   * the sheet shows the openings the user hung, at their offsets and widths,
   * instead of the doors and windows a published plan infers from its room
   * schedule. Absent means infer them, as the plans page always has.
   */
  openings?: (DrawnOpening[] | undefined)[];
}

/** One opening on one wall of a placed room, in the studio's own convention. */
export interface DrawnOpening {
  category: "door" | "window" | "opening";
  /** North/south walls run west to east, east/west walls north to south. */
  wall: "north" | "east" | "south" | "west";
  /** Near edge, metres from the wall's start corner. */
  offsetM: number;
  widthM: number;
  hinge?: "start" | "end";
  swing?: "in" | "out";
  style?: string;
}

type Pt = { x: number; y: number };

/** The wall line an opening sits on: its start corner, its run and the way in. */
export function drawnOpeningFrame(
  room: Pick<PlacedRoom, "x" | "y" | "w" | "h">,
  wall: DrawnOpening["wall"],
): { start: Pt; along: Pt; inward: Pt } {
  switch (wall) {
    case "north":
      return { start: { x: room.x, y: room.y }, along: { x: 1, y: 0 }, inward: { x: 0, y: 1 } };
    case "south":
      return { start: { x: room.x, y: room.y + room.h }, along: { x: 1, y: 0 }, inward: { x: 0, y: -1 } };
    case "west":
      return { start: { x: room.x, y: room.y }, along: { x: 0, y: 1 }, inward: { x: 1, y: 0 } };
    case "east":
      return { start: { x: room.x + room.w, y: room.y }, along: { x: 0, y: 1 }, inward: { x: -1, y: 0 } };
  }
}

/**
 * The marks for one drawn opening, in the preset drawing's own hand: the wall is
 * cut clean through, a door gets its leaf and swing, a window its glazing lines,
 * a plain opening a dashed threshold. Pure, so tests can check the geometry.
 */
export function drawnOpeningMarks(
  room: Pick<PlacedRoom, "x" | "y" | "w" | "h">,
  opening: DrawnOpening,
  px: (p: Pt) => { x: number; y: number },
  scale: number,
  wallPx: number,
): string[] {
  const { start, along, inward } = drawnOpeningFrame(room, opening.wall);
  const wallLen = opening.wall === "north" || opening.wall === "south" ? room.w : room.h;
  const width = Math.max(0.1, Math.min(opening.widthM, wallLen));
  const offset = Math.max(0, Math.min(opening.offsetM, wallLen - width));
  const at = (m: number, side = 0): Pt => ({
    x: start.x + along.x * m + inward.x * side,
    y: start.y + along.y * m + inward.y * side,
  });
  const a = at(offset);
  const b = at(offset + width);
  const A = px(a);
  const B = px(b);
  const out: string[] = [
    `<line data-drawn-opening="${opening.category}" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="#ffffff" stroke-width="${n(wallPx + 1.2)}" />`,
  ];
  const sideM = (wallPx / scale) / 4;
  if (opening.category === "window") {
    const frameless = opening.style === "frameless" || opening.style === "frameless_tall" || opening.style === "fixed";
    const glassOffsets = frameless ? [-sideM / 1.5, sideM / 1.5] : [-sideM, sideM];
    if (!frameless)
      out.push(`<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="${INK}" stroke-width="1" />`);
    for (const side of glassOffsets) {
      const p = px(at(offset, side));
      const q = px(at(offset + width, side));
      out.push(`<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="${frameless ? INK : HAIR}" stroke-width="${frameless ? 0.8 : 0.9}" />`);
    }
    return out;
  }
  if (opening.category === "opening" || opening.style === "archway") {
    out.push(`<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="${HAIR}" stroke-width="1" stroke-dasharray="3 3" />`);
    return out;
  }
  const dir = opening.swing === "out" ? -1 : 1;
  const leaf = (hingeM: number, towardM: number, leafW: number) => {
    const h = at(hingeM);
    const tip = at(hingeM, dir * leafW);
    const far = at(towardM);
    const H = px(h);
    const T = px(tip);
    const F = px(far);
    // Screen y runs down, so a positive cross product is a clockwise turn.
    const v1 = { x: T.x - H.x, y: T.y - H.y };
    const v2 = { x: F.x - H.x, y: F.y - H.y };
    const sweep = v1.x * v2.y - v1.y * v2.x > 0 ? 1 : 0;
    const r = n(leafW * scale);
    return [
      `<line x1="${H.x}" y1="${H.y}" x2="${T.x}" y2="${T.y}" stroke="${INK}" stroke-width="1.3" />`,
      `<path d="M ${T.x} ${T.y} A ${r} ${r} 0 0 ${sweep} ${F.x} ${F.y}" fill="none" stroke="${HAIR}" stroke-width="1" />`,
    ];
  };
  if (opening.style === "sliding" || opening.style === "pocket") {
    for (const [from, to, side] of [
      [offset, offset + width * 0.55, -sideM / 1.5],
      [offset + width * 0.45, offset + width, sideM / 1.5],
    ] as const) {
      const p = px(at(from, side));
      const q = px(at(to, side));
      out.push(`<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="${INK}" stroke-width="1.3" />`);
    }
    return out;
  }
  if (opening.style === "double" || opening.style === "bifold") {
    const halfW = width / 2;
    out.push(...leaf(offset, offset + halfW, halfW), ...leaf(offset + width, offset + halfW, halfW));
    return out;
  }
  const hingeAtEnd = opening.hinge === "end";
  out.push(
    ...(hingeAtEnd
      ? leaf(offset + width, offset, width)
      : leaf(offset, offset + width, width)),
  );
  return out;
}

const FT_PER_M = 1 / 0.3048;
const FT2_PER_M2 = FT_PER_M * FT_PER_M;
function lenLabel(m: number, units: "metric" | "imperial" = "metric"): string {
  return units === "imperial"
    ? `${(m * FT_PER_M).toFixed(1)} ft`
    : `${m.toFixed(2)} m`;
}
function areaLabel(
  m2: number,
  units: "metric" | "imperial" = "metric",
  digits = 1,
): string {
  return units === "imperial"
    ? `${Math.round(m2 * FT2_PER_M2)} ft²`
    : `${m2.toFixed(digits)} m²`;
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

/** The shared boundary between two placed rooms, in metres. */
function sharedEdge(a: PlacedRoom, b: PlacedRoom) {
  if ((a.floor ?? 0) !== (b.floor ?? 0)) return null;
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
    out.push(
      box(
        w * 0.62,
        h * 0.1,
        Math.min(w * 0.26, 0.9),
        Math.min(h * 0.3, 0.6),
        2,
      ),
    );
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
function hatch(
  px: number,
  py: number,
  room: PlacedRoom,
  s: number,
  id: string,
): string {
  return `<rect x="${px}" y="${py}" width="${n(room.w * s)}" height="${n(room.h * s)}" fill="url(#${id})" />`;
}

const FLOOR_TITLES = [
  "GROUND FLOOR PLAN",
  "FIRST FLOOR PLAN",
  "SECOND FLOOR PLAN",
];

/** A splayed bay: the cheeks at 45 degrees, glazed on all three faces. */
function bayPath(bay: PlanBay): Array<[number, number]> {
  const { x, y, w, depth: d } = bay;
  if (bay.shape === "bow") {
    // A circular arc through both ends that rises by the depth at its middle.
    const r = (w * w) / (8 * d) + d / 2;
    const half = Math.asin(Math.min(1, w / (2 * r)));
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= 12; i += 1) {
      const angle = -half + (2 * half * i) / 12;
      const along = w / 2 + r * Math.sin(angle);
      const out = Math.max(0, r * Math.cos(angle) - (r - d));
      switch (bay.side) {
        case "front":
          pts.push([x + along, y + out]);
          break;
        case "rear":
          pts.push([x + along, y - out]);
          break;
        case "right":
          pts.push([x + out, y + along]);
          break;
        default:
          pts.push([x - out, y + along]);
      }
    }
    return pts;
  }
  switch (bay.side) {
    case "front":
      return [
        [x, y],
        [x + d, y + d],
        [x + w - d, y + d],
        [x + w, y],
      ];
    case "rear":
      return [
        [x, y],
        [x + d, y - d],
        [x + w - d, y - d],
        [x + w, y],
      ];
    case "right":
      return [
        [x, y],
        [x + d, y + d],
        [x + d, y + w - d],
        [x, y + w],
      ];
    default:
      return [
        [x, y],
        [x - d, y + d],
        [x - d, y + w - d],
        [x, y + w],
      ];
  }
}

export function planSvg(
  geometry: PlanGeometry,
  options: PlanDrawingOptions,
): string {
  // The drawing is sized from the geometry itself, bays included, so a plan
  // with push-outs is never clipped by a footprint stated elsewhere.
  const W = geometry.lengthM || options.widthM;
  const D = geometry.widthM || options.depthM;
  const floors = [
    ...new Set(geometry.placed.map((room) => room.floor ?? 0)),
  ].sort((a, b) => a - b);
  const panels = Math.max(1, floors.length);
  const GAP = panels > 1 ? 3.2 : 0;
  const M = 54;
  const TB = 74;
  const HEAD = 30;
  const totalW = W * panels + GAP * (panels - 1);
  const scale = Math.min((panels > 1 ? 1180 : 760) / totalW, 560 / D);
  const pxW = totalW * scale;
  const pxD = D * scale;
  // Wide enough for the title block even when the building is narrow.
  const svgW = Math.max(420, Math.round(pxW + M * 2));
  const svgH = Math.round(pxD + M * 2 + TB + HEAD + (svgW < 560 ? 34 : 0));
  const t = WALL * scale;
  const half = WALL / 2;
  const schedule = doorSchedule(geometry.placed);
  const parts: string[] = [];

  floors.forEach((floor, panel) => {
    const ox = M + panel * (W + GAP) * scale;
    const oy = M + HEAD;
    const x = (m: number) => n(ox + m * scale);
    const y = (m: number) => n(oy + m * scale);
    const onFloor = geometry.placed
      .map((room, index) => ({ room, index }))
      .filter(({ room }) => (room.floor ?? 0) === floor);
    const enclosed = onFloor.filter(
      ({ room }) => !isOpenSpace(room.room.spaceType),
    );
    const open = onFloor.filter(({ room }) => isOpenSpace(room.room.spaceType));
    const bays = (geometry.bays ?? []).filter((bay) => bay.floor === floor);
    const voids = (geometry.voids ?? []).filter((v) => v.floor === floor);

    parts.push(
      `<text x="${n(ox)}" y="${n(oy - 30)}" font-family="${FONT}" font-size="11" font-weight="700" letter-spacing="1" fill="${INK}">${FLOOR_TITLES[floor] ?? `FLOOR ${floor}`}</text>`,
    );

    // ---- Walls drawn by hand: poched, their openings cut through them.
    const handWalls = (options.walls ?? []).filter(
      (wall) => (wall.floor ?? 0) === floor,
    );
    for (const wall of handWalls) {
      const thickness = (wall.thicknessMm ?? 115) / 1000;
      const length = wallLengthMm(wall) / 1000;
      const ux = length ? (wall.x2 - wall.x1) / length : 0;
      const uy = length ? (wall.y2 - wall.y1) / length : 0;
      const at = (m: number) => ({
        x: wall.x1 + ux * m,
        y: wall.y1 + uy * m,
      });
      const drawn = `stroke="${INK}" stroke-width="${n(thickness * scale)}" stroke-linecap="butt"`;
      parts.push(
        `<line x1="${x(wall.x1)}" y1="${y(wall.y1)}" x2="${x(wall.x2)}" y2="${y(wall.y2)}" ${drawn} />`,
      );
      for (const opening of wall.openings ?? []) {
        const from = at(opening.offsetMm / 1000);
        const to = at((opening.offsetMm + opening.widthMm) / 1000);
        // Cut the hole, then draw what fills it: a swing for a door, glazing
        // for a window, a clean gap for an opening.
        parts.push(
          `<line x1="${x(from.x)}" y1="${y(from.y)}" x2="${x(to.x)}" y2="${y(to.y)}" stroke="#ffffff" stroke-width="${n(thickness * scale + 1.2)}" />`,
        );
        if (opening.category === "window") {
          for (const offset of [-0.25, 0.25]) {
            const nx = -uy * thickness * offset;
            const ny = ux * thickness * offset;
            parts.push(
              `<line x1="${x(from.x + nx)}" y1="${y(from.y + ny)}" x2="${x(to.x + nx)}" y2="${y(to.y + ny)}" stroke="${INK}" stroke-width="1" />`,
            );
          }
        } else if (opening.category === "door") {
          const door = wallDoorSymbol(
            { x: wall.x1, y: wall.y1 },
            { x: ux, y: uy },
            opening,
          );
          const r = (opening.widthMm / 1000) * scale;
          parts.push(
            `<line x1="${x(door.hinge.x)}" y1="${y(door.hinge.y)}" x2="${x(door.tip.x)}" y2="${y(door.tip.y)}" stroke="${INK}" stroke-width="1.4" />`,
            `<path d="M ${x(door.tip.x)} ${y(door.tip.y)} A ${n(r)} ${n(r)} 0 0 ${door.sweep} ${x(door.far.x)} ${y(door.far.y)}" fill="none" stroke="${INK}" stroke-width="0.9" />`,
          );
        }
      }
    }

    // ---- Open porches, verandas and balconies: floor, columns, no walls.
    for (const { room } of open) {
      parts.push(
        `<rect x="${x(room.x)}" y="${y(room.y)}" width="${n(room.w * scale)}" height="${n(room.h * scale)}" fill="#f9fafb" stroke="${INK}" stroke-width="1.2" stroke-dasharray="5 4" />`,
      );
      const post = Math.max(4, 0.25 * scale);
      for (const [px, py] of [
        [room.x, room.y],
        [room.x + room.w, room.y],
        [room.x, room.y + room.h],
        [room.x + room.w, room.y + room.h],
      ]) {
        const inside = enclosed.some(
          ({ room: r }) =>
            px > r.x - 0.05 &&
            px < r.x + r.w + 0.05 &&
            py > r.y - 0.05 &&
            py < r.y + r.h + 0.05,
        );
        if (!inside)
          parts.push(
            `<rect x="${n(x(px) - post / 2)}" y="${n(y(py) - post / 2)}" width="${n(post)}" height="${n(post)}" fill="${INK}" />`,
          );
      }
    }

    // ---- Walls: fill every enclosed cell solid, then cut the interiors.
    parts.push(
      enclosed
        .map(
          ({ room }) =>
            `<rect x="${x(room.x - half)}" y="${y(room.y - half)}" width="${n((room.w + WALL) * scale)}" height="${n((room.h + WALL) * scale)}" fill="${INK}" />`,
        )
        .join(""),
      enclosed
        .map(
          ({ room }) =>
            `<rect x="${x(room.x + half)}" y="${y(room.y + half)}" width="${n((room.w - WALL) * scale)}" height="${n((room.h - WALL) * scale)}" fill="#ffffff" />`,
        )
        .join(""),
    );

    // ---- Bays: the wall opens into a splayed, glazed projection.
    for (const bay of bays) {
      const pts = bayPath(bay);
      const d = pts
        .map(([px, py], i) => `${i ? "L" : "M"} ${x(px)} ${y(py)}`)
        .join(" ");
      parts.push(
        `<path d="${d} Z" fill="#ffffff" stroke="none" />`,
        `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${n(t * 0.6)}" />`,
        `<path d="${d}" fill="none" stroke="#ffffff" stroke-width="${n(t * 0.2)}" />`,
      );
      // Cut the room wall where the bay opens from it.
      const p0 = pts[0];
      const p3 = pts[pts.length - 1];
      if (bay.side === "front" || bay.side === "rear")
        parts.push(
          `<rect x="${n(x(p0[0]) + t * 0.3)}" y="${n(y(p0[1]) - t / 2 - 1)}" width="${n((p3[0] - p0[0]) * scale - t * 0.6)}" height="${n(t + 2)}" fill="#ffffff" />`,
        );
      else
        parts.push(
          `<rect x="${n(x(p0[0]) - t / 2 - 1)}" y="${n(y(p0[1]) + t * 0.3)}" width="${n(t + 2)}" height="${n((p3[1] - p0[1]) * scale - t * 0.6)}" fill="#ffffff" />`,
        );
    }

    // ---- Circulation floors.
    for (const { room, index } of enclosed)
      if (isCirculation(room.room.spaceType))
        parts.push(
          hatch(x(room.x), y(room.y), room, scale, `circ-${index % 2}`),
        );

    // ---- The stair well, open from the floor above.
    for (const v of voids) {
      parts.push(
        `<rect x="${x(v.x)}" y="${y(v.y)}" width="${n(v.w * scale)}" height="${n(v.h * scale)}" fill="#ffffff" stroke="${INK}" stroke-width="1.4" />`,
        `<line x1="${x(v.x)}" y1="${y(v.y)}" x2="${x(v.x + v.w)}" y2="${y(v.y + v.h)}" stroke="${HAIR}" stroke-width="1" />`,
        `<line x1="${x(v.x + v.w)}" y1="${y(v.y)}" x2="${x(v.x)}" y2="${y(v.y + v.h)}" stroke="${HAIR}" stroke-width="1" />`,
        `<text x="${x(v.x + v.w / 2)}" y="${n(y(v.y + v.h / 2) - 6)}" text-anchor="middle" font-family="${FONT}" font-size="8" font-weight="600" fill="${INK}">${esc(v.label.toUpperCase())} DOWN</text>`,
      );
    }

    // ---- Openings exactly as they were placed (a studio drawing).
    if (options.openings) {
      const px = (p: Pt) => ({ x: x(p.x), y: y(p.y) });
      for (const { room, index } of onFloor) {
        if (isOpenSpace(room.room.spaceType)) continue;
        for (const opening of options.openings[index] ?? [])
          parts.push(...drawnOpeningMarks(room, opening, px, scale, t));
      }
    }

    // ---- Door openings, leaves and swings, on this floor only.
    for (const pair of options.openings ? [] : schedule) {
      const a = geometry.placed[pair.a];
      const b = geometry.placed[pair.b];
      if ((a.floor ?? 0) !== floor || (b.floor ?? 0) !== floor) continue;
      const edge = sharedEdge(a, b);
      if (!edge) continue;
      const doorW = Math.min(DOOR_W[pair.kind], (edge.to - edge.from) * 0.9);
      const mid = (edge.from + edge.to) / 2;
      const from = mid - doorW / 2;
      const to = mid + doorW / 2;
      const serveB = isCirculation(a.room.spaceType)
        ? true
        : isCirculation(b.room.spaceType)
          ? false
          : b.w * b.h >= a.w * a.h;
      const swing = serveB ? b : a;
      const dir =
        edge.axis === "v"
          ? swing.x >= edge.at
            ? 1
            : -1
          : swing.y >= edge.at
            ? 1
            : -1;
      if (edge.axis === "v") {
        parts.push(
          `<rect x="${n(x(edge.at) - t / 2 - 1)}" y="${y(from)}" width="${n(t + 2)}" height="${n(doorW * scale)}" fill="#ffffff" />`,
        );
        if (pair.kind === "open") {
          parts.push(
            `<line x1="${x(edge.at)}" y1="${y(from)}" x2="${x(edge.at)}" y2="${y(to)}" stroke="${HAIR}" stroke-width="1" stroke-dasharray="3 3" />`,
          );
        } else {
          const hx = x(edge.at);
          const hy = y(from);
          parts.push(
            `<line x1="${hx}" y1="${hy}" x2="${n(hx + dir * doorW * scale)}" y2="${hy}" stroke="${INK}" stroke-width="1.3" />`,
            `<path d="M ${n(hx + dir * doorW * scale)} ${hy} A ${n(doorW * scale)} ${n(doorW * scale)} 0 0 ${dir > 0 ? 1 : 0} ${hx} ${y(to)}" fill="none" stroke="${HAIR}" stroke-width="1" />`,
          );
        }
      } else {
        parts.push(
          `<rect x="${x(from)}" y="${n(y(edge.at) - t / 2 - 1)}" width="${n(doorW * scale)}" height="${n(t + 2)}" fill="#ffffff" />`,
        );
        if (pair.kind === "open") {
          parts.push(
            `<line x1="${x(from)}" y1="${y(edge.at)}" x2="${x(to)}" y2="${y(edge.at)}" stroke="${HAIR}" stroke-width="1" stroke-dasharray="3 3" />`,
          );
        } else {
          const hx = x(from);
          const hy = y(edge.at);
          parts.push(
            `<line x1="${hx}" y1="${hy}" x2="${hx}" y2="${n(hy + dir * doorW * scale)}" stroke="${INK}" stroke-width="1.3" />`,
            `<path d="M ${hx} ${n(hy + dir * doorW * scale)} A ${n(doorW * scale)} ${n(doorW * scale)} 0 0 ${dir > 0 ? 0 : 1} ${x(to)} ${hy}" fill="none" stroke="${HAIR}" stroke-width="1" />`,
          );
        }
      }
    }

    // ---- Windows on the outside walls, never where a bay already glazes.
    for (const { room } of options.openings ? [] : enclosed) {
      const count = room.room.windows ?? 0;
      if (!count) continue;
      const edges = externalSegments(room, geometry.placed)
        .filter((edge) => edge.to - edge.from >= 1.0)
        .filter(
          (edge) =>
            !bays.some(
              (bay) =>
                bay.room === room.room.name &&
                ((edge.axis === "h" &&
                  (bay.side === "front" || bay.side === "rear") &&
                  Math.abs(bay.y - edge.at) < 0.05) ||
                  (edge.axis === "v" &&
                    (bay.side === "left" || bay.side === "right") &&
                    Math.abs(bay.x - edge.at) < 0.05)),
            ),
        )
        .sort((a, b) => b.to - b.from - (a.to - a.from));
      const perEdge = Math.min(count, edges.length);
      for (let i = 0; i < perEdge; i += 1) {
        const edge = edges[i];
        const span = edge.to - edge.from;
        const winW = Math.min(1.5, Math.max(0.6, span * 0.45));
        const centre = edge.from + span / 2;
        const from = centre - winW / 2;
        const to = centre + winW / 2;
        if (edge.axis === "v") {
          parts.push(
            `<rect x="${n(x(edge.at) - t / 2)}" y="${y(from)}" width="${n(t)}" height="${n(winW * scale)}" fill="#ffffff" />`,
            `<line x1="${x(edge.at)}" y1="${y(from)}" x2="${x(edge.at)}" y2="${y(to)}" stroke="${INK}" stroke-width="1" />`,
            `<line x1="${n(x(edge.at) - t / 4)}" y1="${y(from)}" x2="${n(x(edge.at) - t / 4)}" y2="${y(to)}" stroke="${HAIR}" stroke-width="0.9" />`,
            `<line x1="${n(x(edge.at) + t / 4)}" y1="${y(from)}" x2="${n(x(edge.at) + t / 4)}" y2="${y(to)}" stroke="${HAIR}" stroke-width="0.9" />`,
          );
        } else {
          parts.push(
            `<rect x="${x(from)}" y="${n(y(edge.at) - t / 2)}" width="${n(winW * scale)}" height="${n(t)}" fill="#ffffff" />`,
            `<line x1="${x(from)}" y1="${y(edge.at)}" x2="${x(to)}" y2="${y(edge.at)}" stroke="${INK}" stroke-width="1" />`,
            `<line x1="${x(from)}" y1="${n(y(edge.at) - t / 4)}" x2="${x(to)}" y2="${n(y(edge.at) - t / 4)}" stroke="${HAIR}" stroke-width="0.9" />`,
            `<line x1="${x(from)}" y1="${n(y(edge.at) + t / 4)}" x2="${x(to)}" y2="${n(y(edge.at) + t / 4)}" stroke="${HAIR}" stroke-width="0.9" />`,
          );
        }
      }
    }

    // ---- Fittings and stairs.
    for (const { room } of enclosed) {
      const group = `<g transform="translate(${x(room.x + half)}, ${y(room.y + half)})">`;
      if (room.room.spaceType === "staircase")
        parts.push(group + stairs(room, scale) + "</g>");
      else parts.push(group + fixtures(room, scale) + "</g>");
    }

    // ---- Room labels: name, dimensions, area.
    for (const { room } of onFloor) {
      const cx = x(room.x + room.w / 2);
      const cy = y(room.y + room.h / 2);
      const big = room.w * scale > 92 && room.h * scale > 54;
      // A name too long for a narrow room even at the smallest size is
      // written in the short form a drawing uses.
      const fits = (text: string) =>
        text.length * 0.68 * 5.5 <= room.w * scale - 6;
      const label = fits(room.room.name)
        ? room.room.name
        : room.room.name
            .replace(/Toilet & Bath/i, "WC/Bath")
            .replace(/General/i, "Gen.")
            .replace(/Wardrobe/i, "Robe")
            .replace(/Bedroom/i, "Bed");
      // Shrink a long name to fit a narrow room rather than spill over walls.
      const size = Math.max(
        5.5,
        Math.min(big ? 9.5 : 8, (room.w * scale - 6) / (label.length * 0.68)),
      );
      parts.push(
        `<text x="${cx}" y="${n(cy - (big ? 7 : 3))}" text-anchor="middle" font-family="${FONT}" font-size="${size}" font-weight="600" letter-spacing="0.4" fill="${INK}">${esc(label.toUpperCase())}</text>`,
        `<text x="${cx}" y="${n(cy + (big ? 6 : 8))}" text-anchor="middle" font-family="${FONT}" font-size="${big ? 8 : 7}" fill="${FIXTURE}">${options.units === "imperial" ? `${(room.w * FT_PER_M).toFixed(1)} × ${(room.h * FT_PER_M).toFixed(1)} ft` : `${room.w.toFixed(2)} × ${room.h.toFixed(2)} m`}</text>`,
      );
      if (big)
        parts.push(
          `<text x="${cx}" y="${n(cy + 18)}" text-anchor="middle" font-family="${FONT}" font-size="8" fill="${FIXTURE}">${areaLabel(room.room.areaM2 ?? room.w * room.h, options.units)}</text>`,
        );
    }

    // ---- Overall dimensions under each panel, depth on the first.
    const dimY = n(oy + pxD + 16);
    parts.push(
      `<line x1="${x(0)}" y1="${dimY}" x2="${x(W)}" y2="${dimY}" stroke="${HAIR}" stroke-width="1" />`,
      `<line x1="${x(0)}" y1="${n(dimY - 4)}" x2="${x(0)}" y2="${n(dimY + 4)}" stroke="${HAIR}" stroke-width="1" />`,
      `<line x1="${x(W)}" y1="${n(dimY - 4)}" x2="${x(W)}" y2="${n(dimY + 4)}" stroke="${HAIR}" stroke-width="1" />`,
      `<text x="${n((x(0) + x(W)) / 2)}" y="${n(dimY + 14)}" text-anchor="middle" font-family="${FONT}" font-size="9.5" fill="${INK}">${lenLabel(W, options.units)}</text>`,
    );
    if (panel === 0) {
      const dimX = n(ox - 26);
      parts.push(
        `<line x1="${dimX}" y1="${y(0)}" x2="${dimX}" y2="${y(D)}" stroke="${HAIR}" stroke-width="1" />`,
        `<line x1="${n(dimX - 4)}" y1="${y(0)}" x2="${n(dimX + 4)}" y2="${y(0)}" stroke="${HAIR}" stroke-width="1" />`,
        `<line x1="${n(dimX - 4)}" y1="${y(D)}" x2="${n(dimX + 4)}" y2="${y(D)}" stroke="${HAIR}" stroke-width="1" />`,
        `<text x="${n(dimX - 8)}" y="${n((y(0) + y(D)) / 2)}" text-anchor="middle" transform="rotate(-90 ${n(dimX - 8)} ${n((y(0) + y(D)) / 2)})" font-family="${FONT}" font-size="9.5" fill="${INK}">${lenLabel(D, options.units)}</text>`,
      );
    }
  });

  // ---- North point.
  const nx = n(svgW - 34);
  const ny = n(34);
  parts.push(
    `<g transform="translate(${nx}, ${ny})"><circle r="13" fill="none" stroke="${HAIR}" stroke-width="1" /><path d="M 0 -10 L 4 4 L 0 1 L -4 4 Z" fill="${INK}" /><text y="-16" text-anchor="middle" font-family="${FONT}" font-size="9" font-weight="600" fill="${INK}">N</text></g>`,
  );

  // ---- Title block.
  const tbY = n(M + HEAD + pxD + 40);
  const sheet = floors
    .map((floor) => FLOOR_TITLES[floor] ?? `FLOOR ${floor}`)
    .join(" + ");
  parts.push(
    `<line x1="${M}" y1="${tbY}" x2="${n(svgW - M)}" y2="${tbY}" stroke="${INK}" stroke-width="1" />`,
    `<text x="${M}" y="${n(tbY + 22)}" font-family="${FONT}" font-size="14" font-weight="600" fill="${INK}">${esc(options.title)}</text>`,
    `<text x="${M}" y="${n(tbY + 38)}" font-family="${FONT}" font-size="10" fill="${FIXTURE}">${esc(options.subtitle)} · Concept plan, architect to confirm</text>`,
  );
  // A narrow sheet carries the sheet details under the title, not beside it.
  const narrow = svgW < 560;
  const infoX = narrow ? M : n(svgW - M);
  const infoY = narrow ? 34 : 0;
  const anchor = narrow ? "start" : "end";
  parts.push(
    `<text x="${infoX}" y="${n(tbY + 22 + infoY)}" text-anchor="${anchor}" font-family="${FONT}" font-size="10" fill="${FIXTURE}">${sheet} · SCALE 1:100</text>`,
    `<text x="${infoX}" y="${n(tbY + 38 + infoY)}" text-anchor="${anchor}" font-family="${FONT}" font-size="10" fill="${FIXTURE}">${areaLabel(options.totalAreaM2, options.units, 2)} GROSS · ${geometry.placed.length} SPACES</text>`,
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
