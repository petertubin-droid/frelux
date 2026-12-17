import CalculatorGuideBlock from "@/components/calculators/CalculatorGuideBlock";
import { waterproofingEstimatorGuide } from "@/content/calculator-guides/waterproofing-estimator";
/**
 * FRELUX Waterproofing Estimator (Tier 2, Engine 3)
 *
 * Deterministic waterproofing MATERIAL estimation: measured DPC
 * run, DPM area, wet-area surfaces and terrace area → DPC, DPM,
 * coating, membrane and tape quantities, with coats, coverage,
 * waste and overlaps visible in the breakdown, prices from the
 * shared material database (never invented), labour separate.
 *
 * This is ESTIMATION, not waterproofing design.
 */

import { currencySymbolOrCode } from "@/lib/international/currency-format";
import { methodologyText } from "@/lib/calculatorMethodology";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import { QuoteShareButton } from "@/components/calculators/QuoteShareButton";
import {
  useMarket,
  useQuoteCurrencyCode,
} from "@/lib/international/market-context";
import { useEffect, useState, useMemo, useCallback } from "react";
import Container from "@/components/ui/Container";
import MeasurementTip from "@/components/ui/MeasurementTip";
import MissingFieldsNotice from "@/components/ui/MissingFieldsNotice";
import { useCalculatorFeedback } from "@/hooks/useCalculatorFeedback";
import RecommendedProducts from "@/components/estimation/RecommendedProducts";
import AdSlot from "@/components/ui/AdSlot";
import MarketScopeNotice from "@/components/MarketScopeNotice";
import { useBreadcrumbJsonLd } from "@/lib/seo";
import { useAuth } from "@/lib/auth";
import { track } from "@/lib/analytics";
import { getSafeError } from "@/lib/safeError";
import {
  fetchCalcRules,
  fetchEstimationMaterials,
  fetchMarketPriceBook,
  createEstimate,
  createEstimateItem,
} from "@/lib/estimation/queries";
import {
  fetchMarketRoleMappings,
  type MaterialRole,
} from "@/lib/estimation/market-materials";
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
import { useLanguage } from "@/lib/i18n";
import {
  calculateWaterproofing,
  parseWaterproofingRules,
  type WaterproofingInput,
  type WaterproofingPriceMap,
  type WaterproofingResult,
} from "@/lib/estimation/waterproofing-engine";
import type {
  EstimationCalcRule,
  EstimationMaterial,
} from "@/types/estimation";
import { NearbySuppliersLink } from "@/components/map/NearbySuppliersLink";
import AreaUnitToggle from "@/components/measurement/AreaUnitToggle";
import UnitToggle from "@/components/measurement/UnitToggle";
import { useAreaUnit } from "@/lib/use-area-unit";
import { useLengthUnit } from "@/lib/use-length-unit";
import OpeningsEditor, {
  rowsDeductionM2,
  type OpeningRow,
} from "@/components/estimators/OpeningsEditor";
import ToolShell from "@/components/tools/ToolShell";

type AreaField =
  | "dpc_run_m"
  | "dpm_area_m2"
  | "wet_floor_area_m2"
  | "wet_wall_area_m2"
  | "wet_perimeter_m"
  | "terrace_area_m2";

const FIELD_LABELS: Record<AreaField, string> = {
  dpc_run_m: "DPC run length",
  dpm_area_m2: "DPM membrane area",
  wet_floor_area_m2: "Wet-area floor area",
  wet_wall_area_m2: "Wet-area wall splash area",
  wet_perimeter_m: "Wet-area perimeter for tape",
  terrace_area_m2: "Terrace / roof treatment area",
};

/** Two fields are runs, the other four are surfaces. */
const FIELD_UNIT_KIND: Record<AreaField, "length" | "area"> = {
  dpc_run_m: "length",
  dpm_area_m2: "area",
  wet_floor_area_m2: "area",
  wet_wall_area_m2: "area",
  wet_perimeter_m: "length",
  terrace_area_m2: "area",
};

function fmtN(v: number | null): string {
  return v === null ? "N/A" : v.toLocaleString();
}

export default function WaterproofingEstimator() {
  // Restores the six measurement fields and the labour choice. The price map
  // and rule rows stay: they are the catalogue the engine prices against.
  const resetInputs = () => {
    setAreas({
      dpc_run_m: "",
      dpm_area_m2: "",
      wet_floor_area_m2: "",
      wet_wall_area_m2: "",
      wet_perimeter_m: "",
      terrace_area_m2: "",
    });
    setWallOpenings([]);
    setLabourMode("none");
    setLabourRate("");
    setSaveState(null);
    setResult(null);
  };
  const { t } = useLanguage();
  const { symbol: displayCurrencySymbol } = useDisplayCurrency();
  useBreadcrumbJsonLd([
    { name: "Calculators", path: "/construction-tools" },
    { name: "Waterproofing Estimator", path: "/waterproofing" },
  ]);
  const { marketCode, market } = useMarket();
  const quoteCurrencyCode = useQuoteCurrencyCode();
  const currencySymbol =
    market?.currencySymbol ||
    displayCurrencySymbol ||
    currencySymbolOrCode(market?.currencyCode ?? "");
  const transportation = useTransportation("waterproofing");
  const currencyCode = quoteCurrencyCode;
  const { user } = useAuth();

  // Runs are typed in feet and surfaces in square feet by default; the engine
  // receives metres and square metres.
  const {
    setUnit: setLengthUnit,
    toMetres: lengthToMetres,
    label: lengthLabel,
    unit: lengthUnit,
  } = useLengthUnit("feet");
  const {
    setUnit: setAreaUnit,
    toSqm: areaToSqm,
    label: areaLabel,
    unit: areaUnit,
  } = useAreaUnit("ft2");
  const [areas, setAreas] = useState<Record<AreaField, string>>({
    dpc_run_m: "",
    dpm_area_m2: "",
    wet_floor_area_m2: "",
    wet_wall_area_m2: "",
    wet_perimeter_m: "",
    terrace_area_m2: "",
  });
  /**
   * Doors and windows in the wet walls. A shower screen or a bathroom door is
   * not waterproofed, so it comes off the wall area with the shared policy.
   */
  const [wallOpenings, setWallOpenings] = useState<OpeningRow[]>([]);
  const [labourMode, setLabourMode] = useState<"none" | "per_m2" | "lump_sum">(
    "none",
  );
  const [labourRate, setLabourRate] = useState("");
  const [result, setResult] = useState<WaterproofingResult | null>(null);
  const [saveState, setSaveState] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [priceMap, setPriceMap] = useState<WaterproofingPriceMap>({});
  const [ruleRows, setRuleRows] = useState<EstimationCalcRule[]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [rulesRes, matsRes, book] = await Promise.all([
        fetchCalcRules("waterproofing"),
        fetchEstimationMaterials(true),
        fetchMarketPriceBook(marketCode),
      ]);
      if (!alive) return;
      const byRef = book.byRef;
      const map: WaterproofingPriceMap = {};
      for (const m of (matsRes.data ?? []) as EstimationMaterial[]) {
        map[m.slug] = byRef.get(m.id) ?? null;
      }
      // Market-aware re-key: the engine prices by the NG reference
      // slugs; for other markets, resolve each granular role to the
      // market's own product (e.g. US: Drylok for cementitious
      // coating). Roles with no market mapping keep the NG fallback
      // via inheritance, and unpriced roles stay null - never guessed.
      if (marketCode !== "NG") {
        const roleToEngineSlug: [MaterialRole, string][] = [
          ["dpc", "dpc-per-meter"],
          ["dpm", "dpm-per-m2"],
          ["cementitious-coating", "waterproofing-cementitious-coating"],
          ["bituminous-membrane", "bituminous-membrane-roll"],
          ["waterproofing-tape", "waterproofing-tape"],
        ];
        const mappings = await fetchMarketRoleMappings(marketCode);
        for (const [role, engineSlug] of roleToEngineSlug) {
          const mapped = mappings.find((mp) => mp.role === role);
          if (mapped) {
            const localPrice = map[mapped.material_slug];
            if (localPrice != null) map[engineSlug] = localPrice;
          }
        }
      }
      setPriceMap(map);
      setRuleRows(rulesRes.data as unknown as EstimationCalcRule[]);
    })().catch(() => {});
    return () => {
      alive = false;
    };
  }, [marketCode]);

  const rules = useMemo(
    () => parseWaterproofingRules(ruleRows as never),
    [ruleRows],
  );

  const input: WaterproofingInput = useMemo(() => {
    const run = (v: string, kind: "length" | "area"): number | null => {
      const trimmed = v.trim();
      if (!trimmed) return null;
      const n = Number(trimmed);
      if (!Number.isFinite(n)) return Number.NaN;
      return kind === "length" ? lengthToMetres(n) : areaToSqm(n);
    };
    // Wet walls: the typed area is gross, so the openings in those walls come
    // off before the membrane is priced. The deduction is square metres, which
    // is what `run` already returns for an area field.
    const wallDeductionM2 = rowsDeductionM2(wallOpenings, "trade");
    const wetWall = run(areas.wet_wall_area_m2, "area");

    return {
      dpc_run_m: run(areas.dpc_run_m, "length"),
      dpm_area_m2: run(areas.dpm_area_m2, "area"),
      wet_floor_area_m2: run(areas.wet_floor_area_m2, "area"),
      wet_wall_area_m2:
        wetWall === null ? null : Math.max(0, wetWall - wallDeductionM2),
      wet_perimeter_m: run(areas.wet_perimeter_m, "length"),
      terrace_area_m2: run(areas.terrace_area_m2, "area"),
      labour: {
        mode: labourMode,
        per_m2_rate:
          labourMode === "per_m2" ? Number(labourRate) || null : null,
        lump_sum: labourMode === "lump_sum" ? Number(labourRate) || null : null,
      },
    };
    // The unit converters and the openings are inputs too: leaving them out
    // kept the old reading when the visitor switched units or added a door
    // after typing the areas.
  }, [areas, labourMode, labourRate, wallOpenings, lengthToMetres, areaToSqm]);

  const run = useCallback(() => {
    const res = calculateWaterproofing(input, rules, priceMap);
    setResult(res);
    track("calculator_completed", {
      calculator: "waterproofing",
      incomplete: res.incomplete,
      lines: res.lines.length,
    });
  }, [input, rules, priceMap]);

  // One payload serves the printed quote and the share sheet.
  const buildQuote = () => {
    if (!result?.ok) return null;
    return {
      title: "FRELUX Waterproofing Estimate",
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
        "Estimates are indicative and not a formal quote. Quantities are sized from your areas and coat rules; unpriced items are reported, never invented.",
    };
  };

  const exportQuote = () => {
    const quote = buildQuote();
    if (!quote) return;
    printQuote(quote, "frelux-waterproofing-estimate.html");
  };

  const save = useCallback(async () => {
    if (!result || !result.ok || saving) return;
    setSaving(true);
    setSaveState(null);
    try {
      const ref = `WPROOF-${Date.now()}.toString(36).toUpperCase()}`;
      const { data: estimate, error } = await createEstimate({
        estimate_ref: ref,
        user_id: user?.id ?? null,
        client_hash: null,
        calculator_type: "waterproofing",
        project_description: "Waterproofing estimate",
        inputs: input as unknown as Record<string, unknown>,
        calculation_method: "waterproofing_v1",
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
      track("calculator_completed", { calculator: "waterproofing_saved", ref });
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

  const { fieldsRef, resultsRef, missing, handleCalculate } =
    useCalculatorFeedback<HTMLDivElement>();

  return (
    <ToolShell route="/waterproofing" methodologyLink={Boolean(result)}>
      <Container>
        <MarketScopeNotice />

        {/* Inputs */}
        <div
          ref={fieldsRef}
          className="mb-8 rounded-lg border bg-card p-5 shadow-sm"
        >
          <div className="mb-4">
            <MeasurementTip what="measured areas, run lengths and units" />
          </div>
          <h3 className="mb-1 font-semibold">{t("Measured areas and runs")}</h3>
          <p className="mb-2 text-xs text-muted-foreground">
            The engine never assumes surfaces. Enter your measured DPC run, DPM
            area, wet-area surfaces and terrace area. Leave a field blank when
            it needs a decision (the estimate is marked incomplete) and enter 0
            only when the surface truly doesn't exist.
          </p>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              Runs in {lengthLabel}, surfaces in {areaLabel} by default
            </span>
            <div className="flex flex-wrap gap-2">
              <UnitToggle value={lengthUnit} onChange={setLengthUnit} />
              <AreaUnitToggle value={areaUnit} onChange={setAreaUnit} />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(Object.keys(FIELD_LABELS) as AreaField[]).map((k) =>
              numberInput(
                `${FIELD_LABELS[k]} (${FIELD_UNIT_KIND[k] === "length" ? lengthLabel : areaLabel})`,
                areas[k],
                (v) => setAreas((a) => ({ ...a, [k]: v })),
              ),
            )}
          </div>

          <div className="mt-5">
            <OpeningsEditor
              openings={wallOpenings}
              onChange={setWallOpenings}
              unitSystem="metric"
              title={t("Doors and windows in the wet walls")}
              description={t(
                "Enter the wet wall area as a gross figure, then the openings in it. Doors and screens are deducted with the shared finishing policy before the membrane and coating are priced.",
              )}
              deductionPolicy="trade"
              variant="bare"
            />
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
                <option value="per_m2">Per m² treated (rate)</option>
                <option value="lump_sum">{t("Lump sum")}</option>
              </select>
            </label>
            {labourMode !== "none" &&
              numberInput(
                labourMode === "per_m2"
                  ? `Rate per m² (${currencySymbol})`
                  : `Lump sum (${currencySymbol})`,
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
                <CalculatorResetButton onReset={resetInputs} className="mb-4" />
                <HowCalculatedSection
                  methodologyText={methodologyText("waterproofing")}
                />
                <QuoteShareButton
                  build={buildQuote}
                  kind="Waterproofing Estimate"
                  link="/waterproofing"
                />
                <button
                  onClick={exportQuote}
                  className="rounded-md border px-4 py-2 text-sm font-medium"
                >
                  {t("Export quote (PDF)")}
                </button>
                <SaveToProjectButton
                  calculatorType="waterproofing"
                  calculatorSlug="waterproofing-estimator"
                  calcTitle="Waterproofing estimate"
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
                      category: "waterproofing",
                      quantity: l.quantity ?? 0,
                      unit: l.unit,
                      estimated_price: l.unit_price ?? undefined,
                    }))}
                />
                <NearbySuppliersLink material="waterproofing membrane" />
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

        <RecommendedProducts category="waterproofing" />

        <div className="mt-8">
          <CalculatorGuideBlock guide={waterproofingEstimatorGuide} />
        </div>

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
                aria-label={t("Waterproofing material takeoff")}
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

        {/* How it works */}
        <section className="mt-10 rounded-lg border bg-muted/30 p-5 text-sm">
          <h2 className="mb-2 font-semibold">
            {t("How this estimator works")}
          </h2>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>
              Quantities come from your measured runs and areas, with FRELUX's
              visible overlap, waste, coat-count and coverage rules. The
              coverage rule must match the product supplier prices: a bag covers
              what its datasheet says, no more.
            </li>
            <li>
              A blank measurement the project needs is reported as missing; the
              estimate stays incomplete instead of guessing a surface.
            </li>
            <li>
              DPC and DPM use the same shared material records the Price Tracker
              manages, so one price configuration feeds this engine and every
              other.
            </li>
            <li>
              This is material ESTIMATION, not waterproofing design. Product
              selection, primers, substrate preparation and detailing need a
              professional specification.
            </li>
          </ul>
        </section>
      </Container>{" "}
    </ToolShell>
  );
}
