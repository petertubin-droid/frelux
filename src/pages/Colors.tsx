import { useEffect, useState, Suspense, lazy, type ReactNode } from "react";
const TrendingColors = lazy(() => import("@/components/home/TrendingColors"));
import { Search, AlertCircle, Grid3x3, Palette } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import AdSlot from "@/components/ui/AdSlot";
import EmptyState from "@/components/ui/EmptyState";
import { SkeletonGrid } from "@/components/ui/Skeleton";
import ColorCard from "@/components/colors/ColorCard";
import {
  fetchPaintColors,
  fetchColorFamilies,
  fetchColorCategories,
  fetchColorCombinations,
  logAnalyticsEvent,
  fetchFavoriteColorIds,
  toggleFavoriteColor,
} from "@/lib/queries";
import { track } from "@/lib/analytics";
import { useSeo, useBreadcrumbJsonLd } from "@/lib/seo";
import { useAuth } from "@/lib/auth";
import type {
  DbPaintColor,
  DbColorFamily,
  DbColorCategory,
  DbColorCombination,
} from "@/types/database";
import { classNames } from "@/lib/utils";
import { Link } from "react-router-dom";
import { PaintMatcher } from "@/components/ui/PaintMatcher";
import { trackColorView } from "@/lib/achievements";
import { trackRecentTool } from "@/lib/smart-defaults";

import { RelatedTools, CALC_LINKS } from "@/components/seo/SeoSections";
import { ColorsPageSeo } from "@/components/seo/SeoContent";
import { getSafeError } from "@/lib/safeError";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";
type Tab = "colors" | "palettes";
type Status = "loading" | "error" | "ready";

// Representative colors for each family (for the chart)
const familySwatchColors: Record<string, string> = {
  White: "#F5F5F0",
  Black: "#1A1A1A",
  Gray: "#8C8C8C",
  Beige: "#E3D5B5",
  Blue: "#1B3A5C",
  Green: "#2C4A3E",
  Brown: "#6F4E37",
  Red: "#9E1B32",
  Yellow: "#EAB308",
  Orange: "#C97B5A",
  Purple: "#5C2E5A",
  Pink: "#F8C8DC",
};

export default function Colors() {
  const { t } = useLanguage();
  useBreadcrumbJsonLd([{ name: "Color Library", path: "/colors" }]);
  useSeo({
    title: "Color Library: Paint Colors & Palettes",
    description:
      "Browse hundreds of professional paint colors and curated color palettes. Filter by color family, room type, style, and more.",
    canonicalPath: "/colors",
    ogType: "website",
    structuredData: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "FRELUX Color Library: Paint Colors & Palettes",
      description:
        "Browse hundreds of professional paint colors and curated color palettes. Filter by color family, room type, style, and more.",
    },
  });

  const { user } = useAuth();
  useEffect(() => {
    trackColorView();
    trackRecentTool("/colors", "Browse Colors", "Palette");
  });
  const [tab, setTab] = useState<Tab>("colors");
  const [status, setStatus] = useState<Status>("loading");
  const [errorMsg, setErrorMsg] = useState("");

  // Colors state
  const [colors, setColors] = useState<DbPaintColor[]>([]);
  const [families, setFamilies] = useState<DbColorFamily[]>([]);
  const [categories, setCategories] = useState<DbColorCategory[]>([]);
  const [totalColors, setTotalColors] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(24);
  const [query, setQuery] = useState("");
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string | null>(null);
  const [sort, setSort] = useState<
    "popularity" | "name" | "newest" | "display_order"
  >("display_order");
  const [favIds, setFavIds] = useState<string[]>([]);

  // Palettes state
  const [palettes, setPalettes] = useState<DbColorCombination[]>([]);
  const [paletteQuery, setPaletteQuery] = useState("");

  useEffect(() => {
    async function loadInitial() {
      try {
        const [famRes, catRes] = await Promise.all([
          fetchColorFamilies().catch(() => ({ data: [] })),
          fetchColorCategories().catch(() => ({ data: [] })),
        ]);
        setFamilies(famRes.data ?? []);
        setCategories(catRes.data ?? []);
        if (user) {
          const { ids } = await fetchFavoriteColorIds().catch(() => ({
            ids: [] as string[],
          }));
          setFavIds(ids);
        }
      } catch {
        // Keep page usable even if filter metadata cannot be loaded.
      }
    }
    loadInitial();
  }, [user]);

  useEffect(() => {
    if (tab === "colors") loadColors();
    else loadPalettes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, page, familyId, categoryId, filterType, sort, query]);

  async function loadColors() {
    setStatus("loading");
    setErrorMsg("");
    const isInterior =
      filterType === "interior"
        ? true
        : filterType === "exterior"
          ? false
          : null;
    const isFeatured = filterType === "featured" ? true : null;
    const isTrending = filterType === "trending" ? true : null;

    const { data, total, error } = await fetchPaintColors({
      query: query || undefined,
      familyId,
      categoryId,
      isInterior,
      isExterior: filterType === "exterior" ? true : null,
      isFeatured,
      isTrending,
      sort,
      page,
      pageSize,
    });
    if (error) {
      setErrorMsg(error);
      setStatus("error");
      return;
    }
    setColors(data);
    setTotalColors(total);
    setStatus("ready");
    track("color_library_viewed", { tab: "colors" });
    logAnalyticsEvent("color_library_viewed", { tab: "colors" });
  }

  async function loadPalettes() {
    setStatus("loading");
    setErrorMsg("");
    const { data, error } = await fetchColorCombinations();
    if (error) {
      setErrorMsg(getSafeError(error));
      setStatus("error");
      return;
    }
    setPalettes(data);
    setStatus("ready");
    track("color_library_viewed", { tab: "palettes" });
    logAnalyticsEvent("color_library_viewed", { tab: "palettes" });
  }

  async function handleToggleFav(colorId: string) {
    if (!user) return;
    const { favorited } = await toggleFavoriteColor(colorId);
    setFavIds((prev) =>
      favorited ? [...prev, colorId] : prev.filter((id) => id !== colorId),
    );
  }

  const filteredPalettes = palettes.filter((p) => {
    if (!paletteQuery) return true;
    return (
      p.title.toLowerCase().includes(paletteQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(paletteQuery.toLowerCase())
    );
  });

  const totalPages = Math.ceil(totalColors / pageSize);
  const roomCats = categories.filter((c) => c.type === "room");
  const styleCats = categories.filter((c) => c.type === "style");
  const surfaceCats = categories.filter((c) => c.type === "surface");

  return (
    <>
      <PageHeader
        eyebrow="Inspiration"
        title={t("Color Library")}
        subtitle="Browse hundreds of professional paint colors and curated palettes with color codes you can take to any paint shop."
        breadcrumbs={[{ label: "Home", path: "/" }, { label: "Color Library" }]}
      />

      {/* Trending colors (moved from homepage, next to the catalog
          they belong to) */}
      <Suspense fallback={null}>
        <TrendingColors />
      </Suspense>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        {/* Tab switcher */}
        <div className="mb-6 flex w-full max-w-full flex-wrap rounded-xl border border-border/60 bg-card p-1 shadow-card sm:inline-flex sm:w-auto dark:border-white/5 dark:bg-card">
          {(["colors", "palettes"] as Tab[]).map((t) => (
            <Button
              variant="ghost"
              key={t}
              type="button"
              onClick={() => {
                setTab(t);
                setPage(1);
                setStatus("loading");
              }}
              className={classNames(
                "inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold capitalize transition-all duration-200 sm:flex-none",
                tab === t
                  ? "bg-primary text-primary-foreground shadow-sm dark:bg-primary"
                  : "text-muted-foreground hover:text-brand-purple dark:text-muted-foreground/80 dark:hover:text-brand-purple-lighter",
              )}
            >
              {t === "colors" ? (
                <Grid3x3 aria-hidden="true" className="h-4 w-4" />
              ) : (
                <Palette aria-hidden="true" className="h-4 w-4" />
              )}
              {t === "colors" ? "Individual Colors" : "Color Palettes"}
            </Button>
          ))}
        </div>

        {status === "loading" && (
          <div className="mt-6">
            <SkeletonGrid count={12} />
          </div>
        )}

        {status === "error" && (
          <div className="mx-auto max-w-md rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
            <AlertCircle
              aria-hidden="true"
              className="mx-auto h-8 w-8 text-red-400"
            />
            <p className="mt-3 text-sm font-semibold text-red-700">
              {t("Couldn't load colors")}
            </p>
            <p className="mt-1 text-xs text-red-500">{errorMsg}</p>
            <Button
              variant="ghost"
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 text-sm font-semibold text-brand-purple hover:underline"
            >
              {t("Try again")}
            </Button>
          </div>
        )}

        {status === "ready" && tab === "colors" && (
          <>
            {/* Color family chart bar */}
            {families.length > 0 &&
              !familyId &&
              !query &&
              !filterType &&
              !categoryId && (
                <div className="mb-8 rounded-2xl border border-border/60 bg-card p-6 shadow-card dark:border-white/5 dark:bg-card">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h3 className="font-display text-sm font-bold text-foreground dark:text-primary-foreground">
                        {t("Color Family Distribution")}
                      </h3>
                      <p className="mt-0.5 text-xs text-muted-foreground dark:text-muted-foreground">
                        {t("Click a family to filter")}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-muted-foreground">
                      {totalColors} colors
                    </span>
                  </div>
                  {/* Bar chart */}
                  <div className="flex h-10 overflow-hidden rounded-xl border border-border/60">
                    {families.map((f, _i) => {
                      const segmentWidth = `${100 / families.length}%`;
                      const swatch = familySwatchColors[f.name] || "#CCCCCC";
                      return (
                        <Button
                          variant="ghost"
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setFamilyId(f.id);
                            setPage(1);
                          }}
                          className="group relative h-full transition-all duration-300 hover:flex-grow-[1.5]"
                          style={{ background: swatch, width: segmentWidth }}
                          title={f.name}
                        >
                          <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                            <span className="rounded-full bg-black/70 px-2 py-0.5 text-xs font-bold text-primary-foreground">
                              {f.name}
                            </span>
                          </div>
                        </Button>
                      );
                    })}
                  </div>
                  {/* Family labels */}
                  <div className="mt-2 flex flex-wrap gap-2">
                    {families.map((f) => {
                      const swatch = familySwatchColors[f.name] || "#CCCCCC";
                      return (
                        <Button
                          variant="ghost"
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setFamilyId(f.id);
                            setPage(1);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-brand-purple/30 hover:text-brand-purple"
                        >
                          <span
                            className="h-3 w-3 rounded-full ring-1 ring-black/5"
                            style={{ background: swatch }}
                          />
                          {f.name}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              )}

            {/* Search + filters */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-xs">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  aria-label={t("Search colours")}
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder={t("Search colors…")}
                  className="input-field pl-9"
                />
              </div>
              <select
                aria-label={t("Sort colours")}
                value={sort}
                onChange={(e) => setSort(e.target.value as typeof sort)}
                className="input-field sm:w-auto"
              >
                <option value="display_order">{t("Default order")}</option>
                <option value="popularity">{t("Most popular")}</option>
                <option value="name">{t("Name (A to Z)")}</option>
                <option value="newest">{t("Newest first")}</option>
              </select>
            </div>

            {/* Filter chips */}
            <div className="mt-4 space-y-3">
              <FilterRow label="Family">
                <Chip
                  active={!familyId}
                  onClick={() => {
                    setFamilyId(null);
                    setPage(1);
                  }}
                >
                  {t("All")}
                </Chip>
                {families.map((f) => (
                  <Chip
                    key={f.id}
                    active={familyId === f.id}
                    onClick={() => {
                      setFamilyId(f.id);
                      setPage(1);
                    }}
                  >
                    {f.name}
                  </Chip>
                ))}
              </FilterRow>
              <FilterRow label="Quick filters">
                <Chip
                  active={!filterType}
                  onClick={() => {
                    setFilterType(null);
                    setPage(1);
                  }}
                >
                  {t("All")}
                </Chip>
                <Chip
                  active={filterType === "interior"}
                  onClick={() => {
                    setFilterType("interior");
                    setPage(1);
                  }}
                >
                  {t("Interior")}
                </Chip>
                <Chip
                  active={filterType === "exterior"}
                  onClick={() => {
                    setFilterType("exterior");
                    setPage(1);
                  }}
                >
                  {t("Exterior")}
                </Chip>
                <Chip
                  active={filterType === "featured"}
                  onClick={() => {
                    setFilterType("featured");
                    setPage(1);
                  }}
                >
                  {t("Featured")}
                </Chip>
                <Chip
                  active={filterType === "trending"}
                  onClick={() => {
                    setFilterType("trending");
                    setPage(1);
                  }}
                >
                  {t("Trending")}
                </Chip>
              </FilterRow>
              <FilterRow label="Room">
                <Chip
                  active={!categoryId}
                  onClick={() => {
                    setCategoryId(null);
                    setPage(1);
                  }}
                >
                  {t("All")}
                </Chip>
                {roomCats.map((c) => (
                  <Chip
                    key={c.id}
                    active={categoryId === c.id}
                    onClick={() => {
                      setCategoryId(c.id);
                      setPage(1);
                    }}
                  >
                    {c.name.replace(" Colors", "")}
                  </Chip>
                ))}
              </FilterRow>
              <FilterRow label="Style">
                {styleCats.map((c) => (
                  <Chip
                    key={c.id}
                    active={categoryId === c.id}
                    onClick={() => {
                      setCategoryId(c.id);
                      setPage(1);
                    }}
                  >
                    {c.name.replace(" Colors", "")}
                  </Chip>
                ))}
              </FilterRow>
              <FilterRow label="Surface">
                {surfaceCats.map((c) => (
                  <Chip
                    key={c.id}
                    active={categoryId === c.id}
                    onClick={() => {
                      setCategoryId(c.id);
                      setPage(1);
                    }}
                  >
                    {c.name.replace(" Colors", "")}
                  </Chip>
                ))}
              </FilterRow>
            </div>

            <p className="mt-4 text-sm text-muted-foreground dark:text-muted-foreground">
              {totalColors} colors found
            </p>

            {/* Color grid, premium cards */}
            {colors.length > 0 ? (
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {colors.map((c) => (
                  <ColorCard
                    key={c.id}
                    color={c}
                    isFavorited={favIds.includes(c.id)}
                    onToggleFavorite={user ? handleToggleFav : undefined}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                illustration="search"
                headingLevel="h2"
                title={t("No colors match your filters")}
                description="Try adjusting your search or filters to find what you're looking for."
                actionLabel="Clear filters"
                onAction={() => {
                  setQuery("");
                  setFamilyId(null);
                  setCategoryId(null);
                  setFilterType(null);
                  setPage(1);
                }}
              />
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-2">
                <Button
                  variant="ghost"
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors disabled:opacity-40 hover:bg-muted/50 dark:border-white/5 dark:text-muted-foreground/80 dark:hover:bg-white/5"
                >
                  {t("Prev")}
                </Button>
                <span className="px-3 text-sm text-muted-foreground">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="ghost"
                  type="button"
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors disabled:opacity-40 hover:bg-muted/50 dark:border-white/5 dark:text-muted-foreground/80 dark:hover:bg-white/5"
                >
                  {t("Next")}
                </Button>
              </div>
            )}
          </>
        )}

        {status === "ready" && tab === "palettes" && (
          <>
            <div className="relative w-full sm:max-w-xs">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                aria-label={t("Search saved palettes")}
                type="search"
                value={paletteQuery}
                onChange={(e) => setPaletteQuery(e.target.value)}
                placeholder={t("Search palettes…")}
                className="input-field pl-9"
              />
            </div>

            {filteredPalettes.length > 0 ? (
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredPalettes.map((c) => (
                  <Link
                    key={c.id}
                    to={`/colors/${c.slug}/`}
                    className="group overflow-hidden rounded-2xl border border-border/60 bg-card transition-all dark:border-white/5 dark:bg-card duration-300 hover:-translate-y-1.5 hover:shadow-premium hover:border-border"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden">
                      <img
                        src={c.image_url}
                        alt={c.title}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                        loading="lazy" decoding="async" />
                      {/* Premium color strip */}
                      <div className="absolute bottom-0 left-0 right-0 flex gap-1 bg-white/95 p-3 backdrop-blur-md dark:bg-background/95">
                        {[
                          c.main_color_code,
                          c.secondary_color_code,
                          c.accent_color_code,
                        ].map((hex) => (
                          <div
                            key={hex}
                            className="h-8 flex-1 rounded-lg ring-1 ring-black/5"
                            style={{ background: hex }}
                            title={hex}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="p-6">
                      <h3 className="font-display text-lg font-bold text-foreground dark:text-primary-foreground transition-colors group-hover:text-brand-purple dark:group-hover:text-brand-purple-lighter">
                        {c.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground dark:text-muted-foreground line-clamp-2">
                        {c.description}
                      </p>
                      <div className="mt-3 flex items-center gap-2">
                        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-brand-purple">
                          {c.style}
                        </span>
                        {c.is_trending && (
                          <span className="rounded-full bg-accent-orange/15 px-2.5 py-1 text-xs font-semibold text-accent-orange">
                            {t("Trending")}
                          </span>
                        )}
                        {c.is_featured && (
                          <span className="rounded-full bg-accent-green/10 px-2.5 py-1 text-xs font-semibold text-accent-green">
                            {t("Featured")}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                illustration="search"
                title={t("No palettes match your search")}
                description="Try a different search term to find color palettes."
              />
            )}
          </>
        )}

        {/* AI Paint Matcher */}
        <div className="mt-10 mb-6 grid gap-6 lg:grid-cols-2">
          <PaintMatcher />
          <div className="flex flex-col justify-center rounded-lg border border-border p-6 dark:border-border border-border">
            <h3 className="text-lg font-bold text-foreground dark:text-primary-foreground">
              Can't find your color?
            </h3>
            <p className="mt-2 text-sm text-muted-foreground dark:text-muted-foreground">
              Take a photo of the painted wall and our AI Paint Matcher will
              scan it and find the closest paint color from our library of
              hundreds of professional colors.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground dark:text-muted-foreground/80">
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Upload
                or take a photo
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Get
                instant color matches
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" /> See
                similarity scores
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Link to
                full color details
              </li>
            </ul>
          </div>
        </div>

        <AdSlot slotKey="gallery_mid" className="my-8" />
        {/* Native banner slot, placement "gallery_native" */}
        <AdSlot slotKey="gallery_native" className="mt-10" />
      </div>

      <ColorsPageSeo />

      <RelatedTools
        links={[
          CALC_LINKS.aiColor,
          CALC_LINKS.compareColors,
          CALC_LINKS.paintCalculator,
          CALC_LINKS.buildToRoof,
          CALC_LINKS.buildToRoof,
          CALC_LINKS.imageEstimator,
        ]}
      />
    </>
  );
}

function FilterRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
      <span className="shrink-0 pt-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:w-20">
        {label}
      </span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      type="button"
      onClick={onClick}
      className={classNames(
        "rounded-lg border px-3 py-1.5 text-xs font-medium transition-all duration-200",
        active
          ? "border-brand-purple bg-primary text-primary-foreground shadow-sm"
          : "border-border/60 bg-card text-muted-foreground hover:border-brand-purple/30 hover:text-brand-purple dark:border-white/5 dark:bg-card dark:text-muted-foreground/80 dark:hover:text-brand-purple-lighter",
      )}
    >
      {children}
    </Button>
  );
}
