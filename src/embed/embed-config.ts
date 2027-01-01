/**
 * Shared settings for the embeddable block calculator: where it lives, which
 * markets it serves and the snippet a publisher pastes into their page.
 *
 * The widget runs in an iframe on someone else's site, so everything a visitor
 * sees there has to stand on its own: no ads, no sign-in, no cookie banner, and
 * one plain link back to FRELUX that credits the calculator.
 */
import { MASONRY_MARKET_REGISTRY } from "@/lib/estimation/masonry-standalone-engine";

export const EMBED_SITE_URL = "https://freluxtools.com";
export const EMBED_PATH = "/embed/block-calculator/";
/** The page on FRELUX where a publisher gets the snippet. */
export const EMBED_PAGE_PATH = "/embed-calculator";
export const EMBED_HEIGHT_MESSAGE = "frelux:embed-height";
export const EMBED_DEFAULT_MARKET = "NG";
export const EMBED_DEFAULT_HEIGHT = 760;
export const EMBED_IFRAME_ID = "frelux-block-calculator";

/** Markets with a maintained wall unit profile, in the order they are listed. */
export function embedMarkets(): Array<{ code: string; name: string }> {
  return Object.values(MASONRY_MARKET_REGISTRY)
    .map((config) => ({ code: config.marketCode, name: config.countryName }))
    .sort((a, b) =>
      a.code === EMBED_DEFAULT_MARKET
        ? -1
        : b.code === EMBED_DEFAULT_MARKET
          ? 1
          : a.name.localeCompare(b.name),
    );
}

/**
 * A market code the widget can measure in. Anything else falls back to the
 * default market rather than to an unverified generic block, because a
 * publisher's typo should not show their readers placeholder geometry.
 */
export function resolveEmbedMarket(value: string | null | undefined): string {
  const code = String(value ?? "")
    .trim()
    .toUpperCase();
  return /^[A-Z]{2}$/.test(code) && MASONRY_MARKET_REGISTRY[code]
    ? code
    : EMBED_DEFAULT_MARKET;
}

/** The link the widget and the snippet credit, tagged so visits can be counted. */
export function attributionUrl(
  market: string,
  medium: "iframe" | "snippet",
  calc: EmbedCalculatorKey = "blocks",
) {
  const path = EMBED_CALCULATORS.find((c) => c.key === calc)?.path ?? "/masonry-calculator";
  const url = new URL(path, EMBED_SITE_URL);
  url.searchParams.set("utm_source", "embed");
  url.searchParams.set("utm_medium", medium);
  url.searchParams.set("utm_campaign", calc === "blocks" ? "block-calculator" : `${calc}-calculator`);
  url.searchParams.set("market", resolveEmbedMarket(market));
  return url.toString();
}

export type EmbedTheme = "light" | "dark" | "auto";

/** The calculators the frame can hold, in the order the selector lists them. */
export const EMBED_CALCULATORS = [
  { key: "blocks", label: "Blocks", title: "Block and cement calculator", path: "/masonry-calculator" },
  { key: "concrete", label: "Concrete", title: "Concrete calculator", path: "/concrete-takeoff-calculator" },
  { key: "plaster", label: "Plaster", title: "Plaster and render calculator", path: "/plastering-calculator" },
  { key: "paving", label: "Paving", title: "Paving calculator", path: "/paving-calculator" },
] as const;
export type EmbedCalculatorKey = (typeof EMBED_CALCULATORS)[number]["key"];
export const EMBED_CALCULATOR_KEYS: EmbedCalculatorKey[] = EMBED_CALCULATORS.map((c) => c.key);

const isCalc = (value: string): value is EmbedCalculatorKey =>
  (EMBED_CALCULATOR_KEYS as string[]).includes(value);

/**
 * The calculators a publisher chose, in selector order, without repeats.
 * Nothing usable means all of them: an empty or mistyped list should not
 * leave the reader with an empty frame.
 */
export function resolveEmbedCalcs(value: string | readonly string[] | null | undefined): EmbedCalculatorKey[] {
  const parts = (typeof value === "string" ? value.split(",") : (value ?? []))
    .map((v) => String(v).trim().toLowerCase())
    .filter(isCalc);
  const chosen = EMBED_CALCULATOR_KEYS.filter((key) => parts.includes(key));
  return chosen.length ? chosen : [...EMBED_CALCULATOR_KEYS];
}

/** The calculator the frame opens on: the one asked for if it is included, else the first. */
export function resolveEmbedCalc(value: string | null | undefined, calcs: readonly EmbedCalculatorKey[]): EmbedCalculatorKey {
  const key = String(value ?? "").trim().toLowerCase();
  return isCalc(key) && calcs.includes(key) ? key : calcs[0];
}
export type EmbedUnit = "m" | "ft";

/** How a publisher set the widget up. Everything except the market is optional. */
export interface EmbedDisplayOptions {
  theme?: EmbedTheme;
  /** Button and link colour, #rgb or #rrggbb. Anything else is ignored. */
  accent?: string | null;
  /** Force metres or feet; left unset the market decides. */
  unit?: EmbedUnit | null;
  /** Let readers type their own prices for a cost total. On by default. */
  prices?: boolean;
  /** Calculators in the frame's selector; all of them when unset. */
  calcs?: readonly EmbedCalculatorKey[] | null;
  /** The calculator the frame opens on; the first included when unset. */
  calc?: EmbedCalculatorKey | null;
}

/**
 * The currency each wall market's readers price in. Used only to label and
 * format prices the reader types; the widget never supplies a price itself.
 */
export const EMBED_MARKET_CURRENCY: Record<string, string> = {
  NG: "NGN", US: "USD", GB: "GBP", CA: "CAD", AU: "AUD", NZ: "NZD",
  DE: "EUR", FR: "EUR", IT: "EUR", ES: "EUR", NL: "EUR", IN: "INR",
  ZA: "ZAR", KE: "KES", GH: "GHS", TZ: "TZS", CI: "XOF", ET: "ETB",
  EG: "EGP", SA: "SAR", AE: "AED", TR: "TRY", PL: "PLN", SE: "SEK",
  CH: "CHF", SG: "SGD", JP: "JPY", KR: "KRW", CN: "CNY", ID: "IDR",
  BR: "BRL", MX: "MXN",
};

export function embedCurrency(market: string): string {
  return EMBED_MARKET_CURRENCY[resolveEmbedMarket(market)] ?? "USD";
}

/** A safe #rrggbb colour, or null. Keeps CSS injection out of the style attribute. */
export function normalizeAccent(value: string | null | undefined): string | null {
  const text = String(value ?? "").trim().replace(/^%23/, "#");
  const hex = text.startsWith("#") ? text.slice(1) : text;
  if (/^[0-9a-f]{6}$/i.test(hex)) return `#${hex.toLowerCase()}`;
  if (/^[0-9a-f]{3}$/i.test(hex))
    return `#${hex
      .split("")
      .map((c) => c + c)
      .join("")
      .toLowerCase()}`;
  return null;
}

/** Text colour that stays readable on the accent (WCAG contrast, picks the higher). */
export function textOnAccent(accent: string): string {
  const hex = normalizeAccent(accent) ?? "#1d4ed8";
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  const contrastWhite = 1.05 / (lum + 0.05);
  const contrastInk = (lum + 0.05) / (0.0137 + 0.05); // #0f172a
  return contrastWhite >= contrastInk ? "#ffffff" : "#0f172a";
}

const THEMES = new Set<EmbedTheme>(["light", "dark", "auto"]);

/** Numbers a link can prefill, read as the reader would type them. */
export const EMBED_PREFILL_KEYS = [
  "length",
  "height",
  "doors",
  "windows",
  "waste",
  "block",
  "mix",
  "leaves",
  "walls",
] as const;
export type EmbedPrefill = Partial<Record<(typeof EMBED_PREFILL_KEYS)[number], string>>;

/** Reads the frame's address into settings, dropping anything it cannot trust. */
export function parseEmbedParams(search: string | URLSearchParams): {
  market: string;
  display: Required<Omit<EmbedDisplayOptions, "accent" | "unit" | "calcs" | "calc">> & {
    accent: string | null;
    unit: EmbedUnit | null;
    calcs: EmbedCalculatorKey[];
    calc: EmbedCalculatorKey;
  };
  prefill: EmbedPrefill;
} {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  const theme = params.get("theme") as EmbedTheme | null;
  const unit = params.get("unit");
  const prefill: EmbedPrefill = {};
  for (const key of EMBED_PREFILL_KEYS) {
    const value = params.get(key);
    if (value !== null && value.length <= 400) prefill[key] = value;
  }
  const calcs = resolveEmbedCalcs(params.get("calcs"));
  return {
    market: resolveEmbedMarket(params.get("market")),
    display: {
      theme: theme && THEMES.has(theme) ? theme : "light",
      accent: normalizeAccent(params.get("accent")),
      unit: unit === "m" || unit === "ft" ? unit : null,
      prices: params.get("prices") !== "0",
      calcs,
      calc: resolveEmbedCalc(params.get("calc"), calcs),
    },
    prefill,
  };
}

function applyDisplay(url: URL, display: EmbedDisplayOptions) {
  if (display.theme && display.theme !== "light" && THEMES.has(display.theme))
    url.searchParams.set("theme", display.theme);
  const accent = normalizeAccent(display.accent);
  if (accent) url.searchParams.set("accent", accent.slice(1));
  if (display.unit === "m" || display.unit === "ft") url.searchParams.set("unit", display.unit);
  if (display.prices === false) url.searchParams.set("prices", "0");
  // Only what differs from the frame's own defaults goes in the address, so
  // a snippet for all calculators opening on blocks stays as short as before.
  const calcs = resolveEmbedCalcs(display.calcs ?? null);
  if (calcs.length < EMBED_CALCULATOR_KEYS.length) url.searchParams.set("calcs", calcs.join(","));
  const calc = resolveEmbedCalc(display.calc ?? null, calcs);
  if (calc !== calcs[0]) url.searchParams.set("calc", calc);
}

/** What the frame and its credit line are called for the chosen calculators. */
export function embedTitle(calcs: readonly EmbedCalculatorKey[] | null | undefined): string {
  const list = resolveEmbedCalcs(calcs ?? null);
  return list.length === 1
    ? EMBED_CALCULATORS.find((c) => c.key === list[0])!.title
    : "Construction calculators";
}

export function embedSrc(market: string, display: EmbedDisplayOptions = {}): string {
  const url = new URL(EMBED_PATH, EMBED_SITE_URL);
  url.searchParams.set("market", resolveEmbedMarket(market));
  applyDisplay(url, display);
  return url.toString();
}

/** The same address, relative, for the preview on FRELUX's own page. */
export function embedPreviewSrc(market: string, display: EmbedDisplayOptions = {}): string {
  const url = new URL(embedSrc(market, display));
  return `${url.pathname}${url.search}`;
}

const escapeAttr = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

export interface SnippetOptions extends EmbedDisplayOptions {
  market?: string;
  /** Include the few lines that let the frame grow to fit its results. */
  autoResize?: boolean;
}

/**
 * The HTML a publisher pastes. The credit link sits in the publisher's own page,
 * outside the frame, because a link inside an iframe belongs to FRELUX's page,
 * not theirs. It is rel="nofollow": the publisher did not choose its wording,
 * and Google treats followed links distributed through widgets as unnatural
 * links (Search Central, "A reminder about widget links", 2016). It still
 * credits FRELUX and brings readers; it just passes no ranking signal.
 */
export function buildEmbedSnippet(options: SnippetOptions = {}): string {
  const market = resolveEmbedMarket(options.market);
  const calcs = resolveEmbedCalcs(options.calcs ?? null);
  const title = embedTitle(calcs);
  const credit = attributionUrl(market, "snippet", resolveEmbedCalc(options.calc ?? null, calcs));
  const lines = [
    `<iframe id="${EMBED_IFRAME_ID}" src="${escapeAttr(embedSrc(market, options))}" title="${escapeAttr(title)} by FRELUX" width="100%" height="${EMBED_DEFAULT_HEIGHT}" style="border:0;max-width:520px;width:100%" loading="lazy" allow="clipboard-write"></iframe>`,
    `<p style="font:14px/1.4 sans-serif;margin:4px 0 0"><a href="${escapeAttr(credit)}" rel="nofollow">${escapeAttr(title)}</a> by FRELUX</p>`,
  ];
  if (options.autoResize !== false) {
    lines.push(
      `<script>addEventListener("message",function(e){if(e.origin!=="${EMBED_SITE_URL}"||!e.data||e.data.type!=="${EMBED_HEIGHT_MESSAGE}")return;var f=document.getElementById("${EMBED_IFRAME_ID}");if(f&&e.data.height>0&&e.data.height<4000)f.style.height=Math.ceil(e.data.height)+"px"})</script>`,
    );
  }
  return lines.join("\n");
}
