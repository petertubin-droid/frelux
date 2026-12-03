import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  Camera,
  MessageSquareText,
  LineChart,
} from "lucide-react";
import Container from "@/components/ui/Container";
import { useLanguage } from "@/lib/i18n";
import { CONSTRUCTION_TOOLS, findTool } from "@/config/construction-tools";
import { FLAGSHIP_CARDS, type FlagshipCard } from "@/config/home-showcase";
import { BUILDING_TYPES } from "@/lib/estimation/building-types";
import { MARKET_COUNTRY_CODES } from "@/lib/settings/country-catalog";

const CARD_ICONS: Record<FlagshipCard["id"], typeof Building2> = {
  building: Building2,
  photo: Camera,
  smart: MessageSquareText,
  prices: LineChart,
};

const CARD_ACCENTS: Record<FlagshipCard["id"], string> = {
  building: "text-brand-purple bg-primary/10",
  photo: "text-accent-cyan bg-accent-cyan/10",
  smart: "text-accent-green bg-accent-green/10",
  prices: "text-accent-orange bg-accent-orange/10",
};

/** Building templates the estimator ships with, excluding the "custom" slot. */
export const PRESET_BUILDING_TYPE_COUNT = BUILDING_TYPES.filter(
  (t) => t.id !== "custom",
).length;
export const MARKET_COUNT = MARKET_COUNTRY_CODES.size;
export const TOOL_COUNT = CONSTRUCTION_TOOLS.length;

/**
 * The first band under the hero: the four workflows that set FRELUX apart
 * from a single-trade calculator. Every figure on it is read from a registry,
 * so the copy cannot drift from what the estimator actually ships.
 */
export default function FlagshipToolsSection() {
  const { t } = useLanguage();

  return (
    <section
      aria-labelledby="flagship-tools-heading"
      className="relative -mt-12 pb-16 pt-4 sm:pb-20"
      style={{ zIndex: 1 }}
    >
      <Container>
        <div className="mb-8 text-center">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-purple dark:text-brand-purple-lighter">
            {t("Flagship & AI tools")}
          </p>
          <h2
            id="flagship-tools-heading"
            className="mt-2 font-display text-2xl font-bold text-foreground sm:text-3xl dark:text-primary-foreground"
          >
            {t("Estimate the whole building, not just the walls")}
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">
            {t(
              "Whole-building costing, AI estimating from photos and plain English, and live market prices, backed by",
            )}{" "}
            {TOOL_COUNT} {t("tools across")} {MARKET_COUNT} {t("markets.")}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {FLAGSHIP_CARDS.map((card) => {
            const Icon = CARD_ICONS[card.id];
            const links = card.links
              .map((l) => ({ ...l, tool: findTool(l.slug) }))
              .filter(
                (l): l is typeof l & { tool: NonNullable<typeof l.tool> } =>
                  Boolean(l.tool),
              );
            if (links.length === 0) return null;
            const [primary, ...secondary] = links;
            return (
              <article
                key={card.id}
                data-testid={`flagship-${card.id}`}
                className="group relative flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card p-6 shadow-sm transition-all duration-300 hover:border-brand-purple/30 hover:shadow-premium dark:border-white/5"
              >
                <span
                  className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${CARD_ACCENTS[card.id]}`}
                >
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-display text-base font-bold text-foreground dark:text-primary-foreground">
                  {t(card.title)}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {t(card.description)}
                </p>
                {card.id === "building" && (
                  <p className="mt-3 inline-flex w-fit rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-brand-purple dark:text-brand-purple-lighter">
                    {PRESET_BUILDING_TYPE_COUNT} {t("building types")} ·{" "}
                    {MARKET_COUNT} {t("markets")}
                  </p>
                )}
                <Link
                  to={primary.tool.to}
                  className="mt-4 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-brand-purple transition-all group-hover:gap-2.5 dark:text-brand-purple-lighter"
                >
                  {t(primary.label ?? primary.tool.title)}
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
                {secondary.map((l) => (
                  <Link
                    key={l.slug}
                    to={l.tool.to}
                    className="mt-1 inline-flex min-h-8 items-center text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-brand-purple hover:underline dark:hover:text-brand-purple-lighter"
                  >
                    {t(l.label ?? l.tool.title)}
                  </Link>
                ))}
              </article>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
