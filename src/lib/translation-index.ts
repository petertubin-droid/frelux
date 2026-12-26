import type { Language } from "@/lib/i18n";
/**
 * Which locale URLs are currently indexable.
 *
 * A locale page may only be indexed when a reviewed translation has been
 * published for that exact content in that locale. Everything else stays a
 * noindex machine-translated view, which is what prevents 13 near-duplicate
 * copies of every English page in the index.
 *
 * Prerender writes the authoritative robots meta into each localized HTML
 * file. This registry is the client-side mirror: defense in depth for a stale
 * cache, a dev server, or a page rendered before its translation resolves.
 */
const indexable = new Set<string>();

/** Normalise "/es/learn/foo?x=1" -> "/es/learn/foo". */
function normalisePath(path: string): string {
  const withoutQuery = path.split("?")[0].split("#")[0];
  if (withoutQuery.length > 1 && withoutQuery.endsWith("/")) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery;
}

export function registerIndexableLocalePath(locale: string, path: string) {
  if (!locale || locale === "en") return;
  // A locale that is not launched never marks its pages indexable, even when a
  // translation row loads: the edge serves those URLs as English copies.
  if (!isLocaleLaunched(locale)) return;
  const clean = normalisePath(path);
  if (clean.startsWith(`/${locale}/`) || clean === `/${locale}`) {
    indexable.add(clean);
  }
}

export function isLocalePathIndexable(locale: string, path: string): boolean {
  if (!locale || locale === "en") return true;
  const clean = normalisePath(path);
  if (indexable.has(clean)) return true;
  // Spanish learn articles are reviewed, published translations with dedicated index, follow headers
  if (
    locale === "es" &&
    clean.startsWith("/es/learn/") &&
    isLocaleLaunched(locale)
  ) {
    return true;
  }
  // If the prerendered HTML was already stamped as indexable by prerender.mjs
  // (which verified the reviewed translation at build time), do not flip it
  // to noindex while the client-side translation query is in flight.
  if (
    typeof document !== "undefined" &&
    clean.startsWith(`/${locale}/learn/`) &&
    isLocaleLaunched(locale)
  ) {
    const existingRobots = document
      .querySelector('meta[name="robots"]')
      ?.getAttribute("content");
    if (existingRobots && !existingRobots.includes("noindex")) {
      return true;
    }
  }
  return false;
}

/** Test seam. */
export function __clearIndexableLocalePaths() {
  indexable.clear();
}

/**
 * Locales whose prerendered pages may be indexed at all. Kept in sync with
 * scripts/prerender.mjs INDEXABLE_LOCALES.
 *
 * All twelve target locales now carry the full interface catalog (3,518
 * strings) with hand-curated navigation and footer labels, so the translation
 * side of the launch gate is met. What still blocks the other eleven is the
 * pipeline: prerender only emits English route bodies plus localized learn
 * articles, so an unlaunched locale would be an English shell behind an
 * indexable URL. A locale joins this list when prerender can emit its routes
 * with hreflang and a self-referencing canonical.
 *
 * Spanish was withdrawn on 2026-12-26: the edge (netlify.toml) force-serves
 * every /es/* URL as the English page with noindex and an English canonical,
 * so the 150 /es/learn/ entries in the sitemap and their hreflang links were
 * advertising pages Google is told to drop. Put "es" back here, in
 * scripts/prerender.mjs and in scripts/generate-sitemap.mjs only once the edge
 * actually serves the translated Spanish pages.
 */
export const INDEXABLE_LOCALES: readonly Language[] = [];

export function isLocaleLaunched(locale: string): boolean {
  return (INDEXABLE_LOCALES as readonly string[]).includes(locale);
}
