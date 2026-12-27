/**
 * Geometry of the marks Plan Studio draws on the board: where an opening sits
 * on its wall, a door's leaf and swing, and a staircase's treads. Kept apart
 * from the canvas component so it can be tested and reused without rendering.
 */
import type { PresetOpening, PresetRoom } from "@/lib/plans/preset-document";
import {
  bayProjectionMm,
  isFramelessStyle,
  isProjectingStyle,
  openingStyleOf,
  panesOf,
} from "@/lib/plans/opening-styles";
import { roomRotationDeg } from "@/lib/plans/preset-document";
import { isOpenSpace } from "@/lib/plans/plan-walls";
import {
  openEdgesOf,
  postsOf as outdoorBoxesPreview,
  STEP_GOING_M,
} from "@/lib/plans/preset-shell-scene";

/** Where an opening sits on the drawing: a line along its wall, in metres. */
export function openingLine(room: PresetRoom, opening: PresetOpening) {
  const start = opening.offsetMm / 1000;
  const width = opening.widthMm / 1000;
  if (opening.wall === "north" || opening.wall === "south") {
    const y = opening.wall === "north" ? room.y : room.y + room.h;
    return { x1: room.x + start, y1: y, x2: room.x + start + width, y2: y };
  }
  const x = opening.wall === "west" ? room.x : room.x + room.w;
  return { x1: x, y1: room.y + start, x2: x, y2: room.y + start + width };
}

/**
 * A door drawn as an architect draws it: the leaf standing open at 90 degrees
 * from its hinge jamb, and the quarter circle its free edge sweeps. The hinge
 * jamb and the side it opens to are the opening's own, so flipping either on
 * the inspector flips the drawing.
 */
export function doorGeometry(room: PresetRoom, opening: PresetOpening) {
  const line = openingLine(room, opening);
  const width = opening.widthMm / 1000;
  const horizontal = opening.wall === "north" || opening.wall === "south";
  const hingeAtStart = opening.hinge !== "end";
  const hinge = hingeAtStart
    ? { x: line.x1, y: line.y1 }
    : { x: line.x2, y: line.y2 };
  const free = hingeAtStart
    ? { x: line.x2, y: line.y2 }
    : { x: line.x1, y: line.y1 };
  // Into the room is +y from a north wall, -y from a south wall, +x from a
  // west wall and -x from an east wall; a door that swings out goes the other way.
  const inward = opening.wall === "north" || opening.wall === "west" ? 1 : -1;
  const side = opening.swing === "out" ? -inward : inward;
  const leafEnd = horizontal
    ? { x: hinge.x, y: hinge.y + side * width }
    : { x: hinge.x + side * width, y: hinge.y };
  const cross =
    (free.x - hinge.x) * (leafEnd.y - hinge.y) -
    (free.y - hinge.y) * (leafEnd.x - hinge.x);
  const sweep = cross > 0 ? 1 : 0;
  const r = (value: number) => Math.round(value * 10000) / 10000;
  return {
    line,
    hinge,
    leaf: {
      x1: r(hinge.x),
      y1: r(hinge.y),
      x2: r(leafEnd.x),
      y2: r(leafEnd.y),
    },
    arc: `M ${r(free.x)} ${r(free.y)} A ${r(width)} ${r(width)} 0 0 ${sweep} ${r(leafEnd.x)} ${r(leafEnd.y)}`,
  };
}

/**
 * Tread lines for a staircase room, across its long side at the going, with a
 * divider down the middle when it is wide enough for two flights side by side.
 */
export function stairTreads(room: PresetRoom, goingM = 0.25) {
  const alongX = room.w >= room.h;
  const length = alongX ? room.w : room.h;
  const across = alongX ? room.h : room.w;
  const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const count = Math.floor(length / goingM - 1e-9);
  for (let index = 1; index <= count; index += 1) {
    const at = index * goingM;
    if (at >= length - 1e-6) break;
    lines.push(
      alongX
        ? { x1: room.x + at, y1: room.y, x2: room.x + at, y2: room.y + room.h }
        : { x1: room.x, y1: room.y + at, x2: room.x + room.w, y2: room.y + at },
    );
  }
  const divider =
    across >= 2
      ? alongX
        ? {
            x1: room.x,
            y1: room.y + room.h / 2,
            x2: room.x + room.w,
            y2: room.y + room.h / 2,
          }
        : {
            x1: room.x + room.w / 2,
            y1: room.y,
            x2: room.x + room.w / 2,
            y2: room.y + room.h,
          }
      : null;
  return { lines, divider };
}

// =========================================================
// Styled marks
//
// One function draws every door and window style as a list of plain lines and
// paths in plan metres, so the board and the exported sheet draw the same mark
// and a test can read it without rendering anything.
// =========================================================

export type MarkRole =
  | "frame"
  | "pane"
  | "glass"
  | "sash"
  | "louvre"
  | "leaf"
  | "swing"
  | "panel"
  | "pocket"
  | "jamb"
  | "head";

export type OpeningMark =
  | {
      type: "line";
      role: MarkRole;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      dashed?: boolean;
    }
  | { type: "path"; role: MarkRole; d: string; dashed?: boolean };

const rd = (value: number) => Math.round(value * 10000) / 10000;

/** Unit vectors for a wall: along it (start to end) and into its room. */
function wallFrame(opening: PresetOpening) {
  const horizontal = opening.wall === "north" || opening.wall === "south";
  const along = horizontal ? { x: 1, y: 0 } : { x: 0, y: 1 };
  const inward =
    opening.wall === "north"
      ? { x: 0, y: 1 }
      : opening.wall === "south"
        ? { x: 0, y: -1 }
        : opening.wall === "west"
          ? { x: 1, y: 0 }
          : { x: -1, y: 0 };
  return { along, inward };
}

function leafAndArc(
  hinge: { x: number; y: number },
  free: { x: number; y: number },
  normal: { x: number; y: number },
  length: number,
): OpeningMark[] {
  const leafEnd = {
    x: hinge.x + normal.x * length,
    y: hinge.y + normal.y * length,
  };
  const cross =
    (free.x - hinge.x) * (leafEnd.y - hinge.y) -
    (free.y - hinge.y) * (leafEnd.x - hinge.x);
  const sweep = cross > 0 ? 1 : 0;
  return [
    {
      type: "line",
      role: "leaf",
      x1: rd(hinge.x),
      y1: rd(hinge.y),
      x2: rd(leafEnd.x),
      y2: rd(leafEnd.y),
    },
    {
      type: "path",
      role: "swing",
      d: `M ${rd(free.x)} ${rd(free.y)} A ${rd(length)} ${rd(length)} 0 0 ${sweep} ${rd(leafEnd.x)} ${rd(leafEnd.y)}`,
    },
  ];
}

/**
 * The outline of a bay or bow as [along, out] pairs in metres, from the start
 * jamb to the end jamb. A bay: 45° cheeks and a straight front. A bow: a
 * circular arc through both jambs that rises by the projection at its middle.
 */
export function projectionOutline(
  style: "bay" | "bow",
  width: number,
  projection: number,
): Array<[number, number]> {
  if (style === "bay") {
    const p = Math.min(projection, width / 2);
    return [
      [0, 0],
      [p, p],
      [width - p, p],
      [width, 0],
    ];
  }
  const r = (width * width) / (8 * projection) + projection / 2;
  const half = Math.asin(Math.min(1, width / (2 * r)));
  const points: Array<[number, number]> = [];
  const steps = 12;
  for (let i = 0; i <= steps; i += 1) {
    const angle = -half + (2 * half * i) / steps;
    const t = width / 2 + r * Math.sin(angle);
    const out = r * Math.cos(angle) - (r - projection);
    points.push([rd(t), rd(Math.max(0, out))]);
  }
  return points;
}

/**
 * The marks for one opening in its style. Windows: the frame as two lines
 * either side of the wall line, with pane divisions, a pair of overlapping
 * sashes, a glass line or louvre blades. Doors: a hinged leaf and its swing,
 * a pair of them, a bifold's folded leaves, two sliding panels, a panel and the
 * wall cavity it slides into, or an archway's jambs and head.
 */
export function openingMarks(
  room: PresetRoom,
  opening: PresetOpening,
): OpeningMark[] {
  const line = openingLine(room, opening);
  const width = opening.widthMm / 1000;
  const { along, inward } = wallFrame(opening);
  const at = (t: number, n = 0) => ({
    x: line.x1 + along.x * t + inward.x * n,
    y: line.y1 + along.y * t + inward.y * n,
  });
  const seg = (
    role: MarkRole,
    t1: number,
    n1: number,
    t2: number,
    n2: number,
    dashed = false,
  ): OpeningMark => {
    const a = at(t1, n1);
    const b = at(t2, n2);
    return {
      type: "line",
      role,
      x1: rd(a.x),
      y1: rd(a.y),
      x2: rd(b.x),
      y2: rd(b.y),
      ...(dashed ? { dashed: true } : {}),
    };
  };
  const style = openingStyleOf(opening);
  const marks: OpeningMark[] = [];

  if (opening.category === "window" && isFramelessStyle(style)) {
    // Frameless glass: no frame either side of the wall, only the glass on
    // the wall line and short ticks where its panels butt, so it reads as one
    // clear sheet. Tall glass is drawn as a doubled glass line, the way a
    // floor-to-ceiling sheet is told apart from a window on a sill.
    const panes = panesOf(opening);
    if (style === "frameless_tall") {
      marks.push(seg("glass", 0, -0.012, width, -0.012));
      marks.push(seg("glass", 0, 0.012, width, 0.012));
    } else {
      marks.push(seg("glass", 0, 0, width, 0));
    }
    marks.push(
      seg("jamb", 0, -0.02, 0, 0.02),
      seg("jamb", width, -0.02, width, 0.02),
    );
    for (let i = 1; i < panes; i += 1) {
      const t = (width * i) / panes;
      marks.push(seg("pane", t, -0.02, t, 0.02));
    }
    return marks;
  }

  if (opening.category === "window" && isProjectingStyle(style)) {
    // Bay and bow: the wall is open between two jambs and the window stands
    // out from its outer face, glazed all round. A bay has 45° cheeks and a
    // straight front; a bow is a shallow arc of lights. Drawn as the outer
    // frame line and a glass line just inside it.
    const p = bayProjectionMm(opening) / 1000;
    marks.push(
      seg("jamb", 0, -0.03, 0, 0.03),
      seg("jamb", width, -0.03, width, 0.03),
    );
    const outline = projectionOutline(style, width, p);
    const pathOf = (inset: number) =>
      outline
        .map(([t, depth], i) => {
          const point = at(t, -Math.max(0, depth - inset));
          return `${i ? "L" : "M"} ${rd(point.x)} ${rd(point.y)}`;
        })
        .join(" ");
    marks.push({ type: "path", role: "frame", d: pathOf(0) });
    marks.push({ type: "path", role: "glass", d: pathOf(0.03) });
    // Mullions where the lights meet.
    const corners = style === "bay" ? [1, 2] : [];
    if (style === "bow") {
      const lights = panesOf(opening);
      const steps = outline.length - 1;
      for (let i = 1; i < lights; i += 1) {
        corners.push(Math.round((steps * i) / lights));
      }
    }
    for (const index of corners) {
      const [t, depth] = outline[index];
      marks.push(seg("pane", t, -depth, t, -Math.max(0, depth - 0.05)));
    }
    return marks;
  }

  if (opening.category === "window") {
    const f = 0.03;
    marks.push(seg("frame", 0, -f, width, -f), seg("frame", 0, f, width, f));
    marks.push(seg("jamb", 0, -f, 0, f), seg("jamb", width, -f, width, f));
    const panes = panesOf(opening);
    if (
      style === "casement" ||
      style === "fixed" ||
      style === "awning" ||
      style === "hopper" ||
      style === "tilt_turn" ||
      style === "pivot" ||
      style === "clerestory"
    ) {
      // Awning, hopper and tilt-and-turn read as a casement in plan: how
      // they open shows on the elevation. A pivot is marked by a tick across
      // each light at its pivot; a clerestory sits high in the wall, which a
      // plan shows by drawing its frame dashed.
      if (style === "clerestory") {
        marks.length = 0;
        marks.push(
          seg("frame", 0, -f, width, -f, true),
          seg("frame", 0, f, width, f, true),
          seg("jamb", 0, -f, 0, f),
          seg("jamb", width, -f, width, f),
        );
      }
      if (style === "pivot") {
        for (let i = 0; i < panes; i += 1) {
          const mid = (width * (i + 0.5)) / panes;
          marks.push(seg("sash", mid - 0.04, -f, mid + 0.04, f));
        }
      }
      for (let i = 1; i < panes; i += 1) {
        const t = (width * i) / panes;
        marks.push(seg("pane", t, -f, t, f));
      }
      if (style === "fixed") marks.push(seg("glass", 0, 0, width, 0));
    } else if (style === "sash") {
      // Two sashes, one in front of the other, the full width of the frame.
      marks.push(seg("sash", 0, -0.012, width, -0.012));
      marks.push(seg("sash", 0, 0.012, width, 0.012));
      for (let i = 1; i < panes; i += 1) {
        const t = (width * i) / panes;
        marks.push(seg("pane", t, -f, t, f));
      }
    } else if (style === "sliding") {
      const share = width / panes;
      for (let i = 0; i < panes; i += 1) {
        const n = i % 2 === 0 ? -0.012 : 0.012;
        const t1 = Math.max(0, share * i - share * 0.08);
        const t2 = Math.min(width, share * (i + 1) + share * 0.08);
        marks.push(seg("sash", t1, n, t2, n));
      }
    } else if (style === "louvre") {
      const blades = Math.max(2, Math.floor(width / 0.1));
      const step = width / blades;
      for (let i = 0; i < blades; i += 1) {
        const t = step * i + step * 0.15;
        marks.push(
          seg("louvre", t, -f * 0.8, Math.min(width, t + step * 0.7), f * 0.8),
        );
      }
      for (let i = 1; i < panes; i += 1) {
        const t = (width * i) / panes;
        marks.push(seg("pane", t, -f, t, f));
      }
    }
    return marks;
  }

  const sideSign = opening.swing === "out" ? -1 : 1;
  const normal = { x: inward.x * sideSign, y: inward.y * sideSign };
  const hingeAtStart = opening.hinge !== "end";
  switch (style) {
    case "double": {
      const half = width / 2;
      marks.push(...leafAndArc(at(0), at(half), normal, half));
      marks.push(...leafAndArc(at(width), at(half), normal, half));
      break;
    }
    case "bifold": {
      const panes = panesOf(opening);
      const leaf = width / panes;
      const depth = leaf * 0.7 * sideSign;
      const points = [at(0)];
      for (let i = 1; i <= panes; i += 1) {
        points.push(
          i % 2 === 1 ? at(leaf * i - leaf / 2, depth) : at(leaf * i),
        );
        if (i % 2 === 1 && i === panes) points.push(at(width));
      }
      const ordered = hingeAtStart ? points : [...points].reverse();
      marks.push({
        type: "path",
        role: "leaf",
        d: ordered
          .map(
            (point, index) =>
              `${index === 0 ? "M" : "L"} ${rd(point.x)} ${rd(point.y)}`,
          )
          .join(" "),
      });
      break;
    }
    case "sliding": {
      marks.push(seg("panel", 0, -0.025, width * 0.55, -0.025));
      marks.push(seg("panel", width * 0.45, 0.025, width, 0.025));
      marks.push(
        seg("jamb", 0, -0.05, 0, 0.05),
        seg("jamb", width, -0.05, width, 0.05),
      );
      break;
    }
    case "pocket": {
      const into = hingeAtStart ? -1 : 1;
      const base = hingeAtStart ? 0 : width;
      marks.push(seg("pocket", base, -0.04, base + into * width, -0.04, true));
      marks.push(seg("pocket", base, 0.04, base + into * width, 0.04, true));
      marks.push(
        seg(
          "pocket",
          base + into * width,
          -0.04,
          base + into * width,
          0.04,
          true,
        ),
      );
      // The panel drawn a third of the way into its pocket.
      const t1 = base + into * width * 0.3;
      const t2 = t1 - into * width;
      marks.push(seg("panel", Math.min(t1, t2), 0, Math.max(t1, t2), 0));
      break;
    }
    case "archway": {
      marks.push(
        seg("jamb", 0, -0.08, 0, 0.08),
        seg("jamb", width, -0.08, width, 0.08),
      );
      marks.push(seg("head", 0, -0.04, width, -0.04, true));
      marks.push(seg("head", 0, 0.04, width, 0.04, true));
      break;
    }
    case "single":
    default: {
      const door = doorGeometry(room, opening);
      marks.push(
        { type: "line", role: "leaf", ...door.leaf },
        { type: "path", role: "swing", d: door.arc },
      );
    }
  }
  return marks;
}

/**
 * A door on a hand-drawn wall, drawn the way the board places it: hinged at the
 * jamb the plan names, the leaf standing open on the side it swings to, and
 * the arc it sweeps back to the far jamb. Exports used to hinge every such door
 * at the start and swing it to one side whatever was chosen on the board
 * (audit 2026-12-15, item 23).
 *
 * `start` is the wall's first end, `u` its unit direction, both in metres.
 */
export function wallDoorSymbol(
  start: { x: number; y: number },
  u: { x: number; y: number },
  opening: {
    offsetMm: number;
    widthMm: number;
    hinge?: "start" | "end";
    swing?: "in" | "out";
  },
): {
  hinge: { x: number; y: number };
  tip: { x: number; y: number };
  far: { x: number; y: number };
  /** SVG arc sweep flag from tip to far jamb. */
  sweep: 0 | 1;
} {
  const leaf = opening.widthMm / 1000;
  const a = opening.offsetMm / 1000;
  const b = a + leaf;
  const point = (m: number) => ({ x: start.x + u.x * m, y: start.y + u.y * m });
  const hingeAtStart = opening.hinge !== "end";
  const side = opening.swing === "out" ? -1 : 1;
  const hinge = point(hingeAtStart ? a : b);
  const far = point(hingeAtStart ? b : a);
  // The normal the board calls "in": (-uy, ux).
  const tip = {
    x: hinge.x - u.y * leaf * side,
    y: hinge.y + u.x * leaf * side,
  };
  // Cross product of (tip - hinge) and (far - hinge) says which way the leaf
  // closes; SVG's sweep flag 1 is the positive-angle (clockwise on screen) way.
  const cross =
    (tip.x - hinge.x) * (far.y - hinge.y) -
    (tip.y - hinge.y) * (far.x - hinge.x);
  return { hinge, tip, far, sweep: cross > 0 ? 1 : 0 };
}

/**
 * What an outdoor space shows on the plan, as an architect draws it: its open
 * sides dashed (there is no wall), the posts holding up its roof as solid
 * squares, a balustrade as a line just inside each open side, and a porch's
 * step as a tread outside its front. The same posts and edges as the 3D model,
 * from the same rule, so plan and model agree.
 */
export function outdoorMarks(room: PresetRoom, others: PresetRoom[]) {
  const empty = {
    openEdges: [] as Line[],
    posts: [] as Array<{ x: number; y: number; size: number }>,
    rails: [] as Line[],
    step: null as null | { x: number; y: number; w: number; h: number },
  };
  if (!isOpenSpace(room.spaceType)) return empty;
  const floor = room.floor ?? 0;
  const solids = others.filter(
    (other) =>
      other.id !== room.id &&
      (other.floor ?? 0) === floor &&
      !isOpenSpace(other.spaceType) &&
      roomRotationDeg(other) === 0,
  );
  const edges = openEdgesOf(room, roomRotationDeg(room) === 0 ? solids : []);
  const line = (edge: (typeof edges)[number], inset = 0): Line => {
    const at = edge.at - edge.outward * inset;
    return edge.vertical
      ? { x1: at, y1: edge.from, x2: at, y2: edge.to }
      : { x1: edge.from, y1: at, x2: edge.to, y2: at };
  };
  const out = { ...empty, openEdges: edges.map((edge) => line(edge)) };
  const type = room.spaceType ?? "";
  const posted = type === "veranda" || type === "sitout" || type === "porch";
  if (posted) {
    out.posts = outdoorBoxesPreview(room, solids).map((post) => ({
      x: post.x,
      y: post.z,
      size: post.w,
    }));
  }
  if (!posted || floor > 0) out.rails = edges.map((edge) => line(edge, 0.06));
  if (type === "porch" && floor === 0 && edges.length > 0) {
    const front = [...edges].sort((a, b) => b.to - b.from - (a.to - a.from))[0];
    const outer = front.outward === 1 ? front.at : front.at - STEP_GOING_M;
    out.step = front.vertical
      ? { x: outer, y: front.from, w: STEP_GOING_M, h: front.to - front.from }
      : { x: front.from, y: outer, w: front.to - front.from, h: STEP_GOING_M };
  }
  return out;
}

type Line = { x1: number; y1: number; x2: number; y2: number };
