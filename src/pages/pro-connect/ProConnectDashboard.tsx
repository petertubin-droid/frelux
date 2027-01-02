import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  MessageSquare,
  Award,
  Eye,
  Plus,
  Trash2,
  Briefcase,
  MapPin,
  Settings,
  Hash,
  ShoppingBag,
  Clock,
  ArrowRight,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import IdentityBadgePrompt from "@/components/pro-connect/IdentityBadgePrompt";
import {
  getMyProProfile,
  updateProProfile,
  getProProfileServices,
  getProProfileLocations,
  getProPortfolio,
  getProReviews,
  addPortfolioItem,
  deletePortfolioItem,
  getMyConversations,
  getUnreadCount,
  getMyVerificationRequests,
  createVerificationRequest,
  respondToReview,
  checkProLevelEligibility,
} from "@/lib/pro-connect";
import type {
  DbProProfile,
  DbProService,
  DbProLocation,
  DbProPortfolioItem,
  DbProReview,
  DbProConversation,
  DbProVerificationRequest,
} from "@/types/pro-connect";
import { supabase } from "@/lib/supabase";
import { fetchMyBids, fetchMyOrders } from "@/lib/marketplace";
import type {
  DbMarketplaceBid,
  DbMarketplaceListing,
  DbMarketplaceOrder,
} from "@/types/marketplace";
import { classNames } from "@/lib/utils";
import { Button } from "@/components/ui/shadcn/button";
import { ProCredentialManager } from "@/components/pro-connect/ProCredentialManager";
import { formatByCode } from "@/lib/international/currency-format";
import { useLanguage } from "@/lib/i18n";
import PageHeader from "@/components/ui/PageHeader";
import Container from "@/components/ui/Container";
import { proConnectCountryName } from "@/pages/pro-connect/coverage";
import { isProProfileIndexable } from "@/lib/pro-connect-schema";
import WorkerSafetyNotice from "@/components/pro-connect/WorkerSafetyNotice";
import { ProfilePhotoCard } from "@/components/pro-connect/ProfilePhoto";
import { hasProfilePhoto } from "@/lib/pro-profile-photo";

type Translate = (s: string) => string;

/** Fills `{name}` slots in an already-translated phrase. */
function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) =>
    k in values ? String(values[k]) : m,
  );
}

/** Dates in the visitor's language; English keeps day-month-year. */
function dateLocale(language: string): string {
  return language === "en" ? "en-GB" : language;
}

type Section =
  | "services"
  | "portfolio"
  | "reviews"
  | "conversations"
  | "unread"
  | "verification"
  | "marketplace";

const SECTION_LABELS: Record<Section, string> = {
  services: "Services and service areas",
  portfolio: "Portfolio",
  reviews: "Reviews",
  conversations: "Conversations",
  unread: "Unread messages",
  verification: "Verification",
  marketplace: "Marketplace",
};

const PROFILE_STATUS_LABELS: Record<string, string> = {
  unverified: "Unverified",
  pending: "Pending review",
  verified: "Verified",
  rejected: "Rejected",
  more_info: "More information needed",
  suspended: "Suspended",
};

const AVAILABILITY_LABELS: Record<string, string> = {
  available: "Available",
  busy: "Busy",
  unavailable: "Unavailable",
};

const BID_STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  accepted: "Accepted",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

const ORDER_STATUS_LABELS: Record<string, string> = {
  pending_start: "Pending start",
  in_progress: "In progress",
  client_review: "Client review",
  disputed: "Disputed",
};

const MAX_YEARS = 80;
type Bid = DbMarketplaceBid & { listing: DbMarketplaceListing };

function SectionError({ t }: { t: Translate }) {
  return (
    <p
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 px-4 py-6 text-center text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
    >
      {t("This section could not load. Try again above.")}
    </p>
  );
}

export default function ProConnectDashboard() {
  const { t, language } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id ?? null;
  const locale = dateLocale(language);
  const formatDate = (iso: string, opts?: Intl.DateTimeFormatOptions) =>
    new Date(iso).toLocaleDateString(locale, opts);

  const [status, setStatus] = useState<"loading" | "error" | "ready">(
    "loading",
  );
  const [profile, setProfile] = useState<DbProProfile | null>(null);
  const [failed, setFailed] = useState<Set<Section>>(new Set());
  const [services, setServices] = useState<DbProService[]>([]);
  const [locations, setLocations] = useState<DbProLocation[]>([]);
  const [portfolio, setPortfolio] = useState<DbProPortfolioItem[]>([]);
  const [reviews, setReviews] = useState<DbProReview[]>([]);
  const [conversations, setConversations] = useState<DbProConversation[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [verificationRequests, setVerificationRequests] = useState<
    DbProVerificationRequest[]
  >([]);
  const [proLevelEligible, setProLevelEligible] = useState(false);
  const [myBids, setMyBids] = useState<Bid[]>([]);
  const [myOrders, setMyOrders] = useState<DbMarketplaceOrder[]>([]);
  const [showPortfolioForm, setShowPortfolioForm] = useState(false);
  const [portfolioError, setPortfolioError] = useState("");
  const [savingSearchVisibility, setSavingSearchVisibility] = useState(false);
  const [searchVisibilityError, setSearchVisibilityError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showVerificationForm, setShowVerificationForm] = useState(false);
  const [verifSuccess, setVerifSuccess] = useState(false);

  // Every load gets a number; an answer for an older load (another account,
  // an earlier Try again) is dropped instead of filling the page.
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current += 1;
    },
    [],
  );

  const load = useCallback(async () => {
    if (!userId) return;
    const gen = ++generation.current;
    const current = () => gen === generation.current;
    setStatus("loading");
    setFailed(new Set());
    let p: DbProProfile | null;
    try {
      p = await getMyProProfile(userId, { throwOnError: true });
    } catch {
      if (current()) setStatus("error");
      return;
    }
    if (!current()) return;
    setProfile(p);
    if (!p) {
      setStatus("ready");
      return;
    }
    const strict = { throwOnError: true };
    const [svc, loc, port, rev, convos, unread, verif, eligible, bids, orders] =
      await Promise.allSettled([
        getProProfileServices(p.id, strict),
        getProProfileLocations(p.id, strict),
        getProPortfolio(p.id, strict),
        getProReviews(p.id, strict),
        getMyConversations(strict),
        getUnreadCount(strict),
        getMyVerificationRequests(p.id, strict),
        checkProLevelEligibility(p.id),
        fetchMyBids(p.id),
        fetchMyOrders(userId, "pro"),
      ]);
    if (!current()) return;
    const bad = new Set<Section>();
    if (svc.status === "fulfilled")
      setServices(
        svc.value.map((s) => s.service).filter(Boolean) as DbProService[],
      );
    else bad.add("services");
    if (loc.status === "fulfilled")
      setLocations(
        loc.value.map((l) => l.location).filter(Boolean) as DbProLocation[],
      );
    else bad.add("services");
    if (port.status === "fulfilled") setPortfolio(port.value);
    else bad.add("portfolio");
    if (rev.status === "fulfilled") setReviews(rev.value);
    else bad.add("reviews");
    if (convos.status === "fulfilled") setConversations(convos.value);
    else bad.add("conversations");
    if (unread.status === "fulfilled") setUnreadCount(unread.value);
    else {
      setUnreadCount(0);
      bad.add("unread");
    }
    if (verif.status === "fulfilled") setVerificationRequests(verif.value);
    else bad.add("verification");
    setProLevelEligible(eligible.status === "fulfilled" && eligible.value);
    if (bids.status === "fulfilled") setMyBids(bids.value);
    else bad.add("marketplace");
    if (orders.status === "fulfilled") setMyOrders(orders.value);
    else bad.add("marketplace");
    setFailed(bad);
    setStatus("ready");
  }, [userId]);

  useEffect(() => {
    // A different account must never see the previous one's dashboard.
    setProfile(null);
    setShowPortfolioForm(false);
    setShowVerificationForm(false);
    setVerifSuccess(false);
    setPortfolioError("");
    void load();
  }, [load]);

  async function refreshPortfolio(profileId: string) {
    const gen = generation.current;
    try {
      const port = await getProPortfolio(profileId, { throwOnError: true });
      if (gen === generation.current) setPortfolio(port);
    } catch {
      /* the list on screen stays; the change itself already succeeded */
    }
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8" role="status">
        <span className="sr-only">{t("Loading your dashboard…")}</span>
        <div className="h-32 animate-pulse rounded-xl bg-muted dark:bg-card" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-foreground dark:text-primary-foreground">
          {t("Sign in to access your dashboard")}
        </h1>
        <Link
          to={`/login/?redirect=${encodeURIComponent("/pro-connect/dashboard")}`}
          className="mt-4 inline-block text-brand-purple dark:text-brand-purple-lighter"
        >
          {t("Sign in")}
        </Link>
      </div>
    );
  }

  if (status === "loading") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8" role="status">
        <span className="sr-only">{t("Loading your dashboard…")}</span>
        <div className="h-32 animate-pulse rounded-xl bg-muted dark:bg-card" />
      </div>
    );
  }

  if (status === "error") {
    // A failed read is not "you have no profile": sending a professional to
    // create a second profile during an outage would split their reviews.
    return (
      <div role="alert" className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-foreground dark:text-primary-foreground">
          {t("We could not load your dashboard.")}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {t("Check your connection and try again.")}
        </p>
        <Button className="mt-6" onClick={() => void load()}>
          {t("Try again")}
        </Button>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-foreground dark:text-primary-foreground">
          {t("No professional profile found")}
        </h1>
        <p className="mt-2 text-muted-foreground dark:text-muted-foreground">
          {t("Create your professional profile to get started.")}
        </p>
        <Link
          to="/pro-connect/register/"
          className="mt-6 inline-block rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground"
        >
          {t("Create Professional Profile")}
        </Link>
      </div>
    );
  }

  const currentProfile = profile;
  const latestRequest = verificationRequests[0];
  const awaitingReview =
    latestRequest?.status === "pending" ||
    currentProfile.verification_status === "pending";
  const canRequestVerification =
    !awaitingReview &&
    !failed.has("verification") &&
    (currentProfile.verification_status === "unverified" ||
      currentProfile.verification_status === "rejected" ||
      currentProfile.verification_status === "more_info");
  const activeOrders = myOrders.filter(
    (o) => o.status !== "completed" && o.status !== "cancelled",
  );
  const years = currentProfile.years_experience ?? 0;
  const statusLabel = t(
    PROFILE_STATUS_LABELS[currentProfile.verification_status] ??
      currentProfile.verification_status,
  );

  async function handleToggleSearchIndexing() {
    if (!currentProfile || savingSearchVisibility) return;
    const next = currentProfile.allow_search_indexing === false;
    setSavingSearchVisibility(true);
    setSearchVisibilityError("");
    const ok = await updateProProfile(currentProfile.id, {
      allow_search_indexing: next,
    });
    setSavingSearchVisibility(false);
    if (!ok) {
      setSearchVisibilityError(
        t("Could not update search visibility. Please try again."),
      );
      return;
    }
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            allow_search_indexing: next,
            seo_indexable: next ? prev.seo_indexable : false,
          }
        : prev,
    );
  }

  async function handleDelete(item: DbProPortfolioItem) {
    if (
      !window.confirm(
        fill(t("Delete “{title}” from your portfolio?"), { title: item.title }),
      )
    )
      return;
    setDeletingId(item.id);
    setPortfolioError("");
    const ok = await deletePortfolioItem(item.id);
    setDeletingId(null);
    if (!ok) {
      setPortfolioError(
        fill(t("We could not delete “{title}”. Try again."), {
          title: item.title,
        }),
      );
      return;
    }
    setPortfolio((items) => items.filter((i) => i.id !== item.id));
    void refreshPortfolio(currentProfile.id);
  }

  async function refreshAfterVerification() {
    const gen = generation.current;
    try {
      const [reqs, p] = await Promise.all([
        getMyVerificationRequests(currentProfile.id, { throwOnError: true }),
        getMyProProfile(user!.id, { throwOnError: true }),
      ]);
      if (gen !== generation.current) return;
      setVerificationRequests(reqs);
      if (p) setProfile(p);
    } catch {
      /* the request went in; the badges catch up on the next visit */
    }
  }

  const failedLabels = [...failed].map((s) => t(SECTION_LABELS[s]));
  const reviewsLabel =
    currentProfile.rating_count === 1
      ? t("{count} review")
      : t("{count} reviews");

  return (
    <>
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: t("Home"), path: "/" },
          { label: t("Pro Connect"), path: "/pro-connect" },
          { label: t("Professional Dashboard") },
        ]}
        eyebrow={t("Pro Connect")}
        title={t("Professional Dashboard")}
        subtitle={t("Manage your profile, portfolio, and conversations")}
        actions={
          <Link
            to={`/pro-connect/${currentProfile.slug}/`}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-card-foreground dark:border-white/10 dark:text-muted-foreground/60"
          >
            <Eye aria-hidden="true" className="h-4 w-4" />
            {t("View public profile")}
          </Link>
        }
      />

      <Container className="max-w-4xl pb-12 pt-6">
        {failed.size > 0 && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300"
          >
            <p>
              {fill(t("Some sections could not load: {sections}."), {
                sections: failedLabels.join(", "),
              })}
            </p>
            <Button variant="outline" size="sm" onClick={() => void load()}>
              {t("Try again")}
            </Button>
          </div>
        )}

        {/* Quick Links */}
        <div className="mb-6 flex flex-wrap gap-2">
          <Link
            to="/worker-channels/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-purple/20 bg-primary/5 px-3 py-1.5 text-sm font-medium text-brand-purple transition-colors hover:bg-primary/10"
          >
            <Hash aria-hidden="true" className="h-4 w-4" />
            {t("Worker Channels")}
          </Link>
          <Link
            to="/messages/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted dark:border-white/10 dark:text-muted-foreground/80 dark:hover:bg-white/5"
          >
            <MessageSquare aria-hidden="true" className="h-4 w-4" />
            {t("Messages")}
          </Link>
          <Link
            to="/profile/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted dark:border-white/10 dark:text-muted-foreground/80 dark:hover:bg-white/5"
          >
            <Settings aria-hidden="true" className="h-4 w-4" />
            {t("My Profile")}
          </Link>
        </div>

        {/* Stats */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={<Award aria-hidden="true" className="h-4 w-4" />}
            label={t("Rating")}
            value={Number(currentProfile.rating_avg ?? 0).toLocaleString(
              locale,
              {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              },
            )}
            note={fill(reviewsLabel, {
              count: (currentProfile.rating_count ?? 0).toLocaleString(locale),
            })}
          />
          <StatCard
            icon={<MessageSquare aria-hidden="true" className="h-4 w-4" />}
            label={t("Messages")}
            value={
              failed.has("conversations") || failed.has("unread")
                ? "–"
                : (unreadCount > 0
                    ? unreadCount
                    : conversations.length
                  ).toLocaleString(locale)
            }
            note={
              failed.has("conversations") || failed.has("unread")
                ? t("Could not load")
                : unreadCount > 0
                  ? t("unread")
                  : conversations.length === 1
                    ? t("conversation")
                    : t("conversations")
            }
          />
          <StatCard
            icon={<Eye aria-hidden="true" className="h-4 w-4" />}
            label={t("Listed")}
            value={currentProfile.is_listed ? t("Yes") : t("No")}
            note={statusLabel}
          />
          <StatCard
            icon={<Briefcase aria-hidden="true" className="h-4 w-4" />}
            label={t("Experience")}
            value={fill(years === 1 ? t("{count} year") : t("{count} years"), {
              count: years.toLocaleString(locale),
            })}
            note={
              failed.has("portfolio")
                ? t("Could not load")
                : fill(
                    portfolio.length === 1
                      ? t("{count} portfolio item")
                      : t("{count} portfolio items"),
                    { count: portfolio.length.toLocaleString(locale) },
                  )
            }
          />
        </div>

        <ProfilePhotoCard
          profileId={currentProfile.id}
          photoUrl={currentProfile.profile_image_url}
          onUploaded={(url) =>
            setProfile((prev) =>
              prev ? { ...prev, profile_image_url: url } : prev,
            )
          }
        />

        {/* Profile status */}
        <div className="mb-8 rounded-xl border border-border bg-card p-5 dark:border-white/5 dark:bg-card">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground dark:text-primary-foreground">
                {currentProfile.display_name}
              </h2>
              <p className="text-sm text-muted-foreground dark:text-muted-foreground">
                {currentProfile.business_name || t("No business name set")}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <span
                  className={classNames(
                    "rounded-full px-2.5 py-0.5 text-xs font-medium",
                    currentProfile.availability === "available"
                      ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
                      : currentProfile.availability === "busy"
                        ? "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400"
                        : "bg-muted text-muted-foreground dark:bg-white/5 dark:text-muted-foreground",
                  )}
                >
                  {t(
                    AVAILABILITY_LABELS[currentProfile.availability] ??
                      currentProfile.availability,
                  )}
                </span>
                {currentProfile.verification_status === "verified" && (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                    {t("Verified")}
                  </span>
                )}
              </div>
            </div>
            <Link
              to="/pro-connect/register/"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:border-brand-purple hover:text-brand-purple dark:border-white/10 dark:text-muted-foreground/80"
            >
              <Settings aria-hidden="true" className="h-4 w-4" />
              {t("Edit Profile")}
            </Link>
          </div>

          {/* Search engine visibility opt-out control */}
          <div className="mt-4 flex flex-col gap-2 rounded-lg border border-border bg-muted/40 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-white/5">
            <div>
              <p className="text-sm font-medium text-foreground dark:text-primary-foreground">
                {t("Search engine visibility")}
              </p>
              <p className="text-xs text-muted-foreground">
                {currentProfile.allow_search_indexing === false
                  ? t("Hidden from Google and AI search at your request.")
                  : isProProfileIndexable(currentProfile, {
                        services,
                        locations,
                      })
                    ? t("Your verified profile can appear in Google and AI search.")
                    : !hasProfilePhoto(currentProfile)
                      ? t("Add a profile photo to appear in search and get matched.")
                      : t("Add a bio, trade, service area, and verification to appear in search.")}
              </p>
              {searchVisibilityError && (
                <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {searchVisibilityError}
                </p>
              )}
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={currentProfile.allow_search_indexing !== false}
              disabled={savingSearchVisibility}
              onClick={handleToggleSearchIndexing}
              className={classNames(
                "inline-flex shrink-0 items-center justify-center rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-60",
                currentProfile.allow_search_indexing !== false
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : "border-border bg-card text-muted-foreground hover:bg-muted dark:border-white/10 dark:text-muted-foreground/80",
              )}
            >
              {currentProfile.allow_search_indexing !== false
                ? t("Hide from search")
                : t("Allow search indexing")}
            </button>
          </div>

          {failed.has("services") && (
            <p
              role="alert"
              className="mt-4 text-sm text-red-600 dark:text-red-400"
            >
              {t("Your services and service areas could not load.")}
            </p>
          )}

          {services.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium text-muted-foreground dark:text-muted-foreground">
                {t("Services")}
              </p>
              <ul className="flex flex-wrap gap-1.5">
                {services.map((s) => (
                  <li
                    key={s.id}
                    className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground dark:bg-white/5 dark:text-muted-foreground/80"
                  >
                    {s.name}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(locations.length > 0 ||
            currentProfile.service_area_text ||
            currentProfile.country) && (
            <div className="mt-3">
              <p className="mb-2 text-xs font-medium text-muted-foreground dark:text-muted-foreground">
                {t("Service Areas")}
              </p>
              <ul className="flex flex-wrap gap-1.5">
                {currentProfile.service_area_text && (
                  <li className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
                    {currentProfile.service_area_text}
                  </li>
                )}
                {currentProfile.country && (
                  <li className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
                    {proConnectCountryName(currentProfile.country)}
                  </li>
                )}
                {locations.map((l) => (
                  <li
                    key={l.id}
                    className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground dark:bg-white/5 dark:text-muted-foreground/80"
                  >
                    <MapPin
                      aria-hidden="true"
                      className="mr-1 inline h-3 w-3"
                    />
                    {[l.area, l.city, l.state].filter(Boolean).join(", ")}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* A worker registers without a NIN; the badge is what adding it
            earns, so this is the one place the worker is told so. */}
        <div id="verification">
          <IdentityBadgePrompt profile={currentProfile} />
        </div>

        {/* Verification Status */}
        <section
          aria-labelledby="verification-heading"
          className="mb-8 rounded-xl border border-border bg-card p-5 dark:border-white/5 dark:bg-card"
        >
          <h2
            id="verification-heading"
            className="mb-4 text-base font-semibold text-foreground dark:text-primary-foreground"
          >
            {t("Verification Status")}
          </h2>
          <ol className="flex flex-wrap items-start gap-4">
            <VerificationStep
              step={1}
              done={!!currentProfile.contact_verified_at}
              tone="emerald"
              title={t("Contact Verified")}
              note={
                currentProfile.contact_verified_at
                  ? fill(t("Verified {date}"), {
                      date: formatDate(currentProfile.contact_verified_at),
                    })
                  : t("Email & phone confirmation")
              }
              t={t}
            />
            <VerificationStep
              step={2}
              done={!!currentProfile.identity_verified_at}
              tone="blue"
              title={t("FRELUX Verified")}
              note={
                currentProfile.identity_verified_at
                  ? t("Identity verified")
                  : t("Identity & profile review")
              }
              t={t}
            />
            <VerificationStep
              step={3}
              done={!!currentProfile.pro_level}
              tone="amber"
              title={t("FRELUX Pro")}
              note={
                currentProfile.pro_level
                  ? t("Top professional")
                  : proLevelEligible
                    ? t("Eligible, contact support")
                    : t("Build your reputation")
              }
              t={t}
            />
          </ol>

          <div className="mt-4">
            <p className="text-sm text-muted-foreground dark:text-muted-foreground">
              {t("Status:")}{" "}
              <span
                className={classNames(
                  "font-medium",
                  currentProfile.verification_status === "verified"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : currentProfile.verification_status === "pending"
                      ? "text-amber-600 dark:text-amber-400"
                      : currentProfile.verification_status === "rejected" ||
                          currentProfile.verification_status === "suspended"
                        ? "text-red-600 dark:text-red-400"
                        : currentProfile.verification_status === "more_info"
                          ? "text-blue-600 dark:text-blue-400"
                          : "text-muted-foreground",
                )}
              >
                {statusLabel}
              </span>
            </p>
            {failed.has("verification") && (
              <p
                role="alert"
                className="mt-2 text-sm text-red-600 dark:text-red-400"
              >
                {t(
                  "Your verification requests could not load. Try again above before sending a new one.",
                )}
              </p>
            )}
            {currentProfile.verification_status === "more_info" &&
              latestRequest?.more_info_request && (
                <div className="mt-2 rounded-lg bg-blue-50 p-3 dark:bg-blue-500/10">
                  <p className="text-sm text-blue-700 dark:text-blue-400">
                    <strong>{t("Action needed:")}</strong>{" "}
                    {latestRequest.more_info_request}
                  </p>
                </div>
              )}
            {currentProfile.verification_status === "rejected" &&
              latestRequest?.rejection_reason && (
                <div className="mt-2 rounded-lg bg-red-50 p-3 dark:bg-red-500/10">
                  <p className="text-sm text-red-700 dark:text-red-400">
                    <strong>{t("Reason:")}</strong>{" "}
                    {latestRequest.rejection_reason}
                  </p>
                </div>
              )}
            {awaitingReview && !verifSuccess && (
              <p className="mt-2 text-sm text-amber-700 dark:text-amber-400">
                {t(
                  "Your verification request is waiting for an admin to review it.",
                )}
              </p>
            )}
          </div>

          {canRequestVerification && (
            <Button
              variant="ghost"
              aria-expanded={showVerificationForm}
              onClick={() => {
                setShowVerificationForm((v) => !v);
                setVerifSuccess(false);
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              {showVerificationForm ? t("Cancel") : t("Request Verification")}
            </Button>
          )}

          {showVerificationForm && canRequestVerification && (
            <VerificationForm
              profile={currentProfile}
              t={t}
              onSubmitted={() => {
                setShowVerificationForm(false);
                setVerifSuccess(true);
                setVerificationRequests((reqs) => [
                  { status: "pending" } as DbProVerificationRequest,
                  ...reqs,
                ]);
                void refreshAfterVerification();
              }}
            />
          )}

          {verifSuccess && (
            <div
              role="status"
              className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/10"
            >
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                {t(
                  "Verification request submitted! An admin will review your request shortly.",
                )}
              </p>
            </div>
          )}
        </section>

        <ProCredentialManager profileId={currentProfile.id} />

        {/* Portfolio management */}
        <section aria-labelledby="portfolio-heading" className="mb-8">
          <div className="mb-4 flex items-center justify-between">
            <h2
              id="portfolio-heading"
              className="text-lg font-semibold text-foreground dark:text-primary-foreground"
            >
              {t("Portfolio")}
            </h2>
            {!failed.has("portfolio") && (
              <Button
                variant="ghost"
                aria-expanded={showPortfolioForm}
                onClick={() => setShowPortfolioForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
              >
                {showPortfolioForm ? (
                  <X aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <Plus aria-hidden="true" className="h-4 w-4" />
                )}
                {showPortfolioForm ? t("Close") : t("Add Item")}
              </Button>
            )}
          </div>

          {showPortfolioForm && (
            <PortfolioForm
              profileId={currentProfile.id}
              onAdded={() => {
                setShowPortfolioForm(false);
                void refreshPortfolio(currentProfile.id);
              }}
            />
          )}

          {portfolioError && (
            <p
              role="alert"
              className="mb-3 text-sm text-red-600 dark:text-red-400"
            >
              {portfolioError}
            </p>
          )}

          {failed.has("portfolio") ? (
            <SectionError t={t} />
          ) : portfolio.length === 0 ? (
            <p className="rounded-xl border border-border bg-card py-8 text-center text-sm text-muted-foreground dark:border-white/5 dark:bg-card dark:text-muted-foreground">
              {t(
                "No portfolio items yet. Add your first project to showcase your work.",
              )}
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              {portfolio.map((item) => (
                <li
                  key={item.id}
                  className="group relative overflow-hidden rounded-xl border border-border dark:border-white/5"
                >
                  {item.image_urls?.[0] && (
                    <img
                      src={item.image_urls[0]}
                      alt={item.title}
                      className="aspect-square w-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  )}
                  <div className="p-3">
                    <p className="truncate text-sm font-medium text-foreground dark:text-primary-foreground">
                      {item.title}
                    </p>
                    {item.category && (
                      <p className="truncate text-xs text-muted-foreground">
                        {item.category}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    aria-label={fill(t("Delete {title}"), {
                      title: item.title,
                    })}
                    disabled={deletingId === item.id}
                    onClick={() => void handleDelete(item)}
                    className="absolute right-2 top-2 rounded-lg bg-white/80 p-1.5 text-red-500 transition-opacity focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 dark:bg-background/80"
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent conversations */}
        <section aria-labelledby="conversations-heading" className="mb-8">
          <h2
            id="conversations-heading"
            className="mb-4 text-lg font-semibold text-foreground dark:text-primary-foreground"
          >
            {t("Recent Conversations")}
          </h2>
          {failed.has("conversations") ? (
            <SectionError t={t} />
          ) : conversations.length === 0 ? (
            <p className="rounded-xl border border-border bg-card py-8 text-center text-sm text-muted-foreground dark:border-white/5 dark:bg-card dark:text-muted-foreground">
              {t(
                "No conversations yet. When customers message you, they'll appear here.",
              )}
            </p>
          ) : (
            <ul className="space-y-2">
              {conversations.slice(0, 5).map((convo) => (
                <li key={convo.id}>
                  <Link
                    to={`/messages/${convo.id}/`}
                    className="flex items-center justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:border-brand-purple/30 dark:border-white/5 dark:bg-card"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground dark:text-primary-foreground">
                        {convo.other_party?.display_name ||
                          convo.professional?.display_name ||
                          t("Customer")}
                      </p>
                      <p className="truncate text-xs text-muted-foreground dark:text-muted-foreground">
                        {convo.last_message ||
                          (convo.last_message_at
                            ? formatDate(convo.last_message_at, {
                                day: "numeric",
                                month: "short",
                              })
                            : t("No messages yet"))}
                      </p>
                    </div>
                    {(convo.unread_count ?? 0) > 0 && (
                      <span className="ml-2 shrink-0 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                        {fill(t("{count} unread"), {
                          count: (convo.unread_count ?? 0).toLocaleString(
                            locale,
                          ),
                        })}
                      </span>
                    )}
                    <MessageSquare
                      aria-hidden="true"
                      className="ml-2 h-5 w-5 shrink-0 text-muted-foreground"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Reviews */}
        <section aria-labelledby="reviews-heading" className="mb-8">
          <h2
            id="reviews-heading"
            className="mb-4 text-lg font-semibold text-foreground dark:text-primary-foreground"
          >
            {t("Reviews About You")}
          </h2>
          {failed.has("reviews") ? (
            <SectionError t={t} />
          ) : reviews.length === 0 ? (
            <p className="rounded-xl border border-border bg-card py-8 text-center text-sm text-muted-foreground dark:border-white/5 dark:bg-card dark:text-muted-foreground">
              {t(
                "No reviews yet. Reviews appear after customers work with you.",
              )}
            </p>
          ) : (
            <ul className="space-y-3">
              {reviews.map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  t={t}
                  formatDate={formatDate}
                  onResponded={(text) =>
                    setReviews((rs) =>
                      rs.map((r) =>
                        r.id === review.id
                          ? {
                              ...r,
                              professional_response: text,
                              professional_response_at:
                                new Date().toISOString(),
                            }
                          : r,
                      ),
                    )
                  }
                />
              ))}
            </ul>
          )}
        </section>

        {/* Marketplace, My Bids */}
        <section aria-labelledby="bids-heading" className="mb-8">
          <div className="mb-4 flex items-center justify-between">
            <h2
              id="bids-heading"
              className="flex items-center gap-2 text-lg font-semibold text-foreground dark:text-primary-foreground"
            >
              <ShoppingBag
                aria-hidden="true"
                className="h-5 w-5 text-brand-purple"
              />
              {t("Marketplace Bids")}
            </h2>
            <Link
              to="/marketplace/"
              className="inline-flex items-center gap-1 text-sm font-medium text-brand-purple hover:text-brand-purple-dark"
            >
              {t("Browse Jobs")}
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>
          {failed.has("marketplace") ? (
            <SectionError t={t} />
          ) : myBids.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-6 text-center dark:border-white/5 dark:bg-card">
              <p className="text-sm text-muted-foreground dark:text-muted-foreground">
                {t("You haven't placed any bids yet.")}
              </p>
              <Link
                to="/marketplace/"
                className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-brand-purple hover:text-brand-purple-dark"
              >
                <ShoppingBag aria-hidden="true" className="h-4 w-4" />
                {t("Browse open jobs")}
              </Link>
            </div>
          ) : (
            <ul className="space-y-2">
              {myBids.slice(0, 5).map((bid) => (
                <li key={bid.id}>
                  <Link
                    to={`/marketplace/${bid.listing_id}/`}
                    className="flex items-center justify-between rounded-lg border border-border bg-card p-3 transition-colors hover:border-brand-purple/30 dark:border-white/5 dark:bg-card"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground dark:text-primary-foreground">
                        {bid.listing?.title || t("Untitled job")}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {fill(t("Bid: {amount} · {date}"), {
                          amount: formatByCode(
                            bid.proposed_price,
                            bid.listing?.currency || "NGN",
                          ),
                          date: formatDate(bid.created_at),
                        })}
                      </p>
                    </div>
                    <span
                      className={classNames(
                        "ml-2 shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold",
                        bid.status === "accepted"
                          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
                          : bid.status === "rejected"
                            ? "bg-red-50 text-red-500 dark:bg-red-500/10 dark:text-red-400"
                            : "bg-muted text-muted-foreground dark:bg-white/5 dark:text-muted-foreground",
                      )}
                    >
                      {t(BID_STATUS_LABELS[bid.status] ?? bid.status)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Marketplace, Active Orders: only when some order is still open. */}
        {!failed.has("marketplace") && activeOrders.length > 0 && (
          <section aria-labelledby="orders-heading" className="mb-8">
            <h2
              id="orders-heading"
              className="mb-4 flex items-center gap-2 text-lg font-semibold text-foreground dark:text-primary-foreground"
            >
              <Briefcase
                aria-hidden="true"
                className="h-5 w-5 text-brand-purple"
              />
              {t("Active Orders")}
            </h2>
            <ul className="space-y-2">
              {activeOrders.slice(0, 5).map((order) => (
                <li key={order.id}>
                  <Link
                    to={`/marketplace/orders/${order.id}/`}
                    className="flex items-center justify-between rounded-lg border border-border bg-card p-3 transition-colors hover:border-brand-purple/30 dark:border-white/5 dark:bg-card"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground dark:text-primary-foreground">
                        {order.listing?.title || t("Untitled job")}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {order.order_number} ·{" "}
                        {formatByCode(order.agreed_price, order.currency)}
                      </p>
                    </div>
                    <span
                      className={classNames(
                        "ml-2 inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold",
                        order.status === "in_progress"
                          ? "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400"
                          : order.status === "pending_start"
                            ? "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400"
                            : "bg-muted text-muted-foreground dark:bg-white/5 dark:text-muted-foreground",
                      )}
                    >
                      {order.status === "in_progress" && (
                        <Clock aria-hidden="true" className="h-3 w-3" />
                      )}
                      {t(
                        ORDER_STATUS_LABELS[order.status] ??
                          order.status.replace(/_/g, " "),
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>
    </>
  );
}

function StatCard({
  icon,
  label,
  value,
  note,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 dark:border-white/5 dark:bg-card">
      <div className="flex items-center gap-2 text-muted-foreground">
        {icon}
        <span className="text-xs">{label}</span>
      </div>
      <p className="mt-2 text-2xl font-bold text-foreground dark:text-primary-foreground">
        {value}
      </p>
      <p className="text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

const STEP_TONES = {
  emerald:
    "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400",
  blue: "bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400",
  amber: "bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400",
} as const;

function VerificationStep({
  step,
  done,
  tone,
  title,
  note,
  t,
}: {
  step: number;
  done: boolean;
  tone: keyof typeof STEP_TONES;
  title: string;
  note: string;
  t: Translate;
}) {
  return (
    <li className="flex items-center gap-2">
      <span
        aria-hidden="true"
        className={classNames(
          "flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold",
          done
            ? STEP_TONES[tone]
            : "bg-muted text-muted-foreground dark:bg-white/5",
        )}
      >
        {done ? "✓" : step}
      </span>
      <div>
        <p className="text-sm font-medium text-foreground dark:text-primary-foreground">
          {title}
          <span className="sr-only"> ({done ? t("done") : t("not yet")})</span>
        </p>
        <p className="text-xs text-muted-foreground">{note}</p>
      </div>
    </li>
  );
}

function VerificationForm({
  profile,
  t,
  onSubmitted,
}: {
  profile: DbProProfile;
  t: Translate;
  onSubmitted: () => void;
}) {
  const isNigeria = (profile.country ?? "").toUpperCase() === "NG";
  const [type, setType] = useState<"contact" | "identity">("contact");
  const [name, setName] = useState(profile.display_name ?? "");
  const [business, setBusiness] = useState(profile.business_name ?? "");
  const [years, setYears] = useState(
    profile.years_experience != null ? String(profile.years_experience) : "",
  );
  const [idType, setIdType] = useState(isNigeria ? "nin" : "national_id");
  const [idNumber, setIdNumber] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const sending = useRef(false);

  async function submit() {
    if (sending.current) return;
    const cleanName = name.trim();
    if (!cleanName) return setError(t("Please enter your professional name."));
    const yearsText = years.trim();
    let yearsValue: number | undefined;
    if (yearsText) {
      const n = Number(yearsText);
      if (!/^\d+$/.test(yearsText) || n > MAX_YEARS)
        return setError(
          fill(
            t("Years of experience must be a whole number from 0 to {max}."),
            { max: MAX_YEARS },
          ),
        );
      yearsValue = n;
    }
    const cleanId = idNumber.replace(/[\s-]/g, "");
    if (type === "identity") {
      if (!cleanId) return setError(t("Please enter your ID document number."));
      if (idType === "nin" && !/^\d{11}$/.test(cleanId))
        return setError(t("A Nigerian NIN is 11 digits."));
    }
    sending.current = true;
    setSubmitting(true);
    setError("");
    let req: DbProVerificationRequest | null = null;
    try {
      req = await createVerificationRequest(profile.id, {
        request_type: type,
        professional_name: cleanName,
        business_name: business.trim() || undefined,
        years_experience: yearsValue,
        identity_document_type: type === "identity" ? idType : undefined,
        identity_document_number: type === "identity" ? cleanId : undefined,
        category_id: profile.category_id || undefined,
      });
    } catch {
      req = null;
    }
    sending.current = false;
    setSubmitting(false);
    if (req) onSubmitted();
    else
      setError(t("Failed to submit verification request. Please try again."));
  }

  const field =
    "w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background";
  const labelCls =
    "mb-1 block text-xs font-medium text-muted-foreground dark:text-muted-foreground/80";
  const typeButton = (
    value: "contact" | "identity",
    title: string,
    note: string,
  ) => (
    <Button
      type="button"
      variant="ghost"
      aria-pressed={type === value}
      onClick={() => setType(value)}
      className={classNames(
        "h-auto min-w-0 flex-col items-start rounded-lg border p-3 text-left text-sm transition-colors",
        type === value
          ? "border-brand-purple bg-primary/5 text-brand-purple"
          : "border-border text-muted-foreground dark:border-white/10",
      )}
    >
      <span className="block whitespace-normal break-words font-semibold">
        {title}
      </span>
      <span className="block whitespace-normal break-words text-xs">
        {note}
      </span>
    </Button>
  );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="mt-4 rounded-xl border border-border bg-card p-5 dark:border-white/5 dark:bg-card"
    >
      <h3 className="mb-4 text-base font-semibold text-foreground dark:text-primary-foreground">
        {t("Request Verification")}
      </h3>
      <fieldset className="mb-4">
        <legend className="mb-2 block text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
          {t("Verification Type")}
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {typeButton(
            "contact",
            t("Level 1: Contact"),
            t("Verify your contact info & profile"),
          )}
          {typeButton(
            "identity",
            t("Level 2: Identity"),
            t("Verify your identity (NIN/ID)"),
          )}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="verif-name" className={labelCls}>
            {t("Professional Name *")}
          </label>
          <input
            id="verif-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("Your full name")}
            className={field}
          />
        </div>
        <div>
          <label htmlFor="verif-business" className={labelCls}>
            {t("Business Name")}
          </label>
          <input
            id="verif-business"
            type="text"
            value={business}
            onChange={(e) => setBusiness(e.target.value)}
            placeholder={t("Optional")}
            className={field}
          />
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor="verif-years" className={labelCls}>
          {t("Years of Experience")}
        </label>
        <input
          id="verif-years"
          type="number"
          inputMode="numeric"
          min={0}
          max={MAX_YEARS}
          step={1}
          value={years}
          onChange={(e) => setYears(e.target.value)}
          placeholder={t("e.g. 5")}
          className={field}
        />
      </div>

      {type === "identity" && (
        <div className="mt-3 space-y-3 rounded-lg bg-muted/50 p-3 dark:bg-white/5">
          <div>
            <label htmlFor="verif-id-type" className={labelCls}>
              {t("ID Document Type *")}
            </label>
            <select
              id="verif-id-type"
              value={idType}
              onChange={(e) => setIdType(e.target.value)}
              className={field}
            >
              {isNigeria && (
                <option value="nin">{t("National ID (NIN)")}</option>
              )}
              <option value="national_id">{t("National ID")}</option>
              <option value="drivers_license">{t("Driver's License")}</option>
              <option value="international_passport">
                {t("International Passport")}
              </option>
              <option value="voters_card">{t("Voter's Card")}</option>
            </select>
          </div>
          <div>
            <label htmlFor="verif-id-number" className={labelCls}>
              {t("ID Document Number *")}
            </label>
            <input
              id="verif-id-number"
              type="text"
              autoComplete="off"
              inputMode={idType === "nin" ? "numeric" : undefined}
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
              placeholder={t("Enter your ID number")}
              aria-describedby="verif-id-note"
              className={field}
            />
            <p
              id="verif-id-note"
              className="mt-1 text-xs text-muted-foreground"
            >
              {t(
                "Your ID number is stored securely and only visible to FRELUX administrators.",
              )}
            </p>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <Button
        type="submit"
        variant="ghost"
        disabled={submitting}
        className="mt-4 w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
      >
        {submitting ? t("Submitting…") : t("Submit Verification Request")}
      </Button>
    </form>
  );
}

function ReviewCard({
  review,
  t,
  formatDate,
  onResponded,
}: {
  review: DbProReview;
  t: Translate;
  formatDate: (iso: string) => string;
  onResponded: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const boxId = `review-reply-${review.id}`;

  async function post() {
    const text = reply.trim();
    if (!text) return setError(t("Write a response first."));
    setSaving(true);
    setError("");
    let ok = false;
    try {
      ok = await respondToReview(review.id, text);
    } catch {
      ok = false;
    }
    setSaving(false);
    if (!ok) return setError(t("We could not save your response. Try again."));
    setOpen(false);
    onResponded(text);
  }

  return (
    <li className="rounded-xl border border-border bg-card p-4 dark:border-white/5 dark:bg-card">
      <div className="flex items-center gap-2">
        <span
          role="img"
          aria-label={fill(t("{rating} out of 5 stars"), {
            rating: review.rating,
          })}
          className="flex gap-0.5"
        >
          {[1, 2, 3, 4, 5].map((s) => (
            <span
              key={s}
              aria-hidden="true"
              className={
                s <= review.rating
                  ? "text-amber-400"
                  : "text-muted-foreground/60 dark:text-card-foreground"
              }
            >
              ●
            </span>
          ))}
        </span>
        <span className="text-xs text-muted-foreground">
          {formatDate(review.created_at)}
        </span>
      </div>
      {review.review_text && (
        <p className="mt-2 text-sm text-muted-foreground dark:text-muted-foreground/80">
          {review.review_text}
        </p>
      )}
      {review.professional_response ? (
        <div className="mt-3 rounded-lg bg-muted/50 p-3 dark:bg-white/5">
          <p className="text-xs text-muted-foreground">{t("Your response:")}</p>
          <p className="mt-1 text-sm text-muted-foreground dark:text-muted-foreground/80">
            {review.professional_response}
          </p>
        </div>
      ) : open ? (
        <div className="mt-3 space-y-2">
          <label
            htmlFor={boxId}
            className="block text-xs font-medium text-muted-foreground"
          >
            {t("Your response")}
          </label>
          <textarea
            id={boxId}
            rows={3}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            className="w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background"
          />
          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button size="sm" disabled={saving} onClick={() => void post()}>
              {saving ? t("Saving…") : t("Post response")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={saving}
              onClick={() => {
                setOpen(false);
                setError("");
              }}
            >
              {t("Cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="ghost"
          onClick={() => setOpen(true)}
          className="mt-2 text-xs text-brand-purple dark:text-brand-purple-lighter"
        >
          {t("Respond to this review")}
        </Button>
      )}
    </li>
  );
}

// -- Portfolio form --
/** Mirrors the pro-portfolio bucket limits (migration 20270102190000). */
const PORTFOLIO_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];
const PORTFOLIO_MAX_BYTES = 10 * 1024 * 1024;

function PortfolioForm({
  profileId,
  onAdded,
}: {
  profileId: string;
  onAdded: () => void;
}) {
  const { t } = useLanguage();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  // Several photos upload at once; count them so the first to finish does
  // not switch "Uploading…" off while the others are still going.
  const [uploads, setUploads] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleUpload(file: File) {
    // The bucket accepts images up to 10 MB only; say so before uploading
    // instead of showing a generic failure.
    if (!PORTFOLIO_IMAGE_TYPES.includes(file.type) || file.size > PORTFOLIO_MAX_BYTES) {
      setError(
        fill(t("{file} must be a JPG, PNG, WebP, AVIF or GIF image under 10 MB."), {
          file: file.name,
        }),
      );
      return;
    }
    setUploads((n) => n + 1);
    const fileExt = file.name.split(".").pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${fileExt}`;
    const filePath = `${profileId}/${fileName}`;
    try {
      const { error: upErr } = await supabase.storage
        .from("pro-portfolio")
        .upload(filePath, file);
      if (upErr) throw upErr;
      const { data } = supabase.storage
        .from("pro-portfolio")
        .getPublicUrl(filePath);
      setImageUrls((urls) => [...urls, data.publicUrl]);
    } catch {
      setError(
        fill(t("{file} could not be uploaded. Try again."), {
          file: file.name,
        }),
      );
    } finally {
      setUploads((n) => n - 1);
    }
  }

  async function handleSubmit() {
    if (!title.trim() || imageUrls.length === 0 || uploads > 0) return;
    setSaving(true);
    setError("");
    let ok = false;
    try {
      ok = await addPortfolioItem(profileId, {
        title: title.trim(),
        description: description.trim() || undefined,
        category: category.trim() || undefined,
        image_urls: imageUrls,
      });
    } catch {
      ok = false;
    }
    setSaving(false);
    if (!ok) {
      // Keep everything typed and uploaded so Try again is one click.
      setError(t("We could not add this project. Try again."));
      return;
    }
    setTitle("");
    setDescription("");
    setCategory("");
    setImageUrls([]);
    onAdded();
  }

  const field =
    "w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background";

  return (
    <div className="mb-4 rounded-xl border border-border bg-muted/50 p-4 dark:border-white/5 dark:bg-white/5">
      <h3 className="mb-3 text-sm font-semibold text-foreground dark:text-primary-foreground">
        {t("Add a portfolio project")}
      </h3>
      <WorkerSafetyNotice variant="full" className="mb-4" />
      <div className="space-y-3">
        <input
          type="text"
          aria-label={t("Project title *")}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t("Project title *")}
          className={field}
        />
        <textarea
          aria-label={t("Project description")}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t("Project description")}
          rows={2}
          className={field}
        />
        <input
          type="text"
          aria-label={t("Category (e.g. Painting, Tiling)")}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder={t("Category (e.g. Painting, Tiling)")}
          className={field}
        />
        <div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border px-4 py-3 text-sm text-muted-foreground focus-within:ring-2 focus-within:ring-brand-purple dark:border-white/10">
            <input
              type="file"
              accept={PORTFOLIO_IMAGE_TYPES.join(",")}
              multiple
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                setError("");
                files.forEach((f) => void handleUpload(f));
              }}
              className="sr-only"
            />
            <Plus aria-hidden="true" className="h-4 w-4" />
            {uploads > 0 ? t("Uploading…") : t("Upload images")}
          </label>
          {imageUrls.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {imageUrls.map((url, i) => (
                <li key={url} className="relative">
                  <img
                    src={url}
                    alt={fill(t("Photo {n}"), { n: i + 1 })}
                    className="h-16 w-16 rounded-lg object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                  <button
                    type="button"
                    aria-label={fill(t("Remove photo {n}"), { n: i + 1 })}
                    onClick={() =>
                      setImageUrls((urls) => urls.filter((u) => u !== url))
                    }
                    className="absolute -right-1.5 -top-1.5 rounded-full bg-background p-0.5 text-muted-foreground shadow"
                  >
                    <X aria-hidden="true" className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <Button
          variant="default"
          onClick={() => void handleSubmit()}
          disabled={
            !title.trim() || imageUrls.length === 0 || saving || uploads > 0
          }
          className="w-full rounded-lg py-2.5 text-sm font-semibold disabled:opacity-50"
        >
          {saving ? t("Saving…") : t("Add to portfolio")}
        </Button>
      </div>
    </div>
  );
}
