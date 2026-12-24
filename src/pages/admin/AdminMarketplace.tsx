import AdminAddMarketplaceListingModal from "@/components/admin/AdminAddMarketplaceListingModal";
import { useEffect, useState, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Eye,
  EyeOff,
  Trash2,
  Loader2,
  MapPin,
  Users,
  Check,
  X,
  ShieldAlert,
  Search,
  Flag,
  MessageSquare,
  Store,
  BadgeCheck,
  Crown,
  Plus,
} from "lucide-react";
import {
  adminFetchAllListings,
  adminFetchAllOrders,
  adminFetchDisputes,
  adminToggleListingFeatured,
  adminDeleteListing,
  adminDeleteProduct,
  adminResolveDispute,
} from "@/lib/marketplace";
import type {
  DbMarketplaceListing,
  DbMarketplaceOrder,
} from "@/types/marketplace";
import {
  LISTING_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  PROJECT_TYPE_LABELS,
} from "@/types/marketplace";
import { classNames } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import {
  PRODUCT_CONDITION_LABELS,
  PRODUCT_STATUS_LABELS,
} from "@/types/marketplace-products";
import type {
  DbMarketplaceProduct,
  ProductStatus,
} from "@/types/marketplace-products";
import { listingPriceText } from "@/lib/marketplace-products";
import {
  AdminButton,
  AdminIconButton,
  AdminInput,
  AdminSelect,
  AdminTabButton,
} from "@/components/admin/AdminUi";
import type {
  DbMarketplaceReview,
  DbMarketplaceReport,
  DbMarketplaceSellerProfile,
} from "@/types/marketplace-expansion";
import {
  REVIEW_STATUS_LABELS,
  REPORT_REASON_LABELS,
  REPORT_STATUS_LABELS,
  SELLER_TYPE_LABELS,
  SELLER_VERIFICATION_LABELS,
} from "@/types/marketplace-expansion";
import { Button } from "@/components/ui/shadcn/button";

// One list drives both the tab bar and the ?tab= deep link, so a link cannot
// point at a tab that does not exist.
const MARKETPLACE_TABS = [
  ["listings", "Listings"],
  ["products", "Products"],
  ["orders", "Orders"],
  ["disputes", "Disputes"],
  ["reports", "Reports"],
  ["reviews", "Reviews"],
  ["sellers", "Sellers"],
] as const;

type Tab = (typeof MARKETPLACE_TABS)[number][0];

const TAB_KEYS = MARKETPLACE_TABS.map(([key]) => key) as readonly string[];

export default function AdminMarketplace() {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("tab");
  const tab: Tab = TAB_KEYS.includes(requested ?? "")
    ? (requested as Tab)
    : "listings";
  const setTab = useCallback(
    (next: Tab) => {
      const params = new URLSearchParams(searchParams);
      params.set("tab", next);
      setSearchParams(params, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const [showAddModal, setShowAddModal] = useState(false);
  const [addFormKey, setAddFormKey] = useState(0);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <AdminPageHeader title={t("Marketplace Management")} />
        <AdminButton
          variant="primary"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5"
        >
          <Plus className="h-4 w-4" />
          <span>{t("Add Supplier Listing")}</span>
        </AdminButton>
      </div>

      <div className="mb-6 flex flex-wrap gap-1 border-b border-border dark:border-white/10">
        {MARKETPLACE_TABS.map(([key, label]) => (
          <AdminTabButton
            key={key}
            active={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </AdminTabButton>
        ))}
      </div>

      {tab === "listings" && <ListingsTab />}
      {tab === "products" && (
        <ProductsTab onAddListing={() => setShowAddModal(true)} />
      )}
      {tab === "orders" && <OrdersTab />}
      {tab === "disputes" && <DisputesTab />}
      {tab === "reports" && <ReportsTab />}
      {tab === "reviews" && <ReviewsTab />}
      {tab === "sellers" && <SellersTab />}

      <AdminAddMarketplaceListingModal
        // A new key after each publish gives the next listing an empty form,
        // so the last shop's name and phone are not posted again by mistake.
        key={addFormKey}
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={() => {
          setAddFormKey((k) => k + 1);
          setTab("products");
        }}
      />
    </div>
  );
}

import AdminPagination from "@/components/admin/AdminPagination";
import { formatByCode } from "@/lib/international/currency-format";
import { useLanguage } from "@/lib/i18n";
import { useToast } from "@/components/ui/Toast";
import AdminPageHeader from "@/components/admin/AdminPageHeader";

function ListingsTab() {
  const { t } = useLanguage();
  const { error: notifyError, success: notifySuccess } = useToast();
  const [listings, setListings] = useState<DbMarketplaceListing[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { listings: data, total: count } = await adminFetchAllListings({
        status: statusFilter || undefined,
        limit: 100,
      });
      setListings(data);
      setTotal(count);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  // Client-side search filter on fetched listings
  const filteredListings = search
    ? listings.filter((l) =>
        l.title.toLowerCase().includes(search.toLowerCase()),
      )
    : listings;

  useEffect(() => {
    load();
  }, [load]);

  async function handleFeature(id: string, featured: boolean) {
    try {
      await adminToggleListingFeatured(id, featured);
      load();
    } catch {
      /* ignore */
    }
  }

  async function handleRemove(id: string, title: string) {
    if (
      !confirm(
        `Delete "${title}" permanently? Its bids, favourites and reports are deleted too. This cannot be undone.`,
      )
    )
      return;
    try {
      const result = await adminDeleteListing(id);
      if (result.deleted) {
        setListings((prev) => prev.filter((l) => l.id !== id));
        setTotal((n) => Math.max(0, n - 1));
        notifySuccess(`Deleted "${title}".`);
      } else {
        notifyError(
          `"${title}" has ${result.orderCount} order${result.orderCount === 1 ? "" : "s"}, so it was hidden from the marketplace instead of deleted to keep the order records.`,
        );
        load();
      }
    } catch (err) {
      notifyError(
        err instanceof Error ? err.message : "Could not delete the listing.",
      );
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2
          aria-hidden="true"
          className="h-6 w-6 animate-spin text-brand-purple"
        />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex gap-2">
        <div className="relative flex-1 max-w-xs">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <AdminInput
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Search listings...")}
            className="w-full rounded-lg border border-border py-2 pl-10 pr-4 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
          />
        </div>
        <AdminSelect
          aria-label="Filter marketplace listings by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
        >
          <option value="">{t("All Statuses")}</option>
          {Object.entries(LISTING_STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </AdminSelect>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filteredListings.map((l) => (
          <div key={l.id} className="card p-3">
            <div className="flex items-center justify-between">
              <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-brand-purple">
                {PROJECT_TYPE_LABELS[l.project_type]}
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                {l.admin_removed
                  ? t("Hidden by admin")
                  : LISTING_STATUS_LABELS[l.status]}
              </span>
            </div>
            <Link
              to={`/marketplace/${l.id}/`}
              className="mt-1.5 block truncate text-xs font-bold text-foreground hover:text-brand-purple dark:text-primary-foreground"
            >
              {l.title}
            </Link>
            {l.location_state && (
              <p className="mt-0.5 inline-flex items-center gap-0.5 text-xs text-muted-foreground">
                <MapPin aria-hidden="true" className="h-2.5 w-2.5" />{" "}
                {l.location_state}
              </p>
            )}
            <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-0.5">
                <Users aria-hidden="true" className="h-2.5 w-2.5" />{" "}
                {l.bid_count}
              </span>
              <span className="inline-flex items-center gap-0.5">
                <Eye aria-hidden="true" className="h-2.5 w-2.5" />{" "}
                {l.view_count}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-2 dark:border-white/5">
              <Button
                variant="ghost"
                type="button"
                onClick={() => handleFeature(l.id, !l.is_featured)}
                className={classNames(
                  "inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 text-xs font-medium transition-colors",
                  l.is_featured
                    ? "text-amber-600"
                    : "text-muted-foreground hover:text-amber-500",
                )}
              >
                <Crown
                  className={classNames(
                    "h-3 w-3",
                    l.is_featured && "fill-amber-400",
                  )}
                />
                {l.is_featured ? "Featured" : "Feature"}
              </Button>
              <AdminIconButton
                aria-label={`Delete ${l.title}`}
                variant="ghost"
                onClick={() => handleRemove(l.id, l.title)}
                className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 text-xs font-medium text-muted-foreground hover:text-red-500"
              >
                <Trash2 aria-hidden="true" className="h-3 w-3" /> {t("Delete")}
              </AdminIconButton>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {total} total listings
      </p>
    </div>
  );
}

// ============================================================
// PRODUCTS TAB
// ============================================================
function ProductsTab({ onAddListing }: { onAddListing?: () => void } = {}) {
  const { error: notifyError } = useToast();
  const { t } = useLanguage();
  const [products, setProducts] = useState<DbMarketplaceProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  // Server-side pagination - the product catalog grows over time.
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [total, setTotal] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("marketplace_products")
      .select(
        "*, category:marketplace_product_categories(id, name), seller:profiles!seller_id(full_name, avatar_url)",
      )
      .order("created_at", { ascending: false })
      .range(page * pageSize, page * pageSize + pageSize - 1);

    let countQuery = supabase
      .from("marketplace_products")
      .select("*", { count: "exact", head: true });

    if (statusFilter) {
      query = query.eq("status", statusFilter);
      countQuery = countQuery.eq("status", statusFilter);
    }
    if (search) {
      query = query.or(`title.ilike.%${search}%,brand.ilike.%${search}%`);
      countQuery = countQuery.or(
        `title.ilike.%${search}%,brand.ilike.%${search}%`,
      );
    }

    const [{ data, error }, { count }] = await Promise.all([query, countQuery]);
    if (error) {
      console.error(error);
      setLoading(false);
      return;
    }
    setProducts((data ?? []) as unknown as DbMarketplaceProduct[]);
    setTotal(count ?? 0);
    setLoading(false);
  }, [search, statusFilter, page, pageSize]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setPage(0);
  }, [search, statusFilter]);

  async function toggleProductStatus(id: string, current: string) {
    const newStatus = current === "active" ? "paused" : "active";
    const { error } = await supabase
      .from("marketplace_products")
      .update({ status: newStatus })
      .eq("id", id);
    if (error) {
      notifyError(error.message);
      return;
    }
    setProducts(
      products.map((p) =>
        p.id === id ? { ...p, status: newStatus as ProductStatus } : p,
      ),
    );
  }

  async function adminRemoveProduct(id: string, title: string) {
    if (
      !confirm(
        `Delete "${title}" permanently? Its inquiries, favourites and promotions are deleted too. This cannot be undone.`,
      )
    )
      return;
    try {
      await adminDeleteProduct(id);
    } catch (err) {
      notifyError(
        err instanceof Error ? err.message : "Could not delete the product.",
      );
      return;
    }
    setProducts((prev) => prev.filter((p) => p.id !== id));
    setTotal((n) => Math.max(0, n - 1));
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 min-w-[260px] gap-2">
          <AdminInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Search products...")}
            className="flex-1 rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
          />
          <AdminSelect
            aria-label="Filter marketplace products by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
          >
            <option value="">{t("All statuses")}</option>
            {Object.entries(PRODUCT_STATUS_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </AdminSelect>
        </div>
        {onAddListing && (
          <AdminButton
            variant="primary"
            onClick={onAddListing}
            className="inline-flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" />
            <span>{t("Add Supplier Listing")}</span>
          </AdminButton>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2
            aria-hidden="true"
            className="h-5 w-5 animate-spin text-brand-purple"
          />
        </div>
      ) : products.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {t("No products found.")}
        </p>
      ) : (
        <div className="space-y-2">
          {products.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-3 rounded-lg border border-border p-3 dark:border-white/10"
            >
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-muted dark:bg-white/5">
                {(p.images?.length ?? 0) > 0 && (
                  <img
                    src={p.images[0]}
                    alt="Marketplace listing photo"
                    className="h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground dark:text-primary-foreground">
                  {p.title}
                </p>
                <p className="text-xs text-muted-foreground">
                  {listingPriceText(p)} · {p.category?.name || "No category"} ·{" "}
                  {PRODUCT_CONDITION_LABELS[p.condition]}
                  {p.brand && ` · ${p.brand}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {p.seller?.full_name || "Unknown"} · {p.view_count} views ·{" "}
                  {p.inquiry_count} inquiries
                </p>
              </div>
              <div className="flex items-center gap-1">
                <span
                  className={classNames(
                    "rounded-md px-2 py-0.5 text-xs font-medium",
                    p.status === "active"
                      ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10"
                      : p.status === "sold"
                        ? "bg-blue-50 text-blue-600 dark:bg-blue-500/10"
                        : "bg-muted text-muted-foreground dark:bg-white/5",
                  )}
                >
                  {PRODUCT_STATUS_LABELS[p.status]}
                </span>
                <AdminIconButton
                  aria-label="Hide"
                  variant="ghost"
                  onClick={() => toggleProductStatus(p.id, p.status)}
                  title={t("Toggle status")}
                >
                  {p.status === "active" ? (
                    <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />
                  ) : (
                    <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                </AdminIconButton>
                <AdminIconButton
                  aria-label={`Delete ${p.title}`}
                  variant="danger"
                  onClick={() => adminRemoveProduct(p.id, p.title)}
                  title={t("Delete")}
                >
                  <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                </AdminIconButton>
              </div>
            </div>
          ))}
        </div>
      )}
      <AdminPagination
        page={page}
        pageSize={pageSize}
        total={total}
        loading={loading}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(0);
        }}
      />
    </div>
  );
}

function OrdersTab() {
  const { t } = useLanguage();
  const [orders, setOrders] = useState<DbMarketplaceOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { orders: data } = await adminFetchAllOrders({
        status: statusFilter || undefined,
        limit: 20,
      });
      setOrders(data);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2
          aria-hidden="true"
          className="h-6 w-6 animate-spin text-brand-purple"
        />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4">
        <AdminSelect
          aria-label="Filter marketplace orders by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
        >
          <option value="">{t("All Statuses")}</option>
          {Object.entries(ORDER_STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </AdminSelect>
      </div>

      {orders.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("No orders found.")}</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {orders.map((o) => (
            <div key={o.id} className="card p-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-muted-foreground">
                  {o.order_number}
                </span>
                <span className="text-xs font-semibold text-muted-foreground">
                  {ORDER_STATUS_LABELS[o.status]}
                </span>
              </div>
              <Link
                to={`/marketplace/orders/${o.id}/`}
                className="mt-1.5 block truncate text-xs font-bold text-foreground hover:text-brand-purple dark:text-primary-foreground"
              >
                {o.listing?.title || "Untitled"}
              </Link>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Pro: {o.pro_profile?.display_name || "Unknown"}
              </p>
              <p className="mt-1 text-sm font-bold text-foreground dark:text-primary-foreground">
                {formatByCode(o.agreed_price, o.currency)}
              </p>
              <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                <span>Payment: {o.payment_status.replace("_", " ")}</span>
                {o.client_rating && <span>{o.client_rating} rating</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function DisputesTab() {
  const { t } = useLanguage();
  const [disputes, setDisputes] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [resolving, setResolving] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminFetchDisputes();
      setDisputes(data as Array<Record<string, unknown>>);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleResolve(id: string) {
    const resolution = prompt("Resolution notes:");
    if (!resolution) return;
    setResolving(id);
    try {
      await adminResolveDispute(id, resolution);
      load();
    } catch {
      /* ignore */
    } finally {
      setResolving(null);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2
          aria-hidden="true"
          className="h-6 w-6 animate-spin text-brand-purple"
        />
      </div>
    );
  }

  if (disputes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <ShieldAlert className="h-10 w-10 text-muted-foreground/80 dark:text-muted-foreground" />
        <p className="mt-2 text-sm text-muted-foreground">
          {t("No disputes reported.")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {disputes.map((d) => (
        <div key={d.id as string} className="card p-4">
          <div className="flex items-center justify-between">
            <span
              className={classNames(
                "rounded-md px-2 py-0.5 text-xs font-semibold",
                d.status === "open"
                  ? "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400"
                  : d.status === "resolved"
                    ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
                    : "bg-muted text-muted-foreground dark:bg-white/5 dark:text-muted-foreground",
              )}
            >
              {String(d.status)}
            </span>
            <span className="text-xs text-muted-foreground">
              By {d.raised_by_role as string} ·{" "}
              {new Date(d.created_at as string).toLocaleDateString()}
            </span>
          </div>
          <p className="mt-2 text-sm font-bold text-foreground dark:text-primary-foreground">
            {String(d.reason)}
          </p>
          {d.description != null && (
            <p className="mt-1 text-xs text-muted-foreground dark:text-muted-foreground">
              {String(d.description)}
            </p>
          )}
          {d.admin_resolution != null && String(d.admin_resolution) && (
            <p className="mt-2 rounded-md bg-emerald-50 p-2 text-xs text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
              ✓ {d.admin_resolution as string}
            </p>
          )}
          {d.status === "open" && (
            <AdminButton
              variant="success"
              onClick={() => handleResolve(d.id as string)}
              disabled={resolving === d.id}
              className="mt-2 text-xs py-1.5"
            >
              {resolving === d.id ? (
                <Loader2
                  aria-hidden="true"
                  className="h-3.5 w-3.5 animate-spin"
                />
              ) : (
                <Check aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              Resolve
            </AdminButton>
          )}
        </div>
      ))}
    </div>
  );
}

// ============================================================
// REPORTS TAB
// ============================================================
function ReportsTab() {
  const { t } = useLanguage();
  const [reports, setReports] = useState<DbMarketplaceReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("pending");
  // Server-side pagination - moderation queues grow with traffic.
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [total, setTotal] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("marketplace_reports")
        .select("*")
        .order("created_at", { ascending: false })
        .range(page * pageSize, page * pageSize + pageSize - 1);
      let countQuery = supabase
        .from("marketplace_reports")
        .select("*", { count: "exact", head: true });
      if (statusFilter) {
        query = query.eq("status", statusFilter);
        countQuery = countQuery.eq("status", statusFilter);
      }
      const [{ data, error }, { count }] = await Promise.all([
        query,
        countQuery,
      ]);
      if (error) throw error;
      setReports((data ?? []) as unknown as DbMarketplaceReport[]);
      setTotal(count ?? 0);
    } catch {
      /* table may not exist yet */
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page, pageSize]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setPage(0);
  }, [statusFilter]);

  async function handleStatusUpdate(id: string, status: string) {
    try {
      const { error } = await supabase
        .from("marketplace_reports")
        .update({
          status,
          resolved_at:
            status === "resolved" || status === "dismissed"
              ? new Date().toISOString()
              : null,
          resolved_by: (await supabase.auth.getUser()).data.user?.id,
        })
        .eq("id", id);
      if (error) throw error;
      load();
    } catch {
      /* ignore */
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2
          aria-hidden="true"
          className="h-6 w-6 animate-spin text-brand-purple"
        />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {reports.length} reports
        </p>
        <AdminSelect
          aria-label="Filter marketplace reports by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
        >
          <option value="">{t("All Statuses")}</option>
          {Object.entries(REPORT_STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </AdminSelect>
      </div>

      {reports.length === 0 ? (
        <div className="py-12 text-center">
          <Flag className="mx-auto h-10 w-10 text-muted-foreground/80" />
          <p className="mt-3 text-sm font-medium text-foreground dark:text-primary-foreground">
            {t("No reports found")}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-border p-4 dark:border-white/10"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-red-50 px-2 py-1 text-xs font-semibold text-red-600 dark:bg-red-500/10 dark:text-red-400">
                      {REPORT_REASON_LABELS[r.reason] || r.reason}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {REPORT_STATUS_LABELS[r.status] || r.status}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      · {r.report_type}
                    </span>
                  </div>
                  {r.description && (
                    <p className="mt-2 text-sm text-muted-foreground dark:text-muted-foreground/80">
                      {r.description}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">
                    Reported {new Date(r.created_at).toLocaleDateString()}
                  </p>
                </div>
                {r.status === "pending" && (
                  <div className="flex gap-2">
                    <AdminButton
                      variant="success"
                      onClick={() => handleStatusUpdate(r.id, "resolved")}
                      className="text-xs py-1.5"
                    >
                      <Check aria-hidden="true" className="h-3.5 w-3.5" />{" "}
                      Resolve
                    </AdminButton>
                    <AdminButton
                      variant="danger"
                      onClick={() => handleStatusUpdate(r.id, "dismissed")}
                      className="text-xs py-1.5"
                    >
                      <X aria-hidden="true" className="h-3.5 w-3.5" />{" "}
                      {t("Dismiss")}
                    </AdminButton>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <AdminPagination
        page={page}
        pageSize={pageSize}
        total={total}
        loading={loading}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(0);
        }}
      />
    </div>
  );
}

// ============================================================
// REVIEWS TAB
// ============================================================
function ReviewsTab() {
  const { t } = useLanguage();
  const [reviews, setReviews] = useState<DbMarketplaceReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("published");
  // Server-side pagination - review moderation grows with traffic.
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [total, setTotal] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("marketplace_reviews")
        .select("*, reviewer:profiles!reviewer_id(id, full_name, avatar_url)")
        .order("created_at", { ascending: false })
        .range(page * pageSize, page * pageSize + pageSize - 1);
      let countQuery = supabase
        .from("marketplace_reviews")
        .select("*", { count: "exact", head: true });
      if (statusFilter) {
        query = query.eq("status", statusFilter);
        countQuery = countQuery.eq("status", statusFilter);
      }
      const [{ data, error }, { count }] = await Promise.all([
        query,
        countQuery,
      ]);
      if (error) throw error;
      setReviews((data ?? []) as unknown as DbMarketplaceReview[]);
      setTotal(count ?? 0);
    } catch {
      /* table may not exist yet */
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page, pageSize]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setPage(0);
  }, [statusFilter]);

  async function handleStatusUpdate(id: string, status: string) {
    try {
      const { error } = await supabase
        .from("marketplace_reviews")
        .update({ status })
        .eq("id", id);
      if (error) throw error;
      load();
    } catch {
      /* ignore */
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2
          aria-hidden="true"
          className="h-6 w-6 animate-spin text-brand-purple"
        />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {reviews.length} reviews
        </p>
        <AdminSelect
          aria-label="Filter marketplace reviews by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
        >
          <option value="">{t("All Statuses")}</option>
          {Object.entries(REVIEW_STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </AdminSelect>
      </div>

      {reviews.length === 0 ? (
        <div className="py-12 text-center">
          <MessageSquare className="mx-auto h-10 w-10 text-muted-foreground/80" />
          <p className="mt-3 text-sm font-medium text-foreground dark:text-primary-foreground">
            {t("No reviews found")}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-border p-4 dark:border-white/10"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <div className="flex">
                      <span className="text-xs font-medium text-foreground">
                        {r.rating} / 5
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      · {r.review_type}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      · {REVIEW_STATUS_LABELS[r.status] || r.status}
                    </span>
                  </div>
                  {r.title && (
                    <p className="mt-2 text-sm font-semibold text-foreground dark:text-primary-foreground">
                      {r.title}
                    </p>
                  )}
                  {r.body && (
                    <p className="mt-1 text-sm text-muted-foreground dark:text-muted-foreground/80">
                      {r.body}
                    </p>
                  )}
                  {r.reviewer && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      By {r.reviewer.full_name} ·{" "}
                      {new Date(r.created_at).toLocaleDateString()}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  {r.status === "published" && (
                    <AdminButton
                      variant="danger"
                      onClick={() => handleStatusUpdate(r.id, "hidden")}
                      className="text-xs py-1.5"
                    >
                      <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />{" "}
                      {t("Hide")}
                    </AdminButton>
                  )}
                  {r.status === "hidden" && (
                    <AdminButton
                      variant="success"
                      onClick={() => handleStatusUpdate(r.id, "published")}
                      className="text-xs py-1.5"
                    >
                      <Eye aria-hidden="true" className="h-3.5 w-3.5" />{" "}
                      {t("Publish")}
                    </AdminButton>
                  )}
                  {r.status !== "removed" && (
                    <AdminButton
                      variant="danger"
                      onClick={() => handleStatusUpdate(r.id, "removed")}
                      className="text-xs py-1.5"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />{" "}
                      Remove
                    </AdminButton>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <AdminPagination
        page={page}
        pageSize={pageSize}
        total={total}
        loading={loading}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(0);
        }}
      />
    </div>
  );
}

// ============================================================
// SELLERS TAB
// ============================================================
function SellersTab() {
  const { t } = useLanguage();
  const [sellers, setSellers] = useState<DbMarketplaceSellerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [verificationFilter, setVerificationFilter] = useState("");
  // Server-side pagination - seller onboarding grows over time.
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [total, setTotal] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("marketplace_seller_profiles")
        .select("*")
        .order("created_at", { ascending: false })
        .range(page * pageSize, page * pageSize + pageSize - 1);
      let countQuery = supabase
        .from("marketplace_seller_profiles")
        .select("*", { count: "exact", head: true });
      if (verificationFilter) {
        query = query.eq("verification_status", verificationFilter);
        countQuery = countQuery.eq("verification_status", verificationFilter);
      }
      const [{ data, error }, { count }] = await Promise.all([
        query,
        countQuery,
      ]);
      if (error) throw error;
      setSellers((data ?? []) as unknown as DbMarketplaceSellerProfile[]);
      setTotal(count ?? 0);
    } catch {
      /* table may not exist yet */
    } finally {
      setLoading(false);
    }
  }, [verificationFilter, page, pageSize]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setPage(0);
  }, [verificationFilter]);

  async function handleVerify(id: string) {
    try {
      const { error } = await supabase
        .from("marketplace_seller_profiles")
        .update({
          verification_status: "verified",
          verified_at: new Date().toISOString(),
          verified_by: (await supabase.auth.getUser()).data.user?.id,
        })
        .eq("id", id);
      if (error) throw error;
      load();
    } catch {
      /* ignore */
    }
  }

  async function handleReject(id: string) {
    try {
      const { error } = await supabase
        .from("marketplace_seller_profiles")
        .update({ verification_status: "rejected" })
        .eq("id", id);
      if (error) throw error;
      load();
    } catch {
      /* ignore */
    }
  }

  async function handleSuspend(id: string) {
    const reason = prompt("Reason for suspension?");
    if (!reason) return;
    try {
      const { error } = await supabase
        .from("marketplace_seller_profiles")
        .update({
          is_suspended: true,
          suspended_reason: reason,
          suspended_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (error) throw error;
      load();
    } catch {
      /* ignore */
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2
          aria-hidden="true"
          className="h-6 w-6 animate-spin text-brand-purple"
        />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {sellers.length} sellers
        </p>
        <AdminSelect
          aria-label="Filter marketplace sellers by verification status"
          value={verificationFilter}
          onChange={(e) => setVerificationFilter(e.target.value)}
          className="rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
        >
          <option value="">{t("All Verification Statuses")}</option>
          {Object.entries(SELLER_VERIFICATION_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </AdminSelect>
      </div>

      {sellers.length === 0 ? (
        <div className="py-12 text-center">
          <Store className="mx-auto h-10 w-10 text-muted-foreground/80" />
          <p className="mt-3 text-sm font-medium text-foreground dark:text-primary-foreground">
            {t("No sellers found")}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sellers.map((s) => (
            <div
              key={s.id}
              className="rounded-xl border border-border p-4 dark:border-white/10"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    {s.verification_status === "verified" && (
                      <BadgeCheck className="h-4 w-4 text-brand-purple" />
                    )}
                    <span className="text-sm font-semibold text-foreground dark:text-primary-foreground">
                      {s.business_name || "Individual Seller"}
                    </span>
                    <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground dark:bg-white/5">
                      {SELLER_TYPE_LABELS[s.seller_type] || s.seller_type}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                    <span>
                      {SELLER_VERIFICATION_LABELS[s.verification_status] ||
                        s.verification_status}
                    </span>
                    <span>· {s.active_listing_count} active listings</span>
                    <span>· {s.total_sales} sales</span>
                    {s.rating_count > 0 && (
                      <span>
                        · {s.rating_avg.toFixed(1)} rating ({s.rating_count})
                      </span>
                    )}
                    {s.is_suspended && (
                      <span className="font-semibold text-red-500">
                        · SUSPENDED
                      </span>
                    )}
                  </div>
                  {s.business_phone && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {s.business_phone}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  {s.verification_status === "pending" && (
                    <>
                      <AdminButton
                        variant="success"
                        onClick={() => handleVerify(s.id)}
                        className="text-xs py-1.5"
                      >
                        <Check aria-hidden="true" className="h-3.5 w-3.5" />{" "}
                        Verify
                      </AdminButton>
                      <AdminButton
                        variant="danger"
                        onClick={() => handleReject(s.id)}
                        className="text-xs py-1.5"
                      >
                        <X aria-hidden="true" className="h-3.5 w-3.5" />{" "}
                        {t("Reject")}
                      </AdminButton>
                    </>
                  )}
                  {!s.is_suspended && s.verification_status === "verified" && (
                    <AdminButton
                      variant="danger"
                      onClick={() => handleSuspend(s.id)}
                      className="text-xs py-1.5"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" /> {t("Suspend")}
                    </AdminButton>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <AdminPagination
        page={page}
        pageSize={pageSize}
        total={total}
        loading={loading}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(0);
        }}
      />
    </div>
  );
}
