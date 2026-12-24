import { Link } from "react-router-dom";
import {
  ArrowRight,
  Briefcase,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
} from "lucide-react";
import { classNames } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n";
import type { DbProductCategory } from "@/types/marketplace-products";

export type MarketplaceTab = "jobs" | "products";

interface MarketplaceHeroProps {
  tab: MarketplaceTab;
  onTabChange: (tab: MarketplaceTab) => void;
  jobsTotal: number;
  productsTotal: number;
  search: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: () => void;
  categories: DbProductCategory[];
}

/**
 * The marketplace front door.
 *
 * A seller used to meet two buttons here, "Post a Job" and "Sell a Product",
 * and a shop owner could not tell which one listed a shop. The primary action
 * now names both goods and shops, and the tab strip separates jobs from the
 * shelf, so the first screen answers "where do I put my listing".
 */
export default function MarketplaceHero({
  tab,
  onTabChange,
  jobsTotal,
  productsTotal,
  search,
  onSearchChange,
  onSearchSubmit,
  categories,
}: MarketplaceHeroProps) {
  const { t } = useLanguage();

  const quickCategories = categories.slice(0, 6);

  return (
    <section className="relative overflow-hidden border-b border-slate-900/10 bg-slate-950 text-white">
      {/* A quiet grid and one warm glow: depth without decoration competing
          with the listings below. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.55) 1px, transparent 0)",
          backgroundSize: "22px 22px",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 -top-32 h-80 w-80 rounded-full bg-emerald-400/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -left-24 h-80 w-80 rounded-full bg-brand-purple/30 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="pt-6 text-xs text-white/55">
          <Link to="/" className="transition-colors hover:text-white">
            Home
          </Link>
          <span aria-hidden="true" className="px-1.5">
            /
          </span>
          <span className="text-white/90">{t("Marketplace")}</span>
        </nav>

        <div className="grid gap-10 pb-10 pt-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-center lg:pb-14 lg:pt-12">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
              {t("Construction trade marketplace")}
            </p>

            <h1 className="mt-4 text-3xl font-bold leading-[1.1] tracking-tight sm:text-4xl lg:text-[2.9rem]">
              {t("Buy the materials. Find the shop. Post the job.")}
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/70 sm:text-base">
              {t(
                "Cement, paint and tiles from verified suppliers, shops you can walk into, and building jobs open for quotes. Priced in your own market.",
              )}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to="/marketplace/products/post/"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition-colors hover:bg-emerald-300"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                {t("Sell materials")}
              </Link>
              <Link
                to="/marketplace/products/post/?kind=shop"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-300/60 bg-emerald-400/10 px-5 py-3 text-sm font-semibold text-emerald-100 transition-colors hover:bg-emerald-400/20"
              >
                <Store aria-hidden="true" className="h-4 w-4" />
                {t("Add your shop")}
              </Link>
              <Link
                to="/marketplace/post/"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                <Briefcase aria-hidden="true" className="h-4 w-4" />
                {t("Post a job")}
              </Link>
            </div>

            <dl className="mt-9 grid max-w-lg grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4">
              {[
                { label: t("Listings"), value: jobsTotal + productsTotal },
                { label: t("Materials & shops"), value: productsTotal },
                { label: t("Jobs open"), value: jobsTotal },
                { label: t("Categories"), value: categories.length },
              ].map((stat) => (
                <div key={stat.label}>
                  <dd className="text-xl font-semibold text-white">
                    {stat.value}
                  </dd>
                  <dt className="mt-0.5 text-[11px] uppercase tracking-wide text-white/50">
                    {stat.label}
                  </dt>
                </div>
              ))}
            </dl>
          </div>

          {/* Search panel: the one place a buyer starts. */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                onSearchSubmit();
              }}
            >
              <label
                htmlFor="marketplace-hero-search"
                className="text-xs font-semibold uppercase tracking-wide text-white/60"
              >
                {t("Search the marketplace")}
              </label>
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/60 px-3 py-2 focus-within:border-emerald-400/60">
                <Search aria-hidden="true" className="h-4 w-4 text-white/50" />
                <input
                  id="marketplace-hero-search"
                  value={search}
                  onChange={(event) => onSearchChange(event.target.value)}
                  placeholder={t("Cement, paint, tiles, a shop name")}
                  // The site-wide field rule (white fill, black text) outranks
                  // plain utilities, which turned this dark search box into an
                  // empty white bar with an unreadable placeholder.
                  className="w-full !bg-transparent text-sm !text-white !shadow-none placeholder:!text-white/50 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                >
                  {t("Search")}
                </button>
              </div>
            </form>

            {quickCategories.length > 0 ? (
              <div className="mt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-white/45">
                  {t("Popular shelves")}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {quickCategories.map((category) => (
                    <Link
                      key={category.id}
                      to={`/marketplace/category/${category.slug}/`}
                      className="rounded-full border border-white/15 px-2.5 py-1 text-xs text-white/75 transition-colors hover:border-emerald-400/50 hover:text-white"
                    >
                      {category.name}
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}

            <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-white/45">
              <ShieldCheck
                aria-hidden="true"
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300/80"
              />
              {t(
                "Contact the seller directly. FRELUX does not hold your money or the goods.",
              )}
            </p>
          </div>
        </div>

        {/* Jobs and the shelf are different intents, so they are separated
            before the first card rather than mixed into one feed. */}
        <div
          role="tablist"
          aria-label={t("Marketplace sections")}
          className="flex gap-1 border-t border-white/10 pt-1"
        >
          {[
            {
              key: "products" as const,
              label: t("Materials & shops"),
              count: productsTotal,
              icon: Store,
            },
            {
              key: "jobs" as const,
              label: t("Jobs"),
              count: jobsTotal,
              icon: Briefcase,
            },
          ].map(({ key, label, count, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => onTabChange(key)}
              className={classNames(
                "-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-3.5 text-sm font-medium transition-colors",
                tab === key
                  ? "border-emerald-400 text-white"
                  : "border-transparent text-white/55 hover:text-white",
              )}
            >
              <Icon aria-hidden="true" className="h-4 w-4" />
              {label}
              <span
                className={classNames(
                  "rounded-full px-1.5 py-0.5 text-[11px]",
                  tab === key
                    ? "bg-emerald-400/20 text-emerald-200"
                    : "bg-white/10 text-white/60",
                )}
              >
                {count}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Category rail under the hero. Kept out of the dark band so the tiles read as
 * shelves a buyer can walk along, not as navigation chrome.
 */
export function MarketplaceCategoryRail({
  categories,
}: {
  categories: DbProductCategory[];
}) {
  const { t } = useLanguage();
  const shelves = categories.slice(0, 7);

  if (shelves.length === 0) return null;

  return (
    <section
      aria-labelledby="marketplace-shelves"
      className="border-b border-border/60 bg-card dark:border-white/5"
    >
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
        <div className="mb-3 flex items-center justify-between">
          <h2
            id="marketplace-shelves"
            className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground"
          >
            {t("Browse by shelf")}
          </h2>
          <Link
            to="/marketplace/products/"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-purple hover:underline"
          >
            {t("All listings")}
            <ArrowRight aria-hidden="true" className="h-3 w-3" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {shelves.map((category) => (
            <Link
              key={category.id}
              to={`/marketplace/category/${category.slug}/`}
              className="group flex items-center gap-2 rounded-xl border border-border/70 bg-background px-3 py-2.5 transition-all hover:-translate-y-0.5 hover:border-brand-purple/40 hover:shadow-sm dark:border-white/10 dark:bg-white/[0.02]"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-brand-purple">
                <ShoppingBag aria-hidden="true" className="h-3.5 w-3.5" />
              </span>
              <span className="truncate text-xs font-medium text-foreground group-hover:text-brand-purple dark:text-primary-foreground">
                {category.name}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
