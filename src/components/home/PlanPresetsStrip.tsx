import { Link } from "react-router-dom";
import { ArrowRight, BedDouble, DoorOpen, Layers, Ruler } from "lucide-react";

import { useLanguage } from "@/lib/i18n";
import { buildPlanPresetsBlock } from "@/lib/home/plan-presets-strip";
import { useMarket } from "@/lib/international/market-context";

/**
 * The building plans, on the homepage.
 *
 * A visitor who has just read what a bungalow costs wants to know what it could
 * look like: how many rooms, how much floor, how many storeys. Those are the
 * plan's own measured figures, and every card opens the estimator with that
 * plan already loaded, so the picture and the price are the same building.
 *
 * The block is generated into the prerendered homepage as well, so a crawler
 * reads the same plan names and links. The generated copy and this component
 * read one selection function, which is what keeps them identical.
 */
export default function PlanPresetsStrip() {
  const { t } = useLanguage();
  const { market } = useMarket();
  // The wall a plan is built in is the market's, so the cards follow the market.
  const block = buildPlanPresetsBlock(market?.marketCode ?? "NG");

  if (block.plans.length === 0) return null;

  return (
    <section
      aria-labelledby="home-plan-presets-heading"
      className="border-t border-border/70 bg-muted/20 py-12 dark:border-white/10 dark:bg-white/[0.02]"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              {t("Building plans")}
            </p>
            <h2
              id="home-plan-presets-heading"
              className="mt-2 font-display text-2xl font-bold text-foreground sm:text-3xl"
            >
              {t("Start from a plan, then price it")}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              {t(
                "Each plan is a full room schedule the estimators read directly: open one and the takeoff is already the building you see.",
              )}
            </p>
          </div>
          <Link
            to={block.allPlansHref}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            {t("Every plan on the site")}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>

        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {block.plans.map((plan) => (
            <li
              key={plan.id}
              className="flex flex-col rounded-2xl border border-border/80 bg-background p-5 dark:border-white/10 dark:bg-card"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {t(plan.typeLabel)}
              </p>
              <h3 className="mt-2 font-display text-lg font-bold text-foreground dark:text-primary-foreground">
                {t(plan.name)}
              </h3>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <div className="flex items-center gap-1.5">
                  <Ruler
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-muted-foreground"
                  />
                  <dt className="sr-only">{t("Floor area")}</dt>
                  <dd className="font-semibold tabular-nums">
                    {plan.floorAreaM2.toFixed(1)} m²
                  </dd>
                </div>
                <div className="flex items-center gap-1.5">
                  <DoorOpen
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-muted-foreground"
                  />
                  <dt className="sr-only">{t("Rooms")}</dt>
                  <dd className="font-semibold tabular-nums">
                    {plan.roomCount} {t("rooms")}
                  </dd>
                </div>
                {plan.bedrooms > 0 && (
                  <div className="flex items-center gap-1.5">
                    <BedDouble
                      aria-hidden="true"
                      className="h-3.5 w-3.5 text-muted-foreground"
                    />
                    <dt className="sr-only">{t("Bedrooms")}</dt>
                    <dd className="font-semibold tabular-nums">
                      {plan.bedrooms}{" "}
                      {plan.bedrooms === 1 ? t("bedroom") : t("bedrooms")}
                    </dd>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <Layers
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-muted-foreground"
                  />
                  <dt className="sr-only">{t("Storeys")}</dt>
                  <dd className="font-semibold tabular-nums">
                    {plan.storeys}{" "}
                    {plan.storeys === 1 ? t("storey") : t("storeys")}
                  </dd>
                </div>
              </dl>
              <Link
                to={plan.href}
                className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-purple hover:underline"
              >
                {t("Price this plan")}
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-5 text-sm text-muted-foreground">
          {t("Want to change a room, a wall or a dimension?")}{" "}
          <Link
            to={block.studioHref}
            className="font-semibold text-primary hover:underline"
          >
            {t("Open the Plan Studio")}
          </Link>{" "}
          {t("and edit any plan, or draw one from nothing.")}
        </p>
      </div>
    </section>
  );
}
