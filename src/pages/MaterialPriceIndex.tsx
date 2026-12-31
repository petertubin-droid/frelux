import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  MapPin,
  Search,
  Send,
} from "lucide-react";
import { useSeo } from "@/lib/seo";
import { formatByCode } from "@/lib/international/currency-format";
import { useMarket } from "@/lib/international/market-context";
import {
  PRICE_VERIFICATION_SCANNED_AT,
  getMarketPriceVerification,
} from "@/lib/international/price-verification";
import {
  ALL_NG_REGIONS,
  NIGERIA_REGION_GROUPS,
  cityMatchesNigeriaRegion,
  formatPublicDate,
  getNigeriaRegionByKey,
  latestEffectiveDate,
  writeNigeriaRegionPreference,
} from "@/lib/price-index/nigeria-regions";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/components/ui/Toast";
import {
  CATEGORY_ORDER,
  LAUNCH_CITIES,
  categoryLabel,
  fetchCities,
  fetchListings,
  fetchMaterialHistory,
} from "@/lib/price-index/queries";
import {
  computeCityVariation,
  computeIndexLevel,
  computeMovement,
  computeStats,
  formatPercent,
  withinDays,
  type Sample,
} from "@/lib/price-index/stats";
import { groupByMaterial, toSamples } from "@/lib/price-index/resolver";
import {
  paginatePriceIndex,
  parsePriceIndexPage,
  priceIndexPath,
} from "@/lib/price-index/pagination";
import ToolShell from "@/components/tools/ToolShell";
import {
  FilterField,
  FilterRow,
  InfoCallout,
  PageBody,
  Stat,
  StatGrid,
  filterControlClass,
} from "@/components/layout/PageBlocks";
import {
  PRICE_KIND_LABELS,
  VERIFICATION_LABELS,
} from "@/lib/price-index/types";
import type {
  IndexListing,
  MarketCity,
  PriceKind,
} from "@/lib/price-index/types";
import AdSlot from "@/components/ui/AdSlot";

const NATIONAL = "__national__";

type EvidenceFilter = "all" | "three_source" | "verified" | "estimated";

/** Read a typed price: "52,000" and " 52000 " are both 52000. */
function parseSubmittedPrice(raw: string): number | null {
  const cleaned = raw.trim().replace(/[,\s]/g, "");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value > 0 ? value : null;
}

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; listings: IndexListing[]; cities: MarketCity[] }
  | { kind: "error"; message: string };

export default function MaterialPriceIndex() {
  const { marketCode, market } = useMarket();
  const countryName = market.countryName;
  const currencyCode = market.currencyCode;
  const { toast } = useToast();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [city, setCity] = useState<string>(NATIONAL);
  const [region, setRegion] = useState<string>(ALL_NG_REGIONS);
  const [category, setCategory] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [verificationFilter, setVerificationFilter] =
    useState<EvidenceFilter>("all");
  const [selectedMaterial, setSelectedMaterial] = useState<string>("");
  const [history, setHistory] = useState<
    { observed_at: string; price: number }[]
  >([]);
  const [historyNote, setHistoryNote] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const loadRequest = useRef(0);

  const load = useCallback(async () => {
    // A market switch starts a new load; an answer for the old market that
    // arrives late must not replace the new one.
    const request = ++loadRequest.current;
    setState({ kind: "loading" });
    let listingResult: Awaited<ReturnType<typeof fetchListings>>;
    let cityResult: Awaited<ReturnType<typeof fetchCities>>;
    try {
      [listingResult, cityResult] = await Promise.all([
        fetchListings({ marketCode, limit: 800 }),
        fetchCities(marketCode),
      ]);
    } catch (error) {
      if (request !== loadRequest.current) return;
      setState({
        kind: "error",
        message:
          error instanceof Error && error.message
            ? error.message
            : "The connection failed before the prices arrived.",
      });
      return;
    }
    if (request !== loadRequest.current) return;
    if (listingResult.error) {
      setState({ kind: "error", message: listingResult.error });
      return;
    }
    setState({
      kind: "ready",
      listings: listingResult.listings,
      cities: cityResult.cities.length
        ? cityResult.cities
        : marketCode === "NG"
          ? (LAUNCH_CITIES as MarketCity[])
          : [],
    });
  }, [marketCode]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setCity(NATIONAL);
    setRegion(ALL_NG_REGIONS);
    setSelectedMaterial("");
    setHistory([]);
  }, [marketCode]);

  const listings = useMemo(
    () => (state.kind === "ready" ? state.listings : []),
    [state],
  );
  const cities = useMemo(
    () => (state.kind === "ready" ? state.cities : []),
    [state],
  );
  const isNigeria = marketCode === "NG";
  const activeRegion = useMemo(
    () => (isNigeria ? getNigeriaRegionByKey(region) : null),
    [isNigeria, region],
  );
  const visibleCities = useMemo(() => {
    if (!activeRegion) return cities;
    return cities.filter((entry) =>
      cityMatchesNigeriaRegion(entry.slug, activeRegion.key),
    );
  }, [cities, activeRegion]);
  const marketVerification = useMemo(
    () => getMarketPriceVerification(marketCode),
    [marketCode],
  );
  const handleRegionChange = (nextRegion: string) => {
    setRegion(nextRegion);
    writeNigeriaRegionPreference(nextRegion);
    const group = getNigeriaRegionByKey(nextRegion);
    if (group && group.citySlugs.length === 1) {
      setCity(group.citySlugs[0]);
    } else {
      setCity(NATIONAL);
    }
  };
  const handleCityChange = (nextCity: string) => {
    setCity(nextCity);
    if (
      nextCity !== NATIONAL &&
      activeRegion &&
      !cityMatchesNigeriaRegion(nextCity, activeRegion.key)
    ) {
      setRegion(ALL_NG_REGIONS);
      writeNigeriaRegionPreference(ALL_NG_REGIONS);
    }
  };
  const grouped = useMemo(() => groupByMaterial(listings), [listings]);

  /** Rows for the table: one per material, priced for the chosen market. */
  const rows = useMemo(() => {
    const out: {
      materialId: string;
      name: string;
      category: string;
      currency: string;
      saleUnit: string | null;
      stats: ReturnType<typeof computeStats>;
      basis: "city" | "region" | "national";
      kind: PriceKind | null;
      source: string | null;
      lastObserved: string | null;
      verification: string | null;
      supporting: number;
    }[] = [];

    const needle = search.trim().toLowerCase();
    for (const [materialId, materialListings] of grouped) {
      const sample = materialListings[0];
      if (category !== "all" && sample.category !== category) continue;
      if (needle && !sample.name.toLowerCase().includes(needle)) continue;

      const isCityMode = city !== NATIONAL;
      const isRegionMode = !isCityMode && activeRegion !== null;
      const scoped = isCityMode
        ? materialListings.filter((listing) => listing.city_slug === city)
        : isRegionMode && activeRegion
          ? materialListings.filter((listing) =>
              cityMatchesNigeriaRegion(listing.city_slug, activeRegion.key),
            )
          : materialListings;
      const scopedStats =
        isCityMode || isRegionMode
          ? computeStats(toSamples(scoped), { allowEstimatedRange: true })
          : null;
      const nationalStats = computeStats(toSamples(materialListings), {
        allowEstimatedRange: true,
      });
      // A city or region figure is preferred once it has three independent
      // sources. A single local quote does not displace a firmer national
      // figure; it is used only when the national figure is no firmer.
      const useScoped =
        (isCityMode || isRegionMode) &&
        scopedStats?.status === "ok" &&
        (scopedStats.badge !== "Estimated Range" ||
          nationalStats.status !== "ok" ||
          nationalStats.badge === "Estimated Range");
      const pool = useScoped ? scoped : materialListings;
      const stats = useScoped && scopedStats ? scopedStats : nationalStats;
      if (stats.status !== "ok") continue;

      if (
        verificationFilter === "verified" &&
        stats.badge !== "3-Source Verified"
      ) {
        continue;
      }
      if (
        verificationFilter === "three_source" &&
        stats.badge === "Estimated Range"
      ) {
        continue;
      }
      if (
        verificationFilter === "estimated" &&
        stats.badge !== "Estimated Range"
      ) {
        continue;
      }

      const latest = [...pool]
        .filter((listing) => listing.effective_date)
        .sort((a, b) => (a.effective_date! < b.effective_date! ? 1 : -1))[0];

      out.push({
        materialId,
        name: sample.name,
        category: sample.category,
        currency: latest?.currency ?? sample.currency ?? currencyCode,
        saleUnit: latest?.sale_unit ?? sample.sale_unit,
        stats,
        basis: useScoped ? (isCityMode ? "city" : "region") : "national",
        kind: latest?.price_kind ?? null,
        source: latest?.supplier_name ?? latest?.price_source ?? null,
        lastObserved: latest?.effective_date ?? null,
        verification: latest?.verification_status ?? null,
        supporting: latest?.supporting_submissions ?? 0,
      });
    }

    return out.sort((a, b) => {
      const byCategory =
        CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
      return byCategory !== 0 ? byCategory : a.name.localeCompare(b.name);
    });
  }, [grouped, category, search, city, activeRegion, verificationFilter, currencyCode]);

  // Pagination is a link, not a client-only "load more": a crawler follows
  // ?page=2 the same way a visitor does, and each page gets its own canonical.
  const [searchParams, setSearchParams] = useSearchParams();
  const { page: pageParam } = useParams<{ page?: string }>();
  const navigate = useNavigate();
  const requestedPage = parsePriceIndexPage(
    pageParam ?? searchParams.get("page"),
  );
  const paged = useMemo(
    () => paginatePriceIndex(rows, requestedPage),
    [rows, requestedPage],
  );

  // A filter change starts a new result set, so it starts on its first page.
  // A page opened directly at ?page=2 keeps it: only a change moves the reader.
  const filterKey = `${category}|${search}|${region}|${city}|${verificationFilter}`;
  const lastFilterKey = useRef(filterKey);
  useEffect(() => {
    if (lastFilterKey.current === filterKey) return;
    lastFilterKey.current = filterKey;
    if (pageParam) {
      navigate(priceIndexPath(1), { replace: true });
    } else if (searchParams.has("page")) {
      setSearchParams({}, { replace: true });
    }
  }, [filterKey, pageParam, navigate, searchParams, setSearchParams]);

  useSeo({
    title:
      paged.page > 1
        ? `Live Material Price Index, page ${paged.page} of ${paged.pageCount}`
        : "Live Material Price Index",
    description: `Construction material prices in ${countryName}, with the median, the range, the sample size behind it and the last verification date. ${
      paged.page > 1 ? `Page ${paged.page} of ${paged.pageCount}. ` : ""
    }Figures are published only when at least three independent prices support them.`,
    canonicalPath: priceIndexPath(paged.page),
  });

  const pricedCategories = useMemo(
    () => Array.from(new Set(listings.map((listing) => listing.category))),
    [listings],
  );

  const cityIndexLevel = useMemo(() => {
    const pool =
      city !== NATIONAL
        ? listings.filter((listing) => listing.city_slug === city)
        : activeRegion
          ? listings.filter((listing) =>
              cityMatchesNigeriaRegion(listing.city_slug, activeRegion.key),
            )
          : listings;
    if (pool.length === 0) {
      return computeIndexLevel([{ slug: "none", samples: [] as Sample[] }]);
    }
    const byMaterial = groupByMaterial(pool);
    return computeIndexLevel(
      Array.from(byMaterial.entries()).map(([slug, group]) => ({
        slug,
        samples: toSamples(group),
      })),
    );
  }, [listings, city, activeRegion]);

  const coverage = useMemo(() => {
    const byMaterial = groupByMaterial(listings);
    // Count what the table can show (any usable price), and separately the
    // materials whose figure rests on three independent sources.
    let priced = 0;
    let threeSource = 0;
    for (const group of byMaterial.values()) {
      const stats = computeStats(toSamples(group), {
        allowEstimatedRange: true,
      });
      if (stats.status !== "ok") continue;
      priced += 1;
      if (stats.badge !== "Estimated Range") threeSource += 1;
    }
    const cityCount = new Set(
      listings.map((listing) => listing.city_slug).filter(Boolean),
    ).size;
    return {
      materials: priced,
      threeSource,
      cities: cityCount,
      latest: latestEffectiveDate(
        listings.map((listing) => listing.effective_date),
      ),
    };
  }, [listings]);

  /** Week-on-week movers, only where both ends clear the gate. */
  const movers = useMemo(() => {
    const out: {
      materialId: string;
      name: string;
      change: number;
      to: number;
      national: boolean;
    }[] = [];
    for (const [materialId, group] of grouped) {
      const pool =
        city !== NATIONAL
          ? group.filter((l) => l.city_slug === city)
          : activeRegion
            ? group.filter((l) =>
                cityMatchesNigeriaRegion(l.city_slug, activeRegion.key),
              )
            : group;
      const national = (city === NATIONAL && !activeRegion) || pool.length < 3;
      const samples = toSamples(national ? group : pool);
      const recent = computeMovement(withinDays(samples, 7), samples);
      if (recent.status === "ok") {
        out.push({
          materialId,
          name: group[0].name,
          change: recent.change,
          to: recent.to,
          national,
        });
      }
    }
    return out
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
      .slice(0, 4);
  }, [grouped, city, activeRegion]);

  const comparison = useMemo(() => {
    if (!selectedMaterial) return null;
    const group = grouped.get(selectedMaterial) ?? [];
    const byCity = cities.map((entry) => ({
      city_slug: entry.slug,
      city_name: entry.name,
      samples: toSamples(
        group.filter((listing) => listing.city_slug === entry.slug),
      ),
    }));
    return computeCityVariation(byCity);
  }, [selectedMaterial, grouped, cities]);

  useEffect(() => {
    // Clear the previous material's line at once, so it is never shown under
    // the newly selected material's name while the new history loads.
    setHistory([]);
    setHistoryNote(null);
    if (!selectedMaterial) {
      setHistoryLoading(false);
      return;
    }
    let cancelled = false;
    setHistoryLoading(true);
    fetchMaterialHistory(selectedMaterial)
      .then((result) => {
        if (cancelled) return;
        setHistory(result.points);
        setHistoryNote(
          result.error
            ? result.error
            : result.points.length < 2
              ? "No recorded price changes yet for this material, so there is no history line to draw."
              : null,
        );
      })
      .catch(() => {
        if (cancelled) return;
        setHistoryNote("The price history could not be loaded.");
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedMaterial]);

  const selectedName = selectedMaterial
    ? (grouped.get(selectedMaterial)?.[0]?.name ?? "Selected material")
    : "";

  return (
    <ToolShell route="/material-price-index" hideDisclaimer>
      <PageBody>
        <InfoCallout
          links={[
            { label: "Submit or review a price", to: "/material-prices" },
            { label: "Tools that use these prices", to: "/construction-tools" },
          ]}
        >
          A market figure is published only when at least three independent
          prices agree on it, while emerging submissions immediately display an
          Estimated Range rather than remaining unpriced. Prices marked reported
          have a stated source but have not been independently verified.
        </InfoCallout>

        {state.kind === "error" ? (
          <div className="mt-6 rounded-xl border border-destructive/40 bg-destructive/5 p-4">
            <p className="text-sm font-medium text-foreground">
              The price index could not be loaded
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {state.message}
            </p>
            <button
              onClick={load}
              className="mt-3 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
            >
              Try again
            </button>
          </div>
        ) : null}

        {state.kind === "loading" ? (
          <div className="mt-8 animate-pulse space-y-3">
            <div className="h-10 rounded-lg bg-muted" />
            <div className="h-40 rounded-lg bg-muted" />
          </div>
        ) : null}

        {state.kind === "ready" ? (
          <>
            <div
              role="region"
              aria-label="Price database freshness"
              data-testid="price-last-updated-bar"
              className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-2.5 text-xs text-foreground"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                  <Calendar aria-hidden="true" className="h-3.5 w-3.5" />
                  Last updated:{" "}
                  {coverage.latest ? (
                    <time dateTime={coverage.latest}>
                      {formatPublicDate(coverage.latest) ?? coverage.latest}
                    </time>
                  ) : (
                    <span>No verified observation yet</span>
                  )}
                </span>
                <span className="text-muted-foreground">
                  Catalog scan:{" "}
                  <time dateTime={PRICE_VERIFICATION_SCANNED_AT.slice(0, 10)}>
                    {formatPublicDate(PRICE_VERIFICATION_SCANNED_AT) ??
                      PRICE_VERIFICATION_SCANNED_AT.slice(0, 10)}
                  </time>
                </span>
              </div>
              {marketVerification ? (
                <span className="text-muted-foreground">
                  {marketVerification.local_verified} of{" "}
                  {marketVerification.total} {countryName} prices verified local
                  {marketVerification.stale > 0
                    ? ` (${marketVerification.stale} aging)`
                    : ""}
                </span>
              ) : null}
            </div>
            <StatGrid>
              <Stat
                label="Index level"
                value={
                  cityIndexLevel.status === "ok"
                    ? formatByCode(cityIndexLevel.level, currencyCode)
                    : "Not published"
                }
                note={
                  cityIndexLevel.status === "ok"
                    ? `Median of ${cityIndexLevel.materials} materials clearing the sample gate`
                    : cityIndexLevel.reason
                }
              />
              <Stat
                label="Materials with a figure"
                value={String(coverage.materials)}
                note={`${coverage.threeSource} backed by three independent sources · ${listings.length} individual price record${listings.length === 1 ? "" : "s"} collected`}
              />
              <Stat
                label="Latest observation"
                value={coverage.latest ?? "None yet"}
                note={
                  coverage.cities > 0
                    ? `City-level pricing in ${coverage.cities} cit${coverage.cities === 1 ? "y" : "ies"}`
                    : "National figures only, no city-level pricing yet"
                }
              />
            </StatGrid>

            <FilterRow>
              {isNigeria ? (
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-muted-foreground">
                    Region (Nigeria)
                  </span>
                  <select
                    aria-label="Region (Nigeria)"
                    data-testid="ng-region-select"
                    value={region}
                    onChange={(event) => handleRegionChange(event.target.value)}
                    className={filterControlClass}
                  >
                    <option value={ALL_NG_REGIONS}>All regions</option>
                    {NIGERIA_REGION_GROUPS.map((group) => (
                      <option key={group.key} value={group.key}>
                        {group.label} ({group.statesLabel})
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-muted-foreground">
                  Market city
                </span>
                <select
                  value={city}
                  onChange={(event) => handleCityChange(event.target.value)}
                  className={filterControlClass}
                >
                  <option value={NATIONAL}>
                    {activeRegion
                      ? `All ${activeRegion.label} cities`
                      : `National, ${countryName}`}
                  </option>
                  {visibleCities.map((entry) => (
                    <option key={entry.slug} value={entry.slug}>
                      {entry.name}
                      {entry.state ? `, ${entry.state}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-muted-foreground">
                  Category
                </span>
                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  className={filterControlClass}
                >
                  <option value="all">All categories</option>
                  {CATEGORY_ORDER.filter((entry) =>
                    pricedCategories.includes(entry),
                  ).map((entry) => (
                    <option key={entry} value={entry}>
                      {categoryLabel(entry)}
                    </option>
                  ))}
                  {pricedCategories
                    .filter((entry) => !CATEGORY_ORDER.includes(entry))
                    .map((entry) => (
                      <option key={entry} value={entry}>
                        {categoryLabel(entry)}
                      </option>
                    ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-muted-foreground">
                  Search material
                </span>
                <div className="relative">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Cement, 12 mm bar, sharp sand…"
                    className="h-11 w-full rounded-lg border border-border/70 bg-card pl-9 pr-3 text-sm"
                  />
                </div>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-muted-foreground">
                  Evidence
                </span>
                <select
                  value={verificationFilter}
                  onChange={(event) =>
                    setVerificationFilter(event.target.value as EvidenceFilter)
                  }
                  className={filterControlClass}
                >
                  <option value="all">Any evidence</option>
                  <option value="three_source">
                    Three independent sources
                  </option>
                  <option value="verified">Three verified sources</option>
                  <option value="estimated">Estimated range only</option>
                </select>
              </label>
            </FilterRow>

            {activeRegion &&
            city === NATIONAL &&
            rows.length > 0 &&
            rows.every((row) => row.basis === "national") ? (
              <p
                role="status"
                data-testid="ng-region-fallback-note"
                className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-800 dark:text-amber-300"
              >
                No city inside {activeRegion.label} ({activeRegion.statesLabel})
                has three independent prices yet, so the national median is
                shown instead.
              </p>
            ) : null}
            {rows.length === 0 ? (
              <div className="mt-8 rounded-xl border border-border/70 bg-card p-6 text-center">
                <MapPin
                  aria-hidden="true"
                  className="mx-auto h-6 w-6 text-muted-foreground"
                />
                <p className="mt-3 font-medium text-foreground">
                  No qualifying price for this selection
                </p>
                <p className="mx-auto mt-1 max-w-lg text-sm text-muted-foreground">
                  {listings.length === 0
                    ? `No price has been collected for ${countryName} yet. Nothing is estimated in its place.`
                    : search.trim() ||
                        category !== "all" ||
                        verificationFilter !== "all"
                      ? "No priced material matches these filters. Clear the search or widen the category or evidence filter."
                      : "No collected price for this market can be used yet. Nothing is estimated in its place."}
                </p>
                <Link
                  to="/material-prices"
                  className="mt-4 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                >
                  <Send aria-hidden="true" className="h-4 w-4" />
                  Add the first price
                </Link>
              </div>
            ) : (
              <div className="mt-6 overflow-hidden rounded-xl border border-border/70 bg-card">
                <div className="hidden grid-cols-[2.2fr_1fr_1fr_1.2fr_1fr_1fr] gap-3 border-b bg-muted/40 px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground sm:grid">
                  <span>Material</span>
                  <span>Median</span>
                  <span>Range</span>
                  <span>Basis</span>
                  <span>Source</span>
                  <span>Evidence</span>
                </div>
                <ul className="divide-y">
                  {paged.items.map((row) => (
                    <li key={row.materialId}>
                      <button
                        type="button"
                        aria-pressed={selectedMaterial === row.materialId}
                        onClick={() => setSelectedMaterial(row.materialId)}
                        className="grid w-full aria-pressed:bg-primary/5 grid-cols-1 gap-2 px-4 py-3 text-left hover:bg-muted/40 sm:grid-cols-[2.2fr_1fr_1fr_1.2fr_1fr_1fr] sm:items-center sm:gap-3"
                      >
                        <span>
                          <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                            {row.name}
                            {row.stats.status === "ok" && row.stats.badge ? (
                              <span
                                className={
                                  row.stats.badge === "3-Source Verified"
                                    ? "rounded px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                    : row.stats.badge === "3-Source"
                                      ? "rounded px-1.5 py-0.5 text-[10px] font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-300"
                                      : "rounded px-1.5 py-0.5 text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                }
                              >
                                {row.stats.badge}
                              </span>
                            ) : null}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {categoryLabel(row.category)}
                            {row.saleUnit ? ` · per ${row.saleUnit}` : ""}
                          </span>
                        </span>
                        <span className="text-sm font-semibold text-foreground">
                          {formatByCode(
                            row.stats.status === "ok" ? row.stats.median : 0,
                            row.currency,
                          )}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {row.stats.status === "ok"
                            ? `${formatByCode(row.stats.min, row.currency)} – ${formatByCode(row.stats.max, row.currency)}`
                            : "—"}
                        </span>
                        <span className="text-xs">
                          <span
                            className={
                              row.basis === "city" || row.basis === "region"
                                ? "rounded-full bg-primary/10 px-2 py-0.5 text-primary"
                                : "rounded-full bg-muted px-2 py-0.5 text-muted-foreground"
                            }
                          >
                            {row.basis === "city"
                              ? (cities.find((entry) => entry.slug === city)
                                  ?.name ?? "City")
                              : row.basis === "region"
                                ? (activeRegion?.label ?? "Region")
                                : "National median"}
                          </span>
                          {row.kind ? (
                            <span className="ml-1 text-muted-foreground">
                              {PRICE_KIND_LABELS[row.kind]}
                            </span>
                          ) : null}
                        </span>
                        <span
                          className="truncate text-xs text-muted-foreground"
                          title={row.source ?? ""}
                        >
                          {row.source ?? "Source not recorded"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {row.stats.status === "ok"
                            ? `${row.stats.counted} price${row.stats.counted === 1 ? "" : "s"}${row.stats.excluded_outliers ? ` · ${row.stats.excluded_outliers} outlier` : ""}`
                            : "—"}
                          <span className="mt-0.5 block">
                            {row.verification
                              ? VERIFICATION_LABELS[
                                  row.verification as keyof typeof VERIFICATION_LABELS
                                ]
                              : "Unverified"}
                            {row.lastObserved ? ` · ${row.lastObserved}` : ""}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {paged.pageCount > 1 && (
                  <nav
                    aria-label="Material price index pages"
                    className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3"
                  >
                    <p className="text-xs text-muted-foreground">
                      Showing {paged.firstItem} to {paged.lastItem} of{" "}
                      {paged.total} priced materials
                    </p>
                    <div className="flex flex-wrap items-center gap-1">
                      {paged.hasPrev ? (
                        <Link
                          to={priceIndexPath(paged.page - 1)}
                          rel="prev"
                          className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted/60"
                        >
                          Previous
                        </Link>
                      ) : (
                        <span className="rounded-md border border-border/50 px-3 py-1.5 text-sm text-muted-foreground/60">
                          Previous
                        </span>
                      )}
                      {Array.from({ length: paged.pageCount }, (_, i) => i + 1)
                        .filter(
                          (n) =>
                            n === 1 ||
                            n === paged.pageCount ||
                            Math.abs(n - paged.page) <= 1,
                        )
                        .map((n, index, all) => (
                          <span key={n} className="flex items-center gap-1">
                            {index > 0 && all[index - 1] !== n - 1 && (
                              <span className="px-1 text-xs text-muted-foreground">
                                …
                              </span>
                            )}
                            {n === paged.page ? (
                              <span
                                aria-current="page"
                                className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
                              >
                                {n}
                              </span>
                            ) : (
                              <Link
                                to={priceIndexPath(n)}
                                className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted/60"
                              >
                                {n}
                              </Link>
                            )}
                          </span>
                        ))}
                      {paged.hasNext ? (
                        <Link
                          to={priceIndexPath(paged.page + 1)}
                          rel="next"
                          className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted/60"
                        >
                          Next
                        </Link>
                      ) : (
                        <span className="rounded-md border border-border/50 px-3 py-1.5 text-sm text-muted-foreground/60">
                          Next
                        </span>
                      )}
                    </div>
                  </nav>
                )}
              </div>
            )}

            <div className="mt-8 grid gap-4 lg:grid-cols-2">
              <section className="rounded-xl border border-border/70 bg-card p-4 sm:p-5">
                <h2 className="text-sm font-bold text-foreground">
                  Price history{selectedName ? `: ${selectedName}` : ""}
                </h2>
                {!selectedMaterial ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Select a material above to see its recorded price history.
                  </p>
                ) : historyLoading ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Loading the price history…
                  </p>
                ) : historyNote ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {historyNote}
                  </p>
                ) : (
                  <PriceHistoryChart
                    points={history}
                    currency={
                      grouped.get(selectedMaterial)?.[0]?.currency ??
                      currencyCode
                    }
                  />
                )}
              </section>

              <section className="rounded-xl border border-border/70 bg-card p-4 sm:p-5">
                <h2 className="text-sm font-bold text-foreground">
                  City comparison
                </h2>
                {!selectedMaterial ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Select a material to compare its price across cities.
                  </p>
                ) : comparison && comparison.priced.length === 0 ? (
                  <div className="mt-2 text-sm text-muted-foreground">
                    <p>
                      No city yet has three independent prices for this
                      material, so there is nothing to compare. Cities tracked:{" "}
                      {comparison.unpriced.slice(0, 6).join(", ")}
                      {comparison.unpriced.length > 6 ? " and others" : ""}.
                    </p>
                  </div>
                ) : comparison ? (
                  <CityComparison
                    rows={comparison.priced}
                    unpriced={comparison.unpriced}
                    currency={
                      grouped.get(selectedMaterial)?.[0]?.currency ??
                      currencyCode
                    }
                  />
                ) : null}
              </section>
            </div>

            <section className="mt-6 rounded-xl border border-border/70 bg-card p-4 sm:p-5">
              <h2 className="text-sm font-bold text-foreground">
                Market insights
              </h2>
              {movers.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  No seven-day movement can be published yet: that needs at
                  least three prices at both ends of the week. Nothing is
                  inferred from a single observation.
                </p>
              ) : (
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {movers.map((mover) => (
                    <li
                      key={mover.materialId}
                      className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2"
                    >
                      <span className="text-sm text-foreground">
                        {mover.name}
                        {mover.national && (city !== NATIONAL || activeRegion !== null) ? (
                          <span className="ml-1 text-xs text-muted-foreground">
                            (national)
                          </span>
                        ) : null}
                      </span>
                      <span
                        className={
                          mover.change >= 0
                            ? "flex items-center gap-1 text-sm text-emerald-600 dark:text-emerald-400"
                            : "flex items-center gap-1 text-sm text-destructive"
                        }
                      >
                        {mover.change >= 0 ? (
                          <ArrowUpRight
                            aria-hidden="true"
                            className="h-3.5 w-3.5"
                          />
                        ) : (
                          <ArrowDownRight
                            aria-hidden="true"
                            className="h-3.5 w-3.5"
                          />
                        )}
                        {formatPercent(mover.change)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="mt-6 rounded-xl border border-border/70 bg-card p-4 sm:p-5">
              <h2 className="text-sm font-bold text-foreground">
                Send in a price
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                A receipt, invoice, distributor list or live supplier listing is
                what turns a quote into evidence. Every submission is reviewed
                by an administrator before it can change a calculator price.
              </p>
              <SubmissionForm
                key={marketCode}
                cities={cities}
                marketCode={marketCode}
                countryName={countryName}
                currencyCode={currencyCode}
                onSubmitted={() => {
                  toast({
                    title: "Price submitted",
                    message:
                      "An administrator will review it before it is used.",
                  });
                  load();
                }}
              />
            </section>
          </>
        ) : null}
      </PageBody>
      {/* One in-content ad after the tool (hidden for paid subscribers). */}
      <AdSlot
        slotKey="calculator_native"
        className="mx-auto mt-8 w-full max-w-5xl px-4 sm:px-6"
      />
    </ToolShell>
  );
}

function PriceHistoryChart({
  points,
  currency = "NGN",
}: {
  points: { observed_at: string; price: number }[];
  currency?: string;
}) {
  if (points.length < 2) {
    return (
      <p className="mt-2 text-sm text-muted-foreground">
        One recorded price is a point, not a trend. A line appears once there
        are two or more observations.
      </p>
    );
  }
  const values = points.map((point) => point.price);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const width = 300;
  const height = 110;
  const coords = points.map((point, index) => {
    const x = (index / (points.length - 1)) * width;
    const y = height - ((point.price - min) / span) * (height - 16) - 8;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <div className="mt-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-28 w-full"
        role="img"
        aria-label={`Price history from ${formatByCode(min, currency)} to ${formatByCode(max, currency)}`}
      >
        <polyline
          points={coords.join(" ")}
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      <div className="mt-1 flex justify-between text-xs text-muted-foreground">
        <span>{points[0].observed_at.slice(0, 10)}</span>
        <span>
          {formatByCode(min, currency)} – {formatByCode(max, currency)}
        </span>
        <span>{points[points.length - 1].observed_at.slice(0, 10)}</span>
      </div>
    </div>
  );
}

function CityComparison({
  rows,
  unpriced,
  currency = "NGN",
}: {
  currency?: string;
  rows: {
    city_slug: string;
    city_name: string;
    median: number;
    count: number;
    versus_national: number | null;
  }[];
  unpriced: string[];
}) {
  const max = Math.max(...rows.map((row) => row.median));
  return (
    <div className="mt-3 space-y-2">
      {rows.map((row) => (
        <div key={row.city_slug}>
          <div className="flex items-center justify-between text-xs">
            <span className="text-foreground">{row.city_name}</span>
            <span className="text-muted-foreground">
              {formatByCode(row.median, currency)}
              {row.versus_national !== null
                ? ` · ${formatPercent(row.versus_national)} vs national`
                : ""}
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-muted">
            <div
              className="h-1.5 rounded-full bg-primary"
              style={{ width: `${Math.max(6, (row.median / max) * 100)}%` }}
            />
          </div>
        </div>
      ))}
      {unpriced.length > 0 ? (
        <p className="pt-1 text-xs text-muted-foreground">
          Not yet priced for this material (below the three-price gate):{" "}
          {unpriced.slice(0, 8).join(", ")}
          {unpriced.length > 8 ? ` and ${unpriced.length - 8} more` : ""}.
        </p>
      ) : null}
    </div>
  );
}

function SubmissionForm({
  cities,
  marketCode,
  countryName,
  currencyCode,
  onSubmitted,
}: {
  cities: MarketCity[];
  marketCode?: string;
  countryName?: string;
  currencyCode?: string;
  onSubmitted: () => void;
}) {
  // No city list means the market has no city-level pricing yet: the price is
  // sent for the whole country rather than for a city it cannot belong to.
  const [city, setCity] = useState(cities[0]?.slug ?? "");
  const [item, setItem] = useState("");
  const [price, setPrice] = useState("");
  const [unit, setUnit] = useState("");
  const [kind, setKind] = useState<PriceKind>("retail");
  const [vendor, setVendor] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const submit = async () => {
    setMessage(null);
    const numeric = parseSubmittedPrice(price);
    if (!item.trim() || numeric === null) {
      setMessage("Enter the material and a price above zero.");
      return;
    }
    if (sourceUrl.trim() && !/^https?:\/\/\S+\.\S+/i.test(sourceUrl.trim())) {
      setMessage(
        "The source link must be a full web address starting with https://.",
      );
      return;
    }
    setSending(true);
    let data: unknown = null;
    let error: unknown = null;
    try {
      ({ data, error } = await supabase.functions.invoke("price-index-submit", {
        body: {
          market: marketCode ?? "NG",
          city_slug: city || null,
          item_name: item.trim(),
          price: numeric,
          unit: unit.trim() || null,
          price_kind: kind,
          vendor: vendor.trim() || null,
          source_url: sourceUrl.trim() || null,
        },
      }));
    } catch (thrown) {
      error = thrown;
    }
    setSending(false);

    if (error || (data as { ok?: boolean } | null)?.ok === false) {
      setMessage(
        (data as { error?: string } | null)?.error ??
          "The submission could not be saved. Please try again.",
      );
      return;
    }

    setItem("");
    setPrice("");
    setUnit("");
    setVendor("");
    setSourceUrl("");
    setMessage(
      "Submitted. An administrator will review it before it changes any price.",
    );
    onSubmitted();
  };

  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="block text-sm">
        <span className="mb-1 block text-xs text-muted-foreground">City</span>
        <select
          value={city}
          onChange={(event) => setCity(event.target.value)}
          className="h-10 w-full rounded-lg border border-border/70 bg-card px-3 text-sm"
        >
          {cities.length === 0 ? (
            <option value="">
              Whole country, {countryName ?? "this market"}
            </option>
          ) : null}
          {cities.map((entry) => (
            <option key={entry.slug} value={entry.slug}>
              {entry.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-xs text-muted-foreground">
          Material
        </span>
        <input
          value={item}
          onChange={(event) => setItem(event.target.value)}
          placeholder={
            (marketCode ?? "NG") === "NG"
              ? "Dangote 3X cement, 50 kg bag"
              : "Portland cement, 50 kg bag"
          }
          className="h-10 w-full rounded-lg border border-border/70 bg-card px-3 text-sm"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-xs text-muted-foreground">
          Price ({currencyCode ?? "NGN"})
        </span>
        <input
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          inputMode="decimal"
          placeholder="52000"
          className="h-10 w-full rounded-lg border border-border/70 bg-card px-3 text-sm"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-xs text-muted-foreground">
          Sale unit
        </span>
        <input
          value={unit}
          onChange={(event) => setUnit(event.target.value)}
          placeholder="50 kg bag, tonne, m³, piece"
          className="h-10 w-full rounded-lg border border-border/70 bg-card px-3 text-sm"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-xs text-muted-foreground">
          Price basis
        </span>
        <select
          value={kind}
          onChange={(event) => setKind(event.target.value as PriceKind)}
          className="h-10 w-full rounded-lg border border-border/70 bg-card px-3 text-sm"
        >
          {Object.entries(PRICE_KIND_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-xs text-muted-foreground">
          Supplier or depot
        </span>
        <input
          value={vendor}
          onChange={(event) => setVendor(event.target.value)}
          className="h-10 w-full rounded-lg border border-border/70 bg-card px-3 text-sm"
        />
      </label>
      <label className="block text-sm sm:col-span-2">
        <span className="mb-1 block text-xs text-muted-foreground">
          Source link (listing, price list or receipt)
        </span>
        <input
          value={sourceUrl}
          onChange={(event) => setSourceUrl(event.target.value)}
          type="url"
          placeholder="https://"
          className="h-10 w-full rounded-lg border border-border/70 bg-card px-3 text-sm"
        />
      </label>
      <div className="sm:col-span-2">
        <button
          onClick={submit}
          disabled={sending}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
        >
          <Send aria-hidden="true" className="h-4 w-4" />
          {sending ? "Sending…" : "Submit price"}
        </button>
        {message ? (
          <p role="status" className="mt-2 text-xs text-muted-foreground">
            {message}
          </p>
        ) : null}
      </div>
    </div>
  );
}
