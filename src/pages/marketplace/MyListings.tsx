import { useEffect, useState, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { Plus, Loader2, MapPin, Users, Eye, Clock, X } from "lucide-react";
import {
  fetchMyListings,
  cancelListing,
  LISTING_NOT_CANCELLABLE,
} from "@/lib/marketplace";
import { useAuth } from "@/lib/auth";
import type { DbMarketplaceListing } from "@/types/marketplace";
import {
  PROJECT_TYPE_LABELS,
  LISTING_STATUS_LABELS,
} from "@/types/marketplace";
import { classNames } from "@/lib/utils";
import { useSeo } from "@/lib/seo";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";
import PageHeader from "@/components/ui/PageHeader";
import AdminPagination from "@/components/admin/AdminPagination";
import Container from "@/components/ui/Container";

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  open: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400",
  awarded: "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400",
  in_progress:
    "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400",
  completed:
    "bg-muted text-muted-foreground dark:bg-white/5 dark:text-muted-foreground",
  cancelled: "bg-red-50 text-red-500 dark:bg-red-500/10 dark:text-red-400",
  expired: "bg-muted text-muted-foreground",
};

export default function MyListings() {
  const { t } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  useSeo({
    description: "FRELUX marketplace",
    title: "My Listings, FRELUX Marketplace",
    canonicalPath: "/marketplace/my-listings",
  });

  const [listings, setListings] = useState<DbMarketplaceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  // Cancelling a job stops every professional's bid on it, so it is asked
  // first rather than done on a single tap.
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);
  const cancelBusy = useRef(false);
  // Only the newest read may fill the page: a slow page-1 answer must not
  // replace page 2 after the client has moved on.
  const requestSeq = useRef(0);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const pageSize = 10;

  const load = useCallback(
    async (pageIndex = 0) => {
      if (!user) {
        setListings([]);
        setTotal(0);
        setLoading(false);
        return;
      }
      const seq = ++requestSeq.current;
      setLoading(true);
      setLoadError(null);
      try {
        const { listings: rows, total: count } = await fetchMyListings(
          user.id,
          { limit: pageSize, offset: pageIndex * pageSize },
        );
        if (seq !== requestSeq.current) return;
        // The last job on the last page was cancelled or expired away: step
        // back to the page that still has jobs instead of an empty one.
        if (rows.length === 0 && count > 0 && pageIndex > 0) {
          setPage(Math.max(0, Math.ceil(count / pageSize) - 1));
          return;
        }
        setListings(rows);
        setTotal(count);
      } catch {
        if (seq !== requestSeq.current) return;
        // Silent before: a rejected query looked identical to "no listings".
        setListings([]);
        setTotal(0);
        setLoadError("We could not load your listings just now.");
      } finally {
        if (seq === requestSeq.current) setLoading(false);
      }
    },
    [user, pageSize],
  );

  useEffect(() => {
    if (authLoading) return;
    void load(page);
  }, [load, page, authLoading]);

  async function handleCancel(id: string) {
    if (cancelBusy.current) return;
    cancelBusy.current = true;
    setCancellingId(id);
    setNotice(null);
    try {
      await cancelListing(id, "Cancelled by owner");
      setConfirmingId(null);
      setNotice({ kind: "ok", text: t("Job cancelled.") });
      await load(page);
    } catch (e) {
      setConfirmingId(null);
      const stale = e instanceof Error && e.message === LISTING_NOT_CANCELLABLE;
      setNotice({
        kind: "error",
        text: stale
          ? t(LISTING_NOT_CANCELLABLE)
          : t("We could not cancel this job. Please try again."),
      });
      // Show what the job really is now (awarded, already cancelled...).
      if (stale) await load(page);
    } finally {
      cancelBusy.current = false;
      setCancellingId(null);
    }
  }

  if (!authLoading && !user) {
    return (
      <Container className="max-w-4xl py-16 text-center">
        <h1 className="text-xl font-bold text-foreground">
          {t("My Listings")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("Sign in to see the jobs you have posted.")}
        </p>
        <Link
          to="/login?redirect=%2Fmarketplace%2Fmy-listings%2F"
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          {t("Sign in")}
        </Link>
      </Container>
    );
  }

  if (authLoading || (loading && listings.length === 0 && !loadError)) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2
          aria-hidden="true"
          className="h-6 w-6 animate-spin text-brand-purple"
        />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: t("Marketplace"), path: "/marketplace" },
          { label: t("My Listings") },
        ]}
        eyebrow={t("Marketplace")}
        title={t("My Listings")}
        subtitle={
          loadError
            ? undefined
            : total === 1
              ? t("1 listing in total")
              : t("{count} listings in total").replace(
                  "{count}",
                  total.toLocaleString(),
                )
        }
        actions={
          <Link
            to="/marketplace/post/"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <Plus aria-hidden="true" className="h-4 w-4" /> {t("New Job")}
          </Link>
        }
      />

      <Container className="max-w-4xl pb-12 pt-6">
        {notice && (
          <div
            role={notice.kind === "error" ? "alert" : "status"}
            className={classNames(
              "mb-4 rounded-lg border px-4 py-3 text-sm",
              notice.kind === "error"
                ? "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
            )}
          >
            {notice.text}
          </div>
        )}
        {loadError ? (
          <div
            role="alert"
            className="mb-4 flex flex-col items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
          >
            <span>{t(loadError)}</span>
            <Button variant="outline" size="sm" onClick={() => void load(page)}>
              {t("Try again")}
            </Button>
          </div>
        ) : listings.length === 0 ? (
          <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-border bg-card p-12 text-center dark:border-white/5 dark:bg-card">
            <p className="text-sm text-muted-foreground dark:text-muted-foreground">
              {t("You haven't posted any jobs yet.")}
            </p>
            <Link
              to="/marketplace/post/"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />{" "}
              {t("Post Your First Job")}
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-6 space-y-3">
              {listings.map((listing) => (
                <div
                  key={listing.id}
                  className="rounded-xl border border-border bg-card p-4 dark:border-white/5 dark:bg-card"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-brand-purple">
                          {PROJECT_TYPE_LABELS[listing.project_type] ??
                            listing.project_type}
                        </span>
                        <span
                          className={classNames(
                            "rounded-md px-2 py-0.5 text-xs font-semibold",
                            STATUS_COLORS[listing.status] ||
                              "bg-muted text-muted-foreground",
                          )}
                        >
                          {LISTING_STATUS_LABELS[listing.status] ??
                            listing.status}
                        </span>
                        {listing.urgency === "urgent" && (
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-600 dark:bg-red-500/10 dark:text-red-400">
                            <Clock aria-hidden="true" className="h-3 w-3" />{" "}
                            {t("Urgent")}
                          </span>
                        )}
                      </div>
                      <Link
                        to={`/marketplace/${listing.id}/`}
                        className="mt-2 block text-sm font-bold text-foreground hover:text-brand-purple dark:text-primary-foreground"
                      >
                        {listing.title}
                      </Link>
                      {(listing.location_city || listing.location_state) && (
                        <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground dark:text-muted-foreground">
                          <MapPin aria-hidden="true" className="h-3 w-3" />
                          {[listing.location_city, listing.location_state]
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-4 text-xs text-muted-foreground dark:text-muted-foreground">
                      <span
                        className="inline-flex items-center gap-1"
                        title={t("Bids")}
                      >
                        <Users aria-hidden="true" className="h-3 w-3" />
                        <span className="sr-only">{t("Bids")}: </span>
                        {listing.bid_count ?? 0}
                      </span>
                      <span
                        className="inline-flex items-center gap-1"
                        title={t("Views")}
                      >
                        <Eye aria-hidden="true" className="h-3 w-3" />
                        <span className="sr-only">{t("Views")}: </span>
                        {listing.view_count ?? 0}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-3 flex items-center justify-between border-t border-border/50 pt-3 dark:border-white/5">
                    <span className="text-xs text-muted-foreground dark:text-muted-foreground">
                      {new Date(listing.created_at).toLocaleDateString()}
                    </span>
                    <div className="flex gap-2">
                      {listing.status === "open" &&
                      confirmingId === listing.id ? (
                        <div
                          role="group"
                          aria-label={`${t("Cancel job")}: ${listing.title}`}
                          className="flex flex-wrap items-center gap-2"
                        >
                          <span className="text-xs text-muted-foreground">
                            {t(
                              "Cancel this job? Professionals will no longer be able to bid on it.",
                            )}
                          </span>
                          <Button
                            variant="ghost"
                            onClick={() => void handleCancel(listing.id)}
                            disabled={cancellingId === listing.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-600 dark:border-red-500/40 dark:text-red-400"
                          >
                            {cancellingId === listing.id && (
                              <Loader2
                                aria-hidden="true"
                                className="h-3 w-3 animate-spin"
                              />
                            )}
                            {t("Yes, cancel job")}
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() => setConfirmingId(null)}
                            disabled={cancellingId === listing.id}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground dark:border-white/10"
                          >
                            {t("Keep job")}
                          </Button>
                        </div>
                      ) : listing.status === "open" ? (
                        <Button
                          variant="ghost"
                          aria-label={`${t("Cancel job")}: ${listing.title}`}
                          onClick={() => {
                            setNotice(null);
                            setConfirmingId(listing.id);
                          }}
                          disabled={cancellingId !== null}
                          className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:border-red-300 hover:text-red-500 dark:border-white/10 dark:text-muted-foreground/80"
                        >
                          {cancellingId === listing.id ? (
                            <Loader2
                              aria-hidden="true"
                              className="h-3 w-3 animate-spin"
                            />
                          ) : (
                            <X aria-hidden="true" className="h-3 w-3" />
                          )}
                          {t("Cancel")}
                        </Button>
                      ) : null}
                      <Link
                        to={`/marketplace/${listing.id}/`}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:border-brand-purple hover:text-brand-purple dark:border-white/10 dark:text-muted-foreground/80"
                      >
                        {t("View Details")}
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {total > pageSize && (
              <div className="mt-6">
                <AdminPagination
                  page={page}
                  pageSize={pageSize}
                  total={total}
                  onPageChange={setPage}
                  loading={loading}
                />
              </div>
            )}
          </>
        )}
      </Container>
    </>
  );
}
