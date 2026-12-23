import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Loader2, Plus, Store, Trash2, Eye, Rocket } from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  fetchMyProducts,
  deleteProduct,
  listingPriceText,
} from "@/lib/marketplace-products";
import type {
  DbMarketplaceProduct,
  ProductStatus,
} from "@/types/marketplace-products";
import {
  PRODUCT_CONDITION_LABELS,
  PRODUCT_STATUS_LABELS,
} from "@/types/marketplace-products";
import { useSeo } from "@/lib/seo";
import { classNames } from "@/lib/utils";
import { getSafeError } from "@/lib/safeError";
import { Button } from "@/components/ui/shadcn/button";
import { formatByCode } from "@/lib/international/currency-format";
import { useLanguage } from "@/lib/i18n";
import PageHeader from "@/components/ui/PageHeader";
import AdminPagination from "@/components/admin/AdminPagination";
import Container from "@/components/ui/Container";

export default function MyProducts() {
  const { t } = useLanguage();
  useSeo({
    description: "FRELUX marketplace",
    title: "My Products, FRELUX Marketplace",
    canonicalPath: "/marketplace/products/my",
  });

  const [products, setProducts] = useState<DbMarketplaceProduct[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "active" | "sold" | "paused">(
    "all",
  );

  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const pageSize = 10;
  // Only the newest read may write the list: switching tabs quickly used to let
  // an older, slower answer replace the tab the seller had just picked.
  const loadSeq = useRef(0);
  const location = useLocation();
  const navigate = useNavigate();

  const load = useCallback(
    async (pageIndex: number, status: typeof filter) => {
      const seq = ++loadSeq.current;
      setLoading(true);
      setLoadError(null);
      try {
        const { data: auth } = await supabase.auth.getUser();
        const user = auth?.user;
        if (seq !== loadSeq.current) return;
        if (!user) {
          // Signed out used to fall through to "No products yet".
          setSignedOut(true);
          setProducts([]);
          setTotal(0);
          return;
        }
        setSignedOut(false);
        const { products: rows, total: count } = await fetchMyProducts(
          user.id,
          {
            status: status === "all" ? undefined : status,
            limit: pageSize,
            offset: pageIndex * pageSize,
          },
        );
        if (seq !== loadSeq.current) return;
        setProducts(rows);
        setTotal(count);
      } catch {
        if (seq !== loadSeq.current) return;
        // A failed read used to leave the page on a spinner-less blank body.
        setProducts([]);
        setTotal(0);
        setLoadError(
          "We could not load your products just now. Try again in a moment.",
        );
      } finally {
        if (seq === loadSeq.current) setLoading(false);
      }
    },
    [pageSize],
  );

  useEffect(() => {
    void load(page, filter);
  }, [load, page, filter, reloadKey]);

  // Returning from Paystack or Flutterwave lands here with ?promotion=<ref>.
  // The provider is asked what happened; the page never trusts the URL alone.
  // The seller is told the outcome either way (it used to be silent), and the
  // reference is dropped from the address only once the promotion is live.
  const promotionRef = new URLSearchParams(location.search).get("promotion");
  useEffect(() => {
    if (!promotionRef) return;
    let alive = true;
    setNotice("Checking your promotion payment…");
    (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const res = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/promotion-verify`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
              Authorization: `Bearer ${session?.access_token ?? ""}`,
            },
            body: JSON.stringify({ reference: promotionRef }),
          },
        );
        const payload = await res.json().catch(() => ({}));
        if (!alive) return;
        if (payload?.status === "active" || payload?.status === "paid") {
          setActionError(null);
          setNotice("Payment confirmed. Your promotion is live.");
          navigate("/marketplace/products/my", { replace: true });
          setReloadKey((k) => k + 1);
        } else {
          setNotice(
            "Your payment has not been confirmed yet. If you completed it, open this page again in a few minutes; you have not been charged twice.",
          );
        }
      } catch {
        if (!alive) return;
        // The promotion stays pending; opening the link again retries.
        setNotice(
          "We could not check your promotion payment just now. Reload this page to check again.",
        );
      }
    })();
    return () => {
      alive = false;
    };
  }, [promotionRef, navigate]);

  async function handleDelete(id: string) {
    if (!confirm("Delete this product? This cannot be undone.")) return;
    if (busyId) return;
    setBusyId(id);
    try {
      await deleteProduct(id);
      setActionError(null);
      // One page narrower after the last row on it disappears.
      if (products.length === 1 && page > 0) setPage(page - 1);
      else await load(page, filter);
    } catch (e) {
      setActionError(getSafeError(e, "Failed to delete"));
    } finally {
      setBusyId(null);
    }
  }

  async function toggleStatus(id: string, current: string) {
    if (busyId) return;
    const newStatus = current === "active" ? "paused" : "active";
    setBusyId(id);
    try {
      const { data, error } = await supabase
        .from("marketplace_products")
        .update({ status: newStatus })
        .eq("id", id)
        .select("id");
      if (error) throw error;
      // A refused write (row-level security) returns no error and no rows;
      // the badge used to flip anyway while the listing stayed as it was.
      if (!data || data.length === 0)
        throw new Error("This product could not be updated.");
      setActionError(null);
      if (filter === "all") {
        setProducts((rows) =>
          rows.map((p) =>
            p.id === id ? { ...p, status: newStatus as ProductStatus } : p,
          ),
        );
      } else {
        // It no longer belongs on this tab; re-read so counts and pages match.
        if (products.length === 1 && page > 0) setPage(page - 1);
        else await load(page, filter);
      }
    } catch (e) {
      setActionError(getSafeError(e, "Failed to update"));
    } finally {
      setBusyId(null);
    }
  }

  // The query already applied the tab, so the page is exactly what it shows.
  const filtered = products;

  function formatPrice(p: number, c: string) {
    // Central currency layer: non-NGN products render their real symbol.
    return formatByCode(p, c);
  }

  if (loading && products.length === 0) {
    return (
      <div className="flex items-center justify-center py-16">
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
          { label: t("My Products") },
        ]}
        eyebrow={t("Marketplace")}
        title={t("My Products")}
        subtitle={t("Manage your product listings on the marketplace.")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/marketplace/products/post/"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />{" "}
              {t("Sell Product")}
            </Link>
            <Link
              to="/marketplace/products/post/?kind=shop"
              className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted dark:border-white/10 dark:text-primary-foreground"
            >
              <Plus aria-hidden="true" className="h-4 w-4" /> {t("Add a shop")}
            </Link>
          </div>
        }
      />

      <Container className="max-w-5xl pb-12 pt-6">
        {notice && (
          <div
            className="mb-4 rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground"
            role="status"
          >
            {notice}
          </div>
        )}
        {actionError && (
          <div
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            role="alert"
          >
            {actionError}
          </div>
        )}
        {/* Filter tabs */}
        <div className="mb-4 flex gap-1">
          {(["all", "active", "paused", "sold"] as const).map((f) => (
            <Button
              variant="ghost"
              key={f}
              onClick={() => {
                setFilter(f);
                setPage(0);
              }}
              className={classNames(
                "rounded-lg px-3 py-2 text-sm font-medium capitalize",
                filter === f
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-card-foreground dark:text-muted-foreground",
              )}
            >
              {f}
              {/* Only the open tab's total is known; the others used to show
                  counts taken from this page alone (e.g. "paused (0)"). */}
              {filter === f && !loadError && !signedOut ? ` (${total})` : ""}
            </Button>
          ))}
        </div>

        {signedOut ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-foreground">
              Sign in to see and manage your products.
            </p>
            <Link
              to="/login?redirect=%2Fmarketplace%2Fproducts%2Fmy"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              Sign in
            </Link>
          </div>
        ) : loadError ? (
          <div className="py-12 text-center" role="alert">
            <p className="text-sm font-medium text-foreground">{loadError}</p>
            <Button className="mt-4" onClick={() => setReloadKey((k) => k + 1)}>
              Try again
            </Button>
          </div>
        ) : filtered.length === 0 && filter !== "all" ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-foreground">
              No {filter} products.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center">
            <Store className="mx-auto h-10 w-10 text-muted-foreground/80" />
            <p className="mt-3 text-sm font-medium text-foreground dark:text-primary-foreground">
              {t("No products yet")}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Start selling building materials and interior products.")}
            </p>
            <Link
              to="/marketplace/products/post/"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              <Plus aria-hidden="true" className="h-4 w-4" /> Post Your First
              Product
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {filtered.map((product) => (
                <div
                  key={product.id}
                  className="flex items-center gap-4 rounded-xl border border-border p-4 dark:border-white/10"
                >
                  {/* Image */}
                  <Link
                    to={`/marketplace/products/${product.id}/`}
                    className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-muted dark:bg-white/5"
                  >
                    {product.images.length > 0 ? (
                      <img
                        src={
                          product.images[product.primary_image_idx] ||
                          product.images[0]
                        }
                        alt="Product photo"
                        className="h-full w-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted-foreground/80">
                        <Store className="h-6 w-6" />
                      </div>
                    )}
                  </Link>

                  {/* Info */}
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/marketplace/products/${product.id}/`}
                      className="truncate text-sm font-medium text-foreground dark:text-primary-foreground hover:text-brand-purple"
                    >
                      {product.title}
                    </Link>
                    {product.listing_kind === "shop" ? (
                      <Link
                        to={`/marketplace/shops/${product.id}/edit/`}
                        className="ml-2 text-xs font-semibold text-brand-purple hover:underline"
                      >
                        Edit shop
                      </Link>
                    ) : null}
                    <p className="mt-0.5 text-sm font-bold text-brand-purple">
                      {listingPriceText(product)}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      <span
                        className={classNames(
                          "rounded-md px-1.5 py-0.5 font-medium",
                          product.status === "active"
                            ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10"
                            : product.status === "sold"
                              ? "bg-blue-50 text-blue-600 dark:bg-blue-500/10"
                              : "bg-muted text-muted-foreground dark:bg-white/5",
                        )}
                      >
                        {PRODUCT_STATUS_LABELS[product.status]}
                      </span>
                      {product.listing_kind === "shop" ? (
                        <span>Shop</span>
                      ) : (
                        <span>
                          {PRODUCT_CONDITION_LABELS[product.condition]}
                        </span>
                      )}
                      <span>· {product.view_count} views</span>
                      <span>· {product.inquiry_count} inquiries</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      onClick={() => toggleStatus(product.id, product.status)}
                      disabled={busyId !== null}
                      aria-label={`${product.status === "active" ? "Pause" : "Activate"} ${product.title}`}
                      className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-brand-purple dark:hover:bg-white/5"
                      title={product.status === "active" ? "Pause" : "Activate"}
                    >
                      {product.status === "active" ? (
                        <EyeOff aria-hidden="true" className="h-4 w-4" />
                      ) : (
                        <Eye aria-hidden="true" className="h-4 w-4" />
                      )}
                    </Button>
                    <Link
                      to={`/marketplace/products/${product.id}/`}
                      className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-brand-purple dark:hover:bg-white/5"
                      title={t("View")}
                      aria-label={`${t("View")} ${product.title}`}
                    >
                      <Eye aria-hidden="true" className="h-4 w-4" />
                    </Link>
                    <Link
                      to={`/marketplace/products/${product.id}/promote`}
                      className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-brand-purple dark:hover:bg-white/5"
                      title={t("Promote")}
                      aria-label={`${t("Promote")} ${product.title}`}
                    >
                      <Rocket aria-hidden="true" className="h-4 w-4" />
                    </Link>
                    <Button
                      variant="ghost"
                      onClick={() => handleDelete(product.id)}
                      disabled={busyId !== null}
                      aria-label={`${t("Delete")} ${product.title}`}
                      className="rounded p-1.5 text-red-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                      title={t("Delete")}
                    >
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </Button>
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

function EyeOff({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.292 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.243 4.243L9.88 9.88"
      />
    </svg>
  );
}
