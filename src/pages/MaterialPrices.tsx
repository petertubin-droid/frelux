import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Loader2,
  AlertCircle,
  RefreshCw,
  Minus,
  TrendingUp,
  TrendingDown,
  Calendar,
  Search,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import AdSlot from "@/components/ui/AdSlot";
import NewsletterSignup from "@/components/newsletter/NewsletterSignup";
import { supabase } from "@/lib/supabase";
import { useSeo } from "@/lib/seo";
import { SITE_URL } from "@/lib/seo";
import { getSafeError } from "@/lib/safeError";
import { formatByCode } from "@/lib/international/currency-format";
import { resolvePriceCurrency } from "@/lib/international/price-currency";
import SmartMarketCurrencyFilter from "@/components/ui/SmartMarketCurrencyFilter";
import PriceIndexLink from "@/components/pricing/PriceIndexLink";
import { useLanguage } from "@/lib/i18n";
import {
  formatPublicDate,
  latestEffectiveDate,
} from "@/lib/price-index/nigeria-regions";
import {
  classifyEvidence,
  type EvidenceClass,
} from "@/lib/price-index/resolver";

type Status = "loading" | "ready" | "error";

interface PriceRow {
  /** Row id, so an accuracy report can point at this exact price. */
  id: string;
  material_id: string;
  /** Stored status: promoted rows are usable but never called verified. */
  status: string | null;
  name: string;
  category: string | null;
  pack_size: string | null;
  price: number;
  currency: string;
  effective_date: string | null;
  price_source: string | null;
  /**
   * Market this row belongs to, so two markets never look like duplicates.
   * Empty when the price row records no market: it is then shown as stated
   * rather than being labelled with a market nobody confirmed.
   */
  market: string;
  /** What kind of evidence the row carries, judged from its own fields. */
  evidence: EvidenceClass;
}

/** Badge text for each kind of evidence. Neutral wording, no claims. */
const EVIDENCE_LABEL: Record<EvidenceClass, string> = {
  supplier_verified: "Verified",
  supplier_reported: "Reported",
  macro_reference: "FX reference",
  baseline: "Baseline",
};

const EVIDENCE_NOTE: Record<EvidenceClass, string> = {
  supplier_verified: "Verified supplier price.",
  supplier_reported: "Reported price, not independently verified.",
  macro_reference:
    "Derived from a macro or FX adjustment, not a supplier quotation.",
  baseline: "Seeded baseline with no live source behind it.",
};

interface Movement {
  material_name: string;
  old_price: number | null;
  new_price: number | null;
  created_at: string;
}

/** CURRENCY FORMATTING: delegated to the central currency layer
 * (verified symbol metadata for every supported market currency,
 * unknown codes render the ISO code instead of a guessed symbol). */
function money(v: number, currency: string): string {
  return formatByCode(v, currency, {
    decimals: currency === "NGN" ? 0 : 2,
  });
}

function prettyCategory(slug: string | null): string {
  if (!slug) return "Other";
  return slug
    .split(/[-_]/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export default function MaterialPrices() {
  const { t } = useLanguage();
  useSeo({
    title: "Material Prices: Live Construction & Paint Price Book",
    description:
      "Browse the FRELUX material price book: current prices for cement, paint, aggregates, plumbing, electrical and more, with sources, effective dates, and weekly movement.",
    canonicalPath: "/prices",
    ogType: "website",
    structuredData: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "FRELUX Material Price Book",
      description:
        "Live price reference for construction and finishing materials, updated from retailer scans and verified sources.",
      url: `${SITE_URL}/prices`,
    },
  });

  const [rows, setRows] = useState<PriceRow[]>([]);
  const [movements, setMovements] = useState<Record<string, Movement>>({});
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [currencyFilter, setCurrencyFilter] = useState<string>("all");
  /** Prices held back because neither the row nor its market states a currency. */
  const [withoutCurrency, setWithoutCurrency] = useState(0);
  const [search, setSearch] = useState("");
  /** Row currently being reported, by price id. */
  const [reporting, setReporting] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<"accurate" | "too_high" | "too_low">(
    "accurate",
  );
  const [correctedPrice, setCorrectedPrice] = useState("");
  const [reportNote, setReportNote] = useState("");
  const [reportState, setReportState] = useState<
    "idle" | "saving" | "done" | "error"
  >("idle");

  const submitReport = async (row: PriceRow) => {
    setReportState("saving");
    const corrected = correctedPrice.trim() ? Number(correctedPrice) : null;
    const { error } = await supabase.from("price_accuracy_reports").insert({
      price_id: row.id,
      material_id: row.material_id,
      material_name: row.name,
      market: row.market || null,
      currency: row.currency,
      listed_price: row.price,
      verdict,
      corrected_price:
        corrected !== null && Number.isFinite(corrected) && corrected > 0
          ? corrected
          : null,
      note: reportNote.trim() || null,
    });
    if (error) {
      setReportState("error");
      return;
    }
    setReportState("done");
    setReporting(null);
    setCorrectedPrice("");
    setReportNote("");
    setVerdict("accurate");
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Prices and materials are separate anon-readable tables; the
        // join is done client-side because the price book is small
        // (dozens of rows) and avoids fragile embedded-resource names.
        const [pricesRes, materialsRes, historyRes] = await Promise.all([
          // PostgREST caps a response at 1000 rows, so the book is read in
          // pages. Without this the index showed the first thousand prices and
          // silently hid the rest of the market.
          (async () => {
            const pageSize = 1000;
            const all: {
              id: string;
              ref_id: string;
              price: number | string;
              currency: string | null;
              effective_date: string | null;
              price_source: string | null;
              is_active: boolean;
              market: string | null;
              verification_status: string | null;
              supplier_name: string | null;
            }[] = [];
            for (let from = 0; ; from += pageSize) {
              const { data, error } = await supabase
                .from("estimation_prices")
                .select(
                  "id, ref_id, price, currency, effective_date, price_source, is_active, market, verification_status, supplier_name",
                )
                .eq("price_type", "material")
                .eq("is_active", true)
                .order("id")
                .range(from, from + pageSize - 1);
              if (error) return { data: null, error };
              all.push(...((data ?? []) as typeof all));
              if (!data || data.length < pageSize) break;
            }
            return { data: all, error: null };
          })(),
          supabase
            .from("estimation_materials")
            .select("id, name, category, pack_size"),
          supabase
            .from("material_price_history")
            .select("material_name, old_price, new_price, created_at")
            .order("created_at", { ascending: false })
            .limit(200),
        ]);
        if (cancelled) return;
        if (pricesRes.error) throw pricesRes.error;
        const materialsById = new Map(
          (
            materialsRes.data as {
              id: string;
              name: string;
              category: string | null;
              pack_size: string | null;
            }[]
          ).map((m) => [m.id, m]),
        );
        const built: PriceRow[] = [];
        let withoutCurrency = 0;
        for (const p of pricesRes.data ?? []) {
          const m = materialsById.get(p.ref_id);
          if (!m) continue;
          const price = Number(p.price);
          if (!Number.isFinite(price) || price <= 0) continue;
          const market = (p.market ?? "").trim().toUpperCase();
          const currency = resolvePriceCurrency(p.currency, market);
          if (!currency) {
            withoutCurrency += 1;
            continue;
          }
          built.push({
            id: p.id,
            material_id: p.ref_id,
            status: p.verification_status ?? null,
            name: m.name,
            category: m.category ?? null,
            pack_size: m.pack_size ?? null,
            price,
            currency,
            effective_date: p.effective_date ?? null,
            price_source: p.price_source ?? null,
            market,
            evidence: classifyEvidence({
              price_source: p.price_source ?? null,
              supplier_name: p.supplier_name ?? null,
              verification_status: p.verification_status ?? null,
            }),
          });
        }
        built.sort((a, b) => a.name.localeCompare(b.name));
        setWithoutCurrency(withoutCurrency);

        // Latest recorded movement per material (if any exist yet).
        const byName: Record<string, Movement> = {};
        for (const h of (historyRes.data ?? []) as Movement[]) {
          if (!byName[h.material_name]) byName[h.material_name] = h;
        }

        setRows(built);
        setMovements(byName);
        setStatus("ready");
      } catch (e) {
        if (cancelled) return;
        setError(getSafeError(e, "Failed to load"));
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const currencies = useMemo(
    () => Array.from(new Set(rows.map((r) => r.currency))).sort(),
    [rows],
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (currencyFilter === "all" || r.currency === currencyFilter) &&
        (!q ||
          r.name.toLowerCase().includes(q) ||
          (r.category ?? "").toLowerCase().includes(q)),
    );
  }, [rows, currencyFilter, search]);

  const grouped = useMemo(() => {
    const groups = new Map<string, PriceRow[]>();
    for (const r of visible) {
      const key = r.category ?? "other";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(r);
    }
    return Array.from(groups.entries()).sort((a, b) =>
      a[0].localeCompare(b[0]),
    );
  }, [visible]);

  const hasHistory = Object.keys(movements).length > 0;
  const lastUpdatedDate = useMemo(
    () => latestEffectiveDate(visible.map((r) => r.effective_date)),
    [visible],
  );

  if (status === "loading")
    return (
      <>
        <PageHeader
          variant="data"
          eyebrow="Market Intelligence"
          title={t("Material Prices")}
          subtitle="The live FRELUX price book: what materials cost right now, where the numbers come from, and how they moved."
          breadcrumbs={[{ label: "Material Prices" }]}
        />
        <div className="flex items-center justify-center gap-2 py-32 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />{" "}
          Loading…
        </div>
        {/* The index is the page that carries the figures; this page has to
            point at it even before the book loads, which is the state a crawler
            receives. */}
        <PriceIndexLink hideSelfLink />
      </>
    );

  if (status === "error")
    return (
      <>
        <PageHeader
          variant="data"
          eyebrow="Market Intelligence"
          title={t("Material Prices")}
          subtitle="The live FRELUX price book: what materials cost right now, where the numbers come from, and how they moved."
          breadcrumbs={[{ label: "Material Prices" }]}
        />
        <div className="mx-auto max-w-md py-20 text-center">
          <AlertCircle
            aria-hidden="true"
            className="mx-auto h-8 w-8 text-red-400"
          />
          <p className="mt-3 text-sm text-red-600">{error}</p>
        </div>
      </>
    );

  return (
    <>
      <PageHeader
        variant="data"
        eyebrow="Market Intelligence"
        title={t("Material Prices")}
        subtitle="The live FRELUX price book: what materials cost right now, where the numbers come from, and how they moved."
        breadcrumbs={[{ label: "Material Prices" }]}
        actions={
          <Link
            to="/price-book"
            className="inline-flex items-center rounded-md border border-border px-3 py-2 text-sm font-medium"
          >
            My price book
          </Link>
        }
      />

      <AdSlot
        slotKey="content_native"
        className="mx-auto mt-8 max-w-5xl px-4 sm:px-6"
      />

      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        {/* Filters */}
        <div className="mb-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.75fr)] lg:items-start">
          <SmartMarketCurrencyFilter
            value={currencyFilter}
            onChange={setCurrencyFilter}
            availableCurrencies={currencies}
          />
          <div className="relative w-full">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              aria-label={t("Search materials")}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Search materials…")}
              className="w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-3 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus:border-brand-purple/50 focus:outline-none focus:ring-2 focus:ring-brand-purple/20 dark:border-white/10 dark:bg-card dark:text-primary-foreground"
            />
          </div>
        </div>

        {/* Public freshness & regional transparency bar */}
        <div
          role="region"
          aria-label="Price book last updated"
          data-testid="price-book-last-updated"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-2.5 text-xs text-foreground"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
            <Calendar aria-hidden="true" className="h-3.5 w-3.5" />
            Last updated:{" "}
            {lastUpdatedDate ? (
              <time dateTime={lastUpdatedDate}>
                {formatPublicDate(lastUpdatedDate) ?? lastUpdatedDate}
              </time>
            ) : (
              <span>No effective date recorded</span>
            )}
          </span>
          <Link
            to="/material-price-index"
            className="font-medium text-emerald-800 underline underline-offset-2 hover:text-emerald-950 dark:text-emerald-300 dark:hover:text-emerald-200"
          >
            Filter by Nigerian state or city (Lagos, Abuja, South-East)
          </Link>
        </div>
        {/* Honesty note */}
        <p className="mb-3 text-xs leading-relaxed text-muted-foreground dark:text-muted-foreground">
          Every row states where its price came from and the date it took
          effect. Each row is labelled by the strength of its evidence: verified
          supplier prices, reported market prices, FX reference bands and seeded
          baselines are different kinds of number. Prices vary by region and
          supplier, so treat this as a planning reference and confirm with your
          own supplier before buying.
        </p>
        <p className="mb-8 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground dark:text-muted-foreground">
          <span className="font-semibold">Labels:</span>
          <span>Verified: a supplier price we have checked</span>
          <span>Promoted: in the book and usable, not verified</span>
          <span>Reported: collected, not independently verified</span>
          <span>
            FX reference: calculated from a macro rate, not a quotation
          </span>
          <span>Baseline: seeded figure with no live source</span>
        </p>

        {withoutCurrency > 0 && (
          <p className="mb-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-700 dark:text-amber-300">
            {withoutCurrency} price{" "}
            {withoutCurrency === 1 ? "row is" : "rows are"} held back because
            neither the row nor its market states a currency. A figure with no
            currency cannot be compared across markets, so it is not shown.
          </p>
        )}

        {grouped.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/50 p-16 text-center dark:border-white/10 dark:bg-white/5">
            <p className="text-sm text-muted-foreground">
              {t("No tracked prices yet. Check back soon.")}
            </p>
          </div>
        ) : (
          <div className="space-y-10">
            {grouped.map(([category, items]) => (
              <section key={category}>
                <h2 className="mb-3 font-display text-base font-bold text-foreground dark:text-primary-foreground">
                  {prettyCategory(category)}
                </h2>
                <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm dark:border-white/5 dark:bg-card">
                  <div
                    role="region"
                    aria-label={`${prettyCategory(category)} material prices`}
                    tabIndex={0}
                    className="w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <table className="w-full table-fixed text-sm">
                      <thead>
                        <tr className="border-b border-border/60 text-left text-xs uppercase tracking-wider text-muted-foreground dark:border-white/5">
                          <th className="w-[30%] px-3 py-3 font-semibold sm:w-[32%] sm:px-5">
                            {t("Material")}
                          </th>
                          <th className="w-[18%] px-2 py-3 text-right font-semibold sm:w-[16%] sm:px-5">
                            {t("Price")}
                          </th>
                          <th className="w-[22%] px-2 py-3 font-semibold sm:px-5">
                            {t("Source")}
                          </th>
                          <th className="w-[16%] px-2 py-3 font-semibold sm:px-5">
                            {t("Effective")}
                          </th>
                          <th className="w-[16%] px-2 py-3 font-semibold sm:px-5">
                            {t("Accurate?")}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((r) => {
                          const mv = movements[r.name];
                          const pct =
                            mv &&
                            mv.old_price &&
                            mv.new_price &&
                            mv.old_price > 0
                              ? ((mv.new_price - mv.old_price) / mv.old_price) *
                                100
                              : null;
                          return (
                            <tr
                              key={`${r.category}-${r.name}-${r.market}`}
                              className="border-b border-border/40 last:border-0 dark:border-white/5"
                            >
                              <td className="break-words px-3 py-3.5 sm:px-5">
                                <span className="font-medium text-foreground dark:text-primary-foreground">
                                  {r.name}
                                </span>
                                {r.pack_size && (
                                  <span className="ml-2 text-xs text-muted-foreground">
                                    ({r.pack_size})
                                  </span>
                                )}
                                {mv && pct !== null && (
                                  <span
                                    className={`ml-2 inline-flex items-center gap-1 text-xs font-semibold ${
                                      pct > 0
                                        ? "text-red-500 dark:text-red-400"
                                        : pct < 0
                                          ? "text-accent-green dark:text-accent-green-light"
                                          : "text-muted-foreground"
                                    }`}
                                  >
                                    {pct > 0 ? (
                                      <TrendingUp className="h-3 w-3" />
                                    ) : pct < 0 ? (
                                      <TrendingDown className="h-3 w-3" />
                                    ) : (
                                      <Minus className="h-3 w-3" />
                                    )}
                                    {Math.abs(pct).toFixed(0)}%
                                  </span>
                                )}
                              </td>
                              <td className="break-words px-2 py-3.5 text-right font-semibold text-foreground dark:text-primary-foreground">
                                {money(r.price, r.currency)}
                                <span className="ml-1 text-xs font-normal text-muted-foreground">
                                  {r.currency}
                                </span>
                              </td>
                              <td className="break-words px-2 py-3.5 text-xs text-muted-foreground sm:px-5">
                                <span className="block">
                                  {r.price_source ?? "Source not recorded"}
                                </span>
                                <span className="mt-1 flex flex-wrap items-center gap-1.5">
                                  <span
                                    title={EVIDENCE_NOTE[r.evidence]}
                                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${
                                      r.evidence === "supplier_verified"
                                        ? "border-accent-green/40 text-accent-green dark:text-accent-green-light"
                                        : r.evidence === "supplier_reported"
                                          ? "border-border text-muted-foreground dark:border-white/15"
                                          : "border-amber-500/40 text-amber-600 dark:text-amber-400"
                                    }`}
                                  >
                                    {r.status === "promoted"
                                      ? t("Promoted")
                                      : EVIDENCE_LABEL[r.evidence]}
                                  </span>
                                  <span className="text-xs uppercase tracking-wide text-muted-foreground">
                                    {r.market || "Market not stated"}
                                  </span>
                                </span>
                              </td>
                              <td className="break-words px-2 py-3.5 text-xs text-muted-foreground sm:px-5">
                                {r.effective_date ?? "—"}
                              </td>
                              <td className="px-2 py-3.5 text-xs sm:px-5">
                                {reporting === r.id ? (
                                  <div className="space-y-2">
                                    <div className="flex flex-wrap gap-1">
                                      {(
                                        [
                                          ["accurate", t("Accurate")],
                                          ["too_high", t("Too high")],
                                          ["too_low", t("Too low")],
                                        ] as const
                                      ).map(([value, label]) => (
                                        <button
                                          key={value}
                                          type="button"
                                          onClick={() => setVerdict(value)}
                                          aria-pressed={verdict === value}
                                          className={`rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                                            verdict === value
                                              ? "border-brand-purple bg-brand-purple/10 text-foreground"
                                              : "border-border text-muted-foreground hover:bg-muted/50 dark:border-white/10"
                                          }`}
                                        >
                                          {label}
                                        </button>
                                      ))}
                                    </div>
                                    {verdict !== "accurate" && (
                                      <input
                                        aria-label={t(
                                          "Price you saw, in this currency",
                                        )}
                                        type="number"
                                        min="0"
                                        step="any"
                                        inputMode="decimal"
                                        value={correctedPrice}
                                        onChange={(e) =>
                                          setCorrectedPrice(e.target.value)
                                        }
                                        placeholder={`${t("Correct price")} (${r.currency})`}
                                        className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs focus:border-brand-purple/50 focus:outline-none dark:border-white/10 dark:bg-card"
                                      />
                                    )}
                                    <input
                                      aria-label={t("Where did you see it?")}
                                      type="text"
                                      value={reportNote}
                                      onChange={(e) =>
                                        setReportNote(e.target.value)
                                      }
                                      placeholder={t("Shop or note, optional")}
                                      className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs focus:border-brand-purple/50 focus:outline-none dark:border-white/10 dark:bg-card"
                                    />
                                    <div className="flex flex-wrap gap-1">
                                      <button
                                        type="button"
                                        onClick={() => submitReport(r)}
                                        disabled={reportState === "saving"}
                                        className="rounded-lg bg-brand-purple px-2 py-1 text-xs font-semibold text-white disabled:opacity-60"
                                      >
                                        {reportState === "saving"
                                          ? t("Sending")
                                          : t("Send")}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setReporting(null);
                                          setReportState("idle");
                                        }}
                                        className="rounded-lg border border-border px-2 py-1 text-xs font-medium text-muted-foreground dark:border-white/10"
                                      >
                                        {t("Cancel")}
                                      </button>
                                    </div>
                                    {reportState === "error" && (
                                      <p className="text-xs text-red-500">
                                        {t("Could not send. Try again.")}
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReporting(r.id);
                                      setReportState("idle");
                                    }}
                                    className="text-xs font-medium text-brand-purple underline decoration-dotted underline-offset-2 hover:text-brand-purple/80"
                                  >
                                    {t("Is this accurate?")}
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            ))}
          </div>
        )}

        {!hasHistory && rows.length > 0 && (
          <p className="mt-6 flex items-start gap-2 text-xs text-muted-foreground dark:text-muted-foreground">
            <RefreshCw className="mt-0.5 h-3 w-3 shrink-0" />
            This book records every change as it happens. Movement arrows will
            appear here as prices are updated week over week.
          </p>
        )}

        {/* Weekly digest signup */}
        <div className="mt-14 rounded-2xl border border-border/80 bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.06] p-8 text-center dark:border-white/10 dark:from-card dark:via-card/50 dark:to-background">
          <h2 className="font-display text-lg font-bold text-foreground dark:text-primary-foreground">
            {t("Prices move. Get the weekly digest.")}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground dark:text-muted-foreground">
            One email every Monday with the tracked prices and how they moved
            since last week. No noise, unsubscribe anytime.
          </p>
          <div className="mx-auto mt-5 max-w-md">
            <NewsletterSignup source="price_book" />
          </div>
        </div>

        <div className="mt-10"></div>
      </div>
    </>
  );
}
