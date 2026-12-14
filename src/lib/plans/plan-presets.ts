/**
 * Design plans for a building type.
 *
 * A building type carries one reference room schedule, and a buyer standing in
 * front of a cost estimate needs to see what that schedule could actually be
 * built as. So each type offers six plans: two economy, two standard, two
 * luxury. Every plan is a complete specification, not a picture: rooms with
 * their own dimensions and finishes, the walls that enclose them, and the door
 * and window schedule that drives the deductions in plastering, paint and tile.
 *
 * The plans are derived from the type's own schedule rather than hand-drawn, so
 * a plan can never drift from the engines that price it: the same room objects
 * feed the takeoff, and the price on the card is what the estimator produces
 * when the plan is opened. Nothing here invents a room the type does not have,
 * and nothing prices a room the engines cannot measure.
 */

import type {
  BuildingPreset,
  PresetRoom,
} from "@/lib/measurement/building-presets";
import {
  findBuildingTypeProgramme,
  buildingTypeFloorAreaM2,
  type BuildingTypeProgramme,
  type ProgrammeRoom,
} from "@/lib/measurement/building-type-catalogue";
import type { SpaceType } from "@/lib/measurement/types";
import { researchedRoomsFor } from "./researched-programmes";
import {
  bayAreaM2,
  layOut,
  layOutExact,
  recipeFor,
  type PlanGeometry,
} from "./layout";
import { doorSchedule } from "./circulation";
import { planWallSpecFor } from "./plan-wall-spec";
import { layOutCorridor, layOutStacked, layOutHouse } from "./architect";
import {
  layOutReference,
  referencePlanFor,
  referenceRooms,
} from "./reference-plans";

export type PlanTier = "economy" | "standard" | "luxury";

/** The three finish tiers every building type is planned at. */
export const PLAN_TIERS: PlanTier[] = ["economy", "standard", "luxury"];

export const PLAN_TIER_LABELS: Record<PlanTier, string> = {
  economy: "Economy",
  standard: "Standard",
  luxury: "Luxury",
};

/** How the rooms are arranged on the plot. */
export type PlanLayout =
  "linear" | "central-corridor" | "l-shaped" | "courtyard";

export const PLAN_LAYOUT_LABELS: Record<PlanLayout, string> = {
  linear: "Linear frontage",
  "central-corridor": "Central corridor",
  "l-shaped": "L-shaped wing",
  courtyard: "Courtyard",
};

export type PlanRoofStyle = "hip" | "gable" | "flat-parapet";

export const PLAN_ROOF_LABELS: Record<PlanRoofStyle, string> = {
  hip: "Pitched hip roof",
  gable: "Pitched gable roof",
  "flat-parapet": "Flat roof with parapet",
};

export interface PlanRoom {
  name: string;
  spaceType: SpaceType;
  lengthM: number;
  widthM: number;
  ceilingHeightM: number;
  quantity: number;
  /** Area of one room, m². */
  areaM2: number;
  /** Floor finish named in the plan, e.g. "600 x 600 porcelain". */
  floorFinish: string;
  /** Ceiling finish named in the plan. */
  ceilingFinish: string;
  /** Wet rooms carry a tiled splashback to this height. */
  wallTileHeightMm: number | null;
  doors: number;
  windows: number;
  ensuite: boolean;
  /** A fitted wardrobe in the room, or the master's walk-in. */
  wardrobe: boolean;
  /** 0 for the ground floor, 1 for the first floor. Omitted means ground. */
  floor?: number;
  /**
   * Floor a bay window adds to the room, m². Already included in `areaM2`;
   * kept separately so an edited plan keeps it.
   */
  bayAreaM2?: number;
}

export interface PlanWall {
  kind: "external" | "internal";
  lengthM: number;
  thicknessMm: number;
  /** The walling material in the plan's own words. */
  material: string;
}

export interface PlanOpening {
  code: string;
  kind: "door" | "window";
  label: string;
  widthMm: number;
  heightMm: number;
  quantity: number;
  /** Rooms the opening serves. */
  rooms: string[];
  /** Area of one opening, m². */
  areaM2: number;
}

export interface PlanSpecification {
  id: string;
  /** The building type this plan belongs to. */
  typeKey: string;
  /**
   * The market the plan is specified for. The rooms are the same everywhere;
   * the wall it is built in is not, so a plan always names its market.
   */
  marketCode: string;
  typeLabel: string;
  tier: PlanTier;
  /** A or B within the tier. */
  variant: "A" | "B";
  name: string;
  summary: string;
  layout: PlanLayout;
  roofStyle: PlanRoofStyle;
  storeys: number;
  footprint: { lengthM: number; widthM: number };
  floorAreaM2: number;
  wallAreaM2: number;
  rooms: PlanRoom[];
  /**
   * Rooms a buyer counts as rooms. A lobby, a staircase and an open sitout are
   * circulation, not accommodation, so they are not counted here even though
   * their floor is measured and priced.
   */
  roomCount: number;
  /** Floor given to circulation and porches, m². */
  circulationAreaM2: number;
  /** Where each room sits, in metres from the footprint's corner. */
  geometry: PlanGeometry;
  walls: PlanWall[];
  openings: PlanOpening[];
  /** The engine preset this plan hydrates. */
  preset: BuildingPreset;
  /**
   * Where the plan comes from. Catalogue plans are derived in code; published
   * plans were ingested by an admin from an uploaded drawing and live in the
   * building_plan_presets table. Absent means catalogue.
   */
  source?: "catalogue" | "published";
  /** Display variant for a published plan ("C", "D"...); catalogue plans use `variant`. */
  variantLabel?: string;
  /** The admin's uploaded drawing, for a published plan. */
  imageUrl?: string | null;
}

/** The finishes each tier specifies, in the plan's own words. */
const TIER_FINISHES: Record<
  PlanTier,
  { floor: string; ceiling: string; wallTileMm: number | null }
> = {
  economy: {
    floor: "600 x 600 ceramic, mid-range",
    ceiling: "Plastered and painted, no POP",
    wallTileMm: 1500,
  },
  standard: {
    floor: "600 x 600 matt porcelain",
    ceiling: "PVC panels in wet rooms, plaster elsewhere",
    wallTileMm: 1800,
  },
  luxury: {
    floor: "600 x 600 polished porcelain, premium",
    ceiling: "POP with cornice throughout",
    wallTileMm: 2100,
  },
};

/** The finishes a tier specifies, for plans assembled outside the catalogue. */
export function tierFinishes(tier: PlanTier): {
  floor: string;
  ceiling: string;
  wallTileMm: number | null;
} {
  return { ...TIER_FINISHES[tier] };
}

/** Size multipliers: economy is tighter, luxury is roomier. */
const TIER_SCALE: Record<PlanTier, number> = {
  economy: 0.88,
  standard: 1,
  luxury: 1.14,
};

/**
 * The second plan in each tier is a different arrangement of the same brief:
 * a little larger, with the circulation that arrangement needs.
 */
const VARIANT_SCALE = { A: 1, B: 1.06 } as const;

const LAYOUT_BY_TIER: Record<PlanTier, [PlanLayout, PlanLayout]> = {
  economy: ["linear", "central-corridor"],
  standard: ["central-corridor", "courtyard"],
  luxury: ["courtyard", "l-shaped"],
};

const ROOF_BY_TIER: Record<PlanTier, [PlanRoofStyle, PlanRoofStyle]> = {
  economy: ["gable", "hip"],
  standard: ["hip", "hip"],
  luxury: ["hip", "flat-parapet"],
};

const round2 = (value: number) => Math.round(value * 100) / 100;
const round05 = (value: number) => Math.round(value * 20) / 20;

/** Wet rooms take a tiled splashback; dry rooms do not. */
function isWet(spaceType: SpaceType): boolean {
  return (
    spaceType === "bathroom" ||
    spaceType === "toilet" ||
    spaceType === "kitchen"
  );
}

/** Doors and windows a room of this kind carries, from the type's schedule. */
function openingsFor(room: ProgrammeRoom): { doors: number; windows: number } {
  const quantity = Math.max(1, room.quantity ?? 1);
  const doors = room.doors ?? (room.spaceType === "corridor" ? 0 : 1);
  const windows =
    room.windows ??
    (isWet(room.spaceType) ? 1 : room.spaceType === "store" ? 0 : 2);
  return { doors: doors * quantity, windows: windows * quantity };
}

/** Which wet rooms a brief gets at this tier. */
export interface TierWetPlan {
  /** Bedrooms with their own toilet and bath. */
  ensuites: number;
  /** Shared toilets; the last one sits at the end of the lobby. */
  general: number;
  /** A visitor's WC, kept out of the private side. */
  visitor: boolean;
}

/**
 * The wet-room programme per tier, as the owner specifies it.
 *
 * Economy: only the master is ensuite. Everyone else, and every visitor, uses
 * the general toilet at the end of the lobby.
 * Standard: two bedrooms are ensuite and the rest share a general toilet. The
 * two bedroom brief is the exception: both rooms are ensuite and a visitor's WC
 * takes the place of the general toilet.
 * Luxury: every bedroom is ensuite, plus a visitor's WC.
 */
export function tierWetPlan(bedrooms: number, tier: PlanTier): TierWetPlan {
  if (bedrooms <= 0) return { ensuites: 0, general: 1, visitor: false };
  if (tier === "economy") return { ensuites: 1, general: 1, visitor: false };
  if (tier === "standard") {
    return bedrooms <= 2
      ? { ensuites: bedrooms, general: 0, visitor: true }
      : { ensuites: 2, general: 1, visitor: false };
  }
  return { ensuites: bedrooms, general: 0, visitor: true };
}

/** How a house type stands: its storeys and the walls it shares. */
export interface HouseProfile {
  storeys: number;
  /** Party walls shared with the next dwelling; nothing projects through one. */
  partyWalls: { left: boolean; right: boolean };
}

/**
 * Storeys and party walls by house type. A duplex, detached house, mansion,
 * maisonette, townhouse, terrace or semi-detached house has its bedrooms
 * upstairs; a bungalow, flat, studio or penthouse is one level. A terrace
 * shares both side walls, a semi-detached house one, a flat both.
 */
export function houseProfile(programme: BuildingTypeProgramme): HouseProfile {
  const key = programme.key;
  const twoStorey =
    /duplex|detached|mansion|maisonette|townhouse|terrace|semi/.test(key);
  const terrace = /terrace|townhouse/.test(key);
  const semi = /semi/.test(key);
  const flat = /apartment|studio/.test(key);
  return {
    storeys: Math.max(1, programme.storeys ?? (twoStorey ? 2 : 1)),
    partyWalls: {
      left: terrace || semi || flat,
      right: terrace || flat,
    },
  };
}

/**
 * The house the reference plan describes, from the type's brief.
 *
 * The owner's reference plan enters through a porch into an ante room, so a
 * visitor waits in a room of their own instead of walking straight into the
 * lounge; standard and luxury homes get one, economy keeps the compact entry.
 * The lobby is the spine every bedroom opens onto. A house of two storeys
 * takes its bedrooms, their bathrooms and the walk-in upstairs around a
 * landing, keeps the living rooms below, and always leaves a toilet on the
 * ground floor for guests.
 */
function arrangeHouse(
  rooms: PlanRoom[],
  programme: BuildingTypeProgramme,
  tier: PlanTier,
  scale: number,
): PlanRoom[] {
  const profile = houseProfile(programme);
  const template = rooms[0];
  const make = (
    name: string,
    spaceType: SpaceType,
    lengthM: number,
    widthM: number,
    extra: Partial<PlanRoom> = {},
  ): PlanRoom => {
    const l = Math.max(1.2, round05(lengthM * scale));
    const w = Math.max(1.2, round05(widthM * scale));
    return {
      ...template,
      name,
      spaceType,
      lengthM: l,
      widthM: w,
      quantity: 1,
      areaM2: round2(l * w),
      wallTileHeightMm: null,
      doors: 1,
      windows: 0,
      ensuite: false,
      wardrobe: false,
      ...extra,
    };
  };

  for (const room of rooms) {
    if (room.spaceType !== "veranda") continue;
    if (/entrance|sitout|sit-out/i.test(room.name))
      room.name = "Entrance Porch";
    else if (/^veranda$/i.test(room.name)) room.name = "Back Veranda";
  }

  const out = [...rooms];
  const hasLobby = out.some(
    (room) => room.spaceType === "corridor" && !/ante/i.test(room.name),
  );
  if (!hasLobby) out.push(make("Lobby", "corridor", 3.0, 1.4, { doors: 0 }));
  // A terrace calls its hall the landing; downstairs it is the lobby.
  if (profile.storeys > 1)
    for (const room of out)
      if (room.spaceType === "corridor" && /landing/i.test(room.name))
        room.name = "Lobby";

  // An ante room is a lobby that serves a run of bedrooms, and every house
  // enters through one. A studio is a single room, so an ante room there is a
  // corridor with a bed in it.
  if (
    tier !== "economy" &&
    programme.bedrooms > 0 &&
    programme.key !== "studio"
  )
    out.push(make("Ante Room", "corridor", 3.0, 2.6, { doors: 1 }));

  if (profile.storeys <= 1) return out;

  if (!out.some((room) => room.spaceType === "staircase"))
    out.push(make("Staircase", "staircase", 3.0, 1.8, { doors: 0 }));
  out.push(make("Landing", "corridor", 3.0, 1.4, { doors: 0, floor: 1 }));

  const beds = out.filter((room) => room.spaceType === "bedroom");
  // From three bedrooms the last one stays downstairs as the guest room. A
  // house of three storeys has floors enough for every bedroom upstairs, so
  // its ground floor is the living floor.
  const groundGuest =
    profile.storeys < 3 && beds.length >= 3 ? beds[beds.length - 1] : undefined;
  const upperBeds = beds.filter((bed) => bed !== groundGuest);
  const ensuiteName = (bed: PlanRoom) =>
    /master/i.test(bed.name)
      ? "master toilet & bath"
      : `${bed.name.toLowerCase()} toilet & bath`;
  const upperEnsuites = new Set(upperBeds.map(ensuiteName));
  for (const room of out) {
    const upstairs =
      upperBeds.includes(room) ||
      (room.ensuite &&
        (room.spaceType === "toilet" || room.spaceType === "bathroom") &&
        upperEnsuites.has(room.name.toLowerCase())) ||
      (room.spaceType === "store" && /wardrobe/i.test(room.name)) ||
      room.spaceType === "balcony" ||
      room.floor === 1;
    room.floor = upstairs ? 1 : 0;
  }
  const general = out.filter(
    (room) =>
      (room.spaceType === "toilet" || room.spaceType === "bathroom") &&
      !room.ensuite &&
      !/v\.?w\.?c/i.test(room.name),
  );
  for (const room of general) room.floor = 1;

  // A third storey takes the second half of the bedrooms, each with its own
  // ensuite, around a landing over the one below. A bedroom floor without an
  // ensuite for every room keeps a bathroom of its own on the landing.
  if (profile.storeys >= 3) {
    const ordered = [...upperBeds].sort(
      (a, b) => Number(/master/i.test(b.name)) - Number(/master/i.test(a.name)),
    );
    const topBeds = ordered.slice(Math.ceil(ordered.length / 2));
    const firstBeds = ordered.filter((bed) => !topBeds.includes(bed));
    for (const bed of topBeds) {
      bed.floor = 2;
      const ensuite = out.find(
        (room) =>
          room.ensuite &&
          (room.spaceType === "toilet" || room.spaceType === "bathroom") &&
          room.name.toLowerCase() === ensuiteName(bed),
      );
      if (ensuite) ensuite.floor = 2;
    }
    out.push(
      make("Upper Landing", "corridor", 3.0, 1.4, { doors: 0, floor: 2 }),
    );
    const needsBath = (list: PlanRoom[]) => list.some((bed) => !bed.ensuite);
    const spare = general.filter((room) => room.floor === 1);
    if (needsBath(topBeds)) {
      if (spare.length > (needsBath(firstBeds) ? 1 : 0))
        spare[spare.length - 1].floor = 2;
      else
        out.push(
          make("Upper Toilet & Bath", "toilet", 2.0, 1.5, {
            wallTileHeightMm: template.wallTileHeightMm,
            floorFinish: template.floorFinish,
            ceilingFinish: template.ceilingFinish,
            windows: 1,
            floor: 2,
          }),
        );
    }
  }

  // A toilet downstairs: the visitor's WC when the tier has one, the guest
  // room's ensuite, or else the shared toilet when every bedroom upstairs has
  // its own, or a WC added for the ground floor.
  const groundWet = out.some(
    (room) =>
      (room.spaceType === "toilet" || room.spaceType === "bathroom") &&
      room.floor === 0,
  );
  if (!groundWet) {
    const allEnsuite = upperBeds.every((bed) => bed.ensuite);
    if (allEnsuite && general.length) general[0].floor = 0;
    else
      out.push(
        make("V.W.C.", "toilet", 1.4, 1.2, {
          wallTileHeightMm: template.wallTileHeightMm,
          floorFinish: template.floorFinish,
          ceilingFinish: template.ceilingFinish,
          floor: 0,
        }),
      );
  }
  return out;
}

function planRooms(
  programme: BuildingTypeProgramme,
  tier: PlanTier,
  variant: "A" | "B",
): PlanRoom[] {
  const scale = TIER_SCALE[tier] * VARIANT_SCALE[variant];
  const finishes = TIER_FINISHES[tier];
  const ceilingHeightM = round2(
    programme.wallHeightM * (tier === "luxury" ? 1.05 : 1),
  );

  // A drawn reference plan wins over everything: the rooms are the drawing's.
  const drawn = referencePlanFor(programme.key);
  if (drawn) return referenceRooms(drawn, scale, finishes, ceilingHeightM);

  // A researched programme wins over the catalogue's zoned packer: same type,
  // same tier scaling, but the rooms the house is actually built with. Types
  // without research keep the packer, so this only ever adds fidelity.
  const sourceRooms = researchedRoomsFor(programme.key) ?? programme.rooms;

  const rooms: PlanRoom[] = sourceRooms.map((room) => {
    const quantity = Math.max(1, room.quantity ?? 1);
    // Round to 50 mm so a plan reads like a drawing, and never below the
    // smallest room the engines will measure.
    const lengthM = Math.max(1.5, round05(room.l * scale));
    const widthM = Math.max(1.5, round05(room.w * scale));
    const { doors, windows } = openingsFor(room);
    return {
      name: room.label,
      spaceType: room.spaceType,
      lengthM,
      widthM,
      ceilingHeightM,
      quantity,
      areaM2: round2(lengthM * widthM * quantity),
      floorFinish: finishes.floor,
      ceilingFinish: finishes.ceiling,
      wallTileHeightMm: isWet(room.spaceType) ? finishes.wallTileMm : null,
      doors,
      windows,
      ensuite: false,
      wardrobe: false,
    };
  });

  if (!programme.residential) return rooms;

  // Bedrooms are counted as rooms on the drawing, not as rows in the brief: a
  // row with a count of two is two bedrooms, and each one needs its own ensuite
  // when the tier says every room is ensuite.
  const bedrooms: PlanRoom[] = [];
  for (const room of rooms) {
    if (room.spaceType !== "bedroom") continue;
    if (room.quantity <= 1) {
      room.quantity = 1;
      bedrooms.push(room);
      continue;
    }
    const baseName = room.name;
    const count = room.quantity;
    room.quantity = 1;
    room.areaM2 = round2(room.lengthM * room.widthM);
    room.name = `${baseName} 1`;
    bedrooms.push(room);
    for (let index = 2; index <= count; index += 1) {
      bedrooms.push({ ...room, name: `${baseName} ${index}` });
    }
  }

  // A brief row with a count of two became two rooms above; both have to reach
  // the plan, not just the first.
  for (const bedroom of bedrooms) {
    if (!rooms.includes(bedroom)) rooms.push(bedroom);
  }

  const wet = tierWetPlan(bedrooms.length, tier);

  // The catalogue's own wet rooms are replaced by the tier's programme, so no
  // room is counted twice and the count is the one the owner specifies.
  const kept = rooms.filter(
    (room) => room.spaceType !== "toilet" && room.spaceType !== "bathroom",
  );

  const reference =
    programme.rooms.find(
      (room) => room.spaceType === "toilet" && /bath/i.test(room.label),
    ) ?? programme.rooms.find((room) => room.spaceType === "toilet");
  const wetLength = Math.max(1.5, round05((reference?.l ?? 2) * scale));
  const wetWidth = Math.max(1.5, round05((reference?.w ?? 1.5) * scale));

  const wetRoom = (
    name: string,
    ensuite: boolean,
    lengthM = wetLength,
    widthM = wetWidth,
  ): PlanRoom => ({
    name,
    spaceType: "toilet",
    lengthM,
    widthM,
    ceilingHeightM,
    quantity: 1,
    areaM2: round2(lengthM * widthM),
    floorFinish: finishes.floor,
    ceilingFinish: finishes.ceiling,
    wallTileHeightMm: finishes.wallTileMm,
    doors: 1,
    windows: 0,
    ensuite,
    wardrobe: false,
  });

  // Ensuites in bedroom order, so the master keeps the first one.
  for (
    let index = 0;
    index < Math.min(wet.ensuites, bedrooms.length);
    index += 1
  ) {
    const bedroom = bedrooms[index];
    bedroom.ensuite = true;
    kept.push(
      wetRoom(
        /master/i.test(bedroom.name)
          ? "Master Toilet & Bath"
          : `${bedroom.name} Toilet & Bath`,
        true,
      ),
    );
  }
  for (let index = 0; index < wet.general; index += 1) {
    kept.push(
      wetRoom(
        wet.general > 1
          ? `General Toilet & Bath ${index + 1}`
          : "General Toilet & Bath",
        false,
      ),
    );
  }
  if (wet.visitor) {
    kept.push(
      wetRoom(
        "V.W.C.",
        false,
        Math.max(1.2, round05(1.4 * scale)),
        Math.max(1.2, round05(1.2 * scale)),
      ),
    );
  }

  // Wardrobe space: every bedroom in standard and luxury, the master alone in
  // economy, and the master always has a walk-in, which is why the economy
  // master is the room that takes one side of the house.
  for (const bedroom of bedrooms) {
    bedroom.wardrobe = /master/i.test(bedroom.name) || tier !== "economy";
  }
  if (bedrooms.length > 0) {
    const lengthM = Math.max(1.5, round05(2 * scale));
    const widthM = Math.max(1.5, round05(1.6 * scale));
    kept.push({
      name: "Master Wardrobe",
      spaceType: "store",
      lengthM,
      widthM,
      ceilingHeightM,
      quantity: 1,
      areaM2: round2(lengthM * widthM),
      floorFinish: finishes.floor,
      ceilingFinish: finishes.ceiling,
      wallTileHeightMm: null,
      doors: 1,
      windows: 0,
      ensuite: false,
      wardrobe: true,
    });
  }

  return arrangeHouse(kept, programme, tier, scale);
}

/**
 * The door and window schedule, grouped by size so the plan prints as a
 * schedule a contractor can order from.
 */
export function planOpenings(rooms: PlanRoom[]): PlanOpening[] {
  const groups = new Map<string, PlanOpening>();
  const add = (
    opening: Omit<PlanOpening, "quantity" | "rooms" | "areaM2">,
    quantity: number,
    room: string,
  ) => {
    const existing = groups.get(opening.code);
    if (existing) {
      existing.quantity += quantity;
      if (!existing.rooms.includes(room)) existing.rooms.push(room);
      return;
    }
    groups.set(opening.code, {
      ...opening,
      quantity,
      rooms: [room],
      areaM2: round2((opening.widthMm / 1000) * (opening.heightMm / 1000)),
    });
  };

  const externalDoor = rooms.find(
    (room) => room.spaceType === "parlour" || room.spaceType === "living_room",
  );
  if (externalDoor) {
    add(
      {
        code: "D1",
        kind: "door",
        label: "Steel security entrance door",
        widthMm: 1200,
        heightMm: 2100,
      },
      1,
      externalDoor.name,
    );
  }

  for (const room of rooms) {
    const wet = isWet(room.spaceType);
    if (room.doors > 0) {
      add(
        wet
          ? {
              code: "D3",
              kind: "door",
              label: "Flush toilet door",
              widthMm: 750,
              heightMm: 2100,
            }
          : {
              code: "D2",
              kind: "door",
              label: "Flush room door with hardwood frame",
              widthMm: 900,
              heightMm: 2100,
            },
        room.doors,
        room.name,
      );
    }
    if (room.windows > 0) {
      const big =
        room.spaceType === "parlour" ||
        room.spaceType === "living_room" ||
        room.spaceType === "dining";
      add(
        wet
          ? {
              code: "W3",
              kind: "window",
              label: "Toilet window, louvred",
              widthMm: 600,
              heightMm: 600,
            }
          : big
            ? {
                code: "W1",
                kind: "window",
                label: "Living room window, aluminium sliding",
                widthMm: 1800,
                heightMm: 1200,
              }
            : {
                code: "W2",
                kind: "window",
                label: "Bedroom window, aluminium sliding",
                widthMm: 1200,
                heightMm: 1200,
              },
        room.windows,
        room.name,
      );
    }
  }
  return [...groups.values()];
}

/**
 * External and internal wall runs.
 *
 * A set of rooms that tiles a footprint has one external perimeter, and every
 * internal partition is shared by two rooms, so the sum of the room perimeters
 * is the perimeter plus twice the partitions. That identity is exact for a
 * partition-tiled plan and is stated as the method rather than presented as a
 * measured drawing.
 */
export function planWalls(
  rooms: PlanRoom[],
  geometry: PlanGeometry,
  marketCode: string,
): PlanWall[] {
  // The external run is measured along the drawn outline, every step and
  // recess included, and the partitions are the shared edges the layout
  // measured. A plan from the general packer is a rectangle, so its outline is
  // the footprint.
  const internalWallM = geometry.internalWallM;
  const external =
    geometry.externalWallM ??
    (rooms.length
      ? 2 * (footprintFor(rooms).lengthM + footprintFor(rooms).widthM)
      : 0);
  // The wall is the market's, read from the engineering wall profiles: 9-inch
  // sandcrete in Nigeria, parpaing in France, Poroton in Germany, a stud frame
  // in Canada. A market with no verified profile gets its own neutral label
  // rather than a Nigerian one.
  const spec = planWallSpecFor(marketCode);
  return [
    {
      kind: "external",
      lengthM: round2(external),
      thicknessMm: spec.external.thicknessMm,
      material: spec.external.material,
    },
    {
      kind: "internal",
      lengthM: round2(internalWallM),
      thicknessMm: spec.internal.thicknessMm,
      material: spec.internal.material,
    },
  ];
}

/** Footprint from the plan's own area, kept rectangular and in whole 50 mm. */
function footprintFor(rooms: PlanRoom[]): { lengthM: number; widthM: number } {
  const area = rooms.reduce((total, room) => total + room.areaM2, 0);
  // A bungalow of this area typically runs about 1.25 times as long as it is
  // deep; the plan states the footprint it used.
  const ratio = 1.25;
  const widthM = round05(Math.sqrt(area / ratio));
  const lengthM = round05(area / widthM);
  return { lengthM, widthM };
}

export function planPreset(
  programme: BuildingTypeProgramme,
  rooms: PlanRoom[],
  id: string,
  label: string,
  storeys: number,
): BuildingPreset {
  const presetRooms: PresetRoom[] = rooms.map((room) => ({
    spaceType: room.spaceType,
    label: room.name,
    // A bay's floor is priced with its room: the length carries it.
    lengthM: room.bayAreaM2
      ? round2(room.areaM2 / Math.max(room.widthM, 0.1))
      : room.lengthM,
    widthM: room.widthM,
    heightM: room.ceilingHeightM,
    quantity: room.quantity,
    doors: room.doors,
    windows: room.windows,
    floor: room.floor ?? 0,
    ensuite: room.ensuite,
  }));
  return {
    id,
    label,
    description: `${programme.label} design plan ${id}`,
    bedrooms: programme.bedrooms,
    wallHeightM: programme.wallHeightM,
    residential: programme.residential,
    category: programme.category,
    storeys,
    rooms: presetRooms,
  };
}

const RESIDENTIAL_NAMES: Record<PlanTier, [string, string]> = {
  economy: ["Compact starter", "Linear economy"],
  standard: ["Standard family home", "Courtyard standard"],
  luxury: ["Executive home", "L-shaped executive"],
};

const COMMERCIAL_NAMES: Record<PlanTier, [string, string]> = {
  economy: ["Compact fit-out", "Linear economy"],
  standard: ["Standard commercial", "Courtyard standard"],
  luxury: ["Premium commercial", "L-shaped premium"],
};

/**
 * Doors counted from the access rules.
 *
 * The schedule a contractor orders from is the same set of doors the drawing
 * shows: a lobby with five rooms off it carries five doors, not the zero its
 * room type used to assume. One leaf per pair, billed to the room that is not a
 * porch, because the door between a sitout and the living room belongs to the
 * living room.
 */
function withScheduledDoors(geometry: PlanGeometry): PlanRoom[] {
  const schedule = doorSchedule(geometry.placed);
  const isOpen = (index: number) => {
    const type = geometry.placed[index]?.room.spaceType;
    return type === "veranda" || type === "balcony";
  };
  const doorsByRoom = new Map<number, number>();
  for (const pair of schedule) {
    const openA = isOpen(pair.a);
    const openB = isOpen(pair.b);
    if (openA && openB) continue;
    if (!openA) doorsByRoom.set(pair.a, (doorsByRoom.get(pair.a) ?? 0) + 1);
    if (!openB) doorsByRoom.set(pair.b, (doorsByRoom.get(pair.b) ?? 0) + 1);
  }
  return geometry.placed.map((placed, index) => ({
    ...placed.room,
    doors: isOpen(index) ? 0 : Math.max(1, doorsByRoom.get(index) ?? 0),
  }));
}

const CIRCULATION_TYPES = new Set([
  "corridor",
  "staircase",
  "veranda",
  "balcony",
]);

/**
 * One plan, assembled from a room list.
 *
 * Every plan in the catalogue and every plan a visitor edits goes through this
 * function, so an edited plan is measured, drawn and priced by exactly the same
 * path as a published one: the geometry, the walls, the door schedule and the
 * preset the engines read all come from the rooms handed in here.
 */
export function assemblePlan(args: {
  programme: BuildingTypeProgramme;
  rooms: PlanRoom[];
  tier: PlanTier;
  variant: "A" | "B";
  layout: PlanLayout;
  id: string;
  name: string;
  /** The market whose wall methodology and specification the plan carries. */
  marketCode: string;
  /**
   * Honour the stated room dimensions instead of deriving them from area. Set
   * for a plan a visitor has edited, where the numbers they typed are the plan.
   */
  honourDimensions?: boolean;
}): PlanSpecification {
  const { programme, tier, variant, layout, id, name, marketCode } = args;
  const profile = houseProfile(programme);
  // A house is composed around its ante room and lobby; anything else with a
  // run of bedrooms (a hostel, a guest house) is set off a double-loaded
  // corridor, so no bedroom is reached through another.
  // A type with a drawn reference plan is set out as drawn, at the tier's
  // scale; variant B is its mirror image.
  const drawn = args.honourDimensions
    ? null
    : layOutReference(
        programme.key,
        args.rooms,
        TIER_SCALE[tier] * VARIANT_SCALE[variant],
        variant === "B",
      );
  const composed =
    args.honourDimensions || drawn
      ? null
      : ((programme.residential
          ? layOutHouse(args.rooms, {
              tier,
              variant,
              storeys: profile.storeys,
              partyWalls: profile.partyWalls,
            })
          : profile.storeys > 1
            ? layOutStacked(args.rooms, variant)
            : null) ?? layOutCorridor(args.rooms, variant));
  const geometry = args.honourDimensions
    ? layOutExact(args.rooms)
    : (drawn ?? composed ?? layOut(args.rooms, recipeFor(layout, variant)));
  // A bay window's floor belongs to the room it opens from, so it is priced.
  for (const bay of geometry.bays ?? []) {
    const host = geometry.placed.find(
      (entry) =>
        entry.room.name === bay.room && (entry.floor ?? 0) === bay.floor,
    );
    if (!host) continue;
    const extra = round2(bayAreaM2(bay));
    host.room = {
      ...host.room,
      bayAreaM2: round2((host.room.bayAreaM2 ?? 0) + extra),
      areaM2: round2(host.room.areaM2 + extra),
    };
  }
  const storeys = Math.max(
    1,
    geometry.storeys ??
      1 + Math.max(0, ...geometry.placed.map((entry) => entry.floor ?? 0)),
  );
  const rooms = withScheduledDoors(geometry);
  const floorAreaM2 = round2(
    rooms.reduce((total, room) => total + room.areaM2, 0),
  );
  const circulationAreaM2 = round2(
    rooms
      .filter((room) => CIRCULATION_TYPES.has(room.spaceType))
      .reduce((total, room) => total + room.areaM2, 0),
  );
  return {
    id,
    typeKey: programme.key,
    marketCode,
    typeLabel: programme.label,
    tier,
    variant,
    name,
    summary: `${rooms.length} spaces over ${floorAreaM2} m², ${drawn ? (variant === "B" ? "drawn reference layout, mirrored" : "drawn reference layout") : PLAN_LAYOUT_LABELS[layout].toLowerCase()}, ${PLAN_ROOF_LABELS[ROOF_BY_TIER[tier][variant === "A" ? 0 : 1]].toLowerCase()}`,
    layout,
    roofStyle: ROOF_BY_TIER[tier][variant === "A" ? 0 : 1],
    storeys,
    footprint: { lengthM: geometry.lengthM, widthM: geometry.widthM },
    floorAreaM2,
    wallAreaM2: round2(
      rooms.reduce(
        (total, room) =>
          total + 2 * (room.lengthM + room.widthM) * room.quantity,
        0,
      ) * programme.wallHeightM,
    ),
    rooms,
    roomCount: rooms.filter((room) => !CIRCULATION_TYPES.has(room.spaceType))
      .length,
    circulationAreaM2,
    geometry,
    walls: planWalls(rooms, geometry, marketCode),
    openings: planOpenings(rooms),
    preset: planPreset(
      programme,
      rooms,
      id,
      `${programme.label} · ${name}`,
      storeys,
    ),
  };
}

/**
 * The same plan, re-measured from an edited room list.
 *
 * The visitor's edits replace the room dimensions and quantities; everything
 * else (tier, layout, roof, finishes) is kept, so an edited plan is still the
 * plan they were looking at, and the preset the engines read is rebuilt from
 * their rooms rather than from the catalogue.
 */
export function rebuildPlan(
  plan: PlanSpecification,
  rooms: PlanRoom[],
): PlanSpecification {
  const programme = findBuildingTypeProgramme(plan.typeKey);
  if (!programme) return plan;
  return assemblePlan({
    programme,
    rooms,
    tier: plan.tier,
    variant: plan.variant,
    layout: plan.layout,
    id: plan.id,
    name: plan.name,
    marketCode: plan.marketCode,
    // The visitor's numbers are the plan, so the drawing keeps them.
    honourDimensions: true,
  });
}

/**
 * The six plans for one building type: economy A and B, standard A and B,
 * luxury A and B, in that order.
 */
export function buildPlanSpecifications(
  programme: BuildingTypeProgramme,
  marketCode: string,
): PlanSpecification[] {
  const plans: PlanSpecification[] = [];
  for (const tier of PLAN_TIERS) {
    for (const variant of ["A", "B"] as const) {
      const index = variant === "A" ? 0 : 1;
      const layout = LAYOUT_BY_TIER[tier][index];
      const tierNames = programme.residential
        ? RESIDENTIAL_NAMES
        : COMMERCIAL_NAMES;
      plans.push(
        assemblePlan({
          programme,
          // The layout decides the dimensions: rooms are measured from the cells
          // they are drawn in, so the plan and the takeoff are the same building.
          rooms: planRooms(programme, tier, variant),
          tier,
          variant,
          layout,
          id: `${programme.key}-${tier}-${variant.toLowerCase()}`,
          // A drawn plan is the same house in every tier, so it is named for
          // the drawing rather than for a composition it does not use.
          name: `${PLAN_TIER_LABELS[tier]} ${variant} · ${
            referencePlanFor(programme.key)
              ? variant === "A"
                ? "Ante-room plan"
                : "Ante-room plan, mirrored"
              : tierNames[tier][index]
          }`,
          marketCode,
        }),
      );
    }
  }
  return plans;
}

/** The reference plan the building type's own schedule describes. */
export function referenceFloorAreaM2(programme: BuildingTypeProgramme): number {
  return round2(buildingTypeFloorAreaM2(programme));
}
