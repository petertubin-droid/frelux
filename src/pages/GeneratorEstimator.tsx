/**
 * FRELUX Backup Power / Generator Estimator (Tier 2, Engine 8)
 *
 * Deterministic backup power MATERIAL estimation: the user's
 * chosen generator bracket and measured cable run → generator
 * units, ATS, battery and cable quantities, with waste visible
 * and the engine's honesty front and centre: it sizes the set
 * from the visitor's own appliance list (running watts, the
 * largest motor's starting surge, power factor and margin) and
 * states every rule it used. Prices from the shared material
 * database (never invented), labour separate.
 *
 * This is ESTIMATION, not a load calculation or installation
 * design.
 */

import CalculatorGuideBlock from "@/components/calculators/CalculatorGuideBlock";
import { generatorEstimatorGuide } from "@/content/calculator-guides/generator-estimator";
import { methodologyText } from "@/lib/calculatorMethodology";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import { useEffect, useState, useMemo, useCallback } from "react";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import MeasurementTip from "@/components/ui/MeasurementTip";
import MissingFieldsNotice from "@/components/ui/MissingFieldsNotice";
import { useCalculatorFeedback } from "@/hooks/useCalculatorFeedback";
import RecommendedProducts from "@/components/estimation/RecommendedProducts";
import AdSlot from "@/components/ui/AdSlot";
import MarketScopeNotice from "@/components/MarketScopeNotice";
import { useAuth } from "@/lib/auth";
import { useMarket } from "@/lib/international/market-context";
import { track } from "@/lib/analytics";
import { getSafeError } from "@/lib/safeError";
import {
  fetchCalcRules,
  fetchEstimationMaterials,
  fetchMarketPriceBook,
  createEstimate,
  createEstimateItem,
} from "@/lib/estimation/queries";
import { SaveToProjectButton } from "@/components/calculators";
import { formatCurrency } from "@/lib/utils";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import { printQuote } from "@/lib/estimation/quote-export";
import {
  totalWithTransportation,
  transportationRow,
} from "@/lib/estimation/transportation";
import { useTransportation } from "@/hooks/useTransportation";
import TransportationField from "@/components/calculators/TransportationField";
import { shareableFromQuote } from "@/lib/estimate-share-adapter";
import { QuoteShareButton } from "@/components/calculators/QuoteShareButton";
import { useLanguage } from "@/lib/i18n";
import {
  bracketForKva,
  calculateGeneratorSizing,
} from "@/lib/estimation/generator-sizing-engine";
import {
  calculateGenerator,
  parseGeneratorRules,
  type GeneratorInput,
  type GeneratorPriceMap,
  type GeneratorResult,
} from "@/lib/estimation/generator-engine";
import type {
  EstimationCalcRule,
  EstimationMaterial,
} from "@/types/estimation";

type GenSize = "10kva" | "20kva" | "30kva" | "50kva";

/** One row of the load list, as typed. */
interface LoadRow {
  name: string;
  watts: string;
  quantity: string;
  startFactor: string;
}

/**
 * A starting list for a Nigerian home, every figure editable. Resistive loads
 * start at 1; anything with a motor starts at about 3.
 */
const DEFAULT_LOADS: LoadRow[] = [
  { name: "Light bulbs", watts: "20", quantity: "20", startFactor: "1" },
  { name: "Ceiling fans", watts: "70", quantity: "4", startFactor: "1" },
  { name: "Refrigerator", watts: "200", quantity: "1", startFactor: "3" },
  { name: "Television", watts: "120", quantity: "2", startFactor: "1" },
  { name: "Pumping machine", watts: "750", quantity: "1", startFactor: "3" },
];

const GEN_SIZES: { value: GenSize; label: string }[] = [
  { value: "10kva", label: "10 kVA" },
  { value: "20kva", label: "20 kVA" },
  { value: "30kva", label: "30 kVA" },
  { value: "50kva", label: "50 kVA" },
];

function fmtN(v: number | null): string {
  return v === null ? "N/A" : v.toLocaleString();
}

export default function GeneratorEstimator() {
  const resetInputs = () => {
    setSize("20kva");
    setUnits("1");
    setCableRun("");
    setIncludeAts(true);
    setIncludeBattery(true);
    setLabourMode("none");
    setLabourRate("");
    setSaveState(null);
    setResult(null);
  };
  const { t } = useLanguage();
  const { symbol: displayCurrencySymbol } = useDisplayCurrency();
  const { user } = useAuth();
  const { marketCode, market } = useMarket();
  const currencySymbol = market?.currencySymbol || displayCurrencySymbol || "$";
  const transportation = useTransportation("generator");
  const currencyCode = market?.currencyCode || "USD";

  const [size, setSize] = useState<GenSize>("20kva");
  const [loads, setLoads] = useState<LoadRow[]>(DEFAULT_LOADS);
  const [powerFactor, setPowerFactor] = useState("0.8");
  const [marginPercent, setMarginPercent] = useState("20");
  const [units, setUnits] = useState("1");
  const [cableRun, setCableRun] = useState("");
  const [includeAts, setIncludeAts] = useState(true);
  const [includeBattery, setIncludeBattery] = useState(true);
  const [includeLocksets, setIncludeLocksets] = useState(true);
  const [labourMode, setLabourMode] = useState<"none" | "lump_sum">("none");
  const [labourRate, setLabourRate] = useState("");
  const [result, setResult] = useState<GeneratorResult | null>(null);
  const [saveState, setSaveState] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [priceMap, setPriceMap] = useState<GeneratorPriceMap>({});
  const [ruleRows, setRuleRows] = useState<EstimationCalcRule[]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [rulesRes, matsRes, book] = await Promise.all([
        fetchCalcRules("generator"),
        fetchEstimationMaterials(true),
        fetchMarketPriceBook(marketCode),
      ]);
      if (!alive) return;
      const byRef = book.byRef;
      const map: GeneratorPriceMap = {};
      for (const m of (matsRes.data ?? []) as EstimationMaterial[]) {
        map[m.slug] = byRef.get(m.id) ?? null;
      }
      setPriceMap(map);
      setRuleRows(rulesRes.data as unknown as EstimationCalcRule[]);
    })().catch(() => {});
    return () => {
      alive = false;
    };
  }, [marketCode]);

  const rules = useMemo(
    () => parseGeneratorRules(ruleRows as never),
    [ruleRows],
  );

  const input: GeneratorInput = useMemo(() => {
    const num = (v: string): number => {
      const n = Number(v);
      return Number.isInteger(n) ? n : Number.NaN;
    };
    const run = (v: string): number | null => {
      const trimmed = v.trim();
      if (!trimmed) return null;
      const n = Number(trimmed);
      return Number.isFinite(n) ? n : Number.NaN;
    };
    return {
      size: size,
      units: num(units),
      include_ats: includeAts,
      cable_run_m: run(cableRun),
      include_battery: includeBattery,
      labour: {
        mode: labourMode,
        lump_sum: labourMode === "lump_sum" ? Number(labourRate) || null : null,
      },
    };
  }, [
    size,
    units,
    cableRun,
    includeAts,
    includeBattery,
    labourMode,
    labourRate,
  ]);

  const run = useCallback(() => {
    const res = calculateGenerator(input, rules, priceMap);
    setResult(res);
    track("calculator_completed", {
      calculator: "generator",
      incomplete: res.incomplete,
      lines: res.lines.length,
    });
  }, [input, rules, priceMap]);

  // Printable professional quote, worldwide-currency formatted.
  const buildQuote = (): Parameters<typeof printQuote>[0] | null => {
    if (!result?.ok) return null;
    return {
      title: "FRELUX Backup Power Estimate",
      subtitle: `Generated ${new Date().toLocaleDateString()} · ${result.lines.length} line item(s)`,
      metaRows: result.steps.map(
        (st) => [st.label, st.detail] as [string, string],
      ),
      lines: result.lines.map((l) => ({
        label: l.label,
        quantity:
          l.quantity === null ? "(provide measurement)" : fmtN(l.quantity),
        unit: l.unit,
        unit_price:
          l.unit_price === null
            ? "unpriced"
            : formatCurrency(l.unit_price, currencySymbol),
        line_total:
          l.line_total === null
            ? "N/A"
            : formatCurrency(l.line_total, currencySymbol),
        detail: l.detail,
      })),
      totals: [
        {
          label: "Material subtotal",
          value:
            result.material_subtotal === null
              ? "(prices/inputs missing)"
              : formatCurrency(result.material_subtotal, currencySymbol),
        },
        {
          label: "Priced so far",
          value: formatCurrency(result.priced_subtotal, currencySymbol),
        },
        {
          label: "Labour",
          value:
            labourMode === "none"
              ? "Not included"
              : formatCurrency(result.labour_total, currencySymbol),
        },
        ...(transportationRow(transportation.choice, (v) =>
          formatCurrency(v, currencySymbol),
        )
          ? [
              {
                label: "Transportation",
                value: transportationRow(transportation.choice, (v) =>
                  formatCurrency(v, currencySymbol),
                )!.value,
              },
            ]
          : []),
        {
          label: "Grand total",
          value:
            result.grand_total === null
              ? "N/A"
              : formatCurrency(
                  totalWithTransportation(
                    result.grand_total,
                    transportation.choice,
                  ),
                  currencySymbol,
                ),
          strong: true,
        },
      ],
      warnings: result.warnings,
      footer:
        "Estimates are indicative and not a formal quote. Quantities are sized from your inputs; unpriced items are reported, never invented.",
    };
  };

  const exportQuote = () => {
    const quote = buildQuote();
    if (!quote) return;
    printQuote(quote, "frelux-generator-estimate.html");
  };

  const save = useCallback(async () => {
    if (!result || !result.ok || saving) return;
    setSaving(true);
    setSaveState(null);
    try {
      const ref = `GENPWR-${Date.now().toString(36).toUpperCase()}`;
      const { data: estimate, error } = await createEstimate({
        estimate_ref: ref,
        user_id: user?.id ?? null,
        client_hash: null,
        calculator_type: "generator",
        project_description: "Backup power / generator estimate",
        inputs: input as unknown as Record<string, unknown>,
        calculation_method: "generator_v1",
        calculated_quantities: {
          lines: result.lines,
          priced_subtotal: result.priced_subtotal,
          material_subtotal: result.material_subtotal,
          labour_total: result.labour_total,
          incomplete: result.incomplete,
        },
        total_material_cost: result.material_subtotal ?? 0,
        currency: currencyCode,
        labour_status:
          labourMode === "none"
            ? "not_included"
            : result.labour_total > 0
              ? "included"
              : "negotiated_separately",
        warnings: [
          ...result.warnings,
          ...result.missing.map((m) => `Missing: ${m}`),
        ],
        recommendations: [],
        notes: null,
        status: result.incomplete ? "draft" : "saved",
      });
      if (error) throw error;
      for (const line of result.lines) {
        const { error: itemError } = await createEstimateItem({
          estimate_id: estimate!.id,
          item_name: line.label,
          item_type: "material",
          product_id: null,
          quality_level_id: null,
          material_id: null,
          quantity_required: line.quantity ?? 0,
          practical_purchase_qty: line.quantity ?? 0,
          unit: line.unit,
          pack_size: null,
          unit_price: line.unit_price ?? 0,
          total_price: line.line_total ?? 0,
          price_snapshot: { base: line.unit_price, currency: currencyCode },
          calculation_source: "calculated",
          notes: line.detail,
        } as never);
        if (itemError) throw itemError;
      }
      setSaveState(
        result.incomplete
          ? `Saved as draft (${ref}): complete the missing inputs for a final estimate.`
          : `Saved (${ref}). Import it into a BOQ or project from your estimates.`,
      );
      track("calculator_completed", { calculator: "generator_saved", ref });
    } catch (err) {
      setSaveState(`Could not save: ${getSafeError(err)}`);
    } finally {
      setSaving(false);
    }
  }, [result, saving, user, input, labourMode, currencyCode]);

  const numberInput = (
    label: string,
    state: string,
    setter: (v: string) => void,
    placeholder = "0",
    key?: string,
  ) => (
    <label key={key ?? label} className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      <input
        type="number"
        inputMode="decimal"
        min="0"
        value={state}
        onChange={(e) => setter(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-md border border-input bg-background px-3 py-2"
      />
    </label>
  );

  // The recommendation is live: every keystroke in the load list re-sizes it,
  // so the bracket below can be set from a figure the visitor can see.
  const sizing = useMemo(
    () =>
      calculateGeneratorSizing({
        loads: loads.map((l) => ({
          name: l.name,
          watts: Number(l.watts),
          quantity: Number(l.quantity),
          startFactor: Number(l.startFactor) || 1,
        })),
        powerFactor: Number(powerFactor) || 0.8,
        marginPercent: Number(marginPercent) || 0,
        voltage: 230,
        phases: 1,
      }),
    [loads, powerFactor, marginPercent],
  );

  const { fieldsRef, resultsRef, missing, handleCalculate } =
    useCalculatorFeedback<HTMLDivElement>();

  return (
    <ToolShell route="/generator">
      <Container>
        <MarketScopeNotice />
        {/* Inputs */}
        <div
          ref={fieldsRef}
          className="mb-8 rounded-lg border bg-card p-5 shadow-sm"
        >
          <div className="mb-4">
            <MeasurementTip what="generator sizing units and load figures" />
          </div>
          <h2 className="mb-1 font-semibold">
            {t("Your load decision, your measurements")}
          </h2>
          <p className="mb-2 text-xs text-muted-foreground">
            Size the set from your load list above, or choose the bracket
            yourself if you already know it, then measure the cable run from the
            generator position to the changeover panel. Leave the cable blank
            and the estimate is marked incomplete rather than assuming a length;
            enter 0 only if the set truly mounts at the panel.
          </p>
          <div
            className="mb-5 rounded-lg border border-border/60 bg-muted/20 p-4"
            data-testid="load-list"
          >
            <h3 className="font-semibold">
              {t("Size it from your load list")}
            </h3>
            <p className="mb-3 text-xs text-muted-foreground">
              {t(
                "Enter what you want to run and how many of each. Anything with a motor (pump, fridge, air conditioner, compressor) draws about three times its running watts for a moment, so its start factor is 3.",
              )}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th className="py-1">{t("Appliance")}</th>
                    <th className="py-1">{t("Watts each")}</th>
                    <th className="py-1">{t("How many")}</th>
                    <th className="py-1">{t("Start factor")}</th>
                    <th className="py-1">
                      {/* Column of remove buttons: named for screen readers
                          (a11y audit item 28). */}
                      <span className="sr-only">{t("Remove")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loads.map((row, i) => (
                    <tr key={i} className="border-t border-border/40">
                      <td className="py-1 pr-2">
                        <input
                          aria-label={`Appliance ${i + 1} name`}
                          value={row.name}
                          onChange={(e) =>
                            setLoads((prev) =>
                              prev.map((r, j) =>
                                j === i ? { ...r, name: e.target.value } : r,
                              ),
                            )
                          }
                          className="w-32 rounded border border-input bg-background px-2 py-1"
                        />
                      </td>
                      <td className="py-1 pr-2">
                        <input
                          aria-label={`Appliance ${i + 1} watts`}
                          inputMode="decimal"
                          value={row.watts}
                          onChange={(e) =>
                            setLoads((prev) =>
                              prev.map((r, j) =>
                                j === i ? { ...r, watts: e.target.value } : r,
                              ),
                            )
                          }
                          className="w-20 rounded border border-input bg-background px-2 py-1"
                        />
                      </td>
                      <td className="py-1 pr-2">
                        <input
                          aria-label={`Appliance ${i + 1} quantity`}
                          inputMode="numeric"
                          value={row.quantity}
                          onChange={(e) =>
                            setLoads((prev) =>
                              prev.map((r, j) =>
                                j === i
                                  ? { ...r, quantity: e.target.value }
                                  : r,
                              ),
                            )
                          }
                          className="w-16 rounded border border-input bg-background px-2 py-1"
                        />
                      </td>
                      <td className="py-1 pr-2">
                        <input
                          aria-label={`Appliance ${i + 1} start factor`}
                          inputMode="decimal"
                          value={row.startFactor}
                          onChange={(e) =>
                            setLoads((prev) =>
                              prev.map((r, j) =>
                                j === i
                                  ? { ...r, startFactor: e.target.value }
                                  : r,
                              ),
                            )
                          }
                          className="w-16 rounded border border-input bg-background px-2 py-1"
                        />
                      </td>
                      <td className="py-1">
                        <button
                          type="button"
                          aria-label={`Remove appliance ${i + 1}`}
                          onClick={() =>
                            setLoads((prev) => prev.filter((_, j) => j !== i))
                          }
                          className="text-muted-foreground underline"
                        >
                          {t("Remove")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              onClick={() =>
                setLoads((prev) => [
                  ...prev,
                  { name: "", watts: "", quantity: "1", startFactor: "1" },
                ])
              }
              className="mt-2 text-xs font-medium underline"
            >
              {t("Add an appliance")}
            </button>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="mb-1 block font-medium">
                  {t("Power factor")}
                </span>
                <input
                  aria-label="Power factor"
                  inputMode="decimal"
                  value={powerFactor}
                  onChange={(e) => setPowerFactor(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2"
                />
              </label>
              <label className="block text-xs">
                <span className="mb-1 block font-medium">
                  {t("Design margin")} (%)
                </span>
                <input
                  aria-label="Design margin"
                  inputMode="decimal"
                  value={marginPercent}
                  onChange={(e) => setMarginPercent(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2"
                />
              </label>
            </div>

            {sizing.errors.length > 0 ? (
              <p role="alert" className="mt-3 text-xs text-destructive">
                {sizing.errors[0]}
              </p>
            ) : (
              <div className="mt-3" data-testid="sizing-result">
                <dl className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <dt className="text-muted-foreground">
                      {t("Running load")}
                    </dt>
                    <dd className="font-semibold">
                      {sizing.runningKw} kW · {sizing.runningKva} kVA
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">
                      {t("Starting surge")}
                    </dt>
                    <dd className="font-semibold">{sizing.surgeKva} kVA</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">
                      {t("Recommended set")}
                    </dt>
                    <dd className="font-semibold">
                      {sizing.recommendedKva} kVA
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">
                      {t("Running current at 230 V")}
                    </dt>
                    <dd className="font-semibold">{sizing.amps} A</dd>
                  </div>
                </dl>
                <p className="mt-2 text-xs text-muted-foreground">
                  {t("Continuous duty asked for")}: {sizing.requiredKva} kVA ·{" "}
                  {t("at start")}: {sizing.requiredSurgeKva} kVA
                </p>
                {sizing.warnings.map((w) => (
                  <p
                    key={w}
                    className="mt-1 text-xs text-amber-700 dark:text-amber-400"
                  >
                    {w}
                  </p>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setSize(
                      `${bracketForKva(sizing.recommendedKva)}kva` as GenSize,
                    )
                  }
                  className="mt-3 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
                >
                  {t("Use this size")}
                </button>
                <span className="ml-2 text-xs text-muted-foreground">
                  {t("Sets the bracket below to")}{" "}
                  {bracketForKva(sizing.recommendedKva)} kVA
                </span>
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-sm">
              <span className="mb-1 block font-medium">
                {t("Generator size (your choice)")}
              </span>
              <select
                value={size}
                onChange={(e) => setSize(e.target.value as GenSize)}
                className="w-full rounded-md border border-input bg-background px-3 py-2"
              >
                {GEN_SIZES.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </label>
            {numberInput("Units", units, setUnits, "1")}
            {numberInput(
              "Generator-to-panel cable run (m)",
              cableRun,
              setCableRun,
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-sm">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeAts}
                onChange={(e) => setIncludeAts(e.target.checked)}
              />
              {t("Include ATS (one per installation)")}
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeBattery}
                onChange={(e) => setIncludeBattery(e.target.checked)}
              />
              {t("Include starting battery (one per set, labelled)")}
            </label>
          </div>

          <h3 className="mt-5 mb-2 font-semibold">{t("Labour")}</h3>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm">
              <span className="mb-1 block font-medium">{t("Labour mode")}</span>
              <select
                value={labourMode}
                onChange={(e) =>
                  setLabourMode(e.target.value as typeof labourMode)
                }
                className="w-full rounded-md border border-input bg-background px-3 py-2 sm:w-56"
              >
                <option value="none">{t("Not included")}</option>
                <option value="lump_sum">{t("Lump sum")}</option>
              </select>
            </label>
            {labourMode !== "none" &&
              numberInput(
                `Lump sum (${currencySymbol})`,
                labourRate,
                setLabourRate,
              )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Labour is always separate from material quantities and is never
            added automatically.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleCalculate(run)}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              {t("Calculate estimate")}
            </button>
            {result?.ok && (
              <>
                <button
                  onClick={save}
                  disabled={saving || result.lines.length === 0}
                  className="rounded-md border px-4 py-2 text-sm font-medium disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save estimate"}
                </button>
                <button
                  onClick={exportQuote}
                  className="rounded-md border px-4 py-2 text-sm font-medium"
                >
                  {t("Export quote (PDF)")}
                </button>
                <CalculatorResetButton onReset={resetInputs} className="mb-4" />
                <HowCalculatedSection
                  methodologyText={methodologyText("generator")}
                />
                <QuoteShareButton
                  build={buildQuote}
                  kind="Backup Power Estimate"
                  link="/generator"
                />
                <SaveToProjectButton
                  calculatorType="generator"
                  calculatorSlug="generator-estimator"
                  calcTitle="Backup power estimate"
                  calcData={input as unknown as Record<string, unknown>}
                  resultSummary={{
                    grand_total: result.grand_total,
                    material_subtotal: result.material_subtotal,
                    labour_total: result.labour_total,
                    incomplete: result.incomplete,
                  }}
                  materials={result.lines
                    .filter((l) => l.quantity !== null)
                    .map((l) => ({
                      name: l.label,
                      category: "power",
                      quantity: l.quantity ?? 0,
                      unit: l.unit,
                      estimated_price: l.unit_price ?? undefined,
                    }))}
                />
              </>
            )}
          </div>
          {saveState && (
            <p
              className="mt-3 text-sm text-muted-foreground"
              data-testid="save-state"
            >
              {saveState}
            </p>
          )}
        </div>

        <RecommendedProducts category="electrical" />

        <AdSlot slotKey="calculator_mid" className="mt-8" />

        <div className="mb-4">
          <MissingFieldsNotice fields={missing} />
        </div>

        {/* Errors */}
        {result && !result.ok && (
          <div
            className="mb-8 rounded-lg border border-destructive/40 bg-destructive/5 p-4"
            role="alert"
          >
            <h3 className="mb-1 font-semibold text-destructive">
              {t("Fix these inputs first")}
            </h3>
            <ul className="list-disc pl-5 text-sm text-destructive">
              {result.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Result */}
        {result?.ok && (
          <>
            {/* Status banner */}
            <div
              ref={resultsRef}
              className={`mb-4 rounded-lg border p-4 text-sm ${
                result.incomplete
                  ? "border-amber-600/40 bg-amber-600/5"
                  : "border-emerald-600/40 bg-emerald-600/5"
              }`}
              data-testid="estimate-status"
            >
              {result.incomplete ? (
                <>
                  <strong className="block">
                    {t("This estimate is INCOMPLETE.")}
                  </strong>
                  <ul className="mt-1 list-disc pl-5">
                    {result.missing.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                    {result.lines
                      .filter(
                        (l) => l.unit_price === null && l.quantity !== null,
                      )
                      .map((l) => (
                        <li key={l.key}>
                          {l.label}: PRICE NOT CONFIGURED in the material
                          database : the quantity is shown, but no price was
                          invented.
                        </li>
                      ))}
                  </ul>
                </>
              ) : (
                <strong>
                  Complete estimate: every line sized and priced from the shared
                  material database.
                </strong>
              )}
            </div>

            {/* Materials table */}
            <div className="mb-6 overflow-x-auto rounded-lg border bg-card">
              <table
                className="w-full text-sm"
                aria-label={t("Backup power material takeoff")}
              >
                <thead className="border-b bg-muted/50 text-left">
                  <tr>
                    <th className="p-3">{t("Material")}</th>
                    <th className="p-3">{t("Quantity")}</th>
                    <th className="p-3">{t("Unit")}</th>
                    <th className="p-3">{t("How it was sized")}</th>
                    <th className="p-3">{t("Unit price")}</th>
                    <th className="p-3">{t("Line total")}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.lines.map((l) => (
                    <tr key={l.key} className="border-b last:border-0">
                      <td className="p-3 font-medium">{l.label}</td>
                      <td className="p-3" data-testid={`qty-${l.key}`}>
                        {l.quantity === null
                          ? "(provide measurement)"
                          : fmtN(l.quantity)}
                      </td>
                      <td className="p-3 text-muted-foreground">{l.unit}</td>
                      <td className="max-w-xs p-3 text-xs text-muted-foreground">
                        {l.detail}
                      </td>
                      <td className="p-3">
                        {l.unit_price === null ? (
                          <span className="font-medium text-amber-700 dark:text-amber-400">
                            {t("PRICE NOT CONFIGURED")}
                          </span>
                        ) : (
                          formatCurrency(l.unit_price, currencySymbol)
                        )}
                      </td>
                      <td className="p-3 font-medium">
                        {l.line_total === null
                          ? "N/A"
                          : formatCurrency(l.line_total, currencySymbol)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Breakdown */}
            <div className="mb-6 rounded-lg border bg-card p-4">
              <h3 className="mb-2 font-semibold">
                {t("Calculation breakdown")}
              </h3>
              <ol className="space-y-2 text-sm">
                {result.steps.map((s, i) => (
                  <li key={i} className="border-b pb-2 last:border-0 last:pb-0">
                    <span className="font-medium">{s.label}:</span>{" "}
                    <span className="text-muted-foreground">{s.detail}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Cost summary */}
            <div className="mb-6 grid gap-3 sm:grid-cols-4">
              <div className="rounded-lg border bg-card p-4">
                <p className="text-sm text-muted-foreground">
                  {t("Material subtotal")}
                </p>
                <p className="text-xl font-semibold">
                  {result.material_subtotal === null
                    ? "(prices/inputs missing)"
                    : formatCurrency(result.material_subtotal, currencySymbol)}
                </p>
              </div>
              <div className="rounded-lg border bg-card p-4">
                <p className="text-sm text-muted-foreground">
                  {t("Of which priced so far")}
                </p>
                <p className="text-xl font-semibold">
                  {formatCurrency(result.priced_subtotal, currencySymbol)}
                </p>
              </div>
              <div className="rounded-lg border bg-card p-4">
                <p className="text-sm text-muted-foreground">{t("Labour")}</p>
                <p className="text-xl font-semibold">
                  {labourMode === "none"
                    ? "Not included"
                    : formatCurrency(result.labour_total, currencySymbol)}
                </p>
              </div>
              {transportation.choice.enabled && (
                <div className="rounded-lg border bg-card p-4">
                  <p className="text-sm text-muted-foreground">
                    {t("Transportation")}
                  </p>
                  <p className="text-xl font-semibold">
                    {transportation.choice.amount > 0
                      ? formatCurrency(
                          transportation.choice.amount,
                          currencySymbol,
                        )
                      : t("To be agreed")}
                  </p>
                </div>
              )}
              <div className="rounded-lg border bg-primary/10 p-4">
                <p className="text-sm text-muted-foreground">
                  {transportation.choice.enabled
                    ? t("Grand total (incl. transportation)")
                    : t("Grand total")}
                </p>
                <p className="text-xl font-semibold">
                  {result.grand_total === null
                    ? "N/A"
                    : formatCurrency(
                        totalWithTransportation(
                          result.grand_total,
                          transportation.choice,
                        ),
                        currencySymbol,
                      )}
                </p>
              </div>
            </div>

            <TransportationField
              controls={transportation}
              currencySymbol={currencySymbol}
              className="mb-6"
            />

            {/* Warnings */}
            <div className="mb-8 rounded-lg border border-amber-600/40 bg-amber-600/5 p-4 text-sm">
              <h3 className="mb-1 font-semibold">{t("Important")}</h3>
              <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                {result.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          </>
        )}

        <AdSlot slotKey="calculator_native" className="mt-8" />

        <div className="mt-8">
          <CalculatorGuideBlock guide={generatorEstimatorGuide} />
        </div>
      </Container>
    </ToolShell>
  );
}
