/**
 * The market URLs a sitemap already advertises.
 *
 * Market pages are generated from the live price book, so a build without
 * Supabase credentials cannot regenerate them. This reads the URLs out of the
 * sitemap that is already committed so such a build can keep them instead of
 * publishing a sitemap a thousand pages shorter than the site it describes.
 * Pure, so it can be tested without writing files.
 */
export function marketPathsFromSitemap(xml) {
  const urls = String(xml ?? "").match(/<url>[\s\S]*?<\/url>/g) ?? [];
  const kept = [];
  const seen = new Set();
  for (const u of urls) {
    const loc = /<loc>https:\/\/freluxtools\.com([^<]+)<\/loc>/.exec(u);
    if (!loc) continue;
    const path = loc[1].replace(/\/$/, "");
    if (!path.startsWith("/market/")) continue;
    if (seen.has(path)) continue;
    seen.add(path);
    kept.push({
      path,
      priority: /<priority>([^<]+)<\/priority>/.exec(u)?.[1] ?? "0.6",
      changefreq: /<changefreq>([^<]+)<\/changefreq>/.exec(u)?.[1] ?? "monthly",
      lastmod: /<lastmod>([^<]+)<\/lastmod>/.exec(u)?.[1],
    });
  }
  return kept;
}
