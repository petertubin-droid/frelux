/**
 * Supplier workspace.
 *
 * The supplier's side of the marketplace: verification progress, catalogue and
 * moderation state, delivery coverage, buyer requests to quote, and orders to
 * progress. Trust actions (verification requests, order movement) go through the
 * supplier-ops function; nothing here can raise its own verification level.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  Loader2,
  Package,
  Truck,
  Inbox,
  ClipboardList,
  Plus,
  UploadCloud,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { Input } from "@/components/ui/shadcn/input";
import { Badge } from "@/components/ui/shadcn/badge";
import { useAuth } from "@/lib/auth";
import { useSeo } from "@/lib/seo";
import { formatByCode } from "@/lib/international/currency-format";
import { COUNTRY_OPTIONS } from "@/lib/international/countries";
import {
  fetchMySupplier,
  fetchSupplierListings,
  fetchVerificationEvents,
  saveDeliveryZone,
  removeDeliveryZone,
  saveListing,
} from "@/lib/suppliers/queries";
import {
  advanceOrderStatus,
  fetchOrders,
  fetchOpenRequestsForSupplier,
  fetchMyQuotes,
  orderStatusLabel,
  quoteTotals,
  submitQuote,
} from "@/lib/suppliers/procurement";
import {
  nextLevel,
  requestableLevels,
  verificationDefinition,
  verificationRequirements,
  publicBadge,
} from "@/lib/suppliers/verification";
import { submitListingPriceForReview } from "@/lib/suppliers/index-bridge";
import {
  SUPPLIER_CATEGORIES,
  categoryDefaultUnit,
  categoryLabel,
  type MaterialOrder,
  type MaterialRequest,
  type MaterialRequestItem,
  type MaterialRequestQuote,
  type SupplierDeliveryZone,
  type SupplierListing,
  type SupplierProfile,
} from "@/lib/suppliers/types";
import { supabase } from "@/lib/supabase";
import PageHeader from "@/components/ui/PageHeader";
import Container from "@/components/ui/Container";

const MARKET_CURRENCY: Record<string, string> = Object.fromEntries(
  COUNTRY_OPTIONS.flatMap((group) => group.countries).map((c) => [
    c.code,
    c.currency,
  ]),
);

/**
 * The supplier's own market currency. Listings and delivery fees used to be
 * NGN in Nigeria and USD everywhere else, so a Ghana supplier's cedi prices
 * were stored and shown as dollars.
 */
function supplierCurrency(marketCode: string): string {
  const code = marketCode.toUpperCase() === "UK" ? "GB" : marketCode.toUpperCase();
  return MARKET_CURRENCY[code] ?? "USD";
}

/** A typed amount: blank → null, unreadable → NaN (never a silent 0). */
function readAmount(text: string): number | null {
  const trimmed = text.replace(/,/g, "").trim();
  if (trimmed === "") return null;
  return Number(trimmed);
}

type Tab = "verification" | "catalogue" | "delivery" | "requests" | "orders";

const TABS: { key: Tab; label: string; icon: typeof ShieldCheck }[] = [
  { key: "verification", label: "Verification", icon: ShieldCheck },
  { key: "catalogue", label: "Catalogue", icon: Package },
  { key: "delivery", label: "Delivery", icon: Truck },
  { key: "requests", label: "Requests", icon: Inbox },
  { key: "orders", label: "Orders", icon: ClipboardList },
];

export default function SupplierWorkspace() {
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<Tab>("verification");
  const [supplier, setSupplier] = useState<SupplierProfile | null>(null);
  const [listings, setListings] = useState<SupplierListing[]>([]);
  const [zones, setZones] = useState<SupplierDeliveryZone[]>([]);
  const [events, setEvents] = useState<Record<string, unknown>[]>([]);
  const [requests, setRequests] = useState<MaterialRequest[]>([]);
  const [requestItems, setRequestItems] = useState<MaterialRequestItem[]>([]);
  const [quotes, setQuotes] = useState<MaterialRequestQuote[]>([]);
  const [orders, setOrders] = useState<MaterialOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // One server action at a time, so a double tap cannot send twice.
  const acting = useRef(false);

  useSeo({
    title: "Supplier workspace: verification, catalogue and requests",
    description:
      "Manage your supplier catalogue, delivery coverage, verification requests, buyer requests and orders on FRELUX.",
    canonicalPath: "/suppliers/workspace",
    noIndex: true,
  });

  const load = useCallback(async (userId: string) => {
    setLoading(true);
    const { supplier: profile, error: profileError } =
      await fetchMySupplier(userId);
    setSupplier(profile);
    setLoadError(profileError);
    if (profile) {
      const [
        listingResult,
        eventResult,
        requestResult,
        quoteResult,
        orderResult,
        zoneResult,
      ] = await Promise.all([
        fetchSupplierListings(profile.id),
        fetchVerificationEvents(profile.id),
        fetchOpenRequestsForSupplier(profile.market_code),
        fetchMyQuotes(profile.id),
        fetchOrders(userId, "supplier", profile.id),
        supabase
          .from("supplier_delivery_zones")
          .select("*")
          .eq("supplier_id", profile.id)
          .eq("is_active", true),
      ]);
      setListings(listingResult.listings);
      setEvents(eventResult.events as Record<string, unknown>[]);
      setRequests(requestResult.requests);
      setRequestItems(requestResult.items);
      setQuotes(quoteResult.quotes);
      setOrders(orderResult.orders);
      setZones((zoneResult.data ?? []) as SupplierDeliveryZone[]);
      // A failed read is not an empty catalogue, inbox or order book.
      setLoadError(
        listingResult.error ??
          eventResult.error ??
          requestResult.error ??
          quoteResult.error ??
          orderResult.error ??
          zoneResult.error?.message ??
          null,
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (user) load(user.id);
    else setLoading(false);
  }, [user, load]);

  const frelux = useMemo(() => {
    const latest = listings
      .map((l) => new Date(l.price_updated_at).getTime())
      .filter((n) => Number.isFinite(n))
      .sort((a, b) => b - a)[0];
    return latest ? Math.floor((Date.now() - latest) / 86_400_000) : null;
  }, [listings]);

  const requirements =
    supplier && nextLevel(supplier.verification_level)
      ? verificationRequirements(nextLevel(supplier.verification_level)!, {
          hasBusinessRegNo: Boolean(supplier.business_reg_no),
          hasTaxId: Boolean(supplier.tax_id),
          hasAddress: Boolean(supplier.address),
          hasPhone: Boolean(supplier.phone),
          hasEmail: Boolean(supplier.email),
          hasContactName: Boolean(supplier.contact_name),
          hasCategories: supplier.product_categories.length > 0,
          hasListings: listings.length > 0,
          latestPriceDaysOld: frelux,
          priorLevel: supplier.verification_level,
        })
      : [];

  /** Runs one server action; ignores taps while another is in flight. */
  const run = async (
    key: string,
    action: () => Promise<{ error: string | null }>,
    success: string | null,
  ): Promise<boolean> => {
    if (acting.current) return false;
    acting.current = true;
    setBusy(key);
    setError(null);
    setNotice(null);
    let failure: string | null = null;
    try {
      failure = (await action()).error;
    } catch (caught) {
      failure =
        caught instanceof Error ? caught.message : "The action failed.";
    }
    acting.current = false;
    setBusy(null);
    if (failure) {
      setError(failure);
      return false;
    }
    if (success) setNotice(success);
    if (user) load(user.id);
    return true;
  };

  const requestVerification = async (level: string) => {
    if (acting.current) return;
    acting.current = true;
    setBusy("verification");
    setError(null);
    setNotice(null);
    const { data, error: invokeError } = await supabase.functions.invoke(
      "supplier-ops",
      {
        body: {
          action: "request_verification",
          level,
          evidence_ref: supplier?.business_reg_no ?? supplier?.address ?? "",
        },
      },
    );
    acting.current = false;
    setBusy(null);
    const payload = data as {
      ok?: boolean;
      message?: string;
      error?: string;
    } | null;
    if (invokeError || !payload?.ok) {
      setError(
        payload?.error ??
          invokeError?.message ??
          "The request could not be sent.",
      );
      return;
    }
    setNotice(payload.message ?? "Verification request sent.");
    if (user) load(user.id);
  };

  const submitIndexPrice = async (listing: SupplierListing) => {
    if (!supplier) return;
    if (acting.current) return;
    acting.current = true;
    setBusy(listing.id);
    const result = await submitListingPriceForReview({
      // The supplier's own market: without it every listing was sent to the
      // Nigeria index, so a Ghana supplier's cedi price was read as naira.
      marketCode: supplier.market_code,
      cityName: supplier.city,
      itemName: listing.product_name,
      price: Number(listing.unit_price),
      unit: listing.unit,
      vendorName: supplier.company_name,
      contactEmail: supplier.email,
      notes: `Supplier listing ${listing.id}`,
    });
    acting.current = false;
    setBusy(null);
    setError(result.error);
    // Outside Nigeria the bridge explains that index review is not open yet;
    // that message used to be dropped, so the button appeared to do nothing.
    setNotice(result.error ? null : result.message || null);
  };

  const addListing = async (form: {
    category: string;
    name: string;
    brand: string;
    spec: string;
    unit: string;
    price: string;
    deliveryFee: string;
    inStock: boolean;
  }) => {
    if (!supplier) return;
    const price = readAmount(form.price);
    const fee = readAmount(form.deliveryFee);
    if (price === null || !Number.isFinite(price) || price <= 0) {
      setNotice(null);
      setError("Enter the listing price as a number above 0.");
      return false;
    }
    if (fee !== null && (!Number.isFinite(fee) || fee < 0)) {
      setNotice(null);
      setError(
        "Enter the delivery fee as a number of 0 or more, or leave it blank if you quote delivery.",
      );
      return false;
    }
    const currency = supplierCurrency(supplier.market_code);
    return run("listing", () => saveListing({
      supplier_id: supplier.id,
      market_code: supplier.market_code,
      material_category: form.category,
      material_slug:
        `${form.category}-${form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`.slice(
          0,
          80,
        ),
      product_name: form.name,
      brand: form.brand || null,
      specification: form.spec || null,
      unit: form.unit,
      unit_price: price,
      currency,
      minimum_order_qty: null,
      in_stock: form.inStock,
      lead_time_days: null,
      delivery_available: fee !== null || supplier.delivery_fee_model !== "quoted",
      delivery_fee: fee,
      delivery_fee_currency: fee !== null ? currency : null,
      description: null,
    }), "Listing added. It is queued for moderation before it appears in the public directory.");
  };

  const addZone = async (form: {
    city: string;
    neighbourhood: string;
    fee: string;
    eta: string;
  }) => {
    if (!supplier) return;
    const fee = readAmount(form.fee);
    const eta = readAmount(form.eta);
    if (fee !== null && (!Number.isFinite(fee) || fee < 0)) {
      setNotice(null);
      setError("Enter the delivery fee as a number of 0 or more (0 is free delivery).");
      return false;
    }
    if (eta !== null && (!Number.isInteger(eta) || eta < 0)) {
      setNotice(null);
      setError("Enter the days to deliver as a whole number, or leave it blank.");
      return false;
    }
    return run(
      "zone",
      () =>
        saveDeliveryZone({
          supplier_id: supplier.id,
          market_code: supplier.market_code,
          city: form.city.trim(),
          neighbourhood: form.neighbourhood.trim() || null,
          delivery_fee: fee ?? 0,
          currency: supplierCurrency(supplier.market_code),
          eta_days: eta,
          is_active: true,
        }),
      `Delivery zone added for ${form.city.trim()}.`,
    );
  };

  const quote = async (
    request: MaterialRequest,
    rates: Record<string, string>,
    delivery: string,
    days: string,
  ) => {
    if (!supplier || !user) return;
    const items = requestItems.filter((item) => item.request_id === request.id);
    const fee = readAmount(delivery);
    const lead = readAmount(days);
    if (fee !== null && (!Number.isFinite(fee) || fee < 0)) {
      setNotice(null);
      setError(`${request.reference}: enter the delivery fee as a number of 0 or more.`);
      return;
    }
    if (lead !== null && (!Number.isInteger(lead) || lead < 0)) {
      setNotice(null);
      setError(`${request.reference}: enter the lead time as a whole number of days.`);
      return;
    }
    const lines = items.map((item) => ({
      request_item_id: item.id,
      description: [item.product_name, item.brand, item.specification]
        .filter(Boolean)
        .join(" · "),
      unit: item.unit,
      quantity: Number(item.quantity),
      unit_rate: readAmount(rates[item.id] ?? "") ?? 0,
    }));
    await run(
      request.id,
      async () => {
        const { quote: created, error: quoteError } = await submitQuote({
          requestId: request.id,
          supplierId: supplier.id,
          supplierUserId: user.id,
          currency: request.currency,
          lines,
          deliveryFee: fee ?? 0,
          leadTimeDays: lead,
          validUntil: new Date(Date.now() + 7 * 86_400_000)
            .toISOString()
            .slice(0, 10),
          notes: null,
        });
        if (quoteError || !created)
          return { error: quoteError ?? "The quotation was not saved." };
        await supabase
          .from("material_requests")
          .update({ status: "quoted" })
          .eq("id", request.id)
          .eq("status", "open");
        return { error: null };
      },
      `Quotation sent for ${request.reference}.`,
    );
  };

  const advance = (
    order: MaterialOrder,
    status: "confirmed" | "dispatched" | "delivered",
    label: string,
  ) =>
    run(
      order.id,
      () => advanceOrderStatus(order.id, status),
      `${order.reference}: ${label}.`,
    );

  const removeZone = (zone: SupplierDeliveryZone) =>
    run(
      zone.id,
      () => removeDeliveryZone(zone.id),
      `Delivery zone removed: ${[zone.neighbourhood, zone.city].filter(Boolean).join(", ")}.`,
    );

  if (authLoading || loading) {
    return (
      <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-16 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading your workspace…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-semibold text-slate-900">
          Supplier workspace
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in to manage your supplier profile and requests.
        </p>
        <Link to="/login" className="mt-4 inline-block">
          <Button>Sign in</Button>
        </Link>
      </div>
    );
  }

  if (!supplier && loadError) {
    // Never send a registered supplier to register again because a read failed.
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-semibold text-slate-900">
          Your workspace could not be loaded
        </h1>
        <p role="alert" className="mt-2 text-sm text-slate-600">
          FRELUX could not read your supplier profile just now ({loadError}).
        </p>
        <Button className="mt-4" onClick={() => load(user.id)}>
          Try again
        </Button>
      </div>
    );
  }

  if (!supplier) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-semibold text-slate-900">
          No supplier profile yet
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Register your business to publish a catalogue and receive material
          requests.
        </p>
        <Link to="/suppliers/register" className="mt-4 inline-block">
          <Button>Register a supplier</Button>
        </Link>
      </div>
    );
  }

  const badge = publicBadge(supplier.verification_level);
  const definition = verificationDefinition(supplier.verification_level);
  const pendingRequests = requests.filter(
    (request) =>
      !quotes.some(
        (quote) =>
          quote.request_id === request.id && quote.status !== "withdrawn",
      ),
  );

  return (
    <>
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: "Suppliers", path: "/suppliers" },
          { label: supplier.company_name },
        ]}
        eyebrow="Supplier workspace"
        title={supplier.company_name}
        actions={
          <Link to="/marketplace/supplier-portal">
            <Button variant="outline" size="sm">
              Bulk price editor
            </Button>
          </Link>
        }
      />

      <Container className="max-w-6xl pb-12 pt-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
              <Badge
                variant={
                  badge.tone === "positive"
                    ? "default"
                    : badge.tone === "info"
                      ? "secondary"
                      : "outline"
                }
              >
                {badge.label}
              </Badge>
              <span>
                {[supplier.neighbourhood, supplier.city]
                  .filter(Boolean)
                  .join(", ")}{" "}
                · {supplier.market_code}
              </span>
              {supplier.public_slug ? (
                <Link
                  to={`/suppliers/${supplier.public_slug}`}
                  className="inline-flex items-center gap-1 text-sky-700 hover:underline"
                >
                  View public profile <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              ) : null}
            </p>
          </div>
        </header>

        {notice ? (
          <p className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            {notice}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        ) : null}
        {loadError ? (
          <div role="alert" className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            Part of your workspace could not be loaded, so the lists below may
            be incomplete. ({loadError})
            <Button size="sm" variant="outline" className="ml-2" onClick={() => load(user.id)}>
              Try again
            </Button>
          </div>
        ) : null}

        <nav className="mt-5 flex flex-wrap gap-1 border-b border-slate-200">
          {TABS.map((entry) => {
            const Icon = entry.icon;
            const active = tab === entry.key;
            return (
              <button
                key={entry.key}
                type="button"
                onClick={() => setTab(entry.key)}
                className={
                  active
                    ? "inline-flex items-center gap-1.5 border-b-2 border-slate-900 px-3 py-2 text-sm font-medium text-slate-900"
                    : "inline-flex items-center gap-1.5 px-3 py-2 text-sm text-slate-600 hover:text-slate-900"
                }
              >
                <Icon className="h-4 w-4" /> {entry.label}
                {entry.key === "requests" && pendingRequests.length > 0 ? (
                  <span className="rounded bg-sky-100 px-1.5 text-xs text-sky-800">
                    {pendingRequests.length}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {tab === "verification" ? (
          <section className="mt-5 grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="text-sm font-semibold text-slate-900">
                {definition.label}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {definition.meaning}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                {definition.doesNotMean}
              </p>

              {nextLevel(supplier.verification_level) ? (
                <div className="mt-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Next level:{" "}
                    {
                      verificationDefinition(
                        nextLevel(supplier.verification_level)!,
                      ).label
                    }
                  </h3>
                  <ul className="mt-2 space-y-1 text-xs">
                    {requirements.map((requirement) => (
                      <li
                        key={requirement.requirement}
                        className="flex items-center gap-1.5"
                      >
                        {requirement.met ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <span className="inline-block h-3.5 w-3.5 rounded-full border border-slate-300" />
                        )}
                        <span
                          className={
                            requirement.met
                              ? "text-slate-600"
                              : "text-slate-800"
                          }
                        >
                          {requirement.requirement}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    size="sm"
                    className="mt-3"
                    disabled={busy === "verification"}
                    onClick={() =>
                      requestVerification(
                        nextLevel(supplier.verification_level)!,
                      )
                    }
                  >
                    {busy === "verification" ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : null}
                    Request{" "}
                    {
                      verificationDefinition(
                        nextLevel(supplier.verification_level)!,
                      ).shortLabel
                    }
                  </Button>
                  <p className="mt-1 text-xs text-slate-500">
                    FRELUX reviews the request, then approves or rejects it.
                    Levels are granted one step at a time.
                  </p>
                </div>
              ) : (
                <p className="mt-3 rounded bg-emerald-50 px-2 py-1.5 text-xs text-emerald-800">
                  This is the highest verification level. Keeping prices current
                  is what keeps it meaningful.
                </p>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="text-sm font-semibold text-slate-900">
                Verification history
              </h2>
              {events.length === 0 ? (
                <p className="mt-1 text-xs text-slate-600">
                  No verification requests yet.
                </p>
              ) : (
                <ul className="mt-2 space-y-2 text-xs text-slate-600">
                  {events.map((event) => (
                    <li
                      key={String(event.id)}
                      className="border-b border-slate-100 pb-2 last:border-b-0"
                    >
                      <span className="font-medium text-slate-800">
                        {String(event.action)}
                      </span>{" "}
                      · {String(event.requested_level).replace(/_/g, " ")} ·{" "}
                      {new Date(String(event.created_at)).toLocaleDateString()}
                      {event.note ? (
                        <p className="mt-0.5 text-slate-500">
                          {String(event.note)}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-xs text-slate-500">
                Requestable now:{" "}
                {requestableLevels(supplier.verification_level)
                  .map((level) => verificationDefinition(level).shortLabel)
                  .join(", ") || "none"}
              </p>
            </div>
          </section>
        ) : null}

        {tab === "catalogue" ? (
          <CatalogueTab
            listings={listings}
            busy={busy}
            onSubmitIndex={submitIndexPrice}
            onAdd={addListing}
            currency={supplierCurrency(supplier.market_code)}
          />
        ) : null}

        {tab === "delivery" ? (
          <section className="mt-5 grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="text-sm font-semibold text-slate-900">
                Delivery zones
              </h2>
              {zones.length === 0 ? (
                <p className="mt-1 text-xs text-slate-600">
                  No zones yet. Buyers filter by delivery coverage, so adding
                  your cities helps you appear.
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {zones.map((zone) => (
                    <li
                      key={zone.id}
                      className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5"
                    >
                      <span>
                        {[zone.neighbourhood, zone.city]
                          .filter(Boolean)
                          .join(", ")}{" "}
                        ·{" "}
                        {zone.delivery_fee === 0
                          ? "free"
                          : formatByCode(zone.delivery_fee, zone.currency)}
                      </span>
                      <button
                        type="button"
                        disabled={busy !== null}
                        aria-label={`Remove delivery zone ${[zone.neighbourhood, zone.city].filter(Boolean).join(", ")}`}
                        onClick={() => removeZone(zone)}
                        className="text-red-600 hover:underline disabled:opacity-50"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <ZoneForm
              onAdd={addZone}
              busy={busy === "zone"}
              defaultCity={supplier.city ?? ""}
            />
          </section>
        ) : null}

        {tab === "requests" ? (
          <RequestsTab
            requests={pendingRequests}
            items={requestItems}
            busy={busy}
            onQuote={quote}
          />
        ) : null}

        {tab === "orders" ? (
          <section className="mt-5 space-y-3">
            {orders.length === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
                No orders yet. When a buyer awards your quotation it appears
                here with the status and delivery record.
              </p>
            ) : (
              orders.map((order) => (
                <article
                  key={order.id}
                  className="rounded-lg border border-slate-200 bg-white p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {order.reference}
                      </p>
                      <p className="text-xs text-slate-500">
                        {orderStatusLabel(order.status)} ·{" "}
                        {formatByCode(order.total, order.currency)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {order.status === "placed" ? (
                        <Button
                          size="sm"
                          disabled={busy !== null}
                          onClick={() => advance(order, "confirmed", "order confirmed")}
                        >
                          Confirm order
                        </Button>
                      ) : null}
                      {order.status === "confirmed" ? (
                        <Button
                          size="sm"
                          disabled={busy !== null}
                          onClick={() => advance(order, "dispatched", "marked dispatched")}
                        >
                          Mark dispatched
                        </Button>
                      ) : null}
                      {order.status === "dispatched" ? (
                        <Button
                          size="sm"
                          disabled={busy !== null}
                          onClick={() => advance(order, "delivered", "marked delivered")}
                        >
                          Mark delivered
                        </Button>
                      ) : null}
                      {order.status === "delivered" ? (
                        <span className="text-xs text-slate-500">
                          Waiting for the buyer to confirm receipt.
                        </span>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))
            )}
          </section>
        ) : null}
      </Container>
    </>
  );
}

function CatalogueTab({
  listings,
  busy,
  onSubmitIndex,
  onAdd,
  currency,
}: {
  listings: SupplierListing[];
  busy: string | null;
  onSubmitIndex: (listing: SupplierListing) => void;
  onAdd: (form: {
    category: string;
    name: string;
    brand: string;
    spec: string;
    unit: string;
    price: string;
    deliveryFee: string;
    inStock: boolean;
  }) => Promise<boolean | undefined>;
  currency: string;
}) {
  const [form, setForm] = useState({
    category: SUPPLIER_CATEGORIES[0].slug,
    name: "",
    brand: "",
    spec: "",
    unit: categoryDefaultUnit(SUPPLIER_CATEGORIES[0].slug),
    price: "",
    deliveryFee: "",
    inStock: true,
  });

  return (
    <section className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-slate-900">
          Your listings ({listings.length})
        </h2>
        {listings.length === 0 ? (
          <p className="mt-1 text-xs text-slate-600">
            Nothing listed yet. Add your first product on the right.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {listings.map((listing) => (
              <li key={listing.id} className="py-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {listing.product_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {categoryLabel(listing.material_category)} ·{" "}
                      {listing.brand ?? "no brand"} · updated{" "}
                      {new Date(listing.price_updated_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-slate-900">
                    {formatByCode(Number(listing.unit_price), listing.currency)}
                    /{listing.unit}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                  <Badge
                    variant={
                      listing.listing_status === "active"
                        ? "default"
                        : listing.listing_status === "pending"
                          ? "secondary"
                          : "outline"
                    }
                    className="text-xs"
                  >
                    {listing.listing_status === "active"
                      ? "Live"
                      : listing.listing_status === "pending"
                        ? "Awaiting moderation"
                        : listing.listing_status}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => onSubmitIndex(listing)}
                    disabled={busy === listing.id}
                    className="inline-flex items-center gap-1 font-medium text-sky-700 hover:underline disabled:opacity-50"
                  >
                    <UploadCloud className="h-3.5 w-3.5" /> Submit price to
                    index
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Plus className="h-4 w-4" /> Add a listing
        </h2>
        <div className="mt-2 space-y-2 text-sm">
          <select
            aria-label="Category"
            value={form.category}
            onChange={(e) =>
              setForm({
                ...form,
                category: e.target.value,
                unit: categoryDefaultUnit(e.target.value),
              })
            }
            className="h-9 w-full rounded-md border border-slate-200 px-2 text-sm"
          >
            {SUPPLIER_CATEGORIES.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.label}
              </option>
            ))}
          </select>
          <Input
            placeholder="Product name"
            aria-label="Product name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Input
            placeholder="Brand"
            aria-label="Brand"
            value={form.brand}
            onChange={(e) => setForm({ ...form, brand: e.target.value })}
          />
          <Input
            placeholder="Specification (grade, size, thickness)"
            aria-label="Specification"
            value={form.spec}
            onChange={(e) => setForm({ ...form, spec: e.target.value })}
          />
          <div className="flex gap-2">
            <Input
              placeholder="Unit"
            aria-label="Unit"
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
            />
            <Input
              placeholder={`Price (${currency})`}
              aria-label={`Price (${currency})`}
              inputMode="decimal"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
          </div>
          <Input
            placeholder={`Delivery fee per order (${currency}), blank if quoted`}
            aria-label={`Delivery fee per order (${currency})`}
            inputMode="decimal"
            value={form.deliveryFee}
            onChange={(e) => setForm({ ...form, deliveryFee: e.target.value })}
          />
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={form.inStock}
              onChange={(e) => setForm({ ...form, inStock: e.target.checked })}
            />
            In stock now
          </label>
          <Button
            size="sm"
            disabled={busy !== null || !form.name.trim() || !form.price.trim()}
            onClick={async () => {
              // A saved listing clears the form for the next product.
              if (await onAdd(form))
                setForm((prev) => ({
                  ...prev,
                  name: "",
                  brand: "",
                  spec: "",
                  price: "",
                  deliveryFee: "",
                }));
            }}
          >
            {busy === "listing" ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            Add listing
          </Button>
          <p className="text-xs text-slate-500">
            New listings are reviewed before they appear publicly. Price updates
            keep their own timestamp.
          </p>
        </div>
      </div>
    </section>
  );
}

function ZoneForm({
  onAdd,
  busy,
  defaultCity,
}: {
  onAdd: (form: {
    city: string;
    neighbourhood: string;
    fee: string;
    eta: string;
  }) => Promise<boolean | undefined>;
  busy: boolean;
  defaultCity: string;
}) {
  const [form, setForm] = useState({
    city: defaultCity,
    neighbourhood: "",
    fee: "0",
    eta: "",
  });
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="text-sm font-semibold text-slate-900">
        Add a delivery zone
      </h2>
      <div className="mt-2 space-y-2 text-sm">
        <Input
          placeholder="City"
          aria-label="City"
          value={form.city}
          onChange={(e) => setForm({ ...form, city: e.target.value })}
        />
        <Input
          placeholder="Neighbourhood (optional)"
            aria-label="Neighbourhood (optional)"
          value={form.neighbourhood}
          onChange={(e) => setForm({ ...form, neighbourhood: e.target.value })}
        />
        <div className="flex gap-2">
          <Input
            placeholder="Delivery fee"
            aria-label="Delivery fee"
            inputMode="decimal"
            value={form.fee}
            onChange={(e) => setForm({ ...form, fee: e.target.value })}
          />
          <Input
            placeholder="Days to deliver"
            aria-label="Days to deliver"
            inputMode="numeric"
            value={form.eta}
            onChange={(e) => setForm({ ...form, eta: e.target.value })}
          />
        </div>
        <Button
          size="sm"
          disabled={busy || !form.city.trim()}
          onClick={async () => {
            if (await onAdd(form))
              setForm((prev) => ({ ...prev, neighbourhood: "", eta: "" }));
          }}
        >
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Add zone
        </Button>
      </div>
    </div>
  );
}

function RequestsTab({
  requests,
  items,
  busy,
  onQuote,
}: {
  requests: MaterialRequest[];
  items: MaterialRequestItem[];
  busy: string | null;
  onQuote: (
    request: MaterialRequest,
    rates: Record<string, string>,
    delivery: string,
    days: string,
  ) => void;
}) {
  const [rates, setRates] = useState<Record<string, string>>({});
  const [delivery, setDelivery] = useState<Record<string, string>>({});
  const [days, setDays] = useState<Record<string, string>>({});

  if (requests.length === 0) {
    return (
      <p className="mt-5 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
        No open requests in your market right now. Requests appear here when
        buyers post them.
      </p>
    );
  }

  return (
    <section className="mt-5 space-y-4">
      {requests.map((request) => {
        const lines = items.filter((item) => item.request_id === request.id);
        // Each request is quoted in its own currency.
        const currency = request.currency;
        const draft = {
          lines: lines.map((line) => ({
            quantity: Number(line.quantity),
            unit_rate: Number((rates[line.id] ?? "").replace(/,/g, "")) || 0,
          })),
          deliveryFee:
            Number((delivery[request.id] ?? "").replace(/,/g, "")) || 0,
        };
        const totals = quoteTotals(draft);
        const ready =
          lines.length > 0 &&
          lines.every(
            (line) => Number((rates[line.id] ?? "").replace(/,/g, "")) > 0,
          );

        return (
          <article
            key={request.id}
            className="rounded-lg border border-slate-200 bg-white p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {request.title}
                </p>
                <p className="text-xs text-slate-500">
                  {request.reference} ·{" "}
                  {[request.neighbourhood, request.city]
                    .filter(Boolean)
                    .join(", ")}{" "}
                  ·{" "}
                  {request.needed_by
                    ? `needed by ${request.needed_by}`
                    : "date flexible"}
                </p>
                {request.notes ? (
                  <p className="mt-1 text-xs text-slate-600">{request.notes}</p>
                ) : null}
              </div>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                {request.status}
              </span>
            </div>

            <ul className="mt-3 space-y-1.5">
              {lines.map((line) => (
                <li
                  key={line.id}
                  className="flex flex-wrap items-center gap-2 text-sm"
                >
                  <span className="min-w-0 flex-1 truncate text-slate-700">
                    {line.product_name}
                    {line.specification ? (
                      <span className="text-slate-400">
                        {" "}
                        · {line.specification}
                      </span>
                    ) : null}{" "}
                    · {Number(line.quantity)} {line.unit}
                  </span>
                  <Input
                    className="w-28"
                    inputMode="decimal"
                    placeholder="Rate"
                    aria-label={`${request.reference} rate for ${line.product_name} (${currency} per ${line.unit})`}
                    value={rates[line.id] ?? ""}
                    onChange={(e) =>
                      setRates({ ...rates, [line.id]: e.target.value })
                    }
                  />
                </li>
              ))}
            </ul>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <Input
                className="w-32"
                inputMode="decimal"
                placeholder={`Delivery (${currency})`}
                aria-label={`${request.reference} delivery fee (${currency})`}
                value={delivery[request.id] ?? ""}
                onChange={(e) =>
                  setDelivery({ ...delivery, [request.id]: e.target.value })
                }
              />
              <Input
                className="w-28"
                inputMode="numeric"
                placeholder="Lead days"
                aria-label={`${request.reference} lead time in days`}
                value={days[request.id] ?? ""}
                onChange={(e) =>
                  setDays({ ...days, [request.id]: e.target.value })
                }
              />
              <span className="text-xs text-slate-500">
                Subtotal {formatByCode(totals.subtotal, currency)} · total{" "}
                {formatByCode(totals.total, currency)}
              </span>
              <Button
                size="sm"
                className="ml-auto"
                disabled={!ready || busy !== null}
                aria-label={`Send quotation for ${request.reference}`}
                onClick={() =>
                  onQuote(
                    request,
                    rates,
                    delivery[request.id] ?? "",
                    days[request.id] ?? "",
                  )
                }
              >
                {busy === request.id ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Send quotation
              </Button>
            </div>
          </article>
        );
      })}
    </section>
  );
}
