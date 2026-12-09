// Marketplace product types

export type ProductCondition = "new" | "like_new" | "good" | "fair";

/**
 * What the listing is. A material is goods with a price; a shop is a business a
 * customer visits, which has opening hours and a phone number but no single
 * price.
 */
export type ListingKind = "material" | "shop";
export type ProductStatus = "active" | "sold" | "paused" | "removed";

export interface DbProductCategory {
  id: string;
  slug: string;
  name: string;
  parent_id: string | null;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
  seo_title: string | null;
  seo_description: string | null;
  seo_indexable: boolean;
  created_at: string;
  updated_at: string;
}

export interface DbMarketplaceProduct {
  id: string;
  seller_id: string;
  title: string;
  description: string | null;
  category_id: string | null;
  listing_kind: ListingKind;
  business_name: string | null;
  opening_hours: string | null;
  contact_phone: string | null;
  address: string | null;
  /** Null for a shop: there is no single price for a business. */
  price: number | null;
  compare_at_price: number | null;
  currency: string;
  negotiable: boolean;
  condition: ProductCondition;
  quantity: number;
  unit: string | null;
  images: string[];
  primary_image_idx: number;
  location_state: string | null;
  location_country: string | null;
  location_city: string | null;
  location_area: string | null;
  latitude: number | null;
  longitude: number | null;
  delivery_available: boolean;
  delivery_fee: number | null;
  pickup_available: boolean;
  specs: Record<string, string>;
  tags: string[];
  brand: string | null;
  status: ProductStatus;
  is_featured: boolean;
  admin_removed: boolean;
  admin_notes: string | null;
  seo_title: string | null;
  seo_description: string | null;
  seo_indexable: boolean;
  view_count: number;
  inquiry_count: number;
  created_at: string;
  updated_at: string;
  // Joined fields
  category?: { id: string; name: string; slug: string };
  seller?: {
    id: string;
    full_name: string;
    avatar_url: string | null;
    marketplace_id: string | null;
  };
}

export interface DbProductInquiry {
  id: string;
  product_id: string;
  buyer_id: string;
  message: string;
  offered_price: number | null;
  contact_phone: string | null;
  status: "pending" | "responded" | "closed" | "spam";
  created_at: string;
  updated_at: string;
  // Joined fields
  product?: DbMarketplaceProduct;
  buyer?: { id: string; full_name: string; avatar_url: string | null };
}

export const PRODUCT_CONDITION_LABELS: Record<ProductCondition, string> = {
  new: "New",
  like_new: "Like New",
  good: "Good",
  fair: "Fair",
};

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  active: "Active",
  sold: "Sold",
  paused: "Paused",
  removed: "Removed",
};

export interface SupplierContactSpecs {
  supplier_name?: string;
  contact_phone?: string;
  contact_whatsapp?: string;
  contact_email?: string;
  contact_person?: string;
  supplier_address?: string;
  supplier_website?: string;
  verified_supplier?: string;
  verification_level?: string;
  min_order_qty?: string;
  lead_time?: string;
  delivery_terms?: string;
  payment_terms?: string;
  [key: string]: string | undefined;
}

/**
 * A supplier counts as reviewed only when an admin recorded that they checked
 * the supplier's documents. Nothing else (an admin-created listing, a featured
 * flag) is evidence of verification, so nothing else earns a badge.
 */
export function isSupplierDocumentsReviewed(
  specs: SupplierContactSpecs | null | undefined,
): boolean {
  return specs?.verification_level === "documents_reviewed";
}

/** Digits-only phone for tel:/wa.me links, or null when none was published. */
export function supplierDialDigits(
  specs: SupplierContactSpecs | null | undefined,
): string | null {
  const raw = (specs?.contact_whatsapp || specs?.contact_phone || "").trim();
  const digits = raw.replace(/[^0-9]/g, "");
  return digits.length >= 7 ? digits : null;
}

export function extractSupplierSpecs(
  specs: Record<string, string> | null | undefined,
): SupplierContactSpecs {
  if (!specs) return {};
  return {
    supplier_name: specs.supplier_name,
    contact_phone: specs.contact_phone,
    contact_whatsapp: specs.contact_whatsapp,
    contact_email: specs.contact_email,
    contact_person: specs.contact_person,
    supplier_address: specs.supplier_address,
    supplier_website: specs.supplier_website,
    verified_supplier: specs.verified_supplier,
    verification_level: specs.verification_level,
    min_order_qty: specs.min_order_qty,
    lead_time: specs.lead_time,
    delivery_terms: specs.delivery_terms,
    payment_terms: specs.payment_terms,
    ...specs,
  };
}
