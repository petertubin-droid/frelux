/**
 * Pages that exist but have nothing to say yet.
 *
 * Measured on production on 2027-01-01 by crawling every URL in sitemap.xml as
 * Googlebot with JavaScript off: 91 of 1,288 answered with under 400 words of
 * text. A page that thin cannot rank for anything, and 91 of them spread across
 * the site tell Google that FRELUX publishes empty pages. That is the pattern
 * behind "Crawled - currently not indexed", and it costs the pages that do have
 * something to say.
 *
 * The rule is not "under 400 words". A calculator page with a working form and a
 * short explanation is a tool, not thin content, and the whole product is built
 * from those: noindexing them would hide the thing the site is for. The rule is
 * "a page whose only content is a heading, a sentence and a navigation list",
 * which is what the entries here are: empty category listings, sections waiting
 * for data, and utility pages nobody searches for.
 *
 * Each entry carries the reason it is here, because a page leaves this list when
 * it earns its way out, not when someone forgets why it was added.
 *
 * `noindex, follow` throughout: the pages stay crawlable and keep passing link
 * credit, they simply stop asking to be ranked. Remove an entry, rebuild, and
 * the page returns to the index.
 */

/** Exact paths: a page with a heading and nothing under it. */
export const THIN_PAGE_PATHS = new Map([
  // Marketplace and directory surfaces with no inventory or listings yet. They
  // come back the moment there is something to list.
  ["/marketplace", "marketplace landing with no listings"],
  ["/pro-connect", "professional directory with no professionals"],
  ["/suppliers/compare", "supplier comparison with no suppliers"],
  ["/suppliers/register", "supplier registration form"],

  // Utility and account-adjacent pages: real, useful, and never a search result.
  ["/gallery", "gallery with no published projects"],
  ["/rewards", "rewards programme page"],
  ["/printables", "printables index"],
  ["/partners", "partners page with no partners"],
  ["/verify", "certificate verification form"],
  ["/credits", "credits explanation"],
  ["/feedback", "feedback form"],
  ["/data-request", "data request form"],
  ["/map", "map view with no pinned projects"],
  ["/editorial", "editorial policy stub"],
  [
    "/developers",
    "developer documentation stub. Exact path, not a /developers/* prefix: the merchant preview under it is kept indexed by owner decision (see INDEXABLE_EXCEPTIONS).",
  ],

  // Learn category and market hubs the prerenderer already found empty. Listing
  // them here makes the decision explicit rather than a side effect of a query.
  ["/learn/category/painting", "category with no guides filed under it"],
  ["/learn/category/market-intelligence", "category with no guides filed under it"],
  ["/learn/wall-finishing/ae", "market hub with no localised guides"],
  ["/learn/wall-finishing/ng", "market hub with no localised guides"],
]);

/**
 * Prefixes: whole families that are empty by construction until they have data
 * or inventory. A new marketplace category inherits the decision instead of
 * arriving in the index as a 160-word stub.
 */
export const THIN_PAGE_PREFIXES = new Map([
  ["/marketplace/category", "marketplace category with no products"],
  ["/market-intelligence", "market intelligence section with no data"],
]);

/**
 * Paths that stay indexable even though a prefix above would otherwise cover
 * them.
 *
 * A prefix is a judgement about a family, and a family can contain one page
 * that has earned its way in. Each entry here is a deliberate exception with
 * the decision behind it, not a quiet hole in the rule: the page is still
 * checked against the copy-honesty tests that apply to it.
 */
export const INDEXABLE_EXCEPTIONS = new Map([
  [
    "/developers/merchant-webhooks",
    "Owner decision 2026-12-23: the preview stays indexed, in the footer and in the sitemap, until retailers are connected. Its copy states that the data is sample data and the endpoint is planned, which src/lib/__tests__/merchant-api-seo-honesty.test.ts enforces.",
  ],
]);

/** "/a/b/" and "/a/b" are one page; "/" stays "/". */
export function normalizeThinPath(path) {
  const clean = String(path ?? "")
    .trim()
    .replace(/^https?:\/\/[^/]+/, "")
    .split(/[?#]/)[0]
    .replace(/\/+$/, "");
  if (clean === "") return "/";
  return clean.startsWith("/") ? clean : `/${clean}`;
}

/**
 * Whether a URL is one of the pages held back from the index.
 * @param {string} path
 * @returns {boolean}
 */
export function isThinPage(path) {
  const clean = normalizeThinPath(path);
  if (INDEXABLE_EXCEPTIONS.has(clean)) return false;
  if (THIN_PAGE_PATHS.has(clean)) return true;
  for (const prefix of THIN_PAGE_PREFIXES.keys()) {
    if (clean === prefix || clean.startsWith(`${prefix}/`)) return true;
  }
  return false;
}

/** The reason a URL is held back, for a build log. */
export function thinPageReason(path) {
  const clean = normalizeThinPath(path);
  if (INDEXABLE_EXCEPTIONS.has(clean)) return null;
  const exact = THIN_PAGE_PATHS.get(clean);
  if (exact) return exact;
  for (const [prefix, reason] of THIN_PAGE_PREFIXES) {
    if (clean === prefix || clean.startsWith(`${prefix}/`)) return reason;
  }
  return null;
}

/** Every exact path and prefix, for a test that checks the two never overlap. */
export function thinPageEntries() {
  return {
    paths: [...THIN_PAGE_PATHS.keys()],
    prefixes: [...THIN_PAGE_PREFIXES.keys()],
  };
}

/**
 * The X-Robots-Tag blocks for public/_headers.
 *
 * The header is the authority: it survives hydration (a single-page app rewrites
 * the meta tag on every navigation) and it outranks the page's own robots meta,
 * so a crawler that renders JavaScript still sees noindex. The prerendered meta
 * says the same thing, so the file is honest on its own.
 */
export function thinPageHeaderBlocks() {
  const blocks = [];
  for (const [path, reason] of THIN_PAGE_PATHS) {
    blocks.push({ pattern: path, reason });
  }
  for (const [prefix, reason] of THIN_PAGE_PREFIXES) {
    blocks.push({ pattern: `${prefix}/*`, reason });
  }
  return blocks;
}

/** The marked section of public/_headers, generated from this list. */
export function thinPageHeaderSection() {
  const lines = [
    "# ── Thin pages: crawlable, not indexed ────────────────────────────────",
    "# Generated by scripts/generate-thin-page-headers.mjs from",
    "# scripts/lib/thin-pages.mjs. Do not edit by hand: edit the list and rebuild.",
    "#",
    "# Each of these pages is real, linked and useful to a visitor who arrives,",
    "# and none of them has anything to say to a search engine yet. X-Robots-Tag",
    "# is the authority here: it outranks the page meta and survives the app",
    "# rewriting that meta on navigation. Remove an entry from the list, rebuild,",
    "# and the page returns to the index.",
  ];
  for (const block of thinPageHeaderBlocks()) {
    lines.push("", block.pattern, "  X-Robots-Tag: noindex, follow");
  }
  lines.push("");
  return lines.join("\n");
}

export const THIN_HEADER_START = "# ── Thin pages: crawlable, not indexed";
export const THIN_HEADER_END = "# ── End thin pages";
