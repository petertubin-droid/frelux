// hreflang may only join pages that are indexable and canonical to themselves.
// Google drops an alternate that is noindex, canonicalises elsewhere or does
// not exist, and reports the whole cluster as broken ("alternate page with
// proper canonical tag", "no return tags"). Market template pages are noindex
// until they hold verified local prices, yet every template page listed all 32
// of them, so the built site carried thousands of dead alternates.

const slash = (href) => {
  const cut = href.search(/[#?]/);
  const path = cut === -1 ? href : href.slice(0, cut);
  return path.endsWith("/") ? path : `${path}/`;
};

/** The URL a route serves under, as the prerenderer writes its canonical. */
export function servedUrl(route, siteUrl) {
  return route.path === "/" ? `${siteUrl}/` : `${siteUrl}${route.path}/`;
}

/** True when the route is indexable and its canonical is itself. */
export function isSelfCanonical(route, siteUrl) {
  if (String(route.robots ?? "").startsWith("noindex")) return false;
  if (!route.canonical) return true;
  return slash(route.canonical) === slash(servedUrl(route, siteUrl));
}

/**
 * Keep only alternates that point at an indexable, self-canonical built route.
 * A route that is not itself indexable loses its alternates. A cluster left with
 * fewer than two distinct pages, or without a reference to the page itself, is
 * removed: it says nothing, and a cluster without a self-reference is invalid.
 * Returns how many alternate links were removed.
 */
export function pruneHreflang(routes, siteUrl) {
  const indexable = new Set(
    routes
      .filter((r) => isSelfCanonical(r, siteUrl))
      .map((r) => slash(servedUrl(r, siteUrl))),
  );
  let removed = 0;
  for (const route of routes) {
    if (!route.alternates || !route.alternates.length) continue;
    const before = route.alternates.length;
    const self = slash(servedUrl(route, siteUrl));
    let kept = isSelfCanonical(route, siteUrl)
      ? route.alternates.filter((a) => indexable.has(slash(a.href)))
      : [];
    const distinct = new Set(kept.map((a) => slash(a.href)));
    if (distinct.size < 2 || !distinct.has(self)) kept = [];
    removed += before - kept.length;
    if (kept.length) route.alternates = kept;
    else delete route.alternates;
  }
  return removed;
}
