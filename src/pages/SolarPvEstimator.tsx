/**
 * FRELUX Solar/PV Roofing Estimator (Future Engine 16 - PRIMARY)
 *
 * A complete solar installation estimate: array size, daily energy
 * yield, inverter, strings, and every material quantity with
 * configured prices - fit-by-roof or sized for an energy target.
 *
 * - The estimate is produced ONLY by calculateSolarPv. This page
 *   renders; it never estimates anything itself.
 * - Quantities come from configured panel specs and rules -
 *   never guessed. Unpriced components are reported honestly and
 *   the total is withheld, never invented.
 */

import CalculatorGuideBlock from "@/components/calculators/CalculatorGuideBlock";
import { solarPvEstimatorGuide } from "@/content/calculator-guides/solar-pv-estimator";
import { methodologyText } from "@/lib/calculatorMethodology";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import { useEffect, useState, useCallback } from "react";
import { formatCurrency } from "@/lib/utils";
import { printQuote } from "@/lib/estimation/quote-export";
import {
  totalWithTransportation,
  transportationRow,
} from "@/lib/estimation/transportation";
import { useTransportation } from "@/hooks/useTransportation";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import TransportationField from "@/components/calculators/TransportationField";
import { QuoteShareButton } from "@/components/calculators/QuoteShareButton";
import type { QuoteLine } from "@/lib/estimation/quote-export";
import SaveToProjectButton from "@/components/calculators/SaveToProjectButton";
import { track } from "@/lib/analytics";
import { getSafeError } from "@/lib/safeError";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import MeasurementTip from "@/components/ui/MeasurementTip";
import MissingFieldsNotice from "@/components/ui/MissingFieldsNotice";
import { useCalculatorFeedback } from "@/hooks/useCalculatorFeedback";
import RecommendedProducts from "@/components/estimation/RecommendedProducts";
import {
  fetchSolarPanelModels,
  fetchSolarComponentPrices,
  fetchCalcRules,
  createEstimate,
  createEstimateItem,
} from "@/lib/estimation/queries";
import {
  calculateSolarPv,
  type SolarPvResult,
} from "@/lib/estimation/solar-pv-engine";
import type { SolarPanelModel, EstimationCalcRule } from "@/types/estimation";
import AdSlot from "@/components/ui/AdSlot";
import { CalculatorAdBanner } from "@/components/ads/CampaignSlot";
import { useLanguage } from "@/lib/i18n";
import { NearbySuppliersLink } from "@/components/map/NearbySuppliersLink";
import { ACTION_BTN_PRIMARY } from "@/components/calculators/CalculatorActions";
import AreaUnitToggle from "@/components/measurement/AreaUnitToggle";
import UnitToggle from "@/components/measurement/UnitToggle";
import { unitShortLabel } from "@/lib/utils";
import { useAreaUnit } from "@/lib/use-area-unit";
import { useLengthUnit } from "@/lib/use-length-unit";

export default function SolarPvEstimator() {
  const resetInputs = () => {
    setMode("roof_area");
    setModelId("");
    setRoofArea("");
    setEnergyTarget("");
    setCableRun("");
    setStorage("");
    setResult(null);
  };
  const { t } = useLanguage();
  const { symbol: displayCurrencySymbol, code: displayCurrencyCode } =
    useDisplayCurrency();
  const transportation = useTransportation("solar-pv");
  const transportRow = transportationRow(transportation.choice, formatCurrency);

  const [models, setModels] = useState<SolarPanelModel[]>([]);
  const [rules, setRules] = useState<EstimationCalcRule[]>([]);
  const [priceMap, setPriceMap] = useState<
    Record<string, { price_naira: number | null }>
  >({});
  const [loadError, setLoadError] = useState<string | null>(null);

  const [mode, setMode] = useState<"roof_area" | "energy_target">("roof_area");
  const [modelId, setModelId] = useState("");
  // The roof is measured in square feet and the cable run in feet by default;
  // both are converted to SI where the engine reads them.
  const {
    setUnit: setAreaUnit,
    toSqm,
    label: areaLabel,
    unit: areaUnit,
  } = useAreaUnit("ft2");
  const {
    setUnit: setCableUnit,
    toMetres: cableToMetres,
    unit: cableUnit,
  } = useLengthUnit("feet");
  const [roofArea, setRoofArea] = useState("");
  const [energyTarget, setEnergyTarget] = useState("");
  const [cableRun, setCableRun] = useState("");
  const [storage, setStorage] = useState("");
  const [result, setResult] = useState<SolarPvResult | null>(null);
  const [saveState, setSaveState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const pricedTotal = result
    ? (result.total_cost_naira ?? result.total_of_priced_lines_naira)
    : 0;

  const handleSave = async () => {
    if (!result?.ok) return;
    setSaveState("saving");
    setSaveMessage(null);
    try {
      const model = models.find((m) => m.id === modelId);
      const { data: estimate, error: estError } = await createEstimate({
        estimate_ref: `SLR-${Date.now().toString(36).toUpperCase()}`,
        user_id: null,
        client_hash: null,
        calculator_type: "solar_pv",
        project_description: `Solar/PV installation: ${result.panel_count} x ${model?.watt_peak ?? ""} Wp panels (${result.array_kwp} kWp)`,
        inputs: {
          mode,
          panel_model: model?.model_name ?? "",
          panel_watt_peak: model?.watt_peak ?? null,
          usable_roof_area_m2: roofArea ? toSqm(roofArea) : null,
          daily_energy_target_kwh: energyTarget ? Number(energyTarget) : null,
          cable_run_m: cableToMetres(cableRun),
          battery_storage_kwh: storage ? Number(storage) : null,
          system: {
            panel_count: result.panel_count,
            array_kwp: result.array_kwp,
            daily_energy_kwh: result.daily_energy_kwh,
            inverter_size_kw: result.inverter_size_kw,
            string_count: result.string_count,
            needed_roof_area_m2: result.needed_roof_area_m2,
            battery_count: result.battery_count,
          },
          steps: result.steps,
        },
        calculation_method: "panel_model",
        calculated_quantities: {
          materials: result.materials.map((m) => ({
            key: m.key,
            label: m.label,
            quantity: m.quantity,
            unit: m.unit,
            line_cost: m.line_cost_naira,
          })),
        } as unknown as Record<string, unknown>,
        total_material_cost: pricedTotal,
        currency: "NGN",
        labour_status: "included",
        warnings: result.warnings,
        recommendations: [],
        status: "calculated",
      });
      if (estError || !estimate) {
        setSaveState("error");
        setSaveMessage(estError?.message ?? "Save failed.");
        return;
      }
      for (const m of result.materials) {
        const { error: itemError } = await createEstimateItem({
          estimate_id: estimate.id,
          item_name: m.label,
          item_type: "material",
          quantity_required: m.quantity,
          practical_purchase_qty: m.quantity,
          unit: m.unit,
          unit_price: m.unit_price_naira ?? 0,
          total_price: m.line_cost_naira ?? 0,
          price_snapshot: {
            price_type: "solar_component",
            component_key: m.key,
            source: "FRELUX verified price",
            effective_date: new Date().toISOString().slice(0, 10),
          },
        });
        if (itemError) {
          setSaveState("error");
          setSaveMessage(itemError.message);
          return;
        }
      }
      if (result.labor_cost_naira !== null) {
        const { error: laborError } = await createEstimateItem({
          estimate_id: estimate.id,
          item_name: "Installation labour",
          item_type: "labour",
          quantity_required: result.panel_count ?? 0,
          practical_purchase_qty: result.panel_count ?? 0,
          unit: "panel",
          unit_price: 0,
          total_price: result.labor_cost_naira,
          price_snapshot: {
            price_type: "rule",
            rule_key: "labor_cost_per_panel_naira",
            source: "FRELUX verified rule",
            effective_date: new Date().toISOString().slice(0, 10),
          },
        });
        if (laborError) {
          setSaveState("error");
          setSaveMessage(laborError.message);
          return;
        }
      }
      setSaveState("saved");
      setSaveMessage("Estimate saved with its full bill of materials.");
    } catch (err) {
      setSaveState("error");
      setSaveMessage(err instanceof Error ? err.message : "Save failed.");
    }
  };

  // Printable professional quote via the shared quote-export library
  // (popup-blocked fallback downloads the quote as a printable HTML file).
  const buildQuote = (): Parameters<typeof printQuote>[0] | null => {
    if (!result?.ok) return null;
    const model = models.find((m) => m.id === modelId);
    const fmtQty = (q: number) => q.toLocaleString("en-US");
    const lines: QuoteLine[] = result.materials.map((m) => ({
      label: m.label,
      quantity: fmtQty(m.quantity),
      unit: m.unit,
      unit_price:
        m.unit_price_naira === null
          ? "unpriced"
          : formatCurrency(m.unit_price_naira),
      line_total:
        m.line_cost_naira === null ? "N/A" : formatCurrency(m.line_cost_naira),
    }));
    if (result.labor_cost_naira !== null) {
      lines.push({
        label: "Installation labour",
        quantity: String(result.panel_count),
        unit: "panels",
        unit_price: "included",
        line_total: formatCurrency(result.labor_cost_naira),
      });
    }
    const warnings = [...result.warnings];
    if (result.total_cost_naira === null) {
      warnings.push(
        "Some components are unpriced; the total covers priced lines only.",
      );
    }
    return {
      title: "FRELUX Solar/PV Installation Estimate",
      subtitle: `Generated ${new Date().toLocaleDateString()} · Panel model: ${model?.model_name ?? ""} (${model?.watt_peak ?? ""} Wp)`,
      metaRows: [
        ["Panels", `${result.panel_count} (${result.array_kwp} kWp)`],
        ["Daily energy", `${result.daily_energy_kwh} kWh`],
        [
          "Inverter",
          `${result.inverter_size_kw} kW (${result.string_count} string(s))`,
        ],
        ["Roof area needed", `${result.needed_roof_area_m2} m²`],
        [
          "Batteries",
          result.battery_count > 0 ? `${result.battery_count} unit(s)` : "none",
        ],
        ["Cable run", `${cableRun} ${unitShortLabel(cableUnit)}`],
      ],
      lines,
      totals: [
        ...(transportRow
          ? [{ label: "Transportation", value: transportRow.value }]
          : []),
        {
          label: "Total estimate",
          value: formatCurrency(
            totalWithTransportation(pricedTotal, transportation.choice),
          ),
          strong: true,
        },
      ],
      warnings,
      footer:
        "Estimates are indicative and not a formal quote. Prices come from FRELUX verified component prices; unpriced components are reported, never invented.",
    };
  };

  const handleExportQuote = () => {
    const quote = buildQuote();
    if (!quote) return;
    printQuote(quote, "frelux-solar-pv-estimate.html");
  };

  const load = useCallback(async () => {
    const m = await fetchSolarPanelModels(true);
    if (m.error)
      setLoadError(getSafeError(m.error, "Failed to load solar panel models."));
    else setModels(m.data);
    const p = await fetchSolarComponentPrices(true);
    const map: Record<string, { price_naira: number | null }> = {};
    for (const c of p.data)
      map[c.component_key] = { price_naira: c.price_naira };
    setPriceMap(map);
    const rl = await fetchCalcRules("solar_pv");
    setRules(rl.data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = () => {
    setResult(null);
    const model = models.find((m) => m.id === modelId) ?? null;

    const r = calculateSolarPv({
      mode,
      panel: model
        ? {
            watt_peak: model.watt_peak,
            length_m: model.length_m,
            width_m: model.width_m,
            unit_price_naira: model.unit_price_naira,
          }
        : null,
      usable_roof_area_m2: roofArea ? toSqm(roofArea) : undefined,
      daily_energy_target_kwh: energyTarget ? Number(energyTarget) : undefined,
      // The cable run is typed in the visitor's unit (feet by default); the
      // engine reads metres, as the save path already does.
      cable_run_m: cableToMetres(cableRun),
      battery_storage_kwh: storage ? Number(storage) : null,
      prices: priceMap,
      rules: rules.map((r) => ({
        rule_key: r.rule_key,
        rule_value: r.rule_value as Record<string, unknown>,
      })),
    });
    setResult(r);
    if (r.ok) track("solar_pv_estimated");
  };

  const canRun =
    !!modelId &&
    !!cableRun &&
    (mode === "roof_area" ? !!roofArea : !!energyTarget);

  const { fieldsRef, resultsRef, missing, handleCalculate } =
    useCalculatorFeedback<HTMLDivElement>();

  return (
    <ToolShell
      route="/solar-pv-estimator"
      disclaimerText="Estimates are indicative and not a formal quote."
    >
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
            <div className="mb-3">
              <MeasurementTip what="roof or array measurement and units" />
            </div>
            <div className="grid gap-3">
              <div className="flex gap-2 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setMode("roof_area");
                    setResult(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 font-medium ${mode === "roof_area" ? "bg-primary text-primary-foreground" : "border border-border"}`}
                >
                  {t("Fit to my roof")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("energy_target");
                    setResult(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 font-medium ${mode === "energy_target" ? "bg-primary text-primary-foreground" : "border border-border"}`}
                >
                  {t("Size for my energy target")}
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm font-medium">
                  {t("Panel model")}
                  <select
                    className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                    value={modelId}
                    onChange={(e) => {
                      setModelId(e.target.value);
                      setResult(null);
                    }}
                  >
                    <option value="">
                      {t("Select a configured panel model")}
                    </option>
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.model_name}: {m.watt_peak} Wp
                      </option>
                    ))}
                  </select>
                </label>

                {mode === "roof_area" ? (
                  <div className="grid gap-1 text-sm font-medium">
                    <label className="grid gap-1">
                      Usable roof area ({areaLabel})
                      <input
                        type="number"
                        min="1"
                        step="0.1"
                        className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                        value={roofArea}
                        onChange={(e) => setRoofArea(e.target.value)}
                      />
                    </label>
                    <AreaUnitToggle value={areaUnit} onChange={setAreaUnit} />
                  </div>
                ) : (
                  <label className="grid gap-1 text-sm font-medium">
                    {t("Target daily energy (kWh/day)")}
                    <input
                      type="number"
                      min="1"
                      step="0.1"
                      className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                      value={energyTarget}
                      onChange={(e) => setEnergyTarget(e.target.value)}
                    />
                  </label>
                )}

                <div className="grid gap-1 text-sm font-medium">
                  <label className="grid gap-1">
                    {`${t("Cable run, array to inverter")} (${unitShortLabel(cableUnit)})`}
                    <input
                      type="number"
                      min="1"
                      step="0.1"
                      className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                      value={cableRun}
                      onChange={(e) => setCableRun(e.target.value)}
                    />
                  </label>
                  <UnitToggle value={cableUnit} onChange={setCableUnit} />
                </div>

                <label className="grid gap-1 text-sm font-medium">
                  Battery storage wanted (kWh: leave blank for none)
                  <input
                    type="number"
                    min="1"
                    step="0.1"
                    className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                    value={storage}
                    onChange={(e) => setStorage(e.target.value)}
                  />
                </label>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleCalculate(run)}
              disabled={!canRun}
              className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {t("Estimate my installation")}
            </button>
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

          <div className="mt-4">
            <MissingFieldsNotice fields={missing} />
          </div>

          {result?.ok && (
            <div ref={resultsRef} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {t("Panels")}
                  </p>
                  <p className="mt-1 text-xl font-semibold">
                    {result.panel_count}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {result.array_kwp} kWp array
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {t("Daily energy")}
                  </p>
                  <p className="mt-1 text-xl font-semibold">
                    {result.daily_energy_kwh} kWh
                  </p>
                  <p className="text-xs text-muted-foreground">
                    at configured sun hours and derate
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {t("Inverter")}
                  </p>
                  <p className="mt-1 text-xl font-semibold">
                    {result.inverter_size_kw} kW
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {result.string_count} string(s)
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {t("Roof needed")}
                  </p>
                  <p className="mt-1 text-xl font-semibold">
                    {result.needed_roof_area_m2} m²
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {result.battery_count > 0
                      ? `${result.battery_count} battery unit(s)`
                      : "no batteries requested"}
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                <h3 className="mb-2 text-sm font-semibold">
                  {t("Materials takeoff")}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-2 text-left">{t("Material")}</th>
                        <th className="py-2 text-right">{t("Quantity")}</th>
                        <th className="py-2 text-right">{t("Unit price")}</th>
                        <th className="py-2 text-right">{t("Line cost")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.materials.map((m) => (
                        <tr
                          key={m.key}
                          className="border-t border-border dark:border-white/5"
                        >
                          <td className="py-2">{m.label}</td>
                          <td className="py-2 text-right font-mono text-xs">
                            {m.quantity.toLocaleString("en-US")} {m.unit}
                          </td>
                          <td className="py-2 text-right font-mono text-xs">
                            {m.unit_price_naira === null
                              ? "unpriced"
                              : formatCurrency(m.unit_price_naira)}
                          </td>
                          <td className="py-2 text-right font-mono text-xs">
                            {m.line_cost_naira === null
                              ? "N/A"
                              : formatCurrency(m.line_cost_naira)}
                          </td>
                        </tr>
                      ))}
                      <tr className="border-t border-border dark:border-white/5">
                        <td className="py-2">{t("Installation labour")}</td>
                        <td className="py-2 text-right font-mono text-xs">
                          {result.panel_count} panels
                        </td>
                        <td className="py-2 text-right font-mono text-xs">
                          {t("N/A")}
                        </td>
                        <td className="py-2 text-right font-mono text-xs">
                          {formatCurrency(result.labor_cost_naira ?? 0)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {t("Total estimate")}
                  </p>
                  {result.total_cost_naira !== null ? (
                    <p className="mt-1 text-3xl font-semibold">
                      {formatCurrency(
                        totalWithTransportation(
                          result.total_cost_naira,
                          transportation.choice,
                        ),
                      )}
                    </p>
                  ) : (
                    <>
                      <p className="mt-1 text-3xl font-semibold">
                        {formatCurrency(result.total_of_priced_lines_naira)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        total of priced lines only: some components are
                        unpriced, so the complete total is withheld rather than
                        invented
                      </p>
                    </>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">
                    materials + labour, from configured prices
                  </p>
                  {transportation.choice.enabled && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t("Transportation")}:{" "}
                      {transportation.choice.amount > 0
                        ? formatCurrency(transportation.choice.amount)
                        : t("To be agreed")}
                    </p>
                  )}
                </div>
              </div>

              <TransportationField
                controls={transportation}
                currencySymbol={displayCurrencySymbol}
                className="mt-4"
              />

              {result.warnings.length > 0 && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
                  {result.warnings.map((w, i) => (
                    <p key={i} className="text-sm text-muted-foreground">
                      {w}
                    </p>
                  ))}
                </div>
              )}

              <details className="rounded-lg border border-border bg-card p-4 text-sm dark:border-white/5">
                <summary className="cursor-pointer font-medium">
                  {t("How this was determined")}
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

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saveState === "saving" || saveState === "saved"}
                  className={ACTION_BTN_PRIMARY}
                >
                  {saveState === "saving"
                    ? "Saving…"
                    : saveState === "saved"
                      ? "Saved"
                      : "Save estimate"}
                </button>
                <button
                  type="button"
                  onClick={handleExportQuote}
                  className="rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground"
                >
                  {t("Export quote (PDF)")}
                </button>
                <CalculatorResetButton onReset={resetInputs} className="mb-4" />
                <HowCalculatedSection
                  methodologyText={methodologyText("solar-pv")}
                />
                <QuoteShareButton
                  build={buildQuote}
                  kind="Solar/PV Installation Estimate"
                  link="/solar-pv-estimator"
                />
                <SaveToProjectButton
                  calculatorType="cost"
                  calculatorSlug="solar-pv-estimator"
                  calcTitle="Solar/PV Installation Estimate"
                  calcData={
                    {
                      mode,
                      panel_model: modelId,
                      cable_run_m: cableToMetres(cableRun),
                      result: {
                        panel_count: result.panel_count,
                        array_kwp: result.array_kwp,
                        daily_energy_kwh: result.daily_energy_kwh,
                        inverter_size_kw: result.inverter_size_kw,
                        string_count: result.string_count,
                        needed_roof_area_m2: result.needed_roof_area_m2,
                        battery_count: result.battery_count,
                        total: totalWithTransportation(
                          pricedTotal,
                          transportation.choice,
                        ),
                        currency: displayCurrencyCode,
                      },
                    } as unknown as Record<string, unknown>
                  }
                  resultSummary={
                    {
                      grandTotal: totalWithTransportation(
                        pricedTotal,
                        transportation.choice,
                      ),
                      panelCount: result.panel_count,
                      arrayKwp: result.array_kwp,
                      dailyEnergyKwh: result.daily_energy_kwh,
                    } as unknown as Record<string, unknown>
                  }
                  materials={result.materials.map((m) => ({
                    name: m.label,
                    category: "material",
                    quantity: m.quantity,
                    unit: m.unit,
                  }))}
                  compact
                  label="Save to Project"
                />
                <NearbySuppliersLink material="solar panels" />
                {saveMessage && (
                  <span
                    className={`text-xs ${saveState === "error" ? "text-destructive" : "text-muted-foreground"}`}
                  >
                    {saveMessage}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
        <CalculatorAdBanner toolKey="solar" className="mt-8" />
        <RecommendedProducts category="electrical" />

        <div className="mt-8">
          <CalculatorGuideBlock guide={solarPvEstimatorGuide} />
        </div>

        <AdSlot slotKey="calculator_mid" className="mt-8" />
        <AdSlot slotKey="calculator_native" className="mt-8" />
      </Container>
    </ToolShell>
  );
}
