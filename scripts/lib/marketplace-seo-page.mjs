/**
 * Crawler-facing pages for FRELUX Marketplace shops, goods and job listings.
 *
 * One pure module shared by the build (scripts/prerender.mjs writes a static
 * page for every listing that exists at build time) and the on-demand
 * renderer (netlify/functions/marketplace-page.js answers listings published
 * after the last build). Both paths therefore describe a listing the same way,
 * so a shop or product is visible to search engines, AI crawlers and link
 * previews from the moment it goes live, not only after the next deploy.
 *
 * Only stored public fields are published. No price is printed for a listing
 * without one, no rating or review is invented, and no phone number is
 * written into static HTML (the live page shows it to visitors).
 */

export const DEFAULT_SITE_URL = "https://freluxtools.com";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Listing ids are UUIDs; anything else is an app route such as /marketplace/post. */
export function isListingId(value) {
  return typeof value === "string" && UUID_RE.test(value.trim());
}

const JOB_PUBLIC_STATUSES = new Set(["open", "awarded", "in_progress"]);

const CONDITION_SCHEMA = {
  new: "https://schema.org/NewCondition",
  like_new: "https://schema.org/UsedCondition",
  good: "https://schema.org/UsedCondition",
  fair: "https://schema.org/UsedCondition",
};

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const clean = (v) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());
const origin = (siteUrl) => clean(siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, "");

/** A positive price with a three-letter currency, formatted; otherwise null. */
export function formatListedPrice(amount, currency) {
  if (amount === null || amount === undefined || amount === "") return null;
  const n = Number(amount);
  const cur = clean(currency).toUpperCase();
  if (!Number.isFinite(n) || n <= 0 || !/^[A-Z]{3}$/.test(cur)) return null;
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency: cur,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${cur} ${n.toLocaleString("en")}`;
  }
}

function realImages(images) {
  if (!Array.isArray(images)) return [];
  return images
    .filter((u) => typeof u === "string" && /^https?:\/\//i.test(u.trim()))
    .map((u) => u.trim());
}

function coverImage(row) {
  const imgs = realImages(row.images);
  const idx = Number(row.primary_image_idx);
  return imgs[Number.isInteger(idx) && idx >= 0 && idx < imgs.length ? idx : 0] ?? null;
}

const place = (row) =>
  [row.location_city, row.location_state, row.location_country]
    .map(clean)
    .filter(Boolean)
    .join(", ");

function specsOf(row) {
  return row.specs && typeof row.specs === "object" && !Array.isArray(row.specs)
    ? row.specs
    : {};
}

function categoryOf(row) {
  const c = Array.isArray(row.category) ? row.category[0] : row.category;
  return c && clean(c.name) ? { name: clean(c.name), slug: clean(c.slug) } : null;
}

function breadcrumb(site, items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: `${site}${it.path}`,
    })),
  };
}

/** Whether a marketplace_products row may appear in search results at all. */
export function isProductPublic(row) {
  return Boolean(
    row &&
      isListingId(row.id) &&
      clean(row.title) &&
      row.status === "active" &&
      row.admin_removed !== true &&
      row.seo_indexable !== false,
  );
}

/** Whether a marketplace_listings (job) row may appear in search results. */
export function isJobPublic(row) {
  return Boolean(
    row &&
      isListingId(row.id) &&
      clean(row.title) &&
      row.is_active !== false &&
      row.admin_removed !== true &&
      row.seo_indexable !== false &&
      JOB_PUBLIC_STATUSES.has(row.status),
  );
}

/**
 * Page description for one shop or goods listing, or null when the listing is
 * not public (inactive, removed, admin-withheld or marked non-indexable).
 */
export function buildProductPage(row, { siteUrl } = {}) {
  if (!isProductPublic(row)) return null;
  const site = origin(siteUrl);
  const id = clean(row.id);
  const path = `/marketplace/products/${id}`;
  const url = `${site}${path}/`;
  const isShop = row.listing_kind === "shop";
  const specs = specsOf(row);
  const supplier = clean(specs.supplier_name) || null;
  const reviewed = specs.verification_level === "documents_reviewed";
  const name = isShop
    ? clean(row.business_name) || supplier || clean(row.title)
    : clean(row.title);
  const where = place(row);
  const category = categoryOf(row);
  const image = coverImage(row);
  const images = realImages(row.images);
  const priceText = isShop ? null : formatListedPrice(row.price, row.currency);
  const unit = clean(row.unit) || null;
  const description = clean(row.description);
  const title =
    clean(row.seo_title) ||
    `${clean(row.title)}${!isShop && supplier ? ` from ${supplier}` : ""} | FRELUX Marketplace`;
  const metaDescription = (
    clean(row.seo_description) ||
    [
      isShop ? `${name}, building supply shop` : clean(row.title),
      priceText ? `listed at ${priceText}${unit ? ` per ${unit}` : ""}` : null,
      where ? `in ${where}` : null,
    ]
      .filter(Boolean)
      .join(" ")
  ).slice(0, 300);

  const structuredData = [];
  if (isShop) {
    const street = clean(row.address) || clean(specs.supplier_address);
    const city = clean(row.location_city);
    const state = clean(row.location_state);
    const country = clean(row.location_country);
    const lat = Number(row.latitude);
    const lng = Number(row.longitude);
    const hasGeo =
      row.latitude != null && row.longitude != null && Number.isFinite(lat) && Number.isFinite(lng);
    structuredData.push({
      "@context": "https://schema.org",
      "@type": "HardwareStore",
      name,
      description: description || clean(row.title),
      url,
      ...(images.length ? { image: images } : {}),
      ...(clean(row.opening_hours) ? { openingHours: clean(row.opening_hours) } : {}),
      ...(street || city || state || country
        ? {
            address: {
              "@type": "PostalAddress",
              ...(street ? { streetAddress: street } : {}),
              ...(city ? { addressLocality: city } : {}),
              ...(state ? { addressRegion: state } : {}),
              ...(country ? { addressCountry: country } : {}),
            },
          }
        : {}),
      ...(where ? { areaServed: where } : {}),
      ...(hasGeo ? { geo: { "@type": "GeoCoordinates", latitude: lat, longitude: lng } } : {}),
    });
  } else if (priceText) {
    const condition = CONDITION_SCHEMA[row.condition];
    structuredData.push({
      "@context": "https://schema.org",
      "@type": "Product",
      name,
      description: (description || name).slice(0, 5000),
      url,
      ...(clean(row.brand) ? { brand: { "@type": "Brand", name: clean(row.brand) } } : {}),
      ...(images.length ? { image: images } : {}),
      ...(category ? { category: category.name } : {}),
      offers: {
        "@type": "Offer",
        url,
        price: Number(row.price).toFixed(2),
        priceCurrency: clean(row.currency).toUpperCase(),
        ...(condition ? { itemCondition: condition } : {}),
        availability:
          Number(row.quantity) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        ...(supplier ? { seller: { "@type": "Organization", name: supplier } } : {}),
      },
    });
  }
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Marketplace", path: "/marketplace/" },
    ...(category?.slug
      ? [{ name: category.name, path: `/marketplace/category/${category.slug}/` }]
      : []),
    { name: clean(row.title), path: `${path}/` },
  ];
  structuredData.push(breadcrumb(site, crumbs));

  const li = (label, value) =>
    value ? `<li><strong>${label}</strong>: ${value}</li>` : "";
  const facts = [
    isShop ? li("Shop", escapeHtml(name)) : "",
    priceText ? li("Listed price", `${escapeHtml(priceText)}${unit ? ` per ${escapeHtml(unit)}` : ""}`) : "",
    !isShop && !priceText ? li("Price", "not listed; ask the supplier") : "",
    !isShop && supplier
      ? li("Supplier", `${escapeHtml(supplier)}${reviewed ? " (documents reviewed by FRELUX)" : ""}`)
      : "",
    isShop && clean(row.address) ? li("Address", escapeHtml(clean(row.address))) : "",
    li("Location", escapeHtml(where)),
    isShop ? li("Opening hours", escapeHtml(clean(row.opening_hours))) : "",
    category ? li("Category", escapeHtml(category.name)) : "",
    !isShop ? li("Brand", escapeHtml(clean(row.brand))) : "",
    specs.min_order_qty ? li("Minimum order", escapeHtml(String(specs.min_order_qty))) : "",
    specs.lead_time ? li("Lead time", escapeHtml(String(specs.lead_time))) : "",
    `<li><strong>Delivery</strong>: ${row.delivery_available ? `offered by the ${isShop ? "shop" : "supplier"}` : "not offered"}${row.pickup_available ? "; pickup available" : ""}</li>`,
  ].join("");
  const updated = clean(row.updated_at).slice(0, 10);
  const contentHtml =
    `<main><h1>${escapeHtml(clean(row.title))}</h1>` +
    `<nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/marketplace/">Marketplace</a>` +
    (category?.slug
      ? ` &rsaquo; <a href="/marketplace/category/${escapeHtml(category.slug)}/">${escapeHtml(category.name)}</a>`
      : "") +
    ` &rsaquo; ${escapeHtml(clean(row.title))}</nav>` +
    (description ? `<p>${escapeHtml(description)}</p>` : "") +
    (image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(clean(row.title))}" loading="lazy" />` : "") +
    `<h2>${isShop ? "Shop details" : "Listing details"}</h2><ul>${facts}</ul>` +
    (isShop
      ? `<h2>Before you visit</h2><p>Details are as published by the shop${updated ? ` and were last updated on ${escapeHtml(updated)}` : ""}. Confirm opening hours, stock and prices with the shop before you travel or pay.</p>`
      : `<h2>Before you buy</h2><p>${priceText ? "The price is as listed by the supplier" : "Details are as listed by the supplier"}${updated ? ` and were last updated on ${escapeHtml(updated)}` : ""}. Confirm stock, the current price and delivery terms with the supplier in writing, and inspect the goods before paying.</p>`) +
    `<p><a href="/marketplace/products/">Browse all shops and materials</a> &middot; <a href="/marketplace/">Marketplace home</a></p></main>`;

  return {
    kind: isShop ? "shop" : "material",
    path,
    url,
    title,
    description: metaDescription,
    ogType: isShop ? "website" : "product",
    ogImage: image,
    robots: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
    lastmod: clean(row.updated_at) || null,
    structuredData,
    contentHtml,
  };
}

/** Page description for one job listing, or null when it is not public. */
export function buildJobPage(row, { siteUrl } = {}) {
  if (!isJobPublic(row)) return null;
  const site = origin(siteUrl);
  const id = clean(row.id);
  const path = `/marketplace/${id}`;
  const url = `${site}${path}/`;
  const where = place(row);
  const description = clean(row.description);
  const budgetMin = formatListedPrice(row.budget_min, row.currency);
  const budgetMax = formatListedPrice(row.budget_max, row.currency);
  const country = /^[A-Z]{2}$/.test(clean(row.location_country)) ? clean(row.location_country) : null;
  const title = clean(row.seo_title) || `${clean(row.title)} | FRELUX Marketplace`;
  const metaDescription = (
    clean(row.seo_description) ||
    [clean(row.title), where ? `in ${where}` : null].filter(Boolean).join(" ")
  ).slice(0, 300);
  const structuredData = [];
  if (row.status === "open") {
    structuredData.push({
      "@context": "https://schema.org",
      "@type": "JobPosting",
      title: clean(row.title),
      description: description || clean(row.title),
      ...(clean(row.created_at) ? { datePosted: clean(row.created_at) } : {}),
      url,
      ...(budgetMin
        ? {
            baseSalary: {
              "@type": "MonetaryAmount",
              currency: clean(row.currency).toUpperCase(),
              minValue: Number(row.budget_min),
              ...(budgetMax ? { maxValue: Number(row.budget_max) } : {}),
            },
          }
        : {}),
      ...(clean(row.location_city) || clean(row.location_state)
        ? {
            jobLocation: {
              "@type": "Place",
              address: {
                "@type": "PostalAddress",
                ...(clean(row.location_city) ? { addressLocality: clean(row.location_city) } : {}),
                ...(clean(row.location_state) ? { addressRegion: clean(row.location_state) } : {}),
                ...(country ? { addressCountry: country } : {}),
              },
            },
          }
        : {}),
    });
  }
  structuredData.push(
    breadcrumb(site, [
      { name: "Home", path: "/" },
      { name: "Marketplace", path: "/marketplace/" },
      { name: clean(row.title), path: `${path}/` },
    ]),
  );
  const statusLabel = { open: "Open for bids", awarded: "Awarded", in_progress: "In progress" }[row.status];
  const li = (label, value) => (value ? `<li><strong>${label}</strong>: ${value}</li>` : "");
  const contentHtml =
    `<main><h1>${escapeHtml(clean(row.title))}</h1>` +
    `<nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/marketplace/">Marketplace</a> &rsaquo; ${escapeHtml(clean(row.title))}</nav>` +
    (description ? `<p>${escapeHtml(description)}</p>` : "") +
    `<h2>Job details</h2><ul>` +
    li("Status", escapeHtml(statusLabel)) +
    li("Location", escapeHtml(where)) +
    li(
      "Budget",
      budgetMin ? `${escapeHtml(budgetMin)}${budgetMax ? ` to ${escapeHtml(budgetMax)}` : ""}` : "",
    ) +
    `</ul><p><a href="/marketplace/">Browse the marketplace</a></p></main>`;
  return {
    kind: "job",
    path,
    url,
    title,
    description: metaDescription,
    ogType: "website",
    ogImage: coverImage(row),
    robots: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
    lastmod: clean(row.updated_at) || null,
    structuredData,
    contentHtml,
  };
}

function setMeta(html, attr, key, value) {
  const tag = `<meta ${attr}="${key}" content="${escapeHtml(value)}" />`;
  const re = new RegExp(`<meta\\s+${attr}="${key.replace(/[.:]/g, "\\$&")}"\\s+content="[^"]*"\\s*\\/?>`);
  return re.test(html) ? html.replace(re, tag) : html.replace("</head>", `  ${tag}\n</head>`);
}

/**
 * Put one page into the built site shell: title, description, canonical,
 * robots, Open Graph and Twitter tags, the page's own structured data, and the
 * page text inside #root (the app replaces it when JavaScript runs). Structured
 * data belonging to whatever route the shell was built for is removed; the
 * site-wide Organization/WebSite graph stays.
 */
export function applyPageToShell(shellHtml, page) {
  let html = String(shellHtml);
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(page.title)}</title>`);
  html = setMeta(html, "name", "description", page.description);
  html = setMeta(html, "name", "robots", page.robots);
  const canonical = `<link rel="canonical" href="${escapeHtml(page.url)}" />`;
  html = /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/.test(html)
    ? html.replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/, canonical)
    : html.replace("</head>", `  ${canonical}\n</head>`);
  html = html.replace(/\n?\s*<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/?>/g, "");
  html = setMeta(html, "property", "og:title", page.title);
  html = setMeta(html, "property", "og:description", page.description);
  html = setMeta(html, "property", "og:url", page.url);
  html = setMeta(html, "property", "og:type", page.ogType);
  html = setMeta(html, "name", "twitter:title", page.title);
  html = setMeta(html, "name", "twitter:description", page.description);
  if (page.ogImage) {
    html = setMeta(html, "property", "og:image", page.ogImage);
    html = setMeta(html, "name", "twitter:image", page.ogImage);
  }
  html = html.replace(
    /\n?\s*<script type="application\/ld\+json" id="(?:prerender-sd-\d+|faq-structured-data|breadcrumb-structured-data)">[\s\S]*?<\/script>/g,
    "",
  );
  const sd = (page.structuredData ?? [])
    .map(
      (block, i) =>
        `  <script type="application/ld+json" id="prerender-sd-${i}">${JSON.stringify(block).replace(/</g, "\\u003c")}</script>`,
    )
    .join("\n");
  if (sd) html = html.replace("</head>", `${sd}\n</head>`);
  if (page.contentHtml) {
    const replaced = html.replace(
      /(<div id="root">)[\s\S]*(\n\s*<\/div>\s*<\/body>)/,
      (_m, open, close) => `${open}\n      ${page.contentHtml}${close}`,
    );
    html =
      replaced !== html
        ? replaced
        : html.replace(/<div id="root">\s*<\/div>/, `<div id="root">${page.contentHtml}</div>`);
  }
  return html;
}

/** Shell for a listing that is gone or withheld: noindex, no canonical, no listing text. */
export function applyNotFoundToShell(shellHtml, { siteUrl } = {}) {
  const site = origin(siteUrl);
  let html = String(shellHtml);
  html = html.replace(/<title>[\s\S]*?<\/title>/, "<title>Listing not available | FRELUX Marketplace</title>");
  html = setMeta(html, "name", "robots", "noindex, follow");
  html = html.replace(/\n?\s*<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/, "");
  html = html.replace(
    /\n?\s*<script type="application\/ld\+json" id="(?:prerender-sd-\d+|faq-structured-data|breadcrumb-structured-data)">[\s\S]*?<\/script>/g,
    "",
  );
  const body = `<main><h1>Listing not available</h1><p>This marketplace listing is no longer available.</p><p><a href="${site}/marketplace/products/">Browse active shops and materials</a></p></main>`;
  return html.replace(
    /(<div id="root">)[\s\S]*(\n\s*<\/div>\s*<\/body>)/,
    (_m, open, close) => `${open}\n      ${body}${close}`,
  );
}

/** Columns the renderer reads, for REST selects in the build and the function. */
export const PRODUCT_SELECT =
  "id,title,description,price,currency,unit,condition,quantity,brand,images,primary_image_idx,listing_kind,business_name,address,opening_hours,latitude,longitude,status,admin_removed,location_country,location_state,location_city,delivery_available,pickup_available,specs,seo_title,seo_description,seo_indexable,updated_at,category:marketplace_product_categories(name,slug)";

export const JOB_SELECT =
  "id,title,description,status,is_active,admin_removed,seo_indexable,seo_title,seo_description,budget_min,budget_max,currency,location_city,location_state,location_country,created_at,updated_at";
