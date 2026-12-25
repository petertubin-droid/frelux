/**
 * The colours doors and windows are drawn in, shared by the Plan Studio
 * board and the printed plan sheet so a window looks the same on both
 * (2026-12-25). Before this, the board glazed its windows with a pale blue
 * band and the sheet printed two bare lines, so a printed window read as a
 * gap in the wall.
 */

/** The pale band a window's glass is drawn on, so it never reads as a gap. */
export const WINDOW_GLASS = "#e0f2fe";
/** Windows are blue, doors violet, plain openings slate: never wall ink. */
export const WINDOW_INK = "#0284c7";
export const DOOR_INK = "#7c3aed";
export const OPENING_INK = "#64748b";
/** The glass band's width as a share of the cut it sits in. */
export const GLASS_BAND_SHARE = 0.55;
/** A window in a hand-drawn wall: its two lines sit this share of the wall's thickness either side of the middle. */
export const WALL_WINDOW_LINE_SHARE = 0.22;
