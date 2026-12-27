/**
 * Per-page structured data rules, shared by the prerenderer (static HTML) and
 * the app (useSeo after hydration) so both emit the same thing.
 *
 * The site identity itself (Organization, WebSite, the one SoftwareApplication
 * and the Service) is the single @graph in index.html, mirrored by siteGraph()
 * in src/lib/structured-data.ts. It is on every page, so a page never restates
 * it. What this module guarantees for the page-level blocks:
 *   - no HowTo (Google retired the rich result), no SpecialAnnouncement (meant
 *     for emergency notices), no sitelinks SearchAction (retired);
 *   - no second copy of the site Organization, WebSite or site-level app: any
 *     such block, under any of the brand's old names, is dropped, and a nested
 *     brand Organization (author, publisher, provider) becomes a reference to
 *     the one in the site graph;
 *   - at most one FAQPage per page (later ones are merged into the first);
 *   - every zero-price Offer states a currency. A non-zero price without a
 *     currency is never guessed: it is left as found and counted, so the build
 *     log shows it.
 *
 * Nothing here adds a rating, review, price, availability, social profile,
 * address or legal detail.
 */

export const SITE_ORIGIN = "https://freluxtools.com";
export const ORG_ID = `${SITE_ORIGIN}/#organization`;
export const WEBSITE_ID = `${SITE_ORIGIN}/#website`;
export const APP_ID = `${SITE_ORIGIN}/#app`;
export const DEFAULT_SOCIAL_IMAGE = `${SITE_ORIGIN}/social-cover.png`;

/** Names the site has used for itself; all of them are the same organization. */
const BRAND_ALIASES = new Set([
  "frelux",
  "freluxtools",
  "frelux smart calc",
  "frelux paint",
  "frelux technologies ltd",
  "frelux technologies limited",
  "frelux digital technologies limited",
  "frelux digital technologies ltd",
  "frelux learn",
  "frelux editorial desk",
  "frelux marketplace",
]);

const RETIRED_TYPES = new Set(["HowTo", "SpecialAnnouncement"]);
const APP_TYPES = new Set(["SoftwareApplication", "WebApplication", "MobileApplication"]);
const PAGE_TYPES = new Set([
  "WebPage",
  "CollectionPage",
  "AboutPage",
  "ContactPage",
  "ItemPage",
  "ProfilePage",
  "SearchResultsPage",
  "CheckoutPage",
  "QAPage",
]);

function typesOf(node) {
  const t = node?.["@type"];
  return Array.isArray(t) ? t : t ? [t] : [];
}

export function isSiteRootUrl(url) {
  if (typeof url !== "string") return false;
  const u = url.trim().replace(/\/+$/, "");
  return u === SITE_ORIGIN || u === "https://www.freluxtools.com";
}

export function isBrandName(name) {
  return typeof name === "string" && BRAND_ALIASES.has(name.trim().toLowerCase());
}

/** Reference to the Organization in the site graph. */
export function organizationRef() {
  return { "@id": ORG_ID };
}

/**
 * An article's author as the page states it: the named person when the article
 * has a byline, otherwise the organization. Never a made-up person.
 */
export function articleAuthorNode(author) {
  const name = typeof author === "string" ? author.trim() : "";
  if (!name || isBrandName(name)) return organizationRef();
  return { "@type": "Person", name };
}

/** A WebPage for a page that does not describe itself, joined to the site graph. */
export function webPageNode({ url, name, description, inLanguage = "en", type = "WebPage" }) {
  return {
    "@context": "https://schema.org",
    "@type": type,
    "@id": `${url}#webpage`,
    url,
    name,
    ...(description ? { description } : {}),
    inLanguage,
    isPartOf: { "@id": WEBSITE_ID },
    publisher: { "@id": ORG_ID },
  };
}

/** True when the list already has a node describing the page itself. */
export function hasPageNode(list) {
  return (list || []).some((n) => typesOf(n).some((t) => PAGE_TYPES.has(t)));
}

function isSiteIdentity(node) {
  const types = typesOf(node);
  const id = typeof node?.["@id"] === "string" ? node["@id"] : "";
  if (id === ORG_ID || id === WEBSITE_ID || id === APP_ID) return true;
  if (types.includes("Organization") && (isBrandName(node.name) || isSiteRootUrl(node.url)))
    return true;
  if (types.includes("WebSite") && isSiteRootUrl(node.url)) return true;
  if (types.some((t) => APP_TYPES.has(t)) && isSiteRootUrl(node.url)) return true;
  return false;
}

function repair(value, ctx, depth) {
  if (Array.isArray(value)) {
    return value.map((v) => repair(v, ctx, depth + 1)).filter((v) => v !== undefined);
  }
  if (!value || typeof value !== "object") return value;
  const types = typesOf(value);
  if (types.some((t) => RETIRED_TYPES.has(t))) {
    ctx.dropped.push(types.join(","));
    return undefined;
  }
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (k === "potentialAction") {
      const kept = (Array.isArray(v) ? v : [v]).filter(
        (a) => !typesOf(a).includes("SearchAction"),
      );
      if (kept.length < (Array.isArray(v) ? v.length : 1)) ctx.dropped.push("SearchAction");
      if (kept.length) out[k] = repair(kept.length === 1 ? kept[0] : kept, ctx, depth + 1);
      continue;
    }
    const r = repair(v, ctx, depth + 1);
    if (r !== undefined) out[k] = r;
  }
  if (depth > 0 && types.includes("Organization") && isBrandName(out.name)) {
    return organizationRef();
  }
  if (depth > 0 && types.includes("WebSite") && isSiteRootUrl(out.url)) {
    return { "@id": WEBSITE_ID };
  }
  if (types.includes("Offer") || types.includes("AggregateOffer")) {
    const price = out.price ?? out.lowPrice;
    if (price !== undefined && !out.priceCurrency) {
      if (Number(price) === 0) {
        out.priceCurrency = "USD";
        ctx.repairedOffers += 1;
      } else {
        ctx.unpricedOffers += 1;
      }
    }
  }
  return out;
}

/**
 * Normalise one page's JSON-LD blocks. Returns `{ list, report }`: `list` is
 * the cleaned array, one top-level block per item.
 */
export function normalizeSchemaList(input) {
  const ctx = { repairedOffers: 0, unpricedOffers: 0, dropped: [] };
  const flat = [];
  for (const block of input || []) {
    if (!block || typeof block !== "object") continue;
    if (Array.isArray(block["@graph"])) {
      for (const g of block["@graph"]) {
        if (g && typeof g === "object") flat.push({ "@context": block["@context"], ...g });
      }
    } else {
      flat.push(block);
    }
  }
  const out = [];
  const seen = new Set();
  let faqIndex = -1;
  for (const raw of flat) {
    const types = typesOf(raw);
    if (isSiteIdentity(raw)) {
      ctx.dropped.push(`${types.join(",")}(site identity)`);
      continue;
    }
    let node = repair(raw, ctx, 0);
    if (!node) continue;
    if (types.includes("FAQPage")) {
      if (faqIndex >= 0) {
        const first = out[faqIndex];
        const names = new Set(first.mainEntity.map((q) => q?.name));
        for (const q of [].concat(node.mainEntity || [])) {
          if (!names.has(q?.name)) {
            first.mainEntity.push(q);
            names.add(q?.name);
          }
        }
        ctx.dropped.push("FAQPage(merged)");
        continue;
      }
      faqIndex = out.length;
      node = { ...node, mainEntity: [].concat(node.mainEntity || []) };
    }
    const key = JSON.stringify(node);
    if (seen.has(key)) {
      ctx.dropped.push(`${types.join(",")}(duplicate)`);
      continue;
    }
    seen.add(key);
    out.push(node);
  }
  return { list: out, report: ctx };
}
