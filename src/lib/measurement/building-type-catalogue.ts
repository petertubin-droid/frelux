import type { SpaceType } from "./types";
import type { BuildingPreset, PresetRoom } from "./building-presets";

/**
 * Building type catalogue.
 *
 * The hand-written presets in building-presets.ts describe what each market
 * actually builds. This catalogue adds the rest of the range every market
 * expects to see. The range is deliberately residential and limited to one to
 * three bedroom homes: bungalows, duplexes, terraces, a penthouse, a maisonette
 * and apartments.
 *
 * Every programme is written once in reference metres and compiled per housing
 * profile by scaling each space family, so a Lagos shop and a London shop are
 * the same plan at different sizes instead of two copies of the same numbers.
 * The compiled rooms are only a starting point: the calculators always expose
 * length, width and height as editable inputs.
 */

/** How the picker groups building types. */
export type BuildingCategory =
  "residential" | "commercial" | "hospitality" | "institutional" | "industrial";

export const BUILDING_CATEGORY_LABELS: Record<BuildingCategory, string> = {
  residential: "Residential",
  commercial: "Commercial",
  hospitality: "Hospitality & leisure",
  institutional: "Institutional",
  industrial: "Industrial & agricultural",
};

/** Space families that scale together within a market profile. */
export type SpaceFamily =
  "bedroom" | "living" | "kitchen" | "wet" | "service" | "commercial";

/** One room in a reference programme, in metres. */
export interface ProgrammeRoom {
  family: SpaceFamily;
  spaceType: SpaceType;
  label: string;
  /** Reference length in metres. */
  l: number;
  /** Reference width in metres. */
  w: number;
  quantity?: number;
  doors?: number;
  windows?: number;
}

/** A building type, expressed once and compiled for each market. */
export interface BuildingTypeProgramme {
  /** Stable key, also the preset id suffix. */
  key: string;
  label: string;
  description: string;
  /** Bedrooms; 0 for non-residential buildings. */
  bedrooms: number;
  /** True for houses and flats, false for commercial and institutional. */
  residential: boolean;
  /** Grouping used by the picker. */
  category: BuildingCategory;
  /**
   * Shape signature used to avoid adding a type a market already covers,
   * e.g. "3|bungalow" or "0|shop".
   */
  signature: string;
  /** Reference wall height in metres. */
  wallHeightM: number;
  rooms: ProgrammeRoom[];
}

/** Per-profile multipliers applied to each space family. */
export interface ProfileScale {
  bedroom: number;
  living: number;
  kitchen: number;
  wet: number;
  service: number;
  commercial: number;
  wallHeight: number;
}

const r = (
  family: SpaceFamily,
  spaceType: SpaceType,
  label: string,
  l: number,
  w: number,
  opts: Partial<Pick<ProgrammeRoom, "quantity" | "doors" | "windows">> = {},
): ProgrammeRoom => ({ family, spaceType, label, l, w, ...opts });

/**
 * The catalogue: one to three bedroom homes only. A market keeps its own
 * hand-written house of a shape and the catalogue fills the shapes it lacks.
 */
export const BUILDING_TYPE_CATALOGUE: BuildingTypeProgramme[] = [
  // ---- Residential additions -------------------------------------------
  {
    key: "1br-bungalow",
    label: "1 Bedroom Bungalow",
    description: "Single bedroom starter bungalow",
    bedrooms: 1,
    residential: true,
    category: "residential",
    signature: "1|bungalow",
    wallHeightM: 2.9,
    rooms: [
      r("bedroom", "bedroom", "Bedroom", 3.6, 3.3, { windows: 1 }),
      r("living", "living_room", "Living Room", 4.0, 3.6, { windows: 2 }),
      r("kitchen", "kitchen", "Kitchen", 2.8, 2.2),
      r("wet", "toilet", "Toilet & Bath", 2.0, 1.5),
      r("service", "corridor", "Lobby", 2.4, 1.2, { doors: 0 }),
      r("service", "veranda", "Entrance / Sitout", 2.4, 1.6, {
        doors: 0,
        windows: 0,
      }),
      r("service", "veranda", "Veranda", 2.8, 1.6, { doors: 0, windows: 0 }),
    ],
  },
  {
    key: "2br-bungalow",
    label: "2 Bedroom Bungalow",
    description: "Compact two bedroom bungalow",
    bedrooms: 2,
    residential: true,
    category: "residential",
    signature: "2|bungalow",
    wallHeightM: 3.0,
    rooms: [
      r("bedroom", "bedroom", "Master Bedroom", 3.9, 3.6, { windows: 2 }),
      r("bedroom", "bedroom", "Bedroom", 3.4, 3.2),
      r("living", "parlour", "Living Room", 4.6, 4.0, { windows: 2 }),
      r("kitchen", "kitchen", "Kitchen", 3.0, 2.4),
      r("living", "dining", "Dining", 3.0, 2.6),
      r("wet", "toilet", "Toilet & Bath", 2.0, 1.5, { quantity: 2 }),
      r("wet", "toilet", "V.W.C.", 1.4, 1.2),
      r("service", "store", "Store", 1.8, 1.5),
      r("service", "corridor", "Lobby", 5.0, 1.4, { doors: 0 }),
      r("service", "veranda", "Entrance / Sitout", 2.4, 1.6, {
        doors: 0,
        windows: 0,
      }),
      r("service", "veranda", "Veranda", 2.8, 1.6, { doors: 0, windows: 0 }),
    ],
  },
  {
    key: "3br-bungalow",
    label: "3 Bedroom Bungalow",
    description: "Three bedroom bungalow with a family dining",
    bedrooms: 3,
    residential: true,
    category: "residential",
    signature: "3|bungalow",
    wallHeightM: 3.0,
    rooms: [
      r("bedroom", "bedroom", "Master Bedroom", 4.1, 3.8, { windows: 2 }),
      r("bedroom", "bedroom", "Bedroom", 3.5, 3.3, { quantity: 2 }),
      r("living", "parlour", "Living Room", 4.9, 4.3, { windows: 2 }),
      r("living", "dining", "Dining", 3.2, 2.9),
      r("kitchen", "kitchen", "Kitchen", 3.2, 2.6),
      r("wet", "toilet", "Toilet & Bath", 2.0, 1.5, { quantity: 2 }),
      r("service", "corridor", "Lobby", 3.6, 1.4, { doors: 0 }),
      r("service", "store", "Store", 1.8, 1.4),
      r("service", "veranda", "Entrance / Sitout", 2.4, 1.6, {
        doors: 0,
        windows: 0,
      }),
      r("service", "veranda", "Veranda", 2.8, 1.6, { doors: 0, windows: 0 }),
    ],
  },
  {
    key: "2br-duplex",
    label: "2 Bedroom Duplex",
    description: "Two bedroom home over two floors",
    bedrooms: 2,
    residential: true,
    category: "residential",
    signature: "2|duplex",
    wallHeightM: 3.0,
    rooms: [
      r("bedroom", "bedroom", "Master Bedroom", 4.2, 3.9, { windows: 2 }),
      r("bedroom", "bedroom", "Bedroom", 3.6, 3.4),
      r("living", "living_room", "Living Room", 4.8, 4.2, { windows: 2 }),
      r("kitchen", "kitchen", "Kitchen", 3.0, 2.6),
      r("wet", "toilet", "Toilet & Bath", 2.0, 1.5, { quantity: 2 }),
      r("service", "staircase", "Staircase", 2.8, 1.6, {
        doors: 0,
        windows: 0,
      }),
      r("service", "balcony", "Balcony", 3.0, 1.2, { doors: 0 }),
      r("service", "veranda", "Entrance / Sitout", 2.4, 1.6, {
        doors: 0,
        windows: 0,
      }),
      r("service", "veranda", "Veranda", 2.8, 1.6, { doors: 0, windows: 0 }),
    ],
  },
  {
    key: "3br-duplex",
    label: "3 Bedroom Duplex",
    description: "Three bedroom duplex with family lounge",
    bedrooms: 3,
    residential: true,
    category: "residential",
    signature: "3|duplex",
    wallHeightM: 3.2,
    rooms: [
      r("bedroom", "bedroom", "Master Bedroom", 4.5, 4.2, { windows: 2 }),
      r("bedroom", "bedroom", "Bedroom", 3.7, 3.5, { quantity: 2 }),
      r("living", "parlour", "Parlour / Living Room", 5.2, 4.6, { windows: 2 }),
      r("living", "dining", "Dining", 3.4, 3.0),
      r("kitchen", "kitchen", "Kitchen", 3.4, 2.8),
      r("wet", "toilet", "Toilet & Bath", 2.0, 1.5, { quantity: 3 }),
      r("service", "corridor", "Lobby", 4.0, 1.5, { doors: 0 }),
      r("service", "staircase", "Staircase", 3.0, 1.8, {
        doors: 0,
        windows: 0,
      }),
      r("service", "veranda", "Entrance / Sitout", 2.4, 1.6, {
        doors: 0,
        windows: 0,
      }),
      r("service", "veranda", "Veranda", 2.8, 1.6, { doors: 0, windows: 0 }),
    ],
  },
  {
    key: "2br-terrace",
    label: "2 Bedroom Terrace",
    description: "Narrow frontage terrace home",
    bedrooms: 2,
    residential: true,
    category: "residential",
    signature: "2|terrace",
    wallHeightM: 2.8,
    rooms: [
      r("living", "living_room", "Living Room", 4.2, 3.6, { windows: 2 }),
      r("kitchen", "kitchen", "Kitchen", 2.8, 2.4),
      r("bedroom", "bedroom", "Master Bedroom", 3.8, 3.4, { windows: 2 }),
      r("bedroom", "bedroom", "Bedroom", 3.2, 3.0),
      r("wet", "toilet", "Toilet & Bath", 1.9, 1.5, { quantity: 2 }),
      r("service", "corridor", "Landing", 3.0, 1.2, { doors: 0 }),
      r("service", "balcony", "Balcony", 2.6, 1.2, { doors: 0 }),
      r("service", "veranda", "Entrance / Sitout", 2.4, 1.6, {
        doors: 0,
        windows: 0,
      }),
      r("service", "veranda", "Veranda", 2.8, 1.6, { doors: 0, windows: 0 }),
    ],
  },
  {
    key: "3br-terrace",
    label: "3 Bedroom Terrace",
    description: "Three bedroom terrace with study",
    bedrooms: 3,
    residential: true,
    category: "residential",
    signature: "3|terrace",
    wallHeightM: 2.9,
    rooms: [
      r("living", "living_room", "Living Room", 4.6, 3.8, { windows: 2 }),
      r("living", "dining", "Dining", 3.0, 2.8),
      r("kitchen", "kitchen", "Kitchen", 3.0, 2.6),
      r("bedroom", "bedroom", "Master Bedroom", 4.0, 3.6, { windows: 2 }),
      r("bedroom", "bedroom", "Bedroom", 3.3, 3.1, { quantity: 2 }),
      r("wet", "toilet", "Toilet & Bath", 1.9, 1.5, { quantity: 2 }),
      r("service", "corridor", "Landing", 3.4, 1.2, { doors: 0 }),
      r("service", "veranda", "Entrance / Sitout", 2.4, 1.6, {
        doors: 0,
        windows: 0,
      }),
      r("service", "veranda", "Veranda", 2.8, 1.6, { doors: 0, windows: 0 }),
    ],
  },
  {
    key: "3br-penthouse",
    label: "3 Bedroom Penthouse",
    description: "Top floor apartment with terrace",
    bedrooms: 3,
    residential: true,
    category: "residential",
    signature: "3|penthouse",
    wallHeightM: 2.9,
    rooms: [
      r("living", "living_room", "Living Room", 5.2, 4.4, { windows: 3 }),
      r("living", "dining", "Dining", 3.4, 3.0),
      r("kitchen", "kitchen", "Kitchen", 3.4, 3.0),
      r("bedroom", "bedroom", "Master Bedroom", 4.4, 4.0, { windows: 2 }),
      r("bedroom", "bedroom", "Bedroom", 3.6, 3.4, { quantity: 2 }),
      r("wet", "toilet", "Toilet & Bath", 2.2, 1.6, { quantity: 3 }),
      r("service", "balcony", "Roof Terrace", 6.0, 3.0, { doors: 0 }),
      r("service", "corridor", "Lobby", 3.2, 1.4, { doors: 0 }),
      r("service", "veranda", "Entrance / Sitout", 2.4, 1.6, {
        doors: 0,
        windows: 0,
      }),
      r("service", "veranda", "Veranda", 2.8, 1.6, { doors: 0, windows: 0 }),
    ],
  },
  {
    key: "2br-maisonette",
    label: "2 Bedroom Maisonette",
    description: "Two bedroom home with rooms on both floors",
    bedrooms: 2,
    residential: true,
    category: "residential",
    signature: "2|maisonette",
    wallHeightM: 2.9,
    rooms: [
      r("living", "living_room", "Living Room", 4.4, 3.8, { windows: 2 }),
      r("kitchen", "kitchen", "Kitchen", 3.0, 2.6),
      r("bedroom", "bedroom", "Master Bedroom", 3.8, 3.6, { windows: 2 }),
      r("bedroom", "bedroom", "Bedroom", 3.3, 3.1),
      r("wet", "toilet", "Toilet & Bath", 2.0, 1.5, { quantity: 2 }),
      r("service", "staircase", "Staircase", 2.6, 1.4, {
        doors: 0,
        windows: 0,
      }),
      r("service", "veranda", "Entrance / Sitout", 2.4, 1.6, {
        doors: 0,
        windows: 0,
      }),
      r("service", "veranda", "Veranda", 2.8, 1.6, { doors: 0, windows: 0 }),
    ],
  },
  {
    key: "1br-apartment",
    label: "1 Bedroom Apartment",
    description: "One bedroom flat in a block",
    bedrooms: 1,
    residential: true,
    category: "residential",
    signature: "1|apartment",
    wallHeightM: 2.8,
    rooms: [
      r("living", "living_room", "Living Room", 4.0, 3.4, { windows: 2 }),
      r("kitchen", "kitchen", "Kitchen", 2.5, 2.1),
      r("bedroom", "bedroom", "Bedroom", 3.5, 3.2),
      r("wet", "toilet", "Toilet & Bath", 1.9, 1.4),
      r("service", "corridor", "Hallway", 2.6, 1.1, { doors: 0 }),
      r("service", "veranda", "Entrance / Sitout", 2.4, 1.6, {
        doors: 0,
        windows: 0,
      }),
      r("service", "veranda", "Veranda", 2.8, 1.6, { doors: 0, windows: 0 }),
    ],
  },
  {
    key: "2br-apartment",
    label: "2 Bedroom Apartment",
    description: "Two bedroom flat with balcony",
    bedrooms: 2,
    residential: true,
    category: "residential",
    signature: "2|apartment",
    wallHeightM: 2.8,
    rooms: [
      r("living", "living_room", "Living Room", 4.4, 3.8, { windows: 2 }),
      r("kitchen", "kitchen", "Kitchen", 2.8, 2.4),
      r("bedroom", "bedroom", "Master Bedroom", 3.8, 3.4, { windows: 2 }),
      r("bedroom", "bedroom", "Bedroom", 3.2, 3.0),
      r("wet", "toilet", "Toilet & Bath", 1.9, 1.5, { quantity: 2 }),
      r("service", "balcony", "Balcony", 2.8, 1.2, { doors: 0 }),
      r("service", "corridor", "Lobby", 3.2, 1.4, { doors: 0 }),
      r("service", "veranda", "Entrance / Sitout", 2.4, 1.6, {
        doors: 0,
        windows: 0,
      }),
      r("service", "veranda", "Veranda", 2.8, 1.6, { doors: 0, windows: 0 }),
    ],
  },
  {
    key: "3br-apartment",
    label: "3 Bedroom Apartment",
    description: "Three bedroom flat with two baths",
    bedrooms: 3,
    residential: true,
    category: "residential",
    signature: "3|apartment",
    wallHeightM: 2.9,
    rooms: [
      r("living", "living_room", "Living Room", 4.8, 4.0, { windows: 2 }),
      r("living", "dining", "Dining", 3.2, 2.8),
      r("kitchen", "kitchen", "Kitchen", 3.0, 2.6),
      r("bedroom", "bedroom", "Master Bedroom", 4.2, 3.8, { windows: 2 }),
      r("bedroom", "bedroom", "Bedroom", 3.4, 3.1, { quantity: 2 }),
      r("wet", "toilet", "Toilet & Bath", 2.0, 1.5, { quantity: 2 }),
      r("service", "balcony", "Balcony", 3.2, 1.2, { doors: 0 }),
      r("service", "corridor", "Lobby", 3.2, 1.4, { doors: 0 }),
      r("service", "veranda", "Entrance / Sitout", 2.4, 1.6, {
        doors: 0,
        windows: 0,
      }),
      r("service", "veranda", "Veranda", 2.8, 1.6, { doors: 0, windows: 0 }),
    ],
  },

  // ---- Commercial additions --------------------------------------------
];

/** Signature of an existing hand-written preset, for de-duplication. */
export function presetSignature(label: string, bedrooms: number): string {
  const text = label.toLowerCase();
  if (/studio|bedsitter|bachelor/.test(text)) return `${bedrooms}|studio`;
  if (/penthouse/.test(text)) return `${bedrooms}|penthouse`;
  if (/maisonette/.test(text)) return `${bedrooms}|maisonette`;
  if (/town ?house/.test(text)) return `${bedrooms}|townhouse`;
  if (/terraced|terrace/.test(text)) return `${bedrooms}|terrace`;
  if (/semi[- ]?detached|\bsemi\b/.test(text)) return `${bedrooms}|semi`;
  if (/detached|villa|mansion|colonial|ranch/.test(text))
    return `${bedrooms}|detached`;
  if (/duplex|double[- ]storey/.test(text)) return `${bedrooms}|duplex`;
  if (/bungalow/.test(text)) return `${bedrooms}|bungalow`;
  if (/shop/.test(text)) return `${bedrooms}|shop`;
  if (/office/.test(text)) return `${bedrooms}|office`;
  if (/classroom|school/.test(text)) return `${bedrooms}|school`;
  if (/clinic/.test(text)) return `${bedrooms}|clinic`;
  if (/warehouse/.test(text)) return `${bedrooms}|warehouse`;
  if (/bhk|apartment|flat|condo|unit|house|home|room/.test(text))
    return `${bedrooms}|apartment`;
  return `${bedrooms}|other`;
}

/** Compile one programme into a preset for a market profile. */
export function compileProgramme(
  programme: BuildingTypeProgramme,
  scale: ProfileScale,
  idPrefix: string,
): BuildingPreset {
  const round = (value: number) => Math.round(value * 10) / 10;
  const rooms: PresetRoom[] = programme.rooms.map((room) => ({
    spaceType: room.spaceType,
    label: room.label,
    lengthM: round(room.l * scale[room.family]),
    widthM: round(room.w * scale[room.family]),
    heightM: round(programme.wallHeightM * scale.wallHeight),
    quantity: room.quantity ?? 1,
    doors:
      room.doors ??
      (room.spaceType === "corridor" ||
      room.spaceType === "staircase" ||
      room.spaceType === "balcony"
        ? 0
        : 1),
    windows:
      room.windows ??
      (room.spaceType === "staircase" || room.spaceType === "garage" ? 0 : 1),
  }));

  return {
    id: `${idPrefix}-${programme.key}`,
    label: programme.label,
    description: programme.description,
    bedrooms: programme.bedrooms,
    residential: programme.residential,
    category: programme.category,
    wallHeightM: round(programme.wallHeightM * scale.wallHeight),
    rooms,
  };
}

/**
 * Fill a market profile up to the target number of building types, never
 * repeating a shape the market already offers.
 */
export function fillWithCatalogue(
  existing: BuildingPreset[],
  scale: ProfileScale,
  idPrefix: string,
  target = BUILDING_TYPE_CATALOGUE.length + existing.length,
): BuildingPreset[] {
  const present = new Set(
    existing.map((preset) => presetSignature(preset.label, preset.bedrooms)),
  );
  const generated: BuildingPreset[] = [];
  for (const programme of BUILDING_TYPE_CATALOGUE) {
    if (existing.length + generated.length >= target) break;
    if (present.has(programme.signature)) continue;
    present.add(programme.signature);
    generated.push(compileProgramme(programme, scale, idPrefix));
  }
  return [...existing, ...generated];
}

/** Group presets for the picker, in catalogue order. */
export function groupBuildingPresets(presets: BuildingPreset[]): Array<{
  category: BuildingCategory;
  label: string;
  presets: BuildingPreset[];
}> {
  const order: BuildingCategory[] = [
    "residential",
    "commercial",
    "hospitality",
    "institutional",
    "industrial",
  ];
  return order
    .map((category) => ({
      category,
      label: BUILDING_CATEGORY_LABELS[category],
      presets: presets.filter(
        (preset) => (preset.category ?? "residential") === category,
      ),
    }))
    .filter((group) => group.presets.length > 0);
}

/**
 * Net internal floor area of a preset in m², counting identical rooms.
 * Used to show a template's size before it is applied.
 */
export function presetFloorAreaM2(preset: BuildingPreset): number {
  return preset.rooms.reduce(
    (total, room) => total + room.lengthM * room.widthM * room.quantity,
    0,
  );
}

/**
 * Wall area of a preset in m²: every room's perimeter times its own height,
 * counting identical rooms. Opening deductions are left to the calculator so a
 * template and a hand-entered room run through the same engine.
 */
export function presetWallAreaM2(preset: BuildingPreset): number {
  return preset.rooms.reduce((total, room) => {
    const height = room.heightM ?? preset.wallHeightM;
    const perimeter = 2 * (room.lengthM + room.widthM);
    return total + perimeter * height * room.quantity;
  }, 0);
}

/** Look one building type up by its stable key (also the public slug). */
export function findBuildingTypeProgramme(
  key: string,
): BuildingTypeProgramme | undefined {
  return BUILDING_TYPE_CATALOGUE.find((programme) => programme.key === key);
}

/** Every building type slug, in catalogue order. */
export function buildingTypeSlugs(): string[] {
  return BUILDING_TYPE_CATALOGUE.map((programme) => programme.key);
}

/** Net internal floor area of a catalogue building type, in m². */
export function buildingTypeFloorAreaM2(
  programme: BuildingTypeProgramme,
): number {
  return programme.rooms.reduce(
    (total, room) => total + room.l * room.w * Math.max(1, room.quantity ?? 1),
    0,
  );
}

/**
 * Gross wall area of a catalogue building type, in m²: each room's perimeter
 * times the programme wall height. Opening deductions belong to the
 * calculator, so a template and a hand-entered room share one engine.
 */
export function buildingTypeWallAreaM2(
  programme: BuildingTypeProgramme,
): number {
  return programme.rooms.reduce((total, room) => {
    const perimeter = 2 * (room.l + room.w);
    return (
      total +
      perimeter * programme.wallHeightM * Math.max(1, room.quantity ?? 1)
    );
  }, 0);
}

/**
 * Joins whole sentences up to a description budget. A search engine shows a
 * truncated sentence badly, so never cut one in half: add sentences while they
 * fit and stop.
 */
const fitMetaDescription = (
  sentences: Array<string | undefined>,
  limit = 160,
): string => {
  const clean = sentences
    .map((sentence) => (sentence ?? "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((sentence) => (/[.!?]$/.test(sentence) ? sentence : `${sentence}.`));
  let out = "";
  for (const sentence of clean) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length > limit && out) break;
    out = next;
  }
  return out;
};

export interface BuildingTypeSummary {
  key: string;
  path: string;
  label: string;
  title: string;
  description: string;
  floorAreaM2: number;
  wallAreaM2: number;
  /** Rooms once duplicates are counted, e.g. three bedrooms = 3 spaces. */
  spaces: number;
  roomTypes: number;
}

/**
 * Everything a building type page and its prerendered metadata need, composed
 * once so the page, the build payload and the sitemap cannot disagree.
 */
export function buildingTypeProgrammeSummary(
  key: string,
): BuildingTypeSummary | null {
  const programme = findBuildingTypeProgramme(key);
  if (!programme) return null;
  const floorAreaM2 = buildingTypeFloorAreaM2(programme);
  const wallAreaM2 = buildingTypeWallAreaM2(programme);
  const spaces = programme.rooms.reduce(
    (total, room) => total + Math.max(1, room.quantity ?? 1),
    0,
  );
  return {
    key: programme.key,
    path: `/building-types/${programme.key}`,
    label: programme.label,
    title: `${programme.label} Room Sizes, Floor Area and Wall Area | FRELUX`,
    description: fitMetaDescription([
      `${programme.label}: ${programme.description.toLowerCase()}`,
      `About ${Math.round(floorAreaM2)} m² of floor and ${Math.round(
        wallAreaM2,
      )} m² of wall to finish`,
      `Room schedule with length, width and height for every space`,
      `Estimate paint, screeding, tiles and finishes`,
    ]),
    floorAreaM2,
    wallAreaM2,
    spaces,
    roomTypes: programme.rooms.length,
  };
}
