/**
 * Editing a plan.
 *
 * The plans are drawn from a room schedule, so editing one is editing that
 * schedule: change a bedroom's width and the drawing, the floor area, the door
 * schedule and the price all move together, because they are all derived from
 * the same rooms. Nothing here keeps a second copy of the plan: an edit hands
 * the rooms back to the assembler the catalogue uses.
 */

import {
  rebuildPlan,
  type PlanRoom,
  type PlanSpecification,
} from "./plan-presets";
import { planPrice, type PlanPrice } from "./plan-pricing";
import {
  PRESET_GRID_M,
  PLAN_EDIT_MAX_ROOM_M,
  minSideForRoom,
  snapToGrid,
} from "./preset-document";

/** The smallest and largest dimension a visitor may type, in metres. */
export const PLAN_ROOM_MIN_M = 1.5;
/**
 * The longest side an edit accepts: the plan document's single-room limit.
 * 12 m refused the halls, sales floors and wards the catalogue itself draws.
 */
export const PLAN_ROOM_MAX_M = PLAN_EDIT_MAX_ROOM_M;

/** Round to 50 mm, the way the plans are drawn. */
export const roundToHalf = (value: number) => Math.round(value * 20) / 20;

/**
 * Hold a typed side to the room's own floor and the single-room maximum, on
 * the drafting grid. `min` is the room's floor (1 m for a corridor, store or
 * WC; 1.5 m for a habitable room); `grid` is the inch when the visitor types
 * in feet, so 12 ft stays 12 ft.
 */
export function clampRoomDimension(
  value: number,
  min: number = PLAN_ROOM_MIN_M,
  grid: number = PRESET_GRID_M,
): number {
  if (!Number.isFinite(value)) return min;
  return snapToGrid(Math.min(PLAN_ROOM_MAX_M, Math.max(min, value)), grid);
}

/** One editable row: a placed room and the two numbers a visitor can change. */
export interface PlanRoomEdit {
  /** Index into the plan's room list. */
  index: number;
  name: string;
  spaceType: string;
  lengthM: number;
  widthM: number;
  /** True for a lobby, staircase, sitout or veranda. */
  circulation: boolean;
}

const CIRCULATION = new Set(["corridor", "staircase", "veranda", "balcony"]);

export function editableRooms(plan: PlanSpecification): PlanRoomEdit[] {
  return plan.rooms.map((room, index) => ({
    index,
    name: room.name,
    spaceType: room.spaceType,
    lengthM: room.lengthM,
    widthM: room.widthM,
    circulation: CIRCULATION.has(room.spaceType),
  }));
}

/**
 * Apply one dimension change and return the rebuilt plan.
 *
 * The room keeps its finish, ceiling height, window count and wet-room
 * splashback; only the two dimensions the visitor typed change. Everything the
 * engines read is rebuilt from the result.
 */
export function editRoom(
  plan: PlanSpecification,
  index: number,
  change: { lengthM?: number; widthM?: number },
  grid: number = PRESET_GRID_M,
): PlanSpecification {
  const rooms: PlanRoom[] = plan.rooms.map((room, position) => {
    if (position !== index) return room;
    const min = minSideForRoom(room);
    const lengthM =
      change.lengthM === undefined
        ? room.lengthM
        : clampRoomDimension(change.lengthM, min, grid);
    const widthM =
      change.widthM === undefined
        ? room.widthM
        : clampRoomDimension(change.widthM, min, grid);
    return {
      ...room,
      lengthM,
      widthM,
      areaM2: Math.round(lengthM * widthM * 100) / 100,
    };
  });
  return rebuildPlan(plan, rooms);
}

/** The plan as it stands, priced from its own rooms rather than a cache. */
export function priceEditedPlan(
  plan: PlanSpecification,
  marketCode: string,
): PlanPrice | null {
  return planPrice(plan, marketCode, { fresh: true });
}
