/**
 * Fabrication plan behind the joinery and metalwork quantities.
 *
 * The module counts in joinery-metalwork-engine say how many cabinets, bars and
 * posts a job has. A fabricator buys steel in stock lengths and board in sheets,
 * so this turns the same pieces into a cutting plan:
 *
 * - Steel: every burglary bar, horizontal, post, rail and baluster is cut from
 *   the stock length first fit decreasing with a saw kerf, weighed from its
 *   section at 7,850 kg/m³, and measured for paint. Clear gaps and guard
 *   heights are tested against the limits the user enters from the local code.
 * - Board: every cabinet and wardrobe bay is broken into sides, top, bottom,
 *   shelves and fronts, packed onto the sheet size with a first fit decreasing
 *   shelf packer that keeps a trim margin and kerf, and the hinges and edge
 *   banding follow from the parts.
 *
 * Nothing here sizes a member for load. Guard loads, post fixings and welds stay
 * with the fabricator's engineer, and the result says so.
 */
import { planStockCuts, round } from "./specialist/types";

export interface SteelSection {
  id: string;
  label: string;
  kgPerM: number;
  /** Painted surface per metre, m²/m. */
  paintM2PerM: number;
  /** Width seen in elevation, mm, used for clear gaps. */
  faceMm: number;
}

const DENSITY = 7850;
const shs = (b: number, t: number): SteelSection => ({
  id: `shs${b}x${t}`,
  label: `${b}×${b}×${t} SHS`,
  kgPerM: round(((4 * b * t - 4 * t * t) * DENSITY) / 1e6, 3),
  paintM2PerM: round((4 * b) / 1000, 3),
  faceMm: b,
});
const sqBar = (a: number): SteelSection => ({
  id: `sq${a}`,
  label: `${a} mm square bar`,
  kgPerM: round((a * a * DENSITY) / 1e6, 3),
  paintM2PerM: round((4 * a) / 1000, 3),
  faceMm: a,
});
const flat = (w: number, t: number): SteelSection => ({
  id: `flat${w}x${t}`,
  label: `${w}×${t} flat bar`,
  kgPerM: round((w * t * DENSITY) / 1e6, 3),
  paintM2PerM: round((2 * (w + t)) / 1000, 3),
  faceMm: t,
});
const chs = (d: number, t: number): SteelSection => ({
  id: `chs${d}x${t}`,
  label: `${d}×${t} CHS`,
  kgPerM: round((Math.PI * (d - t) * t * DENSITY) / 1e6, 3),
  paintM2PerM: round((Math.PI * d) / 1000, 3),
  faceMm: d,
});

export const STEEL_SECTIONS: SteelSection[] = [
  sqBar(12),
  sqBar(16),
  sqBar(20),
  shs(20, 1.5),
  shs(25, 1.5),
  shs(40, 2),
  shs(50, 2.5),
  shs(60, 3),
  flat(25, 5),
  flat(40, 6),
  chs(42.4, 2.6),
  chs(48.3, 3),
];

export function steelSection(id: string): SteelSection {
  const found = STEEL_SECTIONS.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown steel section "${id}".`);
  return found;
}

export interface SteelOptions {
  stockLengthM?: number;
  kerfMm?: number;
  burglaryBarSection?: string;
  burglaryTieSection?: string;
  postSection?: string;
  railSection?: string;
  balusterSection?: string;
  /** Local code limits, entered by the user. */
  maxClearGapMm?: number;
  minGuardHeightM?: number;
  paintCoats?: number;
  paintCoverageM2PerL?: number;
}

export interface BoardOptions {
  sheetLengthMm?: number;
  sheetWidthMm?: number;
  thicknessMm?: number;
  kerfMm?: number;
  trimMm?: number;
  revealMm?: number;
  baseHeightMm?: number;
  baseDepthMm?: number;
  wallHeightMm?: number;
  wallDepthMm?: number;
  wardrobeDepthMm?: number;
  /** Front board has a grain or decor that must run one way. */
  frontGrain?: boolean;
}

export interface FabricationOptions {
  steel?: SteelOptions;
  board?: BoardOptions;
}

export interface FabricationCheck {
  label: string;
  pass: boolean;
  detail: string;
}

export interface SteelLine {
  sectionId: string;
  label: string;
  pieces: number;
  cutLengthM: number;
  stockLengths: number;
  kg: number;
  overLength: number;
}

export interface FabricationPlan {
  steel: SteelLine[];
  steelKg: number;
  stockLengthM: number;
  paintAreaM2: number;
  paintLitres: number;
  board: {
    carcassSheets: number;
    frontSheets: number;
    carcassYieldPercent: number;
    frontYieldPercent: number;
    parts: number;
    edgeBandingM: number;
    hinges: number;
    sheetLabel: string;
  } | null;
  checks: FabricationCheck[];
  warnings: string[];
}

export interface PackResult {
  sheets: number;
  areaUsedM2: number;
  yieldPercent: number;
}

/**
 * First fit decreasing shelf packing of rectangles onto sheets. Parts are laid
 * in strips across the sheet, with a kerf between parts and a trim margin round
 * the edge. Rotation is allowed only when the board has no grain. It never
 * undercounts a part; a panel saw optimiser may save a sheet.
 */
export function packPanels(
  panels: { l: number; w: number }[],
  sheetL: number,
  sheetW: number,
  kerf: number,
  trim: number,
  rotate: boolean,
): PackResult {
  const usableL = sheetL - 2 * trim;
  const usableW = sheetW - 2 * trim;
  const parts = panels.map((p) =>
    rotate
      ? { l: Math.max(p.l, p.w), w: Math.min(p.l, p.w) }
      : { l: p.l, w: p.w },
  );
  for (const p of parts) {
    const straight = p.l <= usableL && p.w <= usableW;
    const turned = rotate && p.w <= usableL && p.l <= usableW;
    if (!straight && !turned)
      throw new Error(
        `A ${p.l} × ${p.w} mm panel does not fit the ${sheetL} × ${sheetW} mm sheet.`,
      );
    if (!straight) [p.l, p.w] = [p.w, p.l];
  }
  parts.sort((a, b) => b.w - a.w || b.l - a.l);
  const sheets: { strips: { depth: number; used: number }[]; depth: number }[] =
    [];
  let area = 0;
  for (const p of parts) {
    area += p.l * p.w;
    let placed = false;
    for (const sheet of sheets) {
      for (const strip of sheet.strips) {
        if (p.w <= strip.depth && strip.used + kerf + p.l <= usableL) {
          strip.used += kerf + p.l;
          placed = true;
          break;
        }
      }
      if (placed) break;
      if (sheet.depth + kerf + p.w <= usableW) {
        sheet.strips.push({ depth: p.w, used: p.l });
        sheet.depth += kerf + p.w;
        placed = true;
        break;
      }
    }
    if (!placed)
      sheets.push({ strips: [{ depth: p.w, used: p.l }], depth: p.w });
  }
  const sheetArea = (sheetL * sheetW) / 1e6;
  return {
    sheets: sheets.length,
    areaUsedM2: round(area / 1e6, 2),
    yieldPercent: sheets.length
      ? round((area / 1e6 / (sheets.length * sheetArea)) * 100, 1)
      : 0,
  };
}

/** Hinges a concealed-hinge door needs for its height. */
export function hingesForDoor(heightMm: number): number {
  if (heightMm <= 900) return 2;
  if (heightMm <= 1600) return 3;
  if (heightMm <= 2000) return 4;
  return 5;
}

export interface FabricationQuantities {
  burglaryOpenings: { widthM: number; heightM: number; count: number }[];
  burglaryVerticalSpacingM: number;
  burglaryHorizontalSpacingM: number;
  railingRunM: number;
  railingHeightM: number;
  railingPosts: number;
  railingBars: number;
  baseCabinets: number;
  wallUnits: number;
  wardrobeRunM: number;
  wardrobeHeightM: number;
  wardrobeBays: number;
  wardrobeDoors: number;
}

export function planFabrication(
  q: FabricationQuantities,
  options: FabricationOptions,
): FabricationPlan {
  const s = options.steel ?? {};
  const stock = s.stockLengthM && s.stockLengthM > 0 ? s.stockLengthM : 6;
  const kerf = (s.kerfMm ?? 3) / 1000;
  const maxGap = s.maxClearGapMm && s.maxClearGapMm > 0 ? s.maxClearGapMm : 100;
  const minHeight =
    s.minGuardHeightM && s.minGuardHeightM > 0 ? s.minGuardHeightM : 0.9;
  const coats = s.paintCoats ?? 2;
  const coverage =
    s.paintCoverageM2PerL && s.paintCoverageM2PerL > 0
      ? s.paintCoverageM2PerL
      : 10;
  const barSec = steelSection(s.burglaryBarSection ?? "sq16");
  const tieSec = steelSection(s.burglaryTieSection ?? "flat25x5");
  const postSec = steelSection(s.postSection ?? "shs50x2.5");
  const railSec = steelSection(s.railSection ?? "shs40x2");
  const balSec = steelSection(s.balusterSection ?? "sq16");

  const pieces = new Map<string, number[]>();
  const add = (sec: SteelSection, length: number, n: number) => {
    if (length <= 0 || n <= 0) return;
    const list = pieces.get(sec.id) ?? [];
    for (let i = 0; i < n; i++) list.push(round(length, 3));
    pieces.set(sec.id, list);
  };
  const checks: FabricationCheck[] = [];
  const warnings: string[] = [];

  q.burglaryOpenings.forEach((o, i) => {
    if (!(o.widthM > 0 && o.heightM > 0 && o.count > 0)) return;
    const vertical = Math.ceil(o.widthM / q.burglaryVerticalSpacingM) + 1;
    const horizontal = Math.ceil(o.heightM / q.burglaryHorizontalSpacingM) + 1;
    add(barSec, o.heightM, vertical * o.count);
    add(tieSec, o.widthM, horizontal * o.count);
    const gap = (o.widthM * 1000) / (vertical - 1) - barSec.faceMm;
    checks.push({
      label: `Burglary proof ${i + 1}: clear gap between bars`,
      pass: gap <= maxGap,
      detail: `${vertical} bars across ${round(o.widthM * 1000, 0)} mm leave ${round(gap, 0)} mm gaps against your ${maxGap} mm limit.`,
    });
  });

  if (q.railingRunM > 0 && q.railingPosts > 0) {
    const bays = Math.max(1, q.railingPosts - 1);
    add(postSec, q.railingHeightM + 0.1, q.railingPosts);
    add(railSec, q.railingRunM / bays, 2 * bays);
    add(balSec, Math.max(0, q.railingHeightM - 0.15), q.railingBars);
    const clearRun = q.railingRunM * 1000 - q.railingPosts * postSec.faceMm;
    const gap =
      q.railingBars > 0
        ? (clearRun - q.railingBars * balSec.faceMm) / (q.railingBars + bays)
        : clearRun / bays;
    checks.push(
      {
        label: "Railing: guard height",
        pass: q.railingHeightM >= minHeight,
        detail: `${q.railingHeightM} m against your ${minHeight} m minimum.`,
      },
      {
        label: "Railing: clear gap between infill bars",
        pass: gap <= maxGap,
        detail: `${q.railingBars} bars and ${q.railingPosts} posts in ${round(q.railingRunM * 1000, 0)} mm leave about ${round(gap, 0)} mm gaps against your ${maxGap} mm limit.`,
      },
    );
  }

  const steel: SteelLine[] = [];
  let steelKg = 0;
  let paintArea = 0;
  for (const [id, list] of pieces) {
    const sec = steelSection(id);
    const plan = planStockCuts(list, stock, kerf);
    const lengths = plan.bars + plan.overLength.length;
    const kg = round(lengths * stock * sec.kgPerM, 1);
    if (plan.overLength.length)
      warnings.push(
        `${plan.overLength.length} piece(s) of ${sec.label} are longer than the ${stock} m stock and need a splice or a longer length.`,
      );
    steel.push({
      sectionId: id,
      label: sec.label,
      pieces: plan.pieces,
      cutLengthM: plan.totalLength,
      stockLengths: lengths,
      kg,
      overLength: plan.overLength.length,
    });
    steelKg += kg;
    paintArea += plan.totalLength * sec.paintM2PerM;
  }
  if (steel.length)
    warnings.push(
      "Guard loads, post fixings and weld sizes are not checked. The fabricator or an engineer confirms them for the local code.",
    );

  // Board.
  const b = options.board ?? {};
  const sheetL = b.sheetLengthMm ?? 2440;
  const sheetW = b.sheetWidthMm ?? 1220;
  const t = b.thicknessMm ?? 18;
  const bKerf = b.kerfMm ?? 4;
  const trim = b.trimMm ?? 10;
  const reveal = b.revealMm ?? 3;
  const carcass: { l: number; w: number; edge: number }[] = [];
  const fronts: { l: number; w: number; edge: number }[] = [];
  let hinges = 0;
  const box = (
    W: number,
    H: number,
    D: number,
    shelves: number,
    n: number,
    doors: number,
    doorH: number,
  ) => {
    for (let k = 0; k < n; k++) {
      carcass.push({ l: H, w: D, edge: H }, { l: H, w: D, edge: H });
      carcass.push(
        { l: W - 2 * t, w: D, edge: W - 2 * t },
        { l: W - 2 * t, w: D, edge: W - 2 * t },
      );
      for (let i = 0; i < shelves; i++)
        carcass.push({ l: W - 2 * t - 2, w: D - 20, edge: W - 2 * t - 2 });
      const dw = W / doors - reveal;
      for (let d = 0; d < doors; d++) {
        fronts.push({ l: doorH, w: dw, edge: 2 * (doorH + dw) });
        hinges += hingesForDoor(doorH);
      }
    }
  };
  const baseH = b.baseHeightMm ?? 720;
  const wallH = b.wallHeightMm ?? 720;
  box(600, baseH, b.baseDepthMm ?? 560, 1, q.baseCabinets, 1, baseH - reveal);
  box(600, wallH, b.wallDepthMm ?? 320, 2, q.wallUnits, 1, wallH - reveal);
  if (q.wardrobeBays > 0 && q.wardrobeHeightM > 0) {
    const bayW = (q.wardrobeRunM * 1000) / q.wardrobeBays;
    const H = q.wardrobeHeightM * 1000;
    const doorsPerBay = Math.max(
      1,
      Math.round(q.wardrobeDoors / q.wardrobeBays),
    );
    box(
      bayW,
      H,
      b.wardrobeDepthMm ?? 580,
      1,
      q.wardrobeBays,
      doorsPerBay,
      H - reveal,
    );
  }
  let board: FabricationPlan["board"] = null;
  if (carcass.length) {
    const c = packPanels(carcass, sheetL, sheetW, bKerf, trim, true);
    const f = fronts.length
      ? packPanels(fronts, sheetL, sheetW, bKerf, trim, !(b.frontGrain ?? true))
      : { sheets: 0, yieldPercent: 0, areaUsedM2: 0 };
    const edge = [...carcass, ...fronts].reduce((a, p) => a + p.edge, 0) / 1000;
    board = {
      carcassSheets: c.sheets,
      frontSheets: f.sheets,
      carcassYieldPercent: c.yieldPercent,
      frontYieldPercent: f.yieldPercent,
      parts: carcass.length + fronts.length,
      edgeBandingM: round(edge * 1.1, 1),
      hinges,
      sheetLabel: `${t} mm board, ${sheetL} × ${sheetW} mm`,
    };
    const wideDoor = fronts.find((p) => p.w > 600);
    if (wideDoor)
      checks.push({
        label: "Doors: width for concealed hinges",
        pass: false,
        detail: `${round(wideDoor.w, 0)} mm doors are wider than about 600 mm, which most concealed hinges are rated for. Add a door per bay.`,
      });
  }

  return {
    steel,
    steelKg: round(steelKg, 1),
    stockLengthM: stock,
    paintAreaM2: round(paintArea, 2),
    paintLitres: round((paintArea * coats) / coverage, 1),
    board,
    checks,
    warnings,
  };
}
