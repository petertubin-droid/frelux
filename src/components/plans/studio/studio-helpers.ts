/**
 * Small readouts, keys and constants shared by the Plan Studio page and its
 * parts. Moved out of src/pages/PlanStudio.tsx unchanged.
 */
import {
  formatArea,
  formatLength,
  CONVERSIONS,
  getStoredUnitSystem,
  type UnitSystem,
} from "@/lib/international/units-display";
import type { SpaceType } from "@/lib/measurement/types";

/**
 * Studio readouts.
 *
 * Two decimals in metres keeps a small room legible and keeps the printed
 * figure the same one the tests and the schedule quote. An imperial visitor sees
 * feet and square feet from the shared conversion, never a metre figure labelled
 * as feet.
 */
export function areaReadout(sqMetres: number): string {
  const system = getStoredUnitSystem();
  return system === "imperial"
    ? formatArea(sqMetres, system)
    : `${sqMetres.toFixed(2)} m²`;
}

/** A size typed in the visitor's unit, in metres, before grid snapping. */
export function typedToMetres(value: number, system: UnitSystem): number {
  return system === "imperial" ? value / CONVERSIONS.M_TO_FT : value;
}

export function lengthReadout(metres: number): string {
  const system = getStoredUnitSystem();
  return system === "imperial"
    ? formatLength(metres, system)
    : `${metres.toFixed(2)} m`;
}

/** A room's name as a person reads it in an undo label. */
export const roomLabel = (room: { name: string } | null | undefined) =>
  room?.name.trim() || "room";

/** Typing in a field owns its keys: the board's shortcuts stand aside. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

/** Ctrl on Windows and Linux, Cmd on a Mac. */
export const IS_MAC =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
export const MOD_KEY = IS_MAC ? "⌘" : "Ctrl";

export const SPACE_TYPES: SpaceType[] = [
  "living_room",
  "parlour",
  "dining",
  "kitchen",
  "bedroom",
  "bathroom",
  "toilet",
  "corridor",
  "staircase",
  "store",
  "office",
  "balcony",
  "veranda",
  "sitout",
  "terrace",
  "porch",
  "garage",
  "other",
];

/**
 * How tall the drawing board is drawn. The board is the window onto the plan,
 * so it has three sizes rather than one: a phone-sized strip while the numbers
 * are being typed, the standard board for drawing, and a tall board for a plan
 * that needs the whole footprint in view. The choice is remembered.
 */
export const BOARD_SIZES = ["compact", "standard", "tall"] as const;
export type BoardSize = (typeof BOARD_SIZES)[number];
export const BOARD_SIZE_LABELS: Record<BoardSize, string> = {
  compact: "Compact",
  standard: "Standard",
  tall: "Tall",
};
export const BOARD_SIZE_KEY = "frelux.plan-board-size";

export function storedBoardSize(): BoardSize {
  try {
    const stored = window.localStorage.getItem(BOARD_SIZE_KEY);
    return BOARD_SIZES.includes(stored as BoardSize)
      ? (stored as BoardSize)
      : "standard";
  } catch {
    return "standard";
  }
}

/** The grid, written the way a drawing sheet states it. */
export const PRESET_GRID_LABEL = "50 mm";
