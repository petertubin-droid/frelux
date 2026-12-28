import { useEffect, useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import Container from "@/components/ui/Container";
import { formatByCode } from "@/lib/international/currency-format";
import { useLanguage } from "@/lib/i18n";
import { useMarket } from "@/lib/international/market-context";
import { buildBuildingCostTable } from "@/lib/home/building-cost-table";
import type { SampleRateResolver } from "@/lib/home/bungalow-sample";
import { marketSampleResolver } from "@/lib/home/market-sample-rates";

/**
 * What each house class costs in the visitor's market, in the three finish
 * tiers the worked sample uses.
 *
 * The rows are the market's own catalogue houses, measured and costed by the
 * same engines the estimator runs. Every cell is the full project cost, with
 * preliminaries, supervision and contingency, so the 2 Bedroom Bungalow row
 * here prints exactly the tier totals of the worked sample on the same page.
 */
export default function BuildingCostTable() {
  const { t } = useLanguage();
  const { marketCode } = useMarket();
  const [rates, setRates] = useState<SampleRateResolver | null>(null);

  useEffect(() => {
    let alive = true;
    setRates(null);
    marketSampleResolver(marketCode).then((resolver) => {
      if (alive) setRates(() => resolver);
    });
    return () => {
      alive = false;
    };
  }, [marketCode]);

  const table = useMemo(
    () => buildBuildingCostTable(marketCode, rates),
    [marketCode, rates],
  );

  if (table.rows.length === 0) return null;

  const cost = (value: number | null) =>
    value === null ? t("Not priced yet") : formatByCode(value, table.currency);
  const tiers = [
    { key: "economy", label: t("Economy") },
    { key: "standard", label: t("Standard") },
    { key: "luxury", label: t("Luxury") },
  ] as const;

  return (
    <section
      aria-labelledby="building-cost-table-heading"
      className="bg-muted/40 py-14 dark:bg-card/40 sm:py-16"
    >
      <Container>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          {t("2026 cost ranges")}
        </p>
        <h2
          id="building-cost-table-heading"
          className="mt-2 font-display text-2xl font-bold text-foreground sm:text-3xl"
        >
          {t("How much does building cost in")} {table.countryName}?
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          {t(
            "Typical project cost for the houses this market builds, from the same engines the estimator runs.",
          )}
        </p>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
            <caption className="sr-only">
              {t("Building cost by house type in")} {table.countryName}
            </caption>
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="py-2 pr-4 font-semibold">
                  {t("Building type")}
                </th>
                {tiers.map((tier) => (
                  <th
                    key={tier.key}
                    scope="col"
                    className="py-2 pr-4 font-semibold last:pr-0"
                  >
                    {tier.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row) => (
                <tr key={row.key} className="border-b border-border/60">
                  <th scope="row" className="py-3 pr-4 font-medium">
                    {row.pagePath ? (
                      <Link
                        to={row.pagePath}
                        className="text-foreground underline-offset-2 hover:text-primary hover:underline"
                      >
                        {row.label}
                      </Link>
                    ) : (
                      row.label
                    )}
                    {row.floorAreaM2 > 0 && (
                      <span className="block text-xs font-normal text-muted-foreground">
                        {row.floorAreaM2} m² · {row.rooms} {t("rooms")}
                        {row.storeys > 1
                          ? ` · ${row.storeys} ${t("storeys")}`
                          : ""}
                      </span>
                    )}
                    {row.excludes.length > 0 && (
                      <span className="block text-xs font-normal text-amber-700 dark:text-amber-400">
                        {t("Excludes")}: {row.excludes.join(", ")}
                      </span>
                    )}
                  </th>
                  {tiers.map((tier) => (
                    <td
                      key={tier.key}
                      className="py-3 pr-4 tabular-nums last:pr-0"
                    >
                      {cost(row[tier.key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {table.rows.some((row) => row.unavailable) && (
          <p className="mt-3 text-xs text-muted-foreground">
            {t(
              "A class with no figure has no verified price book in this market yet. FRELUX does not borrow another country's prices.",
            )}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
          <p>
            {t(
              "Each figure is the full project cost: materials, labour, preliminaries, supervision and 5% contingency, before land, approvals, external works, the engineer-designed structural frame and any item this market has no recorded price for. The tiers differ by the products they buy: floor tiles, doors, windows, ceiling and paint.",
            )}
          </p>
          <Link
            to="/build-to-roof-estimator"
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
          >
            {t("Price your own building")}
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        </div>
      </Container>
    </section>
  );
}
