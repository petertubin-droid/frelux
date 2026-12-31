/**
 * After an estimate: the two things a homeowner does next. Check what a
 * contractor quotes against it, and track what is actually paid out against it.
 */
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Wallet } from "lucide-react";
import {
  saveBaseline,
  type EstimateBaseline,
} from "@/lib/quote-audit/estimate-baseline";

interface Props {
  /** Built when a button is pressed, so it always carries the latest figures. */
  getBaseline: () => EstimateBaseline | null;
  className?: string;
  compact?: boolean;
}

export default function AuditTrackNextSteps({
  getBaseline,
  className = "",
  compact = false,
}: Props) {
  const navigate = useNavigate();
  const go = (to: string) => {
    const baseline = getBaseline();
    if (baseline) saveBaseline(baseline);
    navigate(baseline ? `${to}?from=estimate` : to);
  };
  return (
    <section
      aria-label="Protect your money"
      className={`rounded-xl border border-border bg-card p-4 ${className}`}
    >
      {!compact && (
        <>
          <h3 className="text-sm font-semibold text-foreground">
            Protect your money
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Use this estimate to check a contractor's quote before you agree,
            then to track what you pay as the build goes up.
          </p>
        </>
      )}
      <div className={`${compact ? "" : "mt-3"} grid gap-2 sm:grid-cols-2`}>
        <button
          type="button"
          onClick={() => go("/quote-check")}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
        >
          <ShieldCheck className="h-3.5 w-3.5" /> Check a contractor's quote
        </button>
        <button
          type="button"
          onClick={() => go("/track-my-build")}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          <Wallet className="h-3.5 w-3.5" /> Track my build spending
        </button>
      </div>
    </section>
  );
}
