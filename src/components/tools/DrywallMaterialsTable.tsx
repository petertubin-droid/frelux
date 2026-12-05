import { useEffect, useMemo, useState } from "react";
import { PackageSearch } from "lucide-react";
import { useMarket } from "@/lib/international/market-context";
import { marketSampleResolver } from "@/lib/home/market-sample-rates";
import type { SampleRateResolver } from "@/lib/home/bungalow-sample";
import {
  DRYWALL_SKU_ROLES,
  buildDrywallSkuLines,
  drywallSkuNote,
  summariseDrywallSku,
  type DrywallSkuLine,
  type DrywallSkuLookup,
} from "@/lib/estimation/drywall-sku";
import type { DrywallCalculationResult } from "@/lib/estimation/drywall-standalone-engine";
import { formatByCode } from "@/lib/international/currency-format";

/**
 * The drywall order, in the packs the visitor's own market sells.
 *
 * One takeoff, one table, every country: the quantities are the same physics,
 * and only the pack and the currency change. A line with no recorded price in
 * that market says "Rate pending" and stays out of the total, so a part-priced
 * order never reads as a complete one and never shows a fake zero.
 */
export default function DrywallMaterialsTable({
  result,
}: {
  result: DrywallCalculationResult;
}) {
  const { marketCode } = useMarket();
  const [resolver, setResolver] = useState<SampleRateResolver | null>(null);

  useEffect(() => {
    let alive = true;
    setResolver(null);
    marketSampleResolver(marketCode).then((next) => {
      if (alive) setResolver(() => next);
    });
    return () => {
      alive = false;
    };
  }, [marketCode]);

  const summary = useMemo(() => {
    const lookup: DrywallSkuLookup | undefined = resolver
      ? (role) => {
          const rate = resolver(`role:${role}`);
          return rate ? { price: rate.p, currency: rate.c } : null;
        }
      : undefined;
    return summariseDrywallSku(
      buildDrywallSkuLines(result, marketCode, lookup),
    );
  }, [result, marketCode, resolver]);

  if (summary.lines.length === 0) return null;

  const money = (value: number, currency: string) => {
    try {
      return formatByCode(value, currency);
    } catch {
      return `${currency} ${value.toFixed(2)}`;
    }
  };

  const lineValue = (line: DrywallSkuLine) => {
    if (line.lineTotal === null) return "Rate pending";
    return money(line.lineTotal, line.currency ?? summary.currency ?? "");
  };

  return (
    <div className="mt-6 rounded-xl border border-border bg-card p-4">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-primary/10 p-2 text-primary">
          <PackageSearch className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Materials to buy in {marketCode}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            The same takeoff in this market&apos;s own packs and currency.
          </p>
        </div>
      </div>

      <div className="mt-4 divide-y divide-border">
        {summary.lines.map((line) => (
          <div
            key={line.key}
            className="flex min-w-0 items-start justify-between gap-4 py-2.5"
          >
            <div className="min-w-0">
              <div className="text-sm text-foreground [overflow-wrap:anywhere]">
                {line.label}
              </div>
              <div className="text-xs text-muted-foreground">
                {line.baseQuantity} {line.baseUnit}
                {line.price !== null && line.currency
                  ? ` at ${money(line.price, line.currency)} per ${line.packLabel}`
                  : ""}
              </div>
            </div>
            <span
              className={
                line.status === "pending"
                  ? "shrink-0 text-right text-xs font-medium text-amber-700 dark:text-amber-400"
                  : "shrink-0 text-right text-sm font-semibold text-foreground"
              }
            >
              {lineValue(line)}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-start justify-between gap-4 border-t border-border pt-3">
        <span className="text-sm font-semibold text-foreground">
          {summary.pending.length === 0 ? "Order total" : "Priced lines total"}
        </span>
        <span className="text-sm font-bold text-foreground">
          {summary.pricedTotal === null
            ? "Rate pending"
            : money(summary.pricedTotal, summary.currency ?? "")}
        </span>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {drywallSkuNote(summary)}
      </p>
    </div>
  );
}
