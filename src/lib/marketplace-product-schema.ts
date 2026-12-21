import type { DbMarketplaceProduct } from "@/types/marketplace-products";
import { extractSupplierSpecs } from "@/types/marketplace-products";

/**
 * Product structured data for one marketplace listing, or nothing.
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
): Record<string, unknown> | undefined {
  if (!product) return undefined;
  if (product.listing_kind === "shop") return undefined;
  if (product.status === "removed") return undefined;
  const price = Number(product.price);
  const currency = String(product.currency ?? "")
    .trim()
    .toUpperCase();
  if (!Number.isFinite(price) || price <= 0) return undefined;
  if (!/^[A-Z]{3}$/.test(currency)) return undefined;

  const supplier = extractSupplierSpecs(product.specs);
  const sellerName =
    supplier.supplier_name?.trim() || product.seller?.full_name?.trim() || "";
  const images = (product.images ?? []).filter(
    (u) => typeof u === "string" && /^https?:\/\//.test(u),
  );
  const inStock = product.status === "active" && product.quantity > 0;

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description || product.title,
    ...(product.brand?.trim()
      ? { brand: { "@type": "Brand", name: product.brand.trim() } }
      : {}),
    ...(images.length ? { image: images } : {}),
    offers: {
      "@type": "Offer",
      price: price.toFixed(2),
      priceCurrency: currency,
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
