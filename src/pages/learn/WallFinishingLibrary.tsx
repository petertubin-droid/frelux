import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, BookOpen, Globe2, Search } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import { supabase } from "@/lib/supabase";
import { useMarket } from "@/lib/international/market-context";
import { useSeo } from "@/lib/seo";
import { WALL_FINISHING_LIBRARY_MARKETS } from "@/lib/wallfinishing/knowledge-library";
import { useLanguage } from "@/lib/i18n";

type Article = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  category_slug: string;
  read_time_minutes: number | null;
  wall_market_code: string;
  wall_language_code: string | null;
  wall_article_theme: string | null;
  cover_image_url: string | null;
};
const themes = [
  { key: "overview", label: "System overview" },
  { key: "materials", label: "Materials & specifications" },
  { key: "installation", label: "Installation" },
  { key: "quality", label: "Quality & defects" },
  { key: "maintenance", label: "Maintenance & repair" },
];

export default function WallFinishingLibrary() {
  const { t } = useLanguage();
  const { marketCode: routeMarketCode } = useParams<{ marketCode?: string }>();
  const navigate = useNavigate();
  const { market, setMarket } = useMarket();
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState("");
  const activeCode = (routeMarketCode ?? market.marketCode).toUpperCase();
  const activeMarket =
    WALL_FINISHING_LIBRARY_MARKETS.find((m) => m.code === activeCode) ??
    WALL_FINISHING_LIBRARY_MARKETS.find((m) => m.code === market.marketCode) ??
    WALL_FINISHING_LIBRARY_MARKETS[0];
  useSeo({
    title: `Wall Finishing Knowledge Library | ${activeMarket.countryName} | FRELUX`,
    description: `Reviewed wall-system and finishing guidance for ${activeMarket.countryName}. Only researched and approved articles are shown.`,
    canonicalPath: `/learn/wall-finishing/${activeMarket.code.toLowerCase()}`,
    ogType: "website",
  });
  useEffect(() => {
    if (routeMarketCode && routeMarketCode.toUpperCase() !== activeMarket.code)
      navigate(`/learn/wall-finishing/${activeMarket.code.toLowerCase()}/`, {
        replace: true,
      });
    else if (!routeMarketCode)
      navigate(`/learn/wall-finishing/${market.marketCode.toLowerCase()}/`, {
        replace: true,
      });
    else if (market.marketCode !== activeMarket.code)
      void setMarket(activeMarket.code);
  }, [
    routeMarketCode,
    activeMarket.code,
    market.marketCode,
    setMarket,
    navigate,
  ]);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    supabase
      .from("learn_articles")
      .select(
        "id,slug,title,excerpt,category_slug,read_time_minutes,wall_market_code,wall_language_code,wall_article_theme,cover_image_url",
      )
      .eq("status", "published")
      .eq("editorial_review_status", "approved")
      .eq("wall_market_code", activeMarket.code)
      .order("published_at", { ascending: false })
      .then(
        ({ data, error: queryError }) => {
          if (!alive) return;
          if (queryError)
            setError("The knowledge library is temporarily unavailable.");
          else setArticles((data ?? []) as Article[]);
          setLoading(false);
        },
        () => {
          if (!alive) return;
          setError("The knowledge library is temporarily unavailable.");
          setLoading(false);
        },
      );
    return () => {
      alive = false;
    };
  }, [activeMarket.code]);
  const languages = useMemo(
    () =>
      Array.from(
        new Set(
          articles
            .map((a) => a.wall_language_code)
            .filter((v): v is string => Boolean(v)),
        ),
      ),
    [articles],
  );
  const visible = articles.filter(
    (a) =>
      (!language || a.wall_language_code === language) &&
      (!search ||
        `${a.title} ${a.excerpt ?? ""}`
          .toLowerCase()
          .includes(search.toLowerCase())),
  );
  const changeMarket = (code: string) => {
    setLanguage("");
    void setMarket(code);
    navigate(`/learn/wall-finishing/${code.toLowerCase()}/`);
  };
  const grouped = themes.map((theme) => ({
    theme,
    articles: visible.filter(
      (article) => article.wall_article_theme === theme.key,
    ),
  }));
  return (
    <>
      <PageHeader
        eyebrow="FRELUX LEARN · MARKET EDITION"
        title={t("Wall Finishing Knowledge Library")}
        subtitle={`Practical guidance organized for ${activeMarket.countryName}. Articles appear only after local research, citation review, and editorial approval.`}
        backTo="/learn"
        backLabel="Learn"
        variant="data"
      />
      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-7">
          <div className="grid gap-5 md:grid-cols-[1fr_auto] md:items-end">
            <label className="grid gap-2 text-sm font-semibold">
              {t("Market")}
              <select
                aria-label={t("Market")}
                value={activeMarket.code}
                onChange={(e) => changeMarket(e.target.value)}
                className="h-11 rounded-xl border border-input bg-background px-3"
              >
                {WALL_FINISHING_LIBRARY_MARKETS.map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.countryName}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5">
                <Globe2 className="h-3.5 w-3.5" />
                {activeMarket.code}
              </span>
              <span className="rounded-full bg-muted px-3 py-1.5">
                {languages.length
                  ? `${languages.length} reviewed language${languages.length === 1 ? "" : "s"}`
                  : "No verified language versions yet"}
              </span>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_220px]">
            <label className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("Search approved guidance")}
                className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm"
              />
            </label>
            <select
              aria-label={t("Article language")}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
            >
              <option value="">{t("All languages")}</option>
              {languages.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>
        </section>
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm"
          >
            {error}
          </div>
        )}
        {loading && (
          <div className="rounded-2xl border border-border p-8 text-center text-sm text-muted-foreground">
            Loading approved guidance…
          </div>
        )}
        {!loading && !error && visible.length === 0 && (
          <div className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-14 text-center">
            <BookOpen className="mx-auto h-9 w-9 text-brand-purple" />
            <h2 className="mt-4 font-display text-xl font-bold">
              No approved articles for {activeMarket.countryName} yet
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              FRELUX won’t substitute another country’s methods or publish
              unreviewed catalog assumptions. This market’s library will grow as
              local sources and articles are reviewed.
            </p>
            <Link
              to="/learn"
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand-purple"
            >
              {t("Explore general Learn guides")}{" "}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
        {grouped
          .filter((group) => group.articles.length > 0)
          .map(({ theme, articles: items }) => (
            <section key={theme.key}>
              <div className="mb-4 flex items-end justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[.15em] text-brand-purple">
                    {activeMarket.countryName} · {theme.key}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold">
                    {theme.label}
                  </h2>
                </div>
                <span className="text-xs text-muted-foreground">
                  {items.length} approved
                </span>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((article) => (
                  <Link
                    key={article.id}
                    to={`/learn/wall-finishing/${activeMarket.code.toLowerCase()}/${article.slug}/`}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-brand-purple/30 hover:shadow-lg"
                  >
                    {article.cover_image_url ? (
                      <div className="aspect-[16/10] overflow-hidden">
                        <img
                          src={article.cover_image_url}
                          alt={article.title}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          loading="lazy" decoding="async" />
                      </div>
                    ) : (
                      <div className="flex aspect-[16/10] items-center justify-center bg-gradient-to-br from-muted/50 to-primary/5 dark:from-white/5 dark:to-primary/10">
                        <BookOpen className="h-6 w-6 text-muted-foreground/80" />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col p-5">
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {article.wall_language_code ?? activeMarket.language}
                      </span>
                      <h3 className="mt-2 font-display text-lg font-bold leading-snug group-hover:text-brand-purple">
                        {article.title}
                      </h3>
                      {article.excerpt && (
                        <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">
                          {article.excerpt}
                        </p>
                      )}
                      <span className="mt-auto flex items-center justify-between pt-5">
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand-purple">
                          {t("Read guidance")}{" "}
                          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </span>
                        {article.read_time_minutes && (
                          <span className="text-xs text-muted-foreground">
                            {article.read_time_minutes} min
                          </span>
                        )}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
      </main>
    </>
  );
}
