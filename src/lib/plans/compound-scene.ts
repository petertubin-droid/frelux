/**
 * The house in its compound (2026-12-31): a design style for the building's
 * finishes, and a deterministic site around it - boundary wall with a sliding
 * gate, driveway, front walkway, lawn, trees, hedges, garden lights and, on a
 * plot with room for it, a pool with its deck.
 *
 * Everything here is presentation. Nothing is priced or added to a takeoff:
 * the building's quantities come only from the drawn plan.
 *
 * Coordinates are the 3D shell's: metres, x along the plan's width, z along
 * its depth with the front (south) at the far z, y up from the ground floor.
 * The building occupies 0..widthM by 0..depthM.
 */
import type { PresetPlot } from "./preset-document";

export type DesignStyleKey =
  | "classic"
  | "modern-minimal"
  | "tropical-contemporary"
  | "mediterranean-modern"
  | "dark-luxe";

export interface DesignStyle {
  key: DesignStyleKey;
  label: string;
  /** One line on what the look is, for the picker. */
  summary: string;
  /** Null keeps the finish the 3D view already uses for that surface. */
  wall: number | null;
  /** The accent band and the boundary wall's coping. */
  accent: number;
  /** Door leaf colour; null keeps the timber door. */
  door: number | null;
  /** Window and door frame colour. */
  frame: number;
  /** Roof colour on a pitched roof; null keeps the clay tile. */
  roof: number | null;
  /** Boundary wall body colour. */
  fence: number;
  /** Paving: driveway and walkway. */
  paving: number;
  /** Tree crowns: "round" broadleaf, "palm" or "cypress". */
  tree: "round" | "palm" | "cypress";
}

export const DESIGN_STYLES: readonly DesignStyle[] = [
  {
    key: "classic",
    label: "Classic render",
    summary: "The plain rendered finish the 3D view has always shown.",
    wall: null,
    accent: 0xb8aa96,
    door: null,
    frame: 0xf4f1ea,
    roof: null,
    fence: 0xd9d2c5,
    paving: 0xb9b1a4,
    tree: "round",
  },
  {
    key: "modern-minimal",
    label: "Modern minimal",
    summary: "Crisp white walls, a charcoal band, black frames and a pale stone drive.",
    wall: 0xf5f5f2,
    accent: 0x2f3337,
    door: 0x3a3f44,
    frame: 0x1f2326,
    roof: 0x3b4046,
    fence: 0xe9e8e4,
    paving: 0xcfcac1,
    tree: "round",
  },
  {
    key: "tropical-contemporary",
    label: "Tropical contemporary",
    summary: "Warm sand walls, timber accents, bronze frames and palms.",
    wall: 0xe8dcc6,
    accent: 0x8a5a36,
    door: 0x7a4a2a,
    frame: 0x5b4636,
    roof: 0x5f4a3c,
    fence: 0xd8c9ae,
    paving: 0xbfae93,
    tree: "palm",
  },
  {
    key: "mediterranean-modern",
    label: "Mediterranean modern",
    summary: "Lime-washed walls, terracotta roof, olive frames and cypress trees.",
    wall: 0xf3ece0,
    accent: 0xc0764f,
    door: 0x5d6b4a,
    frame: 0x56624a,
    roof: 0xa9573a,
    fence: 0xeadfcd,
    paving: 0xd2c2a5,
    tree: "cypress",
  },
  {
    key: "dark-luxe",
    label: "Dark luxe",
    summary: "Graphite walls, brass accents, black glass frames and a dark drive.",
    wall: 0x4a4d52,
    accent: 0xb08d57,
    door: 0x1d1f22,
    frame: 0x111214,
    roof: 0x2a2c30,
    fence: 0x3e4146,
    paving: 0x6b6b6b,
    tree: "round",
  },
];

export function designStyleOf(key: string | null | undefined): DesignStyle {
  return DESIGN_STYLES.find((style) => style.key === key) ?? DESIGN_STYLES[0];
}

export type CompoundKind =
  | "boundary-wall"
  | "coping"
  | "gate"
  | "pier"
  | "driveway"
  | "walkway"
  | "lawn"
  | "hedge"
  | "tree-trunk"
  | "tree-crown"
  | "lamp-post"
  | "lamp-head"
  | "pool-deck"
  | "pool-water"
  | "accent-band";

export interface CompoundPiece {
  kind: CompoundKind;
  shape: "box" | "sphere" | "cylinder" | "cone";
  /** Minimum corner for a box; centre of the base for round shapes. */
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

/** The land around the house, in shell coordinates. */
export interface CompoundSite {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** True when the land comes from the drawing's own plot. */
  fromPlot: boolean;
}

export interface CompoundOptions {
  /** Wall height of the ground floor, for the accent band. */
  eaveM?: number;
  tree?: DesignStyle["tree"];
  /** Leave the pool out even when there is room. */
  pool?: boolean;
}

/** Margins used when the drawing has no plot: a front yard for the drive. */
export const DEFAULT_MARGINS = { side: 3, rear: 3, front: 7 } as const;
export const BOUNDARY_WALL = { heightM: 1.8, thicknessM: 0.23 } as const;
export const GATE_WIDTH_M = 3.6;
const DRIVE_WIDTH_M = 3.2;
const WALK_WIDTH_M = 1.2;
const POOL = { w: 6, d: 3, deck: 1.2, gap: 1.5 } as const;

const r3 = (value: number) => Math.round(value * 1000) / 1000;

/**
 * The land the compound is laid on. With a plot, the building sits behind its
 * side and rear setbacks, the way the plot check places it; without one, a
 * plain yard is drawn around it.
 */
export function compoundSite(
  building: { widthM: number; depthM: number },
  plot: PresetPlot | null,
): CompoundSite {
  if (plot && plot.widthM > 0 && plot.depthM > 0) {
    const side = Math.max(0, plot.sideSetbackM ?? 0);
    const rear = Math.max(0, plot.rearSetbackM ?? 0);
    const minX = -side;
    const minZ = -rear;
    // A plot smaller than the house still encloses the house.
    const maxX = Math.max(minX + plot.widthM, building.widthM + 0.5);
    const maxZ = Math.max(minZ + plot.depthM, building.depthM + 0.5);
    return { minX: r3(minX), maxX: r3(maxX), minZ: r3(minZ), maxZ: r3(maxZ), fromPlot: true };
  }
  return {
    minX: -DEFAULT_MARGINS.side,
    maxX: r3(building.widthM + DEFAULT_MARGINS.side),
    minZ: -DEFAULT_MARGINS.rear,
    maxZ: r3(building.depthM + DEFAULT_MARGINS.front),
    fromPlot: false,
  };
}

/**
 * The compound pieces for a house of the given footprint. Same input, same
 * pieces, in the same order: no randomness, so a saved image matches the view.
 */
export function buildCompound(
  building: { widthM: number; depthM: number },
  plot: PresetPlot | null,
  options: CompoundOptions = {},
): { site: CompoundSite; pieces: CompoundPiece[] } {
  const site = compoundSite(building, plot);
  const pieces: CompoundPiece[] = [];
  const box = (kind: CompoundKind, x: number, y: number, z: number, w: number, h: number, d: number) => {
    if (w <= 0.001 || h <= 0.001 || d <= 0.001) return;
    pieces.push({ kind, shape: "box", x: r3(x), y: r3(y), z: r3(z), w: r3(w), h: r3(h), d: r3(d) });
  };
  const round = (kind: CompoundKind, shape: CompoundPiece["shape"], x: number, y: number, z: number, w: number, h: number) => {
    pieces.push({ kind, shape, x: r3(x), y: r3(y), z: r3(z), w: r3(w), h: r3(h), d: r3(w) });
  };

  const { minX, maxX, minZ, maxZ } = site;
  const t = BOUNDARY_WALL.thicknessM;
  const H = BOUNDARY_WALL.heightM;
  const landW = maxX - minX;
  const frontYard = maxZ - building.depthM;

  // Lawn over the whole compound, just above the site ground.
  box("lawn", minX, -0.235, minZ, landW, 0.02, maxZ - minZ);

  // Driveway: from the gate in the front wall to the house, set to one side
  // so the walkway can reach the entrance at the middle.
  const driveW = Math.min(DRIVE_WIDTH_M, Math.max(2.4, landW * 0.3));
  const gateW = Math.min(GATE_WIDTH_M, Math.max(driveW + 0.2, landW * 0.32));
  const gateCentre = Math.min(maxX - t - gateW / 2 - 0.3, Math.max(minX + t + gateW / 2 + 0.3, building.widthM * 0.78));
  const gateFrom = gateCentre - gateW / 2;
  const gateTo = gateCentre + gateW / 2;

  // Boundary wall on four sides, with the gate opening in the front.
  box("boundary-wall", minX, -0.22, minZ, landW, H, t); // rear
  box("boundary-wall", minX, -0.22, minZ + t, t, H, maxZ - minZ - 2 * t); // left
  box("boundary-wall", maxX - t, -0.22, minZ + t, t, H, maxZ - minZ - 2 * t); // right
  box("boundary-wall", minX, -0.22, maxZ - t, gateFrom - minX, H, t); // front, left of gate
  box("boundary-wall", gateTo, -0.22, maxZ - t, maxX - gateTo, H, t); // front, right of gate
  for (const piece of pieces.filter((p) => p.kind === "boundary-wall")) {
    box("coping", piece.x - 0.03, piece.y + piece.h, piece.z - 0.03, piece.w + 0.06, 0.06, piece.d + 0.06);
  }
  // Gate piers and a sliding gate leaf, drawn closed.
  box("pier", gateFrom - 0.4, -0.22, maxZ - t - 0.18, 0.4, H + 0.25, t + 0.18);
  box("pier", gateTo, -0.22, maxZ - t - 0.18, 0.4, H + 0.25, t + 0.18);
  box("gate", gateFrom, -0.2, maxZ - t / 2 - 0.03, gateW, H - 0.1, 0.06);

  // Driveway, to the front wall of the house.
  if (frontYard > 1) {
    box("driveway", gateCentre - driveW / 2, -0.222, building.depthM + 0.75, driveW, 0.03, maxZ - t - building.depthM - 0.75);
  }
  // Walkway from the middle of the front to the drive: out from the house,
  // then across to the drive's near edge.
  if (frontYard > 2.5) {
    const doorX = building.widthM / 2;
    const zMid = building.depthM + Math.min(frontYard * 0.45, 2.6);
    const driveLeft = gateCentre - driveW / 2;
    const driveRight = gateCentre + driveW / 2;
    const startZ = building.depthM + 0.75;
    box("walkway", doorX - WALK_WIDTH_M / 2, -0.221, startZ, WALK_WIDTH_M, 0.03, zMid + WALK_WIDTH_M / 2 - startZ);
    if (doorX + WALK_WIDTH_M / 2 < driveLeft) {
      box("walkway", doorX + WALK_WIDTH_M / 2, -0.221, zMid - WALK_WIDTH_M / 2, driveLeft - doorX - WALK_WIDTH_M / 2, 0.03, WALK_WIDTH_M);
    } else if (doorX - WALK_WIDTH_M / 2 > driveRight) {
      box("walkway", driveRight, -0.221, zMid - WALK_WIDTH_M / 2, doorX - WALK_WIDTH_M / 2 - driveRight, 0.03, WALK_WIDTH_M);
    }
  }

  // Hedges along the inside of the side walls, clear of the house.
  const hedgeDepth = 0.6;
  const hedgeFromZ = minZ + t + 0.4;
  const hedgeToZ = maxZ - t - 0.6;
  if (-minX > hedgeDepth + 0.4) {
    box("hedge", minX + t + 0.1, -0.22, hedgeFromZ, hedgeDepth, 0.9, hedgeToZ - hedgeFromZ);
  }
  if (maxX - building.widthM > hedgeDepth + 0.4) {
    box("hedge", maxX - t - 0.1 - hedgeDepth, -0.22, hedgeFromZ, hedgeDepth, 0.9, Math.max(0, building.depthM - hedgeFromZ));
  }

  // Trees: at the front corners of the compound, and behind the house when
  // the back garden is deep enough. Kept clear of the drive and gate.
  const treeSpots: Array<[number, number]> = [];
  const frontTreeZ = maxZ - t - 1.4;
  if (frontYard > 3) {
    if (gateFrom - minX > 2.6) treeSpots.push([minX + t + 1.4, frontTreeZ]);
    if (maxX - gateTo > 2.6) treeSpots.push([maxX - t - 1.4, frontTreeZ]);
  }
  if (-minZ > 2.4) {
    treeSpots.push([minX + landW * 0.2, minZ + t + 1.2]);
    treeSpots.push([minX + landW * 0.8, minZ + t + 1.2]);
  }
  const tree = options.tree ?? "round";
  for (const [x, z] of treeSpots) {
    const trunkH = tree === "palm" ? 4.6 : tree === "cypress" ? 1.2 : 2.2;
    round("tree-trunk", "cylinder", x, -0.22, z, tree === "palm" ? 0.28 : 0.24, trunkH);
    if (tree === "cypress") round("tree-crown", "cone", x, -0.22 + trunkH, z, 1.3, 5.2);
    else if (tree === "palm") round("tree-crown", "sphere", x, -0.22 + trunkH, z, 2.8, 1.1);
    else round("tree-crown", "sphere", x, -0.22 + trunkH, z, 2.8, 2.6);
  }

  // Garden lights either side of the walkway and drive entry.
  const lampZ = maxZ - t - 0.6;
  for (const x of [gateFrom - 0.9, gateTo + 0.9]) {
    if (x > minX + t + 0.3 && x < maxX - t - 0.3) {
      round("lamp-post", "cylinder", x, -0.22, lampZ, 0.08, 1.0);
      round("lamp-head", "sphere", x, 0.78, lampZ, 0.22, 0.22);
    }
  }

  // Pool behind the house, only when the back garden takes it with a deck
  // and a clear path to the boundary wall.
  if (options.pool !== false) {
    const rear = -minZ - t;
    const needed = POOL.d + POOL.deck * 2 + POOL.gap;
    const poolW = Math.min(POOL.w, landW - 2 * t - 2);
    if (rear >= needed && poolW >= 3.5) {
      const deckW = poolW + POOL.deck * 2;
      const deckD = POOL.d + POOL.deck * 2;
      const deckX = minX + (landW - deckW) / 2;
      const deckZ = -POOL.gap - deckD;
      box("pool-deck", deckX, -0.225, deckZ, deckW, 0.04, deckD);
      box("pool-water", deckX + POOL.deck, -0.2, deckZ + POOL.deck, poolW, 0.02, POOL.d);
    }
  }

  // A slim accent band at the eaves of the house.
  const eave = options.eaveM;
  if (eave && eave > 0) {
    const band = 0.22;
    const proud = 0.04;
    box("accent-band", -proud, eave - band, building.depthM - 0.02, building.widthM + proud * 2, band, 0.06 + proud);
    box("accent-band", -proud, eave - band, -0.04 - proud, building.widthM + proud * 2, band, 0.06 + proud);
  }

  return { site, pieces };
}

/** The pieces' footprint area by kind, for behaviour checks and summaries. */
export function compoundAreas(pieces: CompoundPiece[]): Partial<Record<CompoundKind, number>> {
  const out: Partial<Record<CompoundKind, number>> = {};
  for (const piece of pieces) {
    if (piece.shape !== "box") continue;
    out[piece.kind] = r3((out[piece.kind] ?? 0) + piece.w * piece.d);
  }
  return out;
}
