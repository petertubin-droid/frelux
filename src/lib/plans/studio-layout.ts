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

/**
 * Whether the inspector column starts open in the workspace. A rotated phone
 * has ~400 px of height and ~850 px of width: the canvas takes priority there,
 * so the inspector opens from the title bar instead of taking a third of the
 * screen on arrival. Every larger screen shows it beside the board.
 */
export function inspectorStartsOpen(viewport: Viewport): boolean {
  return !(
    viewport.width > viewport.height &&
    viewport.height <= 560 &&
    !isDesktop(viewport)
  );
}

/**
 * The board's height in the workspace: the window less the title bar and the
 * floor/size row above the board. A desktop keeps that row on screen, so the
 * board and its controls fit without scrolling; a rotated phone gives the
 * board the whole height and scrolls to reach the row.
 */
export function workspaceBoardHeight(viewport: Viewport): string {
  if (workspaceLayout(viewport) === "stacked") {
    return "clamp(270px, 47dvh, 450px)";
  }
  if (!inspectorStartsOpen(viewport)) {
    return "calc(100dvh - 4.25rem)";
  }
  // Cap tall portrait screens (e.g. a phone using Desktop Mode) so the board
  // keeps clean architectural proportions instead of stretching down the screen.
  if (viewport.height > viewport.width) {
    return "min(calc(100dvh - 11.5rem), 600px)";
  }
  return "min(calc(100dvh - 11.5rem), 760px)";
}

/** CSS grid template for the window body. */
export function studioGridStyle(
  viewport: Viewport,
  workspace: boolean,
  inspectorOpen = true,
): {
  gridTemplateColumns?: string;
  gridTemplateRows?: string;
  "--studio-board-h"?: string;
} {
  if (!workspace) return {};
  if (workspaceLayout(viewport) === "stacked") {
    return {
      gridTemplateColumns: "minmax(0, 1fr)",
      // Tool rail, canvas, drawer. The canvas holds more than the board (the
      // furniture, 3D, totals and cost panels scroll inside it), so it is held
      // to its content up to 58% of the window and scrolls past that; the
      // drawer keeps the rest. Sized "auto", the canvas took the whole window
      // on a phone and left the drawer no height at all.
      gridTemplateRows: "auto fit-content(58%) minmax(0, 1fr)",
      "--studio-board-h": workspaceBoardHeight(viewport),
    };
  }
  const rail = `${workspaceRailWidth(viewport)}px`;
  return {
    gridTemplateColumns: inspectorOpen
      ? `${rail} minmax(0, 1fr) ${workspaceDrawerWidth(viewport)}px`
      : `${rail} minmax(0, 1fr)`,
    gridTemplateRows: "minmax(0, 1fr)",
    "--studio-board-h": workspaceBoardHeight(viewport),
  };
}

/**
 * Whether the studio opens as the full-screen workspace without being asked:
 * a desktop browser tall enough for it, or any touch screen held landscape
 * (a tablet or a rotated phone). Read from media queries, so a browser
 * without matchMedia (a test, an old browser) keeps the page layout.
 */
export const AUTO_WORKSPACE_QUERIES = [
  "(min-width: 1024px) and (min-height: 600px)",
  "(orientation: landscape) and (pointer: coarse)",
] as const;

export function autoWorkspaceFromMedia(
  matches: (query: string) => boolean,
): boolean {
  return AUTO_WORKSPACE_QUERIES.some((query) => {
    try {
      return matches(query);
    } catch {
      return false;
    }
  });
}

/**
 * The visitor's own choice beats the automatic one. Leaving the workspace on a
 * screen that opens it automatically is remembered on the device, so the page
 * view is what they get next time; entering it again forgets that.
 */
export type WorkspacePreference = "on" | "off" | null;
export const WORKSPACE_PREFERENCE_KEY = "frelux.planStudio.workspace";

export function resolveWorkspace(
  preference: WorkspacePreference,
  automatic: boolean,
): boolean {
  return preference === null ? automatic : preference === "on";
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
  `studio-tool inline-flex min-h-10 items-center gap-2 rounded-md border px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40 ${
    active
      ? "border-primary/90 bg-primary text-primary-foreground shadow-sm hover:bg-primary/95"
      : "border-transparent text-foreground/85 hover:border-border/80 hover:bg-accent/75 hover:text-accent-foreground"
  }`;

/* ------------------------------------------------------------ page window -- */

/**
 * How the studio window lays out on the page (not in the landscape
 * workspace), decided by the window's own width rather than the screen's.
 *
 * The site's side navigation takes ~300 px of a desktop screen, so a 1440 px
 * screen leaves the window ~1060 px. Laid out by screen width, that window got
 * the full 200 px palette and the 340 px inspector and the board was squeezed
 * to ~450 px: the smallest pane on the page was the drawing. Measuring the
 * window keeps the board the largest pane: the palette drops to captioned
 * icon tiles before the board gives up its width.
 *
 * - `three`: palette with names | board | inspector.
 * - `three-compact`: captioned icon palette | board | narrower inspector.
 * - `two`: captioned icon palette | board, the inspector full width below.
 * - `stacked`: one column (phones, and before the window has been measured).
 */
export type PageColumns = "three" | "three-compact" | "two" | "stacked";

export const PAGE_THREE_MIN_PX = 1180;
export const PAGE_THREE_COMPACT_MIN_PX = 960;
export const PAGE_TWO_MIN_PX = 720;

export function pageColumns(windowWidth: number): PageColumns {
  if (!Number.isFinite(windowWidth) || windowWidth <= 0) return "stacked";
  if (windowWidth >= PAGE_THREE_MIN_PX) return "three";
  if (windowWidth >= PAGE_THREE_COMPACT_MIN_PX) return "three-compact";
  if (windowWidth >= PAGE_TWO_MIN_PX) return "two";
  return "stacked";
}

/** Width of the captioned icon palette (4.75rem tiles plus padding). */
export const COMPACT_RAIL_PX = 96;

/** CSS grid columns for the window body on the page. */
export function pageGridColumns(columns: PageColumns): string {
  switch (columns) {
    case "three":
      return "200px minmax(0, 1fr) 340px";
    case "three-compact":
      return `${COMPACT_RAIL_PX}px minmax(0, 1fr) 300px`;
    case "two":
      return `${COMPACT_RAIL_PX}px minmax(0, 1fr)`;
    default:
      // One column that never grows past the window: a palette row that
      // scrolls sideways must not widen the grid to its full length.
      return "minmax(0, 1fr)";
  }
}

/** The palette shows names beside its icons only in the wide layout. */
export function pageRailShowsLabels(
  columns: PageColumns,
  phone: boolean,
): boolean {
  if (columns === "three") return true;
  if (columns === "stacked") return !phone;
  return false;
}
