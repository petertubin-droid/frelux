import { useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { Search, ArrowRight, Clock, X } from "lucide-react";
import AdSlot from "@/components/ui/AdSlot";
import PageHeader from "@/components/ui/PageHeader";
import {
  FilterField,
  FilterRow,
  InfoCallout,
  PageBody,
  Stat,
  StatGrid,
  filterControlClass,
} from "@/components/layout/PageBlocks";
import { ALL_MARKET_CODES } from "@/lib/international/capability-registry";
import { useSeo, useBreadcrumbJsonLd } from "@/lib/seo";
import {
  getStoredUnitSystem,
  setStoredUnitSystem,
  type UnitSystem,
} from "@/lib/international/units-display";
import { track } from "@/lib/analytics";
import {
  CONSTRUCTION_TOOLS,
  TOOL_AUDIENCES,
  TOOL_CATEGORIES,
  type Tool,
  type ToolCategoryId,
} from "@/config/construction-tools";
import { sortByBuildStage } from "@/config/tool-stages";
import { audienceById, groupByAudienceAndStage } from "@/config/tool-audiences";
import {
  DOMAIN_LABELS,
  ENGINE_DOMAINS,
  domainForTool,
  toolsInDomain,
  type EngineDomain,
} from "@/config/engine-domains";
import { EstimateDisclaimer } from "@/components/calculators";
import { useMarket } from "@/lib/international/market-context";
import { getMarketToolCopy } from "@/lib/globalization/construction-terminology";
import { useLanguage } from "@/lib/i18n";

/**
 * Construction Tools - the single FRELUX tool library.
 *
 * One page, grouped by audience (Builders & Contractors, Home Owners, Civil
 * Engineers & QS), then by build stage inside each audience, every tool
 * visible. The trade category stays as a secondary filter. The earlier build paged
 * the library ten tools at a time, which hid the breadth of the catalogue
 * behind next/previous and made a reader hunt for a tool they could see named
 * in the count. A category jump bar replaces pagination: the page stays long
 * and scannable, and every heading carries its own count so the reader knows
 * what is below it before scrolling.
 */

const RECENT_KEY = "frelux:recent-tools";
const MAX_RECENT = 6;

function loadRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(arr)
      ? arr.filter((x) => typeof x === "string").slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

function rememberTool(slug: string) {
  try {
    const next = [slug, ...loadRecent().filter((s) => s !== slug)].slice(
      0,
      MAX_RECENT,
    );
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable - non-fatal */
  }
}

function openTool(tool: Tool) {
  rememberTool(tool.slug);
  track("construction_tool_opened", {
    tool: tool.slug,
    category: tool.category,
    audience: tool.audience,
  });
}

/** One row in the library: name, what it does, and where it goes. */
function ToolRow({ tool, marketCode }: { tool: Tool; marketCode: string }) {
  const { t } = useLanguage();
  const Icon = tool.icon;
  const copy = getMarketToolCopy(tool.slug, marketCode, tool);
  return (
    <Link
      to={tool.to}
      onClick={() => openTool(tool)}
      className="group flex items-start gap-3 rounded-xl border border-transparent px-3 py-3 transition-colors hover:border-border/60 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 dark:hover:border-white/10 dark:hover:bg-white/5"
    >
      <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-brand-purple">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-foreground dark:text-primary-foreground">
            {copy.title}
          </span>
          {tool.featured && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-purple">
              {t("Popular")}
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-sm text-muted-foreground">
          {tool.does}
        </span>
      </span>
      <ArrowRight
        className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-brand-purple"
        aria-hidden="true"
      />
    </Link>
  );
}

export default function ConstructionTools() {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { category: categorySlug } = useParams();
  const { marketCode } = useMarket();
  const routedCategory = TOOL_CATEGORIES.find(
    (category) => category.id === categorySlug,
  );
  // ?category= is the older link form; an unknown value there must not empty
  // the page, so only a real trade is honoured.
  const queryCategory = TOOL_CATEGORIES.find(
    (category) => category.id === searchParams.get("category"),
  );
  const activeCategory = (routedCategory?.id ??
    queryCategory?.id ??
    "all") as ToolCategoryId | "all";
  const activeCategoryDetails = TOOL_CATEGORIES.find(
    (category) => category.id === activeCategory,
  );
  // The domain axis is independent of the catalogue categories: a reader can
  // ask for the ground works without losing the detail the category gives.
  const routedDomain = searchParams.get("domain");
  const activeDomain = ENGINE_DOMAINS.includes(routedDomain as EngineDomain)
    ? (routedDomain as EngineDomain)
    : null;
  // The primary axis: who the tool is for. Read from ?audience= so a link
  // from the homepage opens the library on one audience.
  const activeAudienceDetails = audienceById(searchParams.get("audience"));
  const activeAudience = activeAudienceDetails?.id ?? "all";
  const urlQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(urlQuery);
  const searchInputRef = useRef<HTMLInputElement>(null);
  // Back/forward and links change ?q= without typing; keep the box in step so
  // it always shows the search the list is filtered by.
  useEffect(() => {
    setQuery((current) => (current === urlQuery ? current : urlQuery));
  }, [urlQuery]);
  const clearSearch = () => {
    setQuery("");
    const next = new URLSearchParams(searchParams);
    next.delete("q");
    setSearchParams(next, { replace: true });
    searchInputRef.current?.focus();
  };
  const [recent, setRecent] = useState<string[]>([]);

  useBreadcrumbJsonLd([
    { name: "Construction Tools", path: "/construction-tools" },
    ...(activeCategoryDetails
      ? [
          {
            name: activeCategoryDetails.label,
            path: `/tools/${activeCategoryDetails.id}`,
          },
        ]
      : []),
  ]);

  useSeo({
    title: activeCategoryDetails
      ? `${activeCategoryDetails.label} Tools | FRELUX`
      : "Construction Material Calculators and Estimating Tools",
    description: activeCategoryDetails
      ? `${activeCategoryDetails.blurb} Browse the FRELUX ${activeCategoryDetails.label.toLowerCase()} tool collection.`
      : "Every FRELUX construction tool on one page, grouped by who it is for (builders and contractors, home owners, civil engineers and QS) and then by build stage: paint, tiling, screeding, POP, concrete, solar, plumbing, BOQ and more. Search, compare and calculate materials and project costs with localized measurement units and verified market price books where available.",
    canonicalPath: activeCategoryDetails
      ? `/tools/${activeCategoryDetails.id}`
      : "/construction-tools",
  });

  useEffect(() => {
    setRecent(loadRecent());
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = CONSTRUCTION_TOOLS.filter((tool) => {
      const inCategory =
        activeCategory === "all" || tool.category === activeCategory;
      if (!inCategory) return false;
      if (activeAudience !== "all" && tool.audience !== activeAudience)
        return false;
      if (activeDomain && domainForTool(tool.slug) !== activeDomain)
        return false;
      if (!q) return true;
      const haystack =
        `${getMarketToolCopy(tool.slug, marketCode, tool).title} ${getMarketToolCopy(tool.slug, marketCode, tool).does} ${getMarketToolCopy(tool.slug, marketCode, tool).gets} ${tool.title} ${tool.does} ${tool.gets} ${tool.benefit ?? ""} ${tool.category}`.toLowerCase();
      return q.split(/\s+/).every((w) => haystack.includes(w));
    });
    // Build order, not build history: a reader scrolling this page follows the
    // stages of a real project rather than the order the tools were written.
    return sortByBuildStage(matches);
  }, [query, activeCategory, activeAudience, marketCode, activeDomain]);

  // Audience first, then build stage, dropping anything the filter emptied, so
  // the page reads the same way every time.
  const groups = useMemo(() => groupByAudienceAndStage(filtered), [filtered]);

  const recentTools = useMemo(
    () =>
      recent
        .map((slug) => CONSTRUCTION_TOOLS.find((tool) => tool.slug === slug))
        .filter(Boolean) as Tool[],
    [recent],
  );

  const featured = useMemo(
    () => CONSTRUCTION_TOOLS.filter((tool) => tool.featured).slice(0, 6),
    [],
  );

  const totalTools = CONSTRUCTION_TOOLS.length;
  const isBrowsingAll =
    activeCategory === "all" &&
    activeAudience === "all" &&
    !query.trim() &&
    !activeDomain;

  // Unit display preference (display layer only - data stays metric)
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(() =>
    getStoredUnitSystem(),
  );
  const switchUnitSystem = (unit: UnitSystem) => {
    setStoredUnitSystem(unit);
    setUnitSystem(unit);
  };

  return (
    <>
      <PageHeader
        eyebrow={t("Calculators")}
        title={t("Construction Tools")}
        subtitle={`${totalTools} tools that turn entered dimensions into exact quantities and costs, priced from a local price book where one exists and clearly labelled where it does not.`}
        actions={
          <div className="inline-flex items-center gap-1 rounded-full border border-border bg-card p-1 text-xs dark:border-white/10">
            <span className="pl-2 pr-1 text-muted-foreground">Units:</span>
            <button
              type="button"
              onClick={() => switchUnitSystem("metric")}
              className={`rounded-full px-3 py-1 font-medium transition-colors ${
                unitSystem === "metric"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              Metric (m²)
            </button>
            <button
              type="button"
              onClick={() => switchUnitSystem("imperial")}
              className={`rounded-full px-3 py-1 font-medium transition-colors ${
                unitSystem === "imperial"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              Imperial (ft²)
            </button>
          </div>
        }
      />

      <PageBody className="-mt-2">
        {/* The arrangement the price index uses: explain the page, state its
            size in three figures, then offer labelled filters. The search box
            and the two chip rows this replaced pushed every tool below the
            fold on a phone. */}
        <InfoCallout
          links={[
            { label: t("Material price index"), to: "/material-price-index" },
            { label: t("Submit or review a price"), to: "/material-prices" },
          ]}
        >
          {t(
            "Every FRELUX calculator on one page, grouped by who it is for and then by build stage. Each one turns entered dimensions into exact quantities and costs, priced from the local price book where that market has one and clearly labelled where it does not. Nothing is estimated silently.",
          )}
        </InfoCallout>

        <StatGrid>
          <Stat
            label={t("Tools")}
            value={String(totalTools)}
            note={t("Catalogued calculators, each with its own page")}
          />
          <Stat
            label={t("Categories")}
            value={String(TOOL_AUDIENCES.length)}
            note={t("Grouped by who it is for, then by build stage")}
          />
          <Stat
            label={t("Markets")}
            value={String(ALL_MARKET_CODES.length)}
            note={t("Each with its own currency, units and price book")}
          />
        </StatGrid>

        <FilterRow>
          <FilterField label={t("Who it is for")}>
            <select
              value={activeAudience}
              onChange={(event) => {
                const next = new URLSearchParams(searchParams);
                const value = event.target.value;
                if (value === "all") next.delete("audience");
                else next.set("audience", value);
                if (query) next.set("q", query);
                setSearchParams(next);
                track("construction_tools_audience_changed", {
                  audience: value,
                });
              }}
              className={filterControlClass}
              aria-label={t("Filter by who the tool is for")}
            >
              <option value="all">
                {t("Everyone")} ({totalTools})
              </option>
              {TOOL_AUDIENCES.map((audience) => (
                <option key={audience.id} value={audience.id}>
                  {t(audience.label)} (
                  {
                    CONSTRUCTION_TOOLS.filter(
                      (tool) => tool.audience === audience.id,
                    ).length
                  }
                  )
                </option>
              ))}
            </select>
          </FilterField>

          <FilterField label={t("Trade")}>
            <select
              value={activeCategory}
              onChange={(event) => {
                const next = new URLSearchParams(searchParams);
                next.delete("category");
                if (query) next.set("q", query);
                const search = next.toString();
                const value = event.target.value;
                navigate(
                  value === "all"
                    ? `/construction-tools${search ? `?${search}` : ""}`
                    : `/tools/${value}${search ? `?${search}` : ""}`,
                );
              }}
              className={filterControlClass}
              aria-label={t("Filter by trade")}
            >
              <option value="all">
                {t("All trades")} ({totalTools})
              </option>
              {TOOL_CATEGORIES.filter(
                (cat) =>
                  CONSTRUCTION_TOOLS.filter((tool) => tool.category === cat.id)
                    .length > 0,
              ).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label} (
                  {
                    CONSTRUCTION_TOOLS.filter(
                      (tool) => tool.category === cat.id,
                    ).length
                  }
                  )
                </option>
              ))}
            </select>
          </FilterField>

          <FilterField label={t("Construction domain")}>
            <select
              value={activeDomain ?? "all"}
              onChange={(event) => {
                const next = new URLSearchParams(searchParams);
                const value = event.target.value;
                if (value === "all") next.delete("domain");
                else next.set("domain", value);
                if (query) next.set("q", query);
                setSearchParams(next);
                track("construction_tools_domain_changed", {
                  domain: value,
                  total_tools: totalTools,
                });
              }}
              className={filterControlClass}
              aria-label={t("Filter by construction domain")}
            >
              <option value="all">{t("All domains")}</option>
              {ENGINE_DOMAINS.map((domain) => (
                <option key={domain} value={domain}>
                  {DOMAIN_LABELS[domain]} ({toolsInDomain(domain).length})
                </option>
              ))}
            </select>
          </FilterField>

          <FilterField label={t("Search tools")}>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (e.target.value.length >= 3) {
                    track("construction_tools_searched", {
                      query: e.target.value,
                    });
                  }
                  const next = new URLSearchParams(searchParams);
                  if (e.target.value) next.set("q", e.target.value);
                  else next.delete("q");
                  setSearchParams(next, { replace: true });
                }}
                placeholder={t(
                  "Search tools: paint, tiles, solar, BOQ, labour…",
                )}
                aria-label={t("Search construction tools")}
                className={`${filterControlClass} pl-9`}
              />
              {query && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label={t("Clear search")}
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </FilterField>
        </FilterRow>

        {/* Featured band: the six most used tools, numbered, before the index */}
        {isBrowsingAll && featured.length > 0 && (
          <section
            className="mt-6 rounded-xl border border-border/70 bg-card p-4 sm:p-5"
            aria-labelledby="featured-heading"
          >
            <h2
              id="featured-heading"
              className="text-sm font-bold uppercase tracking-widest text-muted-foreground"
            >
              {t("Most used")}
            </h2>
            <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((tool, index) => {
                const copy = getMarketToolCopy(tool.slug, marketCode, tool);
                return (
                  <li key={tool.slug}>
                    <Link
                      to={tool.to}
                      onClick={() => openTool(tool)}
                      className="flex h-full items-start gap-3 rounded-xl border border-border/60 bg-card p-4 transition-colors hover:border-brand-purple/40 dark:border-white/10"
                    >
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-brand-purple">
                        {index + 1}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-foreground dark:text-primary-foreground">
                          {copy.title}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {tool.benefit ?? tool.does}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {/* Recently used */}
        {!query && recentTools.length > 0 && (
          <section
            className="mt-4 rounded-xl border border-border/70 bg-card p-4 sm:p-5"
            aria-labelledby="recent-heading"
          >
            <h2
              id="recent-heading"
              className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-muted-foreground"
            >
              <Clock className="h-4 w-4" aria-hidden="true" />{" "}
              {t("Recently used")}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {recentTools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <Link
                    key={tool.slug}
                    to={tool.to}
                    onClick={() => openTool(tool)}
                    className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:border-brand-purple/40 hover:text-brand-purple dark:border-white/10 dark:text-primary-foreground"
                  >
                    <Icon
                      className="h-4 w-4 text-brand-purple"
                      aria-hidden="true"
                    />
                    {getMarketToolCopy(tool.slug, marketCode, tool).title}
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <AdSlot slotKey="calculator_hub_native" className="mt-8" />

        {/* The index: every category, every tool, with the count on the heading */}
        {groups.length === 0 ? (
          <section className="mt-8" aria-live="polite">
            <div className="card p-10 text-center">
              <p className="text-lg font-semibold text-foreground dark:text-primary-foreground">
                {query.trim()
                  ? `No tools match “${query.trim()}”`
                  : t("No tools match these filters")}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {query.trim()
                  ? "Try a material (paint, tile, block), a trade (plumbing, electrical) or a goal (budget, timeline)."
                  : t("Try a different trade, domain or audience.")}
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  navigate("/construction-tools");
                }}
                className="mt-4 inline-flex items-center rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted dark:border-white/10 dark:text-primary-foreground"
              >
                {t("Show all tools")}
              </button>
            </div>
          </section>
        ) : (
          <>
            {activeCategoryDetails && (
              <div className="mt-8">
                <h2 className="text-lg font-bold text-foreground dark:text-primary-foreground">
                  {t(activeCategoryDetails.label)} {t("tools")}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t(activeCategoryDetails.blurb)}
                </p>
              </div>
            )}
            {!isBrowsingAll && (
              <p
                className="mt-8 text-sm text-muted-foreground"
                aria-live="polite"
              >
                {filtered.length} {filtered.length === 1 ? "tool" : "tools"}{" "}
                found
              </p>
            )}
            {groups.map(({ audience, count, stages }, index) => (
              <section
                key={audience.id}
                id={`for-${audience.id}`}
                className="mt-10 scroll-mt-24 rounded-2xl border border-border/70 bg-card p-4 sm:p-6 dark:border-white/10"
                aria-labelledby={`audience-${audience.id}`}
              >
                <div className="border-b border-border/60 pb-4 dark:border-white/10">
                  <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-brand-purple dark:text-brand-purple-lighter">
                    {t(audience.eyebrow)}
                  </p>
                  <h2
                    id={`audience-${audience.id}`}
                    className="mt-2 flex flex-wrap items-center gap-2 text-xl font-bold text-foreground sm:text-2xl dark:text-primary-foreground"
                  >
                    {t(audience.subheading)}
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                      {count}
                    </span>
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t(audience.blurb)}
                  </p>
                </div>
                {stages.map(({ stage, tools }) => (
                  <div
                    key={stage.id}
                    className="mt-5"
                    aria-labelledby={`stage-${audience.id}-${stage.id}`}
                    role="group"
                  >
                    <h3
                      id={`stage-${audience.id}-${stage.id}`}
                      className="text-xs font-bold uppercase tracking-widest text-muted-foreground"
                    >
                      {t(stage.label)}
                    </h3>
                    <div className="mt-1 grid gap-1 md:grid-cols-2">
                      {tools.map((tool) => (
                        <ToolRow
                          key={tool.slug}
                          tool={tool}
                          marketCode={marketCode}
                        />
                      ))}
                    </div>
                  </div>
                ))}
                {index === 0 && <AdSlot slotKey="tools_mid" className="mt-6" />}
              </section>
            ))}
          </>
        )}

        <div className="mt-10">
          <EstimateDisclaimer />
        </div>
      </PageBody>
    </>
  );
}
