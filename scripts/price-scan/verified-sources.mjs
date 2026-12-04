/**
 * The verified retailer registry.
 *
 * verified-sources.json is the result of actually fetching each catalogue and
 * finding building materials in it, not a list of shops that look reputable. The
 * scan may read any registered feed, but a price is only allowed to be written
 * when it came from a URL in this registry, so a catalogue that starts blocking
 * us or starts answering in another currency cannot quietly reprice a market.
 */
import fs from "node:fs";
import path from "node:path";

const REGISTRY = "verified-sources.json";

/** Compare on host and path, ignoring case, trailing slashes and query order. */
export function sourceKey(url) {
  try {
    const parsed = new URL(String(url));
    const pathname = parsed.pathname.replace(/\/+$/, "");
    return `${parsed.host.toLowerCase()}${pathname}`;
  } catch {
    return "";
  }
}

/** Every catalogue URL the registry vouches for, keyed by host and path. */
export function loadVerifiedCatalogueUrls(here) {
  const file = path.join(here, REGISTRY);
  if (!fs.existsSync(file)) return new Map();
  const doc = JSON.parse(fs.readFileSync(file, "utf8"));
  const map = new Map();
  for (const source of doc.sources ?? []) {
    const url = source.catalogue_url || source.base_url;
    const key = sourceKey(url);
    if (!key) continue;
    map.set(key, {
      market: source.market ?? null,
      retailer: source.retailer ?? null,
      probed_at: doc.probed_at ?? null,
      url,
    });
  }
  return map;
}

/** Whether a URL is one the registry has probed and vouched for. */
export function isVerifiedCatalogueUrl(url, registry) {
  return registry.has(sourceKey(url));
}
