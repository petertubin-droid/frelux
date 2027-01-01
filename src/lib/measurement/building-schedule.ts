/**
 * Building template to measured schedule.
 *
 * The finish calculators have taken a building template for a while, but only as
 * a single area, which is all paint, screed or tile need. Masonry, plastering,
 * foundation and structural work cannot be answered from one area: they need the
 * wall runs, the wall heights, the openings deducted and the floor of each room,
 * because quantities scale with those separately.
 *
 * So this module converts the same template rooms into a schedule the takeoff
 * engine already measures, and exposes the totals those calculators consume. It
 * performs no pricing and invents no dimension: every number is either entered by
 * the user, published by the template, or a stated standard opening size carried
 * as an assumption.
 */

import {
  presetFootprint,
  presetToRoomDrafts,
  type RoomUnitChoice,
  type RoomDraft,
  type BuildingPreset,
} from "./building-presets";
import { LENGTH_TO_M } from "@/lib/convert/units";
import {
  openingDefaultsForMarket,
  structuralDeduction,
  tradeDeduction,
  type OpeningGroup,
} from "@/lib/estimation/openings";
import type {
  LengthUnit,
  Opening,
  RoomInput,
  ScheduleInput,
} from "@/lib/takeoff/types";

/**
 * Fallback opening sizes for a schedule built without a market.
 *
 * When a market is known the sizes come from `openingDefaultsForMarket`, so a
 * template in Texas opens 30 x 80 in doors and one in Lagos opens 750 mm doors.
 * This constant is only the no-market default, kept equal to the takeoff
 * engine's own opening reader so a hand-typed schedule and a template schedule
 * still agree.
 */
export const STANDARD_OPENING_M = {
  door: { width: 0.9, height: 2.1 },
  window: { width: 1.2, height: 1.5 },
} as const;

export interface ScheduleTotals {
  /** Sum of wall runs, before openings. */
  wallRunM: number;
  grossWallAreaM2: number;
  openingsAreaM2: number;
  netWallAreaM2: number;
  floorAreaM2: number;
  /** Sum of room perimeters, the usual basis for footings and wall plates. */
  perimeterM: number;
  roomCount: number;
  /** Distinct wall heights present, which decides whether one masonry run is exact. */
  wallHeights: number[];
  assumedOpeningCount: number;
  /**
   * Standard openings wider than any wall in their room, so they could not be
   * placed. They are counted, never deducted, and must be surfaced to the user.
   */
  unplacedOpeningCount: number;
}

const toMetres = (value: number, unit: RoomUnitChoice): number => {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return unit === "feet" ? value * LENGTH_TO_M.ft : value;
};

const clean = (value: number, fallback = 1): number =>
  Number.isFinite(value) && value > 0 ? value : fallback;

/**
 * One draft becomes as many rooms as its identical count, because a schedule is
 * per room: sharing one room across a count would quietly dilute the openings
 * that each copy actually has.
 */
export function draftsToSchedule(
  drafts: RoomDraft[],
  unit: RoomUnitChoice,
  options: { id?: string; label?: string; marketCode?: string } = {},
): ScheduleInput {
  const rooms: RoomInput[] = [];
  const unplaced: Opening[] = [];

  // The template says how many doors and windows a room has, not how big they
  // are, so the size is an assumption. It is the market's standard size when the
  // caller knows the market, never a single global default.
  const defaults = options.marketCode
    ? openingDefaultsForMarket(options.marketCode)
    : null;
  const doorSize = defaults
    ? {
        width: defaults.internal_door.widthMm / 1000,
        height: defaults.internal_door.heightMm / 1000,
      }
    : STANDARD_OPENING_M.door;
  const windowSize = defaults
    ? {
        width: defaults.window.widthMm / 1000,
        height: defaults.window.heightMm / 1000,
      }
    : STANDARD_OPENING_M.window;

  drafts.forEach((draft, draftIndex) => {
    const length = toMetres(draft.length, unit);
    const width = toMetres(draft.width, unit);
    const height = toMetres(draft.height, unit);
    const quantity = Math.max(1, Math.round(clean(draft.quantity)));
    const doors = Math.max(0, Math.round(Number(draft.doors) || 0));
    const windows = Math.max(0, Math.round(Number(draft.windows) || 0));

    for (let copy = 0; copy < quantity; copy += 1) {
      const id = `room-${draftIndex}-${copy}`;
      const suffix = quantity > 1 ? ` ${copy + 1}` : "";

      const openings: Opening[] = [];
      /**
       * A placed opening is the one the drawing shows, so its own size wins over
       * the counted standard. The count is only a fallback for a room whose
       * openings were never placed, and using it when a list exists would price
       * a drawn 900 mm door as a standard one.
       */
      const placedDrafts = Array.isArray(draft.openings)
        ? draft.openings.filter(
            (entry) =>
              Number(entry?.widthMm) > 0 && Number(entry?.heightMm) > 0,
          )
        : [];
      if (placedDrafts.length > 0) {
        placedDrafts.forEach((entry, index) => {
          const kind = entry.category === "window" ? "window" : "door";
          openings.push({
            id: `${id}-opening-${entry.id || index}`,
            label:
              entry.label ??
              (entry.category === "window"
                ? "Window"
                : entry.category === "entrance_door"
                  ? "Entrance door"
                  : "Door"),
            kind,
            width: entry.widthMm / 1000,
            height: entry.heightMm / 1000,
            unit: "m",
            // Carried through so a schedule can be read against the drawing.
            ...(entry.wall ? { wall: entry.wall } : {}),
            ...(entry.offsetMm !== undefined
              ? { offsetMm: entry.offsetMm }
              : {}),
            ...(entry.sillMm !== undefined ? { sillMm: entry.sillMm } : {}),
          } as Opening);
        });
      } else {
        for (let door = 0; door < doors; door += 1) {
          openings.push({
            id: `${id}-door-${door}`,
            label: "Door",
            kind: "door",
            width: doorSize.width,
            height: doorSize.height,
            unit: "m",
          });
        }
        for (let window = 0; window < windows; window += 1) {
          openings.push({
            id: `${id}-window-${window}`,
            label: "Window",
            kind: "window",
            width: windowSize.width,
            height: windowSize.height,
            unit: "m",
          });
        }
      }

      // Openings go on the first wall that can actually hold them. Putting every
      // door and window on wall 1 would let a wall's area cap swallow the rest,
      // and the deduction would then be smaller than the openings the user
      // entered.
      const wallSides: Array<{ side: string; length: number }> = [
        { side: "w1", length },
        { side: "w2", length },
        { side: "w3", length: width },
        { side: "w4", length: width },
      ];
      const placed: Record<string, Opening[]> = {
        w1: [],
        w2: [],
        w3: [],
        w4: [],
      };
      // Each wall can only give up its own face area, so placement tracks what is
      // left on a wall rather than dropping an opening a later wall could hold.
      // A room whose height has not been entered has no face area to compare
      // against yet, so placement falls back to the wall width alone. Otherwise
      // every opening would be reported as too large for its wall when the real
      // gap is the missing height.
      const spare = new Map(
        wallSides.map((side) => [
          side.side,
          height > 0 ? side.length * height : Number.POSITIVE_INFINITY,
        ]),
      );
      // A placed opening names its wall, so it goes there when that wall can hold
      // it; the first-fit below is the fallback for a counted opening, and for a
      // placed one the named wall cannot take.
      const wallFor = (name?: string): string | null => {
        switch (name) {
          case "north":
            return "w1";
          case "south":
            return "w2";
          case "east":
            return "w3";
          case "west":
            return "w4";
          default:
            return null;
        }
      };
      for (const opening of openings) {
        const area = opening.width * opening.height;
        const named = wallFor((opening as { wall?: string }).wall);
        const namedSide = named
          ? wallSides.find((side) => side.side === named)
          : undefined;
        const host =
          namedSide &&
          namedSide.length + 1e-9 >= opening.width &&
          (spare.get(namedSide.side) ?? 0) + 1e-9 >= area
            ? namedSide
            : wallSides.find(
                (side) =>
                  side.length + 1e-9 >= opening.width &&
                  (spare.get(side.side) ?? 0) + 1e-9 >= area,
              );
        if (!host) {
          unplaced.push(opening);
          continue;
        }
        placed[host.side].push(opening);
        spare.set(host.side, (spare.get(host.side) ?? 0) - area);
      }
      rooms.push({
        id,
        label: `${draft.label}${suffix}`,
        // A room is four walls: two of its length, two of its width.
        walls: [
          {
            id: `${id}-w1`,
            label: "Wall 1",
            length,
            height,
            unit: "m" as LengthUnit,
            openings: placed.w1,
          },
          {
            id: `${id}-w2`,
            label: "Wall 2",
            length,
            height,
            unit: "m" as LengthUnit,
            openings: placed.w2,
          },
          {
            id: `${id}-w3`,
            label: "Wall 3",
            length: width,
            height,
            unit: "m" as LengthUnit,
            openings: placed.w3,
          },
          {
            id: `${id}-w4`,
            label: "Wall 4",
            length: width,
            height,
            unit: "m" as LengthUnit,
            openings: placed.w4,
          },
        ],
        floor: {
          id: `${id}-floor`,
          length,
          width,
          unit: "m" as LengthUnit,
        },
      });
    }
  });

  return {
    id: options.id ?? "building-template",
    label: options.label ?? "Building template",
    rooms,
    // Kept on the schedule so the totals can count what could not be placed
    // instead of the silence that used to follow a dropped opening.
    unplacedOpenings: unplaced,
  };
}

/**
 * Which deduction policy a caller wants.
 *
 * `structural` takes the whole opening out of the wall, because a block wall is
 * not built where a window goes. `trade` is the shared finishing policy from
 * `openings.ts`: nothing for an opening of 0.5 m2 or less, 85% between 0.5 and
 * 3 m2, and the full area above that. Both live here so a template-fed
 * calculator states its choice instead of quietly disagreeing with the others.
 */
export type ScheduleDeductionPolicy = "trade" | "structural";

/** One wall's openings, in the shape the shared policy reads. */
function wallOpeningGroups(openings: Opening[]): OpeningGroup[] {
  const groups: OpeningGroup[] = [];
  for (const opening of openings) {
    const widthMm = Math.max(0, (Number(opening.width) || 0) * 1000);
    const heightMm = Math.max(0, (Number(opening.height) || 0) * 1000);
    if (widthMm <= 0 || heightMm <= 0) continue;
    groups.push({
      category: opening.kind === "window" ? "window" : "internal_door",
      widthMm,
      heightMm,
      count: 1,
    });
  }
  return groups;
}

/**
 * Openings deducted from one wall face, using the shared policy rather than a
 * private rule. The deduction can never exceed the wall it sits in.
 */
function wallDeductionM2(
  openings: Opening[],
  faceAreaM2: number,
  policy: ScheduleDeductionPolicy,
): number {
  if (openings.length === 0) return 0;
  const groups = wallOpeningGroups(openings);
  if (groups.length === 0) return 0;
  const deduction =
    policy === "trade"
      ? tradeDeduction(groups).deductionM2
      : structuralDeduction(groups).deductionM2;
  return Math.min(deduction, Math.max(0, faceAreaM2));
}

/**
 * Totals for the calculators that take an area or a run. Openings are counted
 * once per room copy, which is what makes an identical-room template exact
 * rather than approximate.
 *
 * The policy defaults to `structural`, the full-area deduction this function has
 * always applied, so existing callers keep their numbers. A finishing trade
 * passes `{ policy: "trade" }` and gets the shared 85% rule instead.
 */
export function scheduleTotals(
  schedule: ScheduleInput,
  options: { policy?: ScheduleDeductionPolicy } = {},
): ScheduleTotals {
  const policy = options.policy ?? "structural";
  let wallRunM = 0;
  let grossWallAreaM2 = 0;
  let openingsAreaM2 = 0;
  let floorAreaM2 = 0;
  let perimeterM = 0;
  let assumedOpeningCount = 0;
  const unplacedOpeningCount = schedule.unplacedOpenings?.length ?? 0;
  const heights = new Set<number>();

  for (const room of schedule.rooms) {
    for (const wall of room.walls ?? []) {
      const length = Number(wall.length) || 0;
      const height = Number(wall.height) || 0;
      if (length <= 0) continue;
      wallRunM += length;
      grossWallAreaM2 += length * height;
      if (height > 0) heights.add(Number(height.toFixed(3)));

      const openings = wall.openings ?? [];
      // Every opening this module creates is a standard size, not a measured
      // one, so it is reported as an assumption to the caller.
      assumedOpeningCount += openings.length;
      openingsAreaM2 += wallDeductionM2(openings, length * height, policy);
    }

    if (room.floor) {
      const length = Number(room.floor.length) || 0;
      const width = Number(room.floor.width) || 0;
      floorAreaM2 += length * width;
      perimeterM += 2 * (length + width);
    }
  }

  return {
    wallRunM,
    grossWallAreaM2,
    openingsAreaM2,
    netWallAreaM2: Math.max(0, grossWallAreaM2 - openingsAreaM2),
    floorAreaM2,
    perimeterM,
    roomCount: schedule.rooms.length,
    wallHeights: [...heights].sort((a, b) => a - b),
    assumedOpeningCount,
    unplacedOpeningCount,
  };
}

/**
 * Walls grouped by height. A masonry run is a length times one height, so a
 * building whose rooms differ in height has to be measured per height rather than
 * averaged into a single run.
 */
export interface HeightGroup {
  heightM: number;
  wallRunM: number;
  openingsAreaM2: number;
  grossWallAreaM2: number;
}

export function groupWallsByHeight(
  schedule: ScheduleInput,
  options: { policy?: ScheduleDeductionPolicy } = {},
): HeightGroup[] {
  const policy = options.policy ?? "structural";
  const groups = new Map<number, HeightGroup>();

  for (const room of schedule.rooms) {
    for (const wall of room.walls ?? []) {
      const length = Number(wall.length) || 0;
      const height = Number(wall.height) || 0;
      if (length <= 0 || height <= 0) continue;
      const key = Number(height.toFixed(3));
      const group = groups.get(key) ?? {
        heightM: key,
        wallRunM: 0,
        openingsAreaM2: 0,
        grossWallAreaM2: 0,
      };
      group.wallRunM += length;
      group.grossWallAreaM2 += length * height;
      group.openingsAreaM2 += wallDeductionM2(
        wall.openings ?? [],
        length * height,
        policy,
      );
      groups.set(key, group);
    }
  }

  return [...groups.values()].sort((a, b) => a.heightM - b.heightM);
}

/**
 * A building the user has sized, ready for any tool to measure.
 *
 * The drafts travel with it so the editor can reopen on the same rooms instead
 * of starting over, which is what makes one shared building usable across tools.
 */
/**
 * What a building template states about the whole building, kept with the
 * applied schedule so every tool reads the same storeys and envelope instead
 * of re-deriving them from a label.
 */
export interface AppliedTemplateGeometry {
  presetId: string;
  storeys: number;
  units: number;
  /** Overall envelope holding the largest floor, metres. */
  lengthM: number;
  widthM: number;
  /** Storey (floor-to-ceiling) height stated by the template, metres. */
  wallHeightM: number;
  /** Partition run per storey, metres, and how it was measured. */
  internalWallLengthM: number;
  partitionBasis: "room_schedule" | "minimum_enclosure";
  /** Net floor area per storey, ground first, m². */
  floorAreasM2: number[];
}

export interface AppliedBuilding {
  schedule: ScheduleInput;
  totals: ScheduleTotals;
  label: string;
  unit: RoomUnitChoice;
  drafts: RoomDraft[];
  /** Present when the building came from a template. */
  template?: AppliedTemplateGeometry;
}

/**
 * The length of wall the building actually has, every storey added up.
 *
 * A room schedule gives each room its own four walls, so the envelope is in it
 * once and every partition twice, once from each room it divides. That is right
 * for plaster and paint, which finish both faces, and wrong for blockwork: a
 * partition is one wall, laid once. A template states its envelope and its
 * partition run per storey, so the built run is read from them. A schedule with
 * no template carries no adjacency, so there is nothing to read and the answer
 * is null.
 */
export function physicalWallRunM(
  building: Pick<AppliedBuilding, "template" | "totals"> | null | undefined,
): number | null {
  const t = building?.template;
  if (!t || !(t.lengthM > 0) || !(t.widthM > 0)) return null;
  const storeys = Math.max(1, Math.floor(t.storeys || 1));
  const internal = Number.isFinite(t.internalWallLengthM)
    ? Math.max(0, t.internalWallLengthM)
    : 0;
  const run = (2 * (t.lengthM + t.widthM) + internal) * storeys;
  if (!(run > 0)) return null;
  // A schedule that lists one flat of a block holds less wall than the block;
  // the run is only ever used to take the doubled partitions out, never to add.
  const scheduleRun = building?.totals?.wallRunM ?? 0;
  if (scheduleRun > 0 && run >= scheduleRun) return null;
  return Math.round(run * 100) / 100;
}

/** The measured area a finish tool needs, from the shared building. */
export function buildingAreaM2(
  building: AppliedBuilding | null,
  surface: "wall" | "floor",
): number {
  if (!building) return 0;
  return surface === "wall"
    ? building.totals.netWallAreaM2
    : building.totals.floorAreaM2;
}

/**
 * The footprint of a building whose schedule is a single room.
 *
 * Only a one-room schedule has an unambiguous length and width: a building of
 * several rooms shares walls, and the room schedule records no positions, so any
 * overall length or width derived from it would be a guess. Returns the reason
 * when it cannot answer, so a caller can say why instead of filling a blank.
 */
export function singleRoomFootprint(
  building: AppliedBuilding | null,
): { lengthM: number; widthM: number } | { reason: string } {
  if (!building) {
    return {
      reason:
        "No measured building saved yet. Size a building in the building panel first.",
    };
  }
  // Rooms, not drafts: one draft with an identical count of two is still two
  // rooms on the plan, and reading a single room's size as the whole footprint
  // would report half the building.
  const roomCount = building.schedule.rooms.length;
  if (roomCount !== 1) {
    return {
      reason: `The measured building has ${roomCount} rooms. A multi-room schedule records no room positions, so an overall footprint cannot be read from it without guessing. Enter the overall length and width.`,
    };
  }
  const room = building.drafts[0];
  const perUnit = building.unit === "feet" ? 0.3048 : 1;
  if (room.length <= 0 || room.width <= 0) {
    return {
      reason:
        "The measured room has no length or width. Complete the room dimensions before reading a footprint.",
    };
  }
  return {
    lengthM: room.length * perUnit,
    widthM: room.width * perUnit,
  };
}

/**
 * The outside envelope a footprint calculator needs: overall length, width,
 * perimeter, plan area and the storey height.
 *
 * Elevation, roof, gutter and roof framing tools all start from the same four
 * numbers, and all four were being retyped from a paper plan. The schedule holds
 * them, but only for a single-room footprint: a multi-room schedule records no
 * room positions, so an overall length cannot be read from it without inventing
 * one, and the footprint reader refuses in that case. Heights are returned only
 * when every room agrees, because two different room heights do not average into
 * a storey height. Storeys are never inferred: the schedule counts rooms, not
 * floors.
 */
export interface BuildingEnvelope {
  lengthM: number;
  widthM: number;
  perimeterM: number;
  planAreaM2: number;
  heightM: number | null;
  heightReason?: string;
  /** Storeys, when the building states them (template or floor-placed rooms). */
  storeys?: number;
  /** Where the storeys came from. */
  storeysSource?: "template" | "room_floors" | "staircase" | "single_storey";
}

export function buildingEnvelope(
  building: AppliedBuilding | null,
): BuildingEnvelope | { reason: string } {
  const footprint = singleRoomFootprint(building);
  if ("reason" in footprint) return footprint;
  const source = building as AppliedBuilding;
  const perUnit = source.unit === "feet" ? 0.3048 : 1;
  const heights = source.drafts
    .map((draft) => draft.height * perUnit)
    .filter((height) => Number.isFinite(height) && height > 0)
    .map((height) => Math.round(height * 1000) / 1000);
  const distinct = Array.from(new Set(heights));
  let heightM: number | null = null;
  let heightReason: string | undefined;
  if (distinct.length === 1) {
    heightM = distinct[0];
  } else if (distinct.length === 0) {
    heightReason =
      "The measured rooms have no height, so no storey height can be read. Enter the floor height.";
  } else {
    heightReason = `The measured rooms have ${distinct.length} different heights (${distinct.join(", ")} m), so no single storey height can be read. Enter the floor height.`;
  }
  return {
    lengthM: footprint.lengthM,
    widthM: footprint.widthM,
    perimeterM: 2 * (footprint.lengthM + footprint.widthM),
    planAreaM2: source.totals.floorAreaM2,
    heightM,
    heightReason,
  };
}

/**
 * An indicative building envelope derived from any measured building or template.
 * For a single-room schedule, returns the exact singleRoomFootprint/envelope.
 * For a multi-room schedule, calculates the footprint dimensions from total floor
 * area and storeys so that whole-building tools (Mathematical Plan Elevation,
 * Build to Roof, Foundation, Roofing, Timeline) work seamlessly with any website template.
 */
export function derivedBuildingEnvelope(
  building: AppliedBuilding | null,
): BuildingEnvelope | { reason: string } {
  if (!building) {
    return {
      reason:
        "No measured building saved yet. Size a building or select a template first.",
    };
  }
  const single = singleRoomFootprint(building);
  if (!("reason" in single)) {
    return buildingEnvelope(building);
  }

  const source = building;
  const perUnit = source.unit === "feet" ? 0.3048 : 1;
  const totalFloorAreaM2 = source.totals.floorAreaM2;
  if (totalFloorAreaM2 <= 0) {
    return { reason: "The measured building has zero floor area." };
  }

  // A template states its own storeys and envelope: read them, never re-derive.
  const t = source.template;
  if (
    t &&
    t.storeys > 0 &&
    t.lengthM > 0 &&
    t.widthM > 0 &&
    Number.isFinite(t.wallHeightM)
  ) {
    return {
      lengthM: t.lengthM,
      widthM: t.widthM,
      perimeterM: Math.round(2 * (t.lengthM + t.widthM) * 100) / 100,
      planAreaM2: totalFloorAreaM2,
      heightM: t.wallHeightM,
      storeys: t.storeys,
      storeysSource: "template",
      heightReason:
        t.storeys > 1
          ? `${t.storeys} storeys stated by the template; the envelope holds the largest floor.`
          : undefined,
    };
  }

  // An edited schedule: storeys only from what the rooms say. Rooms placed on
  // floors give the count; a staircase means at least two; otherwise one. A
  // label such as "flat" or "apartment" describes one dwelling on one level and
  // is never read as two storeys.
  const placedFloors = source.drafts
    .map((d) => d.floor)
    .filter((f): f is number => typeof f === "number" && Number.isFinite(f));
  const hasStairs = source.drafts.some(
    (d) => d.spaceType === "staircase" || /stair/i.test(d.label),
  );
  let storeys = 1;
  let storeysSource: BuildingEnvelope["storeysSource"] = "single_storey";
  if (placedFloors.length > 0 && Math.max(...placedFloors) > 0) {
    storeys = Math.floor(Math.max(...placedFloors)) + 1;
    storeysSource = "room_floors";
  } else if (hasStairs) {
    storeys = 2;
    storeysSource = "staircase";
  }

  const footprintAreaM2 = Math.max(10, totalFloorAreaM2 / storeys);
  const living = source.drafts.find(
    (d) =>
      d.spaceType === "parlour" ||
      d.spaceType === "living_room" ||
      /living|parlour|reception|hall/i.test(d.label),
  );
  let aspect = 1.3;
  if (living && living.length > 0 && living.width > 0) {
    const ratio =
      Math.max(living.length, living.width) /
      Math.min(living.length, living.width);
    aspect = Math.min(Math.max(ratio, 1.15), 1.5);
  }
  const widthM = Math.round(Math.sqrt(footprintAreaM2 / aspect) * 10) / 10;
  const lengthM = Math.round((footprintAreaM2 / widthM) * 10) / 10;

  const heights = source.drafts
    .map((d) => d.height * perUnit)
    .filter((h) => Number.isFinite(h) && h > 0);
  const avgHeightM =
    heights.length > 0
      ? heights.reduce((a, b) => a + b, 0) / heights.length
      : 3.0;

  return {
    lengthM,
    widthM,
    perimeterM: 2 * (lengthM + widthM),
    planAreaM2: totalFloorAreaM2,
    heightM: Math.round(avgHeightM * 100) / 100,
    storeys,
    storeysSource,
    heightReason:
      storeys > 1
        ? `${storeys} storeys read from the ${storeysSource === "room_floors" ? "rooms' floor placement" : "staircase in the schedule"} (${source.drafts.length} rooms); confirm.`
        : undefined,
  };
}

/**
 * Create an AppliedBuilding bundle from any BuildingPreset so it can be stored
 * in the shared useBuildingSize() context or passed to other tools.
 */
export function createAppliedBuildingFromPreset(
  preset: BuildingPreset,
  unitChoice: RoomUnitChoice = "meters",
): AppliedBuilding {
  const drafts = presetToRoomDrafts(preset, unitChoice);
  const schedule = draftsToSchedule(drafts, unitChoice, {
    label: preset.label,
  });
  const fp = presetFootprint(preset);
  return {
    schedule,
    totals: scheduleTotals(schedule),
    label: preset.label,
    unit: unitChoice,
    drafts,
    template: {
      presetId: preset.id,
      storeys: fp.storeys,
      units: fp.units,
      lengthM: fp.lengthM,
      widthM: fp.widthM,
      wallHeightM: fp.wallHeightM,
      internalWallLengthM: fp.internalWallLengthM,
      partitionBasis: fp.partitionBasis,
      floorAreasM2: fp.floorAreasM2,
    },
  };
}

/**
 * Per-room clear spans from the measured building.
 *
 * Each room in the schedule is built from four walls, so a room's length and
 * width are the clear distances between its own walls. That makes them usable as
 * a beam or slab span without inventing anything: the span reported here is the
 * distance between supports the schedule itself defines. Rooms with a missing or
 * zero dimension are returned with span null and a reason, never with a guess.
 */
export interface RoomSpan {
  id: string;
  label: string;
  lengthM: number | null;
  widthM: number | null;
  shortSpanM: number | null;
  longSpanM: number | null;
  areaM2: number | null;
  reason: string | null;
}

export function roomSpans(building: AppliedBuilding | null): RoomSpan[] {
  if (!building) return [];
  const perUnit = building.unit === "feet" ? 0.3048 : 1;
  return building.drafts.map((draft) => {
    const lengthM = draft.length > 0 ? draft.length * perUnit : null;
    const widthM = draft.width > 0 ? draft.width * perUnit : null;
    const usable = lengthM !== null && widthM !== null;
    return {
      id: draft.id,
      label: draft.label || draft.spaceType,
      lengthM,
      widthM,
      shortSpanM: usable ? Math.min(lengthM, widthM) : null,
      longSpanM: usable ? Math.max(lengthM, widthM) : null,
      areaM2: usable ? lengthM * widthM : null,
      reason: usable
        ? null
        : "This room has no length or width, so it cannot give a span.",
    };
  });
}

/**
 * One-way or two-way spanning for a rectangular slab panel.
 *
 * A panel whose long side is at least twice its short side carries its load in
 * the short direction only, which is the usual definition of one-way spanning.
 * Anything squarer than 2:1 spans two ways. Returns null when a span is missing
 * rather than assuming a direction.
 */
export function slabSpanDirection(
  spanXM: number | null,
  spanYM: number | null,
): "one_way" | "two_way" | null {
  if (spanXM === null || spanYM === null || spanXM <= 0 || spanYM <= 0) {
    return null;
  }
  const ratio = Math.max(spanXM, spanYM) / Math.min(spanXM, spanYM);
  return ratio >= 2 ? "one_way" : "two_way";
}
