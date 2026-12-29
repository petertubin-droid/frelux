/**
 * Precision cost and quantity ledger for the drawing, priced from the
 * Build-to-Roof engine. Moved out of src/pages/PlanStudio.tsx.
 */
import { formatMoney } from "@/lib/currency/engine";
import { areaReadout } from "@/components/plans/studio/studio-helpers";
import { Link } from "react-router-dom";
import { ArrowRight, Calculator, Info } from "lucide-react";
import { type PlanCost } from "@/lib/plans/plan-costing";
import { type PresetDocument } from "@/lib/plans/preset-document";
import { type ResolvedMarketContext } from "@/types/international";

export interface LiveCostSectionProps {
  cost: PlanCost | null;
  error?: string | null;
  document: PresetDocument;
  market: ResolvedMarketContext;
  marketCode: string;
}

export function LiveCostSection({
  cost,
  error = null,
  document,
  market,
  marketCode,
}: LiveCostSectionProps) {
  return (
    <section
      id="studio-cost"
      data-tutorial="cost"
      aria-label="Live cost of the drawing"
      className="rounded-lg border border-border bg-card p-3.5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/70 pb-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
          Live cost
        </h2>
        <span
          className={`inline-flex items-center gap-1 text-[11px] font-medium ${
            cost && !cost.priced
              ? "text-amber-300"
              : "text-blue-400"
          }`}
        >
          {cost && !cost.priced ? (
            <Info className="h-3 w-3 shrink-0" aria-hidden />
          ) : (
            <Calculator className="h-3 w-3 shrink-0" aria-hidden />
          )}
          {cost && !cost.priced
            ? `Measured · not priced in ${market?.countryName ?? marketCode}`
            : `Build-to-Roof · ${market?.currencyCode ?? "NGN"}`}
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
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            {cost.priced
              ? cost.floorAreaM2 === 0 && cost.grossWallAreaM2 > 0
                ? "Estimated standalone wall works, updated as you draw."
                : "Estimated total, foundation to roof, updated as you draw."
              : "Reference prices cover Nigeria only, so no other country prices are shown in your currency. Enter local prices in the estimator to cost the measured quantities."}
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border/80 bg-border/80 text-xs">
            {[
              ["Floor area", areaReadout(cost.floorAreaM2)],
              ["Gross wall", areaReadout(cost.grossWallAreaM2)],
              ["Net wall", areaReadout(cost.netWallAreaM2)],
              [
                "Blocks",
                cost.blocks === null
                  ? "N/A"
                  : `${cost.blocks.toLocaleString("en-GB")} pcs`,
              ],
            ].map(([label, value]) => (
              <div key={label} className="bg-background px-2.5 py-2">
                <dt className="text-[10px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                  {label}
                </dt>
                <dd className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-2.5 text-[11px] leading-relaxed text-muted-foreground tabular-nums">
            {cost.storeys > 1 ? `${cost.storeys} storeys · ` : ""}
            {cost.blocks !== null
              ? `${cost.blocks.toLocaleString("en-GB")} blocks across ${cost.blockLines.length} ${cost.blockLines.length === 1 ? "line" : "lines"} · `
              : ""}
            Openings deduct {areaReadout(cost.openingsAreaM2)} from gross wall.
          </p>
          {cost.bayWorks && (
            <div
              className="mt-2.5 rounded-md border border-border/80 bg-background px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground"
              data-testid="studio-cost-bay-works"
            >
              <p className="font-medium text-foreground">
                Bay and bow windows ({cost.bayWorks.bays})
                {cost.priced
                  ? ` · ${formatMoney(cost.bayWorks.grandTotal, market?.currencyCode ?? "NGN", { decimals: 0 })} in the total`
                  : " · measured, not priced"}
              </p>
              {cost.priced && (
                <ul className="mt-1 space-y-0.5 tabular-nums">
                  {(
                    [
                      ["low_wall", "Low wall under the glass"],
                      ["foundation", "Foundation under the low wall"],
                      ["roof", "Bay roof"],
                      ["cantilever", "Cantilevered upper floor (engineer to design)"],
                    ] as const
                  )
                    .filter(([key]) => cost.bayWorks!.byElement[key] > 0)
                    .map(([key, label]) => (
                      <li key={key} className="flex justify-between gap-2">
                        <span>{label}</span>
                        <span>
                          {formatMoney(cost.bayWorks!.byElement[key], market?.currencyCode ?? "NGN", { decimals: 0 })}
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          )}
          {cost.priced && cost.stageBreakdown && cost.stageBreakdown.length > 0 && (
            <details
              data-testid="studio-cost-breakdown"
              className="mt-2.5 rounded-md border border-border/80 bg-background px-2.5 py-2 text-[11px]"
            >
              <summary className="cursor-pointer font-semibold text-foreground">
                Cost breakdown ({cost.stageBreakdown.length} stages)
              </summary>
              <ul className="mt-1.5 space-y-1 tabular-nums text-muted-foreground">
                {cost.stageBreakdown.map((stage) => (
                  <li key={stage.stage} className="flex justify-between gap-2">
                    <span>{stage.label}</span>
                    <span className="font-medium text-foreground">
                      {formatMoney(stage.total, market?.currencyCode ?? "NGN", {
                        decimals: 0,
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {!cost.priced && (
            <Link
              to="/build-to-roof-estimator"
              className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              Enter local prices in the Build-to-Roof estimator
              <ArrowRight className="h-3 w-3" aria-hidden />
            </Link>
          )}
        </>
      ) : (
        <p
          role={error ? "alert" : undefined}
          className={`mt-2.5 text-xs leading-relaxed ${error ? "text-amber-300" : "text-muted-foreground"}`}
        >
          {error
            ? `Could not price this drawing: ${error}`
            : document.rooms.length === 0 && (document.partitions?.length ?? 0) === 0
              ? "Add a room or draw a wall and the quantities and cost appear here."
              : "The engine could not measure this drawing. Check the issues list for a room or opening it refuses."}
        </p>
      )}
    </section>
  );
}
