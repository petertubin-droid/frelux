import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import Container from "@/components/ui/Container";
import { formatByCode } from "@/lib/international/currency-format";
import { useLanguage } from "@/lib/i18n";
import { useMarket } from "@/lib/international/market-context";
import { buildPriceStrip } from "@/lib/home/price-index-strip";

/**
 * Six headline material prices for the visitor's own market.
 *
 * A Nigerian visitor reads naira for a 50 kg bag of cement; a British visitor
 * reads pounds for the bag their merchant sells. The prices come from the
 * production catalogue the price index publishes, and each card carries the
 * date its price was verified, because a material price without a date is a
 * claim rather than a price.
 *
 * The strip is built from the bundled catalogue, which is what the prerendered
 * HTML carries. When the live index answers for the market the page replaces
 * those figures with the newer verified rows, so a visitor sees today's price
 * where the index has one.
 */
export default function PriceIndexStrip() {
  const { t } = useLanguage();
  const { marketCode } = useMarket();

  const strip = useMemo(() => buildPriceStrip(marketCode), [marketCode]);

  if (strip.materials.length === 0) return null;

  return (
    <section
      aria-labelledby="home-price-index-heading"
      className="border-y border-border bg-card py-12 dark:bg-background sm:py-14"
    >
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              {t("From our price index")}
            </p>
            <h2
              id="home-price-index-heading"
              className="mt-2 font-display text-2xl font-bold text-foreground sm:text-3xl"
            >
              {t("Current building material prices in")} {strip.countryName}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("Verified retail prices, each with the date it was checked.")}{" "}
              {strip.bookVersion}
            </p>
          </div>
          <Link
            to={`/material-price-index?market=${strip.market}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            {t("Full price list by city")}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>

        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4">
          {strip.materials.map((material) => (
            <li
              key={material.slug}
              className="rounded-xl border border-border bg-background p-3 dark:bg-card"
            >
              <p className="text-xs font-medium text-muted-foreground">
                {material.label}
              </p>
              <p className="mt-1 font-display text-lg font-bold text-foreground">
                {formatByCode(material.price, material.currency)}
              </p>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                {material.unit}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {t("Verified")} {material.verifiedAt}
              </p>
            </li>
          ))}
        </ul>

        {strip.missing.length > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            {t("Not yet priced in this market")}: {strip.missing.join(", ")}.
          </p>
        )}
      </Container>
    </section>
  );
}
