import { supabase } from "@/lib/supabase";
import { buildIlikeOrFilter } from "@/lib/search-term";
import { assertNotPaused } from "@/lib/trust-safety/trust-safety-client";
import type {
  DbMarketplaceListing,
  DbMarketplaceBid,
  DbMarketplaceOrder,
  DbMarketplaceMilestone,
} from "@/types/marketplace";

// ============================================================
// LISTINGS
// ============================================================

export async function fetchListings(params: {
  status?: string;
  project_type?: string;
  location_state?: string;
  location_country?: string;
  location_city?: string;
  category_id?: string;
  search?: string;
  limit?: number;
  offset?: number;
  featured_only?: boolean;
}) {
  let query = supabase
    .from("marketplace_listings")
    .select("*", { count: "exact" })
    .eq("is_active", true)
    .eq("admin_removed", false)
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false });

  if (params.status) query = query.eq("status", params.status);
  else query = query.in("status", ["open", "awarded", "in_progress"]);

  if (params.project_type)
    query = query.eq("project_type", params.project_type);
  if (params.location_country)
    query = query.eq("location_country", params.location_country);
  if (params.location_state)
    query = query.eq("location_state", params.location_state);
  if (params.location_city)
    query = query.eq("location_city", params.location_city);
  if (params.category_id) query = query.eq("category_id", params.category_id);
  if (params.featured_only) query = query.eq("is_featured", true);
  // `.or()` takes a filter expression, so the term is sanitised before it is
  // composed; a raw comma or bracket in a search box would become query syntax.
  const listingFilter = buildIlikeOrFilter(
    ["title", "description"],
    params.search ?? "",
  );
  if (listingFilter) query = query.or(listingFilter);

  // Stable paging: listings tied on featured/created order need a tie-breaker or
  // a row can repeat on page 2 while another never appears.
  query = query.order("id", { ascending: true });

  const limit = params.limit ?? 12;
  const offset = params.offset ?? 0;
  query = query.range(offset, offset + limit - 1);

  const { data, error, count } = await query;
  if (error) throw error;
  return {
    listings: (data ?? []) as DbMarketplaceListing[],
    total: count ?? 0,
  };
}

export async function fetchListing(id: string) {
  const { data, error } = await supabase
    .from("marketplace_listings")
    .select("*, client:profiles!user_id(full_name, avatar_url, marketplace_id)")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as DbMarketplaceListing & {
    client?: { full_name: string; avatar_url: string; marketplace_id: string };
  };
}

/**
 * A seller's own listings, one page at a time.
 *
 * This used to select every row the seller had ever posted, which PostgREST
 * silently caps at 1000: past that the rest simply never appeared, and no
 * screen said so. It returns an exact count now so the page control can show
 * how much there is.
 */
export async function fetchMyListings(
  userId: string,
  params: { limit?: number; offset?: number } = {},
) {
  const limit = params.limit ?? 10;
  const offset = params.offset ?? 0;
  const { data, error, count } = await supabase
    .from("marketplace_listings")
    .select("*", { count: "exact" })
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return {
    listings: (data ?? []) as DbMarketplaceListing[],
    total: count ?? 0,
  };
}

export async function createListing(data: {
  user_id: string;
  title: string;
  description?: string;
  project_type: string;
  category_id?: string;
  scope_summary?: Record<string, unknown>;
  estimate_ref?: string;
  project_ref?: string;
  budget_min?: number;
  budget_max?: number;
  currency?: string;
  location_state?: string;
  location_country?: string;
  location_city?: string;
  location_area?: string;
  urgency?: string;
  expires_at?: string;
  latitude?: number;
  longitude?: number;
}) {
  // Trust & Safety enforcement: accounts under a temporary,
  // owner-reviewable pause cannot create new listings.
  const standing = await assertNotPaused(data.user_id);
  if (!standing.ok) throw new Error(standing.error);
  const { data: result, error } = await supabase
    .from("marketplace_listings")
    .insert({
      ...data,
      status: "open",
      is_active: true,
    })
    .select()
    .single();
  if (error) throw error;
  return result as DbMarketplaceListing;
}

export async function updateListing(
  id: string,
  updates: Partial<DbMarketplaceListing>,
) {
  const { data, error } = await supabase
    .from("marketplace_listings")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as DbMarketplaceListing;
}

export const LISTING_NOT_CANCELLABLE =
  "This job is no longer open, so it cannot be cancelled.";

/**
 * Cancel a job the client posted, only while it is still open.
 *
 * A job awarded in another tab (or by an admin) must not be flipped back to
 * cancelled by a stale button, so the write is conditional on the status and
 * must return the row: no row back means it was not open any more, or
 * row-level security refused it.
 */
export async function cancelListing(id: string, reason: string) {
  const { data, error } = await supabase
    .from("marketplace_listings")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancel_reason: reason,
    })
    .eq("id", id)
    .eq("status", "open")
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error(LISTING_NOT_CANCELLABLE);
  return data as DbMarketplaceListing;
}

export async function incrementListingView(id: string) {
  try {
    await supabase.rpc("increment_view_count", { listing_id: id });
  } catch {
    /* non-critical */
  }
}

// ============================================================
// BIDS
// ============================================================

export async function fetchBidsForListing(listingId: string) {
  const { data, error } = await supabase
    .from("marketplace_bids")
    .select(
      `
      *,
      pro_profile:pro_profiles(
        id, display_name, business_name, slug,
        profile_image_url, verification_status,
        rating_avg, rating_count, project_count
      )
    `,
    )
    .eq("listing_id", listingId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as DbMarketplaceBid[];
}

export async function fetchMyBids(proProfileId: string) {
  const { data, error } = await supabase
    .from("marketplace_bids")
    .select(
      `
      *,
      listing:marketplace_listings(*)
    `,
    )
    .eq("pro_profile_id", proProfileId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as (DbMarketplaceBid & {
    listing: DbMarketplaceListing;
  })[];
}

export async function createBid(data: {
  listing_id: string;
  pro_profile_id: string;
  proposed_price: number;
  proposed_timeline_days?: number;
  cover_message: string;
  attachments?: Array<{ url: string; name: string; type: string }>;
}) {
  const { data: result, error } = await supabase
    .from("marketplace_bids")
    .insert({
      ...data,
      status: "pending",
      attachments: data.attachments ?? [],
    })
    .select()
    .single();
  if (error) throw error;
  return result as DbMarketplaceBid;
}

export async function updateBidStatus(
  bidId: string,
  status: "accepted" | "rejected" | "withdrawn",
  reason?: string,
) {
  const updates: Record<string, unknown> = { status };
  if (status === "accepted") updates.accepted_at = new Date().toISOString();
  if (status === "rejected") {
    updates.rejected_at = new Date().toISOString();
    updates.rejected_reason = reason;
  }

  const { data, error } = await supabase
    .from("marketplace_bids")
    .update(updates)
    .eq("id", bidId)
    .select()
    .single();
  if (error) throw error;
  return data as DbMarketplaceBid;
}

// ============================================================
// ORDERS
// ============================================================

export async function fetchOrder(id: string) {
  const { data, error } = await supabase
    .from("marketplace_orders")
    .select(
      `
      *,
      listing:marketplace_listings(*),
      pro_profile:pro_profiles(
        id, user_id, display_name, business_name, slug,
        profile_image_url, verification_status,
        rating_avg, project_count
      )
    `,
    )
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as unknown as DbMarketplaceOrder;
}

export async function fetchMyOrders(userId: string, role: "client" | "pro") {
  let query = supabase
    .from("marketplace_orders")
    .select(
      `
      *,
      listing:marketplace_listings(*),
      pro_profile:pro_profiles(
        id, display_name, business_name, slug,
        profile_image_url, verification_status,
        rating_avg, project_count
      )
    `,
    )
    .order("created_at", { ascending: false });

  if (role === "client") {
    query = query.eq("client_id", userId);
  } else {
    // Pro: filter by pro_profile_id where user_id matches
    const { data: profile } = await supabase
      .from("pro_profiles")
      .select("id")
      .eq("user_id", userId)
      .single();
    if (!profile) return [];
    query = query.eq("pro_profile_id", profile.id);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as DbMarketplaceOrder[];
}

/**
 * Order statuses a participant may move an order to.
 *
 * The database trigger enforces the real transition rules; this list exists so the
 * client cannot even attempt a status the UI has no meaning for, and so a typo
 * becomes a clear error instead of a row that silently keeps its old status.
 */
export const ORDER_STATUSES = [
  "pending_start",
  "in_progress",
  "client_review",
  "completed",
  "disputed",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Columns a participant may send alongside a status change. */
const ORDER_UPDATE_WHITELIST = new Set([
  "cancel_reason",
  "agreement_terms",
  "agreed_timeline_days",
]);

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  extra?: Record<string, unknown>,
) {
  if (!ORDER_STATUSES.includes(status)) {
    throw new Error(`Unknown order status: ${String(status)}`);
  }
  // Anything outside the whitelist is a column the caller has no business setting
  // here. Silently dropping it would hide the mistake, so it is refused.
  const rejected = Object.keys(extra ?? {}).filter(
    (key) => !ORDER_UPDATE_WHITELIST.has(key),
  );
  if (rejected.length > 0) {
    throw new Error(
      `These fields cannot be set with a status change: ${rejected.join(", ")}`,
    );
  }

  const updates: Record<string, unknown> = { status, ...(extra ?? {}) };
  if (status === "in_progress") updates.started_at = new Date().toISOString();
  if (status === "completed") updates.completed_at = new Date().toISOString();
  if (status === "cancelled") updates.cancelled_at = new Date().toISOString();

  const { data, error } = await supabase
    .from("marketplace_orders")
    .update(updates)
    .eq("id", orderId)
    .select()
    .single();
  if (error) throw error;
  return data as DbMarketplaceOrder;
}

export async function submitOrderReview(
  orderId: string,
  role: "client" | "pro",
  rating: number,
  review: string,
) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error("A rating must be a whole number from 1 to 5.");
  }
  const trimmed = String(review ?? "")
    .trim()
    .slice(0, 2000);
  const updates: Record<string, unknown> = {};
  // Only the caller's own side is written. A participant writing the other
  // party's review is rejected by the database trigger as well.
  if (role === "client") {
    updates.client_rating = rating;
    updates.client_review = trimmed;
    updates.client_reviewed_at = new Date().toISOString();
  } else {
    updates.pro_rating = rating;
    updates.pro_review = trimmed;
    updates.pro_reviewed_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from("marketplace_orders")
    .update(updates)
    .eq("id", orderId)
    .select()
    .single();
  if (error) throw error;
  return data as DbMarketplaceOrder;
}

// ============================================================
// MILESTONES
// ============================================================

export async function fetchMilestones(orderId: string) {
  const { data, error } = await supabase
    .from("marketplace_milestones")
    .select("*")
    .eq("order_id", orderId)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as DbMarketplaceMilestone[];
}

export async function createMilestone(data: {
  order_id: string;
  title: string;
  description?: string;
  sort_order?: number;
  expected_date?: string;
  amount?: number | null;
}) {
  const { data: result, error } = await supabase
    .from("marketplace_milestones")
    .insert({
      ...data,
      status: "pending",
      sort_order: data.sort_order ?? 0,
    })
    .select()
    .single();
  if (error) throw error;
  return result as DbMarketplaceMilestone;
}

export async function updateMilestone(
  id: string,
  updates: Partial<DbMarketplaceMilestone>,
) {
  const { data, error } = await supabase
    .from("marketplace_milestones")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as DbMarketplaceMilestone;
}

export async function approveMilestone(id: string) {
  return updateMilestone(id, {
    status: "approved",
    client_approved: true,
    client_approved_at: new Date().toISOString(),
    completed_date: new Date().toISOString().slice(0, 10),
  });
}

// ============================================================
// UPLOAD ATTACHMENTS
// ============================================================

export async function uploadBidAttachment(
  file: File,
  userId: string,
): Promise<string> {
  const ext = file.name.split(".").pop();
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage
    .from("marketplace")
    .upload(path, file, { upsert: false });
  if (error) throw error;
  const { data: url } = supabase.storage.from("marketplace").getPublicUrl(path);
  return url.publicUrl;
}

// ============================================================
// ADMIN
// ============================================================

export async function adminFetchAllListings(params: {
  status?: string;
  limit?: number;
  offset?: number;
}) {
  let query = supabase
    .from("marketplace_listings")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false });
  if (params.status) query = query.eq("status", params.status);
  const limit = params.limit ?? 20;
  const offset = params.offset ?? 0;
  query = query.range(offset, offset + limit - 1);
  const { data, error, count } = await query;
  if (error) throw error;
  return {
    listings: (data ?? []) as DbMarketplaceListing[],
    total: count ?? 0,
  };
}

export async function adminToggleListingFeatured(
  id: string,
  featured: boolean,
) {
  return updateListing(id, { is_featured: featured });
}

export async function adminRemoveListing(id: string, notes: string) {
  return updateListing(id, {
    admin_removed: true,
    admin_notes: notes,
    is_active: false,
  });
}

/** Thrown when an admin delete matched no row (already gone, or not permitted). */
export const ADMIN_DELETE_NOT_APPLIED =
  "Nothing was deleted. The item may already be gone, or your account is not allowed to delete it.";

export type AdminDeleteListingResult =
  | { deleted: true }
  /** The job has orders; deleting it would erase them, so it was hidden instead. */
  | { deleted: false; hidden: true; orderCount: number };

/**
 * Permanently delete a job listing as an admin.
 *
 * Bids, favourites, reviews and reports are removed with it (ON DELETE CASCADE).
 * Orders also cascade, so a job that already has orders is never hard-deleted:
 * it is hidden from the marketplace instead, keeping the order records intact.
 */
export async function adminDeleteListing(
  id: string,
): Promise<AdminDeleteListingResult> {
  const { count, error: countError } = await supabase
    .from("marketplace_orders")
    .select("id", { count: "exact", head: true })
    .eq("listing_id", id);
  if (countError) throw countError;
  if ((count ?? 0) > 0) {
    await adminRemoveListing(id, "Deleted by admin (kept hidden: has orders)");
    return { deleted: false, hidden: true, orderCount: count ?? 0 };
  }
  const { data, error } = await supabase
    .from("marketplace_listings")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0) throw new Error(ADMIN_DELETE_NOT_APPLIED);
  return { deleted: true };
}

/**
 * Permanently delete a materials/shop product as an admin. Inquiries,
 * favourites, reviews, reports and promotions cascade with it.
 */
export async function adminDeleteProduct(id: string): Promise<void> {
  const { data, error } = await supabase
    .from("marketplace_products")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0) throw new Error(ADMIN_DELETE_NOT_APPLIED);
}

export async function adminFetchAllOrders(params: {
  status?: string;
  limit?: number;
  offset?: number;
}) {
  let query = supabase
    .from("marketplace_orders")
    .select(
      `
      *,
      listing:marketplace_listings(*),
      pro_profile:pro_profiles(id, display_name, business_name, slug, profile_image_url)
    `,
      { count: "exact" },
    )
    .order("created_at", { ascending: false });
  if (params.status) query = query.eq("status", params.status);
  const limit = params.limit ?? 20;
  const offset = params.offset ?? 0;
  query = query.range(offset, offset + limit - 1);
  const { data, error, count } = await query;
  if (error) throw error;
  return {
    orders: (data ?? []) as unknown as DbMarketplaceOrder[],
    total: count ?? 0,
  };
}

export async function adminFetchDisputes() {
  const { data, error } = await supabase
    .from("marketplace_disputes")
    .select(
      `
      *,
      order:marketplace_orders(
        id, order_number, status,
        listing:marketplace_listings(title)
      )
    `,
    )
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function adminResolveDispute(id: string, resolution: string) {
  const { data, error } = await supabase
    .from("marketplace_disputes")
    .update({
      status: "resolved",
      admin_resolution: resolution,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}
