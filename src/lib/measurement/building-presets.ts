/**
 * FRELUX BUILDING PRESETS — market-aware whole-house room sets.
 *
 * Serves the "House / Building" mode on the room-based calculators
 * (painting, screeding, tiling surfaces, ...). Instead of a blank
 * single-room form, the user picks a culturally correct house type for
 * THEIR market and gets a complete, editable room breakdown:
 * bedrooms, living room, kitchen, toilets & bathrooms, lobby, store...
 *
 * Architecture:
 * - All room dimensions are stored canonically in METRES (source of truth).
 * - At seed time they convert to the market's display unit
 *   (feet for imperial / Nigeria markets, metres elsewhere) via
 *   presetToRoomDrafts(). The user can then edit any dimension freely.
 * - Every housing profile is pure data; a market maps to a profile via
 *   HOUSING_PROFILE_BY_MARKET. All 32 FRELUX markets are covered.
 * - Reference figures per region: US avg home ~2,000 ft² (master bedroom
 *   ~12×14 ft, secondary ~10×12 ft); UK avg home 85–95 m² (semi-detached
 *   is the most common type, compact 2.4 m ceilings); Nigeria bungalows/
 *   duplexes on 50×100 ft plots (master bedroom ~4.5×4.5 m); India 1–3 BHK
 *   flats (bedrooms ~3.4×3 m); China ~89 m² 3BR apartments; Europe 75–100 m²
 *   homes with 2.6–2.7 m ceiling minimums; Australia among the world's
 *   largest homes (~214 m² avg).
 */

import type { CalculatorContext } from "./units";
import type { MeasurementProject, SpaceType } from "./types";
import { createMeasurementEntry, createMeasurementGroup } from "./factory";
import {
  fillWithCatalogue,
  type ProfileScale,
} from "./building-type-catalogue";

// =========================================================
// Types
// =========================================================

/** One room (or group of identical rooms) inside a preset. */
export interface PresetRoom {
  spaceType: SpaceType;
  /** Display label, e.g. "Bedroom", "Toilet & Bath". */
  label: string;
  /** Canonical length in metres. */
  lengthM: number;
  /** Canonical width in metres. */
  widthM: number;
  /** Wall height in metres for this room. Falls back to the preset height. */
  heightM?: number;
  /** Number of identical rooms of this size. */
  quantity: number;
  /** Default door count for opening deductions. */
  doors: number;
  /** Default window count for opening deductions. */
  windows: number;
  /** Storey this room sits on. 0 is the ground floor. */
  floor?: number;
  /** True when the room is a bath attached to a bedroom. */
  ensuite?: boolean;
  /**
   * True for circulation and common areas that a block of flats shares, so a
   * multi-unit preset counts them once per floor rather than once per flat.
   */
  shared?: boolean;
}

/** A complete house type preset, e.g. "3 Bedroom Bungalow". */
export interface BuildingPreset {
  /** Stable id, unique within its housing profile. */
  id: string;
  /** Market-facing label, e.g. "3 Bedroom Semi-Detached House". */
  label: string;
  /** One-line description shown under the label. */
  description: string;
  /** Number of bedrooms (used for sorting / display badges). */
  bedrooms: number;
  /** Default wall height in metres. */
  wallHeightM: number;
  /** False for non-residential buildings (shops, offices, schools...). */
  residential?: boolean;
  /** Picker grouping; hand-written presets are residential. */
  category?: import("./building-type-catalogue").BuildingCategory;
  /** Storeys in the building. Omitted for a single-storey building. */
  storeys?: number;
  /** Dwelling units the building holds (flats). Omitted for a single home. */
  units?: number;
  /** Units sharing each floor in a block of flats. */
  unitsPerFloor?: number;
  /** Room set. For a block of flats this is ONE unit plus shared areas. */
  rooms: PresetRoom[];
}

export type HousingProfileId =
  | "west_africa"
  | "east_africa"
  | "north_africa"
  | "southern_africa"
  | "gulf"
  | "north_america"
  | "britain"
  | "oceania"
  | "south_asia"
  | "east_asia"
  | "europe"
  | "latam"
  | "southeast_asia";

export type RoomUnitChoice = "feet" | "meters";

/**
 * An opening as it was placed on a wall, in millimetres.
 *
 * The counts below say how many doors and windows a room has; this says how big
 * they are and where they sit. A preset drawn in Plan Studio carries these, so
 * the calculators price the door that was drawn rather than a standard one.
 * A draft without them keeps the counted behaviour and the market's standard
 * size, which is how every preset saved before placement existed still prices.
 */
export interface DraftOpening {
  id: string;
  /** The shared openings model's own categories. */
  category: "window" | "internal_door" | "entrance_door";
  /** Clear opening width, millimetres. */
  widthMm: number;
  /** Clear opening height, millimetres. */
  heightMm: number;
  /** Sill height above finished floor, millimetres. Windows only. */
  sillMm?: number;
  /** The wall it was placed on, in the plan's own orientation. */
  wall?: "north" | "east" | "south" | "west";
  /** Near-edge offset from the wall's start corner, millimetres. */
  offsetMm?: number;
  /** Free text, e.g. "Bathroom door". */
  label?: string;
}

/** A draft room row the calculator UI edits. Unit-dependent. */
export interface RoomDraft {
  id: string;
  spaceType: SpaceType;
  label: string;
  length: number;
  width: number;
  /** Wall height for this room, in the draft's display unit. */
  height: number;
  quantity: number;
  doors: number;
  windows: number;
  /** Storey this draft sits on, when the preset is multi-storey. */
  floor?: number;
  /**
   * Openings placed on this room's walls. When present they decide the sizes and
   * the counts are ignored; when absent the counts stand.
   */
  openings?: DraftOpening[];
}

// =========================================================
// Room builders (keep the preset tables readable)
// =========================================================

const M_TO_FT = 3.280839895;

function room(
  spaceType: SpaceType,
  label: string,
  lengthM: number,
  widthM: number,
  opts: Partial<
    Pick<PresetRoom, "quantity" | "doors" | "windows" | "shared" | "floor">
  > = {},
): PresetRoom {
  return {
    spaceType,
    label,
    lengthM,
    widthM,
    quantity: opts.quantity ?? 1,
    doors:
      opts.doors ??
      (spaceType === "corridor" || spaceType === "staircase" ? 0 : 1),
    shared: opts.shared,
    floor: opts.floor,
    windows:
      opts.windows ??
      (spaceType === "bathroom" ||
      spaceType === "toilet" ||
      spaceType === "store"
        ? 1
        : 1),
  };
}

// =========================================================
// Housing profiles — one per housing culture, all 32 markets covered
// =========================================================

/**
 * WEST AFRICA (NG, GH, CI): bungalows and duplexes on 50×100 ft plots are
 * the reference stock; bedrooms are generous, parlour is the centrepiece.
 */
const WEST_AFRICA: BuildingPreset[] = [
  {
    id: "wa-2br-bungalow",
    label: "2 Bedroom Bungalow",
    description: "Compact family bungalow",
    bedrooms: 2,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Master Bedroom", 3.7, 3.5, { windows: 1 }),
      room("bedroom", "Bedroom", 3.7, 3.5, { quantity: 1 }),
      room("parlour", "Parlour / Living Room", 4.9, 4.3, { windows: 2 }),
      room("dining", "Dining", 3.4, 3.0),
      room("kitchen", "Kitchen", 3.4, 2.8),
      room("toilet", "Toilet & Bath", 2.0, 1.5, { quantity: 1 }),
      room("corridor", "Lobby", 3.0, 1.5, { doors: 0 }),
      room("store", "Store", 1.8, 1.5),
    ],
  },
  {
    id: "wa-3br-bungalow",
    label: "3 Bedroom Bungalow",
    description: "The classic Nigerian family home",
    bedrooms: 3,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Master Bedroom", 4.2, 3.8, { windows: 2 }),
      room("bedroom", "Bedroom", 3.7, 3.5, { quantity: 2 }),
      room("parlour", "Parlour / Living Room", 5.2, 4.6, { windows: 2 }),
      room("dining", "Dining", 3.4, 3.0),
      room("kitchen", "Kitchen", 3.4, 2.8),
      room("toilet", "Toilet & Bath", 2.0, 1.5, { quantity: 2 }),
      room("corridor", "Lobby", 3.6, 1.5, { doors: 0 }),
      room("store", "Store", 1.8, 1.5),
    ],
  },
  {
    id: "wa-4br-duplex",
    label: "4 Bedroom Duplex",
    description: "Two-storey family duplex",
    bedrooms: 4,
    wallHeightM: 3.3,
    rooms: [
      room("bedroom", "Master Bedroom", 4.5, 4.2, { windows: 2 }),
      room("bedroom", "Bedroom", 3.7, 3.5, { quantity: 3 }),
      room("parlour", "Parlour / Living Room", 5.5, 4.9, { windows: 2 }),
      room("dining", "Dining", 3.7, 3.4),
      room("kitchen", "Kitchen", 3.4, 2.8),
      room("toilet", "Toilet & Bath", 2.0, 1.5, { quantity: 3 }),
      room("corridor", "Lobby", 4.2, 1.5, { doors: 0 }),
      room("staircase", "Staircase", 3.0, 1.8, { doors: 0, windows: 0 }),
      room("store", "Store", 1.8, 1.5),
    ],
  },
  {
    id: "wa-5br-duplex",
    label: "5 Bedroom Duplex",
    description: "Large two-storey family duplex",
    bedrooms: 5,
    wallHeightM: 3.3,
    rooms: [
      room("bedroom", "Master Bedroom", 4.9, 4.5, { windows: 2 }),
      room("bedroom", "Bedroom", 3.7, 3.5, { quantity: 4 }),
      room("parlour", "Parlour / Living Room", 6.1, 5.2, { windows: 3 }),
      room("dining", "Dining", 3.7, 3.4),
      room("kitchen", "Kitchen", 3.7, 3.0),
      room("toilet", "Toilet & Bath", 2.0, 1.5, { quantity: 4 }),
      room("corridor", "Lobby", 4.5, 1.5, { doors: 0 }),
      room("staircase", "Staircase", 3.0, 1.8, { doors: 0, windows: 0 }),
      room("store", "Store", 1.8, 1.5),
    ],
  },
  {
    id: "wa-2br-flat",
    label: "2 Bedroom Flat",
    description: "Self-contained apartment flat",
    bedrooms: 2,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Bedroom", 3.7, 3.5, { quantity: 2 }),
      room("living_room", "Living Room", 4.3, 3.7, { windows: 2 }),
      room("kitchen", "Kitchen", 2.8, 2.4),
      room("toilet", "Toilet & Bath", 2.0, 1.5),
      room("store", "Store", 1.5, 1.2),
    ],
  },
  // ---------------------------------------------------------------
  // Tenant houses: the rental stock built to let, not to live in.
  //
  // A block is described as ONE flat plus the shared circulation, with
  // `storeys` and `unitsPerFloor` stating how many times it repeats. The
  // takeoff multiplies the flat's rooms by the number of flats and counts the
  // staircase and common passage once per floor, so a six-flat block costs six
  // kitchens and three staircases rather than one of each.
  //
  // Sizes follow Nigerian practice: a two bedroom flat is roughly 70 to 85 m²
  // gross, a three bedroom about 100 to 115 m², and a room-and-parlour unit
  // about 25 m² with a 12 m² room. The six-flat block matches the common
  // 11.8 m by 23.1 m, 261 m² three-level plan.
  // ---------------------------------------------------------------
  {
    id: "wa-4x2br-flats-2storey",
    label: "4 x 2 Bedroom Flats (2 Storey)",
    description:
      "Four flats, two per floor. All rooms ensuite with a visitors' toilet in each flat.",
    bedrooms: 2,
    wallHeightM: 3.0,
    storeys: 2,
    units: 4,
    unitsPerFloor: 2,
    rooms: [
      room("bedroom", "Master Bedroom", 3.7, 3.5, { windows: 2 }),
      room("bedroom", "Bedroom", 3.4, 3.2),
      room("living_room", "Living Room", 4.5, 4.0, { windows: 2 }),
      room("dining", "Dining", 3.2, 2.8),
      room("kitchen", "Kitchen", 3.0, 2.6),
      room("corridor", "Lobby", 3.0, 1.4, { doors: 0 }),
      room("store", "Store", 1.5, 1.2),
      room("balcony", "Balcony", 3.0, 1.2, { doors: 0, windows: 0 }),
      // Shared by every flat on the floor, counted once per floor.
      room("staircase", "Staircase (shared)", 3.0, 1.8, {
        doors: 0,
        windows: 0,
        shared: true,
      }),
    ],
  },
  {
    id: "wa-6x2br-flats-3storey",
    label: "6 x 2 Bedroom Flats (2 down, 2 middle, 2 up)",
    description:
      "Three levels of two flats each, the standard tenant block. All rooms ensuite with a visitors' toilet.",
    bedrooms: 2,
    wallHeightM: 3.0,
    storeys: 3,
    units: 6,
    unitsPerFloor: 2,
    rooms: [
      room("bedroom", "Master Bedroom", 3.7, 3.5, { windows: 2 }),
      room("bedroom", "Bedroom", 3.4, 3.2),
      room("living_room", "Living Room", 4.5, 4.0, { windows: 2 }),
      room("dining", "Dining", 3.2, 2.8),
      room("kitchen", "Kitchen", 3.0, 2.6),
      room("corridor", "Lobby", 3.0, 1.4, { doors: 0 }),
      room("store", "Store", 1.5, 1.2),
      room("balcony", "Balcony", 3.0, 1.2, { doors: 0, windows: 0 }),
      room("staircase", "Staircase (shared)", 3.0, 1.8, {
        doors: 0,
        windows: 0,
        shared: true,
      }),
    ],
  },
  {
    id: "wa-8x2br-flats-4storey",
    label: "8 x 2 Bedroom Flats (4 Storey)",
    description:
      "Eight flats on four levels, two per floor. The densest common tenant block on a 50 by 100 plot.",
    bedrooms: 2,
    wallHeightM: 3.0,
    storeys: 4,
    units: 8,
    unitsPerFloor: 2,
    rooms: [
      room("bedroom", "Master Bedroom", 3.6, 3.4, { windows: 2 }),
      room("bedroom", "Bedroom", 3.3, 3.1),
      room("living_room", "Living Room", 4.3, 3.9, { windows: 2 }),
      room("dining", "Dining", 3.0, 2.7),
      room("kitchen", "Kitchen", 2.9, 2.5),
      room("corridor", "Lobby", 2.9, 1.4, { doors: 0 }),
      room("store", "Store", 1.4, 1.2),
      room("balcony", "Balcony", 2.9, 1.2, { doors: 0, windows: 0 }),
      room("staircase", "Staircase (shared)", 3.0, 1.8, {
        doors: 0,
        windows: 0,
        shared: true,
      }),
    ],
  },
  {
    id: "wa-6x1br-flats-3storey",
    label: "6 x 1 Bedroom Flats (3 Storey)",
    description:
      "Six one bedroom flats, two per floor. Cheaper rental stock, every unit ensuite.",
    bedrooms: 1,
    wallHeightM: 3.0,
    storeys: 3,
    units: 6,
    unitsPerFloor: 2,
    rooms: [
      room("bedroom", "Bedroom", 3.7, 3.5, { windows: 2 }),
      room("living_room", "Living Room", 4.0, 3.6, { windows: 2 }),
      room("kitchen", "Kitchen", 2.8, 2.4),
      room("corridor", "Lobby", 2.6, 1.3, { doors: 0 }),
      room("balcony", "Balcony", 2.6, 1.2, { doors: 0, windows: 0 }),
      room("staircase", "Staircase (shared)", 3.0, 1.8, {
        doors: 0,
        windows: 0,
        shared: true,
      }),
    ],
  },
  {
    id: "wa-4x3br-flats-2storey",
    label: "4 x 3 Bedroom Flats (2 Storey)",
    description:
      "Four larger flats, two per floor, for family lettings. All rooms ensuite with a visitors' toilet.",
    bedrooms: 3,
    wallHeightM: 3.0,
    storeys: 2,
    units: 4,
    unitsPerFloor: 2,
    rooms: [
      room("bedroom", "Master Bedroom", 4.2, 3.8, { windows: 2 }),
      room("bedroom", "Bedroom", 3.5, 3.3, { quantity: 2 }),
      room("living_room", "Living Room", 5.0, 4.2, { windows: 2 }),
      room("dining", "Dining", 3.4, 3.0),
      room("kitchen", "Kitchen", 3.2, 2.8),
      room("corridor", "Lobby", 3.4, 1.5, { doors: 0 }),
      room("store", "Store", 1.6, 1.3),
      room("balcony", "Balcony", 3.4, 1.2, { doors: 0, windows: 0 }),
      room("staircase", "Staircase (shared)", 3.0, 1.8, {
        doors: 0,
        windows: 0,
        shared: true,
      }),
    ],
  },
  {
    id: "wa-room-and-parlour-block",
    label: "Room and Parlour Block (8 Units)",
    description:
      "Eight room-and-parlour units along a shared passage, the face-me-I-face-you stock. Shared passage counted once.",
    bedrooms: 1,
    wallHeightM: 2.9,
    storeys: 2,
    units: 8,
    unitsPerFloor: 4,
    rooms: [
      room("bedroom", "Room", 4.0, 3.0),
      room("living_room", "Small Parlour", 3.0, 2.6),
      room("kitchen", "Kitchenette", 2.2, 1.8),
      // One passage serves every unit on the floor.
      room("corridor", "Shared Passage", 12.0, 1.5, {
        doors: 0,
        shared: true,
      }),
      // Two storeys need a way up: one shared stair serves the upper floor.
      room("staircase", "Shared Staircase", 3.0, 2.4, {
        doors: 0,
        windows: 0,
        shared: true,
      }),
    ],
  },
  {
    id: "wa-boys-quarters",
    label: "Boys' Quarters (2 Rooms)",
    description:
      "Two room staff quarters with a shared kitchen and bath, the standard outbuilding behind a family house.",
    bedrooms: 2,
    wallHeightM: 2.8,
    rooms: [
      room("bedroom", "Room", 3.4, 3.0),
      room("bedroom", "Room", 3.4, 3.0),
      room("kitchen", "Shared Kitchen", 2.4, 1.8),
      room("corridor", "Veranda", 5.6, 1.5, { doors: 0 }),
    ],
  },
  {
    id: "wa-self-contained",
    label: "Mini Flat (Self-Contained)",
    description: "One-room self-contained unit",
    bedrooms: 1,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Room", 4.0, 3.5),
      room("kitchen", "Kitchenette", 2.4, 1.8),
      room("toilet", "Toilet & Bath", 1.8, 1.2),
    ],
  },
];

/**
 * EAST AFRICA (KE, TZ, ET): bungalows, maisonettes and apartments.
 */
const EAST_AFRICA: BuildingPreset[] = [
  {
    id: "ea-2br-bungalow",
    label: "2 Bedroom Bungalow",
    description: "Compact single-storey home",
    bedrooms: 2,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Master Bedroom", 3.5, 3.2),
      room("bedroom", "Bedroom", 3.2, 3.0),
      room("living_room", "Living Room", 4.0, 3.5, { windows: 2 }),
      room("dining", "Dining", 3.0, 3.0),
      room("kitchen", "Kitchen", 3.0, 2.5),
      room("bathroom", "Bathroom", 2.0, 1.5),
      room("corridor", "Hallway", 3.0, 1.2, { doors: 0 }),
    ],
  },
  {
    id: "ea-3br-bungalow",
    label: "3 Bedroom Bungalow",
    description: "Family bungalow",
    bedrooms: 3,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Master Bedroom", 3.8, 3.4),
      room("bedroom", "Bedroom", 3.2, 3.0, { quantity: 2 }),
      room("living_room", "Living Room", 4.5, 3.8, { windows: 2 }),
      room("dining", "Dining", 3.2, 3.0),
      room("kitchen", "Kitchen", 3.0, 2.5),
      room("bathroom", "Bathroom", 2.0, 1.5, { quantity: 2 }),
      room("corridor", "Hallway", 3.5, 1.2, { doors: 0 }),
    ],
  },
  {
    id: "ea-4br-maisonette",
    label: "4 Bedroom Maisonette",
    description: "Two-storey family home",
    bedrooms: 4,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Master Bedroom", 4.0, 3.5),
      room("bedroom", "Bedroom", 3.2, 3.0, { quantity: 3 }),
      room("living_room", "Living Room", 4.5, 4.0, { windows: 2 }),
      room("dining", "Dining", 3.4, 3.0),
      room("kitchen", "Kitchen", 3.2, 2.7),
      room("bathroom", "Bathroom", 2.0, 1.5, { quantity: 3 }),
      room("staircase", "Staircase", 2.7, 1.5, { doors: 0, windows: 0 }),
    ],
  },
  {
    id: "ea-3br-apartment",
    label: "3 Bedroom Apartment",
    description: "Multi-storey apartment unit",
    bedrooms: 3,
    wallHeightM: 2.6,
    rooms: [
      room("bedroom", "Master Bedroom", 3.5, 3.2),
      room("bedroom", "Bedroom", 3.0, 2.7, { quantity: 2 }),
      room("living_room", "Living Room", 4.2, 3.5, { windows: 2 }),
      room("kitchen", "Kitchen", 2.7, 2.4),
      room("bathroom", "Bathroom", 2.0, 1.5, { quantity: 2 }),
    ],
  },
  {
    id: "ea-bedsitter",
    label: "Bedsitter / Studio",
    description: "Single-room studio unit",
    bedrooms: 1,
    wallHeightM: 2.6,
    rooms: [
      room("bedroom", "Bedsitter", 4.0, 3.2, { windows: 2 }),
      room("kitchen", "Kitchenette", 2.0, 1.5),
      room("bathroom", "Bathroom", 1.8, 1.2),
    ],
  },
];

/**
 * NORTH AFRICA (EG): apartment buildings and villas with a reception salon.
 */
const NORTH_AFRICA: BuildingPreset[] = [
  {
    id: "na-2br-apartment",
    label: "2 Bedroom Apartment",
    description: "Typical city apartment",
    bedrooms: 2,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Master Bedroom", 3.6, 3.4),
      room("bedroom", "Bedroom", 3.2, 3.0),
      room("living_room", "Reception / Living Room", 4.5, 4.0, { windows: 2 }),
      room("dining", "Dining", 3.2, 3.0),
      room("kitchen", "Kitchen", 3.0, 2.5),
      room("bathroom", "Bathroom", 2.0, 1.6),
    ],
  },
  {
    id: "na-3br-apartment",
    label: "3 Bedroom Apartment",
    description: "Family apartment",
    bedrooms: 3,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Master Bedroom", 3.8, 3.6),
      room("bedroom", "Bedroom", 3.2, 3.0, { quantity: 2 }),
      room("living_room", "Reception / Living Room", 5.0, 4.2, { windows: 2 }),
      room("dining", "Dining", 3.4, 3.0),
      room("kitchen", "Kitchen", 3.0, 2.5),
      room("bathroom", "Bathroom", 2.0, 1.6, { quantity: 2 }),
    ],
  },
  {
    id: "na-4br-villa",
    label: "4 Bedroom Villa",
    description: "Standalone family villa",
    bedrooms: 4,
    wallHeightM: 3.2,
    rooms: [
      room("bedroom", "Master Bedroom", 4.2, 3.8),
      room("bedroom", "Bedroom", 3.2, 3.0, { quantity: 3 }),
      room("living_room", "Reception / Living Room", 5.5, 4.5, { windows: 3 }),
      room("dining", "Dining", 3.6, 3.2),
      room("kitchen", "Kitchen", 3.4, 2.8),
      room("bathroom", "Bathroom", 2.0, 1.6, { quantity: 3 }),
      room("staircase", "Staircase", 2.7, 1.5, { doors: 0, windows: 0 }),
    ],
  },
  {
    id: "na-3br-duplex",
    label: "3 Bedroom Duplex",
    description: "Two-storey family home",
    bedrooms: 3,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Master Bedroom", 4.0, 3.6),
      room("bedroom", "Bedroom", 3.2, 3.0, { quantity: 2 }),
      room("living_room", "Reception / Living Room", 5.0, 4.0, { windows: 2 }),
      room("dining", "Dining", 3.4, 3.0),
      room("kitchen", "Kitchen", 3.0, 2.5),
      room("bathroom", "Bathroom", 2.0, 1.6, { quantity: 2 }),
      room("staircase", "Staircase", 2.7, 1.5, { doors: 0, windows: 0 }),
    ],
  },
  {
    id: "na-studio",
    label: "Studio Apartment",
    description: "Single-room apartment",
    bedrooms: 1,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Studio Room", 4.0, 3.5, { windows: 2 }),
      room("kitchen", "Kitchenette", 2.2, 1.8),
      room("bathroom", "Bathroom", 1.8, 1.2),
    ],
  },
];

/**
 * SOUTHERN AFRICA (ZA): freestanding houses, townhouse clusters, apartments.
 */
const SOUTHERN_AFRICA: BuildingPreset[] = [
  {
    id: "sa-2br-apartment",
    label: "2 Bedroom Apartment",
    description: "Flat or simplex unit",
    bedrooms: 2,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Master Bedroom", 3.3, 3.0),
      room("bedroom", "Bedroom", 3.0, 2.7),
      room("living_room", "Lounge", 4.2, 3.6, { windows: 2 }),
      room("kitchen", "Kitchen", 3.0, 2.7),
      room("bathroom", "Bathroom", 2.2, 1.8),
    ],
  },
  {
    id: "sa-3br-house",
    label: "3 Bedroom House",
    description: "Freestanding family home",
    bedrooms: 3,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Master Bedroom", 3.6, 3.3),
      room("bedroom", "Bedroom", 3.3, 3.0, { quantity: 2 }),
      room("living_room", "Lounge", 4.5, 4.0, { windows: 2 }),
      room("dining", "Dining Room", 3.2, 2.8),
      room("kitchen", "Kitchen", 3.4, 3.0),
      room("bathroom", "Bathroom", 2.2, 1.8, { quantity: 2 }),
      room("corridor", "Passage", 3.5, 1.1, { doors: 0 }),
    ],
  },
  {
    id: "sa-4br-double-storey",
    label: "4 Bedroom Double-Storey House",
    description: "Large two-storey home",
    bedrooms: 4,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Master Bedroom", 4.0, 3.6),
      room("bedroom", "Bedroom", 3.3, 3.0, { quantity: 3 }),
      room("living_room", "Lounge", 5.0, 4.2, { windows: 2 }),
      room("dining", "Dining Room", 3.6, 3.2),
      room("kitchen", "Kitchen", 3.6, 3.0),
      room("bathroom", "Bathroom", 2.2, 1.8, { quantity: 3 }),
      room("staircase", "Staircase", 2.7, 1.5, { doors: 0, windows: 0 }),
    ],
  },
  {
    id: "sa-3br-townhouse",
    label: "3 Bedroom Townhouse",
    description: "Two-storey cluster / complex unit",
    bedrooms: 3,
    wallHeightM: 2.7,
    storeys: 2,
    rooms: [
      room("bedroom", "Master Bedroom", 3.3, 3.0),
      room("bedroom", "Bedroom", 3.0, 2.7, { quantity: 2 }),
      room("living_room", "Lounge / Dining", 4.0, 3.5, { windows: 2 }),
      room("kitchen", "Kitchen", 3.0, 2.7),
      room("bathroom", "Bathroom", 2.0, 1.6, { quantity: 2 }),
      room("staircase", "Staircase", 2.7, 1.0, { doors: 0, windows: 0 }),
    ],
  },
  {
    id: "sa-bachelor",
    label: "Bachelor Flat / Studio",
    description: "Single-room unit",
    bedrooms: 1,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Bachelor Unit", 3.8, 3.2, { windows: 1 }),
      room("kitchen", "Kitchenette", 2.2, 1.8),
      room("bathroom", "Bathroom", 1.8, 1.4),
    ],
  },
];

/**
 * GULF (AE, SA): spacious villas with a majlis salon, apartments for cities.
 */
const GULF: BuildingPreset[] = [
  {
    id: "gulf-3br-villa",
    label: "3 Bedroom Villa",
    description: "Family villa with majlis",
    bedrooms: 3,
    wallHeightM: 3.2,
    rooms: [
      room("bedroom", "Master Bedroom", 4.2, 4.0),
      room("bedroom", "Bedroom", 3.8, 3.5, { quantity: 2 }),
      room("living_room", "Majlis / Living Room", 5.5, 4.5, { windows: 2 }),
      room("dining", "Dining", 3.8, 3.2),
      room("kitchen", "Kitchen", 3.5, 3.0),
      room("bathroom", "Bathroom", 2.4, 2.0, { quantity: 2 }),
      room("corridor", "Hallway", 4.0, 1.4, { doors: 0 }),
    ],
  },
  {
    id: "gulf-5br-villa",
    label: "5 Bedroom Villa",
    description: "Large family villa",
    bedrooms: 5,
    wallHeightM: 3.2,
    rooms: [
      room("bedroom", "Master Bedroom", 5.0, 4.5),
      room("bedroom", "Bedroom", 3.8, 3.5, { quantity: 4 }),
      room("living_room", "Majlis / Living Room", 6.5, 5.0, { windows: 3 }),
      room("living_room", "Family Living Room", 5.0, 4.2, { windows: 2 }),
      room("dining", "Dining", 4.0, 3.5),
      room("kitchen", "Kitchen", 3.8, 3.2),
      room("bathroom", "Bathroom", 2.4, 2.0, { quantity: 4 }),
      room("staircase", "Staircase", 3.0, 1.8, { doors: 0, windows: 0 }),
    ],
  },
  {
    id: "gulf-4br-villa",
    label: "4 Bedroom Villa",
    description: "Spacious family villa",
    bedrooms: 4,
    wallHeightM: 3.2,
    rooms: [
      room("bedroom", "Master Bedroom", 4.5, 4.2),
      room("bedroom", "Bedroom", 3.8, 3.5, { quantity: 3 }),
      room("living_room", "Majlis / Living Room", 6.0, 4.8, { windows: 2 }),
      room("dining", "Dining", 4.0, 3.5),
      room("kitchen", "Kitchen", 3.6, 3.0),
      room("bathroom", "Bathroom", 2.4, 2.0, { quantity: 3 }),
      room("corridor", "Hallway", 4.0, 1.4, { doors: 0 }),
    ],
  },
  {
    id: "gulf-2br-apartment",
    label: "2 Bedroom Apartment",
    description: "City apartment",
    bedrooms: 2,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Master Bedroom", 4.0, 3.6),
      room("bedroom", "Bedroom", 3.4, 3.0),
      room("living_room", "Living Room", 4.5, 4.0, { windows: 2 }),
      room("kitchen", "Kitchen", 3.0, 2.7),
      room("bathroom", "Bathroom", 2.2, 1.8, { quantity: 2 }),
    ],
  },
  {
    id: "gulf-studio",
    label: "Studio Apartment",
    description: "Single-room unit",
    bedrooms: 1,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Studio Room", 4.5, 3.5, { windows: 2 }),
      room("kitchen", "Kitchenette", 2.4, 1.8),
      room("bathroom", "Bathroom", 2.0, 1.5),
    ],
  },
];

/**
 * NORTH AMERICA (US, CA): ranch homes, two-storey colonials, townhouses,
 * condos. Reference sizes: master ~12×14 ft, secondary ~10×12 ft,
 * living ~14×18 ft. Displayed in feet.
 */
const NORTH_AMERICA: BuildingPreset[] = [
  {
    id: "na3br-ranch",
    label: "3 Bedroom Ranch",
    description: "Single-storey family home",
    bedrooms: 3,
    wallHeightM: 2.44,
    rooms: [
      room("bedroom", "Primary Bedroom", 3.7, 3.4, { windows: 2 }),
      room("bedroom", "Bedroom", 3.4, 3.0, { quantity: 2 }),
      room("living_room", "Living Room", 5.5, 4.3, { windows: 2 }),
      room("dining", "Dining Room", 3.7, 3.0),
      room("kitchen", "Kitchen", 3.7, 3.0),
      room("bathroom", "Full Bathroom", 2.4, 2.1, { quantity: 2 }),
      room("corridor", "Hallway", 4.5, 1.2, { doors: 0 }),
    ],
  },
  {
    id: "na4br-colonial",
    label: "4 Bedroom Two-Storey Home",
    description: "Classic colonial-style home",
    bedrooms: 4,
    wallHeightM: 2.44,
    rooms: [
      room("bedroom", "Primary Bedroom", 4.3, 3.7, { windows: 2 }),
      room("bedroom", "Bedroom", 3.4, 3.0, { quantity: 3 }),
      room("living_room", "Living Room", 6.1, 4.3, { windows: 2 }),
      room("dining", "Dining Room", 4.0, 3.4),
      room("kitchen", "Kitchen", 4.0, 3.4),
      room("bathroom", "Full Bathroom", 2.4, 2.1, { quantity: 3 }),
      room("staircase", "Staircase", 2.7, 1.1, { doors: 0, windows: 0 }),
      room("corridor", "Hallway", 4.5, 1.2, { doors: 0 }),
    ],
  },
  {
    id: "na-2br-condo",
    label: "2 Bedroom Condo / Apartment",
    description: "Apartment unit",
    bedrooms: 2,
    wallHeightM: 2.6,
    rooms: [
      room("bedroom", "Primary Bedroom", 3.7, 3.4),
      room("bedroom", "Bedroom", 3.4, 3.0),
      room("living_room", "Living Room", 4.9, 3.7, { windows: 2 }),
      room("kitchen", "Kitchen", 3.4, 3.0),
      room("bathroom", "Bathroom", 2.4, 2.1, { quantity: 2 }),
    ],
  },
  {
    id: "na-3br-townhouse",
    label: "3 Bedroom Townhouse",
    description: "Multi-storey attached home",
    bedrooms: 3,
    wallHeightM: 2.44,
    rooms: [
      room("bedroom", "Primary Bedroom", 3.7, 3.4),
      room("bedroom", "Bedroom", 3.4, 3.0, { quantity: 2 }),
      room("living_room", "Living Room", 4.6, 3.7, { windows: 2 }),
      room("kitchen", "Kitchen", 3.4, 3.0),
      room("dining", "Dining Area", 3.4, 3.0),
      room("bathroom", "Bathroom", 2.4, 2.1, { quantity: 2 }),
      room("staircase", "Staircase", 2.7, 1.1, { doors: 0, windows: 0 }),
    ],
  },
  {
    id: "na-studio",
    label: "Studio Apartment",
    description: "Single-room unit",
    bedrooms: 1,
    wallHeightM: 2.6,
    rooms: [
      room("bedroom", "Studio", 4.6, 4.0, { windows: 2 }),
      room("kitchen", "Kitchenette", 2.7, 2.0),
      room("bathroom", "Bathroom", 2.1, 1.5),
    ],
  },
];

/**
 * BRITAIN (GB): terraced, semi-detached (most common type), detached houses,
 * bungalows and flats. Compact rooms, ~2.4 m ceilings.
 */
const BRITAIN: BuildingPreset[] = [
  {
    id: "uk-2br-terraced",
    label: "2 Bedroom Terraced House",
    description: "Classic mid-terrace",
    bedrooms: 2,
    wallHeightM: 2.4,
    rooms: [
      room("bedroom", "Main Bedroom", 3.4, 3.0),
      room("bedroom", "Second Bedroom", 3.0, 2.7),
      room("living_room", "Living Room", 4.0, 3.5, { windows: 1 }),
      room("kitchen", "Kitchen / Dining", 3.4, 3.0),
      room("bathroom", "Bathroom", 2.0, 1.8),
    ],
  },
  {
    id: "uk-3br-semi",
    label: "3 Bedroom Semi-Detached House",
    description: "Britain's most common home",
    bedrooms: 3,
    wallHeightM: 2.4,
    rooms: [
      room("bedroom", "Main Bedroom", 3.5, 3.4),
      room("bedroom", "Bedroom", 3.2, 2.7, { quantity: 2 }),
      room("living_room", "Living Room", 4.2, 3.6, { windows: 1 }),
      room("dining", "Dining Room", 3.2, 3.0),
      room("kitchen", "Kitchen", 3.2, 2.8),
      room("bathroom", "Bathroom", 2.0, 1.8),
      room("corridor", "Hallway", 3.5, 1.0, { doors: 0 }),
    ],
  },
  {
    id: "uk-4br-detached",
    label: "4 Bedroom Detached House",
    description: "Larger detached family home",
    bedrooms: 4,
    wallHeightM: 2.4,
    rooms: [
      room("bedroom", "Main Bedroom", 4.0, 3.5),
      room("bedroom", "Bedroom", 3.2, 3.0, { quantity: 3 }),
      room("living_room", "Living Room", 4.5, 4.0, { windows: 1 }),
      room("dining", "Dining Room", 3.4, 3.2),
      room("kitchen", "Kitchen / Breakfast", 4.0, 3.2),
      room("bathroom", "Bathroom", 2.2, 2.0, { quantity: 2 }),
      room("corridor", "Hallway", 4.0, 1.0, { doors: 0 }),
    ],
  },
  {
    id: "uk-2br-flat",
    label: "2 Bedroom Flat",
    description: "Apartment flat",
    bedrooms: 2,
    wallHeightM: 2.4,
    rooms: [
      room("bedroom", "Main Bedroom", 3.4, 3.0),
      room("bedroom", "Second Bedroom", 3.0, 2.7),
      room("living_room", "Living Room", 4.0, 3.5, { windows: 1 }),
      room("kitchen", "Kitchen", 2.7, 2.4),
      room("bathroom", "Bathroom", 2.0, 1.8),
    ],
  },
  {
    id: "uk-2br-bungalow",
    label: "2 Bedroom Bungalow",
    description: "Single-storey home",
    bedrooms: 2,
    wallHeightM: 2.4,
    rooms: [
      room("bedroom", "Main Bedroom", 3.6, 3.2),
      room("bedroom", "Second Bedroom", 3.2, 3.0),
      room("living_room", "Lounge", 4.2, 3.6, { windows: 1 }),
      room("kitchen", "Kitchen", 3.0, 2.7),
      room("bathroom", "Bathroom", 2.0, 1.8),
    ],
  },
];

/**
 * OCEANIA (AU, NZ): among the world's largest homes (~214 m² average).
 */
const OCEANIA: BuildingPreset[] = [
  {
    id: "oce-3br-house",
    label: "3 Bedroom House",
    description: "Single-storey family home",
    bedrooms: 3,
    wallHeightM: 2.4,
    rooms: [
      room("bedroom", "Main Bedroom", 3.8, 3.5),
      room("bedroom", "Bedroom", 3.3, 3.0, { quantity: 2 }),
      room("living_room", "Living Room", 5.0, 4.2, { windows: 2 }),
      room("dining", "Dining", 3.6, 3.2),
      room("kitchen", "Kitchen", 3.6, 3.0),
      room("bathroom", "Bathroom", 2.5, 2.0, { quantity: 2 }),
      room("corridor", "Hallway", 4.0, 1.1, { doors: 0 }),
    ],
  },
  {
    id: "oce-4br-double-storey",
    label: "4 Bedroom Double-Storey Home",
    description: "Two-storey family home",
    bedrooms: 4,
    wallHeightM: 2.4,
    rooms: [
      room("bedroom", "Main Bedroom", 4.2, 3.8),
      room("bedroom", "Bedroom", 3.3, 3.0, { quantity: 3 }),
      room("living_room", "Living Room", 5.5, 4.5, { windows: 2 }),
      room("dining", "Dining", 3.8, 3.4),
      room("kitchen", "Kitchen", 4.0, 3.2),
      room("bathroom", "Bathroom", 2.5, 2.0, { quantity: 3 }),
      room("staircase", "Staircase", 2.7, 1.2, { doors: 0, windows: 0 }),
    ],
  },
  {
    id: "oce-2br-unit",
    label: "2 Bedroom Unit / Apartment",
    description: "Apartment or unit",
    bedrooms: 2,
    wallHeightM: 2.4,
    rooms: [
      room("bedroom", "Main Bedroom", 3.5, 3.2),
      room("bedroom", "Second Bedroom", 3.2, 3.0),
      room("living_room", "Living Room", 4.2, 3.6, { windows: 2 }),
      room("kitchen", "Kitchen", 3.0, 2.7),
      room("bathroom", "Bathroom", 2.2, 1.8),
    ],
  },
  {
    id: "oce-1br-unit",
    label: "1 Bedroom Unit",
    description: "Compact apartment",
    bedrooms: 1,
    wallHeightM: 2.4,
    rooms: [
      room("bedroom", "Bedroom", 3.2, 3.0),
      room("living_room", "Living Room", 3.8, 3.4, { windows: 2 }),
      room("kitchen", "Kitchen", 2.7, 2.4),
      room("bathroom", "Bathroom", 2.0, 1.6),
    ],
  },
  {
    id: "oce-3br-townhouse",
    label: "3 Bedroom Townhouse",
    description: "Attached multi-storey home",
    bedrooms: 3,
    wallHeightM: 2.4,
    rooms: [
      room("bedroom", "Main Bedroom", 3.5, 3.2),
      room("bedroom", "Bedroom", 3.2, 3.0, { quantity: 2 }),
      room("living_room", "Living / Dining", 4.2, 3.6, { windows: 2 }),
      room("kitchen", "Kitchen", 3.2, 2.7),
      room("bathroom", "Bathroom", 2.2, 1.8, { quantity: 2 }),
      room("staircase", "Staircase", 2.7, 1.2, { doors: 0, windows: 0 }),
    ],
  },
];

/**
 * SOUTH ASIA (IN): 1–3 BHK flats and independent houses.
 * Reference: bedrooms ~11×11 ft, living ~12×11 ft, kitchen ~9×7 ft.
 */
const SOUTH_ASIA: BuildingPreset[] = [
  {
    id: "in-1bhk",
    label: "1 BHK Flat",
    description: "One bedroom, hall and kitchen",
    bedrooms: 1,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Bedroom", 3.4, 3.0),
      room("living_room", "Hall / Living Room", 3.7, 3.4, { windows: 1 }),
      room("kitchen", "Kitchen", 2.7, 2.1),
      room("bathroom", "Bathroom", 1.8, 1.5),
    ],
  },
  {
    id: "in-2bhk",
    label: "2 BHK Flat",
    description: "Two bedroom family flat",
    bedrooms: 2,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Master Bedroom", 3.7, 3.4),
      room("bedroom", "Bedroom", 3.4, 3.0),
      room("living_room", "Hall / Living Room", 4.0, 3.7, { windows: 1 }),
      room("dining", "Dining", 2.7, 2.4),
      room("kitchen", "Kitchen", 2.7, 2.1),
      room("bathroom", "Bathroom", 1.8, 1.5, { quantity: 2 }),
    ],
  },
  {
    id: "in-3bhk",
    label: "3 BHK Flat",
    description: "Three bedroom family flat",
    bedrooms: 3,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Master Bedroom", 4.0, 3.7),
      room("bedroom", "Bedroom", 3.4, 3.0, { quantity: 2 }),
      room("living_room", "Hall / Living Room", 4.3, 4.0, { windows: 1 }),
      room("dining", "Dining", 3.0, 2.7),
      room("kitchen", "Kitchen", 3.0, 2.4),
      room("bathroom", "Bathroom", 1.8, 1.5, { quantity: 3 }),
    ],
  },
  {
    id: "in-4bhk",
    label: "4 BHK Flat",
    description: "Large family flat",
    bedrooms: 4,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Master Bedroom", 4.3, 4.0),
      room("bedroom", "Bedroom", 3.4, 3.0, { quantity: 3 }),
      room("living_room", "Hall / Living Room", 4.6, 4.3, { windows: 1 }),
      room("dining", "Dining", 3.2, 3.0),
      room("kitchen", "Kitchen", 3.2, 2.7),
      room("bathroom", "Bathroom", 1.8, 1.5, { quantity: 4 }),
    ],
  },
  {
    id: "in-independent-house",
    label: "3 Bedroom Independent House",
    description: "Standalone family house",
    bedrooms: 3,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Master Bedroom", 4.0, 3.7),
      room("bedroom", "Bedroom", 3.4, 3.0, { quantity: 2 }),
      room("living_room", "Hall / Living Room", 4.6, 4.0, { windows: 2 }),
      room("dining", "Dining", 3.0, 2.7),
      room("kitchen", "Kitchen", 3.2, 2.7),
      room("bathroom", "Bathroom", 1.8, 1.5, { quantity: 3 }),
      room("store", "Store / Pooja", 1.8, 1.5),
    ],
  },
];

/**
 * EAST ASIA (CN, JP, KR, SG): apartment living dominates. Reference:
 * a ~89 m² 3BR Chinese apartment; compact kitchens and bathrooms.
 */
const EAST_ASIA: BuildingPreset[] = [
  {
    id: "ea2-1br-apartment",
    label: "1 Bedroom Apartment",
    description: "Compact city apartment",
    bedrooms: 1,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Bedroom", 3.3, 3.0),
      room("living_room", "Living / Dining", 3.9, 3.3, { windows: 1 }),
      room("kitchen", "Kitchen", 2.4, 1.8),
      room("bathroom", "Bathroom", 2.1, 1.5),
    ],
  },
  {
    id: "ea2-2br-apartment",
    label: "2 Bedroom Apartment",
    description: "Family apartment",
    bedrooms: 2,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Master Bedroom", 3.6, 3.3),
      room("bedroom", "Bedroom", 3.0, 2.7),
      room("living_room", "Living / Dining", 4.2, 3.6, { windows: 1 }),
      room("kitchen", "Kitchen", 2.7, 2.1),
      room("bathroom", "Bathroom", 2.1, 1.5, { quantity: 2 }),
    ],
  },
  {
    id: "ea2-3br-apartment",
    label: "3 Bedroom Apartment",
    description: "Typical ~90 m² family apartment",
    bedrooms: 3,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Master Bedroom", 3.6, 3.6),
      room("bedroom", "Bedroom", 3.3, 3.0),
      room("bedroom", "Small Bedroom", 2.7, 2.4),
      room("living_room", "Living / Dining", 4.5, 3.9, { windows: 1 }),
      room("kitchen", "Kitchen", 2.7, 2.1),
      room("bathroom", "Bathroom", 2.1, 1.5, { quantity: 2 }),
    ],
  },
  {
    id: "ea2-studio",
    label: "Studio Apartment",
    description: "Compact single-room unit",
    bedrooms: 1,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Studio", 3.6, 3.0, { windows: 1 }),
      room("kitchen", "Kitchenette", 2.0, 1.5),
      room("bathroom", "Bathroom", 1.8, 1.2),
    ],
  },
  {
    id: "ea2-4br-apartment",
    label: "4 Bedroom Apartment",
    description: "Large family apartment",
    bedrooms: 4,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Master Bedroom", 4.2, 3.9),
      room("bedroom", "Bedroom", 3.3, 3.0, { quantity: 2 }),
      room("bedroom", "Small Bedroom", 2.7, 2.4),
      room("living_room", "Living / Dining", 5.1, 4.2, { windows: 2 }),
      room("kitchen", "Kitchen", 3.0, 2.4),
      room("bathroom", "Bathroom", 2.1, 1.5, { quantity: 3 }),
    ],
  },
];

/**
 * EUROPE (DE, FR, ES, IT, NL, PL, SE, CH, TR): 2–4 room flats and compact
 * houses. Reference ceiling minimums 2.6–2.7 m; homes 75–100 m².
 */
const EUROPE: BuildingPreset[] = [
  {
    id: "eu-studio",
    label: "Studio Apartment",
    description: "Single-room apartment",
    bedrooms: 1,
    wallHeightM: 2.6,
    rooms: [
      room("bedroom", "Studio Room", 4.2, 3.5, { windows: 1 }),
      room("kitchen", "Kitchenette", 2.4, 2.0),
      room("bathroom", "Bathroom", 2.0, 1.6),
    ],
  },
  {
    id: "eu-2-room-apartment",
    label: "2 Room Apartment",
    description: "One bedroom + living room",
    bedrooms: 1,
    wallHeightM: 2.6,
    rooms: [
      room("bedroom", "Bedroom", 3.5, 3.0),
      room("living_room", "Living Room", 4.2, 3.6, { windows: 1 }),
      room("kitchen", "Kitchen", 2.7, 2.4),
      room("bathroom", "Bathroom", 2.2, 1.8),
    ],
  },
  {
    id: "eu-3-room-apartment",
    label: "3 Room Apartment",
    description: "Two bedroom family flat",
    bedrooms: 2,
    wallHeightM: 2.6,
    rooms: [
      room("bedroom", "Master Bedroom", 3.8, 3.4),
      room("bedroom", "Bedroom", 3.2, 3.0),
      room("living_room", "Living Room", 4.5, 4.0, { windows: 1 }),
      room("kitchen", "Kitchen", 3.0, 2.7),
      room("bathroom", "Bathroom", 2.2, 1.8),
      room("corridor", "Hallway", 3.0, 1.2, { doors: 0 }),
    ],
  },
  {
    id: "eu-4-room-apartment",
    label: "4 Room Apartment",
    description: "Three bedroom family flat",
    bedrooms: 3,
    wallHeightM: 2.6,
    rooms: [
      room("bedroom", "Master Bedroom", 4.0, 3.6),
      room("bedroom", "Bedroom", 3.2, 3.0, { quantity: 2 }),
      room("living_room", "Living Room", 5.0, 4.2, { windows: 1 }),
      room("dining", "Dining", 3.2, 3.0),
      room("kitchen", "Kitchen", 3.0, 2.7),
      room("bathroom", "Bathroom", 2.2, 1.8, { quantity: 2 }),
    ],
  },
  {
    id: "eu-terraced-house",
    label: "4 Bedroom Terraced House",
    description: "Row house family home",
    bedrooms: 4,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Master Bedroom", 3.8, 3.5),
      room("bedroom", "Bedroom", 3.2, 3.0, { quantity: 3 }),
      room("living_room", "Living Room", 4.8, 4.2, { windows: 1 }),
      room("dining", "Dining", 3.4, 3.0),
      room("kitchen", "Kitchen", 3.4, 3.0),
      room("bathroom", "Bathroom", 2.4, 2.0, { quantity: 2 }),
      room("staircase", "Staircase", 2.5, 1.2, { doors: 0, windows: 0 }),
    ],
  },
];

/**
 * LATIN AMERICA (BR, MX): apartments and houses, compact rooms.
 */
const LATAM: BuildingPreset[] = [
  {
    id: "la-studio",
    label: "Studio / Eficiência",
    description: "Single-room apartment",
    bedrooms: 1,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Studio", 4.0, 3.5, { windows: 1 }),
      room("kitchen", "Kitchenette", 2.4, 1.8),
      room("bathroom", "Bathroom", 2.0, 1.5),
    ],
  },
  {
    id: "la-2br-apartment",
    label: "2 Bedroom Apartment",
    description: "Two bedroom apartment",
    bedrooms: 2,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Master Bedroom", 3.4, 3.2),
      room("bedroom", "Bedroom", 3.0, 2.8),
      room("living_room", "Living Room", 4.0, 3.5, { windows: 1 }),
      room("kitchen", "Kitchen", 2.7, 2.4),
      room("bathroom", "Bathroom", 2.0, 1.6),
    ],
  },
  {
    id: "la-3br-apartment",
    label: "3 Bedroom Apartment",
    description: "Family apartment",
    bedrooms: 3,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Master Bedroom", 3.6, 3.4),
      room("bedroom", "Bedroom", 3.2, 3.0, { quantity: 2 }),
      room("living_room", "Living / Dining", 4.5, 4.0, { windows: 1 }),
      room("kitchen", "Kitchen", 3.0, 2.7),
      room("bathroom", "Bathroom", 2.0, 1.6, { quantity: 2 }),
    ],
  },
  {
    id: "la-1br-apartment",
    label: "1 Bedroom Apartment",
    description: "Compact apartment",
    bedrooms: 1,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Bedroom", 3.2, 2.8),
      room("living_room", "Living Room", 3.8, 3.2, { windows: 1 }),
      room("kitchen", "Kitchenette", 2.4, 2.0),
      room("bathroom", "Bathroom", 2.0, 1.5),
    ],
  },
  {
    id: "la-3br-house",
    label: "3 Bedroom House",
    description: "Standalone family house",
    bedrooms: 3,
    wallHeightM: 2.7,
    rooms: [
      room("bedroom", "Master Bedroom", 3.6, 3.4),
      room("bedroom", "Bedroom", 3.2, 3.0, { quantity: 2 }),
      room("living_room", "Living Room", 4.5, 4.0, { windows: 2 }),
      room("dining", "Dining", 3.2, 3.0),
      room("kitchen", "Kitchen", 3.2, 2.8),
      room("bathroom", "Bathroom", 2.2, 1.8, { quantity: 2 }),
      room("store", "Utility / Laundry", 2.0, 1.5),
    ],
  },
];

/**
 * SOUTHEAST ASIA (ID): rumah houses and apartments.
 */
const SOUTHEAST_ASIA: BuildingPreset[] = [
  {
    id: "se-2br-house",
    label: "2 Bedroom House (Rumah)",
    description: "Small family house",
    bedrooms: 2,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Master Bedroom", 3.4, 3.2),
      room("bedroom", "Bedroom", 3.0, 3.0),
      room("living_room", "Living Room", 3.8, 3.2, { windows: 1 }),
      room("kitchen", "Kitchen", 2.7, 2.2),
      room("bathroom", "Bathroom", 1.8, 1.5),
    ],
  },
  {
    id: "se-3br-house",
    label: "3 Bedroom House (Rumah)",
    description: "Family house",
    bedrooms: 3,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Master Bedroom", 3.6, 3.4),
      room("bedroom", "Bedroom", 3.2, 3.0, { quantity: 2 }),
      room("living_room", "Living Room", 4.2, 3.6, { windows: 1 }),
      room("dining", "Dining", 3.0, 2.7),
      room("kitchen", "Kitchen", 3.0, 2.4),
      room("bathroom", "Bathroom", 1.8, 1.5, { quantity: 2 }),
    ],
  },
  {
    id: "se-4br-house",
    label: "4 Bedroom House (Rumah)",
    description: "Large family house",
    bedrooms: 4,
    wallHeightM: 3.0,
    rooms: [
      room("bedroom", "Master Bedroom", 4.0, 3.6),
      room("bedroom", "Bedroom", 3.2, 3.0, { quantity: 3 }),
      room("living_room", "Living Room", 4.5, 4.0, { windows: 2 }),
      room("dining", "Dining", 3.2, 2.8),
      room("kitchen", "Kitchen", 3.0, 2.5),
      room("bathroom", "Bathroom", 1.8, 1.5, { quantity: 3 }),
      room("corridor", "Hallway", 3.5, 1.2, { doors: 0 }),
    ],
  },
  {
    id: "se-studio",
    label: "Studio Apartment",
    description: "Single-room unit",
    bedrooms: 1,
    wallHeightM: 2.8,
    rooms: [
      room("bedroom", "Studio", 3.6, 3.2, { windows: 1 }),
      room("kitchen", "Kitchenette", 2.0, 1.5),
      room("bathroom", "Bathroom", 1.6, 1.2),
    ],
  },
  {
    id: "se-2br-apartment",
    label: "2 Bedroom Apartment",
    description: "Apartment unit",
    bedrooms: 2,
    wallHeightM: 2.8,
    rooms: [
      room("bedroom", "Master Bedroom", 3.4, 3.0),
      room("bedroom", "Bedroom", 3.0, 2.7),
      room("living_room", "Living / Dining", 3.8, 3.4, { windows: 1 }),
      room("kitchen", "Kitchen", 2.4, 1.8),
      room("bathroom", "Bathroom", 1.8, 1.4),
    ],
  },
];

// =========================================================
// Market → profile mapping (all 32 FRELUX markets)
// =========================================================

// =========================================================
// Range completion — every market offers 20 building types
// =========================================================

/**
 * How each housing profile scales the shared building programmes. A courtyard
 * house in Lagos is drawn larger than a Tokyo flat; the plans are the same, the
 * numbers differ. One row per profile, no per-country copies.
 */
const PROFILE_SCALE: Record<HousingProfileId, ProfileScale> = {
  west_africa: {
    bedroom: 1.0,
    living: 1.0,
    kitchen: 1.0,
    wet: 1.0,
    service: 1.0,
    commercial: 1.0,
    wallHeight: 1.0,
  },
  east_africa: {
    bedroom: 0.95,
    living: 0.95,
    kitchen: 0.95,
    wet: 0.95,
    service: 0.95,
    commercial: 0.95,
    wallHeight: 0.97,
  },
  north_africa: {
    bedroom: 0.95,
    living: 1.0,
    kitchen: 0.95,
    wet: 0.9,
    service: 0.95,
    commercial: 1.0,
    wallHeight: 1.0,
  },
  southern_africa: {
    bedroom: 0.95,
    living: 0.95,
    kitchen: 0.95,
    wet: 0.9,
    service: 0.95,
    commercial: 1.0,
    wallHeight: 0.9,
  },
  gulf: {
    bedroom: 1.05,
    living: 1.1,
    kitchen: 1.0,
    wet: 1.0,
    service: 1.05,
    commercial: 1.1,
    wallHeight: 1.07,
  },
  north_america: {
    bedroom: 1.15,
    living: 1.2,
    kitchen: 1.15,
    wet: 1.05,
    service: 1.15,
    commercial: 1.15,
    wallHeight: 0.9,
  },
  britain: {
    bedroom: 0.9,
    living: 0.9,
    kitchen: 0.9,
    wet: 0.85,
    service: 0.9,
    commercial: 0.95,
    wallHeight: 0.83,
  },
  oceania: {
    bedroom: 1.05,
    living: 1.1,
    kitchen: 1.05,
    wet: 1.0,
    service: 1.05,
    commercial: 1.05,
    wallHeight: 0.85,
  },
  south_asia: {
    bedroom: 0.85,
    living: 0.85,
    kitchen: 0.85,
    wet: 0.85,
    service: 0.85,
    commercial: 0.9,
    wallHeight: 1.0,
  },
  east_asia: {
    bedroom: 0.8,
    living: 0.8,
    kitchen: 0.85,
    wet: 0.8,
    service: 0.8,
    commercial: 0.85,
    wallHeight: 0.87,
  },
  europe: {
    bedroom: 0.95,
    living: 0.95,
    kitchen: 0.95,
    wet: 0.9,
    service: 0.95,
    commercial: 1.0,
    wallHeight: 0.87,
  },
  latam: {
    bedroom: 0.9,
    living: 0.9,
    kitchen: 0.9,
    wet: 0.9,
    service: 0.9,
    commercial: 0.95,
    wallHeight: 0.9,
  },
  southeast_asia: {
    bedroom: 0.85,
    living: 0.85,
    kitchen: 0.85,
    wet: 0.85,
    service: 0.85,
    commercial: 0.9,
    wallHeight: 0.9,
  },
};

/** Id prefix per profile, matching the hand-written presets above. */
const PROFILE_ID_PREFIX: Record<HousingProfileId, string> = {
  west_africa: "wa",
  east_africa: "ea",
  north_africa: "na",
  southern_africa: "sa",
  gulf: "gulf",
  north_america: "nam",
  britain: "uk",
  oceania: "oce",
  south_asia: "in",
  east_asia: "ase",
  europe: "eu",
  latam: "la",
  southeast_asia: "se",
};

/** Building types offered per market: the 5 to 6 tuned presets plus the rest. */
/**
 * Every bedroom gets its own ensuite bath, and a family home keeps one
 * visitors' toilet off the parlour.
 *
 * The hand-written tables and the catalogue programmes both listed a pool of
 * shared "Toilet & Bath" rooms, which under-counts wet areas on a modern
 * Nigerian build: the stock being built and rented today is described as "all
 * rooms ensuite with a visitors' toilet". Rather than hand-editing fifty room
 * sets and letting them drift, the rule is applied once here, so a preset
 * cannot be added without it.
 *
 * Nothing is invented beyond the wet rooms: a preset with no bedrooms (shop,
 * office, warehouse) is returned untouched, and every dimension stays
 * editable in the calculator.
 */
export function withEnsuiteBaths(preset: BuildingPreset): BuildingPreset {
  const bedrooms = preset.rooms.filter((r) => r.spaceType === "bedroom");
  if (bedrooms.length === 0) return preset;

  // Drop the pooled wet rooms; they are rebuilt per bedroom below.
  const withoutPooled = preset.rooms.filter(
    (r) => r.spaceType !== "toilet" && r.spaceType !== "bathroom",
  );

  const ensuites: PresetRoom[] = bedrooms.map((bedroom) => {
    const isMaster = /master/i.test(bedroom.label);
    return {
      spaceType: "toilet" as SpaceType,
      label: `Ensuite (${bedroom.label})`,
      // A master ensuite takes a shower; secondary ensuites are tighter.
      lengthM: isMaster ? 2.4 : 2.0,
      widthM: isMaster ? 1.8 : 1.5,
      quantity: bedroom.quantity,
      doors: 1,
      windows: 1,
      floor: bedroom.floor,
      ensuite: true,
    };
  });

  // A visitors' toilet belongs to homes that receive guests, which is to say
  // the ones with a parlour, living room or dining space.
  // In a block the listed flat repeats, so each flat keeps its own visitors'
  // toilet, as a West African flat with a parlour normally has.
  const hasReception = preset.rooms.some((r) =>
    ["parlour", "living_room", "dining"].includes(r.spaceType),
  );
  const visitors: PresetRoom[] = hasReception
    ? [
        {
          spaceType: "toilet" as SpaceType,
          label: "Visitors' Toilet",
          lengthM: 1.8,
          widthM: 1.4,
          quantity: 1,
          doors: 1,
          windows: 1,
          floor: 0,
          ensuite: false,
        },
      ]
    : [];

  return {
    ...preset,
    rooms: [...withoutPooled, ...ensuites, ...visitors],
  };
}

/**
 * Put every room on a storey.
 *
 * A duplex listed its rooms flat, so nothing in the data said which floor a
 * bedroom was on and a per-floor cost could not be shown. Ground floor takes
 * the reception, kitchen, service and circulation; the bedrooms and their
 * ensuites are spread over the upper storeys in the order they are listed, so
 * the master lands upstairs where a duplex puts it.
 */
export function assignFloors(preset: BuildingPreset): BuildingPreset {
  const storeys = preset.storeys ?? 1;

  // A block of flats repeats the same units on every floor, so its room list
  // is the per-floor set. Spreading those rooms across storeys would leave
  // upper floors empty and under-count the building.
  if (preset.units && preset.units > 1) {
    return { ...preset, rooms: preset.rooms.map((r) => ({ ...r, floor: 0 })) };
  }

  if (storeys <= 1) {
    return { ...preset, rooms: preset.rooms.map((r) => ({ ...r, floor: 0 })) };
  }

  const groundTypes: SpaceType[] = [
    "parlour",
    "living_room",
    "dining",
    "kitchen",
    "store",
    "garage",
    "corridor",
  ];

  // Shops below, a flat above: in a mixed-use building the whole dwelling sits
  // upstairs, not only its bedrooms, so the trading floor keeps the ground.
  const mixedUse = preset.residential === false && preset.bedrooms > 0;
  const dwellingTypes: SpaceType[] = ["living_room", "kitchen", "dining"];
  const goesUp = (r: PresetRoom) =>
    r.spaceType === "bedroom" ||
    Boolean(r.ensuite) ||
    (mixedUse && dwellingTypes.includes(r.spaceType));
  const upper = preset.rooms.filter(goesUp);
  const ground = preset.rooms.filter((r) => !goesUp(r));

  // Spread the upper rooms evenly across the storeys above ground.
  const upperStoreys = storeys - 1;
  const perStorey = Math.ceil(upper.length / Math.max(1, upperStoreys));
  const flooredUpper = upper.map((room, index) => ({
    ...room,
    floor: 1 + Math.min(upperStoreys - 1, Math.floor(index / perStorey)),
  }));

  const flooredGround = ground.map((room) => ({
    ...room,
    floor: groundTypes.includes(room.spaceType) || room.shared ? 0 : 0,
  }));

  return { ...preset, rooms: [...flooredGround, ...flooredUpper] };
}

/**
 * How many storeys a template has, read from its own data in this order:
 *
 * 1. `storeys` stated on the template
 * 2. a block of flats: flats / flats per floor
 * 3. the highest `floor` a room is placed on
 * 4. an explicit storey count in the label or description ("3-storey")
 * 5. a two-storey building type by definition (duplex, maisonette, townhouse,
 *    "two-storey")
 * 6. a staircase in the room list, which only a building of two or more
 *    storeys has
 * 7. otherwise one storey
 *
 * A flat, apartment, condo, studio or penthouse is ONE dwelling on one level;
 * the block it sits in has storeys, the dwelling does not. The earlier rule
 * that read "apartment" or "flat" as two storeys halved the footprint of 122
 * templates, so it is gone.
 */
export function resolvePresetStoreys(preset: BuildingPreset): number {
  if (preset.storeys && preset.storeys > 0) return Math.floor(preset.storeys);
  const units = Math.max(1, Math.floor(preset.units ?? 1));
  if (units > 1) {
    const perFloor = Math.max(1, Math.floor(preset.unitsPerFloor ?? units));
    return Math.max(1, Math.ceil(units / perFloor));
  }
  const floors = preset.rooms
    .map((r) => r.floor)
    .filter((f): f is number => typeof f === "number" && Number.isFinite(f));
  if (floors.length > 0 && Math.max(...floors) > 0) {
    return Math.floor(Math.max(...floors)) + 1;
  }
  const text = `${preset.label} ${preset.description}`.toLowerCase();
  const numeric = text.match(/\b(\d{1,3})[- ]stor(?:e)?y\b/);
  if (numeric) return Math.max(1, Number(numeric[1]));
  const words: Record<string, number> = { three: 3, four: 4, five: 5 };
  const worded = text.match(/\b(three|four|five)[- ]stor(?:e)?y\b/);
  if (worded) return words[worded[1]];
  if (
    /duplex|maisonette|double[- ]stor(?:e)?y|two[- ]stor(?:e)?y|town ?house/.test(
      text,
    )
  ) {
    return 2;
  }
  if (preset.rooms.some((r) => r.spaceType === "staircase")) return 2;
  return 1;
}

/** Every template states its storeys, so no tool has to guess them. */
function inferStoreys(preset: BuildingPreset): BuildingPreset {
  return { ...preset, storeys: resolvePresetStoreys(preset) };
}

/** Apply the upgrades to a profile's preset list. */
function upgradeProfilePresets(presets: BuildingPreset[]): BuildingPreset[] {
  return presets.map((preset) =>
    assignFloors(withEnsuiteBaths(inferStoreys(preset))),
  );
}

/** Total dwellings a preset represents: flats per floor times storeys. */
export function presetDwellingUnits(preset: BuildingPreset): number {
  if (preset.units) return preset.units;
  if (preset.unitsPerFloor && preset.storeys) {
    return preset.unitsPerFloor * preset.storeys;
  }
  return 1;
}

/** Per-floor room counts and floor areas, for showing a cost floor by floor. */
export function presetFloorBreakdown(
  preset: BuildingPreset,
): Array<{ floor: number; rooms: number; areaM2: number }> {
  const storeys = preset.storeys ?? 1;

  // A block repeats its per-floor set on every storey, so each floor costs the
  // same and the building costs that times the number of storeys.
  if (preset.units && preset.units > 1) {
    const perFloor = preset.unitsPerFloor ?? preset.units;
    let rooms = 0;
    let areaM2 = 0;
    for (const room of preset.rooms) {
      const copies = room.shared ? room.quantity : room.quantity * perFloor;
      rooms += copies;
      areaM2 += copies * room.lengthM * room.widthM;
    }
    return Array.from({ length: storeys }, (_, floor) => ({
      floor,
      rooms,
      areaM2,
    }));
  }

  const units = presetDwellingUnits(preset);
  const floors = new Map<number, { rooms: number; areaM2: number }>();
  for (const room of preset.rooms) {
    const floor = room.floor ?? 0;
    const entry = floors.get(floor) ?? { rooms: 0, areaM2: 0 };
    const copies = room.shared ? room.quantity : room.quantity * units;
    entry.rooms += copies;
    entry.areaM2 += copies * room.lengthM * room.widthM;
    floors.set(floor, entry);
  }
  return [...floors.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([floor, value]) => ({ floor, ...value }));
}

const BUILDING_TYPES_PER_MARKET = 45;

const HOUSING_PROFILE_TABLE: Record<HousingProfileId, BuildingPreset[]> = {
  west_africa: upgradeProfilePresets(
    fillWithCatalogue(
      WEST_AFRICA,
      PROFILE_SCALE.west_africa,
      PROFILE_ID_PREFIX.west_africa,
      BUILDING_TYPES_PER_MARKET,
    ),
  ),
  east_africa: upgradeProfilePresets(
    fillWithCatalogue(
      EAST_AFRICA,
      PROFILE_SCALE.east_africa,
      PROFILE_ID_PREFIX.east_africa,
      BUILDING_TYPES_PER_MARKET,
    ),
  ),
  north_africa: upgradeProfilePresets(
    fillWithCatalogue(
      NORTH_AFRICA,
      PROFILE_SCALE.north_africa,
      PROFILE_ID_PREFIX.north_africa,
      BUILDING_TYPES_PER_MARKET,
    ),
  ),
  southern_africa: upgradeProfilePresets(
    fillWithCatalogue(
      SOUTHERN_AFRICA,
      PROFILE_SCALE.southern_africa,
      PROFILE_ID_PREFIX.southern_africa,
      BUILDING_TYPES_PER_MARKET,
    ),
  ),
  gulf: upgradeProfilePresets(
    fillWithCatalogue(
      GULF,
      PROFILE_SCALE.gulf,
      PROFILE_ID_PREFIX.gulf,
      BUILDING_TYPES_PER_MARKET,
    ),
  ),
  north_america: upgradeProfilePresets(
    fillWithCatalogue(
      NORTH_AMERICA,
      PROFILE_SCALE.north_america,
      PROFILE_ID_PREFIX.north_america,
      BUILDING_TYPES_PER_MARKET,
    ),
  ),
  britain: upgradeProfilePresets(
    fillWithCatalogue(
      BRITAIN,
      PROFILE_SCALE.britain,
      PROFILE_ID_PREFIX.britain,
      BUILDING_TYPES_PER_MARKET,
    ),
  ),
  oceania: upgradeProfilePresets(
    fillWithCatalogue(
      OCEANIA,
      PROFILE_SCALE.oceania,
      PROFILE_ID_PREFIX.oceania,
      BUILDING_TYPES_PER_MARKET,
    ),
  ),
  south_asia: upgradeProfilePresets(
    fillWithCatalogue(
      SOUTH_ASIA,
      PROFILE_SCALE.south_asia,
      PROFILE_ID_PREFIX.south_asia,
      BUILDING_TYPES_PER_MARKET,
    ),
  ),
  east_asia: upgradeProfilePresets(
    fillWithCatalogue(
      EAST_ASIA,
      PROFILE_SCALE.east_asia,
      PROFILE_ID_PREFIX.east_asia,
      BUILDING_TYPES_PER_MARKET,
    ),
  ),
  europe: upgradeProfilePresets(
    fillWithCatalogue(
      EUROPE,
      PROFILE_SCALE.europe,
      PROFILE_ID_PREFIX.europe,
      BUILDING_TYPES_PER_MARKET,
    ),
  ),
  latam: upgradeProfilePresets(
    fillWithCatalogue(
      LATAM,
      PROFILE_SCALE.latam,
      PROFILE_ID_PREFIX.latam,
      BUILDING_TYPES_PER_MARKET,
    ),
  ),
  southeast_asia: upgradeProfilePresets(
    fillWithCatalogue(
      SOUTHEAST_ASIA,
      PROFILE_SCALE.southeast_asia,
      PROFILE_ID_PREFIX.southeast_asia,
      BUILDING_TYPES_PER_MARKET,
    ),
  ),
};

export const HOUSING_PROFILE_BY_MARKET: Record<string, HousingProfileId> = {
  NG: "west_africa",
  GH: "west_africa",
  CI: "west_africa",
  KE: "east_africa",
  TZ: "east_africa",
  ET: "east_africa",
  EG: "north_africa",
  ZA: "southern_africa",
  AE: "gulf",
  SA: "gulf",
  US: "north_america",
  CA: "north_america",
  GB: "britain",
  AU: "oceania",
  NZ: "oceania",
  IN: "south_asia",
  CN: "east_asia",
  JP: "east_asia",
  KR: "east_asia",
  SG: "east_asia",
  DE: "europe",
  FR: "europe",
  ES: "europe",
  IT: "europe",
  NL: "europe",
  PL: "europe",
  SE: "europe",
  CH: "europe",
  TR: "europe",
  BR: "latam",
  MX: "latam",
  ID: "southeast_asia",
};

/** Markets that see feet-first room dimensions by default. */
// Imperial room-dimension markets: US/CA and the platform's NG/IN
// feet-based practice. The UK quotes room sizes in metres.
export const IMPERIAL_ROOM_MARKETS = new Set(["US", "CA", "NG", "IN"]);

/**
 * All 32 approved FRELUX market codes served by this module.
 */
export const PRESET_MARKET_CODES: string[] = Object.keys(
  HOUSING_PROFILE_BY_MARKET,
);

// =========================================================
// Public API
// =========================================================

/**
 * The house-type presets for a market. Unknown markets fall back to the
 * West Africa profile (the platform's reference market) so the UI is
 * never empty.
 */
export function getBuildingPresets(
  marketCode: string | undefined | null,
): BuildingPreset[] {
  const profileId =
    HOUSING_PROFILE_BY_MARKET[(marketCode ?? "NG").toUpperCase()];
  return HOUSING_PROFILE_TABLE[profileId ?? "west_africa"];
}

/** Look one preset up by id within a market's list. */
export function findBuildingPreset(
  marketCode: string | undefined | null,
  presetId: string,
): BuildingPreset | undefined {
  return getBuildingPresets(marketCode).find((p) => p.id === presetId);
}

/**
 * Convert a canonical metre dimension to the display unit, rounded to a
 * friendly precision (metres → 2dp; feet → 1dp, e.g. 12.0 ft not 12.14).
 */
export function displayDimension(metres: number, unit: RoomUnitChoice): number {
  if (unit === "feet") {
    return Math.round(metres * M_TO_FT * 10) / 10;
  }
  return Math.round(metres * 100) / 100;
}

/**
 * Convert a preset into editable room drafts in the requested unit.
 * Every dimension is converted from canonical metres; identical rooms
 * stay grouped via quantity so the user edits them once.
 */
export function presetToRoomDrafts(
  preset: BuildingPreset,
  unit: RoomUnitChoice,
): RoomDraft[] {
  const dwellings = presetDwellingUnits(preset);
  const sharedFloors = dwellings > 1 ? resolvePresetStoreys(preset) : 1;
  return preset.rooms.map((r, i) => ({
    id: `${preset.id}-room-${i}`,
    spaceType: r.spaceType,
    // A block of flats is described per unit, so the row says which unit it is
    // for; shared circulation is counted once and says so.
    label: r.shared
      ? /shared/i.test(r.label)
        ? r.label
        : `${r.label} (shared, every floor)`
      : dwellings > 1
        ? `${r.label} (per flat)`
        : r.label,
    length: displayDimension(r.lengthM, unit),
    width: displayDimension(r.widthM, unit),
    height: displayDimension(r.heightM ?? preset.wallHeightM, unit),
    // Six flats cost six kitchens. Shared circulation repeats on every floor of
    // the block (the label says "every floor"), so it is counted per storey.
    quantity: r.shared ? r.quantity * sharedFloors : r.quantity * dwellings,
    doors: r.doors,
    windows: r.windows,
    floor: r.floor,
  }));
}

/**
 * The preset's default wall height in the requested unit.
 */
export function presetWallHeight(
  preset: BuildingPreset,
  unit: RoomUnitChoice,
): number {
  return displayDimension(preset.wallHeightM, unit);
}

/**
 * Sensible default display unit for the preset UI: NG and imperial markets
 * get feet, everyone else metres. (Pages already have their own unit
 * selector; this only seeds the preset values consistently with it.)
 */
export function defaultPresetUnit(
  marketCode: string | undefined | null,
): RoomUnitChoice {
  return IMPERIAL_ROOM_MARKETS.has((marketCode ?? "NG").toUpperCase())
    ? "feet"
    : "meters";
}

/**
 * Estimated footprint and structural geometry for whole-building tools
 * (Mathematical Plan Elevation, Build to Roof, Foundation, Roofing, Timeline).
 *
 * Derived deterministically from room schedule dimensions, staircase presence,
 * and building category without guessing unstated architectural details.
 */
export interface PresetFootprint {
  presetId: string;
  label: string;
  category: string;
  floorAreaM2: number;
  footprintAreaM2: number;
  lengthM: number;
  widthM: number;
  wallHeightM: number;
  storeys: number;
  roofType: "hip" | "gable" | "mono_pitch" | "flat";
  roofPitchDeg: number;
  wallThicknessM: number;
  internalWallLengthM: number;
  buildingType:
    | "bungalow"
    | "duplex"
    | "two_storey"
    | "apartment"
    | "office"
    | "shop"
    | "custom";
  roomCount: number;
  bedroomCount: number;
  /** Dwellings in the building (1 for a single home or a non-residential building). */
  units: number;
  /** Net floor area of each storey, ground first, in m². */
  floorAreasM2: number[];
  /**
   * How the partition run was measured: from the room schedule (room
   * perimeters less the envelope) or, where rooms add up to the envelope, the
   * minimum enclosure the rooms need.
   */
  partitionBasis: "room_schedule" | "minimum_enclosure";
  /** Values that are typical defaults, not read from the template, to confirm. */
  assumptions: string[];
}

export function presetFootprint(preset: BuildingPreset): PresetFootprint {
  const units = Math.max(1, Math.floor(preset.units ?? 1));
  const unitsPerFloor = Math.max(1, Math.floor(preset.unitsPerFloor ?? units));
  // A block of flats lists one flat's rooms, so the building's floor area is
  // that flat repeated once per dwelling. A single home lists every floor
  // already, so its rooms are added as they stand.
  const perUnitAreaM2 =
    Math.round(
      preset.rooms.reduce(
        (sum, r) => sum + r.lengthM * r.widthM * r.quantity,
        0,
      ) * 10,
    ) / 10;

  const storeys = resolvePresetStoreys(preset);
  const lower = (preset.label + " " + preset.description).toLowerCase();

  // Floor-by-floor areas from the template's own floor assignment. Shared
  // circulation in a block counts once per floor, a flat once per flat.
  const floorAreasM2 = presetFloorBreakdown({ ...preset, storeys }).map(
    (f) => Math.round(f.areaM2 * 10) / 10,
  );
  const floorAreaM2 =
    Math.round(floorAreasM2.reduce((sum, a) => sum + a, 0) * 10) / 10;

  // The envelope has to hold its largest floor: an upper floor does not
  // overhang the one below it in these templates, so the footprint is the
  // biggest floor plate, never the average.
  // A template whose rooms are not yet placed on floors is spread evenly.
  const placed = units > 1 || floorAreasM2.length >= storeys;
  const largestFloorM2 = placed
    ? floorAreasM2.length > 0
      ? Math.max(...floorAreasM2)
      : 0
    : floorAreaM2 / storeys;
  const footprintAreaM2 = Math.max(
    10,
    Math.round(
      (units > 1
        ? Math.max(largestFloorM2, perUnitAreaM2 * unitsPerFloor)
        : largestFloorM2) * 10,
    ) / 10,
  );
  const parlour = preset.rooms.find(
    (r) =>
      r.spaceType === "parlour" ||
      r.spaceType === "living_room" ||
      /living|parlour|reception|hall/i.test(r.label),
  );
  let aspect = 1.3;
  if (parlour && parlour.lengthM > 0 && parlour.widthM > 0) {
    const ratio =
      Math.max(parlour.lengthM, parlour.widthM) /
      Math.min(parlour.lengthM, parlour.widthM);
    aspect = Math.min(Math.max(ratio, 1.15), 1.5);
  }
  const widthM = Math.round(Math.sqrt(footprintAreaM2 / aspect) * 10) / 10;
  const lengthM = Math.round((footprintAreaM2 / widthM) * 10) / 10;

  const isCommercialOrIndustrial =
    preset.category === "commercial" ||
    preset.category === "industrial" ||
    /shed|warehouse|shop|store|office|factory/i.test(lower);

  const roofType: "hip" | "gable" | "mono_pitch" | "flat" =
    isCommercialOrIndustrial ? "gable" : "hip";
  const roofPitchDeg = isCommercialOrIndustrial ? 15 : 25;
  const wallThicknessM = 0.225;

  const sumRoomPerim = preset.rooms.reduce(
    (sum, r) => sum + 2 * (r.lengthM + r.widthM) * r.quantity,
    0,
  );
  // Room perimeters hold the envelope once and every partition twice (a
  // partition bounds a room on each side), so the partition run is the room
  // wall less the envelope, halved. `internalWallLengthM` is per storey, which
  // is how the elevation engine and the surface module multiply it.
  //  - a single home lists the rooms of every floor, so the envelope comes out
  //    once per storey and the run is divided back to one storey
  //  - a block of flats lists one flat, repeated on a floor, so one floor's
  //    rooms are the flat x the flats on that floor, against one envelope;
  //    the walls between flats are counted, both faces being internal
  const floorPerim = 2 * (lengthM + widthM);
  const partitionEstimate =
    units > 1
      ? (sumRoomPerim * unitsPerFloor - floorPerim) / 2
      : (sumRoomPerim - floorPerim * storeys) / 2 / storeys;
  // Lower bound from enclosure: every room except the largest on a floor needs
  // at least two internal sides, and a partition can serve two rooms, so the run
  // is at least half of those rooms' (length + width), and never less than the
  // biggest such room's own two internal sides. A studio, whose rooms add up to
  // the envelope, is measured by this bound instead of a rule of thumb.
  const instances: Array<{ l: number; w: number }> = [];
  for (const r of preset.rooms) {
    const copies =
      units > 1 && !r.shared ? r.quantity * unitsPerFloor : r.quantity;
    for (let i = 0; i < copies; i++)
      instances.push({ l: r.lengthM, w: r.widthM });
  }
  instances.sort((x, y) => y.l * y.w - x.l * x.w);
  const enclosed = instances.slice(1);
  const halfSides = enclosed.reduce((sum, r) => sum + (r.l + r.w), 0) / 2;
  const biggestEnclosed = enclosed.reduce((m, r) => Math.max(m, r.l + r.w), 0);
  const perStoreyDivisor = units > 1 ? 1 : storeys;
  const minimumEnclosure = Math.max(
    halfSides / perStoreyDivisor,
    biggestEnclosed,
  );
  const partitionBasis: PresetFootprint["partitionBasis"] =
    partitionEstimate >= minimumEnclosure
      ? "room_schedule"
      : "minimum_enclosure";
  const internalWallLengthM =
    Math.round(Math.max(0, partitionEstimate, minimumEnclosure) * 10) / 10;

  let buildingType:
    | "bungalow"
    | "duplex"
    | "two_storey"
    | "apartment"
    | "office"
    | "shop"
    | "custom" = "bungalow";
  if (/office/i.test(lower)) {
    buildingType = "office";
  } else if (
    /\b(shop|store|retail|warehouse|clinic|school|commercial|mall|market)\b/i.test(
      lower,
    ) ||
    preset.category === "commercial" ||
    preset.category === "industrial" ||
    preset.category === "institutional" ||
    preset.residential === false
  ) {
    buildingType = "shop";
  } else if (/bungalow/i.test(lower)) {
    buildingType = "bungalow";
  } else if (/duplex/i.test(lower)) {
    buildingType = "duplex";
  } else if (/flat|apartment/i.test(lower)) {
    buildingType = "apartment";
  } else if (/two-storey|2-storey|storey/i.test(lower) || storeys > 1) {
    buildingType = "two_storey";
  }

  return {
    presetId: preset.id,
    label: preset.label,
    category: preset.category ?? "residential",
    floorAreaM2,
    footprintAreaM2,
    lengthM,
    widthM,
    wallHeightM: preset.wallHeightM ?? 3.0,
    storeys,
    roofType,
    roofPitchDeg,
    wallThicknessM,
    internalWallLengthM,
    buildingType,
    roomCount: preset.rooms.reduce((sum, r) => sum + r.quantity, 0),
    bedroomCount: preset.bedrooms,
    units,
    floorAreasM2,
    partitionBasis,
    assumptions: [
      `Overall ${lengthM} m x ${widthM} m is a rectangle holding the largest floor (${footprintAreaM2} m²); the template records room sizes, not positions.`,
      `Roof ${roofType} at ${roofPitchDeg}° is a typical default for this building type; confirm against the drawings.`,
      `External wall ${wallThicknessM * 1000} mm is a typical default; enter the measured thickness.`,
    ],
  };
}

// =========================================================
// Measurement project seeding (shared calculators)
// =========================================================

/**
 * Seed a measurement project's house/building section with a preset's
 * room breakdown. Used by the shared MeasurementInput "House / Building"
 * mode so every room-based calculator (screeding, tiling surfaces, ...)
 * gets the same market-aware whole-house flow as the paint calculator.
 *
 * The project switches to house_building mode with one section holding
 * one group per preset room (identical rooms stay grouped via quantity).
 * The entries' unit is chosen from the preset display unit of the
 * market (feet for NG/imperial markets, metres elsewhere); the
 * per-entry unit selector still lets users switch afterwards.
 */
export function seedProjectWithPreset(
  project: MeasurementProject,
  marketCode: string | undefined | null,
  presetId: string,
  context?: CalculatorContext,
): MeasurementProject {
  const preset = findBuildingPreset(marketCode, presetId);
  if (!preset) return project;

  const unitChoice = defaultPresetUnit(marketCode);
  const drafts = presetToRoomDrafts(preset, unitChoice);
  // Which face of the room this calculator prices. Seeding it keeps the
  // length, width and height inputs on every preset room instead of collapsing
  // an applied template to a single length box.
  const surface: "wall" | "floor" = context === "painting" ? "wall" : "floor";
  const groups = drafts.map((d) =>
    createMeasurementGroup(
      d.label,
      createMeasurementEntry({
        unit: unitChoice === "feet" ? "feet" : "meters",
        spaceType: d.spaceType,
        surfaceType: surface,
        length: d.length,
        width: d.width,
        height: d.height,
        quantity: d.quantity,
        doors: d.doors,
        windows: d.windows,
        description: d.label,
      }),
    ),
  );

  return {
    ...project,
    projectMode: "house_building",
    sections: [
      {
        id: `section-preset-${preset.id}`,
        label: "Building Spaces",
        groups,
      },
    ],
  };
}
