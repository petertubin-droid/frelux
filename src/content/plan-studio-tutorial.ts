/**
 * The Plan Studio tutorial: one walk through the drafting board, written twice.
 *
 * The board is used with a mouse and keyboard on a desktop and with a thumb on a
 * phone, and the two are not the same instructions: "drag a grip" and "Alt +
 * arrows" mean nothing on glass, and "pinch" means nothing on a mouse. So each
 * step carries a desktop body and a touch body, and a step that only makes sense
 * on one kind of screen says so. The guided tour on the page, the written
 * tutorial below the board and the prerendered HTML all read from this file, so
 * the three cannot drift apart.
 *
 * Every instruction names a control that exists on the page by the label it
 * carries there. A test walks the steps and finds each one.
 */

export type TutorialMode = "desktop" | "touch";

export const TUTORIAL_MODE_LABELS: Record<TutorialMode, string> = {
  desktop: "Desktop",
  touch: "Phone & tablet",
};

export interface TutorialStep {
  id: string;
  title: string;
  /** What to do, for a mouse and keyboard. */
  desktop: string;
  /** What to do, for a finger. */
  touch: string;
  /** A note for architects and draughtsmen working to a brief. */
  pro?: string;
  /**
   * Where the step points, best first. `data-tutorial` names are tried in order
   * and the first one on the page wins; none found centres the card instead.
   */
  targets: string[];
  /** Only shown on these screens. Omitted means both. */
  only?: TutorialMode;
  /**
   * Said when the step's own control is not on the page yet, because it only
   * appears once there is something to act on.
   */
  needs?: string;
}

export const PLAN_STUDIO_TUTORIAL: TutorialStep[] = [
  {
    id: "welcome",
    title: "Welcome to Plan Studio",
    desktop:
      "This tour walks through drawing a plan from an empty board to a measured, priced building in about two minutes. You can keep working while it is open: every step points at the real control.",
    touch:
      "This tour walks through drawing a plan on your phone or tablet in about two minutes. Each step scrolls to the real control and you can tap it while the tour stays open.",
    targets: ["toolbar"],
  },
  {
    id: "start",
    title: "Start a plan",
    desktop:
      "Begin from a published plan, read one from a photo of a drawing, or press New blank preset for an empty board. Starting from a published plan is the fastest way to learn the board.",
    touch:
      "Begin from a published plan, read one from a photo of a drawing, or tap New blank preset for an empty board. On a phone, starting from a published plan saves a lot of drawing.",
    pro: "Drawing from an existing set? Read a plan photo pulls the room schedule off the sheet, then you correct it here.",
    targets: ["start-from", "toolbar"],
  },
  {
    id: "add-room",
    title: "Add rooms and spaces",
    desktop:
      "Press Add room for a new room, Add staircase for a flight, or one of the outdoor buttons for a sit-out, balcony or other space outside the walls. Each new room is selected so you can size it straight away.",
    touch:
      "Tap Add room for a new room, Add staircase for a flight, or an outdoor button for a sit-out or balcony. The toolbar wraps onto several lines on a phone, so scroll it if you cannot see a button.",
    targets: ["add-room", "toolbar"],
  },
  {
    id: "board",
    title: "Select, move and resize on the board",
    desktop:
      "Click a room to select it, then drag it to move. A selected room has eight grips: drag a corner or an edge to resize, and the opposite edge stays put. Double-click a wall or opening to edit it (or a room interior for its turn grip). Triple-click a room (or press M) to anchor-hold and move it, or set its angle in the room panel. Zoom with the buttons or Ctrl + wheel (a trackpad pinch works too) and, once zoomed, drag the empty grid to pan.",
    touch:
      "Tap a room to select it and drag it with one finger to move. Drag a corner or edge grip to resize; a magnified view in the corner shows exactly where it lands. To turn a room, double-tap it for a turning grip, or set the angle in the room panel. Pinch with two fingers to zoom; a pinch never moves a room, so it is safe to look closer mid-edit.",
    pro: "Rooms snap to a 50 mm grid (1 inch in imperial), so a dimension read off the board is a buildable dimension.",
    targets: ["board"],
  },
  {
    id: "room-chips",
    title: "Choose a room by name",
    desktop:
      "The chips above the board list every room on this floor. Click one to select a room that is hard to reach with the mouse, such as a store tucked behind a corridor.",
    touch:
      "On a small screen a room can be a few millimetres of glass. Tap its name in the chips above the board instead: it selects the room and opens its panel, which is the quickest way to its doors and windows.",
    targets: ["room-chips", "board"],
    needs:
      "The chips appear once the floor has a room. Press Add room to see them.",
  },
  {
    id: "selected-room",
    title: "Type exact sizes",
    desktop:
      "The Selected room panel holds the name, the use, the drawn size and the rotation. Type a width or depth and the board redraws when you leave the field; the room keeps its place.",
    touch:
      "Scroll down to the Selected room panel to type a name, pick the use and enter the width and depth. Typing is more precise than dragging on glass, and the board redraws as soon as you leave the field.",
    pro: "The use you pick sets the smallest side Checks will accept for that room, so set it as you go rather than at the end.",
    targets: ["selected-room"],
  },
  {
    id: "openings",
    title: "Place doors and windows",
    desktop:
      "With a room selected, open Doors and windows, choose the type and the wall, and place it. Use the middle-of-wall buttons for a centred opening, or drag the opening along its wall on the board; the magnet holds the corners and the middle. Choose a placed opening to set its style: a single, double, sliding, pocket or bifold door or an archway, and a casement, sliding, fixed or louvre window with its panes.",
    touch:
      "With a room selected, scroll to Doors and windows, choose the type and wall, then tap a middle-of-wall button to place it centred. Tap a placed opening to pick its style, such as a double or sliding door. Fine positions are easier typed than dragged on a phone.",
    pro: "Openings use your market's standard sizes and are the same objects the calculators deduct from wall, plaster and paint areas.",
    targets: ["openings", "selected-room"],
    needs:
      "Doors and windows open once a room is selected. Choose a room on the board or in the chips.",
  },
  {
    id: "walls",
    title: "Draw and edit walls",
    desktop:
      "In Walls, press Draw wall, then press and drag on the board. Walls run square to the grid; hold Shift to free the angle. A wall between two rooms can be chosen and slid, or removed to join the rooms into one.",
    touch:
      "In Walls, tap Draw wall, then press and drag on the board with one finger. Walls run square to the grid. To join two rooms, choose the wall between them and remove it.",
    targets: ["walls", "room-walls"],
  },
  {
    id: "furniture",
    title: "Try the furniture",
    desktop:
      "Choose a room, then pick a piece under Furniture: it is placed in that room at a standard size for your market. Drag it on the board, or use the arrows to move it, R to turn it and Delete to remove it. Furniture checks warn when a piece leaves its room, overlaps another or blocks a door. Furniture is never priced and never changes a measure.",
    touch:
      "Choose a room, then tap a piece under Furniture to place it there. Drag it with one finger, and use Turn, Copy and Remove in its panel. Furniture checks warn when a piece blocks a door or leaves its room. It is never priced.",
    pro: "Bed and door sizes follow the market: Twin, Full, Queen and King in North America, metric sizes elsewhere.",
    targets: ["furniture", "board"],
  },
  {
    id: "floors",
    title: "Add floors",
    desktop:
      "The floor tabs above the board are the storeys. Add floor starts a new storey as a copy of the one below, so a duplex is edited floor by floor. Each tab shows how many rooms it holds.",
    touch:
      "Find the floor tabs above the board. Add floor copies the floor below, then you change what differs. The building totals add every floor.",
    targets: ["floors"],
  },
  {
    id: "board-view",
    title: "Give the board more room",
    desktop:
      "Choose a compact, standard or tall board while you draw a large footprint, or press Full screen to give the whole screen to the drawing. Exit full screen gives it back.",
    touch:
      "Turn your phone sideways and the board takes the full height. No room to turn it? Tap Landscape. Full screen hides everything but the drawing; tap Exit full screen to return.",
    targets: ["board-view", "board"],
  },
  {
    id: "history",
    title: "Undo, redo and the magnet",
    desktop:
      "Every change can be undone: Ctrl + Z to undo, Ctrl + Shift + Z or Ctrl + Y to redo, or the buttons on the board. The magnet button switches snapping to neighbouring edges and centres on and off.",
    touch:
      "The small bar on the board holds undo, redo and the magnet. Undo is always one tap away, so try things freely. Turn the magnet off if a room keeps jumping to its neighbour.",
    targets: ["history", "board"],
  },
  {
    id: "plot",
    title: "Fit the plan to the plot",
    desktop:
      "In Plot and walls, choose a common plot size or enter your own, set the front, side and rear setbacks, and pick the external and internal wall thicknesses. The site plan shows the buildable area and flags a building that runs past a setback.",
    touch:
      "Scroll to Plot and walls to choose your plot size or type your own, then set the setbacks. The site plan shows whether the building fits. A plan that does not fit cannot be handed to the calculators.",
    pro: "Enter the setbacks your planning authority requires; the check is geometric only and is not a planning approval.",
    targets: ["plot"],
  },
  {
    id: "cost",
    title: "Read the live quantities and checks",
    desktop:
      "Live cost measures floor area, wall area, openings and block count from the drawing as it changes, and prices them where your market has reference prices. Checks lists what would stop the plan being built or measured: rooms too small or overlapping, openings that do not fit their wall, a floor with no staircase up, or a building past a setback.",
    touch:
      "Live cost and Checks update with every change. Glance at them after each edit: a red check names the room to fix, and tapping its name in the chips takes you to it.",
    targets: ["cost", "checks"],
  },
  {
    id: "shell",
    title: "See it in 3D",
    desktop:
      "Show 3D shell draws the rooms, walls and openings as a solid at your market's wall thicknesses. Drag to turn it. It is a second view of the same drawing, so nothing you do there changes the plan.",
    touch:
      "Tap Show 3D shell to see the building as a solid and drag with a finger to turn it. It loads only when asked, so it costs nothing on a slow connection until you open it.",
    targets: ["shell"],
  },
  {
    id: "handoff",
    title: "Save, export and price every trade",
    desktop:
      "Save keeps the plan in this browser, Export JSON downloads it, and Export PNG or Export PDF prints a drawing sheet. Use in the calculators makes this plan the shared building, so blockwork, roofing, plastering, tiling, painting, electrical and plumbing all measure the same rooms.",
    touch:
      "Tap Save to keep the plan on this device, or Export PDF to share a drawing sheet. Use in the calculators sends the plan to every trade calculator. Sign in to keep plans in your account across devices.",
    pro: "Export JSON is the full drawing: send it to a colleague and Import JSON opens it exactly as you left it.",
    targets: ["handoff", "toolbar"],
  },
  {
    id: "shortcuts",
    title: "Keyboard shortcuts",
    desktop:
      "Click a room on the board, then: arrows move it one grid step (Shift + arrows, ten), Alt + arrows resize it, [ and ] turn it a degree (Shift for 15°), Ctrl + D copies it, Delete removes it and Escape lets it go. A chosen piece of furniture moves with the arrows, turns with R and goes with Delete. On a Mac use ⌘ for Ctrl.",
    touch:
      "Using a tablet with a keyboard? The desktop shortcuts work too: arrows move the selected room, Alt + arrows resize it and Ctrl + Z undoes.",
    targets: ["board"],
    only: "desktop",
  },
  {
    id: "precision",
    title: "When to switch to a computer",
    desktop: "",
    touch:
      "A phone is fine for sketching, checking and small changes. For a full set of rooms or precise wall work, open the same page on a computer: Save or Export JSON here, then Import JSON there.",
    targets: ["toolbar"],
    only: "touch",
  },
];

/** The steps for one kind of screen, in order. */
export function tutorialSteps(mode: TutorialMode): TutorialStep[] {
  return PLAN_STUDIO_TUTORIAL.filter(
    (step) => !step.only || step.only === mode,
  );
}

/** The body for one kind of screen. */
export function tutorialBody(step: TutorialStep, mode: TutorialMode): string {
  return mode === "desktop" ? step.desktop : step.touch;
}

/** Keyboard shortcuts, written as a drawing sheet's legend states them. */
export const PLAN_STUDIO_SHORTCUTS: { keys: string; action: string }[] = [
  {
    keys: "Click",
    action: "Select a room, opening, wall or piece of furniture",
  },
  {
    keys: "Arrows",
    action: "Move the selected room or piece of furniture one grid step",
  },
  { keys: "Shift + arrows", action: "Move it ten grid steps" },
  { keys: "Alt + arrows", action: "Resize the selected room" },
  { keys: "[ and ]", action: "Turn the selected room 1° (Shift for 15°)" },
  { keys: "Ctrl + D", action: "Copy the selected room" },
  { keys: "R", action: "Turn the selected piece of furniture 90°" },
  { keys: "Delete", action: "Remove the selected room or piece of furniture" },
  { keys: "Escape", action: "Let go of the selection or stop drawing a wall" },
  { keys: "Ctrl + Z", action: "Undo" },
  { keys: "Ctrl + Shift + Z or Ctrl + Y", action: "Redo" },
  { keys: "Ctrl + wheel", action: "Zoom the board" },
  { keys: "Shift while drawing", action: "Draw a wall at any angle" },
];

/** Touch gestures, for the same legend on glass. */
export const PLAN_STUDIO_GESTURES: { keys: string; action: string }[] = [
  {
    keys: "Tap",
    action: "Select a room, opening, wall or piece of furniture",
  },
  {
    keys: "Tap a room chip",
    action: "Select a room by name, however small it is",
  },
  {
    keys: "One-finger drag",
    action:
      "Move a room or a piece of furniture, or drag a grip to resize a room; a magnified view in the corner shows where it lands",
  },
  {
    keys: "Double-tap a chosen room",
    action: "Bring out the turning grip, then drag it to turn the room",
  },
  {
    keys: "Two-finger pinch",
    action: "Zoom the board without moving anything",
  },
  {
    keys: "Turn the phone",
    action: "Board takes the full height in landscape",
  },
  {
    keys: "Landscape / Full screen",
    action: "The same, without turning the phone",
  },
];

/** Where the tour has been seen. Bumped when the steps change materially. */
export const TUTORIAL_STORAGE_KEY = "frelux.plan-studio.tutorial.v1";

export type TutorialState = "unseen" | "dismissed" | "done";

export function readTutorialState(): TutorialState {
  try {
    const value = localStorage.getItem(TUTORIAL_STORAGE_KEY);
    return value === "done" || value === "dismissed" ? value : "unseen";
  } catch {
    return "unseen";
  }
}

export function writeTutorialState(
  state: Exclude<TutorialState, "unseen">,
): void {
  try {
    localStorage.setItem(TUTORIAL_STORAGE_KEY, state);
  } catch {
    /* private mode: the offer simply returns next visit */
  }
}
