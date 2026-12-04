/**
 * A room schedule, shared by every template that is really a set of rooms.
 *
 * The templates shipped as one room with fixed numbers: 4 m by 5 m, 3 m high.
 * A visitor with a master bedroom that is not the same size as the second
 * bedroom, two toilets, or a master with an ensuite had to open the calculator
 * and retype everything the template had just filled in, which defeats the
 * template. This module is the shared model behind the editor, so every
 * template measures rooms the same way and the arithmetic is one implementation
 * rather than one per page.
 *
 * Geometry is stated, not inferred: wall area is the perimeter times the wall
 * height, floor area is length times width, and a room's count multiplies both.
 * Nothing here guesses a dimension, and a row that cannot be measured is
 * reported rather than silently dropped.
 */

export type RoomKind =
  | "master_bedroom"
  | "bedroom"
  | "living_room"
  | "kitchen"
  | "dining"
  | "bathroom"
  | "master_bathroom"
  | "toilet"
  | "corridor"
  | "store"
  | "custom";

export interface RoomRow {
  id: string;
  kind: RoomKind;
  /** Free label, used for `custom` and shown beside the kind. */
  label?: string;
  /** How many identical rooms of this size. At least one. */
  count: number;
  lengthM: number;
  widthM: number;
  /** Wall height for this room, metres. */
  wallHeightM: number;
  /** An ensuite: the toilet is inside this room rather than separate. */
  hasEnsuite?: boolean;
}

export const ROOM_LABELS: Record<RoomKind, string> = {
  master_bedroom: "Master bedroom",
  bedroom: "Bedroom",
  living_room: "Living room",
  kitchen: "Kitchen",
  dining: "Dining",
  bathroom: "Bathroom",
  master_bathroom: "Master bathroom",
  toilet: "Toilet",
  corridor: "Corridor",
  store: "Store",
  custom: "Custom room",
};

/**
 * Rooms that are wet areas: a WC, a shower or a bath, and therefore tiled and
 * tanked on the walls. A kitchen has a splashback, not a wet room, so it is not
 * in this set and its wall area is not counted as wet.
 */
const WET_ROOMS: ReadonlySet<RoomKind> = new Set([
  "bathroom",
  "master_bathroom",
  "toilet",
]);

/**
 * A starting schedule a visitor recognises: a master bedroom with its ensuite,
 * two bedrooms, the shared rooms, and one separate toilet. Every value is an
 * editable default, not a claim about their house.
 */
export function defaultSchedule(): RoomRow[] {
  return [
    {
      id: "master",
      kind: "master_bedroom",
      count: 1,
      lengthM: 4.5,
      widthM: 4.0,
      wallHeightM: 3.0,
      hasEnsuite: true,
    },
    {
      id: "bedroom-1",
      kind: "bedroom",
      count: 2,
      lengthM: 3.6,
      widthM: 3.3,
      wallHeightM: 3.0,
    },
    {
      id: "living",
      kind: "living_room",
      count: 1,
      lengthM: 5.0,
      widthM: 4.2,
      wallHeightM: 3.0,
    },
    {
      id: "kitchen",
      kind: "kitchen",
      count: 1,
      lengthM: 3.0,
      widthM: 2.7,
      wallHeightM: 3.0,
    },
    {
      id: "bathroom",
      kind: "bathroom",
      count: 1,
      lengthM: 2.4,
      widthM: 1.8,
      wallHeightM: 2.7,
    },
    {
      id: "toilet",
      kind: "toilet",
      count: 1,
      lengthM: 1.8,
      widthM: 1.5,
      wallHeightM: 2.7,
    },
  ];
}

/** Perimeter of one room of this row, metres: 2 x (length + width). */
export function roomPerimeterM(row: RoomRow): number {
  return 2 * (row.lengthM + row.widthM);
}

/** Floor area of this row, including its count, square metres. */
export function roomFloorAreaM2(row: RoomRow): number {
  return row.lengthM * row.widthM * row.count;
}

/** Wall area of this row, including its count, square metres. */
export function roomWallAreaM2(row: RoomRow): number {
  return roomPerimeterM(row) * row.wallHeightM * row.count;
}

export interface ScheduleTotals {
  /** Total rooms, counting each row's count. */
  rooms: number;
  floorAreaM2: number;
  wallAreaM2: number;
  ceilingAreaM2: number;
  /** Separate toilets plus ensuites: every place with a WC. */
  toilets: number;
  /** Bathrooms, master bathrooms, toilets and ensuites. */
  wetRooms: number;
  /** Wall area of the wet rooms only, for tiling and waterproofing. */
  wetWallAreaM2: number;
}

/**
 * The totals a calculator needs, from the rows a visitor entered.
 *
 * Ceiling area equals floor area: the ceiling covers the same footprint. Wet
 * wall area is kept separate because tiling and tanking are priced on it.
 */
export function scheduleTotals(rows: RoomRow[]): ScheduleTotals {
  const totals: ScheduleTotals = {
    rooms: 0,
    floorAreaM2: 0,
    wallAreaM2: 0,
    ceilingAreaM2: 0,
    toilets: 0,
    wetRooms: 0,
    wetWallAreaM2: 0,
  };
  for (const row of rows) {
    if (!isMeasurable(row)) continue;
    totals.rooms += row.count;
    totals.floorAreaM2 += roomFloorAreaM2(row);
    totals.wallAreaM2 += roomWallAreaM2(row);
    totals.ceilingAreaM2 += roomFloorAreaM2(row);
    if (row.hasEnsuite) {
      totals.toilets += row.count;
      totals.wetRooms += row.count;
    }
    if (WET_ROOMS.has(row.kind)) {
      totals.wetRooms += row.count;
      totals.wetWallAreaM2 += roomWallAreaM2(row);
      if (row.kind === "toilet" || row.kind === "master_bathroom") {
        totals.toilets += row.count;
      }
    }
  }
  return totals;
}

/** True when a row has positive dimensions and a count. */
/**
 * The ensuite pattern every template must carry.
 *
 * A schedule without a WC is not a house, and a schedule whose only WC is a
 * separate toilet has no master ensuite, which is the layout every FRELUX
 * building template ships. Both are checked here so a saved or seeded template
 * cannot quietly drop one.
 */
export function ensuiteIssues(rows: RoomRow[]): string[] {
  const issues: string[] = [];
  if (rows.length === 0) return ["The schedule has no rooms."];

  const wcRooms = rows.filter(
    (row) =>
      WET_ROOMS.has(row.kind) ||
      (row.hasEnsuite === true && row.count > 0),
  );
  if (wcRooms.length === 0) {
    issues.push("No bathroom, toilet or ensuite in the schedule.");
  }

  const ensuiteBedrooms = rows.filter(
    (row) =>
      row.hasEnsuite === true &&
      (row.kind === "master_bedroom" || row.kind === "bedroom"),
  );
  if (ensuiteBedrooms.length === 0) {
    issues.push(
      "No bedroom carries an ensuite. Every template keeps a master bedroom with its own WC.",
    );
  }

  for (const row of rows) {
    if (row.hasEnsuite === true && WET_ROOMS.has(row.kind)) {
      issues.push(
        `${ROOM_LABELS[row.kind]} is marked as an ensuite, but it is already a wet room.`,
      );
    }
  }

  return issues;
}

/** True when the schedule carries the ensuite pattern the templates require. */
export function hasEnsuitePattern(rows: RoomRow[]): boolean {
  return ensuiteIssues(rows).length === 0;
}

export function isMeasurable(row: RoomRow): boolean {
  return (
    Number.isFinite(row.lengthM) &&
    Number.isFinite(row.widthM) &&
    Number.isFinite(row.wallHeightM) &&
    row.lengthM > 0 &&
    row.widthM > 0 &&
    row.wallHeightM > 0 &&
    Number.isFinite(row.count) &&
    row.count >= 1
  );
}

/** Everything wrong with a row, in words the editor can show. */
export function rowErrors(row: RoomRow): string[] {
  const errors: string[] = [];
  const label = ROOM_LABELS[row.kind] ?? "Room";
  if (!(row.lengthM > 0))
    errors.push(`${label}: length must be greater than 0.`);
  if (!(row.widthM > 0)) errors.push(`${label}: width must be greater than 0.`);
  if (!(row.wallHeightM > 0))
    errors.push(`${label}: wall height must be greater than 0.`);
  if (!(row.count >= 1) || !Number.isInteger(row.count))
    errors.push(`${label}: count must be a whole number, at least 1.`);
  return errors;
}

/**
 * The fields a calculator expects, from the schedule totals.
 *
 * Only the families whose input shape is known are mapped. An unknown
 * calculator returns an empty patch rather than a guess, so a schedule can never
 * overwrite a field the engine reads differently.
 */
export function scheduleToTemplateInput(
  calculatorType: string,
  totals: ScheduleTotals,
): Record<string, number> {
  const round2 = (value: number) => Math.round(value * 100) / 100;
  switch (calculatorType) {
    // Plaster and render take a gross wall area directly.
    case "plaster":
    case "plaster_render":
      return { grossAreaM2: round2(totals.wallAreaM2) };
    // Paint and wall finishing are priced on the wall area they cover.
    case "paint":
      return { areaM2: round2(totals.wallAreaM2) };
    // Tile is priced on the floor area it covers.
    case "tile":
      return { areaM2: round2(totals.floorAreaM2) };
    default:
      return {};
  }
}

/* ------------------------------------------------------------------ */
/* Persistence                                                         */
/* ------------------------------------------------------------------ */

/** Where a template's edited schedule is kept between pages. */
export function scheduleStorageKey(templateId: string): string {
  return `frelux:template-rooms:${templateId}`;
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function safeStorage(): StorageLike | null {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return null;
    return window.sessionStorage;
  } catch {
    // A browser that blocks storage must not break the editor.
    return null;
  }
}

export function readStoredSchedule(
  templateId: string,
  storage: StorageLike | null = safeStorage(),
): RoomRow[] | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(scheduleStorageKey(templateId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    const rows = parsed.filter(isRoomRowLike);
    return rows.length > 0 ? rows : null;
  } catch {
    return null;
  }
}

export function writeStoredSchedule(
  templateId: string,
  rows: RoomRow[],
  storage: StorageLike | null = safeStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(scheduleStorageKey(templateId), JSON.stringify(rows));
  } catch {
    // Quota or a blocked store: the schedule simply is not remembered.
  }
}

export function clearStoredSchedule(
  templateId: string,
  storage: StorageLike | null = safeStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(scheduleStorageKey(templateId));
  } catch {
    // Nothing to do.
  }
}

function isRoomRowLike(value: unknown): value is RoomRow {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<RoomRow>;
  return (
    typeof row.id === "string" &&
    typeof row.kind === "string" &&
    row.kind in ROOM_LABELS &&
    typeof row.count === "number" &&
    typeof row.lengthM === "number" &&
    typeof row.widthM === "number" &&
    typeof row.wallHeightM === "number"
  );
}

/** A new row for the editor, with the market's typical wall height. */
export function newRoom(kind: RoomKind, wallHeightM = 3.0): RoomRow {
  const wet = WET_ROOMS.has(kind);
  return {
    id: `${kind}-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 6)}`,
    kind,
    count: 1,
    lengthM: wet ? 2.4 : 3.6,
    widthM: wet ? 1.8 : 3.3,
    wallHeightM,
    hasEnsuite: kind === "master_bedroom" ? true : undefined,
  };
}
