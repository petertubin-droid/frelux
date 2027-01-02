/**
 * Crawler pages for Pro Connect.
 *
 * /pro-connect/{slug}/            one professional
 * /pro/{category}/{location}/     professionals of one trade in one place
 *
 * The app is a single-page app, so without this every profile URL handed
 * search engines the home-page shell (home title, canonical "/"). These
 * builders produce the page's own head, structured data and readable text;
 * netlify/functions/pro-connect-page.js serves them.
 *
 * Privacy: only public profile columns are read (the browser roles cannot
 * read NIN, private phone or OTP mobile numbers). No phone, e-mail, exact
 * address or internal id is ever written into a page.
 *
 * Thin-page rule (mirrors isProProfileIndexable in src/lib/pro-connect-schema.ts
 * and the seo_indexable column): a profile is indexed only when it is listed,
 * verified, the owner allows search indexing, it has a bio of at least 15
 * characters, a profile photo (https), a trade and a service area. Everything else is noindex.
 */
import { escapeHtml } from "./marketplace-seo-page.mjs";

export const DEFAULT_SITE_URL = "https://freluxtools.com";

/** Profile URLs the app owns that are not professionals. */
export const RESERVED_PRO_CONNECT_PATHS = new Set([
  "register",
  "dashboard",
  "escrow",
  "liquidity",
  "messages",
]);

const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,119}$/i;
export function isProSlug(value) {
  return typeof value === "string" && SLUG_RE.test(value);
}

export const PROFILE_SELECT = [
  "slug",
  "display_name",
  "business_name",
  "bio",
  "profile_image_url",
  "years_experience",
  "verification_status",
  "is_listed",
  "allow_search_indexing",
  "seo_indexable",
  "seo_title",
  "seo_description",
  "country",
  "service_area_text",
  "rating_avg",
  "rating_count",
  "project_count",
  "updated_at",
  "category:pro_categories(name,slug)",
  "pro_profile_services(service:pro_services(name))",
  "pro_profile_locations(location:pro_locations(slug,area,city,state,country))",
  "pro_portfolio_items(title,image_urls,sort_order)",
].join(",");

const SAFE_IMG = /^https:\/\/[^\s"'<>]+$/i;
/** Up to 12 public portfolio photos, in the professional's own order. */
function portfolioOf(row) {
  const items = (Array.isArray(row?.pro_portfolio_items) ? row.pro_portfolio_items : [])
    .slice()
    .sort((a, b) => (Number(a?.sort_order) || 0) - (Number(b?.sort_order) || 0));
  const out = [];
  for (const it of items) {
    for (const url of Array.isArray(it?.image_urls) ? it.image_urls : []) {
      if (typeof url === "string" && SAFE_IMG.test(url) && out.length < 12)
        out.push({ url, title: redactContacts(it?.title) });
    }
  }
  return out;
}

/** Calculators a client of each trade is likely to need (internal links). */
export const TRADE_TOOLS = {
  painters: [["/paint-calculator/", "Paint Calculator"], ["/painting-estimator/", "Painting Cost Estimator"]],
  tilers: [["/tile-calculator/", "Tile Calculator"], ["/tile-cost-estimator/", "Tile Cost Estimator"]],
  "wall-screeders": [["/screeding-calculator/", "Screeding Calculator"], ["/screeding-cost-estimator/", "Screeding Cost Estimator"]],
  "pop-installers": [["/pop-ceiling-calculator/", "POP Ceiling Calculator"], ["/pop-ceiling-cost-estimator/", "POP Ceiling Cost Estimator"]],
  "interior-decorators": [["/paint-calculator/", "Paint Calculator"], ["/pop-ceiling-calculator/", "POP Ceiling Calculator"]],
  plumbers: [["/plumbing/", "Plumbing Estimator"]],
  electricians: [["/electrical/", "Electrical Estimator"], ["/electrical-conduit-wiring-estimator/", "Conduit & Wiring Estimator"]],
  roofers: [["/roof-covering-calculator/", "Roof Covering Calculator"], ["/roof-framing-calculator/", "Roof Framing Calculator"]],
  "building-contractors": [["/build-to-roof-estimator/", "Build-to-Roof Estimator"], ["/concrete-takeoff-calculator/", "Concrete Takeoff"]],
  "masons-blockwork": [["/fence-block-calculator/", "Block Calculator"], ["/plastering-calculator/", "Plastering Calculator"]],
  "waterproofing-specialists": [["/waterproofing/", "Waterproofing Estimator"]],
  "aluminium-glass-installers": [["/doors-windows/", "Doors & Windows Estimator"]],
  "window-blind-installers": [["/window-blind-calculator/", "Window Blind Calculator"]],
};

const clean = (v) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");

const EMAIL_RE = /[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/gi;
const PHONE_RE = /(?:\+?\d[\d\s().-]{7,}\d)/g;
/**
 * Professionals sometimes type a phone number or e-mail into their bio. The
 * crawler page, meta tags and structured data never repeat them, so scrapers
 * reading search results cannot harvest them; visitors use the platform.
 */
export function redactContacts(text) {
  return clean(text)
    .replace(EMAIL_RE, "[contact via FRELUX]")
    .replace(PHONE_RE, (m) => (m.replace(/\D/g, "").length >= 9 ? "[contact via FRELUX]" : m));
}
const trimTo = (s, n) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, "")}…`);

function locationsOf(row) {
  return (Array.isArray(row?.pro_profile_locations) ? row.pro_profile_locations : [])
    .map((l) => l?.location)
    .filter((l) => l && (l.city || l.state));
}
const placeLabel = (l) => [clean(l.area), clean(l.city), clean(l.state)].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(", ");
const cityLabel = (l) => [clean(l.city), clean(l.state)].filter(Boolean).join(", ");

export function isProfileIndexable(row) {
  if (!row || row.is_listed !== true) return false;
  if (row.verification_status !== "verified") return false;
  if (row.allow_search_indexing === false) return false;
  if (row.seo_indexable === false) return false;
  if (clean(row.bio).length < 15) return false;
  if (!SAFE_IMG.test(clean(row.profile_image_url))) return false;
  if (!clean(row?.category?.name)) return false;
  return locationsOf(row).length > 0 || clean(row.service_area_text).length > 0;
}

function breadcrumb(siteUrl, items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, path], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: `${siteUrl}${path}`,
    })),
  };
}

/**
 * Returns null for a missing or unlisted profile (serve 404), otherwise the
 * page. A listed profile that fails the thin-page rule gets robots noindex.
 */
export function buildProProfilePage(row, { siteUrl = DEFAULT_SITE_URL } = {}) {
  if (!row || row.is_listed !== true || !isProSlug(row.slug)) return null;
  const site = String(siteUrl).replace(/\/+$/, "");
  const path = `/pro-connect/${row.slug}/`;
  const url = `${site}${path}`;
  const name = clean(row.business_name) || clean(row.display_name) || row.slug;
  const person = clean(row.display_name);
  const trade = clean(row?.category?.name);
  const tradeSlug = clean(row?.category?.slug);
  const locs = locationsOf(row);
  const firstPlace = locs[0] ? cityLabel(locs[0]) : clean(row.service_area_text);
  const indexable = isProfileIndexable(row);
  const services = (Array.isArray(row.pro_profile_services) ? row.pro_profile_services : [])
    .map((s) => clean(s?.service?.name))
    .filter(Boolean);
  const bio = redactContacts(row.bio);
  const ratingCount = Number(row.rating_count) || 0;
  const ratingAvg = Number(row.rating_avg) || 0;
  const photos = portfolioOf(row);

  const title = trimTo(
    redactContacts(row.seo_title) ||
      [name, trade && firstPlace ? `${trade} in ${firstPlace}` : trade, "FRELUX Pro Connect"].filter(Boolean).join(" | "),
    70,
  );
  const description = trimTo(
    redactContacts(row.seo_description) ||
      [
        `${name}${trade ? `, ${trade.toLowerCase().replace(/s$/, "")}` : ""}${firstPlace ? ` serving ${firstPlace}` : ""}.`,
        bio,
      ].join(" "),
    158,
  );

  const areaNames = locs.length ? locs.map(placeLabel) : [clean(row.service_area_text)].filter(Boolean);
  const schema = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name,
    url,
    ...(bio ? { description: bio } : {}),
    ...(trade ? { knowsAbout: [trade, ...services] } : {}),
    ...(row.profile_image_url || photos.length
      ? { image: [row.profile_image_url, ...photos.map((p) => p.url)].filter(Boolean) }
      : {}),
    areaServed: areaNames.map((n) => ({ "@type": "Place", name: n })),
    ...(locs[0]
      ? {
          address: {
            "@type": "PostalAddress",
            ...(locs[0].city ? { addressLocality: clean(locs[0].city) } : {}),
            ...(locs[0].state ? { addressRegion: clean(locs[0].state) } : {}),
            addressCountry: clean(locs[0].country) || clean(row.country) || "NG",
          },
        }
      : {}),
    ...(services.length
      ? {
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: `${trade || "Services"}`,
            itemListElement: services.map((s) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: s } })),
          },
        }
      : {}),
    ...(ratingCount > 0 && ratingAvg > 0
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: ratingAvg.toFixed(1), reviewCount: ratingCount, bestRating: 5 } }
      : {}),
  };

  const cityLinks = tradeSlug
    ? locs.filter((l) => l.slug).map((l) => `<li><a href="/pro/${escapeHtml(tradeSlug)}/${escapeHtml(l.slug)}/">${escapeHtml(`${trade} in ${cityLabel(l)}`)}</a></li>`)
    : [];
  const tools = (TRADE_TOOLS[tradeSlug] ?? []).map(([href, label]) => `<li><a href="${href}">${escapeHtml(label)}</a></li>`);

  const contentHtml = [
    `<main id="main-content">`,
    `<nav aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/pro-connect/">Pro Connect</a> › ${escapeHtml(name)}</nav>`,
    `<h1>${escapeHtml(name)}</h1>`,
    trade || firstPlace ? `<p>${escapeHtml([trade, firstPlace && `serving ${areaNames.join("; ")}`].filter(Boolean).join(" · "))}</p>` : "",
    person && person !== name ? `<p>${escapeHtml(person)}</p>` : "",
    row.verification_status === "verified" ? `<p>Verified on FRELUX Pro Connect</p>` : "",
    Number(row.years_experience) > 0 ? `<p>${Number(row.years_experience)} years of experience</p>` : "",
    ratingCount > 0 && ratingAvg > 0 ? `<p>Rated ${ratingAvg.toFixed(1)} out of 5 from ${ratingCount} review${ratingCount === 1 ? "" : "s"}</p>` : "",
    bio ? `<h2>About</h2><p>${escapeHtml(bio)}</p>` : "",
    photos.length
      ? `<h2>Past work</h2><ul>${photos
          .map((p) => `<li><img src="${escapeHtml(p.url)}" alt="${escapeHtml(p.title || `${name} past work`)}" loading="lazy" width="320" height="240" /></li>`)
          .join("")}</ul>`
      : "",
    services.length ? `<h2>Services</h2><ul>${services.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>` : "",
    cityLinks.length ? `<h2>Find more ${escapeHtml(trade.toLowerCase())}</h2><ul>${cityLinks.join("")}</ul>` : "",
    tools.length ? `<h2>Plan the job</h2><ul>${tools.join("")}</ul>` : "",
    `<p>Contact details are shown to signed-in FRELUX members. <a href="/pro-connect/">Browse all professionals</a></p>`,
    `</main>`,
  ].filter(Boolean).join("\n");

  return {
    url,
    path,
    title,
    description,
    robots: indexable ? "index, follow, max-image-preview:large" : "noindex, follow",
    indexable,
    ogType: "profile",
    ogImage: row.profile_image_url || photos[0]?.url || undefined,
    lastmod: row.updated_at,
    structuredData: [
      schema,
      breadcrumb(site, [["Home", "/"], ["Pro Connect", "/pro-connect/"], [name, path]]),
    ],
    contentHtml,
  };
}

/**
 * /pro/{category}/{location}/. Indexed only when at least one indexable
 * professional is listed; an empty page is noindex.
 */
export function buildProTradeCityPage({ category, location, profiles }, { siteUrl = DEFAULT_SITE_URL } = {}) {
  if (!category?.slug || !location?.slug) return null;
  const site = String(siteUrl).replace(/\/+$/, "");
  const path = `/pro/${category.slug}/${location.slug}/`;
  const url = `${site}${path}`;
  const trade = clean(category.name) || category.slug;
  const place = cityLabel(location) || placeLabel(location);
  const pros = (profiles ?? []).filter(isProfileIndexable);
  const indexable = pros.length > 0 && category.seo_indexable !== false && location.seo_indexable !== false;
  const title = trimTo(clean(location.seo_title) || `${trade} in ${place} | FRELUX Pro Connect`, 70);
  const description = trimTo(
    pros.length
      ? `Find ${pros.length} verified ${trade.toLowerCase()} in ${place}. Browse profiles, services and ratings on FRELUX Pro Connect.`
      : `No verified ${trade.toLowerCase()} are listed in ${place} yet on FRELUX Pro Connect.`,
    158,
  );
  const list = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${trade} in ${place}`,
    itemListElement: pros.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${site}/pro-connect/${p.slug}/`,
      name: clean(p.business_name) || clean(p.display_name) || p.slug,
    })),
  };
  const tools = (TRADE_TOOLS[category.slug] ?? []).map(([href, label]) => `<li><a href="${href}">${escapeHtml(label)}</a></li>`);
  const contentHtml = [
    `<main id="main-content">`,
    `<nav aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/pro-connect/">Pro Connect</a> › ${escapeHtml(`${trade} in ${place}`)}</nav>`,
    `<h1>${escapeHtml(`${trade} in ${place}`)}</h1>`,
    pros.length
      ? `<ul>${pros
          .map((p) => {
            const n = clean(p.business_name) || clean(p.display_name) || p.slug;
            return `<li><a href="/pro-connect/${escapeHtml(p.slug)}/">${escapeHtml(n)}</a>${clean(p.bio) ? ` – ${escapeHtml(trimTo(redactContacts(p.bio), 140))}` : ""}</li>`;
          })
          .join("")}</ul>`
      : `<p>No verified ${escapeHtml(trade.toLowerCase())} are listed here yet. <a href="/pro-connect/">Browse all professionals</a></p>`,
    tools.length ? `<h2>Plan the job</h2><ul>${tools.join("")}</ul>` : "",
    `</main>`,
  ].filter(Boolean).join("\n");
  return {
    url,
    path,
    title,
    description,
    robots: indexable ? "index, follow" : "noindex, follow",
    indexable,
    ogType: "website",
    structuredData: [
      ...(pros.length ? [list] : []),
      breadcrumb(site, [["Home", "/"], ["Pro Connect", "/pro-connect/"], [`${trade} in ${place}`, path]]),
    ],
    contentHtml,
  };
}
