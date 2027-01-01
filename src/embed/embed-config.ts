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
export const EMBED_DEFAULT_HEIGHT = 640;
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
export function attributionUrl(market: string, medium: "iframe" | "snippet") {
  const url = new URL("/masonry-calculator", EMBED_SITE_URL);
  url.searchParams.set("utm_source", "embed");
  url.searchParams.set("utm_medium", medium);
  url.searchParams.set("utm_campaign", "block-calculator");
  url.searchParams.set("market", resolveEmbedMarket(market));
  return url.toString();
}

export function embedSrc(market: string): string {
  const url = new URL(EMBED_PATH, EMBED_SITE_URL);
  url.searchParams.set("market", resolveEmbedMarket(market));
  return url.toString();
}

const escapeAttr = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

export interface SnippetOptions {
  market?: string;
  /** Include the few lines that let the frame grow to fit its results. */
  autoResize?: boolean;
}

/**
 * The HTML a publisher pastes. The credit link sits in the publisher's own page,
 * outside the frame, because a link inside an iframe belongs to FRELUX's page,
 * not theirs.
 */
export function buildEmbedSnippet(options: SnippetOptions = {}): string {
  const market = resolveEmbedMarket(options.market);
  const lines = [
    `<iframe id="${EMBED_IFRAME_ID}" src="${escapeAttr(embedSrc(market))}" title="Block and cement calculator by FRELUX" width="100%" height="${EMBED_DEFAULT_HEIGHT}" style="border:0;max-width:520px;width:100%" loading="lazy"></iframe>`,
    `<p style="font:14px/1.4 sans-serif;margin:4px 0 0"><a href="${escapeAttr(attributionUrl(market, "snippet"))}">Block and cement calculator</a> by FRELUX</p>`,
  ];
  if (options.autoResize !== false) {
    lines.push(
      `<script>addEventListener("message",function(e){if(e.origin!=="${EMBED_SITE_URL}"||!e.data||e.data.type!=="${EMBED_HEIGHT_MESSAGE}")return;var f=document.getElementById("${EMBED_IFRAME_ID}");if(f&&e.data.height>0&&e.data.height<4000)f.style.height=Math.ceil(e.data.height)+"px"})</script>`,
    );
  }
  return lines.join("\n");
}
