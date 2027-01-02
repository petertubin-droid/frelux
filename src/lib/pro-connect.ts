import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  removeStoredFile,
  signedUrlFor,
  uploadStoredFile,
} from "@/lib/storage/files";
import type {
  DbProProfile,
  DbProCategory,
  DbProService,
  DbProLocation,
  DbProReview,
  DbProConversation,
  DbProMessage,
  DbProProfileService,
  DbProProfileLocation,
  DbProPortfolioItem,
  ProAvailability,
} from "@/types/pro-connect";
import { sendProMessagePush } from "@/lib/push-notifications";
import { normalizeProConnectSearchQuery } from "@/lib/pro-connect-search";

// =========================================================
// PRO CONNECT, Data access layer
// All functions use the Supabase client with RLS enforcement.
// No hardcoded data. No demo professionals.
// =========================================================

// -- Category / Service / Location lookups (public) --

/** Pass `{ throwOnError: true }` when an empty answer would be misread, for
 *  example as "this category doesn't exist", so a failed read can be told
 *  apart from a missing row. */
export interface LookupOptions {
  throwOnError?: boolean;
}

export async function fetchCategories(
  options: LookupOptions = {},
): Promise<DbProCategory[]> {
  try {
    if (!isSupabaseConfigured) return [];
    const { data, error } = await supabase
      .from("pro_categories")
      .select("*")
      .eq("is_active", true)
      .order("sort_order");
    if (error) {
      if (import.meta.env.DEV)
        console.error("[pro-connect] fetchCategories:", error.message);
      if (options.throwOnError) throw error;
      return [];
    }
    return (data ?? []) as DbProCategory[];
  } catch (err) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] fetchCategories:", err);
    if (options.throwOnError) throw err;
    return [];
  }
}

export async function fetchServices(
  categoryId?: string,
): Promise<DbProService[]> {
  try {
    if (!isSupabaseConfigured) return [];
    let query = supabase
      .from("pro_services")
      .select("*")
      .eq("is_active", true)
      .order("sort_order");
    if (categoryId) query = query.eq("category_id", categoryId);
    const { data, error } = await query;
    if (error) {
      if (import.meta.env.DEV)
        console.error("[pro-connect] fetchServices:", error.message);
      return [];
    }
    return data as DbProService[];
  } catch (err) {
    if (import.meta.env.DEV) console.error("[pro-connect] fetchServices:", err);
    return [];
  }
}

export async function fetchLocations(
  countryCode?: string,
  options: LookupOptions = {},
): Promise<DbProLocation[]> {
  try {
    if (!isSupabaseConfigured) return [];
    let query = supabase
      .from("pro_locations")
      .select("*")
      .eq("is_active", true);
    // Structured location filters only work where rows exist, so callers can
    // ask for one country rather than receiving a Nigeria-only list and
    // silently offering it to an international professional.
    if (countryCode) query = query.eq("country", countryCode.toUpperCase());
    const { data, error } = await query.order("state, city, sort_order");
    if (error) {
      if (import.meta.env.DEV)
        console.error("[pro-connect] fetchLocations:", error.message);
      if (options.throwOnError) throw error;
      return [];
    }
    // Guard: supabase may resolve data:null, callers expect an array.
    return (data ?? []) as DbProLocation[];
  } catch (err) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] fetchLocations:", err);
    if (options.throwOnError) throw err;
    return [];
  }
}

/** Country codes that actually have structured locations, so the picker never
 *  offers a country it cannot filter by. */
export async function fetchLocationCountries(): Promise<string[]> {
  const locations = await fetchLocations();
  return [...new Set(locations.map((l) => l.country ?? ""))]
    .filter(Boolean)
    .sort();
}

export async function fetchStates(countryCode?: string): Promise<string[]> {
  try {
    const locations = await fetchLocations(countryCode);
    return [...new Set(locations.map((l) => l.state))].sort();
  } catch (err) {
    if (import.meta.env.DEV) console.error("[pro-connect] fetchStates:", err);
    return [];
  }
}

export async function fetchCitiesByState(state: string): Promise<string[]> {
  try {
    const locations = await fetchLocations();
    return [
      ...new Set(locations.filter((l) => l.state === state).map((l) => l.city)),
    ].sort();
  } catch (err) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] fetchCitiesByState:", err);
    return [];
  }
}

// -- Profile management --

export async function getMyProProfile(
  userId: string,
  options: LookupOptions = {},
): Promise<DbProProfile | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from("pro_profiles")
    .select(
      "id, user_id, category_id, business_name, display_name, slug, country, service_area_text, bio, profile_image_url, cover_image_url, years_experience, availability, verification_status, is_profile_complete, is_listed, contact_email_public, contact_phone_public, website_url, rating_avg, rating_count, project_count, sort_order, created_at, updated_at, contact_verified_at, identity_verified_at, pro_level, pro_level_awarded_at, phone_verified, nin_verified, mobile_otp_verified, seo_title, seo_description, seo_indexable, allow_search_indexing, latitude, longitude",
    )
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    if (options.throwOnError) throw new Error(error.message);
    if (import.meta.env.DEV)
      console.error("[pro-connect] getMyProProfile:", error.message);
    return null;
  }
  return data as DbProProfile | null;
}

export async function getMyProContactPhone(): Promise<string | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.rpc("get_own_pro_contact_phone");
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] getMyProContactPhone:", error.message);
    return null;
  }
  return typeof data === "string" ? data : null;
}

export async function getProProfileBySlug(
  slug: string,
): Promise<DbProProfile | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from("pro_profiles")
    .select(
      "id, user_id, category_id, business_name, display_name, slug, country, service_area_text, bio, profile_image_url, cover_image_url, years_experience, availability, verification_status, is_profile_complete, is_listed, contact_email_public, contact_phone_public, website_url, rating_avg, rating_count, project_count, sort_order, created_at, updated_at, contact_verified_at, identity_verified_at, pro_level, pro_level_awarded_at, phone_verified, nin_verified, mobile_otp_verified, seo_title, seo_description, seo_indexable, allow_search_indexing, latitude, longitude",
    )
    .eq("slug", slug)
    .maybeSingle();
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] getProProfileBySlug:", error.message);
    return null;
  }
  return data as DbProProfile | null;
}

export async function getProProfileServices(
  profileId: string,
  options: LookupOptions = {},
): Promise<DbProProfileService[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("pro_profile_services")
    .select("*, service:pro_services(*)")
    .eq("profile_id", profileId);
  if (error) {
    if (options.throwOnError) throw new Error(error.message);
    if (import.meta.env.DEV)
      console.error("[pro-connect] getProProfileServices:", error.message);
    return [];
  }
  return data as DbProProfileService[];
}

export async function getProProfileCoverageForEdit(profileId: string): Promise<{
  ok: boolean;
  services: DbProProfileService[];
  locations: DbProProfileLocation[];
}> {
  if (!isSupabaseConfigured) return { ok: false, services: [], locations: [] };
  const [servicesResult, locationsResult] = await Promise.all([
    supabase
      .from("pro_profile_services")
      .select("*, service:pro_services(*)")
      .eq("profile_id", profileId),
    supabase
      .from("pro_profile_locations")
      .select("*, location:pro_locations(*)")
      .eq("profile_id", profileId),
  ]);
  if (servicesResult.error || locationsResult.error) {
    if (import.meta.env.DEV)
      console.error(
        "[pro-connect] getProProfileCoverageForEdit:",
        servicesResult.error?.message ?? locationsResult.error?.message,
      );
    return { ok: false, services: [], locations: [] };
  }
  return {
    ok: true,
    services: (servicesResult.data ?? []) as DbProProfileService[],
    locations: (locationsResult.data ?? []) as DbProProfileLocation[],
  };
}

export async function getProProfileLocations(
  profileId: string,
  options: LookupOptions = {},
): Promise<DbProProfileLocation[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("pro_profile_locations")
    .select("*, location:pro_locations(*)")
    .eq("profile_id", profileId);
  if (error) {
    if (options.throwOnError) throw new Error(error.message);
    if (import.meta.env.DEV)
      console.error("[pro-connect] getProProfileLocations:", error.message);
    return [];
  }
  return data as DbProProfileLocation[];
}

export async function getProPortfolio(
  profileId: string,
  options: LookupOptions = {},
): Promise<DbProPortfolioItem[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("pro_portfolio_items")
    .select("*")
    .eq("profile_id", profileId)
    .order("sort_order, created_at DESC");
  if (error) {
    if (options.throwOnError) throw new Error(error.message);
    if (import.meta.env.DEV)
      console.error("[pro-connect] getProPortfolio:", error.message);
    return [];
  }
  return data as DbProPortfolioItem[];
}

export async function getProReviews(
  professionalId: string,
  options: LookupOptions = {},
): Promise<DbProReview[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("pro_reviews")
    .select("*")
    .eq("professional_id", professionalId)
    .eq("is_hidden", false)
    .order("created_at", { ascending: false });
  if (error) {
    if (options.throwOnError) throw new Error(error.message);
    if (import.meta.env.DEV)
      console.error("[pro-connect] getProReviews:", error.message);
    return [];
  }
  return data as DbProReview[];
}

// -- Directory search with matching algorithm --

export interface DirectorySearchParams {
  country?: string;
  categoryId?: string;
  /**
   * Several category rows that mean the same trade, or the trades a search term
   * named. Rows are folded together rather than replaced, because duplicate
   * category rows each hold their own professionals.
   */
  categoryIds?: string[];
  serviceId?: string;
  state?: string;
  city?: string;
  availability?: ProAvailability;
  minRating?: number;
  verifiedOnly?: boolean;
  searchQuery?: string;
  page?: number;
  pageSize?: number;
  /**
   * Throw instead of answering "no professionals" when a read fails, for
   * callers that must tell an outage apart from a genuinely empty list.
   */
  throwOnError?: boolean;
}

export interface DirectorySearchResult {
  profiles: DbProProfile[];
  total: number;
  hasMore: boolean;
}

/**
 * Matching algorithm:
 * 1. Filter by category, service, location, availability, rating, verification
 * 2. Score by: verification status, rating, profile completeness, availability, years experience
 * 3. Sort by relevance score (not creation date)
 *
 * The scoring weights are:
 * - Verified: +100
 * - Profile complete: +50
 * - Available: +30, Busy: +10
 * - Rating: rating_avg * 20
 * - Years experience: min(years, 20) * 2
 * - Has portfolio: +15
 * - Has services defined: +10
 */
export async function searchProfessionals(
  params: DirectorySearchParams,
): Promise<DirectorySearchResult> {
  if (!isSupabaseConfigured) return { profiles: [], total: 0, hasMore: false };

  const page = params.page || 1;
  const pageSize = params.pageSize || 12;
  const offset = (page - 1) * pageSize;

  // Resolve many-to-many filters before paging so filtered pages and totals stay accurate.
  let candidateProfileIds: Set<string> | null = null;
  if (params.serviceId) {
    const { data, error } = await supabase
      .from("pro_profile_services")
      .select("profile_id")
      .eq("service_id", params.serviceId);
    if (error) {
      if (import.meta.env.DEV)
        console.error("[pro-connect] search service filter:", error.message);
      if (params.throwOnError) throw error;
      return { profiles: [], total: 0, hasMore: false };
    }
    candidateProfileIds = new Set((data ?? []).map((row) => row.profile_id));
  }

  // pro_locations is seeded with Nigerian states and LGAs only. A pro outside
  // Nigeria can still declare a country and a free-text service area, so when a
  // structured filter matches nothing we fall back to that text (scoped by the
  // country filter above) instead of returning an empty page. Structured
  // matches, when they exist, still win.
  let serviceAreaFilter: string | null = null;

  if (params.state || params.city) {
    let locationQuery = supabase.from("pro_locations").select("id");
    if (params.country)
      locationQuery = locationQuery.eq("country", params.country.toUpperCase());
    if (params.state) locationQuery = locationQuery.eq("state", params.state);
    if (params.city) locationQuery = locationQuery.eq("city", params.city);
    const { data: locations, error: locationError } = await locationQuery;
    if (locationError) {
      if (import.meta.env.DEV)
        console.error(
          "[pro-connect] search location filter:",
          locationError.message,
        );
      if (params.throwOnError) throw locationError;
      return { profiles: [], total: 0, hasMore: false };
    }
    const locationIds = (locations ?? []).map((location) => location.id);

    if (locationIds.length === 0) {
      serviceAreaFilter = params.city || params.state || null;
    } else {
      const { data: links, error: linkError } = await supabase
        .from("pro_profile_locations")
        .select("profile_id")
        .in("location_id", locationIds);
      if (linkError) {
        if (import.meta.env.DEV)
          console.error(
            "[pro-connect] search location links:",
            linkError.message,
          );
        if (params.throwOnError) throw linkError;
        return { profiles: [], total: 0, hasMore: false };
      }
      const locationProfileIds = new Set(
        (links ?? []).map((link) => link.profile_id),
      );
      if (locationProfileIds.size === 0) {
        // The location exists but no pro is linked to it yet; the free-text
        // service area is the only remaining signal.
        serviceAreaFilter = params.city || params.state || null;
      } else {
        candidateProfileIds = candidateProfileIds
          ? new Set(
              [...candidateProfileIds].filter((id) =>
                locationProfileIds.has(id),
              ),
            )
          : locationProfileIds;
      }
    }
  }
  if (candidateProfileIds?.size === 0)
    return { profiles: [], total: 0, hasMore: false };

  let query = supabase
    .from("pro_profiles")
    .select(
      "id, user_id, category_id, business_name, display_name, slug, country, service_area_text, bio, profile_image_url, cover_image_url, years_experience, availability, verification_status, is_profile_complete, is_listed, contact_email_public, contact_phone_public, website_url, rating_avg, rating_count, project_count, sort_order, created_at, updated_at, contact_verified_at, identity_verified_at, pro_level, pro_level_awarded_at, phone_verified, nin_verified, mobile_otp_verified, seo_title, seo_description, seo_indexable, allow_search_indexing, latitude, longitude",
      { count: "exact" },
    )
    .or("is_listed.eq.true,is_listed.is.null")
    .neq("verification_status", "suspended");

  if (params.country) {
    query = query.eq("country", params.country.toUpperCase());
  }
  if (candidateProfileIds) {
    query = query.in("id", [...candidateProfileIds]);
  }
  if (params.categoryId) {
    query = query.eq("category_id", params.categoryId);
  }
  if (params.categoryIds?.length) {
    query = query.in("category_id", params.categoryIds);
  }
  if (params.availability) {
    query = query.eq("availability", params.availability);
  }
  if (params.minRating) {
    query = query.gte("rating_avg", params.minRating);
  }
  if (params.verifiedOnly) {
    query = query.eq("verification_status", "verified");
  }
  const searchTerm = normalizeProConnectSearchQuery(params.searchQuery ?? "");
  if (searchTerm) {
    // "painters" is a trade, not text in anyone's bio. Restricting the OR to the
    // text columns meant a search for a trade found nothing even when that trade
    // was listed, so the trade's category rows join the same OR: a profile
    // matches if it is in the trade or if the words appear in its listing.
    const textClauses = [
      `display_name.ilike.%${searchTerm}%`,
      `business_name.ilike.%${searchTerm}%`,
      `bio.ilike.%${searchTerm}%`,
      `service_area_text.ilike.%${searchTerm}%`,
    ];
    const tradeClause = params.categoryIds?.length
      ? `category_id.in.(${params.categoryIds.join(",")})`
      : null;
    query = query.or(
      tradeClause
        ? [tradeClause, ...textClauses].join(",")
        : textClauses.join(","),
    );
  }

  if (serviceAreaFilter) {
    query = query.ilike("service_area_text", `%${serviceAreaFilter}%`);
  }

  // Order by: verified first, then rating, then profile completeness.
  // verification_rank is a generated column (verified 3 > pending 2 >
  // suspended 1 > unverified 0); ordering on verification_status text put
  // unverified above pending, because reversed alphabet is
  // verified > unverified > suspended > pending.
  query = query
    .order("verification_rank", { ascending: false })
    .order("rating_avg", { ascending: false })
    .order("is_profile_complete", { ascending: false })
    .order("years_experience", { ascending: false, nullsFirst: false })
    .order("id", { ascending: true }) // stable paging when the ranks tie
    .range(offset, offset + pageSize - 1);

  let { data, error, count } = await query;

  if (error) {
    if (import.meta.env.DEV)
      console.warn(
        "[pro-connect] searchProfessionals primary query error, retrying with resilient fallback:",
        error.message,
      );

    let fallbackQuery = supabase
      .from("pro_profiles")
      .select(
        "id, user_id, category_id, business_name, display_name, slug, country, bio, profile_image_url, cover_image_url, years_experience, availability, verification_status, is_profile_complete, is_listed, contact_email_public, contact_phone_public, website_url, rating_avg, rating_count, project_count, sort_order, created_at, updated_at, contact_verified_at, identity_verified_at, pro_level, pro_level_awarded_at, phone_verified, nin_verified, mobile_otp_verified, seo_title, seo_description, seo_indexable, allow_search_indexing",
        { count: "exact" },
      )
      .or("is_listed.eq.true,is_listed.is.null")
      .neq("verification_status", "suspended");

    if (params.country) {
      fallbackQuery = fallbackQuery.eq("country", params.country.toUpperCase());
    }
    if (candidateProfileIds) {
      fallbackQuery = fallbackQuery.in("id", [...candidateProfileIds]);
    }
    if (params.categoryId) {
      fallbackQuery = fallbackQuery.eq("category_id", params.categoryId);
    }
    if (params.categoryIds?.length) {
      fallbackQuery = fallbackQuery.in("category_id", params.categoryIds);
    }
    if (params.availability) {
      fallbackQuery = fallbackQuery.eq("availability", params.availability);
    }
    if (params.minRating) {
      fallbackQuery = fallbackQuery.gte("rating_avg", params.minRating);
    }
    if (params.verifiedOnly) {
      fallbackQuery = fallbackQuery.eq("verification_status", "verified");
    }
    if (searchTerm) {
      fallbackQuery = fallbackQuery.or(
        `display_name.ilike.%${searchTerm}%,business_name.ilike.%${searchTerm}%,bio.ilike.%${searchTerm}%`,
      );
    }
    fallbackQuery = fallbackQuery
      .order("rating_avg", { ascending: false })
      .order("is_profile_complete", { ascending: false })
      .order("created_at", { ascending: false })
      .range(offset, offset + pageSize - 1);

    const fallbackRes = await fallbackQuery;
    if (fallbackRes.error) {
      if (import.meta.env.DEV)
        console.error(
          "[pro-connect] searchProfessionals fallback error:",
          fallbackRes.error.message,
        );
      if (params.throwOnError) throw fallbackRes.error;
      return { profiles: [], total: 0, hasMore: false };
    }
    data = fallbackRes.data as unknown as typeof data;
    count = fallbackRes.count;
    error = null;
  }

  const rankWeight = (status: string | null) => {
    switch (status) {
      case "verified":
        return 3;
      case "pending":
        return 2;
      case "suspended":
        return 1;
      default:
        return 0;
    }
  };
  const profiles = ((data || []) as DbProProfile[]).sort((a, b) => {
    const rDiff =
      rankWeight(b.verification_status) - rankWeight(a.verification_status);
    if (rDiff !== 0) return rDiff;
    return (b.rating_avg || 0) - (a.rating_avg || 0);
  });
  const total = count || 0;
  return {
    profiles,
    total,
    hasMore: offset + profiles.length < total,
  };
}

// -- Profile creation / updates --

export async function createProProfile(profile: {
  display_name: string;
  slug: string;
  category_id?: string;
  business_name?: string;
  bio?: string;
  years_experience?: number;
  contact_phone?: string;
  contact_phone_public?: boolean;
  website_url?: string;
}): Promise<DbProProfile | null> {
  if (!isSupabaseConfigured) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("pro_profiles")
    .insert({
      user_id: user.id,
      display_name: profile.display_name,
      slug: profile.slug,
      category_id: profile.category_id || null,
      business_name: profile.business_name || null,
      bio: profile.bio || null,
      years_experience: profile.years_experience || null,
      contact_phone: profile.contact_phone || null,
      contact_phone_public: profile.contact_phone_public ?? false,
      website_url: profile.website_url || null,
      is_listed: true,
      is_profile_complete: true,
    })
    .select(
      "id, user_id, category_id, business_name, display_name, slug, country, service_area_text, bio, profile_image_url, cover_image_url, years_experience, availability, verification_status, is_profile_complete, is_listed, contact_email_public, contact_phone_public, website_url, rating_avg, rating_count, project_count, sort_order, created_at, updated_at, contact_verified_at, identity_verified_at, pro_level, pro_level_awarded_at, phone_verified, nin_verified, mobile_otp_verified, seo_title, seo_description, seo_indexable, allow_search_indexing, latitude, longitude",
    )
    .single();
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] createProProfile:", error.message);
    return null;
  }
  return data as DbProProfile;
}

export async function updateProProfile(
  profileId: string,
  updates: Partial<DbProProfile>,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  // Strip server-managed SEO fields; allow_search_indexing is owner-editable.
  const { seo_indexable: _ignoredIdx, ...safeUpdates } = updates;
  const { error } = await supabase
    .from("pro_profiles")
    .update(safeUpdates)
    .eq("id", profileId);
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] updateProProfile:", error.message);
    return false;
  }
  return true;
}

export async function updateProfileServices(
  profileId: string,
  serviceIds: string[],
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const requestedIds = [...new Set(serviceIds)];
  const { data: current, error: readError } = await supabase
    .from("pro_profile_services")
    .select("service_id")
    .eq("profile_id", profileId);
  if (readError) {
    if (import.meta.env.DEV)
      console.error(
        "[pro-connect] updateProfileServices read:",
        readError.message,
      );
    return false;
  }
  const currentIds = new Set((current ?? []).map((row) => row.service_id));
  const additions = requestedIds
    .filter((id) => !currentIds.has(id))
    .map((service_id) => ({ profile_id: profileId, service_id }));
  if (additions.length > 0) {
    const { error } = await supabase
      .from("pro_profile_services")
      .insert(additions);
    if (error) {
      if (import.meta.env.DEV)
        console.error(
          "[pro-connect] updateProfileServices insert:",
          error.message,
        );
      return false;
    }
  }
  const obsoleteIds = [...currentIds].filter(
    (id) => !requestedIds.includes(id),
  );
  for (const serviceId of obsoleteIds) {
    const { error } = await supabase
      .from("pro_profile_services")
      .delete()
      .eq("profile_id", profileId)
      .eq("service_id", serviceId);
    if (error) {
      if (import.meta.env.DEV)
        console.error(
          "[pro-connect] updateProfileServices delete:",
          error.message,
        );
      return false;
    }
  }
  return true;
}

export async function updateProfileLocations(
  profileId: string,
  locationIds: string[],
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const requestedIds = [...new Set(locationIds)];
  const { data: current, error: readError } = await supabase
    .from("pro_profile_locations")
    .select("location_id")
    .eq("profile_id", profileId);
  if (readError) {
    if (import.meta.env.DEV)
      console.error(
        "[pro-connect] updateProfileLocations read:",
        readError.message,
      );
    return false;
  }
  const currentIds = new Set((current ?? []).map((row) => row.location_id));
  const additions = requestedIds
    .filter((id) => !currentIds.has(id))
    .map((location_id) => ({ profile_id: profileId, location_id }));
  if (additions.length > 0) {
    const { error } = await supabase
      .from("pro_profile_locations")
      .insert(additions);
    if (error) {
      if (import.meta.env.DEV)
        console.error(
          "[pro-connect] updateProfileLocations insert:",
          error.message,
        );
      return false;
    }
  }
  const obsoleteIds = [...currentIds].filter(
    (id) => !requestedIds.includes(id),
  );
  for (const locationId of obsoleteIds) {
    const { error } = await supabase
      .from("pro_profile_locations")
      .delete()
      .eq("profile_id", profileId)
      .eq("location_id", locationId);
    if (error) {
      if (import.meta.env.DEV)
        console.error(
          "[pro-connect] updateProfileLocations delete:",
          error.message,
        );
      return false;
    }
  }
  return true;
}

// -- Portfolio --

export async function addPortfolioItem(
  profileId: string,
  item: {
    title: string;
    description?: string;
    category?: string;
    image_urls: string[];
    completed_date?: string;
  },
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase.from("pro_portfolio_items").insert({
    profile_id: profileId,
    title: item.title,
    description: item.description || null,
    category: item.category || null,
    image_urls: item.image_urls,
    completed_date: item.completed_date || null,
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] addPortfolioItem:", error.message);
    return false;
  }
  return true;
}

export async function deletePortfolioItem(itemId: string): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase
    .from("pro_portfolio_items")
    .delete()
    .eq("id", itemId);
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] deletePortfolioItem:", error.message);
    return false;
  }
  return true;
}

// -- Reviews --

export async function createReview(
  professionalId: string,
  rating: number,
  reviewText?: string,
  projectRef?: string,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  // Prevent self-review
  const { data: profile } = await supabase
    .from("pro_profiles")
    .select("user_id")
    .eq("id", professionalId)
    .maybeSingle();
  if (profile && (profile as { user_id: string }).user_id === user.id)
    return false;

  const { error } = await supabase.from("pro_reviews").insert({
    professional_id: professionalId,
    reviewer_id: user.id,
    rating,
    review_text: reviewText || null,
    project_ref: projectRef || null,
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] createReview:", error.message);
    return false;
  }
  return true;
}

export async function respondToReview(
  reviewId: string,
  response: string,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase
    .from("pro_reviews")
    .update({
      professional_response: response,
      professional_response_at: new Date().toISOString(),
    })
    .eq("id", reviewId);
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] respondToReview:", error.message);
    return false;
  }
  return true;
}

// -- Messaging --

export async function getOrCreateConversation(
  professionalId: string,
  projectRef?: string,
  projectContext?: Record<string, unknown>,
): Promise<DbProConversation | null> {
  if (!isSupabaseConfigured) return null;
  let currentUser = (await supabase.auth.getUser()).data.user;
  if (!currentUser) {
    const { data: sessionData } = await supabase.auth.getSession();
    currentUser = sessionData.session?.user || null;
  }
  if (!currentUser) return null;

  const findExisting = async (): Promise<DbProConversation | null> => {
    try {
      let query = supabase
        .from("pro_conversations")
        .select(
          `
          id, customer_id, professional_id, project_ref, project_context, status, last_message_at, created_at, updated_at,
          professional:pro_profiles(id, user_id, category_id, business_name, display_name, slug, profile_image_url)
        `,
        )
        .eq("customer_id", currentUser.id)
        .eq("professional_id", professionalId);

      if (projectRef) {
        query = query.eq("project_ref", projectRef);
      } else {
        query = query.is("project_ref", null);
      }

      const { data, error } = await query.maybeSingle();
      if (!error && data) return data as unknown as DbProConversation;

      // Fallback query without relational join if join fails
      let fallbackQuery = supabase
        .from("pro_conversations")
        .select("*")
        .eq("customer_id", currentUser.id)
        .eq("professional_id", professionalId);
      if (projectRef) {
        fallbackQuery = fallbackQuery.eq("project_ref", projectRef);
      } else {
        fallbackQuery = fallbackQuery.is("project_ref", null);
      }
      const { data: fallbackData } = await fallbackQuery.maybeSingle();
      if (fallbackData) return fallbackData as unknown as DbProConversation;
    } catch (err) {
      if (import.meta.env.DEV)
        console.error("[pro-connect] findExisting error:", err);
    }
    return null;
  };

  const existing = await findExisting();
  if (existing) return existing;

  const insertPayload = {
    professional_id: professionalId,
    customer_id: currentUser.id,
    project_ref: projectRef || null,
    project_context: projectContext || null,
    status: "active",
  };

  // Create new conversation
  const { data, error } = await supabase
    .from("pro_conversations")
    .insert(insertPayload)
    .select(
      `
      id, customer_id, professional_id, project_ref, project_context, status, last_message_at, created_at, updated_at,
      professional:pro_profiles(id, user_id, category_id, business_name, display_name, slug, profile_image_url)
    `,
    )
    .single();

  if (!error && data) {
    return data as unknown as DbProConversation;
  }

  // If duplicate constraint (23505) or unique violation, return the existing conversation
  if (
    error &&
    (error.code === "23505" ||
      error.message?.toLowerCase().includes("unique") ||
      error.message?.toLowerCase().includes("duplicate"))
  ) {
    const recovered = await findExisting();
    if (recovered) return recovered;
  }

  // If joined select failed, attempt simple insert
  try {
    const { data: simpleData, error: simpleError } = await supabase
      .from("pro_conversations")
      .insert(insertPayload)
      .select("*")
      .single();
    if (!simpleError && simpleData) {
      return simpleData as unknown as DbProConversation;
    }
  } catch {
    /* ignore and recover */
  }

  const finalCheck = await findExisting();
  if (finalCheck) return finalCheck;

  if (import.meta.env.DEV && error) {
    console.error("[pro-connect] getOrCreateConversation:", error.message);
  }
  return null;
}

/**
 * One conversation by id, for the case the list cannot answer: a link followed
 * before the list has loaded, or a conversation created a moment ago that the
 * list query has not caught up with. Reading it directly means the thread opens
 * instead of the page sitting empty.
 */
export async function getConversationById(
  conversationId: string,
): Promise<DbProConversation | null> {
  if (!isSupabaseConfigured) return null;
  try {
    const { data: rows, error: listError } = await supabase.rpc(
      "get_my_pro_conversations",
    );
    if (!listError && Array.isArray(rows)) {
      const row = (
        rows as Array<{
          conversation: DbProConversation;
          other_party: DbProConversation["other_party"];
          last_message_body: string | null;
          unread_count: number | string;
        }>
      ).find((item) => item.conversation?.id === conversationId);
      if (row) {
        return {
          ...row.conversation,
          other_party: row.other_party,
          last_message: row.last_message_body || undefined,
          unread_count: Number(row.unread_count) || 0,
        };
      }
    }
  } catch {
    /* fallback to direct table query */
  }

  // Direct table query fallback with participant RLS
  try {
    const { data: row, error } = await supabase
      .from("pro_conversations")
      .select(
        `
        *,
        professional:pro_profiles(id, user_id, category_id, business_name, display_name, slug, profile_image_url)
      `,
      )
      .eq("id", conversationId)
      .maybeSingle();

    if (!error && row) {
      const conv = row as unknown as DbProConversation;
      if (!conv.other_party && conv.professional) {
        conv.other_party = {
          id: conv.professional.id,
          user_id: conv.professional.user_id,
          display_name:
            conv.professional.display_name ||
            conv.professional.business_name ||
            "Professional",
          business_name: conv.professional.business_name,
          avatar_url: conv.professional.profile_image_url,
          slug: conv.professional.slug,
          is_pro: true,
        };
      }
      return conv;
    }
  } catch (err) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] getConversationById fallback:", err);
  }

  return null;
}

/** With `{ throwOnError: true }` it throws when neither the RPC nor the table
 *  fallback can be read, so an outage is not shown as an empty inbox. */
export async function getMyConversations(
  options: LookupOptions = {},
): Promise<DbProConversation[]> {
  if (!isSupabaseConfigured) return [];
  let lastError: unknown = null;
  try {
    const { data, error } = await supabase.rpc("get_my_pro_conversations");
    if (!error && Array.isArray(data)) {
      return (
        (data || []) as Array<{
          conversation: DbProConversation;
          other_party: DbProConversation["other_party"];
          last_message_body: string | null;
          unread_count: number | string;
        }>
      ).map((row) => ({
        ...row.conversation,
        other_party: row.other_party,
        last_message: row.last_message_body || undefined,
        unread_count: Number(row.unread_count) || 0,
      }));
    }
    lastError = error ?? new Error("get_my_pro_conversations returned no rows");
  } catch (err) {
    lastError = err;
    if (import.meta.env.DEV)
      console.error("[pro-connect] getMyConversations RPC error:", err);
  }

  // Direct table query fallback
  try {
    const { data: rows, error } = await supabase
      .from("pro_conversations")
      .select(
        `
        *,
        professional:pro_profiles(id, user_id, category_id, business_name, display_name, slug, profile_image_url)
      `,
      )
      .order("last_message_at", { ascending: false, nullsFirst: false });

    if (!error && Array.isArray(rows)) {
      return rows.map((r) => {
        const conv = r as unknown as DbProConversation;
        if (!conv.other_party && conv.professional) {
          conv.other_party = {
            id: conv.professional.id,
            user_id: conv.professional.user_id,
            display_name:
              conv.professional.display_name ||
              conv.professional.business_name ||
              "Professional",
            business_name: conv.professional.business_name,
            avatar_url: conv.professional.profile_image_url,
            slug: conv.professional.slug,
            is_pro: true,
          };
        }
        return conv;
      });
    }
    lastError = error ?? lastError;
  } catch (err) {
    lastError = err;
    if (import.meta.env.DEV)
      console.error("[pro-connect] getMyConversations fallback error:", err);
  }

  if (options.throwOnError) {
    throw lastError instanceof Error
      ? lastError
      : new Error("Conversations could not be loaded");
  }
  return [];
}

/**
 * The published contact email for a listed professional, or null.
 *
 * Deliberately not escrow-gated like the phone number: this is the address the
 * professional opted to publish (contact_email_public) and the one channel that
 * still reaches them when they are not signed in to answer a platform message.
 * The address lives on profiles, which a visitor cannot read, so the RPC is the
 * only door.
 */
export async function getProPublicEmail(slug: string): Promise<string | null> {
  if (!isSupabaseConfigured || !slug) return null;
  const { data, error } = await supabase.rpc("get_pro_public_email", {
    p_slug: slug,
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] get_pro_public_email:", error.message);
    return null;
  }
  return typeof data === "string" && data.includes("@") ? data : null;
}

export async function getMessages(
  conversationId: string,
): Promise<DbProMessage[]> {
  const result = await getMessagesChecked(conversationId);
  return result.ok ? result.messages : [];
}

/**
 * Same read as getMessages, but it says whether the read worked. An empty list
 * and a failed read look identical to getMessages, and that difference is what
 * let a blank thread replace a message the sender had just seen appear: the
 * caller must be able to tell "no messages" from "could not load".
 */
export async function getMessagesChecked(
  conversationId: string,
): Promise<
  { ok: true; messages: DbProMessage[] } | { ok: false; messages: [] }
> {
  if (!isSupabaseConfigured) return { ok: false, messages: [] };
  const { data, error } = await supabase
    .from("pro_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] getMessages:", error.message);
    return { ok: false, messages: [] };
  }
  return { ok: true, messages: (data ?? []) as DbProMessage[] };
}

export async function sendMessage(
  conversationId: string,
  body: string,
  attachmentUrl?: string,
): Promise<
  | {
      id: string;
      body: string;
      sender_id: string;
      conversation_id: string;
      created_at: string;
    }
  | {
      error: string;
      code?: string;
      requiredCredits?: number;
      currentBalance?: number;
    }
  | null
  | false
> {
  if (!isSupabaseConfigured) return false;
  let user = (await supabase.auth.getUser()).data.user;
  if (!user) {
    const session = (await supabase.auth.getSession()).data.session;
    user = session?.user || null;
  }
  if (!user) return false;

  const idempotencyKey =
    globalThis.crypto?.randomUUID?.() ||
    `msg_${Date.now()}_${Math.random().toString(36).slice(2, 14)}`;

  let rpcFailed = false;
  try {
    const { data, error } = await supabase.rpc(
      "send_pro_message_with_credits",
      {
        p_conversation_id: conversationId,
        p_body: body.trim(),
        p_attachment_url: attachmentUrl || null,
        p_idempotency_key: idempotencyKey,
      },
    );

    if (!error && data) {
      const result = data as {
        success?: boolean;
        code?: string;
        error?: string;
        required_credits?: number;
        current_balance?: number;
        message?: {
          id: string;
          body: string;
          sender_id: string;
          conversation_id: string;
          created_at: string;
        };
      };

      if (result.success && result.message) {
        sendPushNotification(conversationId, result.message.id).catch(() => {});
        return result.message;
      }

      if (
        result.code === "INSUFFICIENT_CREDITS" ||
        result.code === "CREDIT_SPEND_FAILED"
      ) {
        const message =
          result.code === "INSUFFICIENT_CREDITS"
            ? `Not enough FRELUX Credits. Sending costs ${result.required_credits ?? 5} credits${result.current_balance == null ? "." : `; you have ${result.current_balance}.`}`
            : result.error || "Could not charge credits for message.";
        return {
          error: message,
          code: result.code,
          requiredCredits: result.required_credits,
          currentBalance: result.current_balance,
        };
      }

      if (result.error) {
        return { error: result.error, code: result.code };
      }
    } else if (error) {
      rpcFailed = true;
      if (import.meta.env.DEV)
        console.warn(
          "[pro-connect] send_pro_message_with_credits error, attempting direct insert fallback:",
          error.message,
        );
    }
  } catch (err) {
    rpcFailed = true;
    if (import.meta.env.DEV)
      console.warn(
        "[pro-connect] send_pro_message_with_credits exception:",
        err,
      );
  }

  // Fallback: direct table insert to ensure delivery is never blocked by RPC unavailability
  if (rpcFailed) {
    try {
      const { data: directMsg, error: directError } = await supabase
        .from("pro_messages")
        .insert({
          conversation_id: conversationId,
          sender_id: user.id,
          body: body.trim(),
          attachment_url: attachmentUrl || null,
          client_request_id: idempotencyKey,
        })
        .select("id, body, sender_id, conversation_id, created_at")
        .single();

      if (!directError && directMsg) {
        await supabase
          .from("pro_conversations")
          .update({
            last_message_at: directMsg.created_at,
            updated_at: new Date().toISOString(),
          })
          .eq("id", conversationId);

        sendPushNotification(conversationId, directMsg.id).catch(() => {});
        return directMsg;
      }
      if (directError) {
        if (import.meta.env.DEV)
          console.error(
            "[pro-connect] direct insert fallback error:",
            directError.message,
          );
      }
    } catch (fallbackErr) {
      if (import.meta.env.DEV)
        console.error("[pro-connect] direct insert exception:", fallbackErr);
    }
  }

  return {
    error: "Message could not be sent. Please try again.",
    code: "SEND_FAILED",
  };
}

async function sendPushNotification(conversationId: string, messageId: string) {
  try {
    await sendProMessagePush(conversationId, messageId);
  } catch {
    /* push is best-effort */
  }
}

export async function markMessagesRead(
  conversationId: string,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { error } = await supabase
    .from("pro_messages")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .neq("sender_id", user.id)
    .eq("is_read", false);
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] markMessagesRead:", error.message);
    return false;
  }
  return true;
}

/** With `{ throwOnError: true }` a failed read throws instead of reporting 0
 *  unread messages. */
export async function getUnreadCount(
  options: LookupOptions = {},
): Promise<number> {
  if (!isSupabaseConfigured) return 0;
  const fail = (error: unknown): number => {
    if (import.meta.env.DEV)
      console.error("[pro-connect] getUnreadCount:", error);
    if (options.throwOnError) {
      throw error instanceof Error
        ? error
        : new Error("Unread messages could not be counted");
    }
    return 0;
  };
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return 0;

    // Get conversation IDs where user is a participant
    const { data: asCustomer, error: customerError } = await supabase
      .from("pro_conversations")
      .select("id")
      .eq("customer_id", user.id);
    if (customerError) return fail(customerError);

    const { data: proProfile, error: profileError } = await supabase
      .from("pro_profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (profileError) return fail(profileError);

    let proConvIds: { id: string }[] = [];
    if (proProfile) {
      const { data: proConvos, error: proError } = await supabase
        .from("pro_conversations")
        .select("id")
        .eq("professional_id", (proProfile as { id: string }).id);
      if (proError) return fail(proError);
      proConvIds = proConvos || [];
    }

    const allConvIds = [...(asCustomer || []), ...proConvIds].map(
      (c) => (c as { id: string }).id,
    );
    if (allConvIds.length === 0) return 0;

    const { count, error: countError } = await supabase
      .from("pro_messages")
      .select("*", { count: "exact", head: true })
      .in("conversation_id", allConvIds)
      .neq("sender_id", user.id)
      .eq("is_read", false);
    if (countError) return fail(countError);

    return count || 0;
  } catch (err) {
    return fail(err);
  }
}

// -- Reports --

export async function createReport(report: {
  report_type: "profile" | "review" | "message" | "portfolio";
  target_id: string;
  reason: string;
  description?: string;
}): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { error } = await supabase.from("pro_reports").insert({
    reporter_id: user.id,
    report_type: report.report_type,
    target_id: report.target_id,
    reason: report.reason,
    description: report.description || null,
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] createReport:", error.message);
    return false;
  }
  return true;
}

// -- Calculator-to-Professional CTA mapping --

export function getCategoryFromCalculator(
  calculatorType: string,
): string | null {
  const mapping: Record<string, string> = {
    paint: "painters",
    painting: "painters",
    tile: "tilers",
    tiling: "tilers",
    screeding: "wall-screeders",
    pop: "pop-installers",
    pop_ceiling: "pop-installers",
    finish: "building-contractors",
    tyrolene: "building-contractors",
    contractor: "building-contractors",
  };
  return mapping[calculatorType] || null;
}

// -- Slug generation --

export function generateProSlug(
  name: string,
  existingSlugs?: string[],
): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!existingSlugs || !existingSlugs.includes(base)) return base;
  let i = 2;
  while (existingSlugs.includes(`${base}-${i}`)) i++;
  return `${base}-${i}`;
}

export async function isSlugAvailable(slug: string): Promise<boolean> {
  if (!isSupabaseConfigured) return true;
  const { data, error } = await supabase
    .from("pro_profiles")
    .select("slug")
    .eq("slug", slug)
    .maybeSingle();
  if (error) return true;
  return !data;
}

// =========================================================
// PHASE 26: Verification System API
// =========================================================

import type {
  DbProVerificationRequest,
  DbProVerificationDocument,
  DbProCredential,
  DbProCredentialEvent,
  DbProCredentialPublic,
  DbCredentialVerificationSource,
  CredentialVerificationStatus,
  DbProSettings,
  VerificationRequestType,
  AccountType,
} from "@/types/pro-connect";
import { DbProVerificationLog } from "@/types/pro-connect";
import { canTransition } from "@/lib/credential-status";

// -- Account Type --

export async function getAccountType(userId: string): Promise<AccountType> {
  if (!isSupabaseConfigured) return "client";
  const { data } = await supabase
    .from("profiles")
    .select("account_type")
    .eq("id", userId)
    .maybeSingle();
  return (data as { account_type?: AccountType })?.account_type || "client";
}

export async function upgradeToProWorker(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { error } = await supabase.rpc("upgrade_account_type", {
    target_user: user.id,
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] upgradeToProWorker:", error.message);
    return false;
  }
  return true;
}

export async function updateAccountType(
  userId: string,
  accountType: AccountType,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase
    .from("profiles")
    .update({ account_type: accountType })
    .eq("id", userId);
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] updateAccountType:", error.message);
    return false;
  }
  return true;
}

// -- Verification Settings (public) --

export async function fetchProSettings(): Promise<DbProSettings | null> {
  try {
    if (!isSupabaseConfigured) return null;
    const { data, error } = await supabase
      .from("pro_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (error) {
      if (import.meta.env.DEV)
        console.error("[pro-connect] fetchProSettings:", error.message);
      return null;
    }
    return data as DbProSettings;
  } catch (err) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] fetchProSettings:", err);
    return null;
  }
}

export async function updateProSettings(
  updates: Partial<DbProSettings>,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase
    .from("pro_settings")
    .update(updates)
    .eq("id", 1);
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] updateProSettings:", error.message);
    return false;
  }
  return true;
}

// -- Verification Requests --

export async function createVerificationRequest(
  profileId: string,
  request: {
    request_type: VerificationRequestType;
    professional_name?: string;
    business_name?: string;
    category_id?: string;
    service_locations?: string[];
    years_experience?: number;
    identity_document_type?: string;
    identity_document_number?: string;
  },
): Promise<DbProVerificationRequest | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from("pro_verification_requests")
    .insert({
      profile_id: profileId,
      request_type: request.request_type,
      professional_name: request.professional_name || null,
      business_name: request.business_name || null,
      category_id: request.category_id || null,
      service_locations: request.service_locations || null,
      years_experience: request.years_experience || null,
      identity_document_type: request.identity_document_type || null,
      identity_document_number: request.identity_document_number || null,
    })
    .select("*")
    .single();
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] createVerificationRequest:", error.message);
    return null;
  }

  return data as DbProVerificationRequest;
}

export async function getMyVerificationRequests(
  profileId: string,
  options: LookupOptions = {},
): Promise<DbProVerificationRequest[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("pro_verification_requests")
    .select("*")
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false });
  if (error) {
    if (options.throwOnError) throw new Error(error.message);
    if (import.meta.env.DEV)
      console.error("[pro-connect] getMyVerificationRequests:", error.message);
    return [];
  }
  return data as DbProVerificationRequest[];
}

export async function getAllVerificationRequests(
  status?: string,
): Promise<DbProVerificationRequest[]> {
  if (!isSupabaseConfigured) return [];
  let query = supabase
    .from("pro_verification_requests")
    .select(
      "*, profile:pro_profiles(display_name, slug, business_name, category_id)",
    )
    .order("created_at", { ascending: false });
  if (status) query = query.eq("status", status);
  const { data, error } = await query;
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] getAllVerificationRequests:", error.message);
    return [];
  }
  return data as unknown as DbProVerificationRequest[];
}

export async function withdrawVerificationRequest(
  requestId: string,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { data, error } = await supabase.rpc(
    "withdraw_own_verification_request",
    {
      p_request_id: requestId,
      p_user_id: user.id,
    },
  );
  if (error) {
    if (import.meta.env.DEV)
      console.error(
        "[pro-connect] withdrawVerificationRequest:",
        error.message,
      );
    return false;
  }
  return data === true;
}

// -- Admin verification actions (via RPC functions) --

export async function adminApproveVerification(
  profileId: string,
  requestId: string,
  notes?: string,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase.rpc("approve_verification", {
    profile_uuid: profileId,
    request_uuid: requestId,
    admin_notes: notes || null,
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] adminApproveVerification:", error.message);
    return false;
  }
  return true;
}

export async function adminRejectVerification(
  profileId: string,
  requestId: string,
  reason?: string,
  notes?: string,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase.rpc("reject_verification", {
    profile_uuid: profileId,
    request_uuid: requestId,
    rejection_reason: reason || null,
    admin_notes: notes || null,
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] adminRejectVerification:", error.message);
    return false;
  }
  return true;
}

export async function adminRequestMoreInfo(
  profileId: string,
  requestId: string,
  infoRequest: string,
  notes?: string,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase.rpc("request_more_info_verification", {
    profile_uuid: profileId,
    request_uuid: requestId,
    info_request: infoRequest,
    admin_notes: notes || null,
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] adminRequestMoreInfo:", error.message);
    return false;
  }
  return true;
}

export async function adminSuspendVerification(
  profileId: string,
  reason?: string,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase.rpc("suspend_verification", {
    profile_uuid: profileId,
    reason: reason || null,
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] adminSuspendVerification:", error.message);
    return false;
  }
  return true;
}

export async function adminReinstateVerification(
  profileId: string,
  notes?: string,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase.rpc("reinstate_verification", {
    profile_uuid: profileId,
    admin_notes: notes || null,
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] adminReinstateVerification:", error.message);
    return false;
  }
  return true;
}

export async function adminAwardProLevel(profileId: string): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase.rpc("award_pro_level", {
    profile_uuid: profileId,
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] adminAwardProLevel:", error.message);
    return false;
  }
  return true;
}

export async function adminRevokeProLevel(profileId: string): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase.rpc("revoke_pro_level", {
    profile_uuid: profileId,
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] adminRevokeProLevel:", error.message);
    return false;
  }
  return true;
}

export async function checkProLevelEligibility(
  profileId: string,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { data, error } = await supabase.rpc("check_pro_level_eligibility", {
    profile_uuid: profileId,
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] checkProLevelEligibility:", error.message);
    return false;
  }
  return data as boolean;
}

// -- Verification Logs --

export async function getVerificationLogs(
  profileId: string,
): Promise<DbProVerificationLog[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("pro_verification_logs")
    .select("*")
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] getVerificationLogs:", error.message);
    return [];
  }
  return data as DbProVerificationLog[];
}

// -- Credentials (regulated professions) --

export async function getCredentials(
  profileId: string,
): Promise<DbProCredential[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("pro_credentials")
    .select("*")
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] getCredentials:", error.message);
    return [];
  }
  return data as DbProCredential[];
}

export async function getPublicCredentials(
  profileId: string,
): Promise<DbProCredentialPublic[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("pro_credentials_public")
    .select("*")
    .eq("profile_id", profileId);
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] getPublicCredentials:", error.message);
    return [];
  }
  return data as DbProCredentialPublic[];
}

/**
 * Phase 2 guided submission: a worker submits a credential
 * for review. The status transition is guarded in the database
 * (migration 20261025100000); verification outcomes are never
 * worker-supplied.
 */
export interface CredentialSubmission {
  professional_body: string;
  registration_number: string;
  credential_type: string;
  credential_class?: string;
  country_code?: string;
  subnational_scope?: string;
  registry_identifier?: string;
  issued_at?: string;
  expires_at?: string;
  evidence_type?: "document_upload" | "registry_record" | "third_party_api";
  document_path?: string;
  insurance_provider?: string;
  insurance_policy_number?: string;
  insurance_expiry?: string;
  safety_training_type?: string;
  safety_training_expiry?: string;
}

// -- Reviewer console support (Phase 2) --

/**
 * All credentials awaiting review, plus any other status for the
 * reviewer's filter. Returns profile names for context. Admin RLS
 * sees all rows; non-admin callers get an empty queue (fail closed).
 */
export async function adminListCredentialsForReview(
  statuses?: CredentialVerificationStatus[],
): Promise<
  Array<
    DbProCredential & {
      profile_display_name: string | null;
      profile_slug: string | null;
    }
  >
> {
  if (!isSupabaseConfigured) return [];
  const { data: profileRows, error: profileError } = await supabase
    .from("pro_profiles")
    .select("id, display_name, slug");
  if (profileError || !profileRows) return [];
  const names = new Map(
    (profileRows as { id: string; display_name: string; slug: string }[]).map(
      (p) => [p.id, { display_name: p.display_name, slug: p.slug }],
    ),
  );
  let query = supabase.from("pro_credentials").select("*");
  if (statuses && statuses.length > 0)
    query = query.in("verification_status", statuses);
  const { data, error } = await query.order("updated_at", { ascending: true });
  if (error || !data) return [];
  return (data as DbProCredential[]).map((c) => ({
    ...c,
    profile_display_name: names.get(c.profile_id)?.display_name ?? null,
    profile_slug: names.get(c.profile_id)?.slug ?? null,
  }));
}

export async function addCredential(
  profileId: string,
  credential: CredentialSubmission,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase.from("pro_credentials").insert({
    profile_id: profileId,
    professional_body: credential.professional_body,
    registration_number: credential.registration_number,
    credential_type: credential.credential_type,
    credential_class: credential.credential_class ?? null,
    country_code: credential.country_code ?? null,
    subnational_scope: credential.subnational_scope ?? null,
    registry_identifier: credential.registry_identifier ?? null,
    issued_at: credential.issued_at ?? null,
    expires_at: credential.expires_at || null,
    evidence_type: credential.evidence_type ?? "document_upload",
    document_path: credential.document_path || null,
    insurance_provider: credential.insurance_provider ?? null,
    insurance_policy_number: credential.insurance_policy_number ?? null,
    insurance_expiry: credential.insurance_expiry ?? null,
    safety_training_type: credential.safety_training_type ?? null,
    safety_training_expiry: credential.safety_training_expiry ?? null,
    verification_status: "submitted",
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] addCredential:", error.message);
    return false;
  }
  return true;
}

/** Worker correction: update own credential content and
 * resubmit it for review. Only allowed while the credential
 * is back with the worker (submitted or rejected). */
export async function resubmitCredential(
  credentialId: string,
  updates: Partial<CredentialSubmission>,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { data: current } = await supabase
    .from("pro_credentials")
    .select("verification_status")
    .eq("id", credentialId)
    .maybeSingle();
  const status = current?.verification_status as
    CredentialVerificationStatus | undefined;
  if (!status || !canTransition(status, "submitted", "worker")) {
    return false;
  }
  const { error } = await supabase
    .from("pro_credentials")
    .update({
      ...updates,
      verification_status: "submitted",
    })
    .eq("id", credentialId);
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] resubmitCredential:", error.message);
    return false;
  }
  return true;
}

/** Append-only audit trail for one credential (owner/admin). */
export async function getCredentialEvents(
  credentialId: string,
): Promise<DbProCredentialEvent[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("pro_credential_events")
    .select("*")
    .eq("credential_id", credentialId)
    .order("occurred_at", { ascending: true });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] getCredentialEvents:", error.message);
    return [];
  }
  return data as DbProCredentialEvent[];
}

/** Jurisdiction verification sources visible to signed-in
 * users (configuration only; no secrets). */
export async function getVerificationSources(
  countryCode: string,
): Promise<DbCredentialVerificationSource[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("credential_verification_sources")
    .select("*")
    .eq("country_code", countryCode.toUpperCase())
    .eq("is_active", true);
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] getVerificationSources:", error.message);
    return [];
  }
  return data as DbCredentialVerificationSource[];
}

/** Record a verification attempt without changing the
 * decision (registry unreachable, lookup inconclusive). */
export async function recordVerificationAttempt(
  credentialId: string,
  outcome: {
    method: "registry_lookup" | "manual_review";
    result: "match" | "mismatch" | "not_found" | "error" | "inconclusive";
    reason?: string;
    metadata?: Record<string, unknown>;
  },
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const { error } = await supabase.from("pro_credential_events").insert({
    credential_id: credentialId,
    event_type: "verification_attempt",
    actor_role: "admin",
    reason: outcome.reason ?? null,
    metadata: {
      ...(outcome.metadata ?? {}),
      method: outcome.method,
      result: outcome.result,
    },
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] recordVerificationAttempt:", error.message);
    return false;
  }
  return true;
}

async function adminTransitionCredential(
  credentialId: string,
  to: CredentialVerificationStatus,
  fields: {
    verification_method?: "registry_lookup" | "manual_review";
    verification_result?:
      "match" | "mismatch" | "not_found" | "error" | "inconclusive";
    reason?: string;
    metadata?: Record<string, unknown>;
  },
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { data: current } = await supabase
    .from("pro_credentials")
    .select("verification_status")
    .eq("id", credentialId)
    .maybeSingle();
  const status = current?.verification_status as
    CredentialVerificationStatus | undefined;
  if (!status || !canTransition(status, to, "admin")) {
    return false;
  }
  const patch: Record<string, unknown> = {
    verification_status: to,
    verified_by: user.id,
    verified_at: new Date().toISOString(),
  };
  if (fields.verification_method)
    patch.verification_method = fields.verification_method;
  if (fields.verification_result)
    patch.verification_result = fields.verification_result;
  const { error } = await supabase
    .from("pro_credentials")
    .update(patch)
    .eq("id", credentialId);
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] adminTransitionCredential:", error.message);
    return false;
  }
  return true;
}

/** Reviewer confirmed the evidence (document review). */
export async function adminVerifyCredentialByReviewer(
  credentialId: string,
  outcome?: { result?: "match" | "inconclusive"; reason?: string },
): Promise<boolean> {
  return adminTransitionCredential(credentialId, "verified_by_reviewer", {
    verification_method: "manual_review",
    verification_result: outcome?.result ?? "match",
    reason: outcome?.reason,
  });
}

/** Registry/source confirmed the credential (strong claim).
 * A lookup that did not match is recorded as an attempt, not
 * used to verify. */
export async function adminVerifyCredentialBySource(
  credentialId: string,
  outcome?: {
    result?: "match" | "not_found" | "error";
    reason?: string;
    metadata?: Record<string, unknown>;
  },
): Promise<boolean> {
  const ok = await adminTransitionCredential(
    credentialId,
    "verified_by_source",
    {
      verification_method: "registry_lookup",
      verification_result: outcome?.result ?? "match",
      reason: outcome?.reason,
      metadata: outcome?.metadata,
    },
  );
  if (ok && (outcome?.result ?? "match") !== "match") {
    await recordVerificationAttempt(credentialId, {
      method: "registry_lookup",
      result: outcome?.result ?? "match",
      reason: outcome?.reason,
      metadata: outcome?.metadata,
    });
  }
  return ok;
}

/** Send the credential back to the worker for corrections. */
export async function adminRequestCredentialCorrection(
  credentialId: string,
  reason: string,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const ok = await adminTransitionCredential(credentialId, "submitted", {});
  if (!ok) return false;
  const { error } = await supabase.from("pro_credential_events").insert({
    credential_id: credentialId,
    event_type: "correction_requested",
    actor_role: "admin",
    reason,
  });
  if (error) {
    if (import.meta.env.DEV)
      console.error(
        "[pro-connect] adminRequestCredentialCorrection:",
        error.message,
      );
    return false;
  }
  return true;
}

/** Mark a credential as unable to verify (honest dead end). */
export async function adminUnableToVerifyCredential(
  credentialId: string,
  reason: string,
): Promise<boolean> {
  return adminTransitionCredential(credentialId, "unable_to_verify", {
    reason,
  });
}

/** Suspend a credential (pending investigation). */
export async function adminSuspendCredential(
  credentialId: string,
  reason: string,
): Promise<boolean> {
  return adminTransitionCredential(credentialId, "suspended", { reason });
}

/** Revoke a credential (fraud, falsified evidence). */
export async function adminRevokeCredential(
  credentialId: string,
  reason: string,
): Promise<boolean> {
  return adminTransitionCredential(credentialId, "revoked", { reason });
}

// -- Verification Documents (private storage) --

export async function uploadVerificationDocument(
  profileId: string,
  requestId: string | null,
  file: File,
  documentType: string,
): Promise<string | null> {
  if (!isSupabaseConfigured) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const ext = file.name.split(".").pop() || "jpg";
  const path = `${user.id}/${profileId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const stored = await uploadStoredFile({
    bucket: "pro-verification",
    file,
    path,
    contentType: file.type,
    filename: file.name,
  });

  if (stored.error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] uploadVerificationDocument:", stored.error);
    return null;
  }
  const storagePath = stored.path;

  const { error } = await supabase.from("pro_verification_documents").insert({
    profile_id: profileId,
    request_id: requestId,
    document_type: documentType,
    storage_path: storagePath,
    file_name: file.name,
    file_size: file.size,
    mime_type: file.type,
  });

  if (error) {
    if (import.meta.env.DEV)
      console.error(
        "[pro-connect] uploadVerificationDocument record:",
        error.message,
      );
  }

  return storagePath;
}

export async function getVerificationDocuments(
  profileId: string,
): Promise<DbProVerificationDocument[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("pro_verification_documents")
    .select("*")
    .eq("profile_id", profileId)
    .order("uploaded_at", { ascending: false });
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] getVerificationDocuments:", error.message);
    return [];
  }
  return data as DbProVerificationDocument[];
}

export async function createSignedUrlForDocument(
  storagePath: string,
): Promise<string | null> {
  const { url, error } = await signedUrlFor(
    "pro-verification",
    storagePath,
    300,
  );
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] createSignedUrlForDocument:", error);
    return null;
  }
  return url;
}

export async function deleteVerificationDocument(
  docId: string,
  storagePath: string,
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  await removeStoredFile("pro-verification", storagePath);
  const { error } = await supabase
    .from("pro_verification_documents")
    .delete()
    .eq("id", docId);
  if (error) {
    if (import.meta.env.DEV)
      console.error("[pro-connect] deleteVerificationDocument:", error.message);
    return false;
  }
  return true;
}

// -- Admin: Get verification documents for a profile/request --

export async function getAdminVerificationDocuments(
  profileId: string,
): Promise<DbProVerificationDocument[]> {
  if (!isSupabaseConfigured) return [];
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data, error } = await supabase
    .from("pro_verification_documents")
    .select("*")
    .eq("profile_id", profileId)
    .order("uploaded_at", { ascending: false });
  if (error) {
    if (import.meta.env.DEV)
      console.error(
        "[pro-connect] getAdminVerificationDocuments:",
        error.message,
      );
    return [];
  }
  return data as DbProVerificationDocument[];
}

export async function createAdminSignedUrlForDocument(
  storagePath: string,
): Promise<string | null> {
  if (!isSupabaseConfigured) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.storage
    .from("pro-verification")
    .createSignedUrl(storagePath, 300); // 5-minute expiry
  if (error) {
    if (import.meta.env.DEV)
      console.error(
        "[pro-connect] createAdminSignedUrlForDocument:",
        error.message,
      );
    return null;
  }
  return data?.signedUrl || null;
}

// -- Verification tier helper re-export --
export { getVerificationTier } from "@/types/pro-connect";
export type { VerificationTier } from "@/types/pro-connect";
