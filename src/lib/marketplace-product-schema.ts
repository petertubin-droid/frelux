import type { DbMarketplaceProduct } from "@/types/marketplace-products";
import { extractSupplierSpecs } from "@/types/marketplace-products";
import { SITE_URL } from "@/lib/site-config";

const CONDITION_SCHEMA: Record<string, string> = {
  new: "https://schema.org/NewCondition",
  like_new: "https://schema.org/UsedCondition",
  good: "https://schema.org/UsedCondition",
  fair: "https://schema.org/UsedCondition",
};

function normalizeOrigin(origin?: string): string {
  return String(origin || SITE_URL).trim().replace(/\/+$/, "");
}

function realImages(images: unknown): string[] {
  if (!Array.isArray(images)) return [];
  return images.filter(
    (u): u is string => typeof u === "string" && /^https?:\/\//i.test(u.trim()),
  );
}

/**
 * Product structured data for one priced material listing, or nothing.
 *
 * A listing is described as a Product only when it is real goods with a price a
 * buyer can see on the page: a material (not a shop, which is a business with
 * no single price), a price above zero and a three-letter currency. Everything
 * else in the markup comes from the listing as the seller entered it:
 *   - brand is a Brand object, and only when the seller named one;
 *   - seller is the supplier or seller name, and is left out when neither is
 *     known, rather than a placeholder name;
 *   - image is the listing's own photos; a category illustration is not a photo
 *     of the product, so a listing without photos carries no image;
 *   - availability follows the listing's status and stock.
 * No rating, review, shipping or returns detail is added: the marketplace has
 * none to state.
 */
export function marketplaceProductSchema(
  product: DbMarketplaceProduct | null | undefined,
  siteUrl?: string,
): Record<string, unknown> | undefined {
  if (!product) return undefined;
  if (product.listing_kind === "shop") return undefined;
  if (product.status === "removed" || product.admin_removed) return undefined;
  const price = Number(product.price);
  const currency = String(product.currency ?? "")
    .trim()
    .toUpperCase();
  if (!Number.isFinite(price) || price <= 0) return undefined;
  if (!/^[A-Z]{3}$/.test(currency)) return undefined;

  const origin = normalizeOrigin(siteUrl);
  const listingUrl = product.id
    ? `${origin}/marketplace/products/${encodeURIComponent(product.id)}/`
    : undefined;
  const supplier = extractSupplierSpecs(product.specs);
  const sellerName =
    supplier.supplier_name?.trim() || product.seller?.full_name?.trim() || "";
  const images = realImages(product.images);
  const inStock = product.status === "active" && product.quantity > 0;
  const itemCondition = product.condition
    ? CONDITION_SCHEMA[product.condition]
    : undefined;

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description || product.title,
    ...(listingUrl ? { url: listingUrl } : {}),
    ...(product.brand?.trim()
      ? { brand: { "@type": "Brand", name: product.brand.trim() } }
      : {}),
    ...(images.length ? { image: images } : {}),
    offers: {
      "@type": "Offer",
      ...(listingUrl ? { url: listingUrl } : {}),
      price: price.toFixed(2),
      priceCurrency: currency,
      ...(itemCondition ? { itemCondition } : {}),
      availability: inStock
        ? "https://schema.org/InStock"
        : product.status === "sold"
          ? "https://schema.org/SoldOut"
          : "https://schema.org/OutOfStock",
      ...(sellerName
        ? {
            seller: {
              "@type": "Organization",
              name: sellerName,
              ...(supplier.contact_phone
                ? { telephone: supplier.contact_phone }
                : {}),
              ...(supplier.supplier_address
                ? { address: supplier.supplier_address }
                : {}),
            },
          }
        : {}),
    },
  };
}

/**
 * LocalBusiness / HardwareStore structured data for a marketplace shop listing.
 *
 * Emits only facts stored on the listing (name, description, URL, real photos,
 * published phone number, address, opening hours, coordinates and area served).
 * Never invents prices, ratings or reviews.
 */
export function marketplaceShopSchema(
  product: DbMarketplaceProduct | null | undefined,
  siteUrl?: string,
): Record<string, unknown> | undefined {
  if (!product) return undefined;
  if (product.listing_kind !== "shop") return undefined;
  if (product.status === "removed" || product.admin_removed) return undefined;

  const origin = normalizeOrigin(siteUrl);
  const listingUrl = product.id
    ? `${origin}/marketplace/products/${encodeURIComponent(product.id)}/`
    : undefined;
  const supplier = extractSupplierSpecs(product.specs);
  const name =
    product.business_name?.trim() ||
    supplier.supplier_name?.trim() ||
    product.title?.trim();
  if (!name) return undefined;

  const images = realImages(product.images);
  const telephone =
    product.contact_phone?.trim() || supplier.contact_phone?.trim() || "";
  const streetAddress =
    product.address?.trim() || supplier.supplier_address?.trim() || "";
  const city = product.location_city?.trim() || "";
  const state = product.location_state?.trim() || "";
  const country = product.location_country?.trim() || "";
  const hasAddress = Boolean(streetAddress || city || state || country);
  const areaServed = [city, state, country].filter(Boolean).join(", ");
  const hasGeo =
    typeof product.latitude === "number" &&
    typeof product.longitude === "number" &&
    Number.isFinite(product.latitude) &&
    Number.isFinite(product.longitude);

  return {
    "@context": "https://schema.org",
    "@type": "HardwareStore",
    name,
    description: product.description?.trim() || product.title,
    ...(listingUrl ? { url: listingUrl } : {}),
    ...(images.length ? { image: images } : {}),
    ...(telephone ? { telephone } : {}),
    ...(product.opening_hours?.trim()
      ? { openingHours: product.opening_hours.trim() }
      : {}),
    ...(hasAddress
      ? {
          address: {
            "@type": "PostalAddress",
            ...(streetAddress ? { streetAddress } : {}),
            ...(city ? { addressLocality: city } : {}),
            ...(state ? { addressRegion: state } : {}),
            ...(country ? { addressCountry: country } : {}),
          },
        }
      : {}),
    ...(areaServed ? { areaServed } : {}),
    ...(hasGeo
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: product.latitude,
            longitude: product.longitude,
          },
        }
      : {}),
  };
}

/**
 * Structured data for any marketplace listing page: HardwareStore for shops,
 * Product with Offer for priced building materials and goods.
 */
export function marketplaceListingSchema(
  product: DbMarketplaceProduct | null | undefined,
  siteUrl?: string,
): Record<string, unknown> | undefined {
  if (!product) return undefined;
  if (product.listing_kind === "shop") {
    return marketplaceShopSchema(product, siteUrl);
  }
  return marketplaceProductSchema(product, siteUrl);
}
