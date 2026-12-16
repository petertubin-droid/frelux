import CalculatorGuideBlock from "@/components/calculators/CalculatorGuideBlock";
import { reinforcementEstimatorGuide } from "@/content/calculator-guides/reinforcement-estimator";
/**
 * FRELUX Reinforcement Estimator (Tier 2, Engine 5)
 *
 * Deterministic reinforcement MATERIAL estimation from the
 * user's bar schedule: cutting lengths per diameter → whole 12 m
 * stock lengths with a visible lap/waste allowance, honest BS
 * 4449 tonnage for delivery planning, binding wire from the
 * visible rule, prices from the shared material database
 * (never invented), labour separate.
 *
 * This is ESTIMATION and does NOT design reinforcement.
 */

import { currencySymbolOrCode } from "@/lib/international/currency-format";
import { methodologyText } from "@/lib/calculatorMethodology";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import { useEffect, useState, useMemo, useCallback } from "react";
import Container from "@/components/ui/Container";
import MeasurementTip from "@/components/ui/MeasurementTip";
import MissingFieldsNotice from "@/components/ui/MissingFieldsNotice";
import { useCalculatorFeedback } from "@/hooks/useCalculatorFeedback";
import RecommendedProducts from "@/components/estimation/RecommendedProducts";
import AdSlot from "@/components/ui/AdSlot";
import MarketScopeNotice from "@/components/MarketScopeNotice";
import {
  useMarket,
  useQuoteCurrencyCode,
} from "@/lib/international/market-context";
import {
  resolveMarketRebar,
  type RebarMarketResolution,
} from "@/lib/estimation/structural-market";
import { getConstructionTerm } from "@/lib/globalization/construction-terminology";
import AnimatedBuildSequence from "@/components/tools/AnimatedBuildSequence";
import { REBAR_CAGE_SEQUENCE } from "@/lib/estimation/build-sequence";
import { buildSequenceHowTo } from "@/lib/build-sequence-seo";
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
import { SaveToProjectButton } from "@/components/calculators";
import { BarBendingSchedulePanel } from "@/components/calculators/BarBendingSchedulePanel";
import { useEstimatorDraft } from "@/hooks/useEstimatorDraft";
import { CheckCircle2 } from "lucide-react";
import { useEngineAccess } from "@/lib/use-engine-access";
import { EnginePreviewLock } from "@/components/premium/EnginePreviewLock";
import { formatCurrency } from "@/lib/utils";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import { printQuote } from "@/lib/estimation/quote-export";
import {
  totalWithTransportation,
  transportationRow,
} from "@/lib/estimation/transportation";
import { useTransportation } from "@/hooks/useTransportation";
import TransportationField from "@/components/calculators/TransportationField";
import { QuoteShareButton } from "@/components/calculators/QuoteShareButton";
import { useLanguage } from "@/lib/i18n";
import {
  calculateReinforcement,
  parseReinforcementRules,
  type ReinforcementInput,
  type ReinforcementPriceMap,
  type ReinforcementResult,
} from "@/lib/estimation/reinforcement-engine";
import type {
  EstimationCalcRule,
  EstimationMaterial,
} from "@/types/estimation";
import { NearbySuppliersLink } from "@/components/map/NearbySuppliersLink";
import UnitToggle from "@/components/measurement/UnitToggle";
import { unitShortLabel } from "@/lib/utils";
import { useLengthUnit } from "@/lib/use-length-unit";
import ToolShell from "@/components/tools/ToolShell";

type LenField = "len_12mm_m" | "len_16mm_m" | "len_20mm_m" | "len_25mm_m";

/** Bar bending schedules are written in the unit the site measures in. */
const lenLab = (key: LenField, unit: string): string =>
  LEN_LABELS[key].replace("(m)", `(${unit})`);

const LEN_LABELS: Record<LenField, string> = {
  len_12mm_m: "12 mm (ASTM #4): total cutting length (m)",
  len_16mm_m: "16 mm (ASTM #5): total cutting length (m)",
  len_20mm_m: "20 mm (ASTM #6): total cutting length (m)",
  len_25mm_m: "25 mm (ASTM #8): total cutting length (m)",
};

function fmtN(v: number | null): string {
  return v === null ? "N/A" : v.toLocaleString();
}

interface ReinforcementDraftState {
  lens: Record<LenField, string>;
  labourMode: "none" | "per_tonne" | "lump_sum";
  labourRate: string;
}

const DEFAULT_LENS: Record<LenField, string> = {
  len_12mm_m: "",
  len_16mm_m: "",
  len_20mm_m: "",
  len_25mm_m: "",
};

export default function ReinforcementEstimator() {
  // The bar schedule returns to the empty opening set: the price map and rule
  // rows are the loaded book and stay.
  const resetInputs = () => {
    setLens(DEFAULT_LENS);
    setLabourRate("");
    setSaveState(null);
    setResult(null);
  };
  const { t } = useLanguage();
  const engineAccess = useEngineAccess("/reinforcement");
  const { symbol: displayCurrencySymbol } = useDisplayCurrency();
  const { user } = useAuth();

  const { marketCode, market } = useMarket();

  const quoteCurrencyCode = useQuoteCurrencyCode();
  const reinforcementTerm = getConstructionTerm("reinforcement", marketCode);
  const currencySymbol =
    market?.currencySymbol ||
    displayCurrencySymbol ||
    currencySymbolOrCode(market?.currencyCode ?? "");
  const transportation = useTransportation("reinforcement");
  const currencyCode = quoteCurrencyCode;
  const [rebarMarket, setRebarMarket] = useState<RebarMarketResolution | null>(
    null,
  );
  // Cutting lengths are typed in feet by default and normalised to metres for
  // the bar mass calculation, which works from kg per metre.
  const { unit, setUnit, toMetres } = useLengthUnit("feet");
  const [lens, setLens] = useState<Record<LenField, string>>(DEFAULT_LENS);
  const [labourMode, setLabourMode] = useState<
    "none" | "per_tonne" | "lump_sum"
  >("none");
  const [labourRate, setLabourRate] = useState("");

  const draftState = useMemo<ReinforcementDraftState>(
    () => ({ lens, labourMode, labourRate }),
    [lens, labourMode, labourRate],
  );

  const { isRestored, clearDraft, dismissRestored } =
    useEstimatorDraft<ReinforcementDraftState>(
      "reinforcement_estimator",
      draftState,
      {
        onRestore: (saved) => {
          if (saved?.lens) setLens((prev) => ({ ...prev, ...saved.lens }));
          if (saved?.labourMode) setLabourMode(saved.labourMode);
          if (typeof saved?.labourRate === "string")
            setLabourRate(saved.labourRate);
        },
        showToast: true,
        customToastTitle: "Reinforcement draft restored",
        customToastMessage:
          "Your previous reinforcement inputs were restored from this device.",
      },
    );
  const [result, setResult] = useState<ReinforcementResult | null>(null);
  const [saveState, setSaveState] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const howToMarkup = buildSequenceHowTo({
    name: "Build a reinforcement cage",
    description:
      "Read the bar schedule, cut and bend, place the main bars, tie the links, set the cover with spacers, then inspect before the pour.",
    steps: REBAR_CAGE_SEQUENCE,
    path: "/reinforcement",
    supply: [
      "Main bars to the scheduled diameters",
      "Links and binding wire",
      "Cover spacers",
    ],
    tool: ["Bar bender", "Cutting tools", "Tape measure", "Cover gauge"],
  });

  const [priceMap, setPriceMap] = useState<ReinforcementPriceMap>({});
  const [ruleRows, setRuleRows] = useState<EstimationCalcRule[]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [rulesRes, matsRes, book] = await Promise.all([
        fetchCalcRules("reinforcement"),
        fetchEstimationMaterials(true),
        fetchMarketPriceBook(marketCode),
      ]);
      if (!alive) return;
      const byRef = book.byRef;
      const map: ReinforcementPriceMap = {};
      for (const m of (matsRes.data ?? []) as EstimationMaterial[]) {
        map[m.slug] = byRef.get(m.id) ?? null;
      }
      setPriceMap(map);
      if (marketCode !== "NG") {
        const rebar = await resolveMarketRebar(marketCode);
        if (alive) {
          setPriceMap({ ...map, ...rebar.overrides });
          setRebarMarket(rebar);
        }
      }
      setRuleRows(rulesRes.data as unknown as EstimationCalcRule[]);
    })().catch(() => {});
    return () => {
      alive = false;
    };
  }, [marketCode]);

  const rules = useMemo(
    () => parseReinforcementRules(ruleRows as never),
    [ruleRows],
  );

  const input: ReinforcementInput = useMemo(() => {
    const run = (v: string): number | null => {
      const trimmed = v.trim();
      if (!trimmed) return null;
      const n = Number(trimmed);
      if (!Number.isFinite(n)) return Number.NaN;
      return toMetres(n);
    };
    return {
      len_12mm_m: run(lens.len_12mm_m),
      len_16mm_m: run(lens.len_16mm_m),
      len_20mm_m: run(lens.len_20mm_m),
      len_25mm_m: run(lens.len_25mm_m),
      // The market sets the stock length the merchant sells (12 m, 20 ft,
      // 6 m), which decides how many bars the visitor buys.
      marketCode,
      labour: {
        mode: labourMode,
        per_tonne_rate:
          labourMode === "per_tonne" ? Number(labourRate) || null : null,
        lump_sum: labourMode === "lump_sum" ? Number(labourRate) || null : null,
      },
    };
  }, [lens, labourMode, labourRate, toMetres, marketCode]);

  const run = useCallback(() => {
    const res = calculateReinforcement(input, rules, priceMap);
    setResult(res);
    track("calculator_completed", {
      calculator: "reinforcement",
      incomplete: res.incomplete,
      lines: res.lines.length,
    });
  }, [input, rules, priceMap]);

  // Printable professional quote, worldwide-currency formatted.
  const buildQuote = (): Parameters<typeof printQuote>[0] | null => {
    if (!result?.ok) return null;
    return {
      title: "FRELUX Reinforcement Estimate",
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
        "Estimates are indicative and not a formal quote. Quantities are sized from your structural members and reinforcement rules; unpriced items are reported, never invented.",
    };
  };

  const exportQuote = () => {
    const quote = buildQuote();
    if (!quote) return;
    printQuote(quote, "frelux-reinforcement-estimate.html");
  };

  const save = useCallback(async () => {
    if (!result || !result.ok || saving) return;
    setSaving(true);
    setSaveState(null);
    try {
      const ref = `REBAR-${Date.now()}}}.toString(36).toUpperCase()}`;
      const { data: estimate, error } = await createEstimate({
        estimate_ref: ref,
        user_id: user?.id ?? null,
        client_hash: null,
        calculator_type: "reinforcement",
        project_description: "Reinforcement estimate",
        inputs: input as unknown as Record<string, unknown>,
        calculation_method: "reinforcement_v1",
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
      track("calculator_completed", { calculator: "reinforcement_saved", ref });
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
    <ToolShell
      route="/reinforcement"
      structuredData={howToMarkup}
      methodologyLink={Boolean(result)}
    >
      <Container>
        {isRestored && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-xs sm:text-sm text-foreground shadow-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>
                We restored your previous reinforcement calculation draft from
                your browser.
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  clearDraft();
                  setLens(DEFAULT_LENS);
                  setLabourMode("none");
                  setLabourRate("");
                }}
                className="font-medium text-muted-foreground hover:text-foreground underline cursor-pointer"
              >
                {t("Start fresh")}
              </button>
              <button
                type="button"
                onClick={dismissRestored}
                className="font-medium text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {t("Dismiss")}
              </button>
            </div>
          </div>
        )}

        <MarketScopeNotice />
        {marketCode !== "NG" && (
          <div
            className="mb-6 rounded-lg border border-border bg-muted/40 p-4 text-sm"
            data-testid="trade-price-coverage"
          >
            <p className="font-semibold">Price book coverage ({marketCode})</p>
            <p className="mt-1 text-muted-foreground">
              The {marketCode} price book does not yet cover reinforcement steel
              and binding wire. Prices on this page come from the Nigerian price
              book (disclosed above); adjust them for your market before relying
              on cost totals.
            </p>
          </div>
        )}
        {rebarMarket && marketCode !== "NG" && (
          <div
            className="mb-6 rounded-lg border border-border bg-muted/40 p-4 text-sm"
            data-testid="rebar-price-provenance"
          >
            <p className="font-semibold">
              {reinforcementTerm} prices ({marketCode} book)
            </p>
            <ul className="mt-2 space-y-1 text-muted-foreground">
              {rebarMarket.provenance.map((p) => (
                <li key={p.engineKey}>
                  ✓ {p.engineKey}: {p.materialName} - {p.explanation}
                </li>
              ))}
              {rebarMarket.unresolved.length > 0 && (
                <li>
                  ✗ {rebarMarket.unresolved.join(", ")}: no verified price in
                  the {marketCode} book - reported as unpriced, never the NG
                  price.
                </li>
              )}
            </ul>
          </div>
        )}

        {/* Inputs */}
        <div
          ref={fieldsRef}
          className="mb-8 rounded-lg border bg-card p-5 shadow-sm"
        >
          <div className="mb-4">
            <MeasurementTip what="bar sizes, spacing and units" />
          </div>
          <h3 className="mb-1 font-semibold">
            {reinforcementTerm} schedule: cutting lengths per diameter
          </h3>
          <p className="mb-2 text-xs text-muted-foreground">
            The engine never invents steel. Read the total cutting length per
            diameter from your bar bending schedule (or your engineer's
            estimate). Leave a diameter blank if it isn't used; enter 0 only
            when you explicitly mean none. Bar sizes, spacing and laps are
            structural engineering decisions that must come from your engineer:
            this tool only converts your schedule into purchasable quantities.
          </p>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              Cutting lengths in {unitShortLabel(unit)} by default
            </span>
            <UnitToggle value={unit} onChange={setUnit} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(LEN_LABELS) as LenField[]).map((k) =>
              numberInput(
                `${lenLab(k, unitShortLabel(unit)).replace(": total", ` ${reinforcementTerm.toLowerCase()}: total`)}`,
                lens[k],
                (v) => setLens((l) => ({ ...l, [k]: v })),
              ),
            )}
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
                <option value="per_tonne">
                  {t("Per tonne of steel (rate)")}
                </option>
                <option value="lump_sum">{t("Lump sum")}</option>
              </select>
            </label>
            {labourMode !== "none" &&
              numberInput(
                labourMode === "per_tonne"
                  ? `Rate per tonne (${currencySymbol})`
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
                {engineAccess.canExport && (
                  <button
                    onClick={exportQuote}
                    className="rounded-md border px-4 py-2 text-sm font-medium"
                  >
                    {t("Export quote (PDF)")}
                  </button>
                )}
                <CalculatorResetButton onReset={resetInputs} className="mb-4" />
                <HowCalculatedSection
                  methodologyText={methodologyText("reinforcement")}
                />
                <QuoteShareButton
                  build={buildQuote}
                  kind="Rebar Estimate"
                  link="/reinforcement"
                />
                <SaveToProjectButton
                  calculatorType="reinforcement"
                  calculatorSlug="reinforcement-estimator"
                  calcTitle="Reinforcement estimate"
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
                      category: "steel",
                      quantity: l.quantity ?? 0,
                      unit: l.unit,
                      estimated_price: l.unit_price ?? undefined,
                    }))}
                />
                <NearbySuppliersLink material="reinforcement bars" />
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

        <RecommendedProducts category="rebar" />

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
                aria-label={t("Reinforcement material takeoff")}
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
                  {(engineAccess.limited
                    ? result.lines.slice(0, engineAccess.visibleLines)
                    : result.lines
                  ).map((l) => (
                    <tr key={l.key} className="border-b last:border-0">
                      <td className="p-3 font-medium">{l.label}</td>
                      <td className="p-3" data-testid={`qty-${l.key}`}>
                        {l.quantity === null
                          ? "(provide schedule length)"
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
              {engineAccess.limited && engineAccess.engine && (
                <div className="mb-6">
                  <EnginePreviewLock
                    engine={engineAccess.engine}
                    hiddenLines={engineAccess.hiddenLines(result.lines.length)}
                  />
                </div>
              )}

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
                  {t("Steel mass (delivery planning)")}
                </p>
                <p className="text-xl font-semibold">
                  {result.total_tonnage_kg === null
                    ? "N/A"
                    : `${fmtN(result.total_tonnage_kg)} kg (${fmtN(
                        Math.round((result.total_tonnage_kg / 1000) * 1000) /
                          1000,
                      )} t)`}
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

        <div className="mt-8">
          <CalculatorGuideBlock guide={reinforcementEstimatorGuide} />
        </div>

        <AdSlot slotKey="calculator_native" className="mt-8" />

        {/* How it works */}
        <section className="mt-10 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
          <p className="text-xs font-bold uppercase tracking-[.14em] text-primary">
            Build sequence
          </p>
          <h2 className="mt-2 text-lg font-semibold">
            How a reinforcement cage is built
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Bar sizes, lengths and spacing come from the engineer&apos;s
            schedule, never from this tool. This is the order the cage is
            assembled and checked on site.
          </p>
          <div className="mt-4">
            <AnimatedBuildSequence
              steps={REBAR_CAGE_SEQUENCE}
              kind="cage"
              title="Reinforcement cage build sequence"
              caption="Main bars, links at the scheduled pitch, spacers holding the cover."
            />
          </div>
        </section>

        <section className="mt-10 rounded-lg border bg-muted/30 p-5 text-sm">
          <h2 className="mb-2 font-semibold">
            {t("How this estimator works")}
          </h2>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>
              Your bar schedule's cutting lengths per diameter are converted to
              whole 12 m stock lengths, rounded up, with the visible
              lap/cut/waste allowance shown separately.
            </li>
            <li>
              Tonnage is computed from true cutting lengths using BS 4449
              nominal mass per metre (12 mm 0.888, 16 mm 1.578, 20 mm 2.466, 25
              mm 3.854 kg/m): for delivery planning, not for pricing.
            </li>
            <li>
              Binding wire follows the visible planning rule (kg per tonne).
              Rebar and binding wire use the same shared material records the
              Price Tracker manages, so one price configuration feeds every
              engine.
            </li>
            <li>
              This is material ESTIMATION from your schedule. It does NOT design
              reinforcement: bar sizes, spacing and laps must come from a
              structural engineer.
            </li>
          </ul>
        </section>
        <BarBendingSchedulePanel />
      </Container>
    </ToolShell>
  );
}
