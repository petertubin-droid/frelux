import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowRight, Loader2, Shield, Briefcase } from "lucide-react";
import {
  fetchCategories,
  fetchLocations,
  searchProfessionals,
} from "@/lib/pro-connect";
import { useSeo } from "@/lib/seo";
import { breadcrumbSchema } from "@/lib/structured-data";
import type {
  DbProCategory,
  DbProLocation,
  DbProProfile,
} from "@/types/pro-connect";
import LocationPicker from "@/components/ui/LocationPicker";
import { useLanguage } from "@/lib/i18n";
import PageHeader from "@/components/ui/PageHeader";
import AdSlot from "@/components/ui/AdSlot";

// ============================================================
// SEO Page: /pro/:categorySlug/:locationSlug
// Shows verified professionals by category + location
// Example: /pro/painters/port-harcourt
// ============================================================

const PROS_PAGE_SIZE = 20;

// The people who do a trade, by category slug. Slugs are stored with either
// underscores or hyphens, so both spellings are listed.
const PROFESSION_BY_SLUG: Record<string, string> = {
  painting: "Painters",
  screeding: "Screeders",
  pop_ceiling: "POP Ceiling Installers",
  "pop-ceiling": "POP Ceiling Installers",
  tiling: "Tilers",
  multi_trade: "Multi-Trade Professionals",
  "multi-trade": "Multi-Trade Professionals",
};

/** "Painters" for a known trade, else the category's own name, else the
 *  slug made readable ("roof-repair" → "Roof repair"). */
function professionFor(
  categorySlug: string,
  category: DbProCategory | null,
): string {
  const known = PROFESSION_BY_SLUG[categorySlug];
  if (known) return known;
  if (category?.name?.trim()) return category.name.trim();
  const words = categorySlug.replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Lower-case for use mid-sentence, keeping acronyms such as "POP". */
function midSentence(label: string, language: string) {
  return label
    .split(" ")
    .map((word) =>
      word.length > 1 && word === word.toUpperCase()
        ? word
        : word.toLocaleLowerCase(language || "en"),
    )
    .join(" ");
}

// t() has no placeholders, so values are swapped in after translation.
function fill(text: string, values: Record<string, string | number>) {
  return Object.entries(values).reduce(
    (out, [key, value]) => out.split(`{${key}}`).join(String(value)),
    text,
  );
}

function slugOf(text: string | null | undefined) {
  return (text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

interface Scope {
  categoryId: string;
  country: string;
  state: string;
  city: string | undefined;
}

export default function ProCategoryLocationPage() {
  const { t, language } = useLanguage();
  const { categorySlug = "", locationSlug = "" } = useParams<{
    categorySlug: string;
    locationSlug: string;
  }>();
  const [category, setCategory] = useState<DbProCategory | null>(null);
  const [location, setLocation] = useState<DbProLocation | null>(null);
  const [pros, setPros] = useState<DbProProfile[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  // The scope on screen now, read by Show more.
  const scope = useRef<Scope | null>(null);
  // Bumped on every page load so a late Show more answer is dropped.
  const generation = useRef(0);
  const moreInFlight = useRef(false);

  useEffect(() => {
    if (!categorySlug || !locationSlug) return;
    // A slower answer for the page just left must not fill this one.
    let alive = true;
    ++generation.current;
    scope.current = null;
    moreInFlight.current = false;
    // Every state from the last page is cleared, or a "Page Not Found" for
    // one address stayed on screen after moving to a real one.
    setLoading(true);
    setNotFound(false);
    setLoadError(false);
    setCategory(null);
    setLocation(null);
    setPros([]);
    setTotal(0);
    setPage(1);
    setLoadingMore(false);
    setMoreError(false);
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
          // A state-level row has no city; it used to crash this match.
          locs.find((l) => l.city && slugOf(l.city) === locationSlug);

        if (!cat || !loc) {
          setNotFound(true);
          return;
        }
        setCategory(cat);
        setLocation(loc);

        const next: Scope = {
          categoryId: cat.id,
          country: loc.country ?? "NG",
          state: loc.state,
          city: loc.city || undefined,
        };
        const result = await searchProfessionals({
          ...next,
          page: 1,
          pageSize: PROS_PAGE_SIZE,
          throwOnError: true,
        });
        if (!alive) return;
        scope.current = next;
        setPros(result.profiles);
        setTotal(result.total ?? result.profiles.length);
      } catch {
        // Without this the spinner turned forever on a failed read, and an
        // outage of the lookups read as "This category doesn't exist".
        if (alive) setLoadError(true);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [categorySlug, locationSlug, attempt]);

  const showMore = async () => {
    const current = scope.current;
    if (!current || moreInFlight.current) return;
    moreInFlight.current = true;
    const gen = generation.current;
    const nextPage = page + 1;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const result = await searchProfessionals({
        ...current,
        page: nextPage,
        pageSize: PROS_PAGE_SIZE,
        throwOnError: true,
      });
      if (gen !== generation.current) return;
      setPros((shown) => {
        const seen = new Set(shown.map((p) => p.id));
        return [...shown, ...result.profiles.filter((p) => !seen.has(p.id))];
      });
      setTotal(result.total ?? total);
      setPage(nextPage);
    } catch {
      // The button stays: pressing it again retries.
      if (gen === generation.current) setMoreError(true);
    } finally {
      if (gen === generation.current) {
        setLoadingMore(false);
        moreInFlight.current = false;
      }
    }
  };

  const locationLabel = location
    ? [location.city, location.state].filter(Boolean).join(", ")
    : "";
  const profession = t(professionFor(categorySlug, category));
  const professionLower = midSentence(profession, language);
  const heading = locationLabel
    ? fill(t("{professionals} in {place}"), {
        professionals: profession,
        place: locationLabel,
      })
    : profession;
  const pagePath = `/pro/${categorySlug}/${locationSlug}`;

  useSeo({
    title: locationLabel
      ? fill(t("{professionals} in {place}, FRELUX Pro Connect"), {
          professionals: profession,
          place: locationLabel,
        })
      : fill(t("{professionals}, FRELUX Pro Connect"), {
          professionals: profession,
        }),
    description: locationLabel
      ? fill(
          t(
            "Find verified {professionals} in {place}. Browse profiles, check ratings, and connect with trusted construction professionals on FRELUX.",
          ),
          { professionals: professionLower, place: locationLabel },
        )
      : fill(t("Find verified {professionals} on FRELUX Pro Connect."), {
          professionals: professionLower,
        }),
    canonicalPath: pagePath,
    // Missing, failed and not-yet-loaded pages are kept out of the index, as
    // is a location an admin marked not indexable.
    noIndex:
      notFound ||
      loadError ||
      (!loading && !location) ||
      // An empty trade + place page is a thin page: it is kept out of the
      // index until at least one professional is listed there.
      (!loading && pros.length === 0) ||
      location?.seo_indexable === false,
    structuredData: breadcrumbSchema([
      { name: t("Home"), path: "/" },
      { name: t("Pro Connect"), path: "/pro-connect" },
      // There is no /pro/:category page, so the trade is not a crumb of its
      // own (that link was a 404).
      { name: heading, path: pagePath },
    ]),
  });

  if (notFound) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <Briefcase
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
          to="/pro-connect/"
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-purple"
        >
          <ArrowRight aria-hidden="true" className="h-4 w-4 rotate-180" />{" "}
          {t("Back to Pro Connect")}
        </Link>
      </div>
    );
  }

  const facts = (pro: DbProProfile) =>
    [
      pro.rating_avg > 0
        ? fill(t("{rating} rating"), { rating: pro.rating_avg.toFixed(1) })
        : null,
      pro.project_count > 0
        ? fill(
            t(pro.project_count === 1 ? "{count} project" : "{count} projects"),
            { count: pro.project_count },
          )
        : null,
      // A 0 used to print a bare "0" on the card.
      (pro.years_experience ?? 0) > 0
        ? fill(
            t(
              pro.years_experience === 1
                ? "{count} year of experience"
                : "{count} years of experience",
            ),
            { count: pro.years_experience as number },
          )
        : null,
    ].filter(Boolean) as string[];

  return (
    <div className="min-h-screen bg-muted/50 dark:bg-background">
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: t("Home"), path: "/" },
          { label: t("Pro Connect"), path: "/pro-connect" },
          { label: heading },
        ]}
        eyebrow={t("Pro Connect")}
        title={heading}
        subtitle={
          locationLabel
            ? fill(
                t(
                  "Browse verified {professionals} in {place}. Check ratings, portfolios, and connect directly.",
                ),
                { professionals: professionLower, place: locationLabel },
              )
            : undefined
        }
      >
        <div className="mt-4">
          <LocationPicker compact />
        </div>
      </PageHeader>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {loading ? (
          <div
            role="status"
            className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground"
          >
            <Loader2
              aria-hidden="true"
              className="h-6 w-6 animate-spin text-brand-purple"
            />
            <span className="sr-only">{t("Loading professionals…")}</span>
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-card p-8 text-center"
          >
            <p className="text-sm text-foreground">
              {t("We could not load professionals for this page.")}
            </p>
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              {t("Try again")}
            </button>
          </div>
        ) : pros.length === 0 ? (
          <div className="rounded-xl border border-border/60 bg-card p-8 text-center dark:border-white/5 dark:bg-card">
            <Briefcase
              aria-hidden="true"
              className="mx-auto h-8 w-8 text-muted-foreground/80"
            />
            <p className="mt-2 text-sm text-muted-foreground">
              {fill(t("No {professionals} listed in {place} yet."), {
                professionals: professionLower,
                place: locationLabel,
              })}
            </p>
            <Link
              to="/pro-connect/register/"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              {t("Register as a Pro")}
            </Link>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-muted-foreground dark:text-muted-foreground">
              {fill(
                t(
                  total === 1
                    ? "{count} professional found"
                    : "{count} professionals found",
                ),
                { count: total.toLocaleString(language || "en") },
              )}
            </p>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pros.map((pro) => {
                const name = pro.business_name || pro.display_name;
                const details = facts(pro);
                return (
                  <li key={pro.id}>
                    <Link
                      to={`/pro-connect/${pro.slug}/`}
                      className="group block h-full rounded-xl border border-border/60 bg-card p-4 transition-all hover:border-brand-purple/30 hover:shadow-md dark:border-white/5 dark:bg-card"
                    >
                      <div className="flex items-start gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-muted dark:bg-white/5">
                          {pro.profile_image_url ? (
                            <img
                              src={pro.profile_image_url}
                              alt={fill(t("{name} profile photo"), { name })}
                              className="h-full w-full object-cover"
                              loading="lazy"
                              decoding="async"
                            />
                          ) : (
                            <div
                              aria-hidden="true"
                              className="flex h-full w-full items-center justify-center text-lg font-bold text-brand-purple"
                            >
                              {name?.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-bold text-foreground dark:text-primary-foreground group-hover:text-brand-purple">
                              {name}
                            </p>
                            {pro.verification_status === "verified" && (
                              <>
                                <Shield
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5 shrink-0 text-emerald-500"
                                />
                                <span className="sr-only">{t("Verified")}</span>
                              </>
                            )}
                          </div>
                          {pro.bio && (
                            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground dark:text-muted-foreground">
                              {pro.bio}
                            </p>
                          )}
                          {details.length > 0 && (
                            <p className="mt-1.5 text-xs text-muted-foreground dark:text-muted-foreground">
                              {details.join(" · ")}
                            </p>
                          )}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {pros.length < total && (
              <div className="mt-6 flex flex-col items-center gap-2">
                {moreError && (
                  <p role="alert" className="text-sm text-destructive">
                    {t("We could not load more professionals. Try again.")}
                  </p>
                )}
                <button
                  type="button"
                  onClick={showMore}
                  disabled={loadingMore}
                  className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground disabled:opacity-60"
                >
                  {loadingMore && (
                    <Loader2
                      aria-hidden="true"
                      className="h-4 w-4 animate-spin"
                    />
                  )}
                  {loadingMore
                    ? t("Loading…")
                    : fill(t("Show more ({shown} of {total})"), {
                        shown: pros.length,
                        total,
                      })}
                </button>
              </div>
            )}
          </>
        )}
        <AdSlot slotKey="market_mid" className="mt-8" />
      </div>
    </div>
  );
}
