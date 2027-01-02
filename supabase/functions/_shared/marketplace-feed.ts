export interface RawProductRow {
  id?: string | null;
  title?: string | null;
  description?: string | null;
  category_id?: string | null;
  listing_kind?: string | null;
  business_name?: string | null;
  opening_hours?: string | null;
  contact_phone?: string | null;
  address?: string | null;
  price?: number | string | null;
  currency?: string | null;
  condition?: string | null;
  quantity?: number | string | null;
  unit?: string | null;
  brand?: string | null;
  images?: unknown;
  primary_image_idx?: number | null;
  location_city?: string | null;
  location_state?: string | null;
  location_country?: string | null;
  delivery_available?: boolean | null;
  pickup_available?: boolean | null;
  status?: string | null;
  admin_removed?: boolean | null;
  seo_indexable?: boolean | null;
  updated_at?: string | null;
  created_at?: string | null;
  specs?: Record<string, unknown> | null;
}

export interface RawListingRow {
  id?: string | null;
  title?: string | null;
  description?: string | null;
  category_id?: string | null;
  project_type?: string | null;
  location_city?: string | null;
  location_state?: string | null;
  location_country?: string | null;
  budget_min?: number | string | null;
  budget_max?: number | string | null;
  currency?: string | null;
  status?: string | null;
  is_active?: boolean | null;
  admin_removed?: boolean | null;
  seo_indexable?: boolean | null;
  updated_at?: string | null;
  created_at?: string | null;
}

export interface RawCategoryRow {
  id?: string | null;
  slug?: string | null;
  name?: string | null;
  is_active?: boolean | null;
  seo_indexable?: boolean | null;
  seo_description?: string | null;
}

export type MarketplaceFeedFormat = "json" | "md" | "xml";

export const SUPPORTED_FEED_FORMATS = new Set<string>(["json", "md", "xml"]);

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function cleanText(val: unknown, maxLen = 600): string {
  const s = String(val ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return s.length > maxLen ? `${s.slice(0, maxLen - 3).trimEnd()}...` : s;
}

function mdCell(val: unknown, maxLen = 280): string {
  return cleanText(val, maxLen)
    .replace(/\\/g, "\\\\")
    .replace(/\[/g, "(")
    .replace(/\]/g, ")")
    .replace(/\|/g, "/");
}

function safeIsoDate(ts: unknown): string | null {
  if (!ts || typeof ts !== "string") return null;
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function safeRfcDate(ts: unknown): string | null {
  if (!ts || typeof ts !== "string") return null;
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? null : d.toUTCString();
}

function safeHttpUrl(u: unknown): string | null {
  if (typeof u !== "string") return null;
  const trimmed = u.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.href
      : null;
  } catch {
    return null;
  }
}

function primaryImage(row: RawProductRow): string | null {
  if (!Array.isArray(row.images)) return null;
  const safe = row.images.map(safeHttpUrl).filter((x): x is string => Boolean(x));
  if (!safe.length) return null;
  const idx =
    typeof row.primary_image_idx === "number" &&
    row.primary_image_idx >= 0 &&
    row.primary_image_idx < safe.length
      ? row.primary_image_idx
      : 0;
  return safe[idx];
}

function formatLocation(
  city?: string | null,
  state?: string | null,
  country?: string | null,
): string {
  return [city, state, country]
    .map((p) => cleanText(p, 80))
    .filter(Boolean)
    .join(", ");
}

async function safeJsonArray<T>(res: Response): Promise<T[]> {
  if (!res.ok) return [];
  try {
    const data = await res.json();
    return Array.isArray(data) ? (data as T[]) : [];
  } catch {
    return [];
  }
}

export async function handleMarketplaceFeed(params: {
  format: string;
  siteUrl: string;
  supabaseUrl: string;
  serviceKey: string;
  corsHeaders: Record<string, string>;
}): Promise<Response> {
  const { format, siteUrl, supabaseUrl, serviceKey, corsHeaders } = params;
  if (!SUPPORTED_FEED_FORMATS.has(format)) {
    return new Response(
      JSON.stringify({
        error: "Unsupported format",
        supported: [...SUPPORTED_FEED_FORMATS],
      }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
  };

  const [productsRes, listingsRes, categoriesRes] = await Promise.all([
    fetch(
      `${supabaseUrl}/rest/v1/marketplace_products?select=id,title,description,category_id,listing_kind,business_name,opening_hours,contact_phone,address,price,currency,condition,quantity,unit,brand,images,primary_image_idx,location_city,location_state,location_country,delivery_available,pickup_available,status,admin_removed,seo_indexable,updated_at,created_at,specs&status=eq.active&admin_removed=eq.false&seo_indexable=eq.true&order=updated_at.desc&limit=1000`,
      { headers },
    ),
    fetch(
      `${supabaseUrl}/rest/v1/marketplace_listings?select=id,title,description,category_id,project_type,location_city,location_state,location_country,budget_min,budget_max,currency,status,is_active,admin_removed,seo_indexable,updated_at,created_at&is_active=eq.true&admin_removed=eq.false&seo_indexable=eq.true&status=in.(open,awarded,in_progress)&order=updated_at.desc&limit=1000`,
      { headers },
    ),
    fetch(
      `${supabaseUrl}/rest/v1/marketplace_product_categories?select=id,slug,name,is_active,seo_indexable,seo_description&is_active=eq.true&seo_indexable=eq.true&order=sort_order.asc`,
      { headers },
    ),
  ]);

  const rawProducts = await safeJsonArray<RawProductRow>(productsRes);
  const rawListings = await safeJsonArray<RawListingRow>(listingsRes);
  const rawCategories = await safeJsonArray<RawCategoryRow>(categoriesRes);

  const activeProducts = rawProducts.filter(
    (p) =>
      Boolean(p.id) &&
      p.status === "active" &&
      p.admin_removed !== true &&
      p.seo_indexable !== false,
  );
  const activeListings = rawListings.filter(
    (l) =>
      Boolean(l.id) &&
      l.is_active !== false &&
      l.admin_removed !== true &&
      l.seo_indexable !== false &&
      ["open", "awarded", "in_progress"].includes(String(l.status ?? "")),
  );

  const categoryById = new Map<string, RawCategoryRow>();
  const usedCategoryIds = new Set<string>();
  for (const c of rawCategories) {
    if (c.id && c.slug && c.is_active !== false && c.seo_indexable !== false) {
      categoryById.set(c.id, c);
    }
  }
  for (const p of activeProducts) {
    if (p.category_id) usedCategoryIds.add(p.category_id);
  }
  for (const l of activeListings) {
    if (l.category_id) usedCategoryIds.add(l.category_id);
  }

  const categories = rawCategories
    .filter((c) => c.id && c.slug && usedCategoryIds.has(c.id))
    .map((c) => ({
      slug: cleanText(c.slug, 100),
      name: cleanText(c.name, 120),
      description: c.seo_description ? cleanText(c.seo_description, 240) : null,
      url: `${siteUrl}/marketplace/category/${encodeURIComponent(String(c.slug))}/`,
    }));

  const shops = activeProducts
    .filter((p) => p.listing_kind === "shop")
    .map((p) => {
      const specs = (p.specs && typeof p.specs === "object" ? p.specs : {}) as Record<string, unknown>;
      const cat = p.category_id ? categoryById.get(p.category_id) : undefined;
      const phone = cleanText(p.contact_phone || specs.contact_phone || "", 60) || null;
      const address = cleanText(p.address || specs.supplier_address || "", 240) || null;
      const name = cleanText(p.business_name || p.title, 140);
      return {
        id: String(p.id),
        kind: "shop" as const,
        schemaType: "HardwareStore",
        name,
        title: cleanText(p.title, 140),
        description: cleanText(p.description || p.title, 500),
        url: `${siteUrl}/marketplace/products/${encodeURIComponent(String(p.id))}/`,
        category: cat ? cleanText(cat.name, 100) : null,
        image: primaryImage(p),
        location: formatLocation(p.location_city, p.location_state, p.location_country) || null,
        city: p.location_city ? cleanText(p.location_city, 80) : null,
        state: p.location_state ? cleanText(p.location_state, 80) : null,
        country: p.location_country ? cleanText(p.location_country, 8) : null,
        address,
        openingHours: p.opening_hours ? cleanText(p.opening_hours, 140) : null,
        telephone: phone,
        deliveryAvailable: Boolean(p.delivery_available),
        pickupAvailable: Boolean(p.pickup_available),
        updatedAt: safeIsoDate(p.updated_at) ?? safeIsoDate(p.created_at),
      };
    });

  const products = activeProducts
    .filter((p) => p.listing_kind !== "shop")
    .map((p) => {
      const cat = p.category_id ? categoryById.get(p.category_id) : undefined;
      const numericPrice = Number(p.price);
      const currency = cleanText(p.currency, 8).toUpperCase();
      const hasValidPrice =
        Number.isFinite(numericPrice) &&
        numericPrice > 0 &&
        /^[A-Z]{3}$/.test(currency);
      const qty = Number(p.quantity);
      const inStock = Number.isFinite(qty) ? qty > 0 : true;
      return {
        id: String(p.id),
        kind: "material" as const,
        schemaType: "Product",
        name: cleanText(p.title, 140),
        description: cleanText(p.description || p.title, 500),
        url: `${siteUrl}/marketplace/products/${encodeURIComponent(String(p.id))}/`,
        category: cat ? cleanText(cat.name, 100) : null,
        brand: p.brand ? cleanText(p.brand, 80) : null,
        condition: p.condition ? cleanText(p.condition, 40) : null,
        price: hasValidPrice ? numericPrice : null,
        currency: hasValidPrice ? currency : null,
        unit: p.unit ? cleanText(p.unit, 40) : null,
        availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        image: primaryImage(p),
        location: formatLocation(p.location_city, p.location_state, p.location_country) || null,
        deliveryAvailable: Boolean(p.delivery_available),
        pickupAvailable: Boolean(p.pickup_available),
        updatedAt: safeIsoDate(p.updated_at) ?? safeIsoDate(p.created_at),
      };
    });

  const serviceListings = activeListings.map((l) => {
    const cat = l.category_id ? categoryById.get(l.category_id) : undefined;
    const minB = Number(l.budget_min);
    const maxB = Number(l.budget_max);
    const currency = cleanText(l.currency, 8).toUpperCase();
    const validCurrency = /^[A-Z]{3}$/.test(currency) ? currency : null;
    return {
      id: String(l.id),
      kind: "job_listing" as const,
      schemaType: "JobPosting",
      title: cleanText(l.title, 140),
      description: cleanText(l.description || l.title, 500),
      url: `${siteUrl}/marketplace/${encodeURIComponent(String(l.id))}/`,
      category: cat ? cleanText(cat.name, 100) : null,
      projectType: l.project_type ? cleanText(l.project_type, 80) : null,
      location: formatLocation(l.location_city, l.location_state, l.location_country) || null,
      budgetMin: Number.isFinite(minB) && minB > 0 ? minB : null,
      budgetMax: Number.isFinite(maxB) && maxB > 0 ? maxB : null,
      currency: validCurrency,
      status: cleanText(l.status, 40),
      updatedAt: safeIsoDate(l.updated_at) ?? safeIsoDate(l.created_at),
    };
  });

  const generatedAt = new Date().toISOString();
  const cacheHeaders = {
    ...corsHeaders,
    "Cache-Control": "public, max-age=300",
  };

  if (format === "md") {
    const lines: string[] = [
      "# FRELUX Marketplace Live Catalog",
      "",
      `Updated: ${generatedAt}`,
      `Browse: ${siteUrl}/marketplace/`,
      `All listings: ${siteUrl}/marketplace/products/`,
      `Live sitemap: ${siteUrl}/marketplace-sitemap.xml`,
      "",
      `Summary: ${shops.length} active shops, ${products.length} building material listings, ${serviceListings.length} open project requests.`,
      "",
    ];

    if (shops.length) {
      lines.push("## Shops & Suppliers", "");
      for (const s of shops) {
        lines.push(`### ${mdCell(s.title, 140)}`);
        lines.push(`- URL: ${s.url}`);
        if (s.name && s.name !== s.title) lines.push(`- Business: ${mdCell(s.name, 120)}`);
        if (s.location) lines.push(`- Location: ${mdCell(s.location, 140)}`);
        if (s.address) lines.push(`- Address: ${mdCell(s.address, 200)}`);
        if (s.openingHours) lines.push(`- Hours: ${mdCell(s.openingHours, 120)}`);
        if (s.telephone) lines.push(`- Phone: ${mdCell(s.telephone, 60)}`);
        if (s.description) lines.push(`- Details: ${mdCell(s.description, 320)}`);
        lines.push("");
      }
    }

    if (products.length) {
      lines.push("## Building Materials & Goods", "");
      for (const p of products) {
        const priceLabel =
          p.price !== null && p.currency
            ? `${p.currency} ${p.price.toFixed(2)}${p.unit ? ` / ${mdCell(p.unit, 30)}` : ""}`
            : "Contact seller for price";
        lines.push(`### ${mdCell(p.name, 140)}`);
        lines.push(`- URL: ${p.url}`);
        lines.push(`- Price: ${priceLabel}`);
        if (p.brand) lines.push(`- Brand: ${mdCell(p.brand, 80)}`);
        if (p.category) lines.push(`- Category: ${mdCell(p.category, 80)}`);
        if (p.location) lines.push(`- Location: ${mdCell(p.location, 140)}`);
        if (p.description) lines.push(`- Details: ${mdCell(p.description, 320)}`);
        lines.push("");
      }
    }

    if (serviceListings.length) {
      lines.push("## Construction Job Requests", "");
      for (const l of serviceListings) {
        lines.push(`### ${mdCell(l.title, 140)}`);
        lines.push(`- URL: ${l.url}`);
        if (l.location) lines.push(`- Location: ${mdCell(l.location, 140)}`);
        if (l.status) lines.push(`- Status: ${mdCell(l.status, 40)}`);
        if (l.description) lines.push(`- Details: ${mdCell(l.description, 320)}`);
        lines.push("");
      }
    }

    if (categories.length) {
      lines.push("## Active Categories", "");
      for (const c of categories) {
        lines.push(`- ${mdCell(c.name, 100)}: ${c.url}`);
      }
      lines.push("");
    }

    return new Response(lines.join("\n"), {
      headers: {
        ...cacheHeaders,
        "Content-Type": "text/markdown; charset=utf-8",
      },
    });
  }

  if (format === "xml") {
    const items: string[] = [];
    for (const s of shops) {
      const pub = safeRfcDate(s.updatedAt);
      items.push(`    <item>
      <title>${escapeXml(s.title)}</title>
      <link>${escapeXml(s.url)}</link>
      <guid isPermaLink="true">${escapeXml(s.url)}</guid>
      <category>Shop</category>
      <description>${escapeXml(s.description)}</description>${pub ? `\n      <pubDate>${escapeXml(pub)}</pubDate>` : ""}
    </item>`);
    }
    for (const p of products) {
      const pub = safeRfcDate(p.updatedAt);
      const desc =
        p.price !== null && p.currency
          ? `${p.description} (${p.currency} ${p.price.toFixed(2)})`
          : p.description;
      items.push(`    <item>
      <title>${escapeXml(p.name)}</title>
      <link>${escapeXml(p.url)}</link>
      <guid isPermaLink="true">${escapeXml(p.url)}</guid>
      <category>${escapeXml(p.category || "Building Materials")}</category>
      <description>${escapeXml(desc)}</description>${pub ? `\n      <pubDate>${escapeXml(pub)}</pubDate>` : ""}
    </item>`);
    }
    for (const l of serviceListings) {
      const pub = safeRfcDate(l.updatedAt);
      items.push(`    <item>
      <title>${escapeXml(l.title)}</title>
      <link>${escapeXml(l.url)}</link>
      <guid isPermaLink="true">${escapeXml(l.url)}</guid>
      <category>Construction Job</category>
      <description>${escapeXml(l.description)}</description>${pub ? `\n      <pubDate>${escapeXml(pub)}</pubDate>` : ""}
    </item>`);
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>FRELUX Marketplace Live Catalog</title>
    <link>${escapeXml(`${siteUrl}/marketplace/`)}</link>
    <atom:link href="${escapeXml(`${siteUrl}/marketplace-feed.xml`)}" rel="self" type="application/rss+xml" />
    <description>Active building supply shops, construction materials, and project requests on FRELUX Marketplace.</description>
    <lastBuildDate>${escapeXml(new Date(generatedAt).toUTCString())}</lastBuildDate>
${items.join("\n")}
  </channel>
</rss>`;

    return new Response(xml, {
      headers: {
        ...cacheHeaders,
        "Content-Type": "application/xml; charset=utf-8",
      },
    });
  }

  return new Response(
    JSON.stringify({
      "@context": "https://schema.org",
      siteUrl,
      generatedAt,
      sitemapUrl: `${siteUrl}/marketplace-sitemap.xml`,
      markdownFeedUrl: `${siteUrl}/marketplace-feed.md`,
      xmlFeedUrl: `${siteUrl}/marketplace-feed.xml`,
      counts: {
        shops: shops.length,
        products: products.length,
        serviceListings: serviceListings.length,
        categories: categories.length,
      },
      categories,
      shops,
      products,
      serviceListings,
    }),
    {
      headers: {
        ...cacheHeaders,
        "Content-Type": "application/json; charset=utf-8",
      },
    },
  );
}
