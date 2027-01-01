/**
 * Never advertise a URL whose own HTML refuses to be indexed.
 *
 * The sitemap generator already reads the prerender manifest, which lists the
 * routes the build had data for. That is not enough: a build with no database
 * access keeps the Learn and market URLs it finds in the committed sitemap, so
 * it cannot judge them, and production ended up listing
 * /learn/category/painting/ while the file served for it carried
 * `<meta name="robots" content="noindex, follow">`. Search Console reports that
 * pair as "Submitted URL marked noindex" and spends crawl budget on a page it
 * then throws away.
 *
 * The emitted file is the last word, because it is what the host actually
 * serves. Pure functions with the reader injected, so the rule is tested
 * without a build.
 */

/** The robots directive a prerendered page states, lowercased, or "". */
export function robotsFromHtml(html) {
  if (!html) return "";
  const meta = String(html).match(/<meta\s+name="robots"\s+content="([^"]*)"/i);
  if (meta) return meta[1].trim().toLowerCase();
  const googlebot = String(html).match(
    /<meta\s+name="googlebot"\s+content="([^"]*)"/i,
  );
  return googlebot ? googlebot[1].trim().toLowerCase() : "";
}

/** Whether a robots directive keeps the page out of the index. */
export function robotsBlocksIndex(robots) {
  return /\bnoindex\b/i.test(String(robots ?? ""));
}

/** The file a path is served from: "/a/b" -> "a/b/index.html". */
export function indexPathFor(path) {
  const clean = String(path ?? "")
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
  return clean === "" ? "index.html" : `${clean}/index.html`;
}

/**
 * Split routes into those the emitted HTML allows and those it refuses.
 *
 * @param {{path: string}[]} routes
 * @param {(relPath: string) => string|null} readFile  file text, or null when absent
 * @returns {{keep: object[], dropped: {path: string, robots: string}[]}}
 */
export function partitionByEmittedRobots(routes, readFile) {
  const keep = [];
  const dropped = [];
  for (const route of routes ?? []) {
    let html = null;
    try {
      html = readFile(indexPathFor(route.path));
    } catch {
      html = null;
    }
    const robots = robotsFromHtml(html);
    if (robotsBlocksIndex(robots)) dropped.push({ path: route.path, robots });
    else keep.push(route);
  }
  return { keep, dropped };
}
