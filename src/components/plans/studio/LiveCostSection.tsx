/**
 * What the drawing costs, from the engine that prices a building. Moved out of src/pages/PlanStudio.tsx.
 */
import { formatMoney } from "@/lib/currency/engine";
import { areaReadout } from "@/components/plans/studio/studio-helpers";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { type PlanCost } from "@/lib/plans/plan-costing";
import { type PresetDocument } from "@/lib/plans/preset-document";
import { type ResolvedMarketContext } from "@/types/international";

export interface LiveCostSectionProps {
  cost: PlanCost | null;
  document: PresetDocument;
  market: ResolvedMarketContext;
  marketCode: string;
}

export function LiveCostSection({
  cost,
  document,
  market,
  marketCode,
}: LiveCostSectionProps) {
  return (
    <section
      id="studio-cost"
      data-tutorial="cost"
      aria-label="Live cost of the drawing"
      className="relative overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/10 via-card to-card p-4 shadow-sm"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-primary/15 blur-3xl"
      />
      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Live cost
          </h2>
          <span
            className={
              cost && !cost.priced
                ? "rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300"
                : "rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary"
            }
          >
            {cost && !cost.priced
              ? `Measured · not priced in ${market?.countryName ?? marketCode}`
              : `Build-to-Roof engine · ${market?.currencyCode ?? "NGN"}`}
          </span>
        </div>

        {cost ? (
          <>
            <p
              className="mt-3 font-display text-3xl font-bold tabular-nums tracking-tight text-foreground"
              aria-live="polite"
              data-testid="studio-cost-total"
            >
              {cost.priced && cost.grandTotal !== null
                ? formatMoney(cost.grandTotal, market?.currencyCode ?? "NGN", {
                    decimals: 0,
                  })
                : "Not priced"}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {cost.priced
                ? "Estimated total, foundation to roof, updated as you draw."
                : "The studio's reference prices cover Nigeria only, so it shows no other country's prices in your currency. The quantities below are measured from your drawing; enter local prices in the estimator to cost them."}
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              {[
                ["Floor area", areaReadout(cost.floorAreaM2)],
                ["Gross wall", areaReadout(cost.grossWallAreaM2)],
                ["Net wall", areaReadout(cost.netWallAreaM2)],
                [
                  "Blocks",
                  cost.blocks === null
                    ? "—"
                    : `${cost.blocks.toLocaleString("en-GB")} pcs`,
                ],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-lg border border-border/60 bg-background/70 px-2.5 py-2"
                >
                  <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {label}
                  </dt>
                  <dd className="font-semibold tabular-nums text-foreground">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-[11px] text-muted-foreground">
              {cost.storeys > 1 ? `${cost.storeys} storeys, ` : ""}
              {cost.blocks !== null
                ? `${cost.blocks.toLocaleString("en-GB")} blocks across ${cost.blockLines.length} block ${cost.blockLines.length === 1 ? "line" : "lines"} (masonry build); `
                : ""}
              the openings take {areaReadout(cost.openingsAreaM2)} out of the
              walls.
            </p>
            {!cost.priced && (
              <Link
                to="/build-to-roof-estimator"
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                Enter local prices in the Build-to-Roof estimator
                <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            )}
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            {document.rooms.length === 0
              ? "Add a room and the quantities and cost appear here."
              : "The engine could not measure this drawing. Check the issues list for a room or opening it refuses."}
          </p>
        )}
      </div>
    </section>
  );
}
