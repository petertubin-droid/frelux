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
  | "dark-luxe"
  | "brick-traditional"
  | "stone-villa"
  | "nordic-timber";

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
  /**
   * What the outer walls are faced with. Partitions and the inside of the
   * model stay plastered; only the outside of the outer walls is clad.
   */
  wallMaterial: WallCladding;
  /** What the boundary wall is built in. */
  fenceMaterial: WallCladding;
  /** Driveway surface: interlocking pavers, concrete pavers or plain concrete. */
  drive: "interlock" | "paving" | "concrete";
  /** Paint on the sample car in the drive. */
  car: number;
}

/** Facing materials the 3D view can draw at real brick and stone sizes. */
export type WallCladding = "plaster" | "brick" | "stone" | "cladding";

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
    wallMaterial: "plaster",
    fenceMaterial: "plaster",
    drive: "interlock",
    car: 0x9aa3ab,
  },
  {
    key: "modern-minimal",
    label: "Modern minimal",
    summary:
      "Crisp white walls, a charcoal band, black frames and a pale stone drive.",
    wall: 0xf5f5f2,
    accent: 0x2f3337,
    door: 0x3a3f44,
    frame: 0x1f2326,
    roof: 0x3b4046,
    fence: 0xe9e8e4,
    paving: 0xcfcac1,
    tree: "round",
    wallMaterial: "plaster",
    fenceMaterial: "plaster",
    drive: "paving",
    car: 0x2b2f33,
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
    wallMaterial: "plaster",
    fenceMaterial: "stone",
    drive: "interlock",
    car: 0xf2f2f0,
  },
  {
    key: "mediterranean-modern",
    label: "Mediterranean modern",
    summary:
      "Lime-washed walls, terracotta roof, olive frames and cypress trees.",
    wall: 0xf3ece0,
    accent: 0xc0764f,
    door: 0x5d6b4a,
    frame: 0x56624a,
    roof: 0xa9573a,
    fence: 0xeadfcd,
    paving: 0xd2c2a5,
    tree: "cypress",
    wallMaterial: "plaster",
    fenceMaterial: "plaster",
    drive: "paving",
    car: 0x6d7f8f,
  },
  {
    key: "dark-luxe",
    label: "Dark luxe",
    summary:
      "Graphite walls, brass accents, black glass frames and a dark drive.",
    wall: 0x4a4d52,
    accent: 0xb08d57,
    door: 0x1d1f22,
    frame: 0x111214,
    roof: 0x2a2c30,
    fence: 0x3e4146,
    paving: 0x6b6b6b,
    tree: "round",
    wallMaterial: "plaster",
    fenceMaterial: "plaster",
    drive: "concrete",
    car: 0x111316,
  },
  {
    key: "brick-traditional",
    label: "Red brick",
    summary:
      "Red facing brick at real brick size, white frames, a slate grey roof and a brick boundary wall.",
    wall: 0xffffff,
    accent: 0xe9e4dc,
    door: 0x24324a,
    frame: 0xf4f2ee,
    roof: 0x4f555c,
    fence: 0xffffff,
    paving: 0xb9b1a4,
    tree: "round",
    wallMaterial: "brick",
    fenceMaterial: "brick",
    drive: "paving",
    car: 0x7a1f24,
  },
  {
    key: "stone-villa",
    label: "Stone villa",
    summary:
      "Coursed natural stone walls, bronze frames, clay roof, stone boundary wall and an interlock drive.",
    wall: 0xffffff,
    accent: 0xd8cbb4,
    door: 0x6a4428,
    frame: 0x4b3a2c,
    roof: 0xa65a3c,
    fence: 0xffffff,
    paving: 0xc8b89c,
    tree: "cypress",
    wallMaterial: "stone",
    fenceMaterial: "stone",
    drive: "interlock",
    car: 0xd9d4c8,
  },
  {
    key: "nordic-timber",
    label: "Nordic timber",
    summary:
      "Vertical timber board cladding, black frames, a dark standing-seam look roof and a pale drive.",
    wall: 0xffffff,
    accent: 0x1f2326,
    door: 0x1d1f22,
    frame: 0x16181a,
    roof: 0x2f3338,
    fence: 0xe7e5e0,
    paving: 0xd6d1c7,
    tree: "cypress",
    wallMaterial: "cladding",
    fenceMaterial: "plaster",
    drive: "concrete",
    car: 0x3f5e4a,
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
  | "accent-band"
  /** Boundary wall pillars at regular bays, with their caps. */
  | "pillar"
  | "pillar-cap"
  /** Raised steel slats on the face of the gate leaf. */
  | "gate-slat"
  /** The street outside the gate, its kerb and the apron into the drive. */
  | "road"
  | "kerb"
  | "street-apron"
  /** Planting beds along the front of the house. */
  | "flower-bed"
  | "shrub"
  | "flower"
  /** A sample car parked in the drive, for scale. */
  | "car-body"
  | "car-glass"
  | "car-wheel"
  /** Sun loungers on the pool deck. */
  | "lounger";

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
  /**
   * Turn about the piece's own centre, radians, applied X then Y then Z.
   * Absent means square to the site. Used for palm fronds and car wheels.
   */
  rot?: [number, number, number];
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
  /** Leave the sample car out of the drive. */
  car?: boolean;
  /** Leave the street outside the gate out. */
  street?: boolean;
}

/** Bay between boundary wall pillars, metres. */
export const PILLAR_BAY_M = 3;
/** The street drawn outside the front wall: verge, kerb and carriageway. */
export const STREET = { vergeM: 1.5, kerbM: 0.15, widthM: 6 } as const;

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
    return {
      minX: r3(minX),
      maxX: r3(maxX),
      minZ: r3(minZ),
      maxZ: r3(maxZ),
      fromPlot: true,
    };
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
  const box = (
    kind: CompoundKind,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => {
    if (w <= 0.001 || h <= 0.001 || d <= 0.001) return;
    pieces.push({
      kind,
      shape: "box",
      x: r3(x),
      y: r3(y),
      z: r3(z),
      w: r3(w),
      h: r3(h),
      d: r3(d),
    });
  };
  const round = (
    kind: CompoundKind,
    shape: CompoundPiece["shape"],
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rot?: [number, number, number],
  ) => {
    const piece: CompoundPiece = {
      kind,
      shape,
      x: r3(x),
      y: r3(y),
      z: r3(z),
      w: r3(w),
      h: r3(h),
      d: r3(w),
    };
    if (rot) piece.rot = [r3(rot[0]), r3(rot[1]), r3(rot[2])];
    pieces.push(piece);
  };
  /** A box given by its centre, turned about that centre. */
  const turned = (
    kind: CompoundKind,
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    rot: [number, number, number],
  ) => {
    pieces.push({
      kind,
      shape: "box",
      x: r3(cx - w / 2),
      y: r3(cy - h / 2),
      z: r3(cz - d / 2),
      w: r3(w),
      h: r3(h),
      d: r3(d),
      rot: [r3(rot[0]), r3(rot[1]), r3(rot[2])],
    });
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
  const gateCentre = Math.min(
    maxX - t - gateW / 2 - 0.3,
    Math.max(minX + t + gateW / 2 + 0.3, building.widthM * 0.78),
  );
  const gateFrom = gateCentre - gateW / 2;
  const gateTo = gateCentre + gateW / 2;

  // Boundary wall on four sides, with the gate opening in the front.
  box("boundary-wall", minX, -0.22, minZ, landW, H, t); // rear
  box("boundary-wall", minX, -0.22, minZ + t, t, H, maxZ - minZ - 2 * t); // left
  box("boundary-wall", maxX - t, -0.22, minZ + t, t, H, maxZ - minZ - 2 * t); // right
  box("boundary-wall", minX, -0.22, maxZ - t, gateFrom - minX, H, t); // front, left of gate
  box("boundary-wall", gateTo, -0.22, maxZ - t, maxX - gateTo, H, t); // front, right of gate
  for (const piece of pieces.filter((p) => p.kind === "boundary-wall")) {
    box(
      "coping",
      piece.x - 0.03,
      piece.y + piece.h,
      piece.z - 0.03,
      piece.w + 0.06,
      0.06,
      piece.d + 0.06,
    );
  }
  // Gate piers and a sliding gate leaf, drawn closed.
  box("pier", gateFrom - 0.4, -0.22, maxZ - t - 0.18, 0.4, H + 0.25, t + 0.18);
  box("pier", gateTo, -0.22, maxZ - t - 0.18, 0.4, H + 0.25, t + 0.18);
  box("gate", gateFrom, -0.2, maxZ - t / 2 - 0.03, gateW, H - 0.1, 0.06);

  // Driveway, to the front wall of the house.
  if (frontYard > 1) {
    box(
      "driveway",
      gateCentre - driveW / 2,
      -0.222,
      building.depthM + 0.75,
      driveW,
      0.03,
      maxZ - t - building.depthM - 0.75,
    );
  }
  // Walkway from the middle of the front to the drive: out from the house,
  // then across to the drive's near edge.
  if (frontYard > 2.5) {
    const doorX = building.widthM / 2;
    const zMid = building.depthM + Math.min(frontYard * 0.45, 2.6);
    const driveLeft = gateCentre - driveW / 2;
    const driveRight = gateCentre + driveW / 2;
    const startZ = building.depthM + 0.75;
    box(
      "walkway",
      doorX - WALK_WIDTH_M / 2,
      -0.221,
      startZ,
      WALK_WIDTH_M,
      0.03,
      zMid + WALK_WIDTH_M / 2 - startZ,
    );
    if (doorX + WALK_WIDTH_M / 2 < driveLeft) {
      box(
        "walkway",
        doorX + WALK_WIDTH_M / 2,
        -0.221,
        zMid - WALK_WIDTH_M / 2,
        driveLeft - doorX - WALK_WIDTH_M / 2,
        0.03,
        WALK_WIDTH_M,
      );
    } else if (doorX - WALK_WIDTH_M / 2 > driveRight) {
      box(
        "walkway",
        driveRight,
        -0.221,
        zMid - WALK_WIDTH_M / 2,
        doorX - WALK_WIDTH_M / 2 - driveRight,
        0.03,
        WALK_WIDTH_M,
      );
    }
  }

  // Hedges along the inside of the side walls, clear of the house.
  const hedgeDepth = 0.6;
  const hedgeFromZ = minZ + t + 0.4;
  const hedgeToZ = maxZ - t - 0.6;
  if (-minX > hedgeDepth + 0.4) {
    box(
      "hedge",
      minX + t + 0.1,
      -0.22,
      hedgeFromZ,
      hedgeDepth,
      0.9,
      hedgeToZ - hedgeFromZ,
    );
  }
  if (maxX - building.widthM > hedgeDepth + 0.4) {
    box(
      "hedge",
      maxX - t - 0.1 - hedgeDepth,
      -0.22,
      hedgeFromZ,
      hedgeDepth,
      0.9,
      Math.max(0, building.depthM - hedgeFromZ),
    );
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
    const base = -0.22;
    round(
      "tree-trunk",
      "cylinder",
      x,
      base,
      z,
      tree === "palm" ? 0.28 : 0.24,
      trunkH,
    );
    if (tree === "cypress") {
      // A tall column with a slimmer spire above it.
      round("tree-crown", "cone", x, base + trunkH, z, 1.3, 4.2);
      round("tree-crown", "cone", x, base + trunkH + 2.6, z, 0.9, 2.8);
    } else if (tree === "palm") {
      // Eight fronds arching out and down from the crown, and the crown knot.
      round("tree-crown", "sphere", x, base + trunkH - 0.2, z, 0.7, 0.6);
      const length = 1.5;
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const reach = length / 2;
        turned(
          "tree-crown",
          x + Math.sin(angle) * reach * 0.9,
          base + trunkH + 0.05,
          z + Math.cos(angle) * reach * 0.9,
          0.42,
          0.05,
          length,
          [0.7, angle, 0],
        );
      }
    } else {
      // A broadleaf crown built from overlapping masses, not one ball.
      round("tree-crown", "sphere", x, base + trunkH, z, 2.6, 2.4);
      round(
        "tree-crown",
        "sphere",
        x - 0.4,
        base + trunkH + 0.5,
        z + 0.3,
        2.0,
        1.9,
      );
      round(
        "tree-crown",
        "sphere",
        x + 0.4,
        base + trunkH + 0.35,
        z - 0.3,
        2.0,
        1.8,
      );
    }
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
      box(
        "pool-water",
        deckX + POOL.deck,
        -0.2,
        deckZ + POOL.deck,
        poolW,
        0.02,
        POOL.d,
      );
      // Two sun loungers on the deck between the pool and the house.
      for (const offset of [0.3, 0.7]) {
        box(
          "lounger",
          deckX + POOL.deck + poolW * offset - 0.9,
          -0.185,
          deckZ + deckD - 0.9,
          1.8,
          0.3,
          0.6,
        );
      }
    }
  }

  // Pillars along the boundary wall at regular bays, flush with its outer
  // face and standing proud on the inside, each with a cap.
  const pillar = 0.4;
  const pillarH = H + 0.12;
  const pillarAt = (x: number, z: number) => {
    box("pillar", x, -0.22, z, pillar, pillarH, pillar);
    box(
      "pillar-cap",
      x - 0.04,
      -0.22 + pillarH,
      z - 0.04,
      pillar + 0.08,
      0.08,
      pillar + 0.08,
    );
  };
  const bays = (from: number, to: number) => {
    const length = to - from;
    if (length < pillar * 2) return [] as number[];
    const count = Math.max(1, Math.round(length / PILLAR_BAY_M));
    return Array.from(
      { length: count + 1 },
      (_, i) => from + ((length - pillar) * i) / count,
    );
  };
  for (const x of bays(minX, maxX)) pillarAt(x, minZ); // rear
  for (const z of bays(minZ, maxZ).slice(1, -1)) {
    pillarAt(minX, z); // left
    pillarAt(maxX - pillar, z); // right
  }
  for (const x of bays(minX, gateFrom - 0.4)) pillarAt(x, maxZ - pillar); // front left
  for (const x of bays(gateTo + 0.4, maxX)) pillarAt(x, maxZ - pillar); // front right

  // Raised slats across the street face of the gate leaf.
  for (let y = 0.05; y < H - 0.25; y += 0.32) {
    box(
      "gate-slat",
      gateFrom + 0.08,
      -0.2 + y,
      maxZ - t / 2 + 0.03,
      gateW - 0.16,
      0.16,
      0.025,
    );
  }

  // The street outside: a grass verge, a kerb, the carriageway, and a paved
  // apron from the gate across the verge.
  if (options.street !== false) {
    const streetFrom = minX - 4;
    const streetW = landW + 8;
    const kerbZ = maxZ + STREET.vergeM;
    box("kerb", streetFrom, -0.235, kerbZ, streetW, 0.15, STREET.kerbM);
    box(
      "road",
      streetFrom,
      -0.235,
      kerbZ + STREET.kerbM,
      streetW,
      0.03,
      STREET.widthM,
    );
    box(
      "street-apron",
      gateCentre - driveW / 2,
      -0.222,
      maxZ,
      driveW,
      0.03,
      STREET.vergeM,
    );
  }

  // Planting beds along the front of the house, either side of the walkway.
  if (frontYard > 2.5) {
    const doorX = building.widthM / 2;
    const bedZ = building.depthM + 0.25;
    const bedD = 0.45;
    const runs: Array<[number, number]> = [
      [0.3, doorX - WALK_WIDTH_M / 2 - 0.2],
      [doorX + WALK_WIDTH_M / 2 + 0.2, building.widthM - 0.3],
    ];
    let n = 0;
    for (const [from, to] of runs) {
      if (to - from < 0.8) continue;
      box("flower-bed", from, -0.22, bedZ, to - from, 0.18, bedD);
      const count = Math.max(1, Math.floor((to - from) / 0.7));
      const step = (to - from) / count;
      for (let i = 0; i < count; i++) {
        const cx = from + step * (i + 0.5);
        const kind: CompoundKind = n++ % 3 === 1 ? "flower" : "shrub";
        round(
          kind,
          "sphere",
          cx,
          -0.06,
          bedZ + bedD / 2,
          kind === "flower" ? 0.34 : 0.42,
          kind === "flower" ? 0.3 : 0.4,
        );
      }
    }
  }

  // A sample car in the drive, nose to the house, when the drive is long
  // enough to park in with room to walk round it.
  const driveLength = maxZ - t - building.depthM - 0.75;
  if (options.car !== false && frontYard > 1 && driveLength >= 5.8) {
    const length = 4.5;
    const width = 1.8;
    const z0 = building.depthM + 0.75 + 0.6;
    const cx = gateCentre;
    const wheelR = 0.32;
    const bodyY = -0.205 + wheelR * 0.55;
    box("car-body", cx - width / 2, bodyY, z0, width, 0.72, length);
    box(
      "car-glass",
      cx - width / 2 + 0.12,
      bodyY + 0.72,
      z0 + 1.05,
      width - 0.24,
      0.5,
      2.3,
    );
    for (const [dx, dz] of [
      [-1, 0.85],
      [1, 0.85],
      [-1, length - 0.85],
      [1, length - 0.85],
    ] as const) {
      // A round piece stands at y + h / 2; the wheel's axle is level, so its
      // base is set to put the axle one radius above the drive.
      round(
        "car-wheel",
        "cylinder",
        cx + dx * (width / 2 - 0.08),
        -0.205 + wheelR - 0.12,
        z0 + dz,
        wheelR * 2,
        0.24,
        [0, 0, Math.PI / 2],
      );
    }
  }

  // A slim accent band at the eaves of the house.
  const eave = options.eaveM;
  if (eave && eave > 0) {
    const band = 0.22;
    const proud = 0.04;
    box(
      "accent-band",
      -proud,
      eave - band,
      building.depthM - 0.02,
      building.widthM + proud * 2,
      band,
      0.06 + proud,
    );
    box(
      "accent-band",
      -proud,
      eave - band,
      -0.04 - proud,
      building.widthM + proud * 2,
      band,
      0.06 + proud,
    );
  }

  return { site, pieces };
}

/** The pieces' footprint area by kind, for behaviour checks and summaries. */
export function compoundAreas(
  pieces: CompoundPiece[],
): Partial<Record<CompoundKind, number>> {
  const out: Partial<Record<CompoundKind, number>> = {};
  for (const piece of pieces) {
    if (piece.shape !== "box") continue;
    out[piece.kind] = r3((out[piece.kind] ?? 0) + piece.w * piece.d);
  }
  return out;
}

/** Pieces drawn on the street outside the boundary wall, not on the land. */
export const STREET_KINDS: ReadonlySet<CompoundKind> = new Set<CompoundKind>([
  "road",
  "kerb",
  "street-apron",
]);

/**
 * The box the camera frames when the compound is shown: centred on the
 * house, so the house stays the subject, and wide enough to take in most of
 * the compound round it. `offsetX` and `offsetZ` move a pose framed on a box
 * at the origin onto this one.
 */
export function compoundFrame(
  building: { widthM: number; depthM: number },
  site: CompoundSite,
  share = 0.62,
): { widthM: number; depthM: number; offsetX: number; offsetZ: number } {
  const cx = building.widthM / 2;
  const cz = building.depthM / 2;
  const halfW = Math.max(
    building.widthM / 2,
    Math.max(cx - site.minX, site.maxX - cx) * share,
  );
  const halfD = Math.max(
    building.depthM / 2,
    Math.max(cz - site.minZ, site.maxZ - cz) * share,
  );
  return {
    widthM: r3(halfW * 2),
    depthM: r3(halfD * 2),
    offsetX: r3(cx - halfW),
    offsetZ: r3(cz - halfD),
  };
}
