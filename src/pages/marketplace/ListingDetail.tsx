import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  MapPin,
  Clock,
  Users,
  Eye,
  Loader2,
  Send,
  Check,
  X,
  ShieldCheck,
  Briefcase,
  Calendar,
} from "lucide-react";
import {
  fetchListing,
  fetchBidsForListing,
  createBid,
  updateBidStatus,
  incrementListingView,
} from "@/lib/marketplace";
import { useAuth } from "@/lib/auth";
import type {
  DbMarketplaceListing,
  DbMarketplaceBid,
} from "@/types/marketplace";
import {
  PROJECT_TYPE_LABELS,
  LISTING_STATUS_LABELS,
} from "@/types/marketplace";
import { classNames } from "@/lib/utils";
import { useSeo } from "@/lib/seo";
import AdSlot from "@/components/ui/AdSlot";
import { getSafeError } from "@/lib/safeError";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";
import {
  formatByCode,
  getCurrencySymbol,
} from "@/lib/international/currency-format";
import PageHeader from "@/components/ui/PageHeader";
import Container from "@/components/ui/Container";

function formatBudget(
  min: number | null,
  max: number | null,
  currency: string,
  t: (key: string) => string = (k) => k,
) {
  // Per-item currency from the listing row: format through the
  // central currency layer so non-NGN budgets render their real symbol.
  if (min && max)
    return `${formatByCode(min, currency)} – ${formatByCode(max, currency)}`;
  if (min) return `${t("From")} ${formatByCode(min, currency)}`;
  if (max) return `${t("Up to")} ${formatByCode(max, currency)}`;
  return t("Budget negotiable");
}

/** "1 day", "7 days". */
function daysLabel(n: number, t: (key: string) => string) {
  return n === 1 ? t("1 day") : `${n} ${t("days")}`;
}

/** PostgREST's "no row" answer from `.single()`. */
function isNotFound(e: unknown) {
  return (
    !!e && typeof e === "object" && (e as { code?: string }).code === "PGRST116"
  );
}

function isDuplicate(e: unknown) {
  return (
    !!e && typeof e === "object" && (e as { code?: string }).code === "23505"
  );
}

type LoadState = "loading" | "ready" | "notfound" | "error";

export default function ListingDetail() {
  const { t } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [listing, setListing] = useState<DbMarketplaceListing | null>(null);
  const [bids, setBids] = useState<DbMarketplaceBid[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [bidsError, setBidsError] = useState(false);
  const [showBidForm, setShowBidForm] = useState(false);
  const [bidPrice, setBidPrice] = useState("");
  const [bidTimeline, setBidTimeline] = useState("");
  const [bidMessage, setBidMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [confirmingBidId, setConfirmingBidId] = useState<string | null>(null);
  // One server action at a time: a double tap must not send a bid (or an
  // accept / decline) twice.
  const busy = useRef(false);
  // The view is counted once per job, not again on every reload or retry.
  const viewCountedFor = useRef<string | null>(null);
  // The signed-in user's pro profile: undefined until known (or when the
  // lookup failed), null when they have none.
  const [myProId, setMyProId] = useState<string | null | undefined>(
    undefined,
  );
  const userId = user?.id;
  useEffect(() => {
    setMyProId(undefined);
    if (!userId) return;
    let live = true;
    (async () => {
      try {
        const { supabase } = await import("@/lib/supabase");
        const { data, error: e } = await supabase
          .from("pro_profiles")
          .select("id")
          .eq("user_id", userId)
          .maybeSingle();
        if (live && !e) setMyProId(data?.id ?? null);
      } catch {
        /* unknown: the bid form checks again on submit */
      }
    })();
    return () => {
      live = false;
    };
  }, [userId]);

  const indexable =
    loadState === "ready" &&
    !!listing &&
    listing.seo_indexable !== false &&
    !listing.admin_removed &&
    listing.is_active !== false;
  const countryCode =
    listing?.location_country && /^[A-Z]{2}$/.test(listing.location_country)
      ? listing.location_country
      : null;

  useSeo({
    title:
      listing?.seo_title || listing?.title || "Job Details, FRELUX Marketplace",
    description:
      listing?.seo_description ||
      (listing?.description
        ? listing.description.slice(0, 160)
        : "View this construction job listing on FRELUX Marketplace and submit your bid."),
    canonicalPath: `/marketplace/${id}/`,
    noIndex: !indexable,
    // Only an open, indexable job is a live JobPosting.
    structuredData:
      listing && indexable && listing.status === "open"
      ? {
          "@context": "https://schema.org",
          "@type": "JobPosting",
          title: listing.title,
          description: listing.description || listing.title,
          datePosted: listing.created_at,
          ...(listing.budget_min
            ? {
                baseSalary: {
                  "@type": "MonetaryAmount",
                  currency: listing.currency,
                  minValue: listing.budget_min,
                  ...(listing.budget_max
                    ? { maxValue: listing.budget_max }
                    : {}),
                },
              }
            : {}),
          ...(listing.location_city || listing.location_state
            ? {
                jobLocation: {
                  "@type": "Place",
                  address: {
                    addressLocality: listing.location_city || "",
                    addressRegion: listing.location_state || "",
                    ...(countryCode ? { addressCountry: countryCode } : {}),
                  },
                },
              }
            : {}),
        }
      : undefined,
  });

  // `quiet` reloads after an action keep the page on screen.
  const load = useCallback(
    async (quiet = false) => {
      if (!id) return;
      if (!quiet) setLoadState("loading");
      const [l, b] = await Promise.allSettled([
        fetchListing(id),
        fetchBidsForListing(id),
      ]);
      if (l.status === "rejected" || !l.value) {
        if (l.status === "fulfilled" || isNotFound(l.reason)) {
          setListing(null);
          setLoadState("notfound");
        } else if (!quiet) {
          setLoadState("error");
        }
        return;
      }
      setListing(l.value);
      if (b.status === "fulfilled") {
        setBids(b.value);
        setBidsError(false);
      } else {
        setBidsError(true);
      }
      setLoadState("ready");
      if (viewCountedFor.current !== id) {
        viewCountedFor.current = id;
        incrementListingView(id).catch(() => {});
      }
    },
    [id],
  );

  useEffect(() => {
    // A different job starts clean: no form, message or error from the last.
    setShowBidForm(false);
    setBidPrice("");
    setBidTimeline("");
    setBidMessage("");
    setError("");
    setNotice("");
    setActionError("");
    setConfirmingBidId(null);
    load();
  }, [load]);

  const isOwner = listing && user && listing.user_id === user.id;
  const listingStatus = listing?.status;
  const isOpen = listingStatus === "open";
  const myBid =
    !isOwner && myProId
      ? bids.find((b) => b.pro_profile_id === myProId)
      : undefined;
  // The loaded rows are what the page shows; the stored counter only stands
  // in when the bids could not be read.
  const bidCount = bidsError ? (listing?.bid_count ?? 0) : bids.length;
  const statusLabel = (status: DbMarketplaceBid["status"]) =>
    status === "accepted"
      ? t("Accepted")
      : status === "rejected"
        ? t("Rejected")
        : status === "withdrawn"
          ? t("Withdrawn")
          : t("Pending");

  async function handleBidSubmit() {
    if (busy.current) return;
    if (!user || !profile) {
      navigate("/pro-connect/register");
      return;
    }
    const priceText = bidPrice.trim().replace(/,/g, "");
    const price = Number(priceText);
    if (!priceText || !Number.isFinite(price) || price <= 0) {
      setError("Enter a price above 0.");
      return;
    }
    const timelineText = bidTimeline.trim();
    let timeline: number | undefined;
    if (timelineText) {
      timeline = Number(timelineText);
      if (!Number.isInteger(timeline) || timeline < 1) {
        setError("Timeline must be a whole number of days, 1 or more.");
        return;
      }
    }
    const message = bidMessage.trim();
    if (!message) {
      setError("Add a cover message for the client.");
      return;
    }
    setError("");
    setNotice("");
    busy.current = true;
    setSubmitting(true);
    try {
      let proId = myProId;
      if (proId === undefined) {
        const { supabase } = await import("@/lib/supabase");
        const { data: proProfile, error: proError } = await supabase
          .from("pro_profiles")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();
        if (proError) {
          setError("We could not check your pro profile. Please try again.");
          return;
        }
        proId = proProfile?.id ?? null;
        setMyProId(proId);
      }
      if (!proId) {
        navigate("/pro-connect/register");
        return;
      }
      await createBid({
        listing_id: id!,
        pro_profile_id: proId,
        proposed_price: price,
        proposed_timeline_days: timeline,
        cover_message: message,
      });
      setShowBidForm(false);
      setBidPrice("");
      setBidTimeline("");
      setBidMessage("");
      setNotice("Your bid has been sent to the client.");
      await load(true);
    } catch (e) {
      setError(
        isDuplicate(e)
          ? "You have already placed a bid on this job."
          : getSafeError(e, "Failed to submit bid"),
      );
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  async function handleAcceptBid(bidId: string) {
    if (busy.current) return;
    busy.current = true;
    setSubmitting(true);
    setActionError("");
    setNotice("");
    try {
      await updateBidStatus(bidId, "accepted");
      setConfirmingBidId(null);
      setNotice(
        "Bid accepted. An order has been created and the other pending bids were declined.",
      );
      await load(true);
    } catch {
      setActionError("Could not accept the bid. Nothing was changed; please try again.");
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  async function handleRejectBid(bidId: string) {
    if (busy.current) return;
    busy.current = true;
    setSubmitting(true);
    setActionError("");
    setNotice("");
    try {
      await updateBidStatus(bidId, "rejected", "Declined by client");
      setNotice("Bid declined.");
      await load(true);
    } catch {
      setActionError("Could not decline the bid. Please try again.");
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  if (loadState === "loading") {
    return (
      <div
        role="status"
        className="flex items-center justify-center py-20"
      >
        <Loader2
          aria-hidden="true"
          className="h-6 w-6 animate-spin text-brand-purple"
        />
        <span className="sr-only">{t("Loading job…")}</span>
      </div>
    );
  }

  if (loadState === "error" || loadState === "notfound" || !listing) {
    const failed = loadState === "error";
    return (
      <Container className="max-w-xl py-16 text-center">
        <h1 className="text-xl font-bold text-foreground">
          {failed
            ? t("We could not load this job")
            : t("This job is no longer available")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {failed
            ? t("Check your connection and try again.")
            : t("It may have been removed or the link may be wrong.")}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          {failed && (
            <Button variant="default" onClick={() => load()}>
              {t("Try again")}
            </Button>
          )}
          <Link
            to="/marketplace"
            className="inline-flex items-center rounded-lg border border-border px-4 py-2 text-sm font-medium"
          >
            {t("Back to the Marketplace")}
          </Link>
        </div>
      </Container>
    );
  }

  return (
    <>
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: t("Home"), path: "/" },
          { label: t("Marketplace"), path: "/marketplace" },
          { label: listing.title },
        ]}
        eyebrow={PROJECT_TYPE_LABELS[listing.project_type]}
        title={listing.title}
        backTo="/marketplace"
        backLabel={t("Marketplace")}
      />

      <Container className="max-w-4xl pb-12 pt-6">
        {/* Header card */}
        <div className="rounded-xl border border-border bg-card p-6 dark:border-white/5 dark:bg-card">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-primary/10 px-2 py-1 text-xs font-semibold text-brand-purple">
                  {PROJECT_TYPE_LABELS[listing.project_type]}
                </span>
                <span
                  className={classNames(
                    "rounded-md px-2 py-1 text-xs font-semibold",
                    isOpen
                      ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
                      : "bg-muted text-muted-foreground dark:bg-white/5 dark:text-muted-foreground",
                  )}
                >
                  {LISTING_STATUS_LABELS[listing.status]}
                </span>
                {listing.urgency === "urgent" && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-1 text-xs font-semibold text-red-600 dark:bg-red-500/10 dark:text-red-400">
                    <Clock aria-hidden="true" className="h-3 w-3" />{" "}
                    {t("Urgent")}
                  </span>
                )}
              </div>
              {listing.description && (
                <p className="mt-2 text-sm text-muted-foreground dark:text-muted-foreground/80">
                  {listing.description}
                </p>
              )}
            </div>
          </div>

          {/* Posted by */}
          {listing.client && (
            <div className="mt-4 flex items-center gap-3 border-t border-border/50 pt-4 dark:border-white/5">
              <div className="h-10 w-10 overflow-hidden rounded-full bg-muted dark:bg-white/5">
                {listing.client.avatar_url ? (
                  <img
                    src={listing.client.avatar_url}
                    alt={t("Client profile photo")}
                    className="h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-sm font-bold text-brand-purple">
                    {(listing.client.full_name || "?").charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground dark:text-muted-foreground">
                  {t("Posted by")}
                </p>
                <p className="text-sm font-semibold text-card-foreground dark:text-muted-foreground/60">
                  {listing.client.full_name || t("Anonymous")}
                </p>
                {listing.client.marketplace_id && (
                  <p className="text-xs tracking-wider text-muted-foreground">
                    {listing.client.marketplace_id}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Meta grid */}
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                {t("Budget")}
              </p>
              <p className="text-sm font-bold text-foreground dark:text-primary-foreground">
                {formatBudget(
                  listing.budget_min,
                  listing.budget_max,
                  listing.currency,
                  t,
                )}
              </p>
            </div>
            {(listing.location_city || listing.location_state) && (
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">
                  {t("Location")}
                </p>
                <p className="inline-flex items-center gap-1 text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                  <MapPin aria-hidden="true" className="h-3 w-3" />
                  {[listing.location_city, listing.location_state]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
            )}
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                {t("Bids")}
              </p>
              <p className="inline-flex items-center gap-1 text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                <Users aria-hidden="true" className="h-3 w-3" />{" "}
                {bidCount}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                {t("Views")}
              </p>
              <p className="inline-flex items-center gap-1 text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                <Eye aria-hidden="true" className="h-3 w-3" />{" "}
                {listing.view_count}
              </p>
            </div>
          </div>

          {/* Scope summary if available */}
          {listing.scope_summary &&
            Object.keys(listing.scope_summary).length > 0 && (
              <div className="mt-4 rounded-lg bg-muted/50 p-4 dark:bg-white/5">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">
                  {t("Project Scope")}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {Object.entries(listing.scope_summary).map(([key, val]) => (
                    <span
                      key={key}
                      className="rounded-md bg-card px-2 py-1 text-xs font-medium text-muted-foreground dark:bg-background dark:text-muted-foreground/80"
                    >
                      {key}: {String(val)}
                    </span>
                  ))}
                </div>
              </div>
            )}

          {/* Owner actions */}
          {isOwner && isOpen && (
            <div className="mt-4 flex gap-2 border-t border-border/50 pt-4 dark:border-white/5">
              <Link
                to={`/marketplace/my-listings/`}
                className="text-xs font-medium text-brand-purple hover:text-brand-purple-dark"
              >
                {t("Manage listing")} →
              </Link>
            </div>
          )}
        </div>

        {/* Bids section */}
        <div className="mt-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-foreground dark:text-primary-foreground">
              {t("Bids")} ({bidCount})
            </h2>
            {!isOwner && isOpen && user && !myBid && (
              <Button
                variant="ghost"
                onClick={() => {
                  setShowBidForm(!showBidForm);
                  setError("");
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <Send aria-hidden="true" className="h-4 w-4" />{" "}
                {t("Place a Bid")}
              </Button>
            )}
            {!user && isOpen && (
              <Link
                to={`/login?redirect=${encodeURIComponent(`/marketplace/${id}`)}`}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {t("Sign in to bid")}
              </Link>
            )}
          </div>

          {myBid && (
            <p
              role="status"
              className="mb-4 rounded-lg bg-primary/10 px-4 py-2 text-sm text-foreground"
            >
              {t("You have already bid on this job.")}{" "}
              {formatByCode(myBid.proposed_price, listing.currency)} ·{" "}
              {statusLabel(myBid.status)}
            </p>
          )}
          {notice && (
            <p
              role="status"
              className="mb-4 rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
            >
              {t(notice)}
            </p>
          )}
          {actionError && (
            <p
              role="alert"
              className="mb-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400"
            >
              {t(actionError)}
            </p>
          )}

          {/* Bid form */}
          {showBidForm && (
            <div className="mb-4 rounded-xl border border-border bg-card p-5 dark:border-white/5 dark:bg-card">
              <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground">
                {t("Submit Your Bid")}
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="bid-price"
                    className="text-xs font-medium text-muted-foreground dark:text-muted-foreground"
                  >
                    {t("Your Price")} ({getCurrencySymbol(listing.currency) ?? ""})
                  </label>
                  <input
                    id="bid-price"
                    type="number"
                    min="0"
                    inputMode="decimal"
                    value={bidPrice}
                    onChange={(e) => setBidPrice(e.target.value)}
                    placeholder="e.g. 150000"
                    className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                  />
                </div>
                <div>
                  <label
                    htmlFor="bid-timeline"
                    className="text-xs font-medium text-muted-foreground dark:text-muted-foreground"
                  >
                    {t("Timeline (days)")}
                  </label>
                  <input
                    id="bid-timeline"
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    value={bidTimeline}
                    onChange={(e) => setBidTimeline(e.target.value)}
                    placeholder="e.g. 7"
                    className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                  />
                </div>
              </div>
              <div className="mt-3">
                <label
                  htmlFor="bid-message"
                  className="text-xs font-medium text-muted-foreground dark:text-muted-foreground"
                >
                  {t("Cover Message")}
                </label>
                <textarea
                  id="bid-message"
                  value={bidMessage}
                  onChange={(e) => setBidMessage(e.target.value)}
                  placeholder={t(
                    "Tell the client why you're the right fit for this job...",
                  )}
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                />
              </div>
              {error && (
                <p role="alert" className="mt-2 text-sm text-red-500">
                  {t(error)}
                </p>
              )}
              <div className="mt-3 flex gap-2">
                <Button
                  variant="default"
                  onClick={handleBidSubmit}
                  disabled={submitting || !bidPrice.trim() || !bidMessage.trim()}
                  className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2
                      aria-hidden="true"
                      className="h-4 w-4 animate-spin"
                    />
                  ) : (
                    <Send aria-hidden="true" className="h-4 w-4" />
                  )}
                  {t("Submit Bid")}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setShowBidForm(false)}
                  className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted-foreground dark:border-white/10 dark:text-muted-foreground/80"
                >
                  {t("Cancel")}
                </Button>
              </div>
            </div>
          )}

          {/* Bids list */}
          {bidsError ? (
            <div
              role="alert"
              className="rounded-xl border border-border bg-card p-8 text-center dark:border-white/5 dark:bg-card"
            >
              <p className="text-sm text-muted-foreground">
                {t("We could not load the bids for this job.")}
              </p>
              <Button
                variant="default"
                className="mt-3"
                onClick={() => load(true)}
              >
                {t("Try again")}
              </Button>
            </div>
          ) : bids.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-8 text-center dark:border-white/5 dark:bg-card">
              <Users
                aria-hidden="true"
                className="mx-auto h-8 w-8 text-muted-foreground/80 dark:text-muted-foreground"
              />
              <p className="mt-2 text-sm text-muted-foreground dark:text-muted-foreground">
                {isOwner
                  ? t("No bids yet.")
                  : t("No bids yet. Be the first to bid!")}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {bids.map((bid) => (
                <div
                  key={bid.id}
                  className={classNames(
                    "rounded-xl border bg-card p-4 dark:bg-card",
                    bid.status === "accepted"
                      ? "border-emerald-300 dark:border-emerald-500/30"
                      : "border-border dark:border-white/5",
                  )}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    {/* Pro info */}
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                        {bid.pro_profile?.profile_image_url ? (
                          <img
                            src={bid.pro_profile.profile_image_url}
                            alt={t("Professional profile photo")}
                            className="h-10 w-10 rounded-full object-cover"
                            loading="lazy"
                            decoding="async"
                          />
                        ) : (
                          <span className="text-sm font-bold text-brand-purple">
                            {bid.pro_profile?.display_name?.charAt(0) ?? "?"}
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          {bid.pro_profile?.slug ? (
                            <Link
                              to={`/pro-connect/${bid.pro_profile.slug}/`}
                              className="text-sm font-bold text-foreground hover:text-brand-purple dark:text-primary-foreground"
                            >
                              {bid.pro_profile.business_name ||
                                bid.pro_profile.display_name ||
                                t("Professional")}
                            </Link>
                          ) : (
                            <span className="text-sm font-bold text-foreground dark:text-primary-foreground">
                              {bid.pro_profile?.business_name ||
                                bid.pro_profile?.display_name ||
                                t("Professional")}
                            </span>
                          )}
                          {bid.pro_profile?.verification_status ===
                            "verified" && (
                            <ShieldCheck
                              aria-hidden="true"
                              className="h-4 w-4 text-emerald-500"
                            />
                          )}
                        </div>
                        {bid.pro_profile && (
                          <div className="flex items-center gap-3 text-xs text-muted-foreground dark:text-muted-foreground">
                            {bid.pro_profile.rating_avg > 0 && (
                              <span>
                                ★ {bid.pro_profile.rating_avg.toFixed(1)} (
                                {bid.pro_profile.rating_count} {t("reviews")})
                              </span>
                            )}
                            <span className="inline-flex items-center gap-0.5">
                              <Briefcase className="h-3 w-3" />{" "}
                              {bid.pro_profile.project_count} {t("projects")}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Price */}
                    <div className="text-left sm:text-right">
                      <p className="text-lg font-extrabold text-foreground dark:text-primary-foreground">
                        {formatByCode(bid.proposed_price, listing.currency)}
                      </p>
                      {bid.proposed_timeline_days && (
                        <p className="text-xs text-muted-foreground dark:text-muted-foreground">
                          <Calendar
                            aria-hidden="true"
                            className="mr-0.5 inline h-3 w-3"
                          />{" "}
                          {daysLabel(bid.proposed_timeline_days, t)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Cover message */}
                  {bid.cover_message && (
                    <p className="mt-3 text-sm text-muted-foreground dark:text-muted-foreground/80">
                      {bid.cover_message}
                    </p>
                  )}

                  {/* Status / actions */}
                  <div className="mt-3 flex items-center justify-between border-t border-border/50 pt-3 dark:border-white/5">
                    {bid.status === "accepted" ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <Check aria-hidden="true" className="h-4 w-4" />{" "}
                        {t("Accepted")}
                      </span>
                    ) : bid.status === "rejected" ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                        <X aria-hidden="true" className="h-4 w-4" />{" "}
                        {t("Rejected")}
                      </span>
                    ) : bid.status === "withdrawn" ? (
                      <span className="text-xs font-semibold text-muted-foreground">
                        {t("Withdrawn")}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground dark:text-muted-foreground">
                        {t("Pending")} ·{" "}
                        {new Date(bid.created_at).toLocaleDateString()}
                      </span>
                    )}

                    {isOwner &&
                      isOpen &&
                      bid.status === "pending" &&
                      (confirmingBidId === bid.id ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-muted-foreground">
                            {t(
                              "Accept this bid? An order is created and the other pending bids are declined.",
                            )}
                          </span>
                          <Button
                            variant="ghost"
                            onClick={() => setConfirmingBidId(null)}
                            disabled={submitting}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground"
                          >
                            {t("Keep reviewing")}
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() => handleAcceptBid(bid.id)}
                            disabled={submitting}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <Check aria-hidden="true" className="h-3.5 w-3.5" />{" "}
                            {t("Confirm accept")}
                          </Button>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            onClick={() => handleRejectBid(bid.id)}
                            disabled={submitting}
                            aria-label={`${t("Decline bid from")} ${bid.pro_profile?.business_name || bid.pro_profile?.display_name || t("this professional")}`}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:border-red-300 hover:text-red-500 dark:border-white/10 dark:text-muted-foreground/80"
                          >
                            {t("Decline")}
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() => {
                              setActionError("");
                              setConfirmingBidId(bid.id);
                            }}
                            disabled={submitting}
                            aria-label={`${t("Accept bid from")} ${bid.pro_profile?.business_name || bid.pro_profile?.display_name || t("this professional")}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <Check aria-hidden="true" className="h-3.5 w-3.5" />{" "}
                            {t("Accept")}
                          </Button>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <AdSlot slotKey="marketplace_sidebar" className="mt-8" />
        {/* Native banner slot, placement "marketplace_native" */}
        <AdSlot slotKey="marketplace_native" className="mt-8" />
      </Container>
    </>
  );
}
