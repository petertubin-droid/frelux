/**
 * Lean-to roofs over a lower veranda or porch.
 *
 * A storey building is roofed over its top floor only, except where a veranda
 * or porch on a lower floor stands out beyond the floors above it. That
 * extension gets its own lean-to: one plane, highest against the house wall it
 * leans on (closed there with flashing), falling to a gutter on its open front
 * and raked at its two sides. It carries the main roof's covering and
 * overhang, at a pitch no steeper than LEAN_TO_MAX_PITCH_DEG, so it fits under
 * the upper floor's windows. Under a flat main roof it is still a lean-to:
 * a porch deck needs a fall to shed water as much as the house roof does.
 */
import { roomCorners, type PresetRoom } from "./preset-document";
import { pointInRing, ringArea, type Pt, type Ring } from "./polygon-kernel";
import {
  roofSettingsOf,
  topFloorRooms,
  type ParametricRoof,
  type RoofEave,
  type RoofSettings,
} from "./roof-parametric";
import { storeyLevels } from "./roof-model";
import {
  roofTakeoff,
  type RoofTakeoff,
  type RoofTakeoffOptions,
} from "./roof-takeoff";

/** The space types that get a lean-to when they stand out on a lower floor. */
export const PORCH_SPACE_TYPES = new Set<string>(["veranda", "porch"]);

/** A lean-to is kept low enough to sit under the windows of the floor above. */
export const LEAN_TO_MAX_PITCH_DEG = 15;

export interface PorchRoof {
  /** The veranda or porch it covers. */
  roomId: string;
  roomName: string;
  /** Floor the extension stands on. */
  floor: number;
  /** Height of its wall plate above the plan's origin, metres. */
  eaveM: number;
  /** The lean-to itself, in the same terms as the main roof. */
  roof: ParametricRoof;
}

const clean = (v: number) => Math.round(v * 1e6) / 1e6;

const centreOf = (ring: Ring): Pt => ({
  x: ring.reduce((s, p) => s + p.x, 0) / ring.length,
  y: ring.reduce((s, p) => s + p.y, 0) / ring.length,
});

/**
 * Verandas and porches on a floor below the top one whose middle is not
 * under a room of the top floor. Single-storey plans have none: the main roof
 * already covers every room on the one floor.
 */
export function lowerPorches(rooms: PresetRoom[]): PresetRoom[] {
  const top = topFloorRooms(rooms);
  if (top.floor === 0) return [];
  const upperRings = top.rooms.map(roomCorners);
  return rooms.filter((room) => {
    if (!PORCH_SPACE_TYPES.has(room.spaceType ?? "")) return false;
    if ((room.floor ?? 0) >= top.floor) return false;
    const middle = centreOf(roomCorners(room));
    return !upperRings.some((ring) => pointInRing(middle, ring));
  });
}

/**
 * The side of the porch that leans on the house: the edge whose outside is a
 * room (on its own floor or the one above). When none touches, the side
 * nearest the middle of the house.
 */
function abuttingEdge(
  porch: PresetRoom,
  ring: Ring,
  rooms: PresetRoom[],
): number {
  const centre = centreOf(ring);
  const floor = porch.floor ?? 0;
  const others = rooms
    .filter(
      (room) =>
        room.id !== porch.id &&
        !PORCH_SPACE_TYPES.has(room.spaceType ?? "") &&
        ((room.floor ?? 0) === floor || (room.floor ?? 0) === floor + 1),
    )
    .map(roomCorners);
  let best = -1;
  let bestOverlap = 0;
  for (let i = 0; i < 4; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % 4];
    // Sample just outside the edge at five points along it.
    const mx = (a.x + b.x) / 2 - centre.x;
    const my = (a.y + b.y) / 2 - centre.y;
    const len = Math.hypot(mx, my) || 1;
    const ox = (mx / len) * 0.05;
    const oy = (my / len) * 0.05;
    let hits = 0;
    for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const p = {
        x: a.x + (b.x - a.x) * t + ox,
        y: a.y + (b.y - a.y) * t + oy,
      };
      if (others.some((other) => pointInRing(p, other))) hits += 1;
    }
    if (hits > bestOverlap) {
      best = i;
      bestOverlap = hits;
    }
  }
  if (best >= 0) return best;
  const house = rooms.filter((room) => room.id !== porch.id).map(roomCorners);
  if (house.length === 0) return 0;
  const hc = centreOf(house.flat());
  let nearest = 0;
  let nearestD = Infinity;
  for (let i = 0; i < 4; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % 4];
    const d = Math.hypot((a.x + b.x) / 2 - hc.x, (a.y + b.y) / 2 - hc.y);
    if (d < nearestD) {
      nearest = i;
      nearestD = d;
    }
  }
  return nearest;
}

/** The lean-to over one porch: overhang on its three open sides. */
export function leanToRoof(
  porch: PresetRoom,
  rooms: PresetRoom[],
  rawSettings: Partial<RoofSettings> | undefined,
): ParametricRoof {
  const main = roofSettingsOf(rawSettings);
  const pitchDeg = Math.min(main.pitchDeg, LEAN_TO_MAX_PITCH_DEG);
  const settings: RoofSettings = { ...main, style: "mono", pitchDeg };
  const wall = roomCorners(porch);
  // Walk the ring with positive area so the outward normals are consistent.
  const ring = ringArea(wall) < 0 ? [...wall].reverse() : wall;
  const high = abuttingEdge(porch, ring, rooms);
  const centre = centreOf(ring);
  const o = Math.max(0, main.overhangMm) / 1000;
  const outward = (i: number) => {
    const a = ring[i];
    const b = ring[(i + 1) % 4];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    let nx = dy / len;
    let ny = -dx / len;
    const mx = (a.x + b.x) / 2 - centre.x;
    const my = (a.y + b.y) / 2 - centre.y;
    if (nx * mx + ny * my < 0) {
      nx = -nx;
      ny = -ny;
    }
    return { nx, ny };
  };
  // Each corner moves out along the normals of its two edges, except along
  // the side that leans on the house.
  const grown: Ring = ring.map((p, i) => {
    const before = (i + 3) % 4;
    let x = p.x;
    let y = p.y;
    for (const e of [before, i]) {
      if (e === high) continue;
      const n = outward(e);
      x += n.nx * o;
      y += n.ny * o;
    }
    return { x: clean(x), y: clean(y) };
  });

  const slope = Math.tan((pitchDeg * Math.PI) / 180);
  const cos = Math.cos((pitchDeg * Math.PI) / 180);
  const hn = outward(high);
  const ha = grown[high];
  // Distance inward from the high side, so the low eave is the farthest point.
  const inward = (p: Pt) => -((p.x - ha.x) * hn.nx + (p.y - ha.y) * hn.ny);
  const far = Math.max(...grown.map(inward));
  const height = (p: Pt) => clean(slope * Math.max(0, far - inward(p)));
  const planArea = Math.abs(ringArea(grown));
  const sloped = planArea / cos;
  const eaves: RoofEave[] = grown.map((a, i) => {
    const b = grown[(i + 1) % 4];
    const lengthM = clean(Math.hypot(b.x - a.x, b.y - a.y));
    const n = outward(i);
    const low = (high + 2) % 4;
    const kind: RoofEave["kind"] =
      i === high ? "top" : i === low ? "eave" : "verge";
    return {
      a,
      b,
      lengthM,
      kind,
      edgeLengthM: kind === "verge" ? clean(lengthM / cos) : lengthM,
      outX: clean(n.nx),
      outY: clean(n.ny),
    };
  });
  const runOf = (kind: RoofEave["kind"]) =>
    eaves.filter((e) => e.kind === kind).reduce((s, e) => s + e.edgeLengthM, 0);
  const wallArea = Math.abs(ringArea(ring));
  const wallPerimeter = ring.reduce(
    (s, p, i) =>
      s + Math.hypot(ring[(i + 1) % 4].x - p.x, ring[(i + 1) % 4].y - p.y),
    0,
  );
  return {
    ok: true,
    errors: [],
    warnings: [],
    assumptions: [
      `${porch.name || "The porch"} stands out beyond the floor above, so it has its own lean-to at ${pitchDeg}°, flashed against the house wall.`,
    ],
    settings,
    outline: { outer: grown, holes: [] },
    faces: [
      {
        edge: high,
        pieces: [{ ring: grown, heights: grown.map(height) }],
        planAreaM2: clean(planArea),
        slopedAreaM2: clean(sloped),
        riseM: clean(slope * far),
      },
    ],
    creases: [],
    eaves,
    infills: [],
    riseM: clean(slope * far),
    planAreaM2: clean(planArea),
    slopedAreaM2: clean(sloped),
    ridgeLengthM: 0,
    hipLengthM: 0,
    valleyLengthM: 0,
    eavesPerimeterM: clean(eaves.reduce((s, e) => s + e.lengthM, 0)),
    gutterRunM: clean(runOf("eave")),
    vergeLengthM: clean(runOf("verge")),
    topEdgeM: clean(runOf("top")),
    wallPerimeterM: clean(wallPerimeter),
    wallAreaM2: clean(wallArea),
    // No walls under a lean-to to span: it has rafters, not trusses.
    wallOutline: null,
    topFloor: porch.floor ?? 0,
    roomsOnTopFloor: 1,
  };
}

/**
 * A lean-to's take-off: the main roof's take-off of the same plane, without
 * the truss members a lean-to does not have. Its rafters bear on a ledger
 * against the house wall and a beam on the porch front, so there are no tie
 * beams, struts or ridge beam.
 */
export function leanToTakeoff(
  porch: PorchRoof,
  options: RoofTakeoffOptions = {},
): RoofTakeoff {
  const takeoff = roofTakeoff(porch.roof, options);
  const dropped = new Set(["tie-beams", "king-posts", "struts", "ridge-beam"]);
  const lines = takeoff.lines.filter((line) => !dropped.has(line.key));
  const priced = lines.filter((line) => line.amount !== null);
  return {
    ...takeoff,
    lines,
    subtotal:
      priced.length > 0
        ? Math.round(
            priced.reduce((sum, line) => sum + (line.amount ?? 0), 0) * 100,
          ) / 100
        : null,
    unpriced: takeoff.unpriced.filter((key) => !dropped.has(key)),
  };
}

/** Every lower veranda or porch that stands out, with its lean-to. */
export function porchRoofs(
  rooms: PresetRoom[],
  rawSettings: Partial<RoofSettings> | undefined,
): PorchRoof[] {
  const settings = roofSettingsOf(rawSettings);
  const levels = storeyLevels(rooms);
  return lowerPorches(rooms).map((porch) => {
    const floor = porch.floor ?? 0;
    const base = levels.bases[floor] ?? 0;
    return {
      roomId: porch.id,
      roomName: porch.name,
      floor,
      eaveM: clean(base + (porch.ceilingM || 2.4)),
      roof: leanToRoof(porch, rooms, settings),
    };
  });
}
