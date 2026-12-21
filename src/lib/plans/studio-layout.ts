/**
 * The Plan Studio workspace: how the window is laid out, which inspector
 * groups are open, and the tick marks along the board's rulers.
 *
 * The studio is drawn as a drafting application window: a title bar with the
 * plan's name, a tool palette on the left, the board in the middle and the
 * inspector (the drawer) on the right. The landscape workspace takes the whole
 * screen with all three side by side, so a visitor sees the board and every
 * drawer section at once. Kept pure so the decisions are tested without a
 * browser.
 */
import { isDesktop, isPhone, type Viewport } from "./board-view";

/** Side by side (tools | board | drawer) or one above the other. */
export type WorkspaceLayout = "columns" | "stacked";

/**
 * The landscape workspace puts the drawer beside the board whenever the screen
 * is wider than it is tall, or is a desktop. Only an upright phone stacks: a
 * 390 px column cannot hold three panes, so the board sits on top and the
 * drawer scrolls under it.
 */
export function workspaceLayout(viewport: Viewport): WorkspaceLayout {
  if (isDesktop(viewport)) return "columns";
  return viewport.width > viewport.height ? "columns" : "stacked";
}

/** The width of the drawer column in the landscape workspace, in px. */
export function workspaceDrawerWidth(viewport: Viewport): number {
  if (workspaceLayout(viewport) === "stacked") return viewport.width;
  // A rotated phone has ~700-900 px: a third for the drawer keeps the board
  // the larger pane; a desktop gets the full inspector width.
  if (!isDesktop(viewport)) {
    return Math.max(260, Math.min(320, Math.round(viewport.width * 0.36)));
  }
  return viewport.width >= 1440 ? 360 : 320;
}

/** The width of the tool palette: icons only on a small landscape screen. */
export function workspaceRailWidth(viewport: Viewport): number {
  if (workspaceLayout(viewport) === "stacked") return viewport.width;
  return isDesktop(viewport) ? 200 : 56;
}

/** The palette shows its group names only where there is room for them. */
export function railShowsLabels(
  viewport: Viewport,
  workspace: boolean,
): boolean {
  if (!workspace) return !isPhone(viewport);
  // A stacked workspace lays the palette out as one scrolling row of icons.
  if (workspaceLayout(viewport) === "stacked") return false;
  return workspaceRailWidth(viewport) >= 200;
}

/** CSS grid template for the window body. */
export function studioGridStyle(
  viewport: Viewport,
  workspace: boolean,
): {
  gridTemplateColumns?: string;
  gridTemplateRows?: string;
  "--studio-board-h"?: string;
} {
  if (!workspace) return {};
  if (workspaceLayout(viewport) === "stacked") {
    return {
      gridTemplateColumns: "minmax(0, 1fr)",
      gridTemplateRows: "auto minmax(0, 1fr) minmax(0, 42%)",
      "--studio-board-h": "calc(58dvh - 8rem)",
    };
  }
  return {
    gridTemplateColumns: `${workspaceRailWidth(viewport)}px minmax(0, 1fr) ${workspaceDrawerWidth(viewport)}px`,
    gridTemplateRows: "minmax(0, 1fr)",
    "--studio-board-h": "calc(100dvh - 5rem)",
  };
}

/* ---------------------------------------------------------------- drawer -- */

export const INSPECTOR_GROUPS = [
  { id: "walls", title: "Walls & partitions" },
  { id: "plot", title: "Plot & setbacks" },
  { id: "rooms", title: "Rooms & openings" },
  { id: "checks", title: "Checks" },
  { id: "library", title: "Start, read & library" },
] as const;

export type InspectorGroupId = (typeof INSPECTOR_GROUPS)[number]["id"];
export type InspectorOpenState = Record<InspectorGroupId, boolean>;

/** Every group starts open: nothing a visitor needs is hidden on arrival. */
export function defaultInspectorState(): InspectorOpenState {
  return { walls: true, plot: true, rooms: true, checks: true, library: true };
}

export function toggleInspectorGroup(
  state: InspectorOpenState,
  id: InspectorGroupId,
): InspectorOpenState {
  return { ...state, [id]: !state[id] };
}

export function setAllInspectorGroups(open: boolean): InspectorOpenState {
  return { walls: open, plot: open, rooms: open, checks: open, library: open };
}

/**
 * Choosing something on the board opens the group that edits it, so a
 * collapsed drawer never hides the panel the visitor just asked for.
 */
export function openForSelection(
  state: InspectorOpenState,
  selection: { room?: boolean; wall?: boolean },
): InspectorOpenState {
  let next = state;
  if (selection.room && !next.rooms) next = { ...next, rooms: true };
  if (selection.wall && !next.walls) next = { ...next, walls: true };
  return next;
}

/** While the tutorial runs every group is open, so each step finds its target. */
export function effectiveInspectorState(
  state: InspectorOpenState,
  tutorialOpen: boolean,
): InspectorOpenState {
  return tutorialOpen ? setAllInspectorGroups(true) : state;
}

/* ---------------------------------------------------------------- rulers -- */

/**
 * Tick marks for a decorative ruler `length` px long: a minor tick every
 * `step` px and a major tick every fifth. The ruler carries no numbers because
 * the board's own zoom decides what a pixel is worth; the dimensions on the
 * drawing are the measurements.
 */
export function rulerTicks(
  length: number,
  step = 10,
): { at: number; major: boolean }[] {
  if (!Number.isFinite(length) || length <= 0 || !(step > 0)) return [];
  const ticks: { at: number; major: boolean }[] = [];
  for (let index = 0; index * step <= length; index += 1) {
    ticks.push({ at: index * step, major: index % 5 === 0 });
  }
  return ticks;
}

/* --------------------------------------------------------------- palette -- */

/**
 * One palette or toolbar button: an icon tile with its name for screen readers
 * and as a tooltip, and the name shown beside it where `showLabel` is set.
 */
export const toolTileClass = (active = false): string =>
  `studio-tool inline-flex min-h-10 items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40 ${
    active
      ? "bg-primary text-primary-foreground"
      : "text-foreground/90 hover:bg-white/10"
  }`;
