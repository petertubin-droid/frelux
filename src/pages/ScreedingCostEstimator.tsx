import {
  FieldHelper,
  type GuidanceKey,
} from "@/components/calculators/InputHelper";
import StandaloneEstimateAccuracyFeedback from "@/components/calculators/StandaloneEstimateAccuracyFeedback";
import { methodologyText } from "@/lib/calculatorMethodology";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import SaveToProjectButton from "@/components/calculators/SaveToProjectButton";
import { CityPriceSelect } from "@/components/price-index/CityPriceSelect";
import { useProjectCity } from "@/lib/price-index/use-project-city";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, Link } from "react-router-dom";
import {
  CheckCircle2,
  Info,
  AlertCircle,
  Loader2,
  Calculator,
  PaintBucket,
  Paintbrush,
  Package,
  Droplets,
  AlertTriangle,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import RecommendedProducts from "@/components/estimation/RecommendedProducts";
import {
  calculateScreedingSystem,
  resolveEffectiveCoats,
  dbToSystemConfig,
} from "@/lib/calc";
import { resolveScreedPrices } from "@/lib/estimation/screed-prices";

import { calculateLabourCost } from "@/lib/labour";
import {
  printQuote,
  exportQuoteToDocumentStudio,
  type QuoteOptions,
} from "@/lib/estimation/quote-export";
import {
  totalWithTransportation,
  transportationRow,
  type TransportationChoice,
} from "@/lib/estimation/transportation";
import { useTransportation } from "@/hooks/useTransportation";
import TransportationField from "@/components/calculators/TransportationField";
import { quoteToShareable } from "@/lib/estimate-sharing";
import {
  ACTION_BTN,
  ACTION_BTN_PRIMARY,
} from "@/components/calculators/CalculatorActions";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import { useNavigate } from "react-router-dom";
import LabourCostSection, {
  useLabourConfig,
} from "@/components/labour/LabourCostSection";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { track } from "@/lib/analytics";
import { logAnalyticsEvent, fetchScreedingSystemConfig } from "@/lib/queries";
import { useMarket, useLocalTerm } from "@/lib/international/market-context";
import type {
  ScreedingSystemConfig,
  ScreedingSystemResult,
  ScreedingMaterialSystem,
  ScreedingMaterialBreakdown,
} from "@/types";
import type {} from "@/types/database";
import {
  useProjectLocationCurrency,
  type FreluxLocation,
} from "@/lib/location-intelligence";
import { useSeo, useBreadcrumbJsonLd } from "@/lib/seo";
import { useSeoOfferCurrency } from "@/lib/international/market-context";
import { useCalcDefaults } from "@/lib/use-calc-defaults";
import {
  EstimateDisclaimer,
  ReportCalculationIssue,
} from "@/components/calculators";
import { RelatedTools, CALC_LINKS } from "@/components/seo/SeoSections";
// Engine integration
import { useEngineFeatures } from "@/lib/measurement";
import { monitoredCalc } from "@/lib/calculator-monitor";
import {
  EngineExplanationPanel,
  EngineMaterialSummaryCard,
} from "@/components/engine";
import AdSlot from "@/components/ui/AdSlot";
import { Button } from "@/components/ui/shadcn/button";
import { getSafeError } from "@/lib/safeError";
import { getConstructionTerm } from "@/lib/globalization/construction-terminology";
import { useLanguage } from "@/lib/i18n";
import { NearbySuppliersLink } from "@/components/map/NearbySuppliersLink";
import AreaUnitToggle from "@/components/measurement/AreaUnitToggle";
import { useAreaUnit } from "@/lib/use-area-unit";

interface PassedState {
  netScreedingArea?: number;
  method?: string;
  /** Canonical project location (location-intelligence) passed via router state. */
  projectLocation?: FreluxLocation | null;
}

interface AvailableSystem {
  systemType: ScreedingMaterialSystem;
  displayName: string;
  description: string | null;
  icon: typeof PaintBucket;
}

export default function ScreedingCostEstimator({
  embedded = false,
}: { embedded?: boolean } = {}) {
  const resetInputs = () => {
    setNetArea(0);
    // Back to the system the page opens on. Clearing it left nothing
    // selected, so the next area typed after Start over priced nothing.
    setSelectedSystem(puttyConfig ? "putty" : null);
    setCoats(null);
    setResult(null);
  };
  const { t } = useLanguage();
  const navigate = useNavigate();
  useBreadcrumbJsonLd([
    { name: "Calculators", path: "/construction-tools" },
    { name: "Screeding Cost Estimator", path: "/screeding-cost-estimator" },
  ]);
  const { defaults: calcDefaults } = useCalcDefaults("screeding_cost");
  const seoOfferCurrency = useSeoOfferCurrency();
  useSeo(
    !embedded
      ? {
          title: "Wall Screeding Cost Calculator: Cost per Square Metre",
          description:
            "Estimate wall screeding costs with Putty or White Cement + Screeding Paint. Configurable coverage, coats, waste, labour, and material pricing.",
          canonicalPath: "/screeding-cost-estimator",
          ogType: "website",
          structuredData: {
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: "FRELUX Wall Screeding Cost Estimator",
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

  const location = useLocation();
  const passed = (location.state as PassedState | null) ?? {};

  // Regional data flow: project location -> market profile -> currency.
  // Hook must run before the loading early-return (Rules of Hooks).
  const { marketCode, market } = useMarket();
  const { citySlug } = useProjectCity();
  // Market-aware mix term (e.g. "Joint Compound / Sheetrock Skim Coat"
  // in the US); NG keeps its established phrasing with no extra note.
  const localTerm = useLocalTerm();
  const screedingMixTerm = localTerm("screeding_mix", "");
  const finishTerm = getConstructionTerm(
    "wall_finishing",
    marketCode,
    "Wall Finishing",
  );
  const finishTitle = `${finishTerm} Cost Estimator`;
  const {
    currencyCode: projectCurrencyCode,
    currencySymbol: projectCurrencySymbol,
  } = useProjectLocationCurrency(passed.projectLocation ?? null);

  const [puttyConfig, setPuttyConfig] = useState<ScreedingSystemConfig | null>(
    null,
  );
  const [mixConfig, setMixConfig] = useState<ScreedingSystemConfig | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [marketNotConfigured, setMarketNotConfigured] = useState(false);
  // The screeding area is typed in square feet by default and held in square
  // metres, which is what every engine and saved record expects.
  const {
    setUnit: setAreaUnit,
    toSqm,
    fromSqm,
    label: areaLabel,
    unit: areaUnit,
  } = useAreaUnit("ft2");
  const [netArea, setNetArea] = useState(passed.netScreedingArea ?? 0);
  const [selectedSystem, setSelectedSystem] =
    useState<ScreedingMaterialSystem | null>(null);
  // null = follow the configured default for the active system. The stored
  // ratio already includes the default coat count, so starting at a fixed 2
  // doubled every quantity whenever a market defaulted to 1 coat.
  const [coats, setCoats] = useState<number | null>(null);
  const [result, setResult] = useState<ScreedingSystemResult | null>(null);
  // Engine features
  const engine = useEngineFeatures({ calculatorType: "screeding_cost" });
  const transportation = useTransportation("screeding-cost");
  const { config: labourConfig, setConfig: setLabourConfig } = useLabourConfig(
    "screeding",
    marketCode,
  );

  // Labour follows the site-wide labour layer so international
  // visitors get a complete estimate, not materials alone.
  const labourCost = useMemo(
    () => calculateLabourCost(labourConfig, netArea),
    [labourConfig, netArea],
  );

  const mountedRef = useRef(true);
  useEffect(() => {
    track("screeding_estimator_opened", {});
    logAnalyticsEvent("screeding_estimator_opened", {});

    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    async function loadConfigs() {
      setLoading(true);
      setLoadError(null);
      try {
        const [puttyRes, mixRes] = await Promise.all([
          fetchScreedingSystemConfig("putty", marketCode),
          fetchScreedingSystemConfig("white_cement_paint", marketCode),
        ]);
        if (puttyRes.error) setLoadError(puttyRes.error);
        if (mixRes.error) setLoadError(mixRes.error);
        // Never silently fall back (owner-approved 2026-10-24): if
        // this market has no verified screeding system, no NG config is
        // substituted. Say so and require local input.
        if (marketCode !== "NG" && !puttyRes.data) {
          setMarketNotConfigured(true);
        }
        if (puttyRes.data) {
          const cfg = dbToSystemConfig(puttyRes.data);
          setPuttyConfig(
            await resolveScreedPrices(
              cfg,
              puttyRes.data.market,
              marketCode,
              citySlug,
            ),
          );
          setSelectedSystem("putty");
          setCoats(cfg.defaultCoats);
        }
        if (mixRes.data) {
          setMixConfig(
            await resolveScreedPrices(
              dbToSystemConfig(mixRes.data),
              mixRes.data.market,
              marketCode,
              citySlug,
            ),
          );
        }
      } catch (err) {
        setLoadError(
          getSafeError(err, "Failed to load screeding configuration."),
        );
      }
      setLoading(false);
    }
    loadConfigs();
  }, [marketCode, citySlug]);

  const activeConfig = selectedSystem === "putty" ? puttyConfig : mixConfig;
  const effectiveCoats = resolveEffectiveCoats(
    coats,
    activeConfig?.defaultCoats ?? 1,
  );

  // Auto-calculate when inputs change
  useEffect(() => {
    if (!activeConfig || netArea <= 0 || !selectedSystem) {
      setResult(null);
      return;
    }
    const rawResult = monitoredCalc("Screeding Cost Estimator", () =>
      calculateScreedingSystem(netArea, activeConfig, effectiveCoats),
    );
    setResult(rawResult);
    track("screeding_system_estimate_generated", {
      area: netArea,
      system: selectedSystem,
      coats: effectiveCoats,
    });
    logAnalyticsEvent("screeding_system_estimate_generated", {
      area: netArea,
      system: selectedSystem,
      coats: effectiveCoats,
    });
  }, [activeConfig, netArea, effectiveCoats, selectedSystem]);

  function handleSystemChange(system: ScreedingMaterialSystem) {
    setSelectedSystem(system);
    const cfg = system === "putty" ? puttyConfig : mixConfig;
    if (cfg) setCoats(cfg.defaultCoats);
    setResult(null);
  }

  const availableSystems: AvailableSystem[] = [];
  if (puttyConfig) {
    availableSystems.push({
      systemType: "putty",
      displayName: puttyConfig.displayName,
      description: puttyConfig.description,
      icon: PaintBucket,
    });
  }
  if (mixConfig) {
    availableSystems.push({
      systemType: "white_cement_paint",
      displayName: mixConfig.displayName,
      description: mixConfig.description,
      icon: Paintbrush,
    });
  }

  if (loading) {
    return (
      <>
        {!embedded && (
          <PageHeader
            variant="tool"
            eyebrow="Tool"
            title={finishTitle}
            subtitle={`Estimate material and labour costs for your ${finishTerm.toLowerCase()} project.`}
            breadcrumbs={[
              { label: "Home", path: "/" },
              { label: "Calculators", path: "/construction-tools" },
              { label: finishTitle },
            ]}
          />
        )}
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />{" "}
          Loading configuration…
        </div>
      </>
    );
  }

  const currencySymbol =
    projectCurrencySymbol ??
    activeConfig?.currencySymbol ??
    market?.currencySymbol ??
    "₦";
  const currency =
    projectCurrencyCode ??
    activeConfig?.currency ??
    market?.currencyCode ??
    "NGN";

  return (
    <>
      {!embedded && (
        <PageHeader
          variant="tool"
          eyebrow="Tool"
          title={finishTitle}
          subtitle={`Calculate ${finishTerm.toLowerCase()} material costs using the configured systems, coverage, coats, waste, and pricing.`}
          breadcrumbs={[
            { label: "Home", path: "/" },
            { label: "Calculators", path: "/construction-tools" },
            { label: finishTitle },
          ]}
        />
      )}
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <CityPriceSelect className="mb-4 justify-end" />
        {marketNotConfigured && (
          <div
            className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
            data-testid="screeding-market-not-configured-notice"
          >
            <p className="font-semibold">
              No verified {marketCode} screeding system yet.
            </p>
            <p className="mt-1 leading-relaxed">
              No default is assumed for your market (nothing is silently
              substituted). Enter your local material rates below, or switch the
              project market to one with a verified system.
            </p>
          </div>
        )}
        {loadError && (
          <div className="mb-6 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0"
            />
            <p>
              Some data couldn't be loaded: {loadError}. Please try again later.
            </p>
          </div>
        )}

        {netArea <= 0 && (
          <div className="mb-6 flex items-start gap-3 rounded-lg border border-accent-yellow/30 bg-accent-yellow/10 p-4 text-sm text-card-foreground">
            <Info
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-accent-yellow"
            />
            <p>
              Tip: Use the{" "}
              <Link
                to="/screeding-calculator/"
                className="font-semibold text-brand-purple underline"
              >
                {finishTerm} Calculator
              </Link>{" "}
              first, then continue here. Your screeding area will carry over
              automatically.
            </p>
          </div>
        )}

        {availableSystems.length > 0 && (
          <div className="grid min-w-0 gap-6 lg:grid-cols-5">
            {/* Input panel */}
            <div className="calc-card card min-w-0 p-6 sm:p-8 dark:border-white/5 dark:bg-card lg:col-span-3 space-y-6">
              {/* Material System Selector */}
              <Section title={`Select ${finishTerm} Material`}>
                {screedingMixTerm && (
                  <p className="mb-3 text-xs text-muted-foreground dark:text-muted-foreground">
                    Material in your market: {screedingMixTerm}. The estimate
                    below uses the configured systems and market pricing.
                  </p>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  {availableSystems.map((sys) => {
                    const Icon = sys.icon;
                    const isActive = selectedSystem === sys.systemType;
                    return (
                      <button
                        key={sys.systemType}
                        type="button"
                        onClick={() => handleSystemChange(sys.systemType)}
                        className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all ${
                          isActive
                            ? "border-primary bg-primary/5 ring-2 ring-ring/20"
                            : "border-border hover:border-primary/40 hover:bg-muted/50 dark:border-white/10 dark:hover:bg-white/5"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Icon
                            aria-hidden="true"
                            className="h-5 w-5 text-brand-purple"
                          />
                          <span className="text-sm font-bold text-foreground dark:text-primary-foreground">
                            {sys.displayName}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground dark:text-muted-foreground">
                          {sys.description ?? "Screeding calculation."}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </Section>

              <Section title={`${finishTerm} Area`}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    Measured in square feet by default
                  </span>
                  <AreaUnitToggle value={areaUnit} onChange={setAreaUnit} />
                </div>
                <Field
                  label={`Net ${finishTerm.toLowerCase()} area (${areaLabel})`}
                  hint="From the calculator or enter manually"
                >
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={
                      netArea > 0 ? Number(fromSqm(netArea).toFixed(2)) : ""
                    }
                    onChange={(e) => setNetArea(toSqm(e.target.value))}
                    className="input-field dark:bg-card dark:border-white/10"
                    placeholder="0.00"
                  />
                </Field>
                {passed.method && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    From calculator:{" "}
                    {passed.method === "full_room"
                      ? "Full room"
                      : "Individual wall"}{" "}
                    method
                  </p>
                )}
              </Section>

              {/* Coats selector */}
              {activeConfig && (
                <Section title={t("Coats")}>
                  <Field
                    label="Number of coats"
                    help="paint-coats"
                    hint={`Default: ${activeConfig.defaultCoats} coats (verified). The configured material quantities already include the default ${activeConfig.defaultCoats} coats; choosing a different number scales requirements proportionally.`}
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setCoats(Math.max(1, effectiveCoats - 1))
                        }
                        className="grid h-9 w-9 place-items-center rounded-lg border border-border text-sm font-bold text-foreground hover:bg-muted dark:border-white/10 dark:text-primary-foreground dark:hover:bg-white/5"
                        aria-label={t("Decrease coats")}
                      >
                        −
                      </button>
                      <span className="min-w-[3rem] text-center text-lg font-bold text-foreground dark:text-primary-foreground">
                        {effectiveCoats}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCoats(Math.min(10, effectiveCoats + 1))
                        }
                        className="grid h-9 w-9 place-items-center rounded-lg border border-border text-sm font-bold text-foreground hover:bg-muted dark:border-white/10 dark:text-primary-foreground dark:hover:bg-white/5"
                        aria-label={t("Increase coats")}
                      >
                        +
                      </button>
                      {effectiveCoats !== activeConfig.defaultCoats && (
                        <Button
                          variant="ghost"
                          type="button"
                          onClick={() => setCoats(activeConfig.defaultCoats)}
                          className="text-xs text-muted-foreground hover:text-foreground dark:hover:text-primary-foreground"
                        >
                          Reset to default ({activeConfig.defaultCoats})
                        </Button>
                      )}
                    </div>
                  </Field>
                </Section>
              )}

              {/* Configuration summary */}
              {activeConfig && (
                <Section title={t("Active Configuration (FRELUX managed)")}>
                  <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
                    <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                      <ConfigItem
                        label="Coverage area"
                        value={`${activeConfig.coverageAreaM2} ${activeConfig.coverageUnit}`}
                      />
                      <ConfigItem
                        label="Default coats"
                        value={`${activeConfig.defaultCoats}`}
                      />
                      <ConfigItem
                        label="Waste"
                        value={`${activeConfig.wastePercentage}%`}
                      />
                      {activeConfig.systemType === "putty" &&
                        activeConfig.puttyPricePerUnit != null && (
                          <ConfigItem
                            label="Putty price"
                            value={formatCurrency(
                              activeConfig.puttyPricePerUnit,
                              currencySymbol,
                            )}
                          />
                        )}
                      {activeConfig.systemType === "white_cement_paint" && (
                        <>
                          {activeConfig.paintPricePerUnit != null && (
                            <ConfigItem
                              label="Paint price"
                              value={`${formatCurrency(
                                activeConfig.paintPricePerUnit,
                                currencySymbol,
                              )} / ${activeConfig.paintUnit ?? "bucket"}`}
                            />
                          )}
                          {activeConfig.cementPricePerUnit != null && (
                            <ConfigItem
                              label="Cement price"
                              value={`${formatCurrency(
                                activeConfig.cementPricePerUnit,
                                currencySymbol,
                              )} / ${activeConfig.cementUnit ?? "bag"}`}
                            />
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </Section>
              )}

              <LabourCostSection
                market={marketCode}
                estimatorKey="screeding"
                config={labourConfig}
                onChange={setLabourConfig}
                currencySymbol={currencySymbol}
                area={netArea}
                last
              />
            </div>

            {/* Results panel */}
            <div className="min-w-0 lg:col-span-2">
              <div className="card lg:sticky lg:top-20">
                <div className="relative rounded-t-[inherit] bg-gradient-to-br from-primary to-primary-deep p-5 text-primary-foreground">
                  <p className="text-xs font-semibold uppercase tracking-widest text-primary-foreground/60">
                    {t("Estimated material cost")}
                  </p>
                  {result && result.materialCost != null ? (
                    <p className="mt-1 text-3xl font-bold sm:text-4xl">
                      {formatCurrency(result.materialCost, currencySymbol)}
                    </p>
                  ) : result && result.materialCost == null ? (
                    <p className="mt-1 text-2xl font-bold text-primary-foreground/60 sm:text-3xl">
                      {t("Price not configured")}
                    </p>
                  ) : (
                    <p className="mt-1 text-3xl font-bold text-primary-foreground/40 sm:text-4xl">
                      {currencySymbol}0
                    </p>
                  )}

                  {result && result.warnings.length > 0 && (
                    <div className="mt-4 rounded-xl bg-amber-500/15 p-3 ring-1 ring-amber-400/40">
                      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-200">
                        <AlertTriangle
                          aria-hidden="true"
                          className="h-3.5 w-3.5"
                        />
                        {t("Configuration incomplete")}
                      </p>
                      <ul className="mt-1.5 space-y-1">
                        {result.warnings.map((w) => (
                          <li
                            key={w}
                            className="text-xs leading-relaxed text-amber-100"
                          >
                            {w}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p className="mt-1 text-xs text-primary-foreground/50">
                    {t("Estimate only, not a final quote.")}
                  </p>
                </div>
                <div className="space-y-3 p-6">
                  {result ? (
                    <>
                      {/* Result header */}
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        <h3 className="font-display text-sm font-bold text-foreground dark:text-primary-foreground">
                          {result.systemType === "putty"
                            ? "Putty Requirement"
                            : `${finishTerm} Materials Requirement`}
                        </h3>
                      </div>

                      {/* Area and coats summary */}
                      <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs dark:border-white/5 dark:bg-white/5">
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">
                            Total {finishTerm.toLowerCase()} area
                          </span>
                          <span className="font-semibold text-foreground dark:text-primary-foreground">
                            {formatNumber(result.netScreedingArea, 2)} m²
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between">
                          <span className="text-muted-foreground">
                            {t("Coats")}
                          </span>
                          <span className="font-semibold text-foreground dark:text-primary-foreground">
                            {result.coats}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between">
                          <span className="text-muted-foreground">
                            {t("Coverage rule")}
                          </span>
                          <span className="font-semibold text-foreground dark:text-primary-foreground">
                            {result.coverageAreaM2} m² per unit group
                          </span>
                        </div>
                      </div>

                      {/* Material breakdowns */}
                      {result.systemType === "putty" && (
                        <MaterialBreakdownCard
                          breakdown={result.putty}
                          currencySymbol={currencySymbol}
                          icon={
                            <PaintBucket
                              aria-hidden="true"
                              className="h-4 w-4 text-brand-purple"
                            />
                          }
                        />
                      )}
                      {result.systemType === "white_cement_paint" && (
                        <>
                          <MaterialBreakdownCard
                            breakdown={result.paint}
                            currencySymbol={currencySymbol}
                            icon={
                              <Paintbrush
                                aria-hidden="true"
                                className="h-4 w-4 text-brand-purple"
                              />
                            }
                          />
                          <MaterialBreakdownCard
                            breakdown={result.cement}
                            currencySymbol={currencySymbol}
                            icon={
                              <Package
                                aria-hidden="true"
                                className="h-4 w-4 text-brand-purple"
                              />
                            }
                          />
                          {result.extra && (
                            <MaterialBreakdownCard
                              breakdown={result.extra}
                              currencySymbol={currencySymbol}
                              icon={
                                <Droplets
                                  aria-hidden="true"
                                  className="h-4 w-4 text-brand-purple"
                                />
                              }
                            />
                          )}
                        </>
                      )}

                      {/* Total cost */}
                      {result.materialCost != null && (
                        <>
                          <div className="flex items-center justify-between border-t border-border pt-3 dark:border-white/10">
                            <span className="text-sm font-bold text-foreground dark:text-primary-foreground">
                              {t("Total estimated material cost")}
                            </span>
                            <span className="text-sm font-bold text-foreground dark:text-primary-foreground">
                              {formatCurrency(
                                result.materialCost,
                                currencySymbol,
                              )}
                            </span>
                          </div>
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-sm text-muted-foreground">
                              {t("Labour")}
                            </span>
                            <span className="text-sm text-muted-foreground">
                              {formatCurrency(labourCost, currencySymbol)}
                            </span>
                          </div>
                          {transportation.choice.enabled && (
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-muted-foreground">
                                {t("Transportation")}
                              </span>
                              <span className="text-muted-foreground">
                                {transportation.choice.amount > 0
                                  ? formatCurrency(
                                      transportation.choice.amount,
                                      currencySymbol,
                                    )
                                  : t("To be agreed")}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center justify-between border-t border-border pt-2 dark:border-white/10">
                            <span className="text-sm font-bold text-foreground dark:text-primary-foreground">
                              {t("Grand total (materials + labour)")}
                              {transportation.choice.enabled
                                ? ` ${t("incl. transportation")}`
                                : ""}
                            </span>
                            <span className="text-base font-bold text-foreground dark:text-primary-foreground">
                              {formatCurrency(
                                totalWithTransportation(
                                  result.materialCost + labourCost,
                                  transportation.choice,
                                ),
                                currencySymbol,
                              )}
                            </span>
                          </div>
                          <TransportationField
                            controls={transportation}
                            currencySymbol={currencySymbol}
                            className="mt-3"
                          />
                        </>
                      )}
                      {result.materialCost == null && (
                        <div className="rounded-lg border border-accent-yellow/30 bg-accent-yellow/10 p-3 text-xs text-muted-foreground">
                          Material cost cannot be calculated until prices are
                          configured in the Admin settings. The quantity
                          calculation above is still valid.
                        </div>
                      )}

                      {/* Explanation panel */}
                      <EngineExplanationPanel
                        result={engine.buildExplanation({
                          subject:
                            result.systemType === "putty"
                              ? "Putty Screeding Estimate"
                              : "White Cement + Screeding Paint Estimate",
                          resultSummary:
                            result.materialCost != null
                              ? `${formatCurrency(result.materialCost, currencySymbol)} for ${formatNumber(result.netScreedingArea, 2)} m² (${result.coats} coats)`
                              : `${formatNumber(result.netScreedingArea, 2)} m² (${result.coats} coats), price not configured`,
                          steps: buildExplanationSteps(result),
                          notes: [
                            `Coverage: ${result.coverageAreaM2} m² per unit group`,
                            `Coats: ${result.coats}`,
                            result.systemType === "white_cement_paint"
                              ? `Waste: ${result.wastePercentage}%`
                              : `Waste: ${result.putty.wastePercentage}%`,
                          ],
                        })}
                      />

                      {/* Material summary */}
                      <EngineMaterialSummaryCard
                        summary={engine.buildMaterialSummary(
                          result.systemType === "putty"
                            ? [
                                {
                                  materialId: "putty",
                                  productName: result.putty.name,
                                  totalQuantity: result.putty.purchaseQuantity,
                                  quantityUnit: result.putty.unit + "s",
                                  spaceIds: ["surface"],
                                },
                              ]
                            : [
                                {
                                  materialId: "screeding-paint",
                                  productName: result.paint.name,
                                  totalQuantity: result.paint.purchaseQuantity,
                                  quantityUnit: result.paint.unit + "s",
                                  spaceIds: ["surface"],
                                },
                                {
                                  materialId: "white-cement",
                                  productName: result.cement.name,
                                  totalQuantity: result.cement.purchaseQuantity,
                                  quantityUnit: result.cement.unit + "s",
                                  spaceIds: ["surface"],
                                },
                                ...(result.extra
                                  ? [
                                      {
                                        materialId: "screeding-extra",
                                        productName: result.extra.name,
                                        totalQuantity:
                                          result.extra.purchaseQuantity,
                                        quantityUnit: result.extra.unit + "s",
                                        spaceIds: ["surface"],
                                      },
                                    ]
                                  : []),
                              ],
                        )}
                      />

                      <div className="mt-3 flex justify-center">
                        <div className="flex min-w-0 flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              exportScreedingQuote(
                                {
                                  result,
                                  labourCost,
                                  currencySymbol,
                                  finishTerm,
                                },
                                transportation.choice,
                              )
                            }
                            className={ACTION_BTN}
                          >
                            {t("Print Quote")}
                          </button>
                          <CalculatorResetButton
                            onReset={resetInputs}
                            className="mb-4"
                          />
                          <HowCalculatedSection
                            methodologyText={methodologyText("screeding")}
                          />
                          <ShareEstimateButton
                            showPdf={false}
                            estimate={quoteToShareable(
                              screedingQuoteOptions({
                                result,
                                labourCost,
                                currencySymbol,
                                finishTerm,
                              }),
                              "/screeding-cost-estimator",
                            )}
                            compact
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const breakdowns =
                                result.systemType === "putty"
                                  ? [result.putty]
                                  : [
                                      result.paint,
                                      result.cement,
                                      ...(result.extra ? [result.extra] : []),
                                    ];
                              const materials = breakdowns
                                .filter((b): b is ScreedingMaterialBreakdown =>
                                  Boolean(b),
                                )
                                .map((b) => ({
                                  label: b.name,
                                  quantity:
                                    b.purchaseQuantity || b.finalQuantity,
                                  unit: b.unit,
                                  unitPrice: b.pricePerUnit || 0,
                                }));
                              materials.push({
                                label: "Labour Cost",
                                quantity: 1,
                                unit: "lot",
                                unitPrice: labourCost,
                              });
                              exportQuoteToDocumentStudio(
                                {
                                  title: `${finishTerm} Cost Estimate`,
                                  subtitle: `Net Area: ${formatNumber(result.netScreedingArea, 2)} m² · System: ${result.systemType}`,
                                  metaRows: [
                                    [
                                      "Net Area",
                                      `${formatNumber(result.netScreedingArea, 2)} m²`,
                                    ],
                                    ["System", result.systemType],
                                  ],
                                  lines: materials.map((m) => ({
                                    label: m.label,
                                    quantity: String(m.quantity),
                                    unit: m.unit,
                                    unit_price: String(m.unitPrice),
                                    line_total: String(
                                      m.quantity * m.unitPrice,
                                    ),
                                  })),
                                  totals: [
                                    {
                                      label: "Grand Total",
                                      value: formatCurrency(
                                        (result.materialCost || 0) + labourCost,
                                        currencySymbol,
                                      ),
                                      strong: true,
                                    },
                                  ],
                                },
                                currency,
                              );
                              navigate("/document-studio?calculatorImport=1");
                            }}
                            className={ACTION_BTN_PRIMARY}
                          >
                            {t("Open in Document Studio")}
                          </button>
                        </div>
                        <SaveToProjectButton
                          calculatorType="screeding"
                          calculatorSlug="screeding-cost-estimator"
                          calcTitle={`${finishTerm} Cost (${result.systemType === "putty" ? "Putty" : "Cement+Paint"}): ${formatNumber(result.netScreedingArea, 2)} m²`}
                          calcData={{
                            netArea,
                            ...result,
                          }}
                          resultSummary={{
                            materialCost: result.materialCost ?? 0,
                            labourCost,
                            grandTotal:
                              result.materialCost != null
                                ? result.materialCost + labourCost
                                : labourCost,
                            systemType: result.systemType,
                          }}
                          materials={
                            result.systemType === "putty"
                              ? [
                                  {
                                    name: result.putty.name,
                                    category: "putty",
                                    quantity: result.putty.purchaseQuantity,
                                    unit: result.putty.unit + "s",
                                  },
                                ]
                              : [
                                  {
                                    name: result.paint.name,
                                    category: "paint",
                                    quantity: result.paint.purchaseQuantity,
                                    unit: result.paint.unit + "s",
                                  },
                                  {
                                    name: result.cement.name,
                                    category: "cement",
                                    quantity: result.cement.purchaseQuantity,
                                    unit: result.cement.unit + "s",
                                  },
                                  ...(result.extra
                                    ? [
                                        {
                                          name: result.extra.name,
                                          category: "bond",
                                          quantity:
                                            result.extra.purchaseQuantity,
                                          unit: result.extra.unit + "s",
                                        },
                                      ]
                                    : []),
                                ]
                          }
                          compact
                          label="Save to Project Workspace"
                        />
                        <NearbySuppliersLink material="screeding cement" />
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Enter the {finishTerm.toLowerCase()} area to see your
                      estimate.
                    </p>
                  )}
                </div>
                {result && (
                  <div className="border-t border-border/50 px-6 py-3 dark:border-white/5">
                    <StandaloneEstimateAccuracyFeedback />
                    <EstimateDisclaimer
                      text={calcDefaults.estimateDisclaimer}
                    />
                    <ReportCalculationIssue
                      calculatorType="screeding_cost"
                      userInput={{
                        netArea,
                        systemType: result.systemType,
                        coats: result.coats,
                      }}
                      actualResult={{
                        materialCost: result.materialCost ?? 0,
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Navigation to next step */}
        {netArea > 0 && (
          <div className="mt-8 flex flex-col gap-3 rounded-xl border border-border dark:border-white/5 bg-muted/50 dark:bg-white/5 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-foreground dark:text-primary-foreground">
                Next step: Paint Calculator
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Once your walls are screeded, calculate how much paint you'll
                need.
              </p>
            </div>
            <Link
              to="/paint-calculator/"
              className="btn-primary"
              onClick={() => {
                track("screeding_navigate_to_paint_calculator", {});
                logAnalyticsEvent("screeding_navigate_to_paint_calculator", {});
              }}
            >
              <Calculator aria-hidden="true" className="h-4 w-4" />
              {t("Go to Paint Calculator")}
            </Link>
          </div>
        )}
      </div>
      {/* Info note */}
      {availableSystems.length > 0 && (
        <p className="mt-4 text-center text-xs text-muted-foreground">
          All screeding calculations use square metres (m²). Material
          quantities, prices, and coverage rules are admin-configured.
        </p>
      )}

      {!embedded && (
        <RelatedTools
          links={[
            CALC_LINKS.screedingCalc,
            CALC_LINKS.buildToRoof,
            CALC_LINKS.popCeilingCalc,
            CALC_LINKS.tileCalc,
            CALC_LINKS.buildToRoof,
            CALC_LINKS.imageEstimator,
          ]}
        />
      )}
      {/* Ad slot, placement "calculator_mid" */}
      <RecommendedProducts category="plaster" />

      <AdSlot slotKey="calculator_mid" className="mt-8" />
      {/* Native banner slot, placement "calculator_native" */}
      <AdSlot slotKey="calculator_native" className="mt-8" />
    </>
  );
}

// =========================================================
// Helper functions
// =========================================================

function buildExplanationSteps(result: ScreedingSystemResult) {
  const steps: { description: string; value: string }[] = [
    {
      description: "Total screeding area",
      value: `${formatNumber(result.netScreedingArea, 2)} m²`,
    },
    { description: "Coats", value: `${result.coats}` },
    {
      description: "Coverage rule",
      value: `${result.coverageAreaM2} m² per unit group`,
    },
  ];

  if (result.systemType === "putty") {
    steps.push(
      {
        description: `${result.putty.name} base quantity`,
        value: `${formatNumber(result.putty.baseQuantity, 2)} ${result.putty.unit}s`,
      },
      {
        description: `${result.putty.name} waste (${result.putty.wastePercentage}%)`,
        value: `${formatNumber(result.putty.wasteQuantity, 2)} ${result.putty.unit}s`,
      },
      {
        description: `${result.putty.name} final quantity`,
        value: `${formatNumber(result.putty.finalQuantity, 2)} ${result.putty.unit}s`,
      },
      {
        description: `${result.putty.name} purchase quantity`,
        value: `${formatNumber(result.putty.purchaseQuantity)} ${result.putty.unit}s`,
      },
    );
  } else {
    steps.push(
      {
        description: `${result.paint.name} base quantity`,
        value: `${formatNumber(result.paint.baseQuantity, 2)} ${result.paint.unit}s`,
      },
      {
        description: `${result.paint.name} waste (${result.paint.wastePercentage}%)`,
        value: `${formatNumber(result.paint.wasteQuantity, 2)} ${result.paint.unit}s`,
      },
      {
        description: `${result.paint.name} purchase quantity`,
        value: `${formatNumber(result.paint.purchaseQuantity)} ${result.paint.unit}s`,
      },
      {
        description: `${result.cement.name} base quantity`,
        value: `${formatNumber(result.cement.baseQuantity, 2)} ${result.cement.unit}s`,
      },
      {
        description: `${result.cement.name} waste (${result.cement.wastePercentage}%)`,
        value: `${formatNumber(result.cement.wasteQuantity, 2)} ${result.cement.unit}s`,
      },
      {
        description: `${result.cement.name} purchase quantity`,
        value: `${formatNumber(result.cement.purchaseQuantity)} ${result.cement.unit}s`,
      },
    );
    if (result.extra) {
      steps.push(
        {
          description: `${result.extra.name} base quantity`,
          value: `${formatNumber(result.extra.baseQuantity, 2)} ${result.extra.unit}s`,
        },
        {
          description: `${result.extra.name} waste (${result.extra.wastePercentage}%)`,
          value: `${formatNumber(result.extra.wasteQuantity, 2)} ${result.extra.unit}s`,
        },
        {
          description: `${result.extra.name} purchase quantity`,
          value: `${formatNumber(result.extra.purchaseQuantity)} ${result.extra.unit}s`,
        },
      );
    }
  }

  if (result.materialCost != null) {
    steps.push({
      description: "Total estimated material cost",
      value: formatCurrency(result.materialCost, result.currencySymbol),
    });
  }

  return steps;
}

// Printable professional quote, market-currency formatted.
function screedingQuoteOptions(args: {
  result: ScreedingSystemResult;
  labourCost: number;
  currencySymbol: string;
  finishTerm: string;
  transportation?: TransportationChoice;
}): QuoteOptions {
  const { result, labourCost, currencySymbol, finishTerm } = args;
  const fmt = (v: number) => formatCurrency(v, currencySymbol);
  const breakdowns =
    result.systemType === "putty"
      ? [result.putty]
      : [result.paint, result.cement, ...(result.extra ? [result.extra] : [])];
  return {
    title: `FRELUX ${finishTerm} Estimate (${result.systemType === "putty" ? "Putty" : "White Cement + Paint"})`,
    subtitle: `Generated ${new Date().toLocaleDateString()} · ${formatNumber(result.netScreedingArea, 2)} m² · ${result.coats} coats`,
    metaRows: [
      [
        `Net ${finishTerm.toLowerCase()} area`,
        `${formatNumber(result.netScreedingArea, 2)} m²`,
      ],
      ["Coats", String(result.coats)],
    ],
    lines: breakdowns.map((b) => ({
      label: b.name,
      quantity: formatNumber(b.purchaseQuantity),
      unit: b.unit,
      unit_price: b.pricePerUnit == null ? "unpriced" : fmt(b.pricePerUnit),
      line_total: b.totalCost == null ? "N/A" : fmt(b.totalCost),
      detail: `${formatNumber(b.finalQuantity, 2)} ${b.unit}s incl. ${b.wastePercentage}% waste`,
    })),
    totals: [
      {
        label: "Material cost",
        value:
          result.materialCost == null
            ? "(prices not configured)"
            : fmt(result.materialCost),
      },
      { label: "Labour", value: fmt(labourCost) },
      ...(transportationRow(args.transportation, fmt)
        ? [
            {
              label: "Transportation",
              value: transportationRow(args.transportation, fmt)!.value,
            },
          ]
        : []),
      {
        label: "Grand total",
        value:
          result.materialCost == null
            ? "N/A"
            : fmt(
                totalWithTransportation(
                  result.materialCost + labourCost,
                  args.transportation,
                ),
              ),
        strong: true,
      },
    ],
    warnings: result.warnings,
    footer:
      "Estimates are indicative and not a formal quote. Quantities include the configured waste margin; unpriced items are reported, never invented.",
  };
}

function exportScreedingQuote(
  args: Parameters<typeof screedingQuoteOptions>[0],
  transportation?: TransportationChoice,
) {
  printQuote(
    screedingQuoteOptions({ ...args, transportation }),
    "frelux-screeding-estimate.html",
  );
}

function MaterialBreakdownCard({
  breakdown,
  currencySymbol,
  icon,
}: {
  breakdown: ScreedingMaterialBreakdown;
  currencySymbol: string;
  icon: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <div className="rounded-lg border border-border dark:border-white/5 p-3">
      <div className="flex items-center gap-2">
        {icon}
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
          {breakdown.name}
        </p>
      </div>
      <div className="mt-2 space-y-1 text-sm">
        <Row
          label="Base quantity"
          value={`${formatNumber(breakdown.baseQuantity, 2)} ${breakdown.unit}s`}
        />
        {breakdown.wastePercentage > 0 && (
          <>
            <Row
              label={`Waste (${breakdown.wastePercentage}%)`}
              value={`${formatNumber(breakdown.wasteQuantity, 2)} ${breakdown.unit}s`}
            />
            <Row
              label="Final quantity"
              value={`${formatNumber(breakdown.finalQuantity, 2)} ${breakdown.unit}s`}
            />
          </>
        )}
        <Row
          label="Purchase quantity"
          value={`${formatNumber(breakdown.purchaseQuantity)} ${breakdown.unit}s`}
          strong
        />
        {breakdown.pricePerUnit != null && breakdown.pricePerUnit > 0 ? (
          <>
            <Row
              label="Unit price"
              value={formatCurrency(breakdown.pricePerUnit, currencySymbol)}
            />
            <Row
              label="Total cost"
              value={formatCurrency(breakdown.totalCost ?? 0, currencySymbol)}
              strong
            />
          </>
        ) : (
          <p className="text-xs text-accent-yellow">
            {t("Price not configured, cost cannot be calculated.")}
          </p>
        )}
      </div>
    </div>
  );
}

function ConfigItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="block text-muted-foreground">{label}</span>
      <span className="font-semibold text-foreground dark:text-primary-foreground">
        {value}
      </span>
    </div>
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
    <div
      className={
        last ? "" : "border-b border-border/50 pb-6 dark:border-white/5"
      }
    >
      <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-muted-foreground">
        {title}
      </h2>
      {children}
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

function Field({
  label,
  hint,
  help,
  children,
}: {
  label: string;
  hint?: string;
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
        <div className="mt-2">{children}</div>
      </label>
      {help ? <FieldHelper guidance={help} /> : null}
    </div>
  );
}
