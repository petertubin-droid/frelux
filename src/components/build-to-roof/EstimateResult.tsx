// Result view for the Build-to-Roof estimator (phase 4).
import { methodologyText } from "@/lib/calculatorMethodology";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import AdSlot from "@/components/ui/AdSlot";
import RecommendedProducts from "@/components/estimation/RecommendedProducts";
import { stageStudioImport } from "@/lib/document-studio";
import SaveToProjectButton from "@/components/calculators/SaveToProjectButton";
import { useMarket } from "@/lib/international/market-context";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import { formatAreaDual } from "@/lib/international/units-display";
import {
  ChevronLeft,
  CheckCircle2,
  AlertTriangle,
  Info,
  Package,
  DollarSign,
  TrendingUp,
  Layers,
  ArrowRight,
  BadgeCheck,
  FileDown,
} from "lucide-react";
import type { BuildToRoofResult } from "@/types/build-to-roof";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { printQuote, type QuoteOptions } from "@/lib/estimation/quote-export";
import {
  totalWithTransportation,
  transportationRow,
} from "@/lib/estimation/transportation";
import { useTransportation } from "@/hooks/useTransportation";
import TransportationField from "@/components/calculators/TransportationField";
import { ROOF_CSV_HEADERS, buildRoofCsvRows } from "@/lib/estimation/roof-csv";
import { downloadCsv } from "@/lib/export-utils";
import { quoteToShareable } from "@/lib/estimate-sharing";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import {
  rebarStockLabel,
  studioCurrencyFor,
} from "@/lib/estimation/build-to-roof-display";
import { Button } from "@/components/ui/shadcn/button";
import { useEngineAccess } from "@/lib/use-engine-access";
import { EnginePreviewLock } from "@/components/premium/EnginePreviewLock";
import { useLanguage } from "@/lib/i18n";

// ── Estimate Result Dashboard ──

export default function EstimateResult({
  result,
  onBack,
  missingLocalPrices = [],
  embedded = false,
}: {
  result: BuildToRoofResult;
  onBack: () => void;
  missingLocalPrices?: string[];
  embedded?: boolean;
}) {
  const { t } = useLanguage();
  const { market, marketCode } = useMarket();
  const engineAccess = useEngineAccess("/build-to-roof-estimator");
  const { symbol: displayCurrencySymbol } = useDisplayCurrency();
  const transportation = useTransportation("build-to-roof");
  const transportRow = transportationRow(transportation.choice, formatCurrency);
  const confidenceColors: Record<string, string> = {
    high: "bg-green-50 text-green-700 border-green-200 dark:bg-green-950/30 dark:text-green-300 dark:border-green-900/60",
    moderate:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-900/60",
    preliminary:
      "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/30 dark:text-orange-300 dark:border-orange-900/60",
  };

  // Printable professional quote, worldwide-currency formatted.
  const quoteOptions = (): QuoteOptions => {
    const materialLines = result.stages.flatMap((stage) =>
      stage.materials.map((m) => ({
        label: m.label,
        quantity: formatNumber(m.final_quantity),
        unit: m.unit,
        unit_price: "included",
        line_total: formatCurrency(m.total_cost),
        // The quote carries the ordering advice, so the yard knows which trips
        // to send rather than a volume to interpret.
        detail: m.order_label
          ? `${stage.stage_label} · Buy sand: ${m.order_label}`
          : m.volume_m3 != null
            ? `${stage.stage_label} · ${formatNumber(m.volume_m3)} m³`
            : stage.stage_label,
      })),
    );
    const labourLines = result.stages.flatMap((stage) =>
      stage.labour.map((l) => ({
        label: `${l.label} (labour)`,
        quantity: formatNumber(l.quantity),
        unit: "task",
        unit_price: formatCurrency(l.rate),
        line_total: formatCurrency(l.total_cost),
        detail: stage.stage_label,
      })),
    );
    return {
      title: `FRELUX Build-to-Roof Estimate: ${result.project_name}`,
      subtitle: `Generated ${new Date().toLocaleDateString()} · ${result.total_floor_area} m² · ${result.stages.length} construction stages`,
      metaRows: [
        ["Project", result.project_name],
        ["Total floor area", `${result.total_floor_area} m²`],
        ["Construction stage", result.construction_stage],
        ["Confidence", result.confidence],
        ["Market price age", `${result.price_age_days} day(s) old`],
      ],
      lines: [...materialLines, ...labourLines],
      totals: [
        {
          label: "Materials total",
          value: formatCurrency(result.materials_total),
        },
        { label: "Labour total", value: formatCurrency(result.labour_total) },
        {
          label: "Wastage allowance",
          value: formatCurrency(result.wastage_allowance),
        },
        { label: "Contingency", value: formatCurrency(result.contingency) },
        ...(transportRow
          ? [{ label: "Transportation", value: transportRow.value }]
          : []),
        {
          label: "Grand total",
          value: formatCurrency(
            totalWithTransportation(result.grand_total, transportation.choice),
          ),
          strong: true,
        },
      ],
      footer:
        "Estimates are indicative and not a formal quote. Quantities include wastage where the takeoff specifies it; costs use the market prices you entered or loaded at estimate time.",
    };
  };

  const exportQuote = () => {
    printQuote(quoteOptions(), "frelux-build-to-roof-estimate.html");
  };

  return (
    <div className="space-y-4 sm:space-y-6 animate-step-slide-in">
      {/* Project Summary */}
      <div className="rounded-2xl border border-border bg-card shadow-card p-4 sm:p-6 animate-card-reveal">
        <div className="flex items-start justify-between flex-wrap gap-3 sm:gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg sm:text-xl font-bold text-foreground truncate">
              {result.project_name}
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {result.location} · {formatAreaDual(result.total_floor_area)}{" "}
              total floor area
            </p>
          </div>
          <div
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${confidenceColors[result.confidence]} animate-badge-pop-in`}
          >
            {result.confidence === "high"
              ? "High Confidence"
              : result.confidence === "moderate"
                ? "Moderate Confidence"
                : "Preliminary Estimate"}
          </div>
        </div>
        <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          <ArrowRight className="w-3.5 h-3.5 text-accent-green" />
          {result.construction_stage}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {result.confidence_reason}
        </p>
      </div>

      {/* Owner-approved honesty state: items still missing local prices */}
      {missingLocalPrices.length > 0 && (
        <div
          className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-800 dark:text-amber-200"
          data-testid="missing-local-prices-notice"
        >
          <p className="font-semibold">
            {missingLocalPrices.length} material price
            {missingLocalPrices.length > 1 ? "s" : ""} still need your local
            rate
          </p>
          <p className="mt-1 leading-relaxed">
            No default was assumed for your market. Quantities are complete; the
            total below excludes {missingLocalPrices.length} unpriced item
            {missingLocalPrices.length > 1 ? "s" : ""} until you enter local
            price{missingLocalPrices.length > 1 ? "s" : ""} in the Prices step (
            {missingLocalPrices.slice(0, 6).join(", ")}
            {missingLocalPrices.length > 6 ? ", …" : ""}).
          </p>
        </div>
      )}

      {/* Grand Total */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-border bg-brand-navy p-4 sm:p-6 text-primary-foreground animate-stat-count-in col-span-2 md:col-span-1 relative overflow-hidden">
          <div
            className="absolute inset-0 opacity-20"
            style={{
              background:
                "radial-gradient(at 70% 30%, rgba(109, 40, 217, 0.4) 0px, transparent 60%)",
            }}
          />
          <div className="relative">
            <p className="text-xs text-primary-foreground/60 mb-1">
              {missingLocalPrices.length > 0
                ? "Estimated Cost (partial - local prices pending)"
                : "Estimated Build-to-Roof Cost"}
            </p>
            <p className="text-xl sm:text-2xl font-bold">
              {formatCurrency(
                totalWithTransportation(
                  result.grand_total,
                  transportation.choice,
                ),
              )}
            </p>
            {transportation.choice.enabled && (
              <p className="mt-1 text-xs text-primary-foreground/60">
                incl. transportation{" "}
                {transportation.choice.amount > 0
                  ? formatCurrency(transportation.choice.amount)
                  : "(to be agreed)"}
              </p>
            )}
          </div>
        </div>
        <div
          className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-card animate-stat-count-in"
          style={{ animationDelay: "0.04s" }}
        >
          <p className="text-xs text-muted-foreground mb-1">{t("Materials")}</p>
          <p className="text-lg sm:text-xl font-bold text-foreground">
            {formatCurrency(result.materials_total)}
          </p>
        </div>
        <div
          className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-card animate-stat-count-in"
          style={{ animationDelay: "0.08s" }}
        >
          <p className="text-xs text-muted-foreground mb-1">{t("Labour")}</p>
          <p className="text-lg sm:text-xl font-bold text-foreground">
            {formatCurrency(result.labour_total)}
          </p>
        </div>
        <div
          className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-card animate-stat-count-in col-span-2 md:col-span-1"
          style={{ animationDelay: "0.12s" }}
        >
          <p className="text-xs text-muted-foreground mb-1">
            {t("Contingency")}
          </p>
          <p className="text-lg sm:text-xl font-bold text-foreground">
            {formatCurrency(result.contingency)}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Wastage: {formatCurrency(result.wastage_allowance)}
          </p>
        </div>
      </div>

      <TransportationField
        controls={transportation}
        currencySymbol={displayCurrencySymbol}
        className="mt-3"
      />

      {/* Premium Cost Breakdown Table */}
      <div
        className="rounded-2xl border border-border bg-card shadow-card overflow-hidden animate-card-reveal"
        style={{ animationDelay: "0.16s" }}
      >
        <div className="flex items-center justify-between p-6 pb-3">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <DollarSign className="w-4 h-4 text-brand-purple" />
            </div>
            {t("Cost Breakdown by Stage")}
          </h3>
          <span className="text-xs font-medium text-muted-foreground">
            {result.stages.length} stages
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-border/50 bg-muted/50 text-left">
                <th className="px-6 py-3 font-medium text-muted-foreground">
                  {t("Stage")}
                </th>
                <th className="px-6 py-3 font-medium text-muted-foreground text-right">
                  {t("Materials")}
                </th>
                <th className="px-6 py-3 font-medium text-muted-foreground text-right">
                  {t("Labour")}
                </th>
                <th className="px-4 sm:px-6 py-3 font-medium text-muted-foreground text-right">
                  {t("Total")}
                </th>
              </tr>
            </thead>
            <tbody>
              {result.stages.map((stage, i) => (
                <tr
                  key={i}
                  className="border-b border-border/50 hover:bg-muted/50 transition-colors"
                >
                  <td className="px-4 sm:px-6 py-3 font-medium text-foreground">
                    {stage.stage_label}
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right text-muted-foreground">
                    {formatCurrency(stage.materials_total)}
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right text-muted-foreground">
                    {formatCurrency(stage.labour_total)}
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right font-semibold text-foreground">
                    {formatCurrency(stage.stage_total)}
                  </td>
                </tr>
              ))}
              {(result.role_labour ?? []).length > 0 && (
                <tr
                  className="border-b border-border/50"
                  data-testid="btr-role-labour-row"
                >
                  <td className="px-4 sm:px-6 py-3 font-medium text-foreground">
                    {t("Supervision, day-rate trades & contractor's fee")}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {(result.role_labour ?? [])
                        .map((r) => r.note)
                        .join(" · ")}
                    </span>
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right text-muted-foreground">
                    {formatCurrency(0)}
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right text-muted-foreground">
                    {formatCurrency(
                      (result.role_labour ?? []).reduce(
                        (s, r) => s + r.total,
                        0,
                      ),
                    )}
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right font-semibold text-foreground">
                    {formatCurrency(
                      (result.role_labour ?? []).reduce(
                        (s, r) => s + r.total,
                        0,
                      ),
                    )}
                  </td>
                </tr>
              )}
              <tr className="border-t-2 border-border bg-muted/50">
                <td className="px-4 sm:px-6 py-3 font-bold text-foreground">
                  {t("TOTAL")}
                </td>
                <td className="px-4 sm:px-6 py-3 text-right font-semibold text-foreground">
                  {formatCurrency(result.materials_total)}
                </td>
                <td className="px-4 sm:px-6 py-3 text-right font-semibold text-foreground">
                  {formatCurrency(result.labour_total)}
                </td>
                <td className="px-6 py-3 text-right font-bold text-brand-purple">
                  {formatCurrency(result.materials_total + result.labour_total)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Premium Shopping List */}
      <div
        className="rounded-2xl border border-border bg-card shadow-card overflow-hidden animate-card-reveal"
        style={{ animationDelay: "0.2s" }}
      >
        <div className="flex items-center justify-between p-4 sm:p-6 pb-3">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <Package className="w-4 h-4 text-brand-purple" />
            </div>
            {t("Consolidated Material Shopping List")}
          </h3>
          <span className="text-xs font-medium text-muted-foreground">
            {result.shopping_list.length} items
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-border/50 bg-muted/50 text-left">
                <th className="px-4 sm:px-6 py-3 font-medium text-muted-foreground">
                  {t("Material")}
                </th>
                <th className="px-6 py-3 font-medium text-muted-foreground text-right">
                  {t("Quantity")}
                </th>
                <th className="px-6 py-3 font-medium text-muted-foreground text-right">
                  {t("Unit")}
                </th>
                <th className="px-6 py-3 font-medium text-muted-foreground text-right">
                  {t("Est. Cost")}
                </th>
              </tr>
            </thead>
            <tbody>
              {result.shopping_list.map((item, i) => (
                <tr key={i} className="border-b border-border/50">
                  <td className="px-4 sm:px-6 py-3 font-medium text-foreground">
                    {item.label}
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right text-muted-foreground">
                    {formatNumber(item.total_quantity)}
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right text-muted-foreground">
                    {item.unit}
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right font-semibold text-foreground">
                    {formatCurrency(item.total_cost)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Premium Reinforcement Breakdown */}
      {result.reinforcement_breakdown &&
        result.reinforcement_breakdown.items.length > 0 && (
          <div
            className="rounded-2xl border border-border bg-card shadow-card p-4 sm:p-6 animate-card-reveal"
            style={{ animationDelay: "0.24s" }}
          >
            <div className="flex items-center gap-2.5 mb-1">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                <TrendingUp className="w-4 h-4 text-brand-purple" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">
                {t("Reinforcement Breakdown")}
              </h3>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              {t("Steel rods split by diameter, priced per stock length")} (
              {rebarStockLabel(marketCode)})
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium text-muted-foreground">
                      {t("Bar Type")}
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">
                      {t("Diameter")}
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">
                      {t("Total Length")}
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">
                      {t("Std Lengths")} (
                      {result.reinforcement_breakdown?.items[0]
                        ?.stock_length_m ?? 12}{" "}
                      m)
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">
                      {t("Weight")}
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">
                      {t("Unit Price")}
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">
                      {t("Cost")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {result.reinforcement_breakdown.items.map((item, i) => (
                    <tr key={i} className="hover:bg-muted/50">
                      <td className="px-4 py-3 font-medium text-foreground">
                        {item.label}
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {item.diameter_mm}mm
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {item.total_length_m.toFixed(1)} m
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-foreground">
                        {item.standard_lengths} lengths
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {item.weight_tonnes.toFixed(3)} t
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {formatCurrency(item.unit_price)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-foreground">
                        {formatCurrency(item.total_cost)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-muted/50 font-semibold">
                    <td className="px-4 py-3" colSpan={3}>
                      {t("Total Steel")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {result.reinforcement_breakdown.total_length_m.toFixed(1)}{" "}
                      m
                    </td>
                    <td className="px-4 py-3 text-right">
                      {result.reinforcement_breakdown.total_weight_tonnes.toFixed(
                        3,
                      )}{" "}
                      t
                    </td>
                    <td className="px-4 py-3 text-right" colSpan={2}>
                      {formatCurrency(
                        result.reinforcement_breakdown.total_cost,
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Binding wire:{" "}
              {result.reinforcement_breakdown.binding_wire_kg.toFixed(1)} kg (
              {formatCurrency(result.reinforcement_breakdown.binding_wire_cost)}
              )
            </p>
          </div>
        )}

      {engineAccess.limited && engineAccess.engine && (
        <div className="mt-6">
          <EnginePreviewLock
            engine={engineAccess.engine}
            hiddenLines={engineAccess.hiddenLines(
              result.stages.reduce((n, stage) => n + stage.materials.length, 0),
            )}
          />
        </div>
      )}

      {/* Detailed Quantities per Stage */}
      {result.stages.map((stage, i) => (
        <details
          key={i}
          className="rounded-2xl border border-border bg-card shadow-card"
        >
          <summary className="cursor-pointer p-4 sm:p-6 flex items-center justify-between">
            <span className="font-semibold text-foreground flex items-center gap-2">
              <Layers className="w-5 h-5 text-brand-purple" />
              {stage.stage_label}, Detailed Quantities
            </span>
            <span className="text-sm text-muted-foreground">
              {formatCurrency(stage.stage_total)}
            </span>
          </summary>
          <div className="px-6 pb-6 space-y-4">
            {/* Quantities */}
            <div>
              <h4 className="text-xs font-medium text-muted-foreground uppercase mb-2">
                {t("Quantity Takeoff")}
              </h4>
              <div className="space-y-2">
                {stage.quantities.map((q, j) => (
                  <div key={j} className="rounded-lg bg-muted/50 p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-card-foreground">
                        {q.label}
                      </span>
                      <span className="text-sm font-semibold text-foreground">
                        {formatNumber(q.base_quantity)} {q.unit}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{q.formula}</p>
                    {q.wastage_percent > 0 && (
                      <p className="text-xs text-amber-600 mt-1 dark:text-amber-400">
                        +{q.wastage_percent}% wastage →{" "}
                        {formatNumber(q.final_quantity)} {q.unit}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
            {/* Materials */}
            {stage.materials.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-muted-foreground uppercase mb-2">
                  {t("Materials")}
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/50 text-left">
                        <th className="py-2 font-medium text-muted-foreground">
                          {t("Item")}
                        </th>
                        <th className="py-2 font-medium text-muted-foreground text-right">
                          {t("Qty")}
                        </th>
                        <th className="py-2 font-medium text-muted-foreground text-right">
                          {t("Unit")}
                        </th>
                        <th className="py-2 font-medium text-muted-foreground text-right">
                          {t("Cost")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(engineAccess.limited
                        ? stage.materials.slice(0, engineAccess.visibleLines)
                        : stage.materials
                      ).map((m, j) => (
                        <tr key={j} className="border-b border-border/50">
                          <td className="py-2 text-card-foreground">
                            {m.label}
                            {m.order_label ? (
                              // The same sentence the blockwork and plastering
                              // takeoffs print: which trips to order.
                              <span className="block text-xs text-muted-foreground">
                                Buy sand: {m.order_label}
                              </span>
                            ) : m.volume_m3 != null ? (
                              <span className="block text-xs text-muted-foreground">
                                {formatNumber(m.volume_m3)} m³
                                {m.weight_tonnes != null
                                  ? ` · ${formatNumber(m.weight_tonnes)} t`
                                  : ""}
                              </span>
                            ) : null}
                          </td>
                          <td className="py-2 text-right text-muted-foreground">
                            {formatNumber(m.final_quantity)}
                          </td>
                          <td className="py-2 text-right text-muted-foreground">
                            {m.unit}
                          </td>
                          <td className="py-2 text-right font-medium text-foreground">
                            {formatCurrency(m.total_cost)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {/* Labour */}
            {stage.labour.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-muted-foreground uppercase mb-2">
                  {t("Labour")}
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/50 text-left">
                        <th className="py-2 font-medium text-muted-foreground">
                          {t("Task")}
                        </th>
                        <th className="py-2 font-medium text-muted-foreground text-right">
                          {t("Qty")}
                        </th>
                        <th className="py-2 font-medium text-muted-foreground text-right">
                          {t("Rate")}
                        </th>
                        <th className="py-2 font-medium text-muted-foreground text-right">
                          {t("Cost")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {stage.labour.map((l, j) => (
                        <tr key={j} className="border-b border-border/50">
                          <td className="py-2 text-card-foreground">
                            {l.label}
                          </td>
                          <td className="py-2 text-right text-muted-foreground">
                            {formatNumber(l.quantity)}
                          </td>
                          <td className="py-2 text-right text-muted-foreground">
                            {formatCurrency(l.rate)}
                          </td>
                          <td className="py-2 text-right font-medium text-foreground">
                            {formatCurrency(l.total_cost)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </details>
      ))}

      {/* Premium Assumptions & Limitations */}
      <div className="grid md:grid-cols-2 gap-4">
        <div
          className="rounded-2xl border border-border bg-card shadow-card p-4 sm:p-6 animate-card-reveal"
          style={{ animationDelay: "0.28s" }}
        >
          <h3 className="font-semibold text-foreground flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/30">
              <Info aria-hidden="true" className="w-4 h-4 text-blue-500" />
            </div>
            {t("Assumptions")}
          </h3>
          <ul className="space-y-1.5">
            {result.assumptions.map((a, i) => (
              <li
                key={i}
                className="text-sm text-muted-foreground flex items-start gap-2"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-green-400 shrink-0 mt-0.5" />
                <span>{a}</span>
              </li>
            ))}
          </ul>
        </div>
        <div
          className="rounded-2xl border border-border bg-card shadow-card p-4 sm:p-6 animate-card-reveal"
          style={{ animationDelay: "0.32s" }}
        >
          <h3 className="font-semibold text-foreground flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-950/30">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            </div>
            {t("Limitations & Missing Info")}
          </h3>
          <ul className="space-y-1.5">
            {result.limitations.map((l, i) => (
              <li
                key={i}
                className="text-sm text-muted-foreground flex items-start gap-2"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>{l}</span>
              </li>
            ))}
            {result.missing_info.map((m, i) => (
              <li
                key={`m${i}`}
                className="text-sm text-amber-700 flex items-start gap-2 dark:text-amber-300"
              >
                <Info
                  aria-hidden="true"
                  className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5"
                />
                <span>{m}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Premium Price Info with Freshness Indicator */}
      <div
        className={`rounded-2xl border p-4 sm:p-6 animate-card-reveal ${result.price_stale ? "border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30" : "border-border bg-muted/40"}`}
        style={{ animationDelay: "0.36s" }}
      >
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${result.price_stale ? "bg-amber-100 dark:bg-amber-900/50" : "bg-green-100 dark:bg-green-900/40"}`}
            >
              {result.price_stale ? (
                <AlertTriangle className="w-4 h-4 text-amber-500" />
              ) : (
                <BadgeCheck className="w-4 h-4 text-green-500" />
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-card-foreground">
                Price Date:
              </span>{" "}
              {result.price_date} ·
              <span className="font-medium text-card-foreground ml-2">
                Source:
              </span>{" "}
              {result.price_source}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              result.price_stale
                ? "bg-amber-100 text-amber-800"
                : "bg-green-100 text-green-800"
            }`}
          >
            {result.price_stale ? "Stale" : "Fresh"} ({result.price_age_days}d
            old)
          </span>
        </div>
        {result.price_stale && (
          <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
            Prices are older than 30 days. For accurate estimates, update
            current market prices before procurement.
          </p>
        )}

        {/* Save to Project Workspace */}
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          {engineAccess.canExport && (
            <Button
              variant="outline"
              onClick={exportQuote}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors active:scale-95"
            >
              <FileDown className="h-4 w-4" />
              {t("Export quote (PDF)")}
            </Button>
          )}
          {engineAccess.canExport && (
            <Button
              variant="outline"
              onClick={() =>
                downloadCsv(
                  "frelux-build-to-roof-estimate",
                  buildRoofCsvRows(result),
                  ROOF_CSV_HEADERS,
                )
              }
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors active:scale-95"
            >
              <FileDown className="h-4 w-4" />
              {t("Export CSV")}
            </Button>
          )}
          <HowCalculatedSection
            methodologyText={methodologyText("build-to-roof")}
          />
          <ShareEstimateButton
            showPdf={false}
            estimate={quoteToShareable(
              quoteOptions(),
              "/build-to-roof-estimator",
            )}
            compact
          />
          <Button
            variant="outline"
            onClick={() => {
              stageStudioImport({
                title:
                  result.project_name || "Roofing and construction estimate",
                document_type: "bill_of_quantities",
                currency: studioCurrencyFor(market),
                notes: `Project: ${result.project_name}. Location: ${result.location}. Floor area: ${result.total_floor_area} m². Materials subtotal: ${result.materials_total}. Labour subtotal: ${result.labour_total}. Wastage allowance: ${result.wastage_allowance}. Contingency: ${result.contingency}. Grand total: ${result.grand_total}. Price source: ${result.price_source}, dated ${result.price_date}.`,
                materials: result.shopping_list.map((item) => ({
                  label: item.label,
                  quantity: item.total_quantity,
                  unit: item.unit,
                  unitPrice: item.unit_price,
                })),
              });
              window.location.assign("/document-studio?calculatorImport=1");
            }}
            className="inline-flex items-center gap-2 rounded-xl border-primary/40 px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary/5 transition-colors active:scale-95"
          >
            <FileDown className="h-4 w-4" />
            {t("Customize in Studio")}
          </Button>
          <SaveToProjectButton
            calculatorType="build_to_roof"
            calculatorSlug="build-to-roof-estimator"
            calcTitle={`Build-to-Roof: ${result.project_name} (${result.total_floor_area} m²)`}
            calcData={result}
            resultSummary={{
              grand_total: result.grand_total,
              materials_total: result.materials_total,
              labour_total: result.labour_total,
              total_floor_area: result.total_floor_area,
              construction_stage: result.construction_stage,
              confidence: result.confidence,
            }}
            compact
            label="Save to Project Workspace"
          />
        </div>
      </div>

      {/* Premium Actions */}
      <div className="flex items-center justify-between flex-wrap gap-3 pt-2">
        <Button
          variant="ghost"
          onClick={onBack}
          className="inline-flex items-center gap-1 rounded-xl px-3.5 sm:px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors active:scale-95"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="hidden sm:inline">{t("Edit Inputs")}</span>
          <span className="sm:hidden">{t("Edit")}</span>
        </Button>
      </div>
      {/* Product suggestions and ads sit after the report, under a label,
          so they are never read as part of the estimate. */}
      <section
        aria-label="Sponsored and suggested products"
        data-testid="btr-sponsored"
        className="mt-10 border-t border-border pt-6"
      >
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t("Sponsored and suggested products, not part of your estimate")}
        </p>
        <RecommendedProducts category="roofing" />
        <AdSlot slotKey="calculator_mid" className="mt-8" />
        <AdSlot slotKey="calculator_native" className="mt-8" />
      </section>
    </div>
  );
}
