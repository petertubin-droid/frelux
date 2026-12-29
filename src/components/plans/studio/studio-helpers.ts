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

/**
 * Has this visitor chosen a board size on this device?
 *
 * Admin > Plan Studio sets the size a first-time visitor opens at, and a
 * visitor who has picked their own size keeps it: their choice is a preference
 * about their screen, not something a site setting should overwrite.
 */
export function hasStoredBoardSize(): boolean {
  try {
    return BOARD_SIZES.includes(
      window.localStorage.getItem(BOARD_SIZE_KEY) as BoardSize,
    );
  } catch {
    return false;
  }
}

export function storedBoardSize(fallback: BoardSize = "standard"): BoardSize {
  try {
    const stored = window.localStorage.getItem(BOARD_SIZE_KEY);
    return BOARD_SIZES.includes(stored as BoardSize)
      ? (stored as BoardSize)
      : fallback;
  } catch {
    return fallback;
  }
}

/** The grid, written the way a drawing sheet states it. */
export const PRESET_GRID_LABEL = "50 mm";

/** The keys the board answers for a chosen room or wall. */
const BOARD_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Delete",
  "Backspace",
  "Escape",
  "[",
  "]",
  "{",
  "}",
  "r",
  "R",
  "m",
  "M",
]);

/** Controls that use the arrow keys themselves. */
const ARROW_OWNING_ROLES =
  "[role='slider'], [role='listbox'], [role='option'], [role='menu'], [role='menuitem'], [role='menuitemradio'], [role='combobox'], [role='tablist'], [role='tab'], [role='radiogroup'], [role='radio'], [role='spinbutton'], [role='tree'], [role='grid']";

/**
 * Whether a key pressed away from the board still belongs to the board.
 *
 * On a laptop the keyboard is how a draughtsman nudges: choose a room, then
 * press the arrows. The board only heard its keys while it held focus, so a
 * room that had just been added (focus still on Add room) or chosen from the
 * room list never moved (2026-12-26). A key pressed anywhere in the studio,
 * or anywhere at all while the workspace has the screen, now reaches the
 * board when something on it is chosen, unless a text box, a list, a slider
 * or another dialog owns that key.
 */
export function routesKeyToBoard(
  event: Pick<
    KeyboardEvent,
    "key" | "ctrlKey" | "metaKey" | "altKey" | "target"
  >,
  context: {
    board: Element | null;
    studio: Element | null;
    workspace: boolean;
    hasSelection: boolean;
  },
): boolean {
  if (!context.hasSelection || !context.board) return false;
  const modified = event.ctrlKey || event.metaKey;
  const duplicate = modified && event.key.toLowerCase() === "d";
  if (!duplicate && (modified || !BOARD_KEYS.has(event.key))) return false;
  // Letters on their own are shortcuts only without Alt (Alt+R is a menu).
  if (/^[a-z]$/i.test(event.key) && event.altKey) return false;
  const target = event.target;
  if (!(target instanceof Element)) return false;
  // The board's own handler already has it.
  if (context.board.contains(target)) return false;
  if (isTypingTarget(target)) return false;
  if (target.closest(ARROW_OWNING_ROLES)) return false;
  const dialog = target.closest("[role='dialog'], [role='alertdialog']");
  if (dialog && dialog !== context.studio) return false;
  if (context.studio?.contains(target)) return true;
  const ownerDocument = target.ownerDocument;
  const resting =
    target === ownerDocument?.body || target === ownerDocument?.documentElement;
  return context.workspace && resting;
}

/** Where the pointer is on the plan, in metres, or null off the board. */
export type BoardCursor = { x: number; y: number } | null;

/**
 * The pointer's place on the plan, kept outside React state. The board reports
 * every pointer step; only the status bar listens, so a moving mouse redraws
 * one line of text and not the whole studio (2026-12-28).
 */
export function createCursorStore() {
  let current: BoardCursor = null;
  const listeners = new Set<() => void>();
  return {
    get: (): BoardCursor => current,
    set(next: BoardCursor) {
      if (
        next === current ||
        (next && current && next.x === current.x && next.y === current.y)
      )
        return;
      current = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
export type CursorStore = ReturnType<typeof createCursorStore>;

/** The keyboard shortcuts the studio answers, for the shortcuts sheet. */
export function studioShortcuts(mod: string): {
  group: string;
  items: { keys: string; does: string }[];
}[] {
  return [
    {
      group: "Move and size a chosen room",
      items: [
        { keys: "Arrow keys", does: "Move it one grid step" },
        { keys: "Shift + arrows", does: "Move it ten grid steps" },
        {
          keys: "Alt + arrows",
          does: "Make it wider, narrower, longer or shorter",
        },
        {
          keys: "M, or triple click",
          does: "Pick it up: it follows the pointer",
        },
        { keys: "Click or Enter", does: "Put a picked-up room down" },
        {
          keys: "Esc",
          does: "Put a picked-up room back; else let the room go",
        },
      ],
    },
    {
      group: "Turn, copy and remove",
      items: [
        { keys: "R / Shift + R", does: "Turn a quarter, one way or the other" },
        { keys: "[ and ]", does: "Turn one degree (Shift: fifteen)" },
        { keys: `${mod} + D`, does: "Duplicate it" },
        { keys: "Delete", does: "Remove it" },
      ],
    },
    {
      group: "The drawing",
      items: [
        { keys: `${mod} + S`, does: "Save in this browser" },
        { keys: `${mod} + Z`, does: "Undo" },
        { keys: `${mod} + Shift + Z`, does: "Redo" },
        { keys: "?", does: "Show or hide this list" },
        {
          keys: "Esc, nothing chosen",
          does: "Leave the full-screen workspace",
        },
      ],
    },
  ];
}
