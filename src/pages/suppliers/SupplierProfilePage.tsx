/**
 * Public supplier profile.
 *
 * Shows what the supplier published, what FRELUX checked, and how each listing
 * sits against the published Material Price Index when a verified benchmark
 * exists. Verification copy is explicit that no level is a quality warranty.
 */

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  Phone,
  Mail,
  Truck,
  ShieldCheck,
  Loader2,
  Bookmark,
  BookmarkCheck,
  Flag,
  ArrowRight,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { useAuth } from "@/lib/auth";
import { useSeo, SITE_URL } from "@/lib/seo";
import Container from "@/components/ui/Container";
import PageHeader from "@/components/ui/PageHeader";
import { formatByCode } from "@/lib/international/currency-format";
import {
  fetchSavedSupplierIds,
  fetchSupplierBySlug,
  reportSupplier,
  saveSupplier,
  unsaveSupplier,
} from "@/lib/suppliers/queries";
import {
  publicBadge,
  verificationDefinition,
} from "@/lib/suppliers/verification";
import {
  categoryLabel,
  type SupplierDeliveryZone,
  type SupplierListing,
  type SupplierProfile,
} from "@/lib/suppliers/types";
import {
  benchmarkSummary,
  fetchIndexBenchmark,
  type IndexBenchmark,
} from "@/lib/suppliers/index-bridge";
import { supplierCurrency } from "@/lib/suppliers/currency";
import AdSlot from "@/components/ui/AdSlot";
import { jsonLdScript } from "@/lib/structured-data";

function ListingRow({
  listing,
  benchmark,
}: {
  listing: SupplierListing;
  benchmark: IndexBenchmark | null | undefined;
}) {
  const badge =
    benchmark && benchmark.isVerified
      ? benchmark.differencePct === null
        ? "Index price in another currency"
        : benchmark.differencePct > 0
          ? `${benchmark.differencePct.toFixed(1)}% above index`
          : benchmark.differencePct < 0
            ? `${Math.abs(benchmark.differencePct).toFixed(1)}% below index`
            : "At the index price"
      : null;

  return (
    <li className="border-b border-slate-100 py-3 last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-900">
            {listing.product_name}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {[listing.brand, listing.specification]
              .filter(Boolean)
              .join(" · ") || "Specification not stated"}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm font-semibold text-slate-900">
            {formatByCode(Number(listing.unit_price), listing.currency)}
            <span className="text-xs font-normal text-slate-500">
              /{listing.unit}
            </span>
          </p>
          <p className="text-xs text-slate-500">
            {listing.in_stock ? "In stock" : "Out of stock"}
            {listing.delivery_fee !== null
              ? ` · delivery ${formatByCode(Number(listing.delivery_fee), listing.delivery_fee_currency ?? listing.currency)}`
              : listing.delivery_available
                ? " · delivery quoted"
                : " · pickup"}
          </p>
        </div>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
        <span>
          Price updated{" "}
          {new Date(listing.price_updated_at).toLocaleDateString()}
        </span>
        {listing.lead_time_days !== null ? (
          <span>· lead time {listing.lead_time_days} days</span>
        ) : null}
        {badge ? (
          <span
            className={
              benchmark?.isVerified &&
              benchmark.differencePct !== null &&
              benchmark.differencePct < 0
                ? "font-medium text-emerald-700"
                : "font-medium text-slate-600"
            }
            title={benchmarkSummary(benchmark ?? null)}
          >
            · {badge}
          </span>
        ) : null}
      </div>
    </li>
  );
}

export default function SupplierProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [supplier, setSupplier] = useState<SupplierProfile | null>(null);
  const [listings, setListings] = useState<SupplierListing[]>([]);
  const [zones, setZones] = useState<SupplierDeliveryZone[]>([]);
  const [benchmarks, setBenchmarks] = useState<
    Record<string, IndexBenchmark | null>
  >({});
  const [saved, setSaved] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportText, setReportText] = useState("");
  const [reportDone, setReportDone] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listingsError, setListingsError] = useState<string | null>(null);
  const [zonesError, setZonesError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const saving = useRef(false);
  const sendingReport = useRef(false);
  const [sending, setSending] = useState(false);
  const reportFieldId = useId();

  const supplierIdFromQuery = params.get("supplier");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      setBenchmarks({});
      let data: Awaited<ReturnType<typeof fetchSupplierBySlug>>;
      try {
        const { fetchSupplierById } = await import("@/lib/suppliers/queries");
        data =
          slug && slug !== "profile"
            ? await fetchSupplierBySlug(slug)
            : supplierIdFromQuery
              ? await fetchSupplierById(supplierIdFromQuery)
              : { supplier: null, listings: [], zones: [], error: null };
      } catch (err) {
        // A thrown read (network down) used to leave "Loading supplier…" up.
        if (cancelled) return;
        setSupplier(null);
        setListings([]);
        setZones([]);
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
        return;
      }
      if (cancelled) return;
      setSupplier(data.supplier);
      setListings(data.listings);
      setZones(data.zones);
      setError(data.supplier ? null : data.error);
      setListingsError(data.supplier ? (data.listingsError ?? null) : null);
      setZonesError(data.supplier ? (data.zonesError ?? null) : null);
      setLoading(false);

      if (data.supplier && data.listings.length > 0) {
        const entries = await Promise.all(
          data.listings.slice(0, 12).map(async (listing) => {
            // One failed benchmark read shows no badge for that listing; it
            // must not reject the whole set (or the page) with it.
            const benchmark = await fetchIndexBenchmark({
              marketCode: listing.market_code,
              materialSlug: listing.material_slug,
              listingPrice: Number(listing.unit_price),
              currency: listing.currency,
            }).catch(() => null);
            return [listing.id, benchmark] as const;
          }),
        );
        if (!cancelled) setBenchmarks(Object.fromEntries(entries));
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, supplierIdFromQuery, reloadKey]);

  // Set once the visitor taps Save: from then on their choice is the truth, and
  // a late answer to the "already saved?" read must not flip the button back.
  const touchedSave = useRef(false);
  useEffect(() => {
    touchedSave.current = false;
    if (!user || !supplier) return;
    let cancelled = false;
    fetchSavedSupplierIds(user.id)
      .then(({ ids, error: readError }) => {
        if (cancelled || touchedSave.current || readError) return;
        setSaved(ids.includes(supplier.id));
      })
      // An offline read leaves the button as it is instead of an unhandled error.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, supplier]);

  useSeo(
    loading
      ? null
      : supplier
        ? {
            title: `${supplier.company_name} material supplier${supplier.city ? ` in ${supplier.city}` : ""}`,
            description:
              supplier.description?.slice(0, 155) ??
              `${supplier.company_name}: construction material catalogue, delivery coverage and verification level on FRELUX.`,
            canonicalPath: `/suppliers/${supplier.public_slug ?? supplier.id}`,
          }
        : {
            // A missing or unreadable profile must not be indexed as a page.
            title: error
              ? "Supplier could not be loaded"
              : "Supplier not found",
            description: "This supplier profile is not available on FRELUX.",
            noIndex: true,
          },
  );

  const grouped = useMemo(() => {
    const map = new Map<string, SupplierListing[]>();
    for (const listing of listings) {
      map.set(listing.material_category, [
        ...(map.get(listing.material_category) ?? []),
        listing,
      ]);
    }
    return [...map.entries()].sort((a, b) =>
      categoryLabel(a[0]).localeCompare(categoryLabel(b[0])),
    );
  }, [listings]);

  if (loading) {
    return (
      <div className="mx-auto flex max-w-4xl items-center gap-2 px-4 py-16 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading supplier…
      </div>
    );
  }

  if (!supplier && error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-semibold text-slate-900">
          This supplier could not be loaded
        </h1>
        <p role="alert" className="mt-2 text-sm text-slate-600">
          We could not reach the supplier directory just now ({error}). The
          profile has not been removed; please try again.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => setReloadKey((k) => k + 1)}>Try again</Button>
          <Link to="/suppliers">
            <Button variant="outline">Back to the directory</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!supplier) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-semibold text-slate-900">
          Supplier not found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          This profile may have been removed, or the link may be wrong.
        </p>
        <Link to="/suppliers" className="mt-4 inline-block">
          <Button variant="outline">Back to the directory</Button>
        </Link>
      </div>
    );
  }

  const badge = publicBadge(supplier.verification_level);
  const definition = verificationDefinition(supplier.verification_level);

  const toggleSave = async () => {
    // Signed out, the button used to do nothing at all.
    if (!user) {
      setSaveMessage("Sign in to save this supplier.");
      return;
    }
    // One write at a time: a double tap used to send save and unsave together.
    if (saving.current) return;
    saving.current = true;
    touchedSave.current = true;
    const next = !saved;
    setSaved(next);
    setSaveMessage(null);
    try {
      const { error: saveError } = next
        ? await saveSupplier(user.id, supplier.id)
        : await unsaveSupplier(user.id, supplier.id);
      if (saveError) {
        setSaved(!next);
        setSaveMessage(
          next
            ? `The supplier was not saved: ${saveError}`
            : `The supplier was not removed from your saved list: ${saveError}`,
        );
      }
    } catch (err) {
      setSaved(!next);
      setSaveMessage(
        `The change was not saved: ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      saving.current = false;
    }
  };

  const submitReport = async () => {
    const description = reportText.trim();
    if (!user || !description || sendingReport.current) return;
    sendingReport.current = true;
    setSending(true);
    setReportError(null);
    let failure: string | null;
    try {
      ({ error: failure } = await reportSupplier({
        reporterId: user.id,
        supplierId: supplier.id,
        reportType: "other",
        reason: "Supplier report",
        description,
      }));
    } catch (err) {
      failure = err instanceof Error ? err.message : String(err);
    }
    sendingReport.current = false;
    setSending(false);
    if (failure) {
      // Keep the form and the visitor's words; it used to close and clear them.
      setReportError(`The report was not sent: ${failure}`);
      return;
    }
    setReporting(false);
    setReportDone("Report sent to FRELUX for review.");
    setReportText("");
  };

  const location = [
    supplier.neighbourhood,
    supplier.city,
    supplier.country_name,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <>
      <PageHeader
        variant="data"
        backTo="/suppliers"
        backLabel="Supplier directory"
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: "Suppliers", path: "/suppliers" },
          { label: supplier.company_name },
        ]}
        eyebrow={badge.label}
        title={supplier.company_name}
        subtitle={[
          location,
          supplier.description ??
            "This supplier has not added a description yet.",
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {supplier.is_featured ? (
              <span className="rounded border border-border bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                Featured (paid placement)
              </span>
            ) : null}
            <Button variant="outline" size="sm" onClick={toggleSave}>
              {saved ? (
                <BookmarkCheck className="mr-2 h-4 w-4" />
              ) : (
                <Bookmark className="mr-2 h-4 w-4" />
              )}
              {saved ? "Saved" : "Save supplier"}
            </Button>
            {saveMessage ? (
              <p role="status" className="w-full text-xs text-slate-600">
                {saveMessage}
              </p>
            ) : null}
            <Link
              to={`/procurement/new?supplier=${supplier.id}${supplier.product_categories[0] ? `&category=${supplier.product_categories[0]}` : ""}`}
            >
              <Button size="sm">
                Request a quotation <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        }
      />

      <Container className="max-w-5xl pb-12 pt-8">
        {(supplier.phone || supplier.email) && (
          <p className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            {supplier.phone ? (
              <a
                href={`tel:${supplier.phone}`}
                className="inline-flex items-center gap-1 hover:underline"
              >
                <Phone className="h-4 w-4" />
                {supplier.phone}
              </a>
            ) : null}
            {supplier.email ? (
              <a
                href={`mailto:${supplier.email}`}
                className="inline-flex items-center gap-1 hover:underline"
              >
                <Mail className="h-4 w-4" />
                {supplier.email}
              </a>
            ) : null}
          </p>
        )}

        <section className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />{" "}
            {definition.label}
          </h2>
          <p className="mt-1 text-sm text-slate-700">{definition.meaning}</p>
          {definition.checked.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
              {definition.checked.map((item) => (
                <li key={item}>✓ {item}</li>
              ))}
            </ul>
          ) : null}
          <p className="mt-2 flex gap-1.5 text-xs text-slate-500">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{" "}
            {definition.doesNotMean}
          </p>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Catalogue</h2>
            {listingsError ? (
              <p
                role="alert"
                className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
              >
                The catalogue could not be loaded ({listingsError}). This does
                not mean the supplier has no products.{" "}
                <button
                  type="button"
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="font-medium underline"
                >
                  Try again
                </button>
              </p>
            ) : grouped.length === 0 ? (
              <p className="mt-2 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
                No published products yet. When this supplier publishes prices
                they appear here with their update date.
              </p>
            ) : (
              <div className="mt-2 space-y-4">
                {grouped.map(([category, items]) => (
                  <section
                    key={category}
                    className="rounded-lg border border-slate-200 bg-white p-4"
                  >
                    <h3 className="text-sm font-semibold text-slate-800">
                      {categoryLabel(category)}
                    </h3>
                    <ul className="mt-1">
                      {items.map((listing) => (
                        <ListingRow
                          key={listing.id}
                          listing={listing}
                          benchmark={benchmarks[listing.id]}
                        />
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>

          <aside className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Truck className="h-4 w-4" /> Delivery coverage
              </h2>
              {zonesError ? (
                <p role="alert" className="mt-1 text-xs text-amber-900">
                  Delivery coverage could not be loaded ({zonesError}). Ask the
                  supplier directly before assuming delivery.
                </p>
              ) : zones.length === 0 ? (
                <p className="mt-1 text-xs text-slate-600">
                  No delivery zones published. Ask the supplier directly before
                  assuming delivery.
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                  {zones.map((zone) => (
                    <li
                      key={zone.id}
                      className="flex items-baseline justify-between gap-2"
                    >
                      <span>
                        {[zone.neighbourhood, zone.city]
                          .filter(Boolean)
                          .join(", ")}
                        {zone.eta_days !== null ? (
                          <span className="text-slate-400">
                            {" "}
                            · {zone.eta_days}d
                          </span>
                        ) : null}
                      </span>
                      <span className="font-medium text-slate-800">
                        {zone.delivery_fee === 0
                          ? "Free"
                          : formatByCode(zone.delivery_fee, zone.currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {supplier.delivery_notes ? (
                <p className="mt-2 text-xs text-slate-500">
                  {supplier.delivery_notes}
                </p>
              ) : null}
              {supplier.minimum_order_value !== null ? (
                <p className="mt-2 text-xs text-slate-500">
                  Minimum order{" "}
                  {formatByCode(
                    supplier.minimum_order_value,
                    supplierCurrency(supplier.market_code),
                  )}
                </p>
              ) : null}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600">
              <h2 className="text-sm font-semibold text-slate-900">
                Business details
              </h2>
              <dl className="mt-2 space-y-1">
                <div className="flex justify-between gap-2">
                  <dt>Market</dt>
                  <dd className="font-medium text-slate-800">
                    {supplier.market_code}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Registration no.</dt>
                  <dd className="font-medium text-slate-800">
                    {supplier.business_reg_no ?? "Not supplied"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Categories</dt>
                  <dd className="text-right font-medium text-slate-800">
                    {supplier.product_categories
                      .map(categoryLabel)
                      .join(", ") || "None"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Quotes served</dt>
                  <dd className="font-medium text-slate-800">
                    {supplier.total_quotes_served ?? 0}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Flag className="h-4 w-4" /> Report a problem
              </h2>
              {reportDone ? (
                <p className="mt-1 text-xs text-slate-600">{reportDone}</p>
              ) : reporting ? (
                <div className="mt-2 space-y-2">
                  <label
                    htmlFor={reportFieldId}
                    className="block text-xs font-medium text-slate-700"
                  >
                    What went wrong?
                  </label>
                  <textarea
                    id={reportFieldId}
                    value={reportText}
                    onChange={(e) => setReportText(e.target.value)}
                    rows={3}
                    placeholder="What happened? Include dates and amounts."
                    className="w-full rounded-md border border-slate-200 p-2 text-xs"
                  />
                  <Button
                    size="sm"
                    onClick={submitReport}
                    disabled={!reportText.trim() || sending}
                  >
                    {sending ? "Sending…" : "Send report"}
                  </Button>
                  {reportError ? (
                    <p role="alert" className="text-xs text-red-700">
                      {reportError}
                    </p>
                  ) : null}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    user
                      ? setReporting(true)
                      : setReportDone("Sign in to report a supplier.")
                  }
                  className="mt-1 text-xs font-medium text-sky-700 hover:underline"
                >
                  Report a fake listing, wrong price or non-delivery
                </button>
              )}
            </div>
          </aside>
        </div>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdScript({
              "@context": "https://schema.org",
              "@type": "LocalBusiness",
              name: supplier.company_name,
              description: supplier.description ?? undefined,
              telephone: supplier.phone ?? undefined,
              email: supplier.email ?? undefined,
              address: {
                "@type": "PostalAddress",
                streetAddress: supplier.address ?? undefined,
                addressLocality: supplier.city ?? undefined,
                addressCountry: supplier.market_code,
              },
              url: `${SITE_URL}/suppliers/${supplier.public_slug ?? supplier.id}`,
            }),
          }}
        />
        <AdSlot slotKey="market_mid" className="mt-8" />
      </Container>
    </>
  );
}
