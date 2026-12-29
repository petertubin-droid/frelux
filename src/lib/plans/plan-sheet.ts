/**
 * A printable drawing sheet for one floor of a Plan Studio plan.
 *
 * The board is a working surface: grid, grips, guides and handles. A sheet is
 * what leaves the studio, so it is drawn on its own from the same document:
 * paper sized in millimetres, the plan at a standard architectural scale
 * (1:50, 1:100 and so on) so it can be measured off the print with a scale
 * rule, every door and window in its style, the furniture, overall dimensions,
 * a scale bar, a north arrow and a title block that says what the drawing is
 * and that it is conceptual.
 *
 * Pure string output: no DOM, no React. The PNG and PDF exports rasterise this
 * same SVG, and the tests parse it.
 */
import {
  floorCount,
  measuresOfFloor,
  roomArea,
  roomBounds,
  roomCentre,
  partitionOwnSpans,
  partitionSharedSpans,
  roomCorners,
  drawnOpenings,
  openingCounts,
  roomRotationDeg,
  roomsOnFloor,
  type PresetDocument,
  type PresetRoom,
} from "./preset-document";
import { wallArc, wallCentrePoints, wallLengthMm, wallsOnFloor } from "./partition-walls";
import {
  GLASS_BAND_SHARE,
  WALL_WINDOW_LINE_SHARE,
  WINDOW_GLASS,
  WINDOW_INK,
} from "./opening-ink";
import {
  openingLine,
  openingMarks,
  wallDoorSymbol,
  type OpeningMark,
} from "./preset-marks";
import {
  furnitureFootprint,
  furnitureName,
  furnitureOnFloor,
  furnitureRotation,
  furnitureSymbol,
} from "./furniture";

export type SheetPaper = "A4" | "A3" | "Letter";

/** Landscape sheet sizes, millimetres. */
export const SHEET_PAPER_MM: Record<SheetPaper, { w: number; h: number }> = {
  A4: { w: 297, h: 210 },
  A3: { w: 420, h: 297 },
  Letter: { w: 279.4, h: 215.9 },
};

/** Standard scales a plan is printed at, largest drawing first. */
export const SHEET_SCALES = [
  20, 25, 50, 75, 100, 125, 150, 200, 250, 500, 1000,
];

/** Paper a market prints on: Letter in North America, A4 everywhere else. */
export function paperForMarket(marketCode?: string | null): SheetPaper {
  const code = (marketCode ?? "").toUpperCase();
  return code === "US" || code === "CA" || code === "MX" ? "Letter" : "A4";
}

export interface SheetOptions {
  floor?: number;
  paper?: SheetPaper;
  formatLength?: (metres: number) => string;
  formatArea?: (squareMetres: number) => string;
  /** Printed in the title block; the caller passes today's date. */
  date?: string;
  marketCode?: string | null;
  /** Leave the furniture off, for a drawing of the shell only. */
  furniture?: boolean;
}

export interface PlanSheet {
  svg: string;
  /** The scale the plan is drawn at, as the "100" in 1:100. */
  scale: number;
  paper: SheetPaper;
  widthMm: number;
  heightMm: number;
  floor: number;
}

const FILL: Record<string, string> = {
  bedroom: "#e7effd",
  living_room: "#e3f6ef",
  parlour: "#e3f6ef",
  dining: "#fdf3e1",
  kitchen: "#fde8e8",
  bathroom: "#e0f2fd",
  toilet: "#e5f4fb",
  corridor: "#eff2f6",
  staircase: "#e6eaf0",
  store: "#f3eafc",
  office: "#ebecfc",
  balcony: "#eaf8ef",
  veranda: "#eaf8ef",
  sitout: "#e8f7ed",
  terrace: "#fdf6e7",
  porch: "#e4f6f3",
};

const metresDefault = (value: number) => `${value.toFixed(2)} m`;
const areaDefault = (value: number) => `${value.toFixed(2)} m²`;

/** Escape text for SVG content and attributes. */
export function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const n = (value: number) => (Math.round(value * 100) / 100).toString();

/**
 * The largest standard scale at which a plan of this size fits a drawing area.
 * Returns the denominator: 100 for 1:100.
 */
export function chooseScale(
  planW: number,
  planH: number,
  areaWmm: number,
  areaHmm: number,
): number {
  for (const scale of SHEET_SCALES) {
    const mmPerM = 1000 / scale;
    if (planW * mmPerM <= areaWmm && planH * mmPerM <= areaHmm) return scale;
  }
  return SHEET_SCALES[SHEET_SCALES.length - 1];
}

/**
 * Break a room name onto at most two lines that fit a width, shrinking the type
 * down to a floor before giving up and ending the second line with an ellipsis.
 * Long names in narrow rooms used to run over their walls.
 */
export function fitLabel(
  text: string,
  widthMm: number,
  maxFont = 3.2,
  minFont = 1.4,
): { lines: string[]; fontMm: number } {
  const clean = text.trim() || "Room";
  const charW = 0.56; // average glyph width as a share of the font size
  const usable = Math.max(1, widthMm - 1.2);
  const fits = (line: string, font: number) =>
    line.length * charW * font <= usable;
  for (let font = maxFont; font >= minFont - 1e-9; font -= 0.2) {
    if (fits(clean, font)) return { lines: [clean], fontMm: round1(font) };
    const wrapped = wrapWords(clean, (line) => fits(line, font));
    if (wrapped && wrapped.length <= 3)
      return { lines: wrapped, fontMm: round1(font) };
  }
  // Still too long at the smallest type: wrap by word as far as three lines go,
  // and end the last with an ellipsis rather than breaking a word in two.
  const per = Math.max(1, Math.floor(usable / (charW * minFont)));
  const lines: string[] = [];
  let current = "";
  for (const word of clean.split(/\s+/)) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= per) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    current =
      word.length <= per ? word : `${word.slice(0, Math.max(1, per - 1))}…`;
  }
  if (current) lines.push(current);
  if (lines.length > 3) {
    const kept = lines.slice(0, 3);
    const last = kept[2];
    kept[2] =
      last.length < per
        ? `${last}…`
        : `${last.slice(0, Math.max(1, per - 1))}…`;
    return { lines: kept, fontMm: minFont };
  }
  return { lines, fontMm: minFont };
}

/** Greedy word wrap; null when a single word is wider than a line. */
function wrapWords(
  text: string,
  fits: (line: string) => boolean,
): string[] | null {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/)) {
    if (!fits(word)) return null;
    const candidate = current ? `${current} ${word}` : word;
    if (fits(candidate)) current = candidate;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/** How wide the wall is cut for a door or window, in sheet millimetres. */
const OPENING_CUT_MM = 0.9;

function markSvg(
  mark: OpeningMark,
  tx: (x: number) => number,
  ty: (y: number) => number,
  k: number,
  category?: string,
): string {
  const weight: Record<string, number> = {
    frame: 0.3,
    jamb: 0.3,
    pane: 0.2,
    glass: 0.15,
    sash: 0.3,
    louvre: 0.15,
    leaf: 0.35,
    swing: 0.15,
    panel: 0.4,
    pocket: 0.2,
    head: 0.2,
  };
  // A window is drawn in the board's window blue, every part of it, so the
  // print and the screen agree. Glazing in a door keeps the darker blue.
  const stroke =
    category === "window"
      ? WINDOW_INK
      : mark.role === "frame" ||
    mark.role === "glass" ||
    mark.role === "sash" ||
    mark.role === "louvre" ||
    mark.role === "pane"
      ? "#0369a1"
      : "#4c1d95";
  const dash = mark.dashed ? ' stroke-dasharray="1 0.8"' : "";
  const width = weight[mark.role] ?? 0.2;
  if (mark.type === "line") {
    return `<line data-mark="${mark.role}" x1="${n(tx(mark.x1))}" y1="${n(ty(mark.y1))}" x2="${n(tx(mark.x2))}" y2="${n(ty(mark.y2))}" stroke="${stroke}" stroke-width="${width}"${dash}/>`;
  }
  // Paths are M/L/A in plan metres: rewrite the coordinates onto the sheet.
  const tokens = mark.d.split(/\s+/);
  const out: string[] = [];
  for (let i = 0; i < tokens.length;) {
    const command = tokens[i];
    if (command === "M" || command === "L") {
      out.push(
        command,
        n(tx(Number(tokens[i + 1]))),
        n(ty(Number(tokens[i + 2]))),
      );
      i += 3;
    } else if (command === "A") {
      out.push(
        "A",
        n(Number(tokens[i + 1]) * k),
        n(Number(tokens[i + 2]) * k),
        tokens[i + 3],
        tokens[i + 4],
        tokens[i + 5],
        n(tx(Number(tokens[i + 6]))),
        n(ty(Number(tokens[i + 7]))),
      );
      i += 8;
    } else {
      i += 1;
    }
  }
  return `<path data-mark="${mark.role}" d="${out.join(" ")}" fill="none" stroke="${stroke}" stroke-width="${width}"${dash}/>`;
}

/**
 * Draw one floor of the plan as a sheet. An empty floor still produces a sheet,
 * with the title block and a note, so an export never fails on it.
 */
export function planSheet(
  document: PresetDocument,
  options: SheetOptions = {},
): PlanSheet {
  const floor = Math.max(0, Math.trunc(options.floor ?? 0));
  const paper =
    options.paper ?? paperForMarket(options.marketCode ?? document.marketCode);
  const { w: W, h: H } = SHEET_PAPER_MM[paper];
  const formatLength = options.formatLength ?? metresDefault;
  const formatArea = options.formatArea ?? areaDefault;
  const rooms = roomsOnFloor(document, floor);
  const furniture =
    options.furniture === false ? [] : furnitureOnFloor(document, floor);
  const margin = 10;
  const titleH = 26;
  const area = {
    x: margin + 14,
    y: margin + 14,
    w: W - 2 * margin - 22,
    h: H - 2 * margin - titleH - 22,
  };

  // Hand-drawn walls count too: a wall reaching past the rooms was cut off the
  // page (audit 2026-12-15, item 22). Half the thickness either side is kept.
  const handWallBoxes = wallsOnFloor(document, floor).map((wall) => {
    const half = (wall.thicknessMm ?? 115) / 2000;
    const pts = wallCentrePoints(wall, 8);
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const x = Math.min(...xs) - half;
    const y = Math.min(...ys) - half;
    return {
      x,
      y,
      w: Math.max(...xs) - Math.min(...xs) + half * 2,
      h: Math.max(...ys) - Math.min(...ys) + half * 2,
    };
  });
  const boxes = [
    ...rooms.map((room) => roomBounds(room)),
    ...furniture.map((item) => furnitureFootprint(item)),
    ...handWallBoxes,
  ];
  const minX = boxes.length ? Math.min(...boxes.map((b) => b.x)) : 0;
  const minY = boxes.length ? Math.min(...boxes.map((b) => b.y)) : 0;
  const maxX = boxes.length ? Math.max(...boxes.map((b) => b.x + b.w)) : 1;
  const maxY = boxes.length ? Math.max(...boxes.map((b) => b.y + b.h)) : 1;
  const planW = Math.max(0.5, maxX - minX);
  const planH = Math.max(0.5, maxY - minY);
  const scale = chooseScale(planW, planH, area.w, area.h);
  const k = 1000 / scale; // sheet mm per plan metre
  const ox = area.x + (area.w - planW * k) / 2;
  const oy = area.y + (area.h - planH * k) / 2;
  const tx = (x: number) => ox + (x - minX) * k;
  const ty = (y: number) => oy + (y - minY) * k;

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}" font-family="Inter, Helvetica, Arial, sans-serif" data-scale="${scale}" data-floor="${floor}">`,
    `<rect width="${W}" height="${H}" fill="#ffffff"/>`,
    `<rect x="${margin}" y="${margin}" width="${W - 2 * margin}" height="${H - 2 * margin}" fill="none" stroke="#0f172a" stroke-width="0.5"/>`,
  );

  // Rooms: fill, walls, then labels on top of everything else.
  const labels: string[] = [];
  for (const room of rooms) {
    const corners = roomCorners(room)
      .map((p) => `${n(tx(p.x))},${n(ty(p.y))}`)
      .join(" ");
    parts.push(
      `<polygon data-room="${escapeXml(room.id)}" points="${corners}" fill="${FILL[room.spaceType] ?? "#f1f5f9"}" stroke="#0f172a" stroke-width="0.5" stroke-linejoin="miter"/>`,
    );
    labels.push(roomLabel(room, tx, ty, k, formatArea));
  }

  // Walls drawn by hand, poched like the rest, with their openings cut.
  const handWalls = wallsOnFloor(document, floor);
  const sharedWalls = partitionSharedSpans(document.rooms, handWalls);
  for (const wall of handWalls) {
    const thickness = (wall.thicknessMm ?? 115) / 1000;
    const length = wallLengthMm(wall) / 1000;
    const ux = length ? (wall.x2 - wall.x1) / length : 0;
    const uy = length ? (wall.y2 - wall.y1) / length : 0;
    const at = (m: number) => ({
      x: wall.x1 + ux * m,
      y: wall.y1 + uy * m,
    });
    const arc = wallArc(wall);
    if (arc) {
      const rMm = n(arc.radiusM * k);
      const d = `M ${n(tx(wall.x1))} ${n(ty(wall.y1))} A ${rMm} ${rMm} 0 ${arc.largeArc} ${arc.sweepFlag} ${n(tx(wall.x2))} ${n(ty(wall.y2))}`;
      parts.push(
        `<path data-wall="${escapeXml(wall.id)}" data-wall-curved="true" d="${d}" fill="none" stroke="#0f172a" stroke-width="${n(thickness * k)}" stroke-linecap="butt"/>`,
      );
    } else {
      // A stretch along a room wall or an earlier wall is that wall, drawn once.
      for (const [lo, hi] of partitionOwnSpans(wall, sharedWalls.get(wall.id))) {
        const a = at(lo);
        const b = at(hi);
        parts.push(
          `<line data-wall="${escapeXml(wall.id)}" x1="${n(tx(a.x))}" y1="${n(ty(a.y))}" x2="${n(tx(b.x))}" y2="${n(ty(b.y))}" stroke="#0f172a" stroke-width="${n(thickness * k)}" stroke-linecap="butt"/>`,
        );
      }
    }
    for (const opening of wall.openings ?? []) {
      const from = at(opening.offsetMm / 1000);
      const to = at((opening.offsetMm + opening.widthMm) / 1000);
      parts.push(
        `<line data-wall-opening="${escapeXml(opening.id)}" x1="${n(tx(from.x))}" y1="${n(ty(from.y))}" x2="${n(tx(to.x))}" y2="${n(ty(to.y))}" stroke="#ffffff" stroke-width="${n(thickness * k + 0.6)}"/>`,
      );
      if (opening.category === "window") {
        // Glazed as the board glazes it: a pale band of glass across the
        // cut, between two lines in window blue.
        parts.push(
          `<line data-opening-glass="true" x1="${n(tx(from.x))}" y1="${n(ty(from.y))}" x2="${n(tx(to.x))}" y2="${n(ty(to.y))}" stroke="${WINDOW_GLASS}" stroke-width="${n(thickness * k * GLASS_BAND_SHARE)}" stroke-linecap="butt"/>`,
        );
        for (const offset of [-WALL_WINDOW_LINE_SHARE, WALL_WINDOW_LINE_SHARE]) {
          const nx = -uy * thickness * offset;
          const ny = ux * thickness * offset;
          parts.push(
            `<line data-wall-window-line="true" x1="${n(tx(from.x + nx))}" y1="${n(ty(from.y + ny))}" x2="${n(tx(to.x + nx))}" y2="${n(ty(to.y + ny))}" stroke="${WINDOW_INK}" stroke-width="0.3"/>`,
          );
        }
      } else if (opening.category === "door") {
        const door = wallDoorSymbol(
          { x: wall.x1, y: wall.y1 },
          { x: ux, y: uy },
          opening,
        );
        const r = (opening.widthMm / 1000) * k;
        parts.push(
          `<line data-wall-door-leaf="${opening.hinge ?? "start"}" x1="${n(tx(door.hinge.x))}" y1="${n(ty(door.hinge.y))}" x2="${n(tx(door.tip.x))}" y2="${n(ty(door.tip.y))}" stroke="#0f172a" stroke-width="0.5"/>`,
          `<path data-wall-door-swing="${opening.swing ?? "in"}" d="M ${n(tx(door.tip.x))} ${n(ty(door.tip.y))} A ${n(r)} ${n(r)} 0 0 ${door.sweep} ${n(tx(door.far.x))} ${n(ty(door.far.y))}" fill="none" stroke="#0f172a" stroke-width="0.3"/>`,
        );
      }
    }
  }

  // Furniture under the openings, so a door's swing reads over a rug of beds.
  for (const item of furniture) {
    const cx = tx(item.x + item.w / 2);
    const cy = ty(item.y + item.h / 2);
    const w = item.w * k;
    const h = item.h * k;
    const shapes = furnitureSymbol(item)
      .map((shape) => {
        if (shape.type === "line") {
          return `<line x1="${n(shape.x1 * k - w / 2)}" y1="${n(shape.y1 * k - h / 2)}" x2="${n(shape.x2 * k - w / 2)}" y2="${n(shape.y2 * k - h / 2)}"/>`;
        }
        if (shape.type === "rect") {
          return `<rect x="${n(shape.x * k - w / 2)}" y="${n(shape.y * k - h / 2)}" width="${n(shape.w * k)}" height="${n(shape.h * k)}"${shape.rx ? ` rx="${n(shape.rx * k)}"` : ""}/>`;
        }
        return `<ellipse cx="${n(shape.cx * k - w / 2)}" cy="${n(shape.cy * k - h / 2)}" rx="${n(shape.rx * k)}" ry="${n(shape.ry * k)}"/>`;
      })
      .join("");
    const turn = furnitureRotation(item);
    parts.push(
      `<g data-furniture="${escapeXml(item.id)}" transform="translate(${n(cx)} ${n(cy)})${turn ? ` rotate(${turn})` : ""}" fill="none" stroke="#475569" stroke-width="0.18"><title>${escapeXml(furnitureName(item, options.marketCode ?? document.marketCode))}</title><rect x="${n(-w / 2)}" y="${n(-h / 2)}" width="${n(w)}" height="${n(h)}" rx="${n(Math.min(0.03 * k, w / 6))}" fill="#ffffff" fill-opacity="0.7"/>${shapes}</g>`,
    );
  }

  // Openings: the wall is cut, then the joinery drawn in its style.
  for (const room of rooms) {
    const angle = roomRotationDeg(room);
    const centre = roomCentre(room);
    const group: string[] = [];
    for (const opening of drawnOpenings(
      room,
      options.marketCode ?? document.marketCode,
    )) {
      const line = openingLine(room, opening);
      group.push(
        `<line x1="${n(tx(line.x1))}" y1="${n(ty(line.y1))}" x2="${n(tx(line.x2))}" y2="${n(ty(line.y2))}" stroke="#ffffff" stroke-width="${OPENING_CUT_MM}"/>`,
      );
      if (opening.category === "window") {
        // The glass: the same pale band the board draws, so a printed window
        // reads as glazing in the wall and never as a gap.
        group.push(
          `<line data-opening-glass="true" x1="${n(tx(line.x1))}" y1="${n(ty(line.y1))}" x2="${n(tx(line.x2))}" y2="${n(ty(line.y2))}" stroke="${WINDOW_GLASS}" stroke-width="${n(OPENING_CUT_MM * GLASS_BAND_SHARE)}" stroke-linecap="butt"/>`,
        );
      }
      group.push(
        `<g data-opening="${escapeXml(opening.id)}" data-category="${opening.category}">${openingMarks(
          room,
          opening,
        )
          .map((mark) => markSvg(mark, tx, ty, k, opening.category))
          .join("")}</g>`,
      );
    }
    if (!group.length) continue;
    parts.push(
      angle
        ? `<g transform="rotate(${angle} ${n(tx(centre.x))} ${n(ty(centre.y))})">${group.join("")}</g>`
        : group.join(""),
    );
  }

  parts.push(...labels);

  if (rooms.length || handWalls.length) {
    // Overall dimensions, outside the plan on the top and left.
    const top = ty(minY) - 6;
    const left = tx(minX) - 6;
    const x1 = tx(minX);
    const x2 = tx(maxX);
    const y1 = ty(minY);
    const y2 = ty(maxY);
    parts.push(
      `<g data-dimension="width" stroke="#0f172a" stroke-width="0.2" fill="#0f172a" font-size="2.6">`,
      `<line x1="${n(x1)}" y1="${n(top)}" x2="${n(x2)}" y2="${n(top)}"/>`,
      `<line x1="${n(x1)}" y1="${n(top - 1.5)}" x2="${n(x1)}" y2="${n(top + 1.5)}"/><line x1="${n(x2)}" y1="${n(top - 1.5)}" x2="${n(x2)}" y2="${n(top + 1.5)}"/>`,
      `<text x="${n((x1 + x2) / 2)}" y="${n(top - 1.2)}" text-anchor="middle" stroke="none">${escapeXml(formatLength(planW))}</text></g>`,
      `<g data-dimension="depth" stroke="#0f172a" stroke-width="0.2" fill="#0f172a" font-size="2.6">`,
      `<line x1="${n(left)}" y1="${n(y1)}" x2="${n(left)}" y2="${n(y2)}"/>`,
      `<line x1="${n(left - 1.5)}" y1="${n(y1)}" x2="${n(left + 1.5)}" y2="${n(y1)}"/><line x1="${n(left - 1.5)}" y1="${n(y2)}" x2="${n(left + 1.5)}" y2="${n(y2)}"/>`,
      `<text x="${n(left - 1.2)}" y="${n((y1 + y2) / 2)}" text-anchor="middle" stroke="none" transform="rotate(-90 ${n(left - 1.2)} ${n((y1 + y2) / 2)})">${escapeXml(formatLength(planH))}</text></g>`,
    );
  } else {
    parts.push(
      `<text x="${n(W / 2)}" y="${n(area.y + area.h / 2)}" text-anchor="middle" font-size="4" fill="#64748b">No rooms drawn on this floor yet.</text>`,
    );
  }

  // Title block along the bottom.
  const tbY = H - margin - titleH;
  const measures = measuresOfFloor(document, floor);
  const floors = floorCount(document);
  const floorName =
    floors > 1 ? `Floor ${floor + 1} of ${floors}` : "Ground floor";
  // Counted the way the engines price them: placed openings, else the
  // room's counts. Counting only placed ones printed "0 windows" under a
  // room priced with two.
  const doors = rooms.reduce(
    (sum, room) => sum + Math.max(0, Math.round(openingCounts(room).doors)),
    0,
  );
  const windows = rooms.reduce(
    (sum, room) => sum + Math.max(0, Math.round(openingCounts(room).windows)),
    0,
  );
  parts.push(
    `<g data-title-block="true" font-size="3" fill="#0f172a">`,
    `<line x1="${margin}" y1="${n(tbY)}" x2="${W - margin}" y2="${n(tbY)}" stroke="#0f172a" stroke-width="0.4"/>`,
    `<text x="${margin + 4}" y="${n(tbY + 8)}" font-size="5" font-weight="700">${escapeXml(document.name || "Untitled plan")}</text>`,
    `<text x="${margin + 4}" y="${n(tbY + 14)}">${escapeXml(floorName)} · ${escapeXml(formatArea(measures.floorAreaM2))} · ${rooms.length} room${rooms.length === 1 ? "" : "s"}${handWalls.length ? ` · ${handWalls.length} wall${handWalls.length === 1 ? "" : "s"}` : ""} · ${doors} door${doors === 1 ? "" : "s"} · ${windows} window${windows === 1 ? "" : "s"}${furniture.length ? ` · ${furniture.length} furniture item${furniture.length === 1 ? "" : "s"}` : ""}</text>`,
    `<text x="${margin + 4}" y="${n(tbY + 20)}" font-size="2.4" fill="#475569">Conceptual layout drawn in FRELUX Plan Studio. Dimensions and structure to be confirmed by a qualified architect or engineer.</text>`,
    `<text data-scale-label="true" x="${W - margin - 4}" y="${n(tbY + 8)}" text-anchor="end" font-size="4" font-weight="700">Scale 1:${scale} at ${paper}</text>`,
    `<text x="${W - margin - 4}" y="${n(tbY + 14)}" text-anchor="end">${escapeXml(options.date ?? "")}${document.marketCode ? ` · Market ${escapeXml(document.marketCode)}` : ""}</text>`,
    `</g>`,
  );

  // Scale bar: whole metres that fit about 50 mm of paper.
  const steps = [0.5, 1, 2, 5, 10, 20, 50];
  const step = steps.find((value) => value * k >= 8) ?? 50;
  const segments = Math.max(2, Math.min(5, Math.floor(50 / (step * k))));
  const sbX = W - margin - 10 - segments * step * k;
  const sbY = tbY + 18;
  const bar: string[] = [];
  for (let i = 0; i < segments; i += 1) {
    bar.push(
      `<rect x="${n(sbX + i * step * k)}" y="${n(sbY)}" width="${n(step * k)}" height="1.4" fill="${i % 2 ? "#ffffff" : "#0f172a"}" stroke="#0f172a" stroke-width="0.2"/>`,
    );
  }
  parts.push(
    `<g data-scale-bar="true" font-size="2.2" fill="#0f172a">${bar.join("")}<text x="${n(sbX)}" y="${n(sbY + 4.4)}" text-anchor="middle">0</text><text x="${n(sbX + segments * step * k)}" y="${n(sbY + 4.4)}" text-anchor="middle">${escapeXml(formatLength(segments * step))}</text></g>`,
  );

  // North arrow: north is the top of the drawing, as the board names its walls.
  const naX = W - margin - 10;
  const naY = margin + 12;
  parts.push(
    `<g data-north-arrow="true"><circle cx="${naX}" cy="${naY}" r="5" fill="none" stroke="#0f172a" stroke-width="0.3"/><path d="M ${naX} ${naY - 4.5} L ${naX + 2} ${naY + 3} L ${naX} ${naY + 1.6} L ${naX - 2} ${naY + 3} Z" fill="#0f172a"/><text x="${naX}" y="${naY - 6}" text-anchor="middle" font-size="3" font-weight="700">N</text></g>`,
  );

  parts.push("</svg>");
  return { svg: parts.join(""), scale, paper, widthMm: W, heightMm: H, floor };
}

function roomLabel(
  room: PresetRoom,
  tx: (x: number) => number,
  ty: (y: number) => number,
  k: number,
  formatArea: (value: number) => string,
): string {
  const c = roomCentre(room);
  const widthMm = Math.min(room.w, room.h * 4) * k;
  const fitted = fitLabel(room.name, room.w * k, 3.2, 1.4);
  const areaText = formatArea(roomArea(room));
  const areaFont = Math.max(1.2, Math.min(2.4, fitted.fontMm * 0.8));
  const lineH = fitted.fontMm * 1.15;
  const block = fitted.lines.length * lineH + areaFont * 1.2;
  const showArea =
    room.h * k >= block + 1 && widthMm >= areaText.length * 0.56 * areaFont;
  const total = showArea ? block : fitted.lines.length * lineH;
  let y = ty(c.y) - total / 2 + fitted.fontMm * 0.85;
  const x = tx(c.x);
  const out = fitted.lines.map((line) => {
    const text = `<text x="${n(x)}" y="${n(y)}" text-anchor="middle" font-size="${fitted.fontMm}" font-weight="600" fill="#0f172a" stroke="#ffffff" stroke-width="0.5" stroke-opacity="0.85" paint-order="stroke">${escapeXml(line)}</text>`;
    y += lineH;
    return text;
  });
  if (showArea) {
    out.push(
      `<text x="${n(x)}" y="${n(y + areaFont * 0.2)}" text-anchor="middle" font-size="${n(areaFont)}" fill="#475569" stroke="#ffffff" stroke-width="0.4" stroke-opacity="0.85" paint-order="stroke">${escapeXml(areaText)}</text>`,
    );
  }
  return `<g data-room-label="${escapeXml(room.id)}">${out.join("")}</g>`;
}

/** One sheet per drawn floor, ground first: what the PDF export prints. */
export function planSheets(
  document: PresetDocument,
  options: Omit<SheetOptions, "floor"> = {},
): PlanSheet[] {
  return Array.from({ length: floorCount(document) }, (_, floor) =>
    planSheet(document, { ...options, floor }),
  );
}

/** A file name from the plan's name, for the downloads. */
export function sheetFileName(
  document: PresetDocument,
  floor: number | null,
  extension: string,
): string {
  const base =
    (document.name || "plan")
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "plan";
  return `${base}${floor === null ? "" : `-floor-${floor + 1}`}.${extension}`;
}
