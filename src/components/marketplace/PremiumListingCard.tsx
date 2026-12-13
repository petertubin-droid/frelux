import { Link } from "react-router-dom";
import {
  MapPin,
  ShieldCheck,
  Truck,
  Phone,
  MessageSquare,
  ArrowUpRight,
  Store,
  Tag,
} from "lucide-react";
import { listingPriceText } from "@/lib/marketplace-products";
import type { DbMarketplaceProduct } from "@/types/marketplace-products";
import {
  extractSupplierSpecs,
  isSupplierDocumentsReviewed,
  supplierDialDigits,
} from "@/types/marketplace-products";
import { formatByCode } from "@/lib/international/currency-format";
import { getCategoryFallbackIllustration } from "@/lib/marketplace-images";

interface PremiumListingCardProps {
  product: DbMarketplaceProduct;
  onQuickContact?: (product: DbMarketplaceProduct) => void;
  className?: string;
}

export default function PremiumListingCard({
  product,
  onQuickContact,
  className = "",
}: PremiumListingCardProps) {
  const specs = extractSupplierSpecs(product.specs);
  const supplierName =
    specs.supplier_name || product.seller?.full_name || "Marketplace supplier";
  const reviewed = isSupplierDocumentsReviewed(specs);
  const cleanPhone = supplierDialDigits(specs);

  const locationText = [
    product.location_area,
    product.location_city,
    product.location_state,
    product.location_country,
  ]
    .filter(Boolean)
    .join(", ");

  const hasDiscount =
    product.price !== null &&
    product.compare_at_price !== null &&
    product.compare_at_price > product.price;
  const discountPercent = hasDiscount
    ? Math.round(
        ((product.compare_at_price! - product.price!) /
          product.compare_at_price!) *
          100,
      )
    : 0;

  const imageSrc =
    product.images?.[0] ||
    getCategoryFallbackIllustration(
      product.category?.slug,
      product.brand || undefined,
    );

  const inquiryText = encodeURIComponent(
    `Hello ${supplierName}, I am contacting you from FRELUX Marketplace regarding your listing: "${product.title}" (${listingPriceText(product)} / ${product.unit || "unit"}). Is this available for delivery to my site?`,
  );
  const whatsappUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${inquiryText}`
    : null;

  return (
    <div
      className={`group relative flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-brand-purple/40 hover:shadow-xl dark:border-white/10 dark:bg-card ${className}`}
    >
      {/* Top Media Showcase */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted/40 dark:bg-muted/10">
        <Link
          to={`/marketplace/products/${product.id}/`}
          className="block h-full w-full"
          tabIndex={-1}
          aria-hidden="true"
        >
          <img
            src={imageSrc}
            alt={product.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105" decoding="async" />
        </Link>

        {/* Badges Overlay */}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5 pointer-events-none">
          {product.category?.name && (
            <span className="rounded-md bg-black/70 backdrop-blur-md px-2 py-0.5 text-[11px] font-semibold text-white">
              {product.category.name}
            </span>
          )}

          {hasDiscount && (
            <span className="rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white shadow">
              -{discountPercent}% OFF
            </span>
          )}
        </div>

        {/* Shown only when an admin recorded a document review */}
        {reviewed && (
          <div className="absolute right-3 top-3 pointer-events-none">
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/90 backdrop-blur-md px-2 py-0.5 text-[11px] font-bold text-white shadow">
              <ShieldCheck className="h-3 w-3" />
              <span>Documents reviewed</span>
            </span>
          </div>
        )}

        {/* Fulfillment banner overlay at bottom of image */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2.5 pt-6 flex items-center justify-between text-[11px] text-white">
          <span className="flex items-center gap-1 font-medium truncate max-w-[65%]">
            <Store className="h-3.5 w-3.5 text-brand-purple shrink-0" />
            <span className="truncate">{supplierName}</span>
          </span>
          {specs.min_order_qty ? (
            <span className="font-semibold text-amber-300 shrink-0">
              MOQ: {specs.min_order_qty}
            </span>
          ) : (
            <span className="text-emerald-300 font-semibold shrink-0">
              In Stock
            </span>
          )}
        </div>
      </div>

      {/* Card Content */}
      <div className="flex flex-1 flex-col p-4">
        {/* Title */}
        <Link
          to={`/marketplace/products/${product.id}/`}
          className="group/link block"
        >
          <h3 className="line-clamp-2 text-sm font-bold text-foreground transition-colors group-hover/link:text-brand-purple dark:text-primary-foreground">
            {product.title}
          </h3>
        </Link>

        {/* Location & Brand */}
        <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
          {locationText && (
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="h-3 w-3 text-red-500 shrink-0" />
              <span className="truncate">{locationText}</span>
            </span>
          )}
          {product.brand && (
            <>
              <span>•</span>
              <span className="inline-flex items-center gap-0.5 shrink-0 font-medium text-foreground">
                <Tag className="h-2.5 w-2.5 text-muted-foreground" />
                {product.brand}
              </span>
            </>
          )}
        </div>

        {/* Logistics Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
          {product.delivery_available && (
            <span className="inline-flex items-center gap-1 rounded bg-blue-500/10 px-2 py-0.5 font-medium text-blue-600 dark:text-blue-400">
              <Truck className="h-3 w-3" />
              <span>Site Delivery</span>
            </span>
          )}
          {product.pickup_available && (
            <span className="inline-flex items-center gap-1 rounded bg-purple-500/10 px-2 py-0.5 font-medium text-purple-600 dark:text-purple-400">
              <Store className="h-3 w-3" />
              <span>Depot Pickup</span>
            </span>
          )}
          {specs.min_order_qty && (
            <span className="rounded bg-muted px-2 py-0.5 font-medium text-muted-foreground">
              MOQ: {specs.min_order_qty}{" "}
              {product.unit ? `${product.unit}s` : "units"}
            </span>
          )}
          {product.listing_kind === "shop" && (
            <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              Shop
            </span>
          )}
          {specs.lead_time && (
            <span className="rounded bg-muted px-2 py-0.5 font-medium text-muted-foreground">
              {specs.lead_time}
            </span>
          )}
        </div>

        {/* A shop is a place to walk into, so its card carries the name, the
            hours and the door, not a unit price it cannot have. */}
        {product.listing_kind === "shop" ? (
          <div className="mt-4 pt-3 border-t border-border/50">
            <p className="text-sm font-bold text-foreground dark:text-primary-foreground">
              {product.business_name || product.title}
            </p>
            {product.opening_hours ? (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {product.opening_hours}
              </p>
            ) : null}
            {product.address ? (
              <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                {product.address}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="mt-4 pt-3 border-t border-border/50 flex items-baseline justify-between">
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg font-extrabold text-foreground dark:text-primary-foreground tracking-tight">
                  {listingPriceText(product)}
                </span>
                <span className="text-xs font-medium text-muted-foreground">
                  / {product.unit || "unit"}
                </span>
              </div>
              {hasDiscount && (
                <span className="text-xs text-muted-foreground line-through">
                  {formatByCode(product.compare_at_price!, product.currency)}
                </span>
              )}
            </div>

            <Link
              to={`/marketplace/products/${product.id}/`}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-brand-purple hover:underline"
            >
              <span>Details</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {/* Interactive Action Buttons */}
        {cleanPhone && whatsappUrl ? (
          <div className="mt-4 grid grid-cols-2 gap-2 pt-1">
            {/* Quick Contact / Call */}
            <button
              type="button"
              onClick={() =>
                onQuickContact
                  ? onQuickContact(product)
                  : window.open(`tel:${cleanPhone}`)
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground transition hover:border-brand-purple/50 hover:bg-muted/40 hover:text-brand-purple dark:border-white/10 dark:bg-card"
            >
              <Phone className="h-3.5 w-3.5 text-brand-purple" />
              <span>Call Depot</span>
            </button>

            {/* WhatsApp Quote */}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>WhatsApp</span>
            </a>
          </div>
        ) : (
          <Link
            to={`/marketplace/products/${product.id}`}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground transition hover:border-brand-purple/50 hover:text-brand-purple dark:border-white/10 dark:bg-card"
          >
            <MessageSquare className="h-3.5 w-3.5 text-brand-purple" />
            <span>Send an inquiry</span>
          </Link>
        )}
      </div>
    </div>
  );
}
