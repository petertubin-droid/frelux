/**
 * Which estimate the quote or the build is judged against. With none, the
 * check still runs against the market price book, and the card says how to
 * get an estimate in a couple of minutes.
 */
import { Link } from "react-router-dom";
import { Calculator, X } from "lucide-react";
import type { EstimateBaseline } from "@/lib/quote-audit/estimate-baseline";

const SOURCE_WORDS: Record<EstimateBaseline["source"], string> = {
  "build-to-roof": "Build-to-Roof estimate",
  "plan-studio": "Plan Studio drawing",
  manual: "estimate",
};

export const baselineLabel = (baseline: EstimateBaseline) =>
  `${baseline.projectName}, ${SOURCE_WORDS[baseline.source]} of ${baseline.createdAt.slice(0, 10)}`;

interface Props {
  baseline: EstimateBaseline | null;
  money: (value: number) => string;
  onClear: () => void;
  /** The market the page is on, to say when the estimate is for another. */
  marketCode: string;
  emptyText: string;
}

export default function EstimateBaselineCard({
  baseline,
  money,
  onClear,
  marketCode,
  emptyText,
}: Props) {
  if (!baseline)
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/30 p-4 text-sm">
        <p className="font-semibold text-foreground">
          No Frelux estimate attached
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{emptyText}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            to="/build-to-roof-estimator"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
          >
            <Calculator className="h-3.5 w-3.5" /> Get a Build-to-Roof estimate
          </Link>
          <Link
            to="/plan-studio"
            className="inline-flex items-center rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
          >
            Draw it in Plan Studio
          </Link>
        </div>
      </div>
    );
  const otherMarket = baseline.marketCode !== marketCode.toUpperCase();
  return (
    <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">
            Compared with your estimate
          </p>
          <p className="font-semibold text-foreground">
            {baselineLabel(baseline)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {money(baseline.grandTotal)}
            {baseline.floorAreaM2
              ? ` for ${Math.round(baseline.floorAreaM2)} m²`
              : ""}
            {baseline.stages.length ? `, ${baseline.stages.length} stages` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          aria-label="Remove the estimate"
          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      {otherMarket && (
        <p
          role="note"
          className="mt-2 text-xs text-amber-700 dark:text-amber-300"
        >
          This estimate was priced for market {baseline.marketCode} in{" "}
          {baseline.currencyCode}. Compare it only with a quote in the same
          currency.
        </p>
      )}
    </div>
  );
}
