/**
 * Editing a plan.
 *
 * The plans are drawn from a room schedule, so editing one is editing that
 * schedule: change a bedroom's width and the drawing, the floor area, the door
 * schedule and the price all move together, because they are all derived from
 * the same rooms. Nothing here keeps a second copy of the plan: an edit hands
 * the rooms back to the assembler the catalogue uses.
 */

import { rebuildPlan, type PlanRoom, type PlanSpecification } from "./plan-presets";
import { planPrice, type PlanPrice } from "./plan-pricing";

/** The smallest and largest dimension a visitor may type, in metres. */
export const PLAN_ROOM_MIN_M = 1.5;
export const PLAN_ROOM_MAX_M = 12;

/** Round to 50 mm, the way the plans are drawn. */
export const roundToHalf = (value: number) => Math.round(value * 20) / 20;

export function clampRoomDimension(value: number): number {
  if (!Number.isFinite(value)) return PLAN_ROOM_MIN_M;
  return roundToHalf(
    Math.min(PLAN_ROOM_MAX_M, Math.max(PLAN_ROOM_MIN_M, value)),
  );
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
): PlanSpecification {
  const rooms: PlanRoom[] = plan.rooms.map((room, position) => {
    if (position !== index) return room;
    const lengthM =
      change.lengthM === undefined
        ? room.lengthM
        : clampRoomDimension(change.lengthM);
    const widthM =
      change.widthM === undefined
        ? room.widthM
        : clampRoomDimension(change.widthM);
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
