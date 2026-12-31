/**
 * Starting a build's tracker: the budget comes from the owner's Frelux
 * estimate, the quote they agreed, or figures they type in.
 */
import { useState } from "react";
import { BUILD_STAGES, type BuildStage } from "@/lib/quote-audit/build-stages";
import type { EstimateBaseline } from "@/lib/quote-audit/estimate-baseline";
import {
  trackerFromBaseline,
  trackerFromBudgets,
  type BuildTracker,
} from "@/lib/build-tracker/build-tracker";
import type { QuoteBudgetHandoff } from "@/lib/build-tracker/tracker-store";
import { readAmount } from "@/lib/build-tracker/read-amount";
import { useLanguage } from "@/lib/i18n";
import { trackStage, trackText } from "@/lib/build-tracker/track-text";

type Basis = "estimate" | "quote" | "manual";

interface Props {
  baseline: EstimateBaseline | null;
  quote: QuoteBudgetHandoff | null;
  currencyCode: string;
  marketCode: string;
  money: (value: number) => string;
  onCreate: (tracker: BuildTracker) => void;
  onCancel?: () => void;
}

export default function NewBuildForm({
  baseline,
  quote,
  currencyCode,
  marketCode,
  money,
  onCreate,
  onCancel,
}: Props) {
  const { t } = useLanguage();
  const tt = (key: string, vars?: Record<string, string | number>) =>
    trackText(t, key, vars);
  const [basis, setBasis] = useState<Basis>(
    quote ? "quote" : baseline ? "estimate" : "manual",
  );
  const [name, setName] = useState(
    quote?.projectName || baseline?.projectName || "",
  );
  const [budgets, setBudgets] = useState<Partial<Record<BuildStage, string>>>(
    {},
  );
  const [contingency, setContingency] = useState("");
  const [error, setError] = useState<string | null>(null);

  const manualTotal = BUILD_STAGES.reduce(
    (sum, stage) => sum + (readAmount(budgets[stage] ?? "") ?? 0),
    0,
  );
  const quoteTotal = quote
    ? Object.values(quote.budgets).reduce((sum, v) => sum + (v ?? 0), 0) +
      quote.unassigned
    : 0;

  const create = () => {
    setError(null);
    if (basis === "estimate" && baseline) {
      onCreate(trackerFromBaseline(baseline, { name }));
      return;
    }
    if (basis === "quote" && quote) {
      onCreate(
        trackerFromBudgets(
          quote.budgets as Partial<Record<BuildStage, number>>,
          {
            name: name || tt("track.default_name"),
            currencyCode: quote.currencyCode,
            marketCode: quote.marketCode,
            source: "quote",
            sourceLabel: quote.label,
            contingency: quote.unassigned,
          },
        ),
      );
      return;
    }
    const numbers: Partial<Record<BuildStage, number>> = {};
    for (const stage of BUILD_STAGES) {
      const value = readAmount(budgets[stage] ?? "");
      if (value && value > 0) numbers[stage] = value;
    }
    const reserve = readAmount(contingency) ?? 0;
    if (manualTotal <= 0 && reserve <= 0) {
      setError(tt("track.new.need_budget"));
      return;
    }
    onCreate(
      trackerFromBudgets(numbers, {
        name: name || tt("track.default_name"),
        currencyCode,
        marketCode,
        source: "manual",
        sourceLabel: "Budget typed in",
        contingency: reserve,
      }),
    );
  };

  const option = (
    value: Basis,
    label: string,
    detail: string,
    disabled = false,
  ) => (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${basis === value ? "border-primary bg-primary/5" : "border-border"} ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
    >
      <input
        type="radio"
        name="budget-basis"
        value={value}
        checked={basis === value}
        disabled={disabled}
        onChange={() => setBasis(value)}
        className="mt-1"
      />
      <span>
        <span className="block font-semibold text-foreground">{label}</span>
        <span className="block text-xs text-muted-foreground">{detail}</span>
      </span>
    </label>
  );

  return (
    <section
      aria-labelledby="new-build"
      className="rounded-xl border border-border bg-card p-5"
    >
      <h2 id="new-build" className="text-lg font-semibold text-foreground">
        {tt("track.new.title")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {tt("track.new.intro")}
      </p>
      <label className="mt-4 block text-xs font-medium text-muted-foreground">
        {tt("track.new.name")}
        <input
          type="text"
          className="input-field mt-1 w-full"
          placeholder={tt("track.new.name_placeholder")}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <fieldset className="mt-4 space-y-2">
        <legend className="text-xs font-medium text-muted-foreground">
          {tt("track.new.basis")}
        </legend>
        {option(
          "estimate",
          tt("track.new.estimate"),
          baseline
            ? tt("track.new.estimate_detail", {
                project: baseline.projectName,
                total: money(baseline.grandTotal),
                n: baseline.stages.length,
              })
            : tt("track.new.no_estimate"),
          !baseline,
        )}
        {option(
          "quote",
          tt("track.new.quote"),
          quote
            ? `${quote.label}: ${money(quoteTotal)}`
            : tt("track.new.no_quote"),
          !quote,
        )}
        {option(
          "manual",
          tt("track.new.manual"),
          tt("track.new.manual_detail"),
        )}
      </fieldset>

      {basis === "manual" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {BUILD_STAGES.map((stage) => (
            <label
              key={stage}
              className="block text-xs font-medium text-muted-foreground"
            >
              {trackStage(t, stage)}
              <input
                type="text"
                inputMode="decimal"
                className="input-field mt-1 w-full"
                placeholder="0"
                value={budgets[stage] ?? ""}
                onChange={(event) =>
                  setBudgets((current) => ({
                    ...current,
                    [stage]: event.target.value,
                  }))
                }
              />
            </label>
          ))}
          <label className="block text-xs font-medium text-muted-foreground">
            {tt("track.new.contingency")}
            <input
              type="text"
              inputMode="decimal"
              className="input-field mt-1 w-full"
              placeholder={tt("track.new.contingency_placeholder")}
              value={contingency}
              onChange={(event) => setContingency(event.target.value)}
            />
          </label>
          <p className="self-end text-sm font-semibold text-foreground">
            {tt("track.new.budget_total", {
              total: money(manualTotal + (readAmount(contingency) ?? 0)),
            })}
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={create}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          {tt("track.new.start")}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted"
          >
            {tt("track.cancel")}
          </button>
        )}
      </div>
    </section>
  );
}
