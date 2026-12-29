/**
 * Pure geometry and ruler math for keeping drawings pinned inside the Plan
 * Studio board, extending the graph grid across the entire white sheet, and
 * rendering edge rulers synced pixel-for-pixel with the world graph lines.
 */
import { roomBounds, type PresetRoom } from "./preset-document";
import { wallEnds, type PresetWall } from "./partition-walls";

export type RulerUnit = "m" | "cm" | "mm" | "ft";

export const RULER_UNIT_ORDER: readonly RulerUnit[] = ["m", "cm", "mm", "ft"];

export const METRES_TO_FEET = 3.280839895013123;
export const FEET_TO_METRES = 1 / METRES_TO_FEET;

export interface DrawingBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface BoardRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface VisibleWorldRect extends BoardRect {
  /** World metres per CSS pixel. */
  scale: number;
  /** Letterbox offset in CSS pixels along X (0 when height is unconstrained). */
  offsetX: number;
  /** Letterbox offset in CSS pixels along Y (0 when width is unconstrained). */
  offsetY: number;
}

export interface BoardViewportInfo {
  view: BoardRect;
  visibleRect: VisibleWorldRect;
  boardWidth: number;
  boardHeight: number;
  /** Distance in CSS px from the board frame top to the SVG canvas top. */
  svgOffsetTop: number;
  /** Distance in CSS px from the board frame left to the SVG canvas left. */
  svgOffsetLeft: number;
}

export interface PinnedViewResult {
  view: BoardRect;
  width: number;
  depth: number;
  originX: number;
  originY: number;
  clampedPan: { x: number; y: number };
}

export interface RulerTick {
  worldM: number;
  px: number;
  major: boolean;
  label?: string;
}

export interface RulerTickSet {
  unit: RulerUnit;
  majorStepM: number;
  minorStepM: number;
  ticks: RulerTick[];
}

export interface GraphGridPattern {
  minorStepM: number;
  majorStepM: number;
}

export interface FurnitureBox {
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
}

const EPS = 1e-9;

function clean(value: number): number {
  return Math.abs(value) < EPS ? 0 : Math.round(value * 10000) / 10000;
}

/** Cycle to the next ruler display unit: m -> cm -> mm -> ft -> m. */
export function nextRulerUnit(current: RulerUnit): RulerUnit {
  const index = RULER_UNIT_ORDER.indexOf(current);
  return RULER_UNIT_ORDER[(index + 1) % RULER_UNIT_ORDER.length];
}

/** Bounding box of a possibly rotated furniture item in plan metres. */
function furnitureBounds(item: FurnitureBox): DrawingBounds {
  const rad = ((item.rotation ?? 0) * Math.PI) / 180;
  if (Math.abs(rad) < EPS) {
    return {
      minX: item.x,
      minY: item.y,
      maxX: item.x + item.w,
      maxY: item.y + item.h,
    };
  }
  const cx = item.x + item.w / 2;
  const cy = item.y + item.h / 2;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const hw = item.w / 2;
  const hh = item.h / 2;
  const xs = [
    cx + (-hw * cos - -hh * sin),
    cx + (hw * cos - -hh * sin),
    cx + (hw * cos - hh * sin),
    cx + (-hw * cos - hh * sin),
  ];
  const ys = [
    cy + (-hw * sin + -hh * cos),
    cy + (hw * sin + -hh * cos),
    cy + (hw * sin + hh * cos),
    cy + (-hw * sin + hh * cos),
  ];
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  };
}

/**
 * Bounding box of all visible drawing items on a floor (rooms including
 * rotation, standalone/partition walls including curved bow, and furniture).
 */
export function computeDrawingBounds(
  rooms: readonly PresetRoom[],
  walls: readonly PresetWall[] = [],
  furniture: readonly FurnitureBox[] = [],
): DrawingBounds | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const include = (x1: number, y1: number, x2: number, y2: number) => {
    if (
      !Number.isFinite(x1) ||
      !Number.isFinite(y1) ||
      !Number.isFinite(x2) ||
      !Number.isFinite(y2)
    ) {
      return;
    }
    minX = Math.min(minX, x1, x2);
    minY = Math.min(minY, y1, y2);
    maxX = Math.max(maxX, x1, x2);
    maxY = Math.max(maxY, y1, y2);
  };

  for (const room of rooms) {
    const box = roomBounds(room);
    include(box.x, box.y, box.x + box.w, box.y + box.h);
  }

  for (const wall of walls) {
    const { start, end } = wallEnds(wall);
    include(start.x, start.y, end.x, end.y);
    // Include curved wall bow apex when sagitta is set.
    const sagittaMm = (wall as { sagittaMm?: number }).sagittaMm ?? 0;
    if (sagittaMm !== 0) {
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const len = Math.hypot(dx, dy);
      if (len > EPS) {
        const sagittaM = sagittaMm / 1000;
        const nx = -dy / len;
        const ny = dx / len;
        const apexX = (start.x + end.x) / 2 + nx * sagittaM;
        const apexY = (start.y + end.y) / 2 + ny * sagittaM;
        include(apexX, apexY, apexX, apexY);
      }
    }
  }

  for (const item of furniture) {
    const box = furnitureBounds(item);
    include(box.minX, box.minY, box.maxX, box.maxY);
  }

  if (!Number.isFinite(minX)) return null;
  return {
    minX: clean(minX),
    minY: clean(minY),
    maxX: clean(maxX),
    maxY: clean(maxY),
  };
}

/**
 * Pin the board viewBox to the actual drawing bounds so rescaling the board
 * or moving a room/wall down or past negative coordinates never lets the
 * drawing drift off the bottom or any edge.
 *
 * When a drawing already fits inside [0, minSpan] x [0, minSpan], originX and
 * originY stay at 0 for backwards compatibility with empty and small plans.
 */
export function computePinnedView({
  bounds,
  margin,
  zoom,
  pan,
  minSpan = 6,
}: {
  bounds: DrawingBounds | null;
  margin: number;
  zoom: number;
  pan: { x: number; y: number };
  minSpan?: number;
}): PinnedViewResult {
  const safeZoom = Math.max(1, Number.isFinite(zoom) ? zoom : 1);

  let originX = 0;
  let originY = 0;
  let width = minSpan;
  let depth = minSpan;

  if (bounds) {
    const rawW = Math.max(0, bounds.maxX - bounds.minX);
    const rawH = Math.max(0, bounds.maxY - bounds.minY);
    width = Math.max(rawW, minSpan);
    depth = Math.max(rawH, minSpan);

    // Keep [0, minSpan] anchored at 0 when the whole drawing already fits there;
    // otherwise centre the minimum frame around the true bounds so neither
    // bottom/right overflow nor negative top/left coordinates can clip off board.
    if (bounds.minX < 0 || bounds.maxX > minSpan) {
      originX =
        rawW >= minSpan
          ? bounds.minX
          : (bounds.minX + bounds.maxX) / 2 - width / 2;
    }
    if (bounds.minY < 0 || bounds.maxY > minSpan) {
      originY =
        rawH >= minSpan
          ? bounds.minY
          : (bounds.minY + bounds.maxY) / 2 - depth / 2;
    }
  }

  const fullW = width + margin * 2;
  const fullH = depth + margin * 2;
  const w = fullW / safeZoom;
  const h = fullH / safeZoom;

  const maxX = Math.max(0, (fullW - w) / 2);
  const maxY = Math.max(0, (fullH - h) / 2);
  const px = Math.min(
    maxX,
    Math.max(-maxX, Number.isFinite(pan.x) ? pan.x : 0),
  );
  const py = Math.min(
    maxY,
    Math.max(-maxY, Number.isFinite(pan.y) ? pan.y : 0),
  );

  return {
    view: {
      x: clean(originX - margin + (fullW - w) / 2 + px),
      y: clean(originY - margin + (fullH - h) / 2 + py),
      w: clean(w),
      h: clean(h),
    },
    width: clean(width),
    depth: clean(depth),
    originX: clean(originX),
    originY: clean(originY),
    clampedPan: { x: clean(px), y: clean(py) },
  };
}

/**
 * Exact world-coordinate rectangle visible inside an SVG rendered with
 * preserveAspectRatio="xMidYMid meet". Used to extend the graph grid across
 * the entire white sheet and to align edge rulers pixel-for-pixel with it.
 */
export function computeVisibleWorldRect(
  view: BoardRect,
  boardWidth: number,
  boardHeight: number,
): VisibleWorldRect {
  if (
    !Number.isFinite(boardWidth) ||
    !Number.isFinite(boardHeight) ||
    boardWidth <= 0 ||
    boardHeight <= 0 ||
    view.w <= 0 ||
    view.h <= 0
  ) {
    return {
      x: view.x,
      y: view.y,
      w: view.w,
      h: view.h,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
    };
  }
  const scale = Math.max(view.w / boardWidth, view.h / boardHeight);
  const visW = boardWidth * scale;
  const visH = boardHeight * scale;
  const visX = view.x + (view.w - visW) / 2;
  const visY = view.y + (view.h - visH) / 2;
  return {
    x: clean(visX),
    y: clean(visY),
    w: clean(visW),
    h: clean(visH),
    scale,
    offsetX: (boardWidth - view.w / scale) / 2,
    offsetY: (boardHeight - view.h / scale) / 2,
  };
}

/** World spacing for the SVG background graph grid matching the ruler unit. */
export function graphGridForUnit(unit: RulerUnit): GraphGridPattern {
  if (unit === "ft") {
    return {
      minorStepM: FEET_TO_METRES,
      majorStepM: FEET_TO_METRES * 5,
    };
  }
  return {
    minorStepM: 0.5,
    majorStepM: 2,
  };
}

/** Format a world metre value as a clean ruler tick number for the active unit. */
export function formatRulerLabel(
  worldM: number,
  unit: RulerUnit,
  majorStepM = 2,
): string {
  const safe = Math.abs(worldM) < 1e-6 ? 0 : worldM;
  if (unit === "mm") {
    return String(Math.round(safe * 1000));
  }
  if (unit === "cm") {
    const cm = Math.round(safe * 100 * 10) / 10;
    return Number.isInteger(cm) ? String(cm) : cm.toFixed(1);
  }
  if (unit === "ft") {
    const ft = safe * METRES_TO_FEET;
    const stepFt = majorStepM * METRES_TO_FEET;
    const decimals = stepFt < 1 ? 1 : 0;
    const rounded = decimals === 0 ? Math.round(ft) : Math.round(ft * 10) / 10;
    return String(Object.is(rounded, -0) ? 0 : rounded);
  }
  // Metres
  if (majorStepM >= 1 - EPS) {
    const rounded = Math.round(safe * 100) / 100;
    return String(Object.is(rounded, -0) ? 0 : rounded);
  }
  if (majorStepM >= 0.25 - EPS) {
    const rounded = Math.round(safe * 100) / 100;
    return Number.isInteger(rounded)
      ? String(rounded)
      : String(Number(rounded.toFixed(2)));
  }
  return String(Number(safe.toFixed(2)));
}

/**
 * Compute ruler major/minor ticks aligned strictly with the world graph lines
 * across [visibleStartM, visibleEndM] mapped to [0, pxSpan] CSS pixels.
 */
export function computeRulerTicks(
  visibleStartM: number,
  visibleEndM: number,
  pxSpan: number,
  unit: RulerUnit,
): RulerTickSet {
  const spanM = visibleEndM - visibleStartM;
  if (
    !Number.isFinite(spanM) ||
    !Number.isFinite(pxSpan) ||
    spanM <= EPS ||
    pxSpan <= 0
  ) {
    return {
      unit,
      majorStepM: unit === "ft" ? FEET_TO_METRES * 5 : 2,
      minorStepM: unit === "ft" ? FEET_TO_METRES : 0.5,
      ticks: [],
    };
  }

  const pxPerM = pxSpan / spanM;

  let majorStepM: number;
  let minorStepM: number;

  if (unit === "ft") {
    const ftSteps = [1, 2, 5, 10, 20, 50, 100, 200];
    const minGapPx = 46;
    const pickedFt =
      ftSteps.find((step) => step * FEET_TO_METRES * pxPerM >= minGapPx) ??
      ftSteps[ftSteps.length - 1];
    majorStepM = pickedFt * FEET_TO_METRES;
    const minorFt =
      pickedFt >= 50 ? 10 : pickedFt >= 20 ? 5 : pickedFt >= 5 ? 1 : 0.5;
    minorStepM = minorFt * FEET_TO_METRES;
  } else {
    // Steps chosen so major ticks align directly onto the 0.5m / 2m graph lines.
    const metricSteps = [0.25, 0.5, 1, 2, 4, 10, 20, 40, 100];
    const minGapPx = unit === "mm" ? 64 : unit === "cm" ? 54 : 46;
    majorStepM =
      metricSteps.find((step) => step * pxPerM >= minGapPx) ??
      metricSteps[metricSteps.length - 1];
    minorStepM =
      majorStepM <= 0.5
        ? majorStepM / 2
        : majorStepM <= 4
          ? 0.5
          : majorStepM <= 20
            ? 2
            : 10;
  }

  // Avoid overly dense minor ticks when zoomed way out.
  while (minorStepM * pxPerM < 8 && minorStepM < majorStepM) {
    minorStepM *= 2;
  }

  const firstIndex = Math.floor(visibleStartM / minorStepM) - 1;
  const lastIndex = Math.ceil(visibleEndM / minorStepM) + 1;
  const ticks: RulerTick[] = [];
  const emittedMajor = new Set<number>();

  for (let idx = firstIndex; idx <= lastIndex; idx += 1) {
    const worldM = idx * minorStepM;
    const px = ((worldM - visibleStartM) / spanM) * pxSpan;
    if (px < -1 || px > pxSpan + 1) continue;
    const majorMultiple = Math.round(worldM / majorStepM);
    const major = Math.abs(worldM / majorStepM - majorMultiple) < 1e-4;
    if (major) emittedMajor.add(majorMultiple);
    ticks.push({
      worldM: clean(worldM),
      px: Math.round(px * 100) / 100,
      major,
      label: major ? formatRulerLabel(worldM, unit, majorStepM) : undefined,
    });
  }

  // Ensure every true major multiple in view is present even when minorStepM
  // doubled into a non-divisor of majorStepM at extreme zoom-out.
  const firstMajor = Math.floor(visibleStartM / majorStepM) - 1;
  const lastMajor = Math.ceil(visibleEndM / majorStepM) + 1;
  for (let m = firstMajor; m <= lastMajor; m += 1) {
    if (emittedMajor.has(m)) continue;
    const worldM = m * majorStepM;
    const px = ((worldM - visibleStartM) / spanM) * pxSpan;
    if (px < -1 || px > pxSpan + 1) continue;
    ticks.push({
      worldM: clean(worldM),
      px: Math.round(px * 100) / 100,
      major: true,
      label: formatRulerLabel(worldM, unit, majorStepM),
    });
  }
  ticks.sort((a, b) => a.px - b.px);

  return { unit, majorStepM, minorStepM, ticks };
}

/** Shallow numeric comparison so viewport listener updates avoid render churn. */
export function sameBoardViewport(
  a: BoardViewportInfo | null,
  b: BoardViewportInfo,
): boolean {
  if (!a) return false;
  const close = (x: number, y: number) => Math.abs(x - y) < 0.001;
  return (
    close(a.boardWidth, b.boardWidth) &&
    close(a.boardHeight, b.boardHeight) &&
    close(a.svgOffsetTop, b.svgOffsetTop) &&
    close(a.svgOffsetLeft, b.svgOffsetLeft) &&
    close(a.view.x, b.view.x) &&
    close(a.view.y, b.view.y) &&
    close(a.view.w, b.view.w) &&
    close(a.view.h, b.view.h) &&
    close(a.visibleRect.x, b.visibleRect.x) &&
    close(a.visibleRect.y, b.visibleRect.y) &&
    close(a.visibleRect.w, b.visibleRect.w) &&
    close(a.visibleRect.h, b.visibleRect.h)
  );
}

/**
 * Holds the board's latest viewport for the rulers. The board writes to it
 * after every pan, zoom or re-fit and only the rulers subscribe, so a change
 * of view redraws two rulers rather than the whole studio.
 */
export interface BoardViewportStore {
  get: () => BoardViewportInfo | null;
  set: (next: BoardViewportInfo) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createBoardViewportStore(): BoardViewportStore {
  let current: BoardViewportInfo | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set: (next) => {
      if (sameBoardViewport(current, next)) return;
      current = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/**
 * What one ruler draws for a board viewport: the visible span along its axis,
 * the board's pixel span and where the board starts. `edgePx` is the frame
 * border the ruler sits beside. Null until the board has been measured.
 */
export function rulerSpanForViewport(
  info: BoardViewportInfo | null,
  orientation: "horizontal" | "vertical",
  unit: RulerUnit,
  edgePx: number,
): {
  visibleStartM: number;
  visibleEndM: number;
  pxSpan: number;
  unit: RulerUnit;
  offsetPx: number;
} | null {
  if (!info) return null;
  const horizontal = orientation === "horizontal";
  const pxSpan = horizontal ? info.boardWidth : info.boardHeight;
  if (!(pxSpan > 0)) return null;
  const start = horizontal ? info.visibleRect.x : info.visibleRect.y;
  const size = horizontal ? info.visibleRect.w : info.visibleRect.h;
  return {
    visibleStartM: start,
    visibleEndM: start + size,
    pxSpan,
    unit,
    offsetPx: (horizontal ? info.svgOffsetLeft : info.svgOffsetTop) + edgePx,
  };
}
