import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowRight, Loader2, Package, Briefcase } from "lucide-react";
import { fetchCategories, fetchLocations } from "@/lib/pro-connect";
import { fetchListings } from "@/lib/marketplace";
import { searchProfessionals } from "@/lib/pro-connect";
import { useSeo } from "@/lib/seo";
import { breadcrumbSchema } from "@/lib/structured-data";
import type {
  DbProCategory,
  DbProLocation,
  DbProProfile,
} from "@/types/pro-connect";
import type { DbMarketplaceListing } from "@/types/marketplace";
import { formatByCode } from "@/lib/international/currency-format";
import { useLanguage } from "@/lib/i18n";
import PageHeader from "@/components/ui/PageHeader";

// ============================================================
// SEO Page: /marketplace/:categorySlug/:locationSlug
// Shows listings + professionals in a specific category + location
// ============================================================

const LISTINGS_PAGE_SIZE = 12;
const PROS_PAGE_SIZE = 20;

function formatBudget(
  min: number | null,
  max: number | null,
  currency: string,
  t: (v: string) => string,
) {
  // Per-item currency from the listing row: format through the
  // central currency layer so non-NGN budgets render their real symbol.
  if (min && max)
    return `${formatByCode(min, currency)} – ${formatByCode(max, currency)}`;
  if (min) return `${t("From")} ${formatByCode(min, currency)}`;
  if (max) return `${t("Up to")} ${formatByCode(max, currency)}`;
  return t("Budget negotiable");
}

// t() has no placeholders, so names are swapped in after translation.
function fill(text: string, values: Record<string, string>) {
  return Object.entries(values).reduce(
    (out, [key, value]) => out.split(`{${key}}`).join(value),
    text,
  );
}

function slugOf(text: string | null | undefined) {
  return (text ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

interface Scope {
  categoryId: string;
  state: string;
  city: string | null;
}

export default function MarketplaceCategoryLocationPage() {
  const { t } = useLanguage();
  const { categorySlug, locationSlug } = useParams<{
    categorySlug: string;
    locationSlug: string;
  }>();
  const [category, setCategory] = useState<DbProCategory | null>(null);
  const [location, setLocation] = useState<DbProLocation | null>(null);
  const [listings, setListings] = useState<DbMarketplaceListing[]>([]);
  const [listingsTotal, setListingsTotal] = useState(0);
  const [listingsLoadingMore, setListingsLoadingMore] = useState(false);
  const [listingsMoreError, setListingsMoreError] = useState(false);
  const [pros, setPros] = useState<DbProProfile[]>([]);
  const [prosTotal, setProsTotal] = useState(0);
  const [prosPage, setProsPage] = useState(1);
  const [prosLoadingMore, setProsLoadingMore] = useState(false);
  const [prosMoreError, setProsMoreError] = useState(false);
  // A failed professionals read is said so, not shown as "none listed".
  const [prosError, setProsError] = useState(false);
  const [prosRetrying, setProsRetrying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Read by the Show more handlers so they use the scope on screen now.
  const scope = useRef<Scope | null>(null);
  // Bumped on every new page load so a late Show more answer is dropped.
  const generation = useRef(0);

  useEffect(() => {
    if (!categorySlug || !locationSlug) return;
    // A slower answer for the page just left must not fill this one.
    let alive = true;
    ++generation.current;
    scope.current = null;
    setLoading(true);
    setNotFound(false);
    setLoadError(false);
    setCategory(null);
    setLocation(null);
    setListings([]);
    setListingsTotal(0);
    setListingsMoreError(false);
    setListingsLoadingMore(false);
    setPros([]);
    setProsTotal(0);
    setProsPage(1);
    setProsMoreError(false);
    setProsLoadingMore(false);
    setProsError(false);
    setProsRetrying(false);
    (async () => {
      try {
        // A failed read must not be shown as "Page Not Found".
        const [cats, locs] = await Promise.all([
          fetchCategories({ throwOnError: true }),
          fetchLocations(undefined, { throwOnError: true }),
        ]);
        if (!alive) return;
        const cat = cats.find((c) => c.slug === categorySlug);
        const loc =
          locs.find((l) => l.slug === locationSlug) ||
          locs.find((l) => l.city && slugOf(l.city) === locationSlug);

        if (!cat || !loc) {
          setNotFound(true);
          return;
        }

        setCategory(cat);
        setLocation(loc);
        const nextScope: Scope = {
          categoryId: cat.id,
          state: loc.state,
          city: loc.city || null,
        };

        // The city is part of the query (it used to be filtered from the
        // first 30 rows of the state, so jobs went missing and the count
        // was the page size rather than the real number).
        const [{ listings: listingData, total }, proResult] = await Promise.all(
          [
            fetchListings({
              category_id: cat.id,
              location_state: loc.state,
              location_city: loc.city || undefined,
              limit: LISTINGS_PAGE_SIZE,
            }),
            // Jobs still show when only the professionals read fails.
            searchProfessionals({
              categoryId: cat.id,
              state: loc.state,
              pageSize: PROS_PAGE_SIZE,
              throwOnError: true,
            }).catch(() => null),
          ],
        );
        if (!alive) return;
        scope.current = nextScope;
        setListings(listingData);
        setListingsTotal(total);
        if (proResult) {
          setPros(proResult.profiles);
          setProsTotal(proResult.total ?? proResult.profiles.length);
        } else {
          setProsError(true);
        }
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
  }, [categorySlug, locationSlug, attempt]);

  const showMoreListings = async () => {
    const current = scope.current;
    if (!current || listingsLoadingMore) return;
    const gen = generation.current;
    setListingsLoadingMore(true);
    setListingsMoreError(false);
    try {
      const { listings: more, total } = await fetchListings({
        category_id: current.categoryId,
        location_state: current.state,
        location_city: current.city || undefined,
        limit: LISTINGS_PAGE_SIZE,
        offset: listings.length,
      });
      if (gen !== generation.current) return;
      setListings((shown) => {
        const seen = new Set(shown.map((l) => l.id));
        return [...shown, ...more.filter((l) => !seen.has(l.id))];
      });
      setListingsTotal(total);
    } catch {
      // Leave the button in place: pressing it again retries.
      if (gen === generation.current) setListingsMoreError(true);
    } finally {
      if (gen === generation.current) setListingsLoadingMore(false);
    }
  };

  const showMorePros = async () => {
    const current = scope.current;
    if (!current || prosLoadingMore) return;
    const gen = generation.current;
    const next = prosPage + 1;
    setProsLoadingMore(true);
    setProsMoreError(false);
    try {
      const result = await searchProfessionals({
        categoryId: current.categoryId,
        state: current.state,
        pageSize: PROS_PAGE_SIZE,
        page: next,
        throwOnError: true,
      });
      if (gen !== generation.current) return;
      // Skip anyone already shown if the list shifted between pages.
      setPros((shown) => {
        const seen = new Set(shown.map((p) => p.id));
        return [...shown, ...result.profiles.filter((p) => !seen.has(p.id))];
      });
      setProsPage(next);
      if (typeof result.total === "number") setProsTotal(result.total);
    } catch {
      if (gen === generation.current) setProsMoreError(true);
    } finally {
      if (gen === generation.current) setProsLoadingMore(false);
    }
  };

  const retryPros = async () => {
    const current = scope.current;
    if (!current || prosRetrying) return;
    const gen = generation.current;
    setProsRetrying(true);
    try {
      const result = await searchProfessionals({
        categoryId: current.categoryId,
        state: current.state,
        pageSize: PROS_PAGE_SIZE,
        throwOnError: true,
      });
      if (gen !== generation.current) return;
      setPros(result.profiles);
      setProsTotal(result.total ?? result.profiles.length);
      setProsPage(1);
      setProsError(false);
    } catch {
      if (gen === generation.current) setProsError(true);
    } finally {
      if (gen === generation.current) setProsRetrying(false);
    }
  };

  const locationLabel = location
    ? [location.city, location.state].filter(Boolean).join(", ")
    : "";
  const ready = Boolean(category && location);
  const pageTitle = ready
    ? fill(t("{category} in {place}"), {
        category: category!.name,
        place: locationLabel,
      })
    : notFound
      ? t("Page Not Found")
      : t("Loading…");

  // SEO: a missing or failed page must not be indexed as a real page.
  useSeo({
    title: ready
      ? fill(t("{category} in {place}, FRELUX Marketplace"), {
          category: category!.name,
          place: locationLabel,
        })
      : notFound
        ? t("Page Not Found, FRELUX Marketplace")
        : t("FRELUX Marketplace"),
    description: ready
      ? fill(
          t(
            "Find {category} professionals and job listings in {place}. Post a job and get bids from verified local pros on FRELUX.",
          ),
          { category: category!.name, place: locationLabel },
        )
      : t("Find construction professionals and job listings on FRELUX."),
    canonicalPath: `/marketplace/${categorySlug}/${locationSlug}`,
    noIndex: notFound || loadError,
    structuredData: breadcrumbSchema([
      { name: t("Home"), path: "/" },
      { name: t("Marketplace"), path: "/marketplace" },
      {
        name: category?.name || t("Category"),
        path: `/marketplace/category/${categorySlug}`,
      },
      {
        name: locationLabel || t("Location"),
        path: `/marketplace/${categorySlug}/${locationSlug}`,
      },
    ]),
  });

  if (notFound) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <Package
          aria-hidden="true"
          className="mx-auto h-12 w-12 text-muted-foreground/80"
        />
        <h1 className="mt-4 text-xl font-bold text-foreground dark:text-primary-foreground">
          {t("Page Not Found")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("This category or location doesn't exist.")}
        </p>
        <Link
          to="/marketplace/"
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-purple"
        >
          <ArrowRight aria-hidden="true" className="h-4 w-4 rotate-180" />{" "}
          {t("Back to Marketplace")}
        </Link>
      </div>
    );
  }

  const categoryName = category?.name ?? "";

  return (
    <div className="min-h-screen bg-muted/50 dark:bg-background">
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: t("Home"), path: "/" },
          { label: t("Marketplace"), path: "/marketplace/" },
          ...(category
            ? [
                {
                  label: category.name,
                  path: `/marketplace/category/${categorySlug}/`,
                },
              ]
            : []),
          { label: ready ? locationLabel : pageTitle },
        ]}
        eyebrow={t("Marketplace")}
        title={pageTitle}
        subtitle={
          ready
            ? category!.description ||
              fill(t("Find {category} professionals and jobs in {place}."), {
                category: categoryName,
                place: locationLabel,
              })
            : undefined
        }
      />
      {/* Content */}
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {loadError ? (
          <div className="rounded-xl border border-border/60 bg-card p-8 text-center dark:border-white/5 dark:bg-card">
            <p role="alert" className="text-sm text-foreground">
              {t("We could not load this page.")}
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
                {fill(t("{category} jobs in {place}"), {
                  category: categoryName,
                  place: locationLabel,
                })}
                {listings.length > 0 && (
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    ({Math.max(listingsTotal, listings.length)})
                  </span>
                )}
              </h2>
              {listings.length === 0 ? (
                <div className="rounded-xl border border-border/60 bg-card p-8 text-center dark:border-white/5 dark:bg-card">
                  <Briefcase
                    aria-hidden="true"
                    className="mx-auto h-8 w-8 text-muted-foreground/80"
                  />
                  <p className="mt-2 text-sm text-muted-foreground">
                    {fill(
                      t("No active {category} jobs in this location yet."),
                      {
                        category: categoryName,
                      },
                    )}
                  </p>
                  <Link
                    to="/marketplace/post/"
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                  >
                    {t("Post a Job")}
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
                      <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground group-hover:text-brand-purple">
                        {listing.title}
                      </h3>
                      <p className="mt-1 text-xs font-semibold text-card-foreground dark:text-muted-foreground/60">
                        {formatBudget(
                          listing.budget_min,
                          listing.budget_max,
                          listing.currency,
                          t,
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
                    onClick={showMoreListings}
                    className="inline-flex h-8 items-center justify-center rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:border-brand-purple hover:text-brand-purple disabled:opacity-60 dark:border-white/10 dark:text-primary-foreground"
                  >
                    {listingsLoadingMore
                      ? t("Loading…")
                      : `${t("Show more")} (${listingsTotal - listings.length})`}
                  </button>
                  {listingsMoreError ? (
                    <p role="alert" className="mt-2 text-xs text-destructive">
                      {t(
                        "Could not load more listings. Press Show more to try again.",
                      )}
                    </p>
                  ) : null}
                </div>
              )}
            </section>

            {/* Professionals: the search is by state, so the heading says so. */}
            <section>
              <h2 className="mb-4 text-lg font-bold text-foreground dark:text-primary-foreground">
                {fill(t("{category} professionals in {place}"), {
                  category: categoryName,
                  place: location?.state || locationLabel,
                })}
                {pros.length > 0 && (
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    ({Math.max(prosTotal, pros.length)})
                  </span>
                )}
              </h2>
              {prosError ? (
                <div className="rounded-xl border border-border/60 bg-card p-8 text-center dark:border-white/5 dark:bg-card">
                  <p role="alert" className="text-sm text-destructive">
                    {t("We could not load professionals for this location.")}
                  </p>
                  <button
                    type="button"
                    disabled={prosRetrying}
                    onClick={retryPros}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg border border-brand-purple px-4 py-2 text-sm font-semibold text-brand-purple disabled:opacity-60"
                  >
                    {prosRetrying ? t("Loading…") : t("Try again")}
                  </button>
                </div>
              ) : pros.length === 0 ? (
                <div className="rounded-xl border border-border/60 bg-card p-8 text-center dark:border-white/5 dark:bg-card">
                  <p className="text-sm text-muted-foreground">
                    {fill(
                      t(
                        "No {category} professionals listed in this location yet.",
                      ),
                      { category: categoryName },
                    )}
                  </p>
                  <Link
                    to="/pro-connect/register/"
                    className="mt-4 inline-flex items-center gap-2 rounded-lg border border-brand-purple px-4 py-2 text-sm font-semibold text-brand-purple"
                  >
                    {t("Register as a Pro")}
                  </Link>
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
                          <div
                            aria-hidden="true"
                            className="flex h-full w-full items-center justify-center text-sm font-bold text-brand-purple"
                          >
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
                    onClick={showMorePros}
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
