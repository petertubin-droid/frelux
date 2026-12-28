/**
 * Site-wide display scale, done the way a browser's own page zoom does it.
 *
 * Reference behaviour (owner screen recording, 2026-11-09): at Chrome's 50% page
 * zoom the site lays out at about twice the phone's width, so every media query
 * takes its tablet/desktop branch and the full site appears at once, on every
 * page. At 67% and 300% it re-stacks into the narrow layout.
 *
 * The previous implementation put CSS `zoom` on #root. That scales pixels but
 * does not move a single media-query breakpoint, so the layout stayed phone
 * shaped and only the calculator pages were hand-patched to fake the wide
 * layout, one selector at a time. It could never be site-wide.
 *
 * A mobile browser decides its layout width from the viewport meta tag. Asking
 * for `width = deviceWidth / scale` with `initial-scale = scale` produces what
 * Chrome zoom produces: the layout viewport is wider, every breakpoint and
 * every `window.innerWidth` reader follows, and the content is drawn smaller.
 * Nothing about the pages themselves needs to know.
 *
 * Desktop browsers ignore the viewport meta, and their own zoom already does
 * this, so the scale only applies to phones. "Is this a phone" is judged on the
 * device's SHORT edge, not its current width: a 412px phone is 915 CSS px wide
 * in landscape, and classifying on width would silently drop the scale the
 * moment the user rotated.
 */

/**
 * Short-edge limit for treating a device as a phone. Phones top out around 480
 * CSS px on the short edge; tablets start at 768.
 */
export const PHONE_MAX_SHORT_EDGE = 600;

/** Layout widths below this are unusable, whatever the user asked for. */
const MIN_LAYOUT_WIDTH = 320;
/** Layout widths above this make the text unreadably small on a phone. */
const MAX_LAYOUT_WIDTH = 1280;

export interface ViewportInput {
  /** The width to lay out for: the device's width in the current orientation. */
  deviceWidth: number;
  /** Display scale as a percentage, as stored in preferences. */
  scalePercent: number;
  /** The device's short edge, used only to tell phones from tablets. */
  deviceShortEdge?: number;
  /**
   * Whether the device takes touch input (navigator.maxTouchPoints > 0 or a
   * coarse pointer). Required for scaling: see the module note.
   */
  touch?: boolean;
}

export interface ViewportResult {
  /** The full `content` value for <meta name="viewport">. */
  content: string;
  /** Layout width the page will see, in CSS pixels. */
  layoutWidth: number;
  /** The initial-scale actually applied. */
  initialScale: number;
  /** False when the scale was not applied (desktop, or unusable input). */
  scaled: boolean;
}

/** What the page shipped with before any preference existed. */
export const NEUTRAL_VIEWPORT =
  "width=device-width, initial-scale=1.0, viewport-fit=cover";

const round = (value: number, places: number) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

export function viewportContent({
  deviceWidth,
  scalePercent,
  deviceShortEdge = deviceWidth,
  touch = false,
}: ViewportInput): ViewportResult {
  const neutral: ViewportResult = {
    content: NEUTRAL_VIEWPORT,
    layoutWidth: Number.isFinite(deviceWidth) ? deviceWidth : 0,
    initialScale: 1,
    scaled: false,
  };

  if (!Number.isFinite(deviceWidth) || deviceWidth <= 0) return neutral;
  if (
    !Number.isFinite(scalePercent) ||
    scalePercent <= 0 ||
    scalePercent > 200
  ) {
    return neutral;
  }
  if (!touch) return neutral;
  if (deviceShortEdge > PHONE_MAX_SHORT_EDGE) return neutral;

  const scale = scalePercent / 100;
  if (scale === 1) return neutral;

  const wanted = deviceWidth / scale;
  const layoutWidth = Math.round(
    Math.min(Math.max(wanted, MIN_LAYOUT_WIDTH), MAX_LAYOUT_WIDTH),
  );
  // Derive the scale from the width actually granted, so a clamped width still
  // fills the screen edge to edge instead of leaving a gutter or overflowing.
  const initialScale = round(deviceWidth / layoutWidth, 4);

  return {
    // minimum-scale lets the user pinch out further; it is never forced above
    // what was asked for, and maximum-scale is left unset so zoom-in works.
    content: `width=${layoutWidth}, initial-scale=${initialScale}, minimum-scale=${round(
      Math.min(initialScale, 1) * 0.5,
      4,
    )}, viewport-fit=cover`,
    layoutWidth,
    initialScale,
    scaled: true,
  };
}

/**
 * Whether a device should be laid out as a phone: it takes touch input and its
 * short edge is phone-sized. Shared with the preference defaults so "which
 * device is this" is decided in one place instead of three approximations.
 */
export function isPhoneDevice(input: {
  deviceShortEdge?: number;
  touch?: boolean;
  win?: Window;
}): boolean {
  const {
    deviceShortEdge = 0,
    touch = false,
    win = typeof window !== "undefined" ? window : undefined,
  } = input;
  if (!touch) return false;
  if (deviceShortEdge > 0 && deviceShortEdge <= PHONE_MAX_SHORT_EDGE) {
    return true;
  }
  if (win) {
    const stored = readStoredShortEdge(win);
    if (stored > 0 && stored <= PHONE_MAX_SHORT_EDGE) {
      if (
        isAuthRedirect(win) ||
        !viewportIsUntouched(win.document) ||
        (isMobileUserAgent(win) && deviceShortEdge <= 860)
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Whether the device takes touch input. False on a desktop, including headless
 * Chrome, whose screen size would otherwise pass for a phone.
 */
export function deviceTakesTouch(win: Window = window): boolean {
  const navigatorWithTouch = win.navigator as Navigator | undefined;
  if ((navigatorWithTouch?.maxTouchPoints ?? 0) > 0) return true;
  if (win.matchMedia?.("(pointer: coarse)")?.matches ?? false) return true;
  if (typeof win === "object" && win !== null && "ontouchstart" in win)
    return true;
  return isMobileUserAgent(win);
}

/**
 * The device short edge, measured while the viewport is still untouched.
 *
 * This site widens its own layout viewport to scale the page, and some mobile
 * browsers then report the widened width back through window.screen. Measuring
 * on a load that already carries our widened meta therefore says "desktop"
 * about a phone, and the next load agrees with it. So the measurement is only
 * taken against the neutral meta, and remembered for the loads that come after
 * it, which are exactly the loads our own scaling could confuse.
 */
export const DEVICE_SHORT_EDGE_KEY = "frelux_device_short_edge_v1";
export const OAUTH_MOBILE_KEY = "frelux_oauth_mobile_v1";
export const DEVICE_IS_MOBILE_KEY = "frelux_device_is_mobile_v1";

export function isMobileUserAgent(win: Window = window): boolean {
  try {
    const ua = win.navigator?.userAgent || "";
    return /iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile/i.test(ua);
  } catch {
    return false;
  }
}

export function readStoredIsMobile(win: Window = window): boolean {
  try {
    return (
      win.localStorage?.getItem(DEVICE_IS_MOBILE_KEY) === "1" ||
      win.localStorage?.getItem(OAUTH_MOBILE_KEY) === "1"
    );
  } catch {
    return false;
  }
}

export function rememberIsMobile(win: Window = window): void {
  try {
    win.localStorage?.setItem(DEVICE_IS_MOBILE_KEY, "1");
  } catch {
    // Storage can be unavailable
  }
}

export function readStoredShortEdge(win: Window = window): number {
  try {
    const raw = win.localStorage?.getItem(DEVICE_SHORT_EDGE_KEY);
    const value = raw ? Number(raw) : 0;
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function rememberShortEdge(value: number, win: Window = window): void {
  try {
    if (value > 0 && value <= PHONE_MAX_SHORT_EDGE) {
      win.localStorage?.setItem(
        DEVICE_SHORT_EDGE_KEY,
        String(Math.round(value)),
      );
      if (deviceTakesTouch(win) || isMobileUserAgent(win)) {
        rememberIsMobile(win);
      }
    }
  } catch {
    // Storage can be unavailable; the live measurement still works this load.
  }
}

/** True while the document still carries the viewport the page shipped with. */
function viewportIsUntouched(doc: Document = document): boolean {
  const meta = doc.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta) return true;
  return meta.content === NEUTRAL_VIEWPORT || meta.content === "";
}

/** Checks whether the current window load is an OAuth or auth redirect round-trip. */
export function isAuthRedirect(win: Window = window): boolean {
  try {
    const loc = win.location;
    const h = loc?.hash || "";
    const s = loc?.search || "";
    return (
      h.includes("access_token") ||
      s.includes("code=") ||
      s.includes("redirect=") ||
      win.localStorage?.getItem(OAUTH_MOBILE_KEY) === "1"
    );
  } catch {
    return false;
  }
}

/** The device's short edge: the phone's own width when held upright. */
export function deviceCssShortEdge(win: Window = window): number {
  const screenWidth = win.screen?.width ?? 0;
  const screenHeight = win.screen?.height ?? 0;
  const rawShort = Math.min(screenWidth, screenHeight);
  let short = rawShort > 0 ? rawShort : win.innerWidth;

  // On some high-DPI Android devices or WebViews, screen dimensions are reported
  // in physical device pixels instead of CSS pixels (e.g. 1080 instead of 392).
  const dpr = win.devicePixelRatio || 1;
  if (
    short > PHONE_MAX_SHORT_EDGE &&
    dpr > 1 &&
    short / dpr <= PHONE_MAX_SHORT_EDGE
  ) {
    short = Math.round(short / dpr);
  }

  const stored = readStoredShortEdge(win);
  const isAuth = isAuthRedirect(win);
  const untouched = viewportIsUntouched(win.document);
  const isMobile = isMobileUserAgent(win);

  // Prefer stored edge when:
  // 1. Returning from auth redirect, OR
  // 2. Viewport was already scaled (!untouched), OR
  // 3. User agent is confirmed mobile phone AND short is within widened bounds (<= 860)
  if (stored > 0 && stored <= PHONE_MAX_SHORT_EDGE) {
    if (isAuth || !untouched || (isMobile && short <= 860)) {
      return stored;
    }
  }

  if (short <= PHONE_MAX_SHORT_EDGE && short > 0) {
    rememberShortEdge(short, win);
    return short;
  }

  return short;
}

/** The width to lay out for at 100%, in the current orientation. */
export function deviceCssWidth(win: Window = window): number {
  const screenWidth = win.screen?.width ?? 0;
  const screenHeight = win.screen?.height ?? 0;
  const short = Math.min(screenWidth, screenHeight);
  const orientation = win.screen?.orientation?.type ?? "";
  const landscape = orientation.startsWith("landscape");
  const stored = readStoredShortEdge(win);
  const dpr = win.devicePixelRatio || 1;

  if (!landscape && stored > 0 && stored <= PHONE_MAX_SHORT_EDGE) {
    return stored;
  }

  let device = landscape
    ? Math.max(screenWidth, screenHeight)
    : short || screenWidth;

  if (device <= 0) device = win.innerWidth;

  if (
    device > PHONE_MAX_SHORT_EDGE &&
    dpr > 1 &&
    device / dpr <=
      (landscape ? PHONE_MAX_SHORT_EDGE * 2 : PHONE_MAX_SHORT_EDGE)
  ) {
    device = Math.round(device / dpr);
  }

  return device > 0 ? device : win.innerWidth;
}

// Loop guard. Every viewport write fires a resize; if anything ever answers
// that resize with the other value again, the page re-lays itself out without
// end. A rotation or a run of scale changes writes new values; a loop keeps
// writing back values it wrote moments ago. So after six writes inside two
// seconds, a value already written in that window is refused.
const BURST_WINDOW_MS = 2000;
const BURST_LIMIT = 6;
let recentWrites: { at: number; content: string }[] = [];

/** Test hook: forget the write history used by the loop guard. */
export function resetViewportWriteGuard(): void {
  recentWrites = [];
}

/** Writes the viewport meta, creating it if the document has none. */
export function applyViewport(content: string, doc: Document = document): void {
  let meta = doc.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta) {
    meta = doc.createElement("meta");
    meta.name = "viewport";
    doc.head.appendChild(meta);
  }
  if (meta.content === content) return;
  const now = Date.now();
  recentWrites = recentWrites.filter((w) => now - w.at < BURST_WINDOW_MS);
  if (
    recentWrites.length >= BURST_LIMIT &&
    recentWrites.some((w) => w.content === content)
  ) {
    return;
  }
  recentWrites.push({ at: now, content });
  meta.content = content;
}
