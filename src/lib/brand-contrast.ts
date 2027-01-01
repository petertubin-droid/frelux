/**
 * The admin picks one brand colour in Brand Studio. The site uses that colour
 * in two ways: as a fill behind white text (buttons, badges) and as text
 * itself, often on a faint tint of the same colour (outline links, chips,
 * active tabs). A mid purple such as #7057E0 passes neither test on the warm
 * paper background, which is why small purple links read at about 4.3:1.
 *
 * These helpers keep the admin's hue and saturation and only darken the
 * light theme's colour until every use reaches WCAG AA (4.5:1 for normal
 * text). A colour that already passes comes back unchanged.
 *
 * The dark theme keeps the admin's colour as it is. On the charcoal
 * background no single colour can be both readable as text and readable
 * behind white button text (the two need opposite luminance), so moving it
 * is a design decision, not a contrast fix.
 */

export type Rgb = [number, number, number];

/** Surfaces the primary colour is read against. Mirrors src/index.css. */
export const LIGHT_BACKGROUND = "#fcfaf7"; // --background 38 42% 98%
export const LIGHT_CARD = "#fdfcf9"; // --card 40 46% 99%

/** Strongest tint the UI puts behind primary-coloured text. */
export const LIGHT_TINT_ALPHA = 0.1; // bg-primary/10

export const AA_NORMAL_TEXT = 4.5;

export function hexToRgb(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

export function rgbToHex([r, g, b]: Rgb): string {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0"))
      .join("")
  );
}

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance([r, g, b]: Rgb): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** `fg` painted at `alpha` over `bg`, as Tailwind's `bg-primary/10` does. */
export function blend(fg: Rgb, bg: Rgb, alpha: number): Rgb {
  return [0, 1, 2].map((i) => fg[i] * alpha + bg[i] * (1 - alpha)) as Rgb;
}

export interface Hsl {
  h: number;
  s: number;
  l: number;
}

export function rgbToHsl([r, g, b]: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}

export function hslToRgb({ h, s, l }: Hsl): Rgb {
  const sn = s / 100;
  const ln = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) =>
    ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255].map((v) => Math.round(v)) as Rgb;
}

/** "H S% L%" channels, the format shadcn/ui tokens use. */
export function hslChannels(hsl: Hsl): string {
  return `${Math.round(hsl.h)} ${Math.round(hsl.s)}% ${Math.round(hsl.l)}%`;
}

/** Every pairing the light theme asks of the primary colour. */
export function lightThemeContrasts(primary: Rgb) {
  const bg = hexToRgb(LIGHT_BACKGROUND)!;
  const card = hexToRgb(LIGHT_CARD)!;
  const white: Rgb = [255, 255, 255];
  return {
    whiteTextOnPrimary: contrastRatio(white, primary),
    textOnBackground: contrastRatio(primary, bg),
    textOnCard: contrastRatio(primary, card),
    textOnTint: contrastRatio(primary, blend(primary, bg, LIGHT_TINT_ALPHA)),
    textOnCardTint: contrastRatio(primary, blend(primary, card, LIGHT_TINT_ALPHA)),
  };
}

const passes = (ratios: Record<string, number>, min: number) =>
  Object.values(ratios).every((r) => r >= min);

// Rounding to whole HSL percentages can cost a few hundredths of contrast,
// so the search aims slightly above AA and checks the rounded colour.
const SEARCH_MARGIN = 0.1;

function darkenUntil(start: Hsl, ok: (rgb: Rgb) => boolean): Hsl {
  const rounded = (l: number): Hsl => ({
    h: Math.round(start.h),
    s: Math.round(start.s),
    l: Math.round(l),
  });
  if (ok(hslToRgb(start))) return start;
  for (let l = Math.floor(start.l); l >= 0; l -= 1) {
    const candidate = rounded(l);
    if (ok(hslToRgb(candidate))) return candidate;
  }
  return rounded(0);
}

export interface AccessiblePrimary {
  light: Hsl;
  /** The admin's colour, unchanged, for the dark theme. */
  dark: Hsl;
  /** True when the light theme's colour had to move. */
  adjusted: boolean;
}

/**
 * The admin's brand colour made readable in both themes. Hue and saturation
 * are kept; only lightness moves, and only as far as AA needs.
 */
export function accessiblePrimary(hex: string): AccessiblePrimary | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const exact = rgbToHsl(rgb);

  const light = darkenUntil(exact, (c) =>
    passes(lightThemeContrasts(c), AA_NORMAL_TEXT + SEARCH_MARGIN),
  );
  return { light, dark: exact, adjusted: light !== exact };
}

export const BRAND_TOKEN_STYLE_ID = "frelux-brand-tokens";

/**
 * CSS for the primary and ring tokens. Written as a stylesheet, not inline
 * style on <html>, so the dark theme gets its own value and the high-contrast
 * accessibility mode (`.accessibility-mode`) keeps its own stronger purple.
 */
export function brandTokenCss(hex: string): string | null {
  const tokens = accessiblePrimary(hex);
  if (!tokens) return null;
  const light = hslChannels(tokens.light);
  const dark = hslChannels(tokens.dark);
  return [
    `:root:not(.accessibility-mode){--primary:${light};--ring:${light};}`,
    `:root.dark:not(.accessibility-mode){--primary:${dark};--ring:${dark};}`,
  ].join("\n");
}

/** Write the primary/ring tokens for the admin's brand colour. */
export function applyBrandTokens(hex: string): void {
  if (typeof document === "undefined") return;
  const css = brandTokenCss(hex);
  const root = document.documentElement;
  // Earlier builds wrote these inline, which beat every theme rule.
  root.style.removeProperty("--primary");
  root.style.removeProperty("--ring");
  let el = document.getElementById(BRAND_TOKEN_STYLE_ID);
  if (!css) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement("style");
    el.id = BRAND_TOKEN_STYLE_ID;
    document.head.appendChild(el);
  }
  if (el.textContent !== css) el.textContent = css;
}
