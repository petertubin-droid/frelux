import StandaloneEstimateAccuracyFeedback from "@/components/calculators/StandaloneEstimateAccuracyFeedback";
import CalculatorGuideBlock from "@/components/calculators/CalculatorGuideBlock";
import { screedingCalculatorGuide } from "@/content/calculator-guides/screeding-calculator";
import AdSlot from "@/components/ui/AdSlot";
import OpeningsEditor from "@/components/estimators/OpeningsEditor";
import {
  DEFAULT_DOOR_WIDTH_M,
  DEFAULT_DOOR_HEIGHT_M,
  DEFAULT_WINDOW_WIDTH_M,
  DEFAULT_WINDOW_HEIGHT_M,
} from "@/lib/utils";
import { useState, useEffect, useRef } from "react";
import { useAreaUnit } from "@/lib/use-length-unit";
import { CheckCircle2, RotateCcw, ArrowRight } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import { WorkWeatherBanner } from "@/components/ui/WorkWeatherBanner";
import {
  SaveToProjectButton,
  CopyResultsButton,
} from "@/components/calculators";
import { NearbySuppliersLink } from "@/components/map/NearbySuppliersLink";
import { formatNumber } from "@/lib/utils";
import { useSeoOfferCurrency } from "@/lib/international/market-context";
import { Link } from "react-router-dom";
import { track } from "@/lib/analytics";
import { logAnalyticsEvent } from "@/lib/queries";
import { useCalcDefaults } from "@/lib/use-calc-defaults";
import { useTemplateLoader } from "@/lib/useTemplateLoader";
import {
  HowCalculatedSection,
  EstimateDisclaimer,
  ReportCalculationIssue,
} from "@/components/calculators";
import CalculatorNearMe from "@/components/calculators/CalculatorNearMe";
import { useSeo } from "@/lib/seo";
import { RelatedTools, CALC_LINKS } from "@/components/seo/SeoSections";
import RelatedToolsLinks from "@/components/ui/RelatedToolsLinks";
import { SITE_URL } from "@/lib/seo";

// Unified measurement system
import {
  MeasurementInput,
  CalculationBreakdown,
} from "@/components/measurement/MeasurementInput";
import MeasurementTip from "@/components/ui/MeasurementTip";
import { useCalculatorFeedback } from "@/hooks/useCalculatorFeedback";
import MissingFieldsNotice from "@/components/ui/MissingFieldsNotice";
import { missingField } from "@/lib/forms/missing-fields";
import {
  useMeasurementProject,
  useEngineFeatures,
  type ProjectMode,
} from "@/lib/measurement";

// Engine UI components
import {
  EngineExplanationPanel,
  EngineConfidenceBadge,
  EngineConfidenceDetail,
  EngineWasteSelector,
} from "@/components/engine";
import { Button } from "@/components/ui/shadcn/button";
import { useMarket } from "@/lib/international/market-context";
import { resolveMarketRoomUnit } from "@/lib/international/room-unit-defaults";
import { getConstructionTerm } from "@/lib/globalization/construction-terminology";
import { useLanguage } from "@/lib/i18n";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";

export default function ScreedingCalculator({
  embedded = false,
}: { embedded?: boolean } = {}) {
  const { t } = useLanguage();
  const { marketCode, market } = useMarket();
  const finishTerm = getConstructionTerm(
    "wall_finishing",
    marketCode,
    "Wall Finishing",
  );
  useCalcDefaults("screeding");
  const seoOfferCurrency = useSeoOfferCurrency();
  useSeo(
    !embedded
      ? {
          title: `${finishTerm} Calculator, How Much Material Do I Need?`,
          description: `Free ${finishTerm.toLowerCase()} calculator. Enter your room or wall dimensions, doors, and windows to calculate the exact wall area that needs ${finishTerm.toLowerCase()}.`,
          canonicalPath: "/screeding-calculator",
          ogType: "website",
          structuredDataArray: [
            {
              "@context": "https://schema.org",
              "@type": "WebApplication",
              name: `FRELUX ${finishTerm} Calculator`,
              applicationCategory: "BusinessApplication",
              operatingSystem: "Web",
              offers: {
                "@type": "Offer",
                price: "0",
                priceCurrency: seoOfferCurrency,
              },
            },
            {
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: [
                {
                  "@type": "ListItem",
                  position: 1,
                  name: "Home",
                  item: SITE_URL,
                },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: "Calculators",
                  item: `${SITE_URL}/calculators`,
                },
                {
                  "@type": "ListItem",
                  position: 3,
                  name: "Screeding Calculator",
                  item: `${SITE_URL}/screeding-calculator`,
                },
              ],
            },
          ],
        }
      : null,
  );

  const {
    project,
    validation,
    addMeasurement,
    updateMeasurement,
    removeMeasurement,
    resetWithMode,
    applyBuildingPreset,
    setPreferredUnit,
    calculate,
  } = useMeasurementProject({
    calculatorContext: "screeding",
    // Market-aware default: NG keeps the established metres default;
    // imperial markets open in feet. Engine math is unit-converted
    // upstream, never changed here.
    preferredUnit: resolveMarketRoomUnit(market, "meters"),
    projectMode: "single_room",
  });

  // First-visit market detection can resolve after first render: sync the
  // pristine project's preferred unit to the market default without
  // touching any measurements the visitor has already entered.
  const marketRoomUnit = resolveMarketRoomUnit(market, "meters");
  const appliedRoomUnitRef = useRef(marketRoomUnit);
  useEffect(() => {
    if (marketRoomUnit === appliedRoomUnitRef.current) return;
    appliedRoomUnitRef.current = marketRoomUnit;
    const pristine = project.sections.every(
      (section) => section.groups.length === 0,
    );
    if (pristine) setPreferredUnit(marketRoomUnit);
  }, [marketRoomUnit, project, setPreferredUnit]);

  // Template prefill (?template=<id>): loads the template's room into
  // the measurement project, converted to the visitor's market unit.
  // Shared openings editor binding: the first wall measurement's door and
  // window counts. The measurement UI hides its own door/window fields for
  // this page (showOpenings={false}), so there is exactly one control.
  const wallEntries = project.sections
    .flatMap((section) => section.groups)
    .filter((group) => group.entry.surfaceType === "wall");
  // Only take over the openings UI when there is exactly ONE wall surface:
  // with several rooms the measurement rows keep their own per-room door and
  // window fields, which must not disappear.
  const firstEntry = wallEntries.length === 1 ? wallEntries[0] : undefined;
  const screedingOpenings =
    firstEntry
      ? {
          groupId: firstEntry.id,
          rows: [
            {
              id: "door",
              label: "Door",
              widthM: DEFAULT_DOOR_WIDTH_M,
              heightM: DEFAULT_DOOR_HEIGHT_M,
              count: Math.max(0, Math.floor(firstEntry.entry.doors ?? 0)),
            },
            {
              id: "window",
              label: "Window",
              widthM: DEFAULT_WINDOW_WIDTH_M,
              heightM: DEFAULT_WINDOW_HEIGHT_M,
              count: Math.max(0, Math.floor(firstEntry.entry.windows ?? 0)),
            },
          ],
        }
      : null;

  const { templateData: loadedTemplate } = useTemplateLoader();
  const screedTemplateApplied = useRef<string | null>(null);
  useEffect(() => {
    if (!loadedTemplate?.input_data) return;
    if (screedTemplateApplied.current === loadedTemplate.id) return;
    screedTemplateApplied.current = loadedTemplate.id;
    const d = loadedTemplate.input_data as Record<string, unknown>;
    resetWithMode("single_room");
    addMeasurement("Template room", {
      spaceType: "living_room",
      surfaceType: "wall",
      length: Number(d.roomLength) || 0,
      width: Number(d.roomWidth) || 0,
      height: Number(d.wallHeight) || 0,
      doors: Number(d.doors) || 0,
      windows: Number(d.windows) || 0,
      unit: d.unit === "feet" ? "feet" : "meters",
      quantity: 1,
    });
  }, [loadedTemplate, addMeasurement, resetWithMode]);

  // Engine features
  const engine = useEngineFeatures({ calculatorType: "screeding" });

  // The engine answers in square metres; the visitor reads the unit they
  // measure in, so every result goes through one conversion.
  const areaUnit = useAreaUnit();
  const shownArea = (m2: number) => areaUnit.fromSqm(m2);

  const [screedingResult, setScreedingResult] = useState<{
    totalAreaM2: number;
    steps: { label: string; formula: string; value: string }[];
  } | null>(null);

  useEffect(() => {
    track("screeding_calculator_opened", {});
    logAnalyticsEvent("screeding_calculator_opened", {});
  }, []);

  function handleCalculate() {
    if (!validation.valid) return;
    const projectResult = calculate();
    setScreedingResult({
      totalAreaM2: projectResult.totalAreaM2,
      steps: projectResult.steps,
    });
    track("screeding_calculation_completed", {
      totalArea: projectResult.totalAreaM2,
      mode: project.projectMode,
    });
    logAnalyticsEvent("screeding_calculation_completed", {
      totalArea: projectResult.totalAreaM2,
      mode: project.projectMode,
    });
  }

  function startOver() {
    resetWithMode(project.projectMode);
    setScreedingResult(null);
  }

  function handleModeChange(mode: ProjectMode) {
    resetWithMode(mode);
    setScreedingResult(null);
  }

  // Build engine explanation from result
  const engineExplanation = screedingResult
    ? engine.buildExplanation({
        subject: "Screeding Area Calculation",
        resultSummary: `${shownArea(screedingResult.totalAreaM2).toFixed(2)} ${areaUnit.label} total screeding area`,
        steps: screedingResult.steps.map((s) => ({
          description: `${s.label}: ${s.formula}`,
          value: s.value,
        })),
        notes: [
          "All measurements are normalized to metres internally.",
          "Area is always expressed in square metres (m²).",
        ],
      })
    : null;

  // Assess confidence
  const confidence = screedingResult
    ? engine.assessConfidence({
        ruleValid: true,
        inputComplete: validation.valid,
        materialSpecComplete: false, // Screeding calc is area-only, no material spec yet
        marketPriceAvailable: false,
        sourceReliability: "verified",
        productMatched: false,
      })
    : null;

  const {
    fieldsRef,
    resultsRef,
    missing,
    handleCalculate: calculateWithScroll,
    reportMissing,
  } = useCalculatorFeedback<HTMLDivElement>();

  return (
    <>
      {!embedded && (
        <>
          <PageHeader
            variant="tool"
            eyebrow="Tool"
            title={`${finishTerm} Calculator`}
            methodologyLink
            subtitle={`Calculate the wall area for ${finishTerm.toLowerCase()}. Enter room dimensions in feet or metres, and FRELUX handles the conversion.`}
            breadcrumbs={[
              { label: "Home", path: "/" },
              { label: "Calculators", path: "/construction-tools" },
              { label: `${finishTerm} Calculator` },
            ]}
          />
          <WorkWeatherBanner workType="screeding" />
        </>
      )}

      <div
        role="region"
        aria-label={`${finishTerm} calculator`}
        className="mx-auto max-w-3xl px-4 py-10 sm:px-6"
      >
        {!screedingResult && (
          <div
            ref={fieldsRef}
            className="calc-card card p-6 sm:p-8 dark:border-white/5 dark:bg-card space-y-6"
          >
            <MeasurementTip what="measurement unit and surface dimensions" />
            <MeasurementInput
              containerId="screeding-measurements"
              project={project}
              context="screeding"
              validation={validation}
              onProjectModeChange={handleModeChange}
              onAddMeasurement={addMeasurement}
              onUpdateMeasurement={updateMeasurement}
              onRemoveMeasurement={removeMeasurement}
              showOpenings={!screedingOpenings}
              marketCode={marketCode}
              onApplyPreset={(presetId) =>
                applyBuildingPreset(marketCode, presetId, "screeding")
              }
            >
              {project.projectMode === "fence" && (
                <div className="rounded-xl border border-border/80 bg-muted/50 p-4 text-xs text-muted-foreground dark:border-white/10 dark:bg-white/5 dark:text-muted-foreground">
                  <p className="font-medium text-foreground dark:text-primary-foreground mb-1.5">
                    {finishTerm} for Fence
                  </p>
                  Enter the length and height of ONE partition, then the
                  number of partitions and whether one or both faces are
                  finished. The area is: partition length × height × number
                  of partitions × faces (both sides by default). All results
                  are in m².
                </div>
              )}
              {project.projectMode === "house_building" && (
                <div className="rounded-xl border border-border/80 bg-muted/50 p-4 text-xs text-muted-foreground dark:border-white/10 dark:bg-white/5 dark:text-muted-foreground">
                  <p className="font-medium text-foreground dark:text-primary-foreground mb-1.5">
                    {t("House / Building")}
                  </p>
                  Pick a house type above to load a full editable room breakdown
                  (bedrooms, living room, kitchen, toilets & baths...), or add
                  spaces manually. Use quantity for identical rooms (e.g., 12×12
                  ft bedroom × 2).
                </div>
              )}
            </MeasurementInput>

            {/* Openings come from the shared editor in locked mode: the
                engine measures doors and windows at its fixed default
                sizes, so only the counts are editable here. */}
            {screedingOpenings && (
              <OpeningsEditor
                mode="locked"
                allowAdd={false}
                openings={screedingOpenings.rows}
                onChange={(rows) => {
                  const doors = rows.find((r) => r.id === "door")?.count ?? 0;
                  const windows = rows.find((r) => r.id === "window")?.count ?? 0;
                  updateMeasurement(screedingOpenings.groupId, { doors, windows });
                }}
                title="Doors & windows"
                description="Counts only: the engine deducts a door at 0.8 x 2.4 m and a window at 1.2 x 1.2 m."
                addLabel="Add opening"
                emptyHint="No doors or windows recorded for this surface."
                createRow={(existing) => ({
                  id: `opening-${Date.now()}-${existing.length}`,
                  label: "Window",
                  widthM: DEFAULT_WINDOW_WIDTH_M,
                  heightM: DEFAULT_WINDOW_HEIGHT_M,
                  count: 1,
                })}
              />
            )}

            <MissingFieldsNotice fields={missing} />

            <Button
              variant="default"
              type="button"
              onClick={() => {
                if (!validation.valid) {
                  // The button used to sit disabled here, so a visitor with an
                  // empty length saw a dead control and no reason for it.
                  reportMissing(
                    validation.errors
                      .slice(0, 3)
                      .map((message) =>
                        missingField(
                          "screeding-measurements",
                          message.replace(/\.$/, ""),
                        ),
                      ),
                  );
                  return;
                }
                calculateWithScroll(handleCalculate);
              }}
              className="w-full btn-glow py-3 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Calculate {finishTerm} Area
            </Button>
          </div>
        )}

        {screedingResult && (
          <div
            ref={resultsRef}
            className="calc-card card p-6 sm:p-8 dark:border-white/5 dark:bg-card space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
              <h2 className="font-display text-lg font-bold text-foreground dark:text-primary-foreground">
                {finishTerm} Area Result
              </h2>
              {confidence && (
                <div className="ml-auto">
                  <EngineConfidenceBadge result={confidence} />
                </div>
              )}
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-brand-purple/20 bg-gradient-to-br from-primary/5 to-primary/10 p-8 text-center dark:border-brand-purple/30">
              <div className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-primary/10 blur-3xl" />
              <p className="relative text-sm font-medium text-muted-foreground">
                Total {finishTerm} Area
              </p>
              <p className="relative mt-3 text-4xl font-bold text-foreground dark:text-primary-foreground">
                {formatNumber(shownArea(screedingResult.totalAreaM2), 2)}{" "}
                <span className="text-2xl text-muted-foreground">
                  {areaUnit.label}
                </span>
              </p>
              <p className="relative mt-1 text-xs text-muted-foreground">
                {areaUnit.label === "sq ft"
                  ? "Surface area in square feet"
                  : t("Surface area in square metres")}
              </p>
            </div>

            <CalculationBreakdown steps={screedingResult.steps} />

            {/* Engine-powered explanation panel */}
            {engineExplanation && (
              <EngineExplanationPanel result={engineExplanation} />
            )}

            {/* Engine-powered confidence detail */}
            {confidence && <EngineConfidenceDetail result={confidence} />}

            {/* Waste selector (for future material calculation) */}
            <EngineWasteSelector
              resolution={engine.wasteResolution}
              userWaste={engine.userWaste}
              onUserWasteChange={engine.setUserWaste}
            />

            <div className="rounded-xl border border-border/80 bg-muted/50 p-4 text-sm text-muted-foreground dark:border-white/10 dark:bg-white/5 dark:text-muted-foreground">
              <p className="font-medium text-foreground dark:text-primary-foreground mb-1.5">
                {t("Next Step")}
              </p>
              This area feeds into the FRELUX {finishTerm.toLowerCase()}{" "}
              material calculation rules, which determine material quantity
              based on coverage rate and package configuration. The waste
              allowance above will apply when material quantity is calculated.
            </div>

            <div className="flex items-center gap-3">
              <Button
                variant="secondary"
                type="button"
                onClick={startOver}
                className="inline-flex items-center gap-2"
              >
                <RotateCcw aria-hidden="true" className="h-4 w-4" />
                {t("Start Over")}
              </Button>
              <Link
                to="/screeding-calculator?mode=cost"
                state={{ netScreedingArea: screedingResult.totalAreaM2 }}
                className="btn-primary btn-glow inline-flex items-center gap-2"
              >
                {t("Continue to Cost Estimate")}
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>

            <ShareEstimateButton
              showPdf
              estimate={
                screedingResult
                  ? {
                      kind: "Screeding Estimate",
                      summaryLines: [
                        { label: "Finish", value: finishTerm },
                        {
                          label: "Surface area",
                          value: `${formatNumber(shownArea(screedingResult.totalAreaM2), 2)} ${areaUnit.label}`,
                        },
                      ],
                      lineItems: [],
                      totals: [],
                      notes: [
                        "Area only. Material quantities are applied in the cost estimate.",
                      ],
                      link: "/screeding-calculator",
                    }
                  : null
              }
            />
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <CopyResultsButton
                block={{
                  title: "Screeding estimate",
                  lines: [
                    { label: "Finish", value: finishTerm },
                    {
                      label: "Surface area",
                      value: `${formatNumber(shownArea(screedingResult.totalAreaM2), 2)} ${areaUnit.label}`,
                    },
                  ],
                  note: "Area only. Material quantities are calculated in the cost estimate, which applies coverage rates and waste.",
                  sourceUrl:
                    typeof window === "undefined"
                      ? undefined
                      : window.location.href,
                }}
              />
              <NearbySuppliersLink material="screeding cement" />
              <SaveToProjectButton
                calculatorType="screeding"
                calculatorSlug="screeding-calculator"
                calcTitle={`${finishTerm}: ${formatNumber(shownArea(screedingResult.totalAreaM2), 2)} ${areaUnit.label}`}
                calcData={{
                  totalAreaM2: screedingResult.totalAreaM2,
                  steps: screedingResult.steps,
                }}
                resultSummary={{
                  totalAreaM2: screedingResult.totalAreaM2,
                  stepCount: screedingResult.steps.length,
                }}
                materials={[]}
              />
            </div>
          </div>
        )}
      </div>

      <div className="mx-auto max-w-3xl px-4 pb-10 sm:px-6">
        <AdSlot slotKey="calculator_mid" className="mt-8" />

        <HowCalculatedSection methodologyText="Screeding area is calculated by measuring the room length, width, and wall height, normalising to metres using exact conversion factors (1 ft = 0.3048 m), computing wall area as perimeter × height (where perimeter = 2 × (length + width)), and subtracting door and window openings. The final result is in m²." />

        <CalculatorGuideBlock guide={screedingCalculatorGuide} />
        <StandaloneEstimateAccuracyFeedback />
        <EstimateDisclaimer />
        <ReportCalculationIssue calculatorType="screeding-calculator" />
        {!embedded && (
          <>
            <CalculatorNearMe tradeSlug="screeding" />

            <div className="mt-8">
              <RelatedTools links={Object.values(CALC_LINKS)} />
            </div>
            <div className="mt-6">
              <RelatedToolsLinks />
            </div>
          </>
        )}
      </div>
    </>
  );
}
