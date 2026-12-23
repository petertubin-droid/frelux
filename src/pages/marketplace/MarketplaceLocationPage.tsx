import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { MapPin, ArrowRight, Loader2, Package } from "lucide-react";
import { fetchLocations } from "@/lib/pro-connect";
import { fetchListings } from "@/lib/marketplace";
import { searchProfessionals } from "@/lib/pro-connect";
import { useSeo } from "@/lib/seo";
import { breadcrumbSchema } from "@/lib/structured-data";
import type { DbProLocation } from "@/types/pro-connect";
import type { DbMarketplaceListing } from "@/types/marketplace";
import type { DbProProfile } from "@/types/pro-connect";
import { PROJECT_TYPE_LABELS } from "@/types/marketplace";
import LocationPicker from "@/components/ui/LocationPicker";
import { formatByCode } from "@/lib/international/currency-format";
import { useLanguage } from "@/lib/i18n";
import PageHeader from "@/components/ui/PageHeader";

// ============================================================
// SEO Page: /marketplace/sellers/:locationSlug
// Shows marketplace listings + professionals in a location
// ============================================================

function formatBudget(
  min: number | null,
  max: number | null,
  currency: string,
) {
  // Per-item currency from the listing row: format through the
  // central currency layer so non-NGN budgets render their real symbol.
  if (min && max)
    return `${formatByCode(min, currency)} – ${formatByCode(max, currency)}`;
  if (min) return `From ${formatByCode(min, currency)}`;
  if (max) return `Up to ${formatByCode(max, currency)}`;
  return "Budget negotiable";
}

const PROS_PAGE_SIZE = 20;

// t() has no placeholders, so the place name is swapped in after translation.
function fill(text: string, place: string) {
  return text.replace("{place}", place);
}

export default function MarketplaceLocationPage() {
  const { t } = useLanguage();
  const { locationSlug } = useParams<{ locationSlug: string }>();
  const [location, setLocation] = useState<DbProLocation | null>(null);
  const [listings, setListings] = useState<DbMarketplaceListing[]>([]);
  const [pros, setPros] = useState<DbProProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [listingsTotal, setListingsTotal] = useState(0);
  const [listingsLoadingMore, setListingsLoadingMore] = useState(false);
  // Paging state lives in a ref so the "show more" handler always reads the
  // offsets that exist now, not the ones captured when it was created.
  const listingScope = useRef<{ state: string; city: string | null }>({
    state: "",
    city: null,
  });

  const [loadError, setLoadError] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const [prosTotal, setProsTotal] = useState(0);
  const [prosPage, setProsPage] = useState(1);
  const [prosLoadingMore, setProsLoadingMore] = useState(false);
  const [prosMoreError, setProsMoreError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!locationSlug) return;
    // A slower answer for the location just left must not fill this one.
    let alive = true;
    setLoading(true);
    setNotFound(false);
    setLoadError(false);
    setMoreError(false);
    setLocation(null);
    setListings([]);
    setListingsTotal(0);
    setPros([]);
    setProsTotal(0);
    setProsPage(1);
    setProsMoreError(false);
    (async () => {
      try {
        const locations = await fetchLocations();
        if (!alive) return;
        const dbLoc =
          locations.find((l) => l.slug === locationSlug) ||
          locations.find(
            (l) =>
              l.city.toLowerCase().replace(/[^a-z0-9]+/g, "-") === locationSlug,
          );
        if (!dbLoc) {
          setNotFound(true);
          return;
        }
        setLocation(dbLoc);

        // The city is part of the query, and the page knows how many there are.
        listingScope.current = { state: dbLoc.state, city: dbLoc.city || null };
        const [{ listings: listingData, total }, proResult] = await Promise.all(
          [
            fetchListings({
              location_state: dbLoc.state,
              location_city: dbLoc.city || undefined,
              limit: 12,
            }),
            searchProfessionals({
              state: dbLoc.state,
              pageSize: PROS_PAGE_SIZE,
            }),
          ],
        );
        if (!alive) return;
        setListings(listingData);
        setListingsTotal(total);
        setPros(proResult.profiles);
        setProsTotal(proResult.total ?? proResult.profiles.length);
      } catch {
        // Without this the spinner turned forever on a failed read.
        if (alive) setLoadError(true);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [locationSlug, attempt]);

  const locationLabel = location
    ? [location.city, location.state].filter(Boolean).join(", ")
    : "";

  // SEO
  useSeo({
    title: location
      ? `Construction Jobs & Professionals in ${locationLabel}, FRELUX Marketplace`
      : "Marketplace by Location, FRELUX",
    description:
      location?.seo_description ||
      `Find verified construction professionals, painters, tilers, and job listings in ${locationLabel}. Post a job and get bids from local pros.`,
    canonicalPath: `/marketplace/sellers/${locationSlug}`,
    noIndex: false,
    structuredData: breadcrumbSchema([
      { name: "Home", path: "/" },
      { name: "Marketplace", path: "/marketplace" },
      {
        name: locationLabel || "Location",
        path: `/marketplace/sellers/${locationSlug}`,
      },
    ]),
  });

  if (notFound) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <MapPin
          aria-hidden="true"
          className="mx-auto h-12 w-12 text-muted-foreground/80"
        />
        <h1 className="mt-4 text-xl font-bold text-foreground dark:text-primary-foreground">
          {t("Location Not Found")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("This location doesn't exist or is no longer active.")}
        </p>
        <Link
          to="/marketplace/"
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-purple"
        >
          <ArrowRight aria-hidden="true" className="h-4 w-4 rotate-180" /> Back
          to Marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/50 dark:bg-background">
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: t("Home"), path: "/" },
          { label: t("Marketplace"), path: "/marketplace/" },
          { label: location ? locationLabel : t("Loading…") },
        ]}
        eyebrow={t("Marketplace")}
        title={location ? locationLabel : t("Loading…")}
        subtitle={
          location
            ? fill(
                t(
                  "Find construction professionals and job listings in {place}.",
                ),
                locationLabel,
              )
            : undefined
        }
      >
        <div className="mt-4">
          <LocationPicker compact />
        </div>
      </PageHeader>
      {/* Content */}
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {loadError ? (
          <div className="rounded-xl border border-border/60 bg-card p-8 text-center dark:border-white/5 dark:bg-card">
            <p role="alert" className="text-sm text-foreground">
              {t("We could not load this location.")}
            </p>
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className="mt-4 inline-flex h-9 items-center rounded-lg border border-border px-4 text-sm font-semibold"
            >
              {t("Try again")}
            </button>
          </div>
        ) : loading ? (
          <div
            role="status"
            aria-label={t("Loading…")}
            className="flex items-center justify-center py-20"
          >
            <Loader2
              aria-hidden="true"
              className="h-6 w-6 animate-spin text-brand-purple"
            />
          </div>
        ) : (
          <div className="space-y-8">
            {/* Listings */}
            <section>
              <h2 className="mb-4 text-lg font-bold text-foreground dark:text-primary-foreground">
                {fill(t("Job listings in {place}"), locationLabel)}
                {listings.length > 0 && (
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    ({Math.max(listingsTotal, listings.length)})
                  </span>
                )}
              </h2>
              {listings.length === 0 ? (
                <div className="rounded-xl border border-border/60 bg-card p-8 text-center dark:border-white/5 dark:bg-card">
                  <Package
                    aria-hidden="true"
                    className="mx-auto h-8 w-8 text-muted-foreground/80"
                  />
                  <p className="mt-2 text-sm text-muted-foreground">
                    {t("No active job listings in this location yet.")}
                  </p>
                  <Link
                    to="/marketplace/post/"
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                  >
                    {t("Post the First Job")}
                  </Link>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {listings.map((listing) => (
                    <Link
                      key={listing.id}
                      to={`/marketplace/${listing.id}/`}
                      className="group rounded-xl border border-border/60 bg-card p-4 transition-all hover:border-brand-purple/30 hover:shadow-md dark:border-white/5 dark:bg-card"
                    >
                      <span className="rounded-md bg-primary/10 px-2 py-1 text-xs font-semibold text-brand-purple">
                        {PROJECT_TYPE_LABELS[listing.project_type] ||
                          listing.project_type}
                      </span>
                      <h3 className="mt-3 text-sm font-bold text-foreground dark:text-primary-foreground group-hover:text-brand-purple">
                        {listing.title}
                      </h3>
                      <p className="mt-1 text-xs font-semibold text-card-foreground dark:text-muted-foreground/60">
                        {formatBudget(
                          listing.budget_min,
                          listing.budget_max,
                          listing.currency,
                        )}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
              {listings.length > 0 && listings.length < listingsTotal && (
                <div className="mt-4 text-center">
                  <button
                    type="button"
                    disabled={listingsLoadingMore}
                    onClick={async () => {
                      setListingsLoadingMore(true);
                      setMoreError(false);
                      try {
                        const { listings: more } = await fetchListings({
                          location_state: listingScope.current.state,
                          location_city: listingScope.current.city || undefined,
                          limit: 12,
                          offset: listings.length,
                        });
                        setListings((current) => [...current, ...more]);
                      } catch {
                        // Leave the button in place: pressing it again retries.
                        setMoreError(true);
                      } finally {
                        setListingsLoadingMore(false);
                      }
                    }}
                    className="inline-flex h-8 items-center justify-center rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:border-brand-purple hover:text-brand-purple disabled:opacity-60 dark:border-white/10 dark:text-primary-foreground"
                  >
                    {listingsLoadingMore
                      ? t("Loading…")
                      : `${t("Show more")} (${listingsTotal - listings.length})`}
                  </button>
                  {moreError ? (
                    <p role="alert" className="mt-2 text-xs text-destructive">
                      {t(
                        "Could not load more listings. Press Show more to try again.",
                      )}
                    </p>
                  ) : null}
                </div>
              )}
            </section>

            {/* Professionals */}
            <section>
              <h2 className="mb-4 text-lg font-bold text-foreground dark:text-primary-foreground">
                {fill(
                  t("Professionals in {place}"),
                  location?.state || locationLabel,
                )}
                {pros.length > 0 && (
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    ({Math.max(prosTotal, pros.length)})
                  </span>
                )}
              </h2>
              {pros.length === 0 ? (
                <div className="rounded-xl border border-border/60 bg-card p-8 text-center dark:border-white/5 dark:bg-card">
                  <p className="text-sm text-muted-foreground">
                    {t("No professionals listed in this location yet.")}
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {pros.map((pro) => (
                    <Link
                      key={pro.id}
                      to={`/pro-connect/${pro.slug}/`}
                      className="group flex items-center gap-3 rounded-xl border border-border/60 bg-card p-4 transition-all hover:border-brand-purple/30 hover:shadow-md dark:border-white/5 dark:bg-card"
                    >
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-muted dark:bg-white/5">
                        {pro.profile_image_url ? (
                          <img
                            src={pro.profile_image_url}
                            alt={t("Professional profile photo")}
                            className="h-full w-full object-cover"
                            loading="lazy"
                            decoding="async"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-sm font-bold text-brand-purple">
                            {pro.display_name?.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground dark:text-primary-foreground group-hover:text-brand-purple">
                          {pro.business_name || pro.display_name}
                        </p>
                        {pro.verification_status === "verified" && (
                          <span className="text-xs text-emerald-500">
                            ✓ {t("Verified")}
                          </span>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
              {pros.length > 0 && pros.length < prosTotal && (
                <div className="mt-4 text-center">
                  <button
                    type="button"
                    disabled={prosLoadingMore}
                    onClick={async () => {
                      setProsLoadingMore(true);
                      setProsMoreError(false);
                      try {
                        const next = prosPage + 1;
                        const result = await searchProfessionals({
                          state: listingScope.current.state,
                          pageSize: PROS_PAGE_SIZE,
                          page: next,
                        });
                        // Skip anyone already shown if the list shifted between pages.
                        setPros((current) => {
                          const seen = new Set(current.map((p) => p.id));
                          return [
                            ...current,
                            ...result.profiles.filter((p) => !seen.has(p.id)),
                          ];
                        });
                        setProsPage(next);
                        if (typeof result.total === "number")
                          setProsTotal(result.total);
                      } catch {
                        setProsMoreError(true);
                      } finally {
                        setProsLoadingMore(false);
                      }
                    }}
                    className="inline-flex h-8 items-center justify-center rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:border-brand-purple hover:text-brand-purple disabled:opacity-60 dark:border-white/10 dark:text-primary-foreground"
                  >
                    {prosLoadingMore
                      ? t("Loading…")
                      : `${t("Show more")} (${prosTotal - pros.length})`}
                  </button>
                  {prosMoreError ? (
                    <p role="alert" className="mt-2 text-xs text-destructive">
                      {t(
                        "Could not load more professionals. Press Show more to try again.",
                      )}
                    </p>
                  ) : null}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
