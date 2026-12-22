import { supabase } from "@/lib/supabase";
import { formatByCode } from "@/lib/international/currency-format";
import { buildIlikeOrFilter } from "@/lib/search-term";
import type {
  DbMarketplaceProduct,
  ListingKind,
  DbProductCategory,
  DbProductInquiry,
  ProductCondition,
} from "@/types/marketplace-products";

// ============================================================
// PRODUCT CATEGORIES
// ============================================================

export async function fetchProductCategories(): Promise<DbProductCategory[]> {
  const { data, error } = await supabase
    .from("marketplace_product_categories")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as DbProductCategory[];
}

export async function fetchProductCategoryBySlug(
  slug: string,
): Promise<DbProductCategory | null> {
  const { data, error } = await supabase
    .from("marketplace_product_categories")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .single();
  if (error) {
    if (error.code === "PGRST116") return null;
    throw error;
  }
  return data as DbProductCategory;
}

// ============================================================
// PRODUCTS CRUD
// ============================================================

export async function searchProducts(params: {
  search?: string;
  category_id?: string;
  min_price?: number;
  max_price?: number;
  condition?: ProductCondition;
  /** Filter the marketplace to materials or to shops. */
  listing_kind?: ListingKind;
  location_state?: string;
  location_country?: string;
  location_city?: string;
  delivery_available?: boolean;
  sort?: "newest" | "price_low" | "price_high" | "popular" | "featured";
  limit?: number;
  offset?: number;
}): Promise<{ products: DbMarketplaceProduct[]; total: number }> {
  const limit = params.limit ?? 24;
  const offset = params.offset ?? 0;

  let query = supabase
    .from("marketplace_products")
    .select(
      "*, category:marketplace_product_categories(id, name, slug), seller:profiles!seller_id(id, full_name, avatar_url, marketplace_id)",
      { count: "exact" },
    )
    .eq("status", "active")
    .eq("admin_removed", false)
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false });

  const productFilter = buildIlikeOrFilter(
    ["title", "description", "brand"],
    params.search ?? "",
  );
  if (productFilter) query = query.or(productFilter);
  if (params.category_id) query = query.eq("category_id", params.category_id);
  if (params.min_price !== undefined)
    query = query.gte("price", params.min_price);
  if (params.max_price !== undefined)
    query = query.lte("price", params.max_price);
  if (params.condition) query = query.eq("condition", params.condition);
  if (params.listing_kind) {
    query = query.eq("listing_kind", params.listing_kind);
  }
  if (params.location_country)
    // Stored as an ISO code; a lower-case "ng" from a link must still match.
    query = query.eq("location_country", params.location_country.toUpperCase());
  if (params.location_state)
    query = query.eq("location_state", params.location_state);
  if (params.location_city)
    query = query.ilike("location_city", `%${params.location_city}%`);
  if (params.delivery_available !== undefined)
    query = query.eq("delivery_available", params.delivery_available);

  // Sort
  if (params.sort === "price_low") {
    query = query
      .order("is_featured", { ascending: false })
      .order("price", { ascending: true });
  } else if (params.sort === "price_high") {
    query = query
      .order("is_featured", { ascending: false })
      .order("price", { ascending: false });
  } else if (params.sort === "popular") {
    query = query
      .order("is_featured", { ascending: false })
      .order("view_count", { ascending: false });
  }

  // Stable paging: without a tie-breaker, rows tied on price or view count can
  // appear on two pages at once and another page can lose a row entirely.
  query = query.order("id", { ascending: true });

  query = query.range(offset, offset + limit - 1);

  const { data, error, count } = await query;
  if (error) throw error;
  return {
    products: (data ?? []) as unknown as DbMarketplaceProduct[],
    total: count ?? 0,
  };
}

export async function fetchProduct(
  id: string,
): Promise<DbMarketplaceProduct | null> {
  const { data, error } = await supabase
    .from("marketplace_products")
    .select(
      "*, category:marketplace_product_categories(id, name, slug), seller:profiles!seller_id(id, full_name, avatar_url, marketplace_id)",
    )
    .eq("id", id)
    .single();
  if (error) {
    if (error.code === "PGRST116") return null;
    throw error;
  }
  return data as unknown as DbMarketplaceProduct;
}

/** A seller's own products, one page at a time with an exact count. */
export async function fetchMyProducts(
  userId: string,
  params: { limit?: number; offset?: number; status?: string } = {},
): Promise<{ products: DbMarketplaceProduct[]; total: number }> {
  const limit = params.limit ?? 10;
  const offset = params.offset ?? 0;
  let query = supabase
    .from("marketplace_products")
    .select("*", { count: "exact" })
    .eq("seller_id", userId);
  // The status tab filters in the query, not in the browser: filtering a page
  // after it was fetched shows a page of "no products" whenever the matches sit
  // on another page.
  if (params.status) query = query.eq("status", params.status);
  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return {
    products: (data ?? []) as DbMarketplaceProduct[],
    total: count ?? 0,
  };
}

export async function createProduct(data: {
  seller_id: string;
  title: string;
  description?: string;
  category_id?: string;
  /** A shop has no single price, so it may be left out. */
  listing_kind?: ListingKind;
  business_name?: string;
  opening_hours?: string;
  contact_phone?: string;
  address?: string;
  price?: number;
  compare_at_price?: number;
  currency?: string;
  negotiable?: boolean;
  condition?: ProductCondition;
  quantity?: number;
  unit?: string;
  images?: string[];
  primary_image_idx?: number;
  location_state?: string;
  location_country?: string;
  location_city?: string;
  location_area?: string;
  latitude?: number;
  longitude?: number;
  delivery_available?: boolean;
  delivery_fee?: number;
  pickup_available?: boolean;
  specs?: Record<string, string>;
  tags?: string[];
  brand?: string;
}): Promise<DbMarketplaceProduct> {
  const { data: result, error } = await supabase
    .from("marketplace_products")
    .insert({
      ...data,
      status: "active",
      images: data.images ?? [],
      specs: data.specs ?? {},
      tags: data.tags ?? [],
    })
    .select()
    .single();
  if (error) throw error;
  return result as DbMarketplaceProduct;
}

export async function updateProduct(
  id: string,
  updates: Partial<DbMarketplaceProduct>,
): Promise<DbMarketplaceProduct> {
  const { data, error } = await supabase
    .from("marketplace_products")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as DbMarketplaceProduct;
}

export async function deleteProduct(id: string): Promise<void> {
  const { error } = await supabase
    .from("marketplace_products")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

export async function incrementProductView(id: string): Promise<void> {
  try {
    await supabase.rpc("increment_product_view_count", { p_product_id: id });
  } catch {
    /* non-critical */
  }
}

// ============================================================
// INQUIRIES
// ============================================================

export async function createInquiry(data: {
  product_id: string;
  buyer_id: string;
  message: string;
  offered_price?: number;
  contact_phone?: string;
}): Promise<DbProductInquiry> {
  const { data: result, error } = await supabase
    .from("marketplace_product_inquiries")
    .insert({
      ...data,
      status: "pending",
    })
    .select()
    .single();
  if (error) throw error;

  // Increment inquiry count
  await supabase.rpc("increment_product_inquiry_count", {
    product_id: data.product_id,
  });

  return result as DbProductInquiry;
}

export async function fetchInquiriesForProduct(
  productId: string,
): Promise<DbProductInquiry[]> {
  const { data, error } = await supabase
    .from("marketplace_product_inquiries")
    .select("*, buyer:profiles(id, full_name, avatar_url)")
    .eq("product_id", productId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as DbProductInquiry[];
}

export async function fetchInquiriesForSeller(
  sellerId: string,
  params: { limit?: number; offset?: number } = {},
): Promise<{ inquiries: DbProductInquiry[]; total: number }> {
  const limit = params.limit ?? 10;
  const offset = params.offset ?? 0;
  // Filter through the embedded product instead of first loading every product
  // id: the old `.in("product_id", ...)` built a list that grew without bound
  // and, past a few hundred products, silently failed the whole inbox.
  const { data, error, count } = await supabase
    .from("marketplace_product_inquiries")
    .select(
      `
      *,
      product:marketplace_products!inner(id, title, price, currency, images, status),
      buyer:profiles(id, full_name, avatar_url)
    `,
      { count: "exact" },
    )
    .eq("product.seller_id", sellerId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return {
    inquiries: (data ?? []) as unknown as DbProductInquiry[],
    total: count ?? 0,
  };
}

export async function updateInquiryStatus(
  id: string,
  status: "responded" | "closed" | "spam",
): Promise<void> {
  const { error } = await supabase
    .from("marketplace_product_inquiries")
    .update({ status })
    .eq("id", id);
  if (error) throw error;
}

// ============================================================
// ADMIN SUPPLIER LISTING CREATION
// ============================================================

export interface AdminCreateSupplierListingParams {
  title: string;
  /** A shop is a business customers visit: no single price, but hours and a phone. */
  listing_kind?: ListingKind;
  business_name?: string;
  opening_hours?: string;
  address?: string;
  category_id?: string;
  category_slug?: string;
  /** Required for a material, optional for a shop. */
  price?: number;
  compare_at_price?: number;
  currency?: string;
  unit?: string;
  condition?: ProductCondition;
  quantity?: number;
  brand?: string;
  description?: string;
  // Supplier & Contact Details
  supplier_name: string;
  contact_phone: string;
  contact_whatsapp?: string;
  contact_email?: string;
  contact_person?: string;
  supplier_address?: string;
  supplier_website?: string;
  verification_level?: string;
  // Location & Fulfillment
  location_country?: string;
  location_state?: string;
  location_city?: string;
  location_area?: string;
  delivery_available?: boolean;
  delivery_fee?: number;
  delivery_terms?: string;
  pickup_available?: boolean;
  min_order_qty?: string;
  lead_time?: string;
  // Media & SEO
  images?: string[];
  is_featured?: boolean;
  seo_title?: string;
  seo_description?: string;
  seo_indexable?: boolean;
  tags?: string[];
  specs?: Record<string, string>;
}

export async function adminCreateSupplierListing(
  params: AdminCreateSupplierListingParams,
): Promise<DbMarketplaceProduct> {
  // The listing is owned by the signed-in admin. The database only accepts an
  // insert for another seller_id when is_admin() is true (products_admin_all),
  // so a non-admin session is rejected server-side, not just in this form.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.id) {
    throw new Error("Sign in with an admin account to publish a listing.");
  }
  const sellerId = user.id;

  const locationCountryInput = params.location_country?.trim().toUpperCase();
  if (!locationCountryInput || !/^[A-Z]{2}$/.test(locationCountryInput)) {
    throw new Error("Choose the country the supplier sells from.");
  }
  const currencyInput = params.currency?.trim().toUpperCase();
  if (!currencyInput || !/^[A-Z]{3}$/.test(currencyInput)) {
    throw new Error("Choose the currency the price is quoted in.");
  }
  const kind: ListingKind =
    params.listing_kind === "shop" ? "shop" : "material";
  if (kind === "shop" && !params.business_name?.trim()) {
    throw new Error("Enter the shop's name.");
  }
  if (
    kind === "material" &&
    (!Number.isFinite(params.price) || (params.price ?? 0) <= 0)
  ) {
    throw new Error("Enter a price above zero.");
  }

  // Resolve category ID if category_slug was provided
  let categoryId = params.category_id || null;
  if (!categoryId && params.category_slug) {
    try {
      const { data: cat } = await supabase
        .from("marketplace_product_categories")
        .select("id")
        .eq("slug", params.category_slug)
        .maybeSingle();
      if (cat?.id) {
        categoryId = cat.id;
      }
    } catch {
      // ignore
    }
  }

  // Build supplier specs
  const cleanPhone = params.contact_phone.trim();
  const cleanWhatsapp = (
    params.contact_whatsapp || params.contact_phone
  ).trim();
  const specs: Record<string, string> = {
    supplier_name: params.supplier_name.trim(),
    contact_phone: cleanPhone,
    contact_whatsapp: cleanWhatsapp,
    // Only an explicit admin document review is recorded as verification.
    verification_level:
      params.verification_level === "documents_reviewed"
        ? "documents_reviewed"
        : "unverified",
    ...(params.contact_email?.trim()
      ? { contact_email: params.contact_email.trim() }
      : {}),
    ...(params.contact_person?.trim()
      ? { contact_person: params.contact_person.trim() }
      : {}),
    ...(params.supplier_address?.trim()
      ? { supplier_address: params.supplier_address.trim() }
      : {}),
    ...(params.supplier_website?.trim()
      ? { supplier_website: params.supplier_website.trim() }
      : {}),
    ...(params.min_order_qty?.trim()
      ? { min_order_qty: params.min_order_qty.trim() }
      : {}),
    ...(params.lead_time?.trim() ? { lead_time: params.lead_time.trim() } : {}),
    ...(params.delivery_terms?.trim()
      ? { delivery_terms: params.delivery_terms.trim() }
      : {}),
    ...(params.specs ?? {}),
  };
  delete specs.verified_supplier;

  const images = params.images && params.images.length > 0 ? params.images : [];

  const locationCity = params.location_city?.trim() || null;
  const locationState = params.location_state?.trim() || null;
  const locationCountry = locationCountryInput;

  const seoTitle =
    params.seo_title?.trim() ||
    `${params.title} - ${params.supplier_name} | FRELUX Marketplace`;
  const seoDescription =
    params.seo_description?.trim() ||
    `${params.title} from ${params.supplier_name}${locationCity || locationState ? ` in ${locationCity || locationState}` : ""}. Listed price, supplier contact and delivery terms on FRELUX Marketplace.`;

  const { data, error } = await supabase
    .from("marketplace_products")
    .insert({
      seller_id: sellerId,
      title: params.title.trim(),
      description: params.description?.trim() || null,
      category_id: categoryId,
      listing_kind: kind,
      business_name: params.business_name?.trim() || null,
      opening_hours: params.opening_hours?.trim() || null,
      contact_phone: params.contact_phone?.trim() || null,
      address: params.address?.trim() || null,
      price: kind === "shop" ? (params.price ?? null) : params.price,
      compare_at_price: params.compare_at_price || null,
      currency: currencyInput,
      negotiable: false,
      condition: params.condition || "new",
      quantity: params.quantity ?? 1,
      unit: params.unit || "unit",
      images,
      primary_image_idx: 0,
      location_country: locationCountry,
      location_state: locationState,
      location_city: locationCity,
      location_area: params.location_area?.trim() || null,
      delivery_available: params.delivery_available ?? false,
      delivery_fee: params.delivery_fee || null,
      pickup_available: params.pickup_available ?? true,
      specs,
      tags: params.tags || [],
      brand: params.brand?.trim() || null,
      status: "active",
      is_featured: params.is_featured ?? false,
      admin_removed: false,
      seo_title: seoTitle,
      seo_description: seoDescription,
      seo_indexable: params.seo_indexable ?? true,
    })
    .select("*, category:marketplace_product_categories(id, name, slug)")
    .single();

  if (error) throw error;
  return data as unknown as DbMarketplaceProduct;
}

/**
 * The price line for a listing.
 *
 * A material always has one. A shop does not, because a business sells many
 * things at many prices, so the line says the price is on request rather than
 * showing a zero.
 */
export function listingPriceText(product: {
  price: number | null;
  currency: string;
  listing_kind?: ListingKind;
}): string {
  if (product.price === null || product.price === undefined) {
    return "Price on request";
  }
  return formatByCode(product.price, product.currency);
}
