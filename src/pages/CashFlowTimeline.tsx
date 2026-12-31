/**
 * FRELUX Cash-Flow Timeline (Future Engine 6)
 *
 * Deterministic phased payment schedule for an estimate total,
 * from admin-configured milestone templates. Percentages must
 * sum to exactly 100% - anything else is refused, never
 * silently adjusted.
 *
 * - The schedule is produced ONLY by calculateCashFlow.
 *   This page renders; it never computes payments itself.
 */

import TrackMyBuildLink from "@/components/build-tracker/TrackMyBuildLink";
import { useEffect, useState } from "react";
import MissingFieldsNotice from "@/components/ui/MissingFieldsNotice";
import { useCalculatorFeedback } from "@/hooks/useCalculatorFeedback";
import { missingField } from "@/lib/forms/missing-fields";
import { track } from "@/lib/analytics";
import { getSafeError } from "@/lib/safeError";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";

import {
  fetchCashFlowTemplates,
  fetchCalcRules,
} from "@/lib/estimation/queries";
import {
  calculateCashFlow,
  type CashFlowResult,
} from "@/lib/estimation/cash-flow-engine";
import type { CashFlowTemplate, EstimationCalcRule } from "@/types/estimation";
import AdSlot from "@/components/ui/AdSlot";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import { formatWithSymbol } from "@/lib/international/currency-format";
import { useLanguage } from "@/lib/i18n";


export default function CashFlowTimeline() {
  const { t } = useLanguage();
  // The total is typed in the visitor's display currency. formatCurrency()
  // treated it as naira: it printed ₦ for every market, and with a display FX
  // rate set it converted the typed dollars again ($1,000,000 -> about $650).
  const { symbol: currencySymbol } = useDisplayCurrency();
  const money = (v: number) =>
    formatWithSymbol(v, currencySymbol, { decimals: "auto" });

  const { fieldsRef, resultsRef, missing, handleCalculate, reportMissing } =
    useCalculatorFeedback<HTMLDivElement>();
  const [templates, setTemplates] = useState<CashFlowTemplate[]>([]);
  const [rules, setRules] = useState<EstimationCalcRule[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [templateId, setTemplateId] = useState("");
  const [total, setTotal] = useState("");
  const [startDate, setStartDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [result, setResult] = useState<CashFlowResult | null>(null);

  useEffect(() => {
    fetchCashFlowTemplates({ activeOnly: true }).then(({ data, error }) => {
      if (error)
        setLoadError(
          getSafeError(error, "Failed to load cash-flow templates."),
        );
      else {
        setTemplates(data);
        const def = data.find((t) => t.is_default) ?? data[0];
        if (def) setTemplateId(def.id);
      }
    });
    fetchCalcRules("cash_flow").then(({ data }) => setRules(data));
  }, []);

  const selected = templates.find((t) => t.id === templateId) ?? null;

  const run = () => {
    // Pressing the button on an incomplete form used to do nothing at all: the
    // button was disabled, so the page never said what it was waiting for.
    const gaps = [
      ...(selected ? [] : [missingField("cash-template", "Template")]),
      ...(total.trim() === ""
        ? [missingField("cash-total", "Estimate total")]
        : []),
      ...(startDate ? [] : [missingField("cash-start", "Start date")]),
    ];
    if (gaps.length > 0) {
      setResult(null);
      reportMissing(gaps);
      return;
    }
    if (!selected) return;
    const r = calculateCashFlow({
      total_amount: Number(total),
      start_date: startDate,
      milestones: selected.milestones,
      rules,
      formatAmount: money,
    });
    setResult(r);
    if (r.ok) track("cash_flow_scheduled");
  };

  return (
    <ToolShell route="/cash-flow-timeline" hideDisclaimer>
      <Container>
        <div className="space-y-6">
          {loadError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
              {loadError}
            </div>
          )}

          <div
            ref={fieldsRef}
            className="rounded-lg border border-border bg-card p-4 dark:border-white/5"
          >
            {templates.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No cash-flow templates configured yet. The admin team defines
                payment milestone structures (e.g. mobilization, mid-project,
                completion): FRELUX never publishes guessed payment plans.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="grid gap-1 text-sm font-medium">
                  {t("Template")}
                  <select
                    id="cash-template"
                    aria-label={t("Template")}
                    className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                    value={templateId}
                    onChange={(e) => {
                      setTemplateId(e.target.value);
                      setResult(null);
                    }}
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-sm font-medium">
                  {t("Estimate total (your market currency)")} ({currencySymbol})
                  <input
                    id="cash-total"
                    aria-label={t("Estimate total (your market currency)")}
                    type="number"
                    min="1"
                    className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                    value={total}
                    onChange={(e) => {
                      // A schedule worked from the old total must not stay
                      // on screen (or be shared) beside the new one.
                      setTotal(e.target.value);
                      setResult(null);
                    }}
                    placeholder="e.g. 2500000"
                  />
                </label>
                <label className="grid gap-1 text-sm font-medium">
                  {t("Start date")}
                  <input
                    id="cash-start"
                    aria-label={t("Start date")}
                    type="date"
                    className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setResult(null);
                    }}
                  />
                </label>
                <div className="sm:col-span-3">
                  <MissingFieldsNotice fields={missing} />
                  <button
                    type="button"
                    onClick={() => handleCalculate(run)}
                    className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                  >
                    {t("Generate Schedule")}
                  </button>
                </div>
              </div>
            )}
          </div>

          {result && !result.ok && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
              {result.warnings.map((w, i) => (
                <p key={i} className="text-sm text-muted-foreground">
                  {w}
                </p>
              ))}
            </div>
          )}

          {result?.ok && (
            <div ref={resultsRef} className="space-y-4">
              {result.warnings.map((w, i) => (
                <p
                  key={i}
                  className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-muted-foreground"
                >
                  {w}
                </p>
              ))}
              <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                <p className="text-sm text-muted-foreground">
                  {result.payments.length} payments for{" "}
                  {money(result.total_amount!)} starting {result.start_date}
                </p>
                <p className="mt-1 text-3xl font-bold">
                  {money(result.scheduled_total)} scheduled
                </p>
                <div className="mt-4 space-y-2">
                  {result.payments.map((p, i) => (
                    <div key={i} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">
                          {p.label} · {p.percent}% · {p.date}
                        </span>
                        <span>
                          {money(p.amount)}{" "}
                          <span className="text-xs text-muted-foreground">
                            (cumulative {money(p.cumulative_amount)})
                          </span>
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${p.percent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <details className="rounded-lg border border-border bg-card p-4 text-sm dark:border-white/5">
                <summary className="cursor-pointer font-medium">
                  {t("Calculation breakdown")}
                </summary>
                <ul className="mt-2 space-y-1">
                  {result.steps.map((s, i) => (
                    <li key={i}>
                      <span className="font-medium">{s.label}:</span>{" "}
                      <span className="text-muted-foreground">{s.detail}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          )}
        </div>
        {result?.ok && (
          <div className="mt-6 flex justify-end">
            <ShareEstimateButton
              estimate={{
                kind: "Cash-Flow Timeline",
                summaryLines: [
                  {
                    label: "Contract total",
                    value: money(result.total_amount ?? 0),
                  },
                  {
                    label: "Start date",
                    value: result.start_date ?? "not set",
                  },
                  {
                    label: "Payments",
                    value: result.payments.length + " milestones",
                  },
                ],
                lineItems: result.payments.slice(0, 8).map((pay) => ({
                  description: pay.label,
                  quantity: pay.date,
                  amount: money(pay.amount),
                })),
                totals: [
                  {
                    label: "Scheduled total",
                    value: money(result.scheduled_total),
                    emphasized: true,
                  },
                ],
                notes: result.warnings.slice(0, 3),
                link: "/cash-flow-timeline",
              }}
            />
          </div>
        )}
        <TrackMyBuildLink
          className="mt-8"
          path="/cash-flow-timeline"
        />
        <AdSlot slotKey="calculator_mid" className="mt-8" />
        <AdSlot slotKey="calculator_native" className="mt-8" />
      </Container>
    </ToolShell>
  );
}
