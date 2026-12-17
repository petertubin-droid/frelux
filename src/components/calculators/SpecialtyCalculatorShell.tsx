import CalculatorGuideBlock, { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";
/**
 * Shared layout for the specialty takeoff calculators.
 *
 * One shell renders the working, the shopping list, the money and the honesty
 * notices, so four tools cannot drift into four different ideas of what a total
 * means. A line without a configured price shows an entry box for the buyer's
 * own supplier price rather than a zero or a guess.
 */

import { useId, useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Calculator, Info, Printer } from "lucide-react";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import AdSlot from "@/components/ui/AdSlot";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import MarketScopeNotice from "@/components/MarketScopeNotice";
import MeasurementTip from "@/components/ui/MeasurementTip";
import MissingFieldsNotice from "@/components/ui/MissingFieldsNotice";
import { useCalculatorFeedback } from "@/hooks/useCalculatorFeedback";
import PriceFreshnessNotice from "@/components/prices/PriceFreshnessNotice";
import {
  useMarket,
  useQuoteCurrencyCode,
} from "@/lib/international/market-context";
import { currencySymbolOrCode } from "@/lib/international/currency-format";
import { useEngineAccess } from "@/lib/use-engine-access";
import { EnginePreviewLock } from "@/components/premium/EnginePreviewLock";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import { formatCurrency } from "@/lib/utils";
import { printQuote } from "@/lib/estimation/quote-export";
import {
  totalWithTransportation,
  transportationRow,
} from "@/lib/estimation/transportation";
import { useTransportation } from "@/hooks/useTransportation";
import TransportationField from "@/components/calculators/TransportationField";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import type { PriceBookSummary } from "@/lib/prices/freshness";
import type { SpecialtyResult } from "@/lib/estimation/specialty";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import EstimateAccuracyFeedback from "@/components/calculators/EstimateAccuracyFeedback";
import {
  methodologyText,
  type MethodologyKey,
} from "@/lib/calculatorMethodology";

export interface SpecialtyCrossLink {
  label: string;
  to: string;
  description: string;
}

export interface SpecialtyCalculatorShellProps {
  calculatorType: string;
  /** Canonical route, used for the breadcrumb trail and structured data. */
  routePath: string;
  /** What this tool deliberately does not cover, shown at the foot of the page. */
  limitations: string[];
  inputs: ReactNode;
  notes?: ReactNode;
  result: SpecialtyResult | null;
  onRun: () => void;
  running?: boolean;
  priceOverrides: Record<string, string>;
  onPriceOverride: (slug: string, value: string) => void;
  bookSummary?: PriceBookSummary | null;
  crossLinks: SpecialtyCrossLink[];
  proCallout?: { title: string; body: string; cta: string; to: string };
  quoteTitle: string;
  quoteFooter: string;
  /** Restores the page's own inputs. Loaded catalogues are left intact. */
  onReset?: () => void;
  /** Registry key for the "how this is calculated" note. */
  methodology?: MethodologyKey;
  /**
   * Tool specific actions that belong next to printing: saving the estimate,
   * sending it to the document studio. Living here rather than in each page
   * keeps one place where the buttons of a result live.
   */
  extraActions?: ReactNode;
  /** Extra panels below the result, such as products matched to the takeoff. */
  afterResults?: ReactNode;
  /** Comprehensive AdSense and educational guide block. */
  guide?: CalculatorGuide;
}

function fmt(v: number | null, symbol: string): string {
  if (v === null) return "Not priced";
  return formatCurrency(v, symbol);
}

export function SpecialtyCalculatorShell({
  calculatorType,
  routePath,
  limitations,
  inputs,
  notes,
  result,
  onRun,
  running = false,
  priceOverrides,
  onPriceOverride,
  bookSummary,
  crossLinks,
  onReset,
  proCallout,
  quoteTitle,
  quoteFooter,
  methodology,
  extraActions,
  afterResults,
  guide,
}: SpecialtyCalculatorShellProps) {
  const { market, marketCode } = useMarket();
  const quoteCurrencyCode = useQuoteCurrencyCode();
  const access = useEngineAccess(routePath);
  const visibleLines =
    result && access.limited
      ? result.lines.slice(0, access.visibleLines)
      : (result?.lines ?? []);
  const hiddenLines = access.limited
    ? access.hiddenLines(result?.lines.length ?? 0)
    : 0;
  const { symbol: displaySymbol } = useDisplayCurrency();
  const symbol =
    market?.currencySymbol ||
    displaySymbol ||
    currencySymbolOrCode(market?.currencyCode ?? "");
  const currencyCode = quoteCurrencyCode;
  // The curated cross links these calculators offer are the related row; handing
  // them to the shell keeps one row of links instead of a grid above the shell's
  // own list saying the same thing twice.
  const related = useMemo(
    () =>
      crossLinks.map((link) => ({
        label: link.label,
        path: link.to,
        description: link.description,
      })),
    [crossLinks],
  );
  const transportation = useTransportation(`specialty:${calculatorType}`);
  const totalsId = useId();
  const { fieldsRef, resultsRef, missing, handleCalculate } =
    useCalculatorFeedback();

  const exportQuote = () => {
    if (!result?.ok) return;
    if (!access.canExport) return;
    printQuote(
      {
        title: quoteTitle,
        subtitle: `Generated ${new Date().toLocaleDateString()} · ${result.lines.length} line item(s)`,
        metaRows: result.steps.map(
          (s) => [s.label, s.detail] as [string, string],
        ),
        lines: result.lines.map((l) => ({
          label: l.label,
          quantity:
            l.quantity === null ? "(missing)" : l.quantity.toLocaleString(),
          unit: l.unit,
          unit_price:
            l.unit_price === null
              ? "unpriced"
              : formatCurrency(l.unit_price, symbol),
          line_total:
            l.line_total === null
              ? "Not priced"
              : formatCurrency(l.line_total, symbol),
          detail: l.detail,
        })),
        totals: [
          {
            label: "Material subtotal",
            value:
              result.material_subtotal === null
                ? "(some items unpriced)"
                : formatCurrency(result.material_subtotal, symbol),
          },
          {
            label: "Priced so far",
            value: formatCurrency(result.priced_subtotal, symbol),
          },
          ...(transportationRow(transportation.choice, (v) =>
            formatCurrency(v, symbol),
          )
            ? [
                {
                  label: "Transportation",
                  value: transportationRow(transportation.choice, (v) =>
                    formatCurrency(v, symbol),
                  )!.value,
                },
              ]
            : []),
          { label: `Tax (${currencyCode})`, value: "Not determined" },
          ...(transportation.choice.enabled &&
          transportation.choice.amount > 0 &&
          result.priced_subtotal !== null
            ? [
                {
                  label: "Priced so far (incl. transportation)",
                  value: formatCurrency(
                    totalWithTransportation(
                      result.priced_subtotal,
                      transportation.choice,
                    ),
                    symbol,
                  ),
                  strong: true,
                },
              ]
            : []),
        ],
        warnings: result.warnings,
        footer: quoteFooter,
        transportation: transportation.choice,
        grandTotal: result.priced_subtotal ?? undefined,
        currencySymbol: symbol,
      },
      `frelux-${calculatorType.replace(/_/g, "-")}-estimate.html`,
    );
  };

  return (
    <ToolShell
      route={routePath}
      methodologyLink={Boolean(methodology && result?.ok)}
      showAccuracyFeedback={false}
      relatedLinks={related}
    >
      <Container className="pb-16 pt-6">
        <div className="mb-6">
          <MarketScopeNotice />
        </div>

        {marketCode !== "NG" && (
          <div
            className="mb-6 rounded-lg border bg-muted/40 p-4 text-sm"
            data-testid="market-price-provenance"
          >
            <p className="font-semibold">
              Prices from the {marketCode} price book ({symbol})
            </p>
            <p className="mt-1 text-muted-foreground">
              Only prices recorded for this market are used. A material priced
              from another market's reference book is shown as unpriced so you
              can enter your own supplier figure, rather than presenting a
              converted number as a local price.
            </p>
          </div>
        )}

        <div className="mb-6">
          <MeasurementTip what="measurement type and units" />
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_minmax(0,1.15fr)]">
          {/* Inputs */}
          <section
            aria-labelledby={`${calculatorType}-inputs`}
            className="rounded-xl border bg-card p-5 sm:p-6"
          >
            <div className="mb-4 flex items-center gap-2">
              <Calculator className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2 id={`${calculatorType}-inputs`} className="font-semibold">
                Your measurements
              </h2>
            </div>
            <div ref={fieldsRef} className="space-y-4">
              {inputs}
            </div>

            <button
              type="button"
              onClick={() => handleCalculate(onRun)}
              disabled={running}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50 sm:w-auto"
            >
              Calculate materials
            </button>

            {notes ? (
              <div className="mt-5 text-xs text-muted-foreground">{notes}</div>
            ) : null}
          </section>

          {/* Results */}
          <section ref={resultsRef} aria-label="Results" className="space-y-4">
            <MissingFieldsNotice fields={missing} />
            {result && !result.ok && result.errors.length > 0 ? (
              <div
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/5 p-4"
              >
                <p className="text-sm font-medium">Cannot calculate yet</p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {result.errors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {!result ? (
              <div className="rounded-xl border border-dashed bg-card p-6 text-sm text-muted-foreground">
                Enter your measurements and calculate to see the shopping list.
                Every quantity below will show the rule that produced it.
              </div>
            ) : null}

            {methodology && result?.ok ? (
              <HowCalculatedSection
                methodologyText={methodologyText(methodology)}
              />
            ) : null}

            {result?.ok ? (
              <div className="space-y-4">
                <div className="rounded-xl border bg-card p-5">
                  <h2 className="font-semibold">Shopping list</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Quantities are rounded up to what you actually buy. Money
                    appears only where a price is known or you enter one.
                  </p>

                  <div className="-mx-5 mt-4 overflow-x-auto px-5">
                    <table className="w-full min-w-[34rem] text-sm">
                      <caption className="sr-only">
                        Material quantities and prices
                      </caption>
                      <thead>
                        <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                          <th scope="col" className="pb-2 pr-3 font-medium">
                            Material
                          </th>
                          <th
                            scope="col"
                            className="pb-2 pr-3 text-right font-medium"
                          >
                            Quantity
                          </th>
                          <th
                            scope="col"
                            className="pb-2 pr-3 text-right font-medium"
                          >
                            Unit price
                          </th>
                          <th
                            scope="col"
                            className="pb-2 text-right font-medium"
                          >
                            Line total
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleLines.map((line) => {
                          const overrideId = `${calculatorType}-price-${line.key}`;
                          return (
                            <tr
                              key={line.key}
                              className="border-b last:border-0"
                            >
                              <td className="py-3 pr-3">
                                <span className="font-medium">
                                  {line.label}
                                </span>
                                <span className="mt-0.5 block text-xs text-muted-foreground">
                                  {line.detail}
                                </span>
                              </td>
                              <td className="py-3 pr-3 text-right tabular-nums">
                                {line.quantity === null
                                  ? "missing"
                                  : line.quantity.toLocaleString()}{" "}
                                {/* The space keeps "2" and "100 m coils" apart when
                                    the row is copied or read aloud. */}
                                <span className="ml-1 text-xs text-muted-foreground">
                                  {line.unit}
                                </span>
                              </td>
                              <td className="py-3 pr-3 text-right">
                                {line.unit_price !== null ? (
                                  <span className="tabular-nums">
                                    {fmt(line.unit_price, symbol)}
                                  </span>
                                ) : (
                                  <span className="inline-flex flex-col items-end gap-1">
                                    <label
                                      htmlFor={overrideId}
                                      className="text-xs text-muted-foreground"
                                    >
                                      Your price per {line.unit}
                                    </label>
                                    <input
                                      id={overrideId}
                                      type="number"
                                      inputMode="decimal"
                                      min={0}
                                      step="any"
                                      value={
                                        priceOverrides[line.material_slug] ?? ""
                                      }
                                      onChange={(e) =>
                                        onPriceOverride(
                                          line.material_slug,
                                          e.target.value,
                                        )
                                      }
                                      className="w-28 rounded-lg border bg-background px-2 py-1.5 text-right text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                                      placeholder="Not set"
                                    />
                                  </span>
                                )}
                              </td>
                              <td className="py-3 text-right tabular-nums">
                                {line.line_total === null ? (
                                  <span className="text-xs text-muted-foreground">
                                    Not priced
                                  </span>
                                ) : (
                                  fmt(line.line_total, symbol)
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {access.limited && access.engine && (
                    <div className="mt-4">
                      <EnginePreviewLock
                        engine={access.engine}
                        hiddenLines={hiddenLines}
                      />
                    </div>
                  )}

                  <div
                    id={totalsId}
                    className="mt-4 space-y-1 border-t pt-4 text-sm"
                    hidden={access.limited}
                  >
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Priced so far
                      </span>
                      <span className="tabular-nums">
                        {fmt(result.priced_subtotal, symbol)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Material subtotal
                      </span>
                      <span className="tabular-nums">
                        {result.material_subtotal === null
                          ? "Some items unpriced"
                          : fmt(result.material_subtotal, symbol)}
                      </span>
                    </div>
                    {result.labour_total > 0 ? (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Labour</span>
                        <span className="tabular-nums">
                          {fmt(result.labour_total, symbol)}
                        </span>
                      </div>
                    ) : null}
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Tax ({currencyCode})
                      </span>
                      <span className="text-muted-foreground">
                        Not determined
                      </span>
                    </div>
                    {transportation.choice.enabled ? (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          Transportation
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {transportation.choice.amount > 0
                            ? fmt(transportation.choice.amount, symbol)
                            : "To be agreed"}
                        </span>
                      </div>
                    ) : null}
                    <div className="flex justify-between border-t pt-2 font-semibold">
                      {/* A tool that carries labour must not label the sum of
                          material and labour as a material cost. */}
                      <span>
                        {result.labour_total > 0
                          ? "Estimated total"
                          : "Estimated material cost"}
                        {transportation.choice.enabled
                          ? " (incl. transportation)"
                          : ""}
                      </span>
                      <span className="tabular-nums">
                        {result.grand_total === null
                          ? "Not priced"
                          : fmt(
                              totalWithTransportation(
                                result.grand_total,
                                transportation.choice,
                              ),
                              symbol,
                            )}
                      </span>
                    </div>
                    <TransportationField
                      controls={transportation}
                      currencySymbol={symbol}
                      className="mt-3"
                    />
                  </div>

                  {extraActions ? (
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      {extraActions}
                    </div>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <ShareEstimateButton
                      estimate={{
                        kind: quoteTitle,
                        summaryLines: result.steps.map((s) => ({
                          label: s.label,
                          value: s.detail,
                        })),
                        lineItems: visibleLines.map((l) => ({
                          description: l.label,
                          quantity:
                            l.quantity === null
                              ? null
                              : `${l.quantity.toLocaleString()} ${l.unit ?? ""}`.trim(),
                          amount:
                            l.line_total === null
                              ? null
                              : formatCurrency(l.line_total, symbol),
                        })),
                        totals: [
                          {
                            label: "Material subtotal",
                            value:
                              result.material_subtotal === null
                                ? "(some items unpriced)"
                                : formatCurrency(
                                    result.material_subtotal,
                                    symbol,
                                  ),
                          },
                          {
                            label: "Estimated material cost",
                            value:
                              result.grand_total === null
                                ? "Not priced"
                                : formatCurrency(result.grand_total, symbol),
                            emphasized: true,
                          },
                        ],
                        notes: result.warnings,
                        link: routePath,
                      }}
                      compact
                    />
                    {access.canExport ? (
                      <button
                        type="button"
                        onClick={exportQuote}
                        className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted"
                      >
                        <Printer className="h-4 w-4" aria-hidden="true" /> Print
                        or save as PDF
                      </button>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Printing and saving are part of the plan.
                      </p>
                    )}
                    <PriceFreshnessNotice
                      bookSummary={bookSummary ?? undefined}
                    />
                  </div>
                </div>

                {/* Working */}
                <div className="rounded-xl border bg-card p-5">
                  <h2 className="flex items-center gap-2 font-semibold">
                    <Info
                      className="h-4 w-4 text-muted-foreground"
                      aria-hidden="true"
                    />{" "}
                    How this was worked out
                  </h2>
                  <dl className="mt-3 space-y-2 text-sm">
                    {result.steps.map((s) => (
                      <div key={s.label} className="sm:flex sm:gap-3">
                        <dt className="font-medium text-muted-foreground sm:w-52 sm:shrink-0">
                          {s.label}
                        </dt>
                        <dd className="tabular-nums">{s.detail}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <EstimateAccuracyFeedback toolId={calculatorType} />

                {afterResults}

                {result.warnings.length > 0 ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30"
                  >
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />{" "}
                      Read before ordering
                    </p>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                      {result.warnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>
        </div>

        {onReset ? (
          <div className="mt-6 flex justify-end">
            <CalculatorResetButton onReset={onReset} />
          </div>
        ) : null}

        <AdSlot slotKey="calculator_mid" className="mt-8" />

        {proCallout ? (
          <div className="mt-8 rounded-xl border bg-card p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
            <div>
              <h2 className="font-semibold">{proCallout.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {proCallout.body}
              </p>
            </div>
            <Link
              to={proCallout.to}
              className="mt-3 inline-flex shrink-0 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 sm:mt-0"
            >
              {proCallout.cta}
            </Link>
          </div>
        ) : null}

        <section
          aria-labelledby={`${calculatorType}-limits`}
          className="mt-8 rounded-xl border bg-card p-5"
        >
          <h2 id={`${calculatorType}-limits`} className="font-semibold">
            What this tool does, and does not, do
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            {limitations.map((item) => (
              <li key={item}>{item}</li>
            ))}
            <li>
              Prices come from the shared material database and are never
              invented. A material without a configured price shows its quantity
              and asks you for the price you were quoted.
            </li>
            <li>
              Tax is never assumed. The estimate reports tax as not determined
              rather than applying a rate that may not belong to your
              jurisdiction.
            </li>
          </ul>
        </section>

        {guide && (
          <div className="mt-8">
            <CalculatorGuideBlock guide={guide} />
          </div>
        )}

        <AdSlot slotKey="calculator_native" className="mt-8" />
      </Container>
    </ToolShell>
  );
}

export default SpecialtyCalculatorShell;
