/**
 * Supplier directory.
 *
 * Public, crawlable page: a buyer can find material suppliers by market, city,
 * neighbourhood, category and verification level, see who delivers where, and
 * open a supplier's profile. Paid placements are shown in their own labelled
 * block, never mixed into the organic order.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Search,
  MapPin,
  Loader2,
  ShieldCheck,
  Store,
  Truck,
  Scale,
  Bookmark,
  BookmarkCheck,
  ArrowRight,
  Info,
} from "lucide-react";
import { MapPanel } from "@/components/map/MapPanel";
import { Button } from "@/components/ui/shadcn/button";
import { Input } from "@/components/ui/shadcn/input";
import { Badge } from "@/components/ui/shadcn/badge";
import { useAuth } from "@/lib/auth";
import { useMarket } from "@/lib/international/market-context";
import { supplierCurrency } from "@/lib/suppliers/currency";
import { useSeo, SITE_URL } from "@/lib/seo";
import Container from "@/components/ui/Container";
import DirectoryFilterPanel from "@/components/ui/DirectoryFilterPanel";
import PageHeader from "@/components/ui/PageHeader";
import { classNames } from "@/lib/utils";
import { formatByCode } from "@/lib/international/currency-format";
import { COUNTRY_OPTIONS } from "@/lib/international/countries";
import {
  fetchSavedSupplierIds,
  saveSupplier,
  unsaveSupplier,
  searchSuppliers,
  MAX_PROFILES_SCANNED,
} from "@/lib/suppliers/queries";
import {
  publicBadge,
  verificationDefinition,
} from "@/lib/suppliers/verification";
import {
  SUPPLIER_CATEGORIES,
  categoryLabel,
  type SupplierSearchResult,
} from "@/lib/suppliers/types";
import AdSlot from "@/components/ui/AdSlot";
import { jsonLdScript } from "@/lib/structured-data";
import { useLanguage } from "@/lib/i18n";

const MARKETS = COUNTRY_OPTIONS.flatMap((group) => group.countries);

/** A market the directory lists ("gh" → "GH", "UK" → "GB"), else null. */
function directoryMarket(code: string | null | undefined): string | null {
  const upper = (code ?? "").trim().toUpperCase();
  const normalised = upper === "UK" ? "GB" : upper;
  return MARKETS.some((country) => country.code === normalised)
    ? normalised
    : null;
}

/** Fills {name} style slots in a translated sentence. */
function fill(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (slot, key: string) =>
    key in vars ? String(vars[key]) : slot,
  );
}

/** Up to this many suppliers go to the comparison page at once. */
const MAX_COMPARE = 4;

function SupplierCard({
  result,
  saved,
  onToggleSave,
  selected,
  onToggleCompare,
  deliveryUnknown,
  saving,
}: {
  result: SupplierSearchResult;
  saved: boolean;
  onToggleSave: () => void;
  selected: boolean;
  onToggleCompare: () => void;
  /** The delivery-zone read failed, so "Pickup only" cannot be claimed. */
  deliveryUnknown: boolean;
  saving: boolean;
}) {
  const { t } = useLanguage();
  const badge = publicBadge(result.supplier.verification_level);
  const definition = verificationDefinition(result.supplier.verification_level);
  // Without a priced listing, fall back to the supplier's market currency,
  // not naira for everyone.
  const currency =
    result.currency ?? supplierCurrency(result.supplier.market_code ?? "");
  const cities = [...new Set(result.zones.map((z) => z.city))].slice(0, 4);

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={
                result.supplier.public_slug
                  ? `/suppliers/${result.supplier.public_slug}`
                  : `/suppliers/profile?supplier=${encodeURIComponent(result.supplier.id)}`
              }
              className="truncate text-base font-semibold text-slate-900 hover:underline"
            >
              {result.supplier.company_name}
            </Link>
            <Badge
              variant={
                badge.tone === "positive"
                  ? "default"
                  : badge.tone === "info"
                    ? "secondary"
                    : "outline"
              }
              className="shrink-0 text-xs"
              title={definition.meaning}
            >
              {badge.label}
            </Badge>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {[result.supplier.neighbourhood, result.supplier.city]
                .filter(Boolean)
                .join(", ") || result.supplier.market_code}
            </span>
            {result.supplier.rating ? (
              <span>
                ·{" "}
                {fill(t("{rating}/5 rating"), {
                  rating: result.supplier.rating.toFixed(1),
                })}
              </span>
            ) : null}
            {result.listings.length > 0 ? (
              <span>
                ·{" "}
                {fill(
                  result.listings.length === 1
                    ? t("{count} listed product")
                    : t("{count} listed products"),
                  { count: result.listings.length },
                )}
              </span>
            ) : null}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onToggleSave}
            disabled={saving}
            aria-pressed={saved}
            aria-label={
              saved
                ? fill(t("Remove {name} from saved suppliers"), {
                    name: result.supplier.company_name,
                  })
                : fill(t("Save {name}"), { name: result.supplier.company_name })
            }
            className="rounded-md p-2 text-slate-500 hover:bg-slate-100"
          >
            {saved ? (
              <BookmarkCheck className="h-4 w-4 text-emerald-600" />
            ) : (
              <Bookmark className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleCompare}
            aria-pressed={selected}
            aria-label={
              selected
                ? fill(t("Remove {name} from comparison"), {
                    name: result.supplier.company_name,
                  })
                : fill(t("Add {name} to comparison"), {
                    name: result.supplier.company_name,
                  })
            }
            className={classNames(
              "rounded-md p-2 hover:bg-slate-100",
              selected ? "text-sky-600" : "text-slate-500",
            )}
          >
            <Scale className="h-4 w-4" />
          </button>
        </div>
      </div>

      <p className="mt-2 line-clamp-2 text-sm text-slate-600">
        {result.supplier.description ?? t("No description supplied yet.")}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {result.supplier.product_categories.slice(0, 5).map((slug) => (
          <span
            key={slug}
            className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
          >
            {categoryLabel(slug)}
          </span>
        ))}
      </div>

      {result.matchedListings.length > 0 ? (
        <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-sm">
          {result.matchedListings.slice(0, 3).map((listing) => (
            <li
              key={listing.id}
              className="flex items-baseline justify-between gap-3"
            >
              <span className="min-w-0 truncate text-slate-700">
                {listing.product_name}
                {listing.specification ? (
                  <span className="text-slate-400">
                    {" "}
                    · {listing.specification}
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 font-medium text-slate-900">
                {formatByCode(Number(listing.unit_price), listing.currency)}
                <span className="text-xs font-normal text-slate-500">
                  /{listing.unit}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 border-t border-slate-100 pt-3 text-sm text-slate-500">
          {t("No published prices match this search yet.")}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
        {cities.length > 0 ? (
          <span className="inline-flex items-center gap-1">
            <Truck className="h-3.5 w-3.5" />{" "}
            {fill(t("Delivers to {places}"), { places: cities.join(", ") })}
          </span>
        ) : result.listings.some((l) => l.delivery_available) ? (
          <span className="inline-flex items-center gap-1">
            <Truck className="h-3.5 w-3.5" /> {t("Delivery available")}
          </span>
        ) : deliveryUnknown ? (
          <span>{t("Delivery areas not loaded")}</span>
        ) : (
          <span>{t("Pickup only")}</span>
        )}
        {result.lowestPrice !== null ? (
          <span>
            {fill(t("From {price} · prices in {currency}"), {
              price: formatByCode(result.lowestPrice, currency),
              currency,
            })}
          </span>
        ) : null}
      </div>
    </article>
  );
}

export default function SupplierDirectory() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const { marketCode: visitorMarket } = useMarket();
  // A link's market wins; otherwise the visitor's own market (it used to open
  // on Nigeria for everyone), followed until the visitor picks one.
  const linkMarket = directoryMarket(params.get("market"));
  const marketPicked = useRef(linkMarket !== null);
  const [marketCode, setMarketCodeState] = useState(
    linkMarket ?? directoryMarket(visitorMarket) ?? "NG",
  );
  const setMarketCode = (code: string) => {
    marketPicked.current = true;
    setMarketCodeState(code);
  };
  useEffect(() => {
    if (marketPicked.current) return;
    const next = directoryMarket(visitorMarket);
    if (next) setMarketCodeState(next);
  }, [visitorMarket]);
  const [city, setCity] = useState(params.get("city") ?? "");
  const [category, setCategory] = useState(params.get("category") ?? "");
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [verification, setVerification] = useState(
    params.get("verified") ?? "any",
  );
  const [inStockOnly, setInStockOnly] = useState(params.get("stock") === "1");
  const [deliveryOnly, setDeliveryOnly] = useState(
    params.get("delivery") === "1",
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [promoted, setPromoted] = useState<SupplierSearchResult[]>([]);
  const [organic, setOrganic] = useState<SupplierSearchResult[]>([]);
  const [zonesError, setZonesError] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const savingRef = useRef(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [compare, setCompare] = useState<string[]>([]);
  const [compareMessage, setCompareMessage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [profilesTruncated, setProfilesTruncated] = useState(false);
  // Suppliers picked in one market used to stay selected after switching
  // markets, so the comparison mixed markets and currencies the visitor could
  // no longer see. A market change clears the picks and says so.
  const comparedMarket = useRef(marketCode);
  useEffect(() => {
    if (comparedMarket.current === marketCode) return;
    comparedMarket.current = marketCode;
    if (compare.length === 0) return;
    setCompare([]);
    setCompareMessage(
      t(
        "Comparison cleared because the market changed. Pick suppliers from this market to compare.",
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marketCode]);
  const searchSeq = useRef(0);

  useSeo({
    title: t("Verified construction material suppliers and prices"),
    description: t(
      "Find construction material suppliers by city, category and verification level across FRELUX markets. Compare specifications, prices and delivery coverage, then request quotations.",
    ),
    canonicalPath: "/suppliers",
  });

  const runSearch = useCallback(async () => {
    // Only the newest search may fill the page: a slow answer for "cem" used
    // to land after the answer for "cement" and replace it.
    const seq = ++searchSeq.current;
    setLoading(true);
    setError(null);
    let outcome: Awaited<ReturnType<typeof searchSuppliers>>;
    try {
      outcome = await searchSuppliers({
        marketCode,
        city: city.trim() || undefined,
        category: category || undefined,
        query: query.trim() || undefined,
        verificationLevel: verification as never,
        inStockOnly,
        deliveryOnly,
      });
    } catch (err) {
      if (seq !== searchSeq.current) return;
      setPromoted([]);
      setOrganic([]);
      setZonesError(null);
      setProfilesTruncated(false);
      setError(err instanceof Error ? err.message : String(err));
      setLoading(false);
      return;
    }
    if (seq !== searchSeq.current) return;
    setPromoted(outcome.results.promoted);
    setOrganic(outcome.results.organic);
    setError(outcome.error);
    setZonesError(outcome.zonesError ?? null);
    setProfilesTruncated(Boolean(outcome.profilesTruncated));
    setLoading(false);
    // reloadKey: Try again re-runs the same search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    reloadKey,
    marketCode,
    city,
    category,
    query,
    verification,
    inStockOnly,
    deliveryOnly,
  ]);

  useEffect(() => {
    const timer = setTimeout(runSearch, 250);
    return () => clearTimeout(timer);
  }, [runSearch]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (marketCode) next.set("market", marketCode);
    if (city.trim()) next.set("city", city.trim());
    if (category) next.set("category", category);
    if (query.trim()) next.set("q", query.trim());
    if (verification !== "any") next.set("verified", verification);
    if (inStockOnly) next.set("stock", "1");
    if (deliveryOnly) next.set("delivery", "1");
    setParams(next, { replace: true });
  }, [
    marketCode,
    city,
    category,
    query,
    verification,
    inStockOnly,
    deliveryOnly,
    setParams,
  ]);

  useEffect(() => {
    setSaveMessage(null);
    if (!user) {
      setSavedIds([]);
      setSavedError(null);
      return;
    }
    let cancelled = false;
    fetchSavedSupplierIds(user.id)
      .then(({ ids, error: readError }) => {
        if (cancelled) return;
        setSavedIds(ids);
        setSavedError(readError);
      })
      .catch((err) => {
        if (!cancelled)
          setSavedError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const nameOf = (supplierId: string) =>
    [...promoted, ...organic].find((r) => r.supplier.id === supplierId)
      ?.supplier.company_name ?? t("this supplier");

  const toggleSave = async (supplierId: string) => {
    // Signed out, the bookmark used to do nothing at all.
    if (!user) {
      setSaveMessage("signed-out");
      return;
    }
    // One write at a time: a double tap could send save and unsave together.
    if (savingRef.current) return;
    savingRef.current = true;
    setSavingId(supplierId);
    setSaveMessage(null);
    const isSaved = savedIds.includes(supplierId);
    const name = nameOf(supplierId);
    setSavedIds((prev) =>
      isSaved ? prev.filter((id) => id !== supplierId) : [...prev, supplierId],
    );
    let saveError: string | null;
    try {
      ({ error: saveError } = isSaved
        ? await unsaveSupplier(user.id, supplierId)
        : await saveSupplier(user.id, supplierId));
    } catch (err) {
      saveError = err instanceof Error ? err.message : String(err);
    }
    if (saveError) {
      // A refused write used to revert silently.
      setSavedIds((prev) =>
        isSaved
          ? [...prev, supplierId]
          : prev.filter((id) => id !== supplierId),
      );
      setSaveMessage(
        isSaved
          ? `${fill(t("Could not remove {name} from your saved suppliers."), { name })} ${saveError}`
          : `${fill(t("Could not save {name}."), { name })} ${saveError}`,
      );
    } else {
      setSaveMessage(
        isSaved
          ? fill(t("{name} removed from your saved suppliers."), { name })
          : fill(t("{name} saved."), { name }),
      );
    }
    savingRef.current = false;
    setSavingId(null);
  };

  const toggleCompare = (supplierId: string) => {
    if (compare.includes(supplierId)) {
      setCompare(compare.filter((id) => id !== supplierId));
      setCompareMessage(null);
      return;
    }
    // A fifth pick used to be dropped without a word.
    if (compare.length >= MAX_COMPARE) {
      setCompareMessage(
        fill(
          t(
            "You can compare up to {max} suppliers. Remove one before adding {name}.",
          ),
          { max: MAX_COMPARE, name: nameOf(supplierId) },
        ),
      );
      return;
    }
    setCompare([...compare, supplierId]);
    setCompareMessage(null);
  };

  const total = promoted.length + organic.length;
  const loginHref = `/login?redirect=${encodeURIComponent(
    `/suppliers${params.toString() ? `?${params.toString()}` : ""}`,
  )}`;
  const compareHref = useMemo(
    () => `/suppliers/compare?ids=${compare.join(",")}`,
    [compare],
  );

  return (
    <>
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: t("Home"), path: "/" },
          { label: t("Suppliers") },
        ]}
        eyebrow={t("Supplier directory")}
        title={t("Construction material suppliers")}
        subtitle={t(
          "Search suppliers by market, city and category. Every badge states what FRELUX checked. A registered account is not a recommendation, and prices are supplier declared until their verification level says a check has been run.",
        )}
        actions={
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <Link
              to="/suppliers/register"
              className="font-medium text-primary hover:underline"
            >
              {t("Register as a supplier")}
            </Link>
            <Link
              to="/procurement"
              className="font-medium text-primary hover:underline"
            >
              {t("Post a material request")}
            </Link>
            <Link
              to="/material-prices"
              className="font-medium text-primary hover:underline"
            >
              {t("Material price index")}
            </Link>
          </div>
        }
      />

      <Container className="max-w-6xl pb-12 pt-8">
        <DirectoryFilterPanel
          title={t("Search suppliers")}
          description={t(
            "Find providers by product, market, city, category, stock, and verification status.",
          )}
          className="mt-6"
          bodyClassName="pt-4"
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("Cement, 42.5R, block moulding…")}
                className="pl-9"
                aria-label={t("Search suppliers and products")}
              />
            </label>
            <select
              value={marketCode}
              onChange={(e) => setMarketCode(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
              aria-label={t("Market")}
            >
              {MARKETS.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
            <Input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={t("City or neighbourhood")}
              aria-label={t("City or neighbourhood")}
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
              aria-label={t("Material category")}
            >
              <option value="">{t("All material categories")}</option>
              {SUPPLIER_CATEGORIES.map((entry) => (
                <option key={entry.slug} value={entry.slug}>
                  {entry.label}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <select
              value={verification}
              onChange={(e) => setVerification(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 sm:w-auto"
              aria-label={t("Verification level")}
            >
              <option value="any">{t("Any verification level")}</option>
              <option value="platform_verified">{t("Platform verified")}</option>
              <option value="address_checked">{t("Address checked or higher")}</option>
              <option value="documents_reviewed">
                {t("Documents reviewed or higher")}
              </option>
              <option value="identity_checked">
                {t("Identity checked or higher")}
              </option>
            </select>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
              />
              {t("In stock only")}
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={deliveryOnly}
                onChange={(e) => setDeliveryOnly(e.target.checked)}
              />
              {t("Delivers")}
            </label>
            {compare.length > 1 ? (
              <Link
                to={compareHref}
                className="ml-auto inline-flex items-center gap-1 font-medium text-sky-700"
              >
                {fill(t("Compare {count} selected"), { count: compare.length })}{" "}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : compare.length === 1 ? (
              <span className="ml-auto text-slate-500">
                {t("1 selected. Pick at least one more supplier to compare.")}
              </span>
            ) : null}
          </div>
          {compareMessage ? (
            <p role="alert" className="mt-2 text-xs text-amber-800">
              {compareMessage}
            </p>
          ) : null}
        </DirectoryFilterPanel>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            {saveMessage === "signed-out" ? (
              <p
                role="alert"
                className="mb-3 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700"
              >
                <Link to={loginHref} className="font-medium text-primary">
                  {t("Sign in")}
                </Link>{" "}
                {t("to save suppliers.")}
              </p>
            ) : saveMessage ? (
              <p
                role="status"
                className="mb-3 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700"
              >
                {saveMessage}
              </p>
            ) : null}
            {savedError ? (
              <p
                role="alert"
                className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
              >
                {t(
                  "Your saved suppliers could not be loaded, so the bookmarks below may not show them.",
                )}{" "}
                {savedError}
              </p>
            ) : null}
            {!loading && !error && zonesError ? (
              <p
                role="alert"
                className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
              >
                {t(
                  "Delivery areas could not be loaded, so delivery coverage below is incomplete.",
                )}{" "}
                {zonesError}
              </p>
            ) : null}
            {!loading && !error && profilesTruncated ? (
              <p
                role="status"
                className="mb-3 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700"
              >
                {fill(
                  t(
                    "More than {max} suppliers trade in this market, so this search looked at the first {max}. Add a city, category or verification level to search the rest.",
                  ),
                  { max: MAX_PROFILES_SCANNED.toLocaleString() },
                )}
              </p>
            ) : null}
            {loading ? (
              <div className="flex items-center gap-2 py-10 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />{" "}
                {t("Searching suppliers…")}
              </div>
            ) : error ? (
              <div
                role="alert"
                className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
              >
                <p>
                  {t("The directory could not load right now.")} {error}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => setReloadKey((k) => k + 1)}
                >
                  {t("Try again")}
                </Button>
              </div>
            ) : total === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
                <p className="font-medium text-slate-900">
                  {t("No supplier matches these filters yet.")}
                </p>
                <p className="mt-1">
                  {t(
                    "Nothing here is hidden to make the directory look fuller. Try a wider city, another category, or register your own business if you supply materials in this market.",
                  )}
                </p>
                <Link to="/suppliers/register" className="mt-3 inline-block">
                  <Button size="sm">{t("Register a supplier")}</Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-6">
                {promoted.length > 0 ? (
                  <section>
                    <div className="mb-2 flex items-center gap-2">
                      <h2 className="text-sm font-semibold text-slate-900">
                        {t("Featured suppliers")}
                      </h2>
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800">
                        {t("Paid placement")}
                      </span>
                    </div>
                    <p className="mb-3 text-xs text-slate-500">
                      {t(
                        "These suppliers paid for placement. Being featured says nothing about verification level, price or reliability, and does not affect the order of the organic results below.",
                      )}
                    </p>
                    <div className="grid gap-3">
                      {promoted.map((result) => (
                        <SupplierCard
                          key={result.supplier.id}
                          result={result}
                          saved={savedIds.includes(result.supplier.id)}
                          onToggleSave={() => toggleSave(result.supplier.id)}
                          selected={compare.includes(result.supplier.id)}
                          onToggleCompare={() =>
                            toggleCompare(result.supplier.id)
                          }
                          deliveryUnknown={Boolean(zonesError)}
                          saving={savingId === result.supplier.id}
                        />
                      ))}
                    </div>
                  </section>
                ) : null}

                <section>
                  <div className="mb-2 flex items-center justify-between">
                    {/* The count is of the list below; featured suppliers
                        used to be counted in it without being listed. */}
                    <h2 className="text-sm font-semibold text-slate-900">
                      {organic.length === 0
                        ? t("No other suppliers match these filters")
                        : fill(
                            organic.length === 1
                              ? t("{count} supplier")
                              : t("{count} suppliers"),
                            { count: organic.length },
                          )}
                    </h2>
                    <span className="text-xs text-slate-500">
                      {t(
                        "Ordered by verification, reviews, responsiveness and price freshness",
                      )}
                    </span>
                  </div>
                  <div className="grid gap-3">
                    {organic.map((result) => (
                      <SupplierCard
                        key={result.supplier.id}
                        result={result}
                        saved={savedIds.includes(result.supplier.id)}
                        onToggleSave={() => toggleSave(result.supplier.id)}
                        selected={compare.includes(result.supplier.id)}
                        onToggleCompare={() =>
                          toggleCompare(result.supplier.id)
                        }
                        deliveryUnknown={Boolean(zonesError)}
                        saving={savingId === result.supplier.id}
                      />
                    ))}
                  </div>
                </section>
              </div>
            )}
          </div>

          <aside className="space-y-4">
            <MapPanel
              layers={["suppliers"]}
              title={t("Supplier locations")}
              subtitle={t("Pins come from a supplier's tracked trading city, not an estimate.")}
              height={280}
              defaultLayer="suppliers"
              exploreHref="/suppliers"
            />
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />{" "}
                {t("What the badges mean")}
              </h3>
              <ul className="mt-2 space-y-2 text-xs text-slate-600">
                {[
                  "unverified",
                  "identity_checked",
                  "documents_reviewed",
                  "address_checked",
                  "platform_verified",
                ].map((level) => {
                  const entry = verificationDefinition(level);
                  return (
                    <li key={level}>
                      <span className="font-medium text-slate-800">
                        {entry.shortLabel}:
                      </span>{" "}
                      {entry.meaning}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 flex gap-1.5 text-xs text-slate-500">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {t(
                  "No level is a warranty. Agree specifications, quantities and delivery terms in writing before you pay.",
                )}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
              <h3 className="flex items-center gap-2 font-semibold text-slate-900">
                <Store className="h-4 w-4" /> {t("Own a supply business?")}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                {t(
                  "Publish your catalogue, delivery coverage and prices, then answer material requests from buyers in your market.",
                )}
              </p>
              <Link to="/suppliers/register" className="mt-2 inline-block">
                <Button size="sm" variant="outline">
                  {t("List your business")}
                </Button>
              </Link>
            </div>
          </aside>
        </div>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdScript({
              "@context": "https://schema.org",
              "@type": "CollectionPage",
              name: "Construction material suppliers",
              url: `${SITE_URL}/suppliers`,
              description:
                "Verified-level construction material suppliers with prices, delivery coverage and verification levels.",
            }),
          }}
        />
        <AdSlot slotKey="market_mid" className="mt-8" />
      </Container>
    </>
  );
}
