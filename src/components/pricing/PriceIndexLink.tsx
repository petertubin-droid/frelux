import { Link } from "react-router-dom";
import { ArrowRight, TableProperties } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

/**
 * Points the price pages at the page that actually lists the prices.
 *
 * /prices and /material-prices are the two URLs people reach when they are
 * looking for what a material costs, and both are shells: the price book loads
 * after hydration, so the HTML a crawler receives holds no figure and no table.
 * /material-price-index is prerendered with a real table for every market, and
 * neither page linked to it. The one page with the answer had no link from the
 * pages asking the question.
 *
 * The block is deliberately outside the data-loading branch, so it is in the
 * static HTML even when the price book never arrives.
 */
export default function PriceIndexLink({
  hideSelfLink = false,
}: {
  /** On /prices itself, do not offer a link back to /prices. */
  hideSelfLink?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <section
      aria-labelledby="price-index-link-heading"
      className="mx-auto mt-8 max-w-5xl px-4 sm:px-6"
      data-testid="price-index-link"
    >
      <div className="rounded-2xl border border-border/80 bg-card p-5 dark:border-white/10">
        <h2
          id="price-index-link-heading"
          className="flex items-center gap-2 font-display text-base font-bold text-foreground dark:text-primary-foreground"
        >
          <TableProperties
            aria-hidden="true"
            className="h-4 w-4 text-brand-purple"
          />
          {t("Material price index")}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {t(
            "Every material in the price book, listed with its unit, its price, its currency and the date it was verified, one page per market.",
          )}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link
            to="/material-price-index"
            className="inline-flex items-center gap-1.5 rounded-full bg-brand-purple px-4 py-2 text-sm font-semibold text-white hover:bg-brand-purple/90"
          >
            {t("Open the price index")}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
          {!hideSelfLink && (
            <Link
              to="/prices"
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted dark:border-white/10 dark:text-primary-foreground"
            >
              {t("Prices by market")}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
