/**
 * How the drafting board is framed, at every size of screen.
 *
 * Three complaints, one cause: the board was framed like a card. It carried a
 * border at every width, it was capped at a fraction of the viewport height
 * (42, 58 or 76 svh) which on a rotated phone is a strip a few centimetres tall,
 * and it had no way to take the screen on a desktop where the drawing is the
 * work. This module is the whole of that decision, kept pure so the framing can
 * be tested without a browser:
 *
 *  - a phone gets no border, because the border is a picture frame around the
 *    whole screen and it costs the drawing pixels it cannot spare;
 *  - a rotated phone gets the full viewport height, not a fraction of it;
 *  - a desktop can take the full screen, and the board then fills it;
 *  - the height cap only applies where there is room to cap it.
 */

export type BoardSize = "compact" | "standard" | "tall";

/**
 * The board's height in pixels, per size, on a phone and on a wider screen.
 *
 * This is the shipped default, and the shape Admin > Plan Studio saves into
 * `site_settings.plan_studio_settings` (see plan-studio-settings.ts). Keeping the
 * numbers here means the studio still draws the same board when the row is
 * NULL, unreadable or not migrated yet.
 */
export interface BoardHeights {
  compact: { phone: number; desktop: number };
  standard: { phone: number; desktop: number };
  tall: { phone: number; desktop: number };
}

export const BOARD_HEIGHTS: BoardHeights = Object.freeze({
  compact: Object.freeze({ phone: 270, desktop: 380 }),
  standard: Object.freeze({ phone: 370, desktop: 520 }),
  tall: Object.freeze({ phone: 480, desktop: 720 }),
}) as BoardHeights;

export interface Viewport {
  width: number;
  height: number;
  /** A coarse pointer, i.e. a finger rather than a mouse. */
  touch?: boolean;
}

/** Below this width the board is the phone layout. Matches Tailwind's `sm`. */
export const PHONE_MAX_WIDTH = 640;
/** A desktop in the site's own breakpoint terms. Matches Tailwind's `lg`. */
export const DESKTOP_MIN_WIDTH = 1024;
/**
 * A phone held sideways: wider than it is tall, and not tall enough for the
 * capped heights to be worth anything.
 */
export const LANDSCAPE_MAX_HEIGHT = 560;

export function isPhone(viewport: Viewport): boolean {
  return viewport.width < PHONE_MAX_WIDTH;
}

export function isDesktop(viewport: Viewport): boolean {
  return viewport.width >= DESKTOP_MIN_WIDTH;
}

/** A phone rotated to landscape, where the board must take the whole height. */
export function isRotatedPhone(viewport: Viewport): boolean {
  return (
    viewport.width > viewport.height &&
    viewport.height <= LANDSCAPE_MAX_HEIGHT &&
    viewport.width < DESKTOP_MIN_WIDTH
  );
}

export interface BoardFrameInput {
  viewport: Viewport;
  boardSize: BoardSize;
  /** The reader asked for the board to take the screen. */
  fullscreen: boolean;
  /**
   * The board is in landscape, whether because the phone was turned or because
   * the reader asked for it. The frame follows the request, not the hardware:
   * the control existed before this and set a flag the frame ignored.
   */
  landscape?: boolean;
  /**
   * The landscape workspace holds the board in a column beside the drawer:
   * the board fills that column's height instead of a fixed size.
   */
  workspace?: boolean;
  /** The admin's board heights; absent means the shipped sizes. */
  heights?: BoardHeights | null;
}

/**
 * The height the board takes when it is not fullscreen, by size and screen.
 *
 * With no `heights`, the shipped class list is used exactly as before. With
 * heights (the admin's saved values), the board is the configured number of
 * pixels: a phone keeps a floor of 90% of it so the sheet never collapses, and
 * a portrait phone still caps the desktop size at 600 px so a tall phone does
 * not stretch the sheet off the screen. A rotated phone is the whole screen by
 * design, whatever the sizes say.
 */
export function boardHeightClass(
  boardSize: BoardSize,
  viewport: Viewport,
  heights?: BoardHeights | null,
): string {
  if (isRotatedPhone(viewport)) return "h-[100svh] min-h-0";
  const configured = heights?.[boardSize];
  if (isPhone(viewport)) {
    if (configured) {
      const phone = Math.round(configured.phone);
      const floor = Math.max(160, Math.round(phone * 0.9));
      return `h-[${phone}px] max-h-[${phone}px] min-h-[${floor}px]`;
    }
    // Keep the drawing sheet proportional on upright phones instead of stretching vertically.
    return boardSize === "compact"
      ? "h-[270px] max-h-[42svh] min-h-[240px]"
      : boardSize === "standard"
        ? "h-[370px] max-h-[54svh] min-h-[290px]"
        : "h-[480px] max-h-[66svh] min-h-[360px]";
  }
  const base = configured
    ? `h-[${Math.round(configured.desktop)}px]`
    : boardSize === "compact"
      ? "h-[380px]"
      : boardSize === "standard"
        ? "h-[520px]"
        : "h-[720px]";
  // Desktop mode on a tall portrait phone (e.g. 980x1900): cap vertical stretch.
  if (viewport.height <= viewport.width) return base;
  const cap = configured
    ? Math.min(Math.round(configured.desktop), 600)
    : 600;
  return `${base} max-h-[${cap}px]`;
}

/**
 * The board's frame.
 *
 * No border on a phone; a border from `sm` up, where it reads as a drawing
 * sheet rather than as a bezel eating the plan. Fullscreen removes the frame
 * entirely and fixes the board over the page, because the Fullscreen API is not
 * available on iOS Safari and the reader still expects the button to work.
 */
export function boardFrameClass({
  viewport,
  boardSize,
  fullscreen,
  landscape,
  workspace,
  heights,
}: BoardFrameInput): string {
  if (workspace && !fullscreen) return WORKSPACE_FRAME_CLASS;
  if (fullscreen) {
    return "fixed inset-0 z-50 h-[100dvh] overflow-hidden bg-white dark:bg-slate-950 p-1 sm:p-2";
  }
  // Landscape on a phone is the whole screen, the same layer as full screen.
  // Sizing it to 100svh in the page left the site's fixed top bar, the sticky
  // section menu and the floating feedback card and back-to-top button on top
  // of a board that is only ~370 px tall (owner, 18 Dec 2026).
  if (landscape) return LANDSCAPE_FRAME_CLASS;
  const border = isPhone(viewport) ? "border-0" : "border border-border";
  const rounded = isPhone(viewport) ? "rounded-none" : "rounded-lg";
  const height =
    landscape && !isRotatedPhone(viewport)
      ? "h-[100svh] min-h-0"
      : boardHeightClass(boardSize, viewport, heights);
  return `${height} ${border} ${rounded} overflow-hidden bg-white dark:bg-slate-950`;
}

/**
 * The board inside the landscape workspace: as tall as the screen less the
 * title bar (the window sets `--studio-board-h` for its layout), with a usable
 * minimum on a short rotated phone.
 */
export const WORKSPACE_FRAME_CLASS =
  "relative h-[var(--studio-board-h,min(calc(100dvh-5rem),760px))] min-h-[240px] overflow-hidden overscroll-contain rounded-lg border border-border bg-white";

/**
 * The landscape board's frame: above the site chrome (z-40) like the full
 * screen board, and it keeps its own scroll so a drag never scrolls the page.
 */
export const LANDSCAPE_FRAME_CLASS =
  "fixed inset-0 z-50 h-[100dvh] overflow-hidden overscroll-contain bg-white dark:bg-slate-950 p-1";

/**
 * A phone, upright or on its side: the screens that get the landscape control.
 * A rotated phone is wider than Tailwind's `sm`, so the control cannot be
 * hidden with `sm:hidden`; that hid it on exactly the phone that needed it.
 */
export function canUseLandscape(viewport: Viewport): boolean {
  return isPhone(viewport) || isRotatedPhone(viewport);
}

/** The drawer's frame: the same rule, because it is the same complaint. */
export function drawerSectionClass(viewport: Viewport): string {
  return isPhone(viewport)
    ? "rounded-none border-0 bg-card p-4"
    : "rounded-xl border border-border bg-card p-4";
}

/** The tiny note a phone shows, pointing at the desktop board. */
export function showDesktopNote(viewport: Viewport): boolean {
  return !isDesktop(viewport);
}

export const DESKTOP_NOTE =
  "Tip: the board is easier to draw and edit on a desktop screen. Rotate your phone for landscape, or open this page on a computer for precise work.";
