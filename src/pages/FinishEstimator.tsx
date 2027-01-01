import StandaloneEstimateAccuracyFeedback from "@/components/calculators/StandaloneEstimateAccuracyFeedback";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import AdSlot from "@/components/ui/AdSlot";
import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Paintbrush,
  SprayCan,
  Layers,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import MeasurementTip from "@/components/ui/MeasurementTip";
import MissingFieldsNotice from "@/components/ui/MissingFieldsNotice";
import { useCalculatorFeedback } from "@/hooks/useCalculatorFeedback";
import { WorkWeatherBanner } from "@/components/ui/WorkWeatherBanner";
import ResultCard from "@/components/ui/ResultCard";
import {
  calculateFinish,
  getFinishTypeLabel,
  getFinishTypeDescription,
  getDefaultCoats,
  dbToFinishMaterialConfig,
  type FinishType,
  type FinishCalcResult,
  type FinishMaterialConfig,
} from "@/lib/finish-calc";
import {
  fetchFinishTypes,
  fetchSiteSettings,
  saveUserProject,
  logAnalyticsEvent,
} from "@/lib/queries";
import {
  calculateScreedingArea,
  validateScreedingInput,
  formatCurrency,
  formatNumber,
  unitShortLabel,
} from "@/lib/utils";
import { track } from "@/lib/analytics";
import { useSeoOfferCurrency } from "@/lib/international/market-context";
import { useSeo } from "@/lib/seo";
import { useCalcDefaults } from "@/lib/use-calc-defaults";
import {
  HowCalculatedSection,
  EstimateDisclaimer,
  ReportCalculationIssue,
} from "@/components/calculators";
import type {
  ScreedingCalcInput,
  ScreedingCalcResult,
  Unit,
  OpeningDimensions,
} from "@/types";
import SaveToProjectButton from "@/components/calculators/SaveToProjectButton";
import LabourCostSection from "@/components/labour/LabourCostSection";
import { useLabourConfig } from "@/components/labour/LabourCostSection";
import { useMarket } from "@/lib/international/market-context";
import { resolveMarketRoomUnit } from "@/lib/international/room-unit-defaults";
import { calculateLabourCost } from "@/lib/labour";
import { printQuote, type QuoteOptions } from "@/lib/estimation/quote-export";
import {
  totalWithTransportation,
  transportationRow,
  type TransportationChoice,
} from "@/lib/estimation/transportation";
import { useTransportation } from "@/hooks/useTransportation";
import TransportationField from "@/components/calculators/TransportationField";
import { quoteToShareable } from "@/lib/estimate-sharing";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import type { DbFinishType, DbSiteSettings } from "@/types/database";
import { RelatedTools, CALC_LINKS } from "@/components/seo/SeoSections";
import { monitoredCalc } from "@/lib/calculator-monitor";
import { Button } from "@/components/ui/shadcn/button";
import UnitToggle from "@/components/measurement/UnitToggle";
import { useLanguage } from "@/lib/i18n";
import {
  useProjectLocationCurrency,
  type FreluxLocation,
} from "@/lib/location-intelligence";
import { NearbySuppliersLink } from "@/components/map/NearbySuppliersLink";
import { NumericInput } from "@/components/ui/NumericInput";
import { useAreaUnit, useMarketAreaUnit } from "@/lib/use-length-unit";

// Default door/window dims now from admin calc rules via useCalcDefaults

const finishTypeMeta: Record<
  FinishType,
  { icon: typeof Paintbrush; color: string }
> = {
  painting: { icon: Paintbrush, color: "text-blue-600" },
  tyrolene: { icon: SprayCan, color: "text-amber-600" },
  grafitex: { icon: Layers, color: "text-emerald-600" },
};

interface PassedState {
  /** Canonical project location (location-intelligence) passed via router state. */
  projectLocation?: FreluxLocation | null;
}

// Printable professional quote, market-currency formatted.

type AreaFormatter = (m2: number) => string;
/** Fallback for quote builders called outside a page: plain square metres. */
const plainArea: AreaFormatter = (m2) => `${formatNumber(m2)} m²`;

function finishQuoteOptions(
  args: {
    finishLabel: string;
    result: FinishCalcResult;
    labourCost: number;
    currencySymbol: string;
  },
  area: AreaFormatter = plainArea,
  transportation?: TransportationChoice,
): QuoteOptions {
  const { result, labourCost, currencySymbol } = args;
  const fmt = (v: number) => formatCurrency(v, currencySymbol);
  return {
    title: `FRELUX ${args.finishLabel} Estimate`,
    subtitle: `Generated ${new Date().toLocaleDateString()} · ${area(args.result.area)} · ${args.result.coats} coat(s)`,
    metaRows: [
      ["Finish", args.finishLabel],
      ["Area", area(args.result.area)],
      ["Coats", String(result.coats)],
      ["Waste margin", `${result.wasteMargin}%`],
    ],
    lines: result.materials.map((m) => ({
      label: m.name,
      quantity: String(m.packagesNeeded),
      unit: m.packageUnit,
      unit_price: "included",
      line_total: fmt(m.cost),
    })),
    totals: [
      { label: "Material cost", value: fmt(result.materialCost) },
      {
        label: "Labour",
        value: labourCost > 0 ? fmt(labourCost) : "(not included)",
      },
      ...(transportationRow(transportation, fmt)
        ? [
            {
              label: "Transportation",
              value: transportationRow(transportation, fmt)!.value,
            },
          ]
        : []),
      {
        label: "Grand total",
        value: fmt(
          totalWithTransportation(
            result.totalCost + labourCost,
            transportation,
          ),
        ),
        strong: true,
      },
    ],
    warnings: result.warnings ?? [],
    footer:
      "Estimates are indicative and not a formal quote. Quantities include the configured waste margin; prices come from the configured material database.",
  };
}

function exportFinishQuote(
  args: Parameters<typeof finishQuoteOptions>[0],
  area: AreaFormatter = plainArea,
  transportation?: TransportationChoice,
) {
  printQuote(
    finishQuoteOptions(args, area, transportation),
    "frelux-finish-estimate.html",
  );
}

export default function FinishEstimator({
  embedded = false,
}: { embedded?: boolean } = {}) {
  const resetInputs = () => {
    setAreaInput({
      method: "full_room",
      roomLength: 0,
      roomWidth: 0,
      wallWidth: 0,
      wallCount: 1,
      wallHeight: 0,
      doors: 0,
      doorDims: defaultDoorDims,
      windows: 0,
      windowDims: defaultWindowDims,
      unit: resolveMarketRoomUnit(market, "meters"),
    });
    setCoats(2);
    setWasteMargin(10);
    setErrors({});
    setSaved(false);
    setResult(null);
  };
  const { t } = useLanguage();
  // Areas are shown in the market's unit; the engine stays in square metres.
  const areaUnit = useAreaUnit(useMarketAreaUnit());
  const area = (m2: number) =>
    `${formatNumber(areaUnit.fromSqm(m2))} ${areaUnit.label}`;

  const { marketCode, market } = useMarket();
  const { defaults: calcDefaults } = useCalcDefaults("finish");
  const passed = (useLocation().state as PassedState | null) ?? {};
  const defaultDoorDims: OpeningDimensions = {
    width: calcDefaults.doorWidthM,
    height: calcDefaults.doorHeightM,
  };
  const defaultWindowDims: OpeningDimensions = {
    width: calcDefaults.windowWidthM,
    height: calcDefaults.windowHeightM,
  };
  const seoOfferCurrency = useSeoOfferCurrency();
  useSeo(
    !embedded
      ? {
          title:
            "Finish Estimator, Painting, Tyrolene & Grafitex Cost Calculator",
          description:
            "Estimate material quantities and costs for wall finishes including Painting, Tyrolene, and Grafitex. Based on real coverage rates and package sizes.",
          canonicalPath: "/finish-estimator",
          ogType: "website",
          structuredData: {
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: "FRELUX Finish Estimator",
            applicationCategory: "BusinessApplication",
            operatingSystem: "Web",
            offers: {
              "@type": "Offer",
              price: "0",
              priceCurrency: seoOfferCurrency,
            },
          },
        }
      : null,
  );

  const [finishTypes, setFinishTypes] = useState<DbFinishType[]>([]);
  const [settings, setSettings] = useState<DbSiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedFinish, setSelectedFinish] = useState<FinishType>("painting");
  const [result, setResult] = useState<FinishCalcResult | null>(null);

  // Labour follows the site-wide labour layer so international
  // visitors get a complete estimate, not materials alone.
  const transportation = useTransportation("finish");
  const { config: labourConfig, setConfig: setLabourConfig } = useLabourConfig(
    "global",
    marketCode,
  );
  const labourCost = result
    ? calculateLabourCost(labourConfig, result.area)
    : 0;

  const [saved, setSaved] = useState(false);

  // Regional data flow: project location -> market profile -> currency.
  const {
    currencyCode: projectCurrencyCode,
    currencySymbol: projectCurrencySymbol,
  } = useProjectLocationCurrency(passed.projectLocation ?? null);
  const currencySymbol =
    projectCurrencySymbol ?? market?.currencySymbol ?? settings?.default_currency_symbol ?? "₦";
  const currency =
    projectCurrencyCode ?? market?.currencyCode ?? settings?.default_currency ?? "NGN";

  const [areaInput, setAreaInput] = useState<ScreedingCalcInput>({
    method: "full_room",
    roomLength: 0,
    roomWidth: 0,
    wallWidth: 0,
    wallCount: 1,
    wallHeight: 0,
    doors: 0,
    doorDims: defaultDoorDims,
    windows: 0,
    windowDims: defaultWindowDims,
    unit: resolveMarketRoomUnit(market, "meters"),
  });
  // First-visit market detection can resolve after first render: sync the
  // pristine input's unit to the market default without touching edits.
  const appliedRoomUnitRef = useRef(resolveMarketRoomUnit(market, "meters"));
  useEffect(() => {
    const roomUnit = resolveMarketRoomUnit(market, "meters");
    if (roomUnit === appliedRoomUnitRef.current) return;
    const previous = appliedRoomUnitRef.current;
    appliedRoomUnitRef.current = roomUnit;
    setAreaInput((s) => (s.unit === previous ? { ...s, unit: roomUnit } : s));
  }, [market]);

  const [coats, setCoats] = useState(2);
  const [wasteMargin, setWasteMargin] = useState(10);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mountedRef = useRef(true);
  useEffect(() => {
    async function load() {
      setLoading(true);
      const [ftRes, settingsRes] = await Promise.all([
        fetchFinishTypes(),
        fetchSiteSettings(),
      ]);
      if (ftRes.error) {
        console.warn("[finish-estimator] finish types unavailable:", ftRes.error);
      } else setFinishTypes(ftRes.data);

      if (settingsRes.data) setSettings(settingsRes.data);
      setLoading(false);
    }
    load();
    track("finish_estimator_opened", {});
    logAnalyticsEvent("finish_estimator_opened", {});

    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Update coats when finish type changes
  useEffect(() => {
    setCoats(getDefaultCoats(selectedFinish));
    setResult(null);
  }, [selectedFinish]);

  function updateArea<K extends keyof ScreedingCalcInput>(
    key: K,
    value: ScreedingCalcInput[K],
  ) {
    setAreaInput((prev) => ({ ...prev, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
    setResult(null);
  }

  function compute() {
    const e = validateScreedingInput(areaInput);
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    const areaResult: ScreedingCalcResult = calculateScreedingArea(areaInput);
    const area = areaResult.netScreedingArea;
    if (area <= 0) {
      setErrors({ area: "Net area must be greater than 0" });
      return;
    }

    // Get materials for the selected finish type from DB, or fall back to defaults
    const dbMaterials = finishTypes.filter((ft) => ft.slug === selectedFinish);
    const materials: FinishMaterialConfig[] =
      dbMaterials.length > 0 ? dbMaterials.map(dbToFinishMaterialConfig) : [];

    const calcResult = monitoredCalc("Finish Calculator", () =>
      calculateFinish({
        finishType: selectedFinish,
        area,
        coats,
        wasteMargin,
        materials: materials.length > 0 ? materials : undefined,
        currency,
        currencySymbol,
      }),
    );

    setResult(calcResult);
    setSaved(false);
    track("finish_estimate_completed", {
      finishType: selectedFinish,
      area,
      coats,
    });
    logAnalyticsEvent("finish_estimate_completed", {
      finishType: selectedFinish,
      area,
      coats,
    });
  }

  async function handleSave() {
    if (!result) return;
    const name = `${getFinishTypeLabel(selectedFinish)}, ${area(result.area)}`;
    const { error } = await saveUserProject(
      name,
      "custom",
      { finishType: selectedFinish, areaInput, coats, wasteMargin, result },
      undefined,
    );
    if (error) {
      setErrors({ save: error });
      return;
    }
    setSaved(true);
  }

  function startOver() {
    setResult(null);
    setSaved(false);
    setErrors({});
  }

  const finishTypesList: FinishType[] = ["painting", "tyrolene", "grafitex"];

  const { fieldsRef, resultsRef, missing, handleCalculate } =
    useCalculatorFeedback<HTMLDivElement>();

  return (
    <>
      {!embedded && (
        <>
          <PageHeader
            eyebrow="Estimate"
            title={t("Finish Estimator")}
            subtitle="Calculate material quantities and costs for Painting, Tyrolene, and Grafitex wall finishes."
            breadcrumbs={[
              { label: "Home", path: "/" },
              { label: "Calculators", path: "/construction-tools" },
              { label: "Finish Estimator" },
            ]}
          />
          <WorkWeatherBanner workType="finishing" />
        </>
      )}

      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        {loading && (
          <div className="flex items-center justify-center py-20">
            <Loader2
              aria-hidden="true"
              className="h-8 w-8 animate-spin text-brand-purple"
            />
            <span className="ml-3 text-sm text-muted-foreground">
              {t("Loading finish types...")}
            </span>
          </div>
        )}


        {!loading && !result && (
          <div className="space-y-8">
            {/* Step 1: Finish Type Selection */}
            <div className="calc-card card p-6 sm:p-8 dark:border-white/5 dark:bg-card">
              <h2 className="font-display text-lg font-bold text-foreground">
                {t("Choose finish type")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("Select the wall finish you want to estimate.")}
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                {finishTypesList.map((ft) => {
                  const meta = finishTypeMeta[ft];
                  const Icon = meta.icon;
                  const selected = selectedFinish === ft;
                  return (
                    <Button
                      variant="ghost"
                      key={ft}
                      type="button"
                      onClick={() => setSelectedFinish(ft)}
                      className={
                        "select-card flex whitespace-normal min-w-0 h-auto flex-col items-start gap-3 rounded-xl border p-4 text-left " +
                        (selected
                          ? "select-card-active border-brand-purple bg-primary/5 ring-2 ring-brand-purple/20"
                          : "border-border hover:border-border")
                      }
                    >
                      <span
                        className={
                          "inline-flex h-10 w-10 items-center justify-center rounded-lg " +
                          (selected
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted " + meta.color)
                        }
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span>
                        <span className="block text-sm font-semibold text-foreground">
                          {getFinishTypeLabel(ft)}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {getFinishTypeDescription(ft)}
                        </span>
                      </span>
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Area Input */}
            <div className="calc-card card p-6 sm:p-8 dark:border-white/5 dark:bg-card">
              <h2 className="font-display text-lg font-bold text-foreground">
                {t("Surface area")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(
                  "Enter your wall dimensions to calculate the paintable area.",
                )}
              </p>
              <div className="mt-3">
                <MeasurementTip what="measurement unit and finish type" />
              </div>

              <div className="mt-6 space-y-5">
                {/* Method toggle */}
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    type="button"
                    onClick={() => updateArea("method", "full_room")}
                    className={
                      "flex-1 rounded-lg border px-4 py-2.5 text-sm font-medium transition-all " +
                      (areaInput.method === "full_room"
                        ? "border-brand-purple bg-primary/5 text-brand-purple"
                        : "border-border text-muted-foreground hover:border-border")
                    }
                  >
                    {t("Full Room")}
                  </Button>
                  <Button
                    variant="ghost"
                    type="button"
                    onClick={() => updateArea("method", "individual_wall")}
                    className={
                      "flex-1 rounded-lg border px-4 py-2.5 text-sm font-medium transition-all " +
                      (areaInput.method === "individual_wall"
                        ? "border-brand-purple bg-primary/5 text-brand-purple"
                        : "border-border text-muted-foreground hover:border-border")
                    }
                  >
                    {t("Individual Wall")}
                  </Button>
                </div>

                {/* Unit toggle */}
                <div className="flex gap-2">
                  <UnitToggle
                    value={areaInput.unit}
                    onChange={(u) => updateArea("unit", u)}
                  />
                </div>

                {/* Dimensions */}
                {areaInput.method === "full_room" ? (
                  <div ref={fieldsRef} className="grid grid-cols-2 gap-4">
                    <div>
                      <label
                        className="section-label"
                        htmlFor="finish-room-length"
                      >
                        Room Length ({unitShortLabel(areaInput.unit)})
                      </label>
                      <NumericInput
                        id="finish-room-length"
                        value={areaInput.roomLength || ""}
                        placeholder="0"
                        onValueChange={(n) => updateArea("roomLength", n)}
                        className="input-field"
                      />
                      {errors.roomLength && (
                        <p className="mt-1 text-xs text-red-500">
                          {errors.roomLength}
                        </p>
                      )}
                    </div>
                    <div>
                      <label
                        className="section-label"
                        htmlFor="finish-room-width"
                      >
                        Room Width ({unitShortLabel(areaInput.unit)})
                      </label>
                      <NumericInput
                        id="finish-room-width"
                        value={areaInput.roomWidth || ""}
                        placeholder="0"
                        onValueChange={(n) => updateArea("roomWidth", n)}
                        className="input-field"
                      />
                      {errors.roomWidth && (
                        <p className="mt-1 text-xs text-red-500">
                          {errors.roomWidth}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label
                        className="section-label"
                        htmlFor="finish-wall-width"
                      >
                        Wall Width ({unitShortLabel(areaInput.unit)})
                      </label>
                      <NumericInput
                        id="finish-wall-width"
                        value={areaInput.wallWidth || ""}
                        placeholder="0"
                        onValueChange={(n) => updateArea("wallWidth", n)}
                        className="input-field"
                      />
                      {errors.wallWidth && (
                        <p className="mt-1 text-xs text-red-500">
                          {errors.wallWidth}
                        </p>
                      )}
                    </div>
                    <div>
                      <label
                        className="section-label"
                        htmlFor="finish-wall-count"
                      >
                        {t("Number of Walls")}
                      </label>
                      <NumericInput
                        id="finish-wall-count"
                        className="input-field"
                        value={areaInput.wallCount || ""}
                        onValueChange={(n) =>
                          updateArea("wallCount", Math.round(n) || 1)
                        }
                        placeholder="1"
                        min={1}
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label
                      className="section-label"
                      htmlFor="finish-wall-height"
                    >
                      Wall Height ({unitShortLabel(areaInput.unit)})
                    </label>
                    <NumericInput
                      id="finish-wall-height"
                      value={areaInput.wallHeight || ""}
                      placeholder="0"
                      onValueChange={(n) => updateArea("wallHeight", n)}
                      className="input-field"
                    />
                    {errors.wallHeight && (
                      <p className="mt-1 text-xs text-red-500">
                        {errors.wallHeight}
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="section-label" htmlFor="finish-doors">
                        {t("Doors")}
                      </label>
                      <NumericInput
                        id="finish-doors"
                        value={areaInput.doors || ""}
                        min={0}
                        placeholder="0"
                        onValueChange={(n) => updateArea("doors", n)}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="section-label" htmlFor="finish-windows">
                        {t("Windows")}
                      </label>
                      <NumericInput
                        id="finish-windows"
                        value={areaInput.windows || ""}
                        min={0}
                        placeholder="0"
                        onValueChange={(n) => updateArea("windows", n)}
                        className="input-field"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Coats & Waste */}
              <div className="mt-6 grid grid-cols-2 gap-4 border-t border-border/50 pt-6">
                <div>
                  <label className="section-label" htmlFor="finish-coats">
                    {t("Number of Coats")}
                  </label>
                  <NumericInput
                    inputMode="numeric"
                    id="finish-coats"
                    className="input-field"
                    value={coats}
                    onValueChange={(v) =>
                      setCoats(Math.max(1, Math.round(v) || 1))
                    }
                    min={1}
                    max={10}
                  />
                </div>
                <div>
                  <label
                    className="section-label"
                    htmlFor="finish-waste-margin"
                  >
                    Waste Margin (%)
                  </label>
                  <input
                    id="finish-waste-margin"
                    type="number"
                    className="input-field"
                    value={wasteMargin}
                    onChange={(e) =>
                      setWasteMargin(
                        Math.max(
                          0.1,
                          Math.min(100, parseFloat(e.target.value) || 10),
                        ),
                      )
                    }
                    min="0.1"
                    max="100"
                    step="0.1"
                  />
                </div>
              </div>

              <Button
                variant="default"
                type="button"
                onClick={() => handleCalculate(compute)}
                className="btn-glow mt-6 w-full"
                disabled={loading}
              >
                {t("Calculate Estimate")}
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Button>
              <div className="mt-3">
                <MissingFieldsNotice fields={missing} />
              </div>
              {errors.area && (
                <p className="mt-2 text-center text-xs text-red-500">
                  {errors.area}
                </p>
              )}
            </div>
          </div>
        )}

        {!loading && result && (
          <div ref={resultsRef} className="space-y-6">
            {(result.warnings ?? []).length > 0 && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-400">
                <p className="mb-1 font-medium">
                  Configuration incomplete, estimate may be understated:
                </p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {(result.warnings ?? []).map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
            <ResultCard
              title={`${getFinishTypeLabel(result.finishType)} Estimate`}
              subtitle={`${area(result.area)}, ${result.coats} coat${result.coats > 1 ? "s" : ""}, ${result.wasteMargin}% waste`}
              stats={[
                {
                  label: "Surface Area",
                  value: area(result.area),
                  highlight: true,
                },
                {
                  label: "Material Cost",
                  value: formatCurrency(result.materialCost, currencySymbol),
                },
                { label: "Labour", value: result.labourNote },
                {
                  label: "Materials",
                  value: `${result.materials.length} type${result.materials.length > 1 ? "s" : ""}`,
                },
              ]}
              grandTotal={result.totalCost}
              currencySymbol={currencySymbol}
              onSave={handleSave}
              onRecalculate={startOver}
            >
              <div className="mb-4 flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    result &&
                    exportFinishQuote(
                      {
                        finishLabel: getFinishTypeLabel(selectedFinish),
                        result,
                        labourCost,
                        currencySymbol,
                      },
                      undefined,
                      transportation.choice,
                    )
                  }
                  className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
                >
                  {t("Export quote (PDF)")}
                </button>
                <CalculatorResetButton onReset={resetInputs} className="mb-4" />
                <ShareEstimateButton
                  showPdf={false}
                  estimate={quoteToShareable(
                    finishQuoteOptions(
                      {
                        finishLabel: getFinishTypeLabel(selectedFinish),
                        result,
                        labourCost,
                        currencySymbol,
                      },
                      undefined,
                      transportation.choice,
                    ),
                    "/finish-estimator",
                  )}
                  compact
                />
                <SaveToProjectButton
                  calculatorType="finish"
                  calculatorSlug="finish-estimator"
                  calcTitle={`Finish: ${area(result.area)}`}
                  calcData={
                    { ...areaInput, ...result } as Record<string, unknown>
                  }
                  resultSummary={
                    {
                      area: result.area,
                      coats: result.coats,
                      totalCost: result.totalCost,
                      materialCost: result.materialCost,
                    } as Record<string, unknown>
                  }
                  materials={result.materials.map((m) => ({
                    name: m.name,
                    category: "finish",
                    quantity: m.packagesNeeded,
                    unit: "packages",
                  }))}
                  compact
                  label="Save to Project Workspace"
                />
                <NearbySuppliersLink material="wall finishes" />
              </div>
              {/* Material Breakdown */}
              <div className="mt-6 space-y-4">
                <h4 className="text-sm font-bold text-foreground">
                  {t("Material Breakdown")}
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs text-muted-foreground">
                        <th className="pb-2 font-medium">{t("Material")}</th>
                        <th className="pb-2 text-right font-medium">
                          {t("Qty Needed")}
                        </th>
                        <th className="pb-2 text-right font-medium">
                          {t("Packages")}
                        </th>
                        <th className="pb-2 text-right font-medium">
                          {t("Cost")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.materials.map((mat, i) => (
                        <tr
                          key={i}
                          className="border-b border-border/50 last:border-0"
                        >
                          <td className="py-3">
                            <span className="font-medium text-foreground">
                              {mat.name}
                            </span>
                            {mat.isBase && (
                              <span className="ml-2 text-xs text-muted-foreground">
                                {t("Base")}
                              </span>
                            )}
                            {mat.isFinishing && (
                              <span className="ml-2 text-xs text-muted-foreground">
                                {t("Finishing")}
                              </span>
                            )}
                          </td>
                          <td className="py-3 text-right text-muted-foreground">
                            {formatNumber(mat.quantityWithWaste)}{" "}
                            {mat.coverageUnit}
                          </td>
                          <td className="py-3 text-right text-muted-foreground">
                            {mat.packagesNeeded} × {mat.packageSize}
                            {mat.packageUnit}
                          </td>
                          <td className="py-3 text-right font-medium text-foreground">
                            {formatCurrency(mat.cost, currencySymbol)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Labour: complete the estimate to the very end */}
                <LabourCostSection
                  market={marketCode}
                  estimatorKey="global"
                  config={labourConfig}
                  onChange={setLabourConfig}
                  currencySymbol={currencySymbol}
                  area={result.area}
                />

                {/* Cost Summary */}
                <div className="rounded-xl bg-muted/50 p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      {t("Total Materials")}
                    </span>
                    <span className="font-semibold text-foreground">
                      {formatCurrency(result.materialCost, currencySymbol)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      {t("Total Labour")}
                    </span>
                    <span className="font-semibold text-foreground">
                      {labourCost > 0
                        ? formatCurrency(labourCost, currencySymbol)
                        : "Use the labour section above to add it."}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-border pt-2 text-sm">
                    <span className="font-bold text-foreground">
                      {t("Grand Total (materials + labour)")}
                    </span>
                    <span className="font-bold text-brand-purple">
                      {formatCurrency(
                        result.totalCost + labourCost,
                        currencySymbol,
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </ResultCard>

            {saved && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
                <p>
                  {t(
                    "Estimate saved to your projects. Find it in My Projects.",
                  )}
                </p>
              </div>
            )}

            {errors.save && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <p>{errors.save}</p>
              </div>
            )}

            <HowCalculatedSection
              methodologyText={(calcDefaults.howCalculatedText as string) || ""}
              assumptions={[
                {
                  label: "Finish type",
                  value: getFinishTypeLabel(result.finishType),
                },
                { label: "Coats", value: `${result.coats}` },
                { label: "Waste margin", value: `${result.wasteMargin}%` },
                {
                  label: "Surface area",
                  value: area(result.area),
                },
              ]}
            />
            <StandaloneEstimateAccuracyFeedback />
            <EstimateDisclaimer text={calcDefaults.estimateDisclaimer} />
            <AdSlot slotKey="calculator_mid" className="mt-8" />
            <AdSlot slotKey="calculator_native" className="mt-8" />
            <ReportCalculationIssue
              calculatorType="finish"
              userInput={{
                finishType: result.finishType,
                coats: result.coats,
                wasteMargin: result.wasteMargin,
              }}
              actualResult={{
                area: result.area,
                materialCost: result.materialCost,
                totalCost: result.totalCost,
              }}
            />
          </div>
        )}

        {/* No saved product data (none published, or it could not load):
            the calculator runs on its built-in coverage rates. Visitors get
            one calm note; the raw load error goes to the console only. */}
        {!loading && !result && finishTypes.length === 0 && (
          <div
            role="note"
            className="mt-6 rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground"
          >
            <p className="font-medium text-foreground">
              {t("Product coverage and prices are not available right now")}
            </p>
            <p className="mt-1 text-xs">
              {t(
                "This page can still work out your wall area, but it cannot list tins, bags or costs without product data. For a full materials and cost estimate, use the",
              )}{" "}
              <Link
                to="/wall-finish-estimator"
                className="font-medium text-brand-purple underline underline-offset-2"
              >
                {t("Wall Finish Estimator")}
              </Link>
              .
            </p>
          </div>
        )}
      </div>
      {!embedded && (
        <RelatedTools
          links={[
            CALC_LINKS.paintCalculator,
            CALC_LINKS.finishEstimator,
            CALC_LINKS.paintCalculator,
            CALC_LINKS.buildToRoof,
            CALC_LINKS.buildToRoof,
            CALC_LINKS.imageEstimator,
          ]}
        />
      )}
    </>
  );
}
