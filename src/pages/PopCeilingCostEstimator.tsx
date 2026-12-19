import {
  FieldHelper,
  type GuidanceKey,
} from "@/components/calculators/InputHelper";
import { NumericInput } from "@/components/ui/NumericInput";
import StandaloneEstimateAccuracyFeedback from "@/components/calculators/StandaloneEstimateAccuracyFeedback";
import { methodologyText } from "@/lib/calculatorMethodology";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import AdSlot from "@/components/ui/AdSlot";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { ArrowRight, Loader2, CheckCircle2 } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import MeasurementTip from "@/components/ui/MeasurementTip";
import MissingFieldsNotice from "@/components/ui/MissingFieldsNotice";
import { useCalculatorFeedback } from "@/hooks/useCalculatorFeedback";
import { calculatePopCeiling } from "@/lib/pop-tile-calc";
import { useSeoOfferCurrency } from "@/lib/international/market-context";
import { track } from "@/lib/analytics";
import {
  logAnalyticsEvent,
  fetchPopMaterials,
  fetchSiteSettings,
  saveUserProject,
} from "@/lib/queries";
import { formatNumber, formatCurrency, unitShortLabel } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import {
  useProjectLocationCurrency,
  type FreluxLocation,
} from "@/lib/location-intelligence";
import { useSeo } from "@/lib/seo";
import { useCalcDefaults } from "@/lib/use-calc-defaults";
import {
  EstimateDisclaimer,
  ReportCalculationIssue,
} from "@/components/calculators";
import type { PopCalcInput, PopCalcResult, Unit } from "@/types";
import type { DbPopMaterial, DbSiteSettings } from "@/types/database";
// Engine integration
import { useEngineFeatures } from "@/lib/measurement";
import {
  EngineConfidenceBadge,
  EngineExplanationPanel,
  EngineMaterialSummaryCard,
} from "@/components/engine";

import { RelatedTools, CALC_LINKS } from "@/components/seo/SeoSections";
import { FaqItemsWithSchema } from "@/components/seo/ToolFaqs";
import { PopCeilingCostEstimatorSeo } from "@/components/seo/SeoContent";
import LabourCostSection, {
  useLabourConfig,
} from "@/components/labour/LabourCostSection";
import { useMarket } from "@/lib/international/market-context";
import { resolveMarketRoomUnit } from "@/lib/international/room-unit-defaults";
import { calculateLabourCost } from "@/lib/labour";
import { monitoredCalc } from "@/lib/calculator-monitor";
import SaveToProjectButton from "@/components/calculators/SaveToProjectButton";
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
import { SITE_URL } from "@/lib/seo";
import { Button } from "@/components/ui/shadcn/button";
import UnitToggle from "@/components/measurement/UnitToggle";
import { useLanguage } from "@/lib/i18n";
import { NearbySuppliersLink } from "@/components/map/NearbySuppliersLink";
import { useWasteBridge } from "@/lib/waste/use-waste-settings";
import { useAreaUnit, useMarketAreaUnit } from "@/lib/use-length-unit";
interface PassedState {
  ceilingArea?: number;
  workflow?: string;
  grandTotal?: number;
  /** Canonical project location (location-intelligence) passed via router state. */
  projectLocation?: FreluxLocation | null;
}

// Printable professional quote, market-currency formatted.

type AreaFormatter = (m2: number) => string;
/** Fallback for quote builders called outside a page: plain square metres. */
const plainArea: AreaFormatter = (m2) => `${formatNumber(m2)} m²`;

function popQuoteOptions(
  result: {
    ceilingArea: number;
    wasteAmount: number;
    materialCost: number;
    equipmentCost: number;
    labourCost: number;
    grandTotal: number;
    currencySymbol: string;
    materials: {
      name: string;
      unit: string;
      category?: string;
      packagesNeeded: number;
      cost: number;
      quantity: number;
    }[];
    warnings?: string[];
  },
  area: AreaFormatter = plainArea,
  transportation?: TransportationChoice,
): QuoteOptions {
  return {
    title: "FRELUX POP Ceiling Estimate",
    subtitle: `Generated ${new Date().toLocaleDateString()} · ${result.materials.length} material line(s)`,
    metaRows: [
      ["Ceiling area", `${area(result.ceilingArea)}`],
      ["Waste allowance", `${area(result.wasteAmount)}`],
      ["Materials", String(result.materials.length)],
    ],
    lines: result.materials.map((m) => ({
      label: m.name,
      quantity: formatNumber(m.packagesNeeded),
      unit: m.unit,
      unit_price: "included",
      line_total: formatCurrency(m.cost, result.currencySymbol),
      detail:
        m.category === "equipment"
          ? `${formatNumber(m.quantity)} ${m.unit} of hire`
          : `${formatNumber(m.quantity)} needed incl. waste`,
    })),
    totals: [
      {
        label: "Material cost",
        value: formatCurrency(result.materialCost, result.currencySymbol),
      },
      ...(result.equipmentCost > 0
        ? [
            {
              label: "Equipment hire",
              value: formatCurrency(
                result.equipmentCost,
                result.currencySymbol,
              ),
            },
          ]
        : []),
      {
        label: "Labour",
        value: formatCurrency(result.labourCost, result.currencySymbol),
      },
      ...(transportationRow(transportation, (v) =>
        formatCurrency(v, result.currencySymbol),
      )
        ? [
            {
              label: "Transportation",
              value: transportationRow(transportation, (v) =>
                formatCurrency(v, result.currencySymbol),
              )!.value,
            },
          ]
        : []),
      {
        label: "Grand total",
        value: formatCurrency(
          totalWithTransportation(result.grandTotal, transportation),
          result.currencySymbol,
        ),
        strong: true,
      },
    ],
    warnings: result.warnings ?? [],
    footer:
      "Estimates are indicative and not a formal quote. Package quantities include the configured waste margin; prices come from the configured material database.",
  };
}

function exportPopQuote(
  args: Parameters<typeof popQuoteOptions>[0],
  area: AreaFormatter = plainArea,
  transportation?: TransportationChoice,
) {
  printQuote(
    popQuoteOptions(args, area, transportation),
    "frelux-pop-ceiling-estimate.html",
  );
}

export default function PopCeilingCostEstimator({
  embedded = false,
}: { embedded?: boolean } = {}) {
  const { t } = useLanguage();
  // Areas are shown in the market's unit; the engine stays in square metres.
  const areaUnit = useAreaUnit(useMarketAreaUnit());
  const area = (m2: number) =>
    `${formatNumber(areaUnit.fromSqm(m2))} ${areaUnit.label}`;

  const { marketCode, market } = useMarket();
  const { defaults: calcDefaults } = useCalcDefaults("pop_ceiling_cost");
  const { fieldsRef, resultsRef, missing, handleCalculate } =
    useCalculatorFeedback<HTMLDivElement>();

  const seoOfferCurrency = useSeoOfferCurrency();
  useSeo(
    !embedded
      ? {
          title: "POP Ceiling Cost Calculator: Bags, Boards & Labour",
          description:
            "Estimate the full cost of your POP ceiling project: materials and waste, with an optional labour section priced at your own rates.",
          canonicalPath: "/pop-ceiling-cost-estimator",
          ogType: "website",
          structuredData: {
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: "FRELUX POP Ceiling Cost Estimator",
            description:
              "Estimate the full cost of your POP ceiling project: materials and waste, with an optional labour section priced at your own rates.",
            url: `${SITE_URL}/pop-ceiling-cost-estimator`,
            applicationCategory: "CalculatorApplication",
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

  const location = useLocation();
  const passed = (location.state as PassedState | null) ?? {};
  const { user } = useAuth();

  const [materials, setMaterials] = useState<DbPopMaterial[]>([]);
  // True when the visitor's market has no verified ceiling system and
  // the NG reference materials were used instead (never silent).
  const [usingNgReference, setUsingNgReference] = useState(false);
  // Market without a configured ceiling system: no NG substitution is
  // applied automatically (owner-approved 2026-10-24). The user can
  // explicitly opt into the Nigerian reference workflow.
  const [marketNotConfigured, setMarketNotConfigured] = useState(false);
  const [settings, setSettings] = useState<DbSiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const transportation = useTransportation("pop-ceiling-cost");
  const { config: labourConfig, setConfig: setLabourConfig } = useLabourConfig(
    "pop_ceiling",
    marketCode,
  );
  const [result, setResult] = useState<PopCalcResult | null>(null);
  // Engine features
  const engine = useEngineFeatures({ calculatorType: "pop_ceiling_cost" });
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  // The shared allowance seeds this margin and remembers what the visitor
  // chooses here. The engine still applies it once, inside the calculation.
  const sharedWaste = useWasteBridge("screeding", 10);
  const [input, setInput] = useState<PopCalcInput>({
    // Outside Nigeria the board-based (gypsum/drywall) system is the local
    // practice, not cast POP plaster.
    workflow:
      (passed.workflow as "nigeria" | "international") ??
      (marketCode !== "NG" ? "international" : "nigeria"),
    roomLength: 0,
    roomWidth: 0,
    unit: resolveMarketRoomUnit(market, "meters"),
    wasteMargin: sharedWaste.value,
    includeDecorative: true,
    includeOptional: false,
    workers: 1,
  });

  const openingInput = useRef(input);
  const resetInputs = () => {
    setInput(openingInput.current);
    // The materials loaded for this market are unchanged by Start over, so a
    // Nigerian-reference disclosure must stay while those materials are used.
    setSaveMsg("");
    setResult(null);
  };
  // First-visit market detection can resolve after first render: sync the
  // pristine input's unit to the market default without touching edits.
  const appliedRoomUnitRef = useRef(resolveMarketRoomUnit(market, "meters"));
  useEffect(() => {
    const roomUnit = resolveMarketRoomUnit(market, "meters");
    if (roomUnit === appliedRoomUnitRef.current) return;
    const previous = appliedRoomUnitRef.current;
    appliedRoomUnitRef.current = roomUnit;
    setInput((s) => (s.unit === previous ? { ...s, unit: roomUnit } : s));
  }, [market]);

  // Regional data flow: project location -> market profile -> currency.
  const {
    currencyCode: projectCurrencyCode,
    currencySymbol: projectCurrencySymbol,
  } = useProjectLocationCurrency(passed.projectLocation ?? null);
  const currencySymbol =
    projectCurrencySymbol ??
    market?.currencySymbol ??
    settings?.default_currency_symbol ??
    "₦";
  const currency =
    projectCurrencyCode ??
    market?.currencyCode ??
    settings?.default_currency ??
    "NGN";

  const mountedRef = useRef(true);
  useEffect(() => {
    async function load() {
      const [matRes, settingsRes] = await Promise.all([
        fetchPopMaterials(undefined, marketCode),
        fetchSiteSettings(),
      ]);
      setMaterials(matRes.data);
      setUsingNgReference(marketCode !== "NG" && Boolean(matRes.fellBackToNg));
      setMarketNotConfigured(matRes.data.length === 0 && marketCode !== "NG");
      setSettings(settingsRes.data);
      setLoading(false);
    }
    load();

    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Auto-calculate when ceilingArea is passed from calculator
  useEffect(() => {
    if (passed.ceilingArea && passed.ceilingArea > 0 && materials.length > 0) {
      const sqrtArea = Math.sqrt(passed.ceilingArea);
      const inputWithArea: PopCalcInput = {
        ...input,
        roomLength: sqrtArea,
        roomWidth: sqrtArea,
      };
      const nonLabourMaterials = materials.filter(
        (m) => m.category !== "labour",
      );
      const rawResult = monitoredCalc("POP Cost Estimator", () =>
        calculatePopCeiling(
          inputWithArea,
          nonLabourMaterials,
          currency,
          currencySymbol,
        ),
      );
      const labourCost = calculateLabourCost(
        labourConfig,
        rawResult.ceilingArea,
      );
      const r: PopCalcResult = {
        ...rawResult,
        labourCost,
        grandTotal:
          rawResult.materialCost + rawResult.equipmentCost + labourCost,
      };
      setResult(r);
      track("pop_ceiling_estimate_generated", {
        workflow: input.workflow,
        total: r.grandTotal,
      });
      logAnalyticsEvent("pop_ceiling_estimate_generated", {
        workflow: input.workflow,
        total: r.grandTotal,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passed.ceilingArea, materials, labourConfig, input.workers, input.days]);

  function update<K extends keyof PopCalcInput>(
    key: K,
    value: PopCalcInput[K],
  ) {
    setInput((prev) => ({ ...prev, [key]: value }));
  }

  function compute() {
    const nonLabourMaterials = materials.filter((m) => m.category !== "labour");
    const rawResult = monitoredCalc("POP Cost Estimator", () =>
      calculatePopCeiling(input, nonLabourMaterials, currency, currencySymbol),
    );
    const labourCost = calculateLabourCost(labourConfig, rawResult.ceilingArea);
    const r: PopCalcResult = {
      ...rawResult,
      labourCost,
      grandTotal: rawResult.materialCost + rawResult.equipmentCost + labourCost,
    };
    setResult(r);
    track("pop_ceiling_estimate_generated", {
      workflow: input.workflow,
      total: r.grandTotal,
    });
    logAnalyticsEvent("pop_ceiling_estimate_generated", {
      workflow: input.workflow,
      total: r.grandTotal,
    });
  }

  async function handleSave() {
    if (!result) return;
    setSaving(true);
    const { error } = await saveUserProject(
      "POP Ceiling Cost Estimate",
      "pop_ceiling",
      { ...input, result },
    );
    setSaveMsg(
      error
        ? `Save failed: ${error}`
        : user
          ? "Saved to your projects"
          : "Saved to this device",
    );
    setSaving(false);
    setTimeout(() => setSaveMsg(""), 3000);
  }

  if (loading) {
    return (
      <>
        {!embedded && (
          <PageHeader
            eyebrow="Estimate"
            title={t("POP Ceiling Cost Estimator")}
            subtitle={t(
              "Estimate material costs for your POP ceiling project. Labour not included.",
            )}
            breadcrumbs={[
              { label: "Cost Estimators", path: "/paint-calculator?mode=cost" },
              { label: "POP Ceiling Cost Estimator" },
            ]}
          />
        )}
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />{" "}
          Loading…
        </div>
      </>
    );
  }

  return (
    <>
      {!embedded && (
        <PageHeader
          eyebrow="Estimate"
          title={t("POP Ceiling Cost Estimator")}
          subtitle="Estimate material quantities and grand total for your POP ceiling project. Labour not included."
          breadcrumbs={[
            { label: "Cost Estimators", path: "/paint-calculator?mode=cost" },
            { label: "POP Ceiling Cost Estimator" },
          ]}
        />
      )}
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Input panel */}
          <div
            ref={fieldsRef}
            className="calc-card card p-6 sm:p-8 dark:border-white/5 dark:bg-card lg:col-span-3"
          >
            {marketNotConfigured && (
              <div
                className="mb-4 rounded-lg border border-border bg-muted/40 p-3 text-xs"
                data-testid="market-not-configured-notice"
              >
                <p className="font-semibold">
                  No verified {marketCode} ceiling material system yet.
                </p>
                <p className="mt-1 text-muted-foreground">
                  No default is assumed for your market. You can explicitly run
                  the Nigerian reference workflow (clearly marked, verify
                  products and prices locally), or use the material calculator
                  with your own local rates.
                </p>
                <button
                  type="button"
                  className="mt-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                  onClick={async () => {
                    const res = await fetchPopMaterials(undefined, "NG");
                    setMaterials(res.data);
                    setUsingNgReference(true);
                    setMarketNotConfigured(false);
                  }}
                >
                  {t("Use Nigerian reference workflow (marked)")}
                </button>
              </div>
            )}
            {usingNgReference && (
              <div
                className="mb-4 rounded-lg border border-border bg-muted/40 p-3 text-xs"
                data-testid="ng-reference-notice"
              >
                No {marketCode} ceiling material system is verified yet, so this
                estimate uses the Nigerian reference materials. Verify products
                and prices for your market before ordering.
              </div>
            )}
            <div className="mb-4">
              <MeasurementTip what="measurement unit and room dimensions" />
            </div>
            <Section title={t("Workflow")}>
              <Field label="POP ceiling workflow">
                <select
                  value={input.workflow}
                  onChange={(e) =>
                    update(
                      "workflow",
                      e.target.value as "nigeria" | "international",
                    )
                  }
                  className="input-field dark:bg-card dark:border-white/10"
                >
                  <option value="nigeria">
                    {t(
                      "Nigeria (POP cement, fibre, MDF plywood work platform)",
                    )}
                  </option>
                  <option value="international">
                    {t("International (gypsum board, framework)")}
                  </option>
                </select>
              </Field>
            </Section>

            <Section title={t("Dimensions")}>
              <div className="inline-flex rounded-lg border border-border dark:border-white/5 p-1">
                <UnitToggle
                  value={input.unit}
                  onChange={(u) => update("unit", u)}
                />
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field
                  label="Room length"
                  suffix={unitShortLabel(input.unit)}
                  help="room-length"
                >
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    aria-required="true"
                    data-required="true"
                    data-field-label="Room length"
                    value={input.roomLength || ""}
                    onChange={(e) =>
                      update("roomLength", Number(e.target.value))
                    }
                    className="input-field dark:bg-card dark:border-white/10"
                    placeholder="0.00"
                  />
                </Field>
                <Field
                  label="Workers on site"
                  hint="Each fitter uses half an MDF plywood board"
                  help="workers-on-site"
                >
                  <NumericInput
                    min={1}
                    max={20}
                    step={1}
                    value={input.workers ?? 1}
                    onValueChange={(n) =>
                      update(
                        "workers",
                        Math.max(1, Math.floor(Math.round(n) || 1)),
                      )
                    }
                    className="input-field dark:bg-card dark:border-white/10"
                    aria-label="Workers on site"
                    aria-describedby="pop-workers-hint"
                  />
                  <span id="pop-workers-hint" className="sr-only">
                    Two fitters share one MDF plywood board, so one worker needs
                    half a board and three need one and a half.
                  </span>
                </Field>
                <Field
                  label="Days on site"
                  hint="Plant and tools are hired by the day"
                  help="days-on-site"
                >
                  <NumericInput
                    min={1}
                    max={365}
                    step={1}
                    value={input.days ?? 1}
                    onValueChange={(n) =>
                      update(
                        "days",
                        Math.max(1, Math.floor(Math.round(n) || 1)),
                      )
                    }
                    className="input-field dark:bg-card dark:border-white/10"
                    aria-label="Days on site"
                    aria-describedby="pop-days-hint"
                  />
                  <span id="pop-days-hint" className="sr-only">
                    Days the crew is on site. Equipment hired per day, such as a
                    scaffold tower or a mixer, is priced from this number.
                  </span>
                </Field>
                <Field label="Room width" suffix={unitShortLabel(input.unit)}>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    aria-required="true"
                    data-required="true"
                    data-field-label="Room width"
                    value={input.roomWidth || ""}
                    onChange={(e) =>
                      update("roomWidth", Number(e.target.value))
                    }
                    className="input-field dark:bg-card dark:border-white/10"
                    placeholder="0.00"
                  />
                </Field>
              </div>
            </Section>

            <Section title={t("Options")}>
              <div className="space-y-3">
                <ToggleRow
                  checked={input.includeDecorative}
                  onChange={(v) => update("includeDecorative", v)}
                  label="Include decorative components"
                  hint="Cornices, ceiling roses, light troughs, LED channels"
                />
                <ToggleRow
                  checked={input.includeOptional}
                  onChange={(v) => update("includeOptional", v)}
                  label="Include optional items"
                  hint="Scaffolding, electrician, PVC panels"
                />
              </div>
            </Section>

            <Section title={t("Waste margin")}>
              <div className="flex flex-wrap gap-2">
                {[0, 5, 10, 15, 20].map((w) => (
                  <Button
                    variant="ghost"
                    key={w}
                    type="button"
                    onClick={() => {
                      update("wasteMargin", w);
                      sharedWaste.setValue(w);
                    }}
                    className={
                      "rounded-lg border px-4 py-2 text-sm font-semibold transition-all " +
                      (input.wasteMargin === w
                        ? "border-brand-purple bg-primary text-primary-foreground"
                        : "border-border text-muted-foreground dark:text-muted-foreground/80 hover:border-border")
                    }
                  >
                    {w}%
                  </Button>
                ))}
              </div>
            </Section>

            <LabourCostSection
              market={marketCode}
              estimatorKey="pop_ceiling"
              config={labourConfig}
              onChange={setLabourConfig}
              currencySymbol={currencySymbol}
              area={result?.ceilingArea ?? 0}
              last
            />

            <div className="mt-4">
              <MissingFieldsNotice fields={missing} />
            </div>

            <Button
              variant="default"
              type="button"
              onClick={() => handleCalculate(compute)}
              className="mt-6 w-full sm:w-auto"
            >
              Generate Estimate{" "}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Button>
          </div>

          {/* Results panel */}
          <div ref={resultsRef} className="lg:col-span-2">
            <div className="card sticky top-20 overflow-hidden">
              <div className="relative bg-gradient-to-br from-background to-primary p-6 text-primary-foreground">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary-foreground/60">
                  {t("Estimated total")}
                </p>
                {result ? (
                  <p className="mt-1 text-3xl font-bold sm:text-4xl">
                    {formatCurrency(result.grandTotal, currencySymbol)}
                  </p>
                ) : (
                  <p className="mt-1 text-3xl font-bold text-primary-foreground/40 sm:text-4xl">
                    {currencySymbol}0
                  </p>
                )}
                <p className="mt-1 text-xs text-primary-foreground/50">
                  {t("Estimate only, not a final quote.")}
                </p>
              </div>
              <div className="space-y-2 p-6">
                {result ? (
                  <>
                    <Row
                      label="Ceiling area"
                      value={`${area(result.ceilingArea)}`}
                    />
                    <Row
                      label="Material cost"
                      value={formatCurrency(
                        result.materialCost,
                        currencySymbol,
                      )}
                    />
                    {result.equipmentCost > 0 && (
                      <Row
                        label="Equipment hire"
                        value={formatCurrency(
                          result.equipmentCost,
                          currencySymbol,
                        )}
                      />
                    )}
                    {labourConfig.includeLabour && (
                      <Row
                        label="Labour cost"
                        value={formatCurrency(
                          result.labourCost,
                          currencySymbol,
                        )}
                      />
                    )}
                    <Row
                      label="Waste allowance"
                      value={`${area(result.wasteAmount)}`}
                    />
                    {transportation.choice.enabled && (
                      <Row
                        label="Transportation"
                        value={
                          transportation.choice.amount > 0
                            ? formatCurrency(
                                transportation.choice.amount,
                                currencySymbol,
                              )
                            : "To be agreed"
                        }
                      />
                    )}
                    <div className="border-t border-border/50 pt-2">
                      <Row
                        label={
                          transportation.choice.enabled
                            ? "Grand total (incl. transportation)"
                            : "Grand total"
                        }
                        value={formatCurrency(
                          totalWithTransportation(
                            result.grandTotal,
                            transportation.choice,
                          ),
                          currencySymbol,
                        )}
                        strong
                      />
                    </div>
                    <TransportationField
                      controls={transportation}
                      currencySymbol={currencySymbol}
                      className="mt-3"
                    />
                    <div className="mt-2 flex items-start gap-2 rounded-lg bg-muted/50 dark:bg-white/5 p-3 text-xs text-muted-foreground">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-green" />
                      {input.workflow === "nigeria"
                        ? "Nigeria"
                        : "International"}{" "}
                      workflow with {input.wasteMargin}% waste margin.
                    </div>
                    {saveMsg && (
                      <p className="text-sm text-brand-purple">{saveMsg}</p>
                    )}
                    <Button
                      variant="secondary"
                      type="button"
                      onClick={handleSave}
                      disabled={saving}
                      className="mt-3 w-full disabled:opacity-50"
                    >
                      {saving
                        ? "Saving…"
                        : user
                          ? "Save to Projects"
                          : "Save to Device"}
                    </Button>

                    {/* ── Engine Features (Additive) ── */}
                    <div className="mt-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <EngineConfidenceBadge
                          result={engine.assessConfidence({
                            ruleValid: true,
                            inputComplete: true,
                            materialSpecComplete: result.materials.length > 0,
                            marketPriceAvailable: result.materialCost > 0,
                            sourceReliability: "trusted",
                            productMatched: result.materials.some(
                              (m) => m.packagesNeeded > 0,
                            ),
                          })}
                        />
                      </div>
                      <div className="mt-3 flex justify-center">
                        <button
                          type="button"
                          onClick={() =>
                            exportPopQuote(result, area, transportation.choice)
                          }
                          className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
                        >
                          {t("Export quote (PDF)")}
                        </button>
                        <CalculatorResetButton
                          onReset={resetInputs}
                          className="mb-4"
                        />
                        <HowCalculatedSection
                          methodologyText={methodologyText("pop-ceiling")}
                        />
                        <ShareEstimateButton
                          showPdf={false}
                          estimate={quoteToShareable(
                            popQuoteOptions(
                              result,
                              area,
                              transportation.choice,
                            ),
                            "/pop-ceiling-cost-estimator",
                          )}
                          compact
                        />
                        <SaveToProjectButton
                          calculatorType="cost"
                          calculatorSlug="pop-ceiling-cost-estimator"
                          calcTitle="POP Ceiling Cost Estimate"
                          calcData={{ ...input, ...result }}
                          resultSummary={
                            result as unknown as Record<string, unknown>
                          }
                          compact
                          label="Save to Project Workspace"
                        />
                        <NearbySuppliersLink material="POP ceiling materials" />
                      </div>

                      <EngineExplanationPanel
                        result={engine.buildExplanation({
                          subject: "POP Ceiling Cost Estimate",
                          resultSummary: `${formatCurrency(result.grandTotal, currencySymbol)} total for ${area(result.ceilingArea)}`,
                          steps: [
                            {
                              description: "Ceiling area",
                              value: `${area(result.ceilingArea)}`,
                            },
                            {
                              description: "Waste allowance",
                              value: `${area(result.wasteAmount)}`,
                            },
                            {
                              description: "Material cost",
                              value: formatCurrency(
                                result.materialCost,
                                currencySymbol,
                              ),
                            },
                            {
                              description: "Grand total",
                              value: formatCurrency(
                                result.grandTotal,
                                currencySymbol,
                              ),
                            },
                          ],
                          notes: [
                            `Workflow: ${input.workflow}`,
                            `Waste margin: ${input.wasteMargin}%`,
                          ],
                        })}
                      />

                      <EngineMaterialSummaryCard
                        summary={engine.buildMaterialSummary(
                          result.materials.map((m, i) => ({
                            materialId: `pop-mat-${i}`,
                            productName: m.name,
                            totalQuantity: m.packagesNeeded,
                            quantityUnit: "packages",
                            spaceIds: ["ceiling"],
                          })),
                        )}
                      />
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Enter dimensions and click Generate Estimate to see your
                    cost breakdown.
                  </p>
                )}
              </div>
              {result && (
                <div className="border-t border-border/50 px-6 py-3 dark:border-white/5">
                  {(result.warnings ?? []).length > 0 && (
                    <div className="mx-6 mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-400">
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
                  <StandaloneEstimateAccuracyFeedback />
                  <EstimateDisclaimer text={calcDefaults.estimateDisclaimer} />
                  <AdSlot slotKey="calculator_mid" className="mt-8" />
                  <AdSlot slotKey="calculator_native" className="mt-8" />
                  <ReportCalculationIssue
                    calculatorType="pop_ceiling_cost"
                    userInput={{
                      workflow: input.workflow,
                      ceilingArea: result?.ceilingArea ?? 0,
                      wasteMargin: input.wasteMargin,
                    }}
                    actualResult={{
                      materialCost: result.materialCost,
                      grandTotal: result.grandTotal,
                      ceilingArea: result.ceilingArea,
                    }}
                  />
                </div>
              )}
              <div className="border-t border-border/50 bg-muted/50 dark:bg-white/5 px-6 py-3 text-xs text-muted-foreground">
                Estimate only. Actual costs may vary depending on materials,
                location, and market prices.
              </div>
            </div>
          </div>
        </div>
      </div>

      {!embedded && (
        <>
          <PopCeilingCostEstimatorSeo />

          <FaqItemsWithSchema
            faqs={[
              {
                question: "How much does a POP ceiling cost?",
                answer:
                  "POP ceiling cost depends on ceiling area, POP cement price, mesh, and labour. Enter your ceiling area to get a practical cost estimate based on real material prices.",
              },
              {
                question: "What materials are needed for a POP ceiling?",
                answer:
                  "Typical materials include POP cement, fibre mesh, bonding agent, and water. The estimator calculates quantities and costs based on your ceiling area.",
              },
            ]}
          />

          <RelatedTools
            links={[
              CALC_LINKS.popCeilingCalc,
              CALC_LINKS.buildToRoof,
              CALC_LINKS.screedingCalc,
              CALC_LINKS.tileCalc,
              CALC_LINKS.buildToRoof,
              CALC_LINKS.imageEstimator,
            ]}
          />
        </>
      )}
    </>
  );
}

function Section({
  title,
  children,
  last,
}: {
  title: string;
  children: ReactNode;
  last?: boolean;
}) {
  return (
    <div className={last ? "" : "mb-6 border-b border-border/50 pb-6"}>
      <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-muted-foreground">
        {title}
      </h2>
      {children}
    </div>
  );
}

function Field({
  label,
  hint,
  suffix,
  help,
  children,
}: {
  label: string;
  hint?: string;
  suffix?: string;
  help?: GuidanceKey;
  children: ReactNode;
}) {
  return (
    <div className="block">
      <label className="block">
        <span className="block text-sm font-semibold text-card-foreground dark:text-muted-foreground/60">
          {label}
        </span>
        {hint && (
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {hint}
          </span>
        )}
        <div className="relative mt-1.5">
          {children}
          {suffix && (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
              {suffix}
            </span>
          )}
        </div>
      </label>
      {help ? <FieldHelper guidance={help} /> : null}
    </div>
  );
}

function Row({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span
        className={
          "text-sm " +
          (strong
            ? "font-bold text-foreground dark:text-primary-foreground"
            : "text-muted-foreground dark:text-muted-foreground")
        }
      >
        {label}
      </span>
      <span
        className={
          "text-sm " +
          (strong
            ? "font-bold text-foreground dark:text-primary-foreground"
            : "text-card-foreground dark:text-muted-foreground/60")
        }
      >
        {value}
      </span>
    </div>
  );
}

function ToggleRow({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border dark:border-white/5 p-3">
      {/* Plain <button>, not shadcn's <Button variant="ghost">, whose
          hover state gets "stuck" on touch devices after a tap until the
          next tap elsewhere, masking the checked-state color change. */}
      <button
        type="button"
        role="switch"
        onClick={() => onChange(!checked)}
        className={
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border-0 p-0 transition-colors " +
          (checked ? "bg-accent-green" : "bg-muted")
        }
        aria-checked={checked}
      >
        <span
          className={
            "inline-block h-4 w-4 translate-x-0.5 rounded-full bg-card shadow transition-transform dark:bg-card " +
            (checked ? "translate-x-4" : "")
          }
        />
      </button>
      <div>
        <p className="text-sm font-semibold text-card-foreground dark:text-muted-foreground/60">
          {label}
        </p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}
