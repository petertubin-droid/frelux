import { methodologyText } from "@/lib/calculatorMethodology";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import CalculatorGuideBlock from "@/components/calculators/CalculatorGuideBlock";
import { structuralCalculatorGuide } from "@/content/calculator-guides/structural-calculator";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import LoadTemplateButton from "@/components/templates/LoadTemplateButton";
import SaveTemplateButton from "@/components/templates/SaveTemplateButton";
import { useTemplateLoader } from "@/lib/useTemplateLoader";
import SaveToProjectButton from "@/components/calculators/SaveToProjectButton";
import { printQuote, type QuoteOptions } from "@/lib/estimation/quote-export";
import { QuoteShareButton } from "@/components/calculators/QuoteShareButton";
import { useEngineAccess } from "@/lib/use-engine-access";
import { useBuildingSize } from "@/lib/measurement/building-size-context";
import {
  buildingEnvelope,
  roomSpans,
  slabSpanDirection,
} from "@/lib/measurement/building-schedule";
import { useAutoApplyBuilding } from "@/lib/measurement/use-auto-apply-building";
import { InlinePlanPicker } from "@/components/measurement/InlinePlanPicker";
import AnimatedBuildSequence from "@/components/tools/AnimatedBuildSequence";
import { CalculatorSchematic } from "@/components/engineering/CalculatorSchematic";
import {
  SLAB_LAYERS,
  concreteElementSequence,
} from "@/lib/estimation/build-sequence";
import { EnginePreviewLock } from "@/components/premium/EnginePreviewLock";
import {
  useState,
  useCallback,
  useEffect,
  useMemo,
  useId,
  useRef,
} from "react";
import {} from "@/lib/seo";
import {
  designBeam,
  designColumn,
  designSlab,
  getConcreteStandardForMarket,
  getConcreteGradeOptions,
  type BeamDesignInput,
  type ColumnDesignInput,
  type SlabDesignInput,
  type ConcreteGrade,
  type SteelGrade,
  type SupportCondition,
  type BeamType,
  type SlabType,
} from "@/lib/engineering/structural-calculator";
import {
  JURISDICTION_CODES,
  defaultJurisdictionForMarket,
  resolveConcreteGrade,
  STEEL_PROPS,
  type JurisdictionCode,
} from "@/lib/engineering/structural-calculator";
import {
  designConcreteCapacity,
  jurisdictionToDesignCode,
  type DesignCapacityResult,
} from "@/lib/engineering/design-code-concrete";
import {
  asceVelocityPressure,
  enPeakVelocityPressure,
  roofUplift,
  windwardWallPressure,
  WIND_ZONE_DEFAULTS,
  type ExposureCategory,
  type RoofCcZone,
  type WindCode,
} from "@/lib/engineering/wind-load";
import {
  LINE_LOAD_UNIT,
  POINT_LOAD_UNIT,
  KN_PER_KIP,
  KPA_PER_PSF,
  PRESSURE_UNIT,
  type LoadUnitSystem,
  pointLoadToKn,
  pressureToKpa,
  KN_PER_M_PER_LB_PER_FT,
} from "@/lib/measurement/load-units";
import {
  ec8CriticalRegions,
  seismicDetailingAci,
  sdcFromInputs,
  type Ec8DuctilityClass,
  type SeismicDesignCategory,
} from "@/lib/engineering/seismic-detailing";
import {
  BS8666_TABLE2,
  BAR_MASS_KG_M,
  bsShapeLength,
  bsMinimizedLinkLength,
  aciHookGeometry,
  aciTensionDevelopment,
  aciCompressionDevelopment,
  aciTensionLap,
  aciCompressionLap,
  ec2AnchorageLength,
  ec2LapLength,
  generateBvbsFile,
  bbsItemMassKg,
  type BsShapeCode,
  type BbsItem,
} from "@/lib/engineering/bbs-schedule";
import { useMarket } from "@/lib/international/market-context";
import { DimensionalInput } from "@/components/measurement/DimensionalInput";
import {
  FieldHelper,
  GuidedField,
  MixRatioField,
} from "@/components/calculators/InputHelper";
import {
  DEFAULT_MIX_PRESET,
  MIX_PRESETS,
  mixProblem,
} from "@/config/input-guidance";
import { parseDimensionalInput } from "@/lib/globalization/dimensional-parser";
import MeasurementTip from "@/components/ui/MeasurementTip";
import MissingFieldsNotice from "@/components/ui/MissingFieldsNotice";
import { useCalculatorFeedback } from "@/hooks/useCalculatorFeedback";
import { missingField } from "@/lib/forms/missing-fields";
import type { ExtendedLengthUnit } from "@/lib/measurement/extended-units";
import { fromMetersExtended } from "@/lib/measurement/extended-units";
import {
  calculateConcreteTakeoff,
  type ConcreteTakeoffResult,
  type RebarBarGroup,
} from "@/lib/estimation/advanced-takeoff-engine";
import {
  Calculator,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Ruler,
  Layers,
  Wind,
  Activity,
  ListTree,
  TrendingUp,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import RecommendedProducts from "@/components/estimation/RecommendedProducts";
import { SubscriptionGate } from "@/components/subscription/SubscriptionGate";
import {} from "@/components/seo/SeoSections";
import RelatedToolsLinks from "@/components/ui/RelatedToolsLinks";
import { monitoredCalc } from "@/lib/calculator-monitor";
import { Button } from "@/components/ui/shadcn/button";
import EngineerReviewBadge from "@/components/EngineerReviewBadge";
import { useLanguage } from "@/lib/i18n";
import AdSlot from "@/components/ui/AdSlot";
import { NearbySuppliersLink } from "@/components/map/NearbySuppliersLink";
import { NumericInput } from "@/components/ui/NumericInput";
import { ACTION_BTN } from "@/components/calculators/CalculatorActions";
import ToolShell from "@/components/tools/ToolShell";

type Tab = "beam" | "column" | "slab" | "wind" | "seismic" | "bbs" | "concrete";

/** One question per tab, so the row of buttons reads as a menu of answers. */
const TAB_HINTS: Record<Tab, string> = {
  beam: "How deep and how heavily reinforced does a beam need to be for this span?",
  column:
    "How big does a column need to be to carry this load over this height?",
  slab: "How thick does a slab need to be, one-way or two-way?",
  wind: "What wind pressure does this height and terrain produce?",
  seismic: "What detailing does this structure need where the ground shakes?",
  bbs: "What length and weight of bar does this shape need on site?",
  concrete: "How much concrete does this element actually use?",
};

// Printable engineering design sheet: full results, checks,
// formula transparency and warnings for a beam/column/slab run.
function exportDesignSheet(args: {
  kind: "Beam" | "Column" | "Slab" | "Wind" | "Seismic" | "BBS";
  title: string;
  metaRows: Array<[string, string]>;
  checks: Array<{ label: string; pass: boolean }>;
  formulas: string[];
  warnings: string[];
}) {
  printQuote(
    {
      title: `FRELUX ${args.kind} Design Sheet`,
      subtitle: `Generated ${new Date().toLocaleDateString()} · ${args.title}`,
      metaRows: [
        ...args.metaRows,
        [
          "Basis",
          "Simplified preliminary calculations; no code-compliance certification",
        ],
      ],
      lines: args.checks.map((c) => ({
        label: c.label,
        quantity: c.pass ? "PASS" : "FAIL",
        unit: "check",
        unit_price: "-",
        line_total: c.pass ? "PASS" : "FAIL",
      })),
      totals: [
        {
          label: "Checks passed",
          value: `${args.checks.filter((c) => c.pass).length}/${args.checks.length}`,
          strong: true,
        },
      ],
      warnings: args.warnings,
      steps: args.formulas.map((f, i) => ({
        label: `Step ${i + 1}`,
        detail: f,
      })),
      footer:
        "Preliminary screening and quantity-planning output, including a preliminary per-code capacity check (ACI 318-19, Eurocode 2, IS 456, BS 8110 or AS 3600 expressions on the recommended section). FRELUX does not certify compliance with any jurisdictional building code. A locally licensed structural engineer must independently verify the design using current applicable codes, project drawings, load combinations, material data, and site investigations before use or construction.",
    },
    `frelux-${args.kind.toLowerCase()}-design-sheet.html`,
  );
}

export default function StructuralCalculator() {
  const { t } = useLanguage();

  const [tab, setTab] = useState<Tab>("beam");

  return (
    <ToolShell route="/structural-calculator" hideDisclaimer>
      <SubscriptionGate feature="structural_calculator">
        <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
          {/* Tabs */}
          <div className="mb-6 inline-flex flex-wrap rounded-xl border border-border bg-card p-1 dark:border-white/10 dark:bg-card">
            {(
              [
                { id: "beam", label: "Beam", icon: Ruler },
                { id: "column", label: "Column", icon: Layers },
                { id: "slab", label: "Slab", icon: TrendingUp },
                { id: "wind", label: "Wind", icon: Wind },
                { id: "seismic", label: "Earthquake", icon: Activity },
                { id: "bbs", label: "Bar schedule", icon: ListTree },
                { id: "concrete", label: "Concrete volume", icon: Calculator },
              ] as const
            ).map((t) => (
              <Button
                variant="ghost"
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${
                  tab === t.id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground dark:hover:bg-white/5 dark:hover:text-primary-foreground"
                }`}
              >
                <t.icon className="w-4 h-4" />
                {t.label}
              </Button>
            ))}
          </div>

          <p className="mb-6 -mt-2 text-sm text-muted-foreground">
            {TAB_HINTS[tab]}
          </p>

          {tab === "beam" && <BeamCalculator />}
          {tab === "column" && <ColumnCalculator />}
          {tab === "slab" && <SlabCalculator />}
          {tab === "wind" && <WindLoadCalculator />}
          {tab === "seismic" && <SeismicDetailingCalculator />}
          {tab === "bbs" && <BarScheduleCalculator />}
          {tab === "concrete" && <ConcreteTakeoffCalculator />}

          {/* Disclaimer */}
          <div className="mt-8 rounded-2xl border border-amber-200/80 bg-amber-50/50 p-5 dark:border-amber-500/20 dark:bg-amber-500/5">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-amber-900 dark:text-amber-300">
                  {t("Professional Disclaimer")}
                </p>
                <p className="text-xs leading-relaxed text-amber-700 dark:text-amber-400 mt-1.5">
                  Preliminary screening and budget-planning only. Concrete-grade
                  profiles do not mean the full design provisions of Eurocode,
                  BS 8110, ACI 318, IS 456, or local amendments are implemented.
                  This tool does not certify code compliance or produce
                  construction designs. A locally licensed structural engineer
                  must independently verify loads, combinations, detailing,
                  materials, drawings, site conditions, and current
                  jurisdictional requirements before use.
                </p>
              </div>
            </div>
          </div>

          <CalculatorGuideBlock guide={structuralCalculatorGuide} />
        </div>
        {/* Ad slot, placement "calculator_mid" */}
        <RecommendedProducts category="cement" />

        <AdSlot slotKey="calculator_mid" className="mt-8" />
        {/* Native banner slot, placement "calculator_native" */}
        <AdSlot slotKey="calculator_native" className="mt-8" />
      </SubscriptionGate>
    </ToolShell>
  );
}

// ── Concrete quantity takeoff (separate from structural design) ──

export function ConcreteTakeoffCalculator() {
  const resetInputs = () => {
    setElementType("slab");
    setLength("");
    setWidth("");
    setDepth("");
    setCement("");
    setSand("");
    setAggregate("");
    setWaste("0");
    setBagMass("50");
    setBars([]);
    setMetricDims(null);
    setErrors([]);
    setResult(null);
  };
  const { t } = useLanguage();
  const [elementType, setElementType] = useState<
    "slab" | "beam" | "column" | "footing"
  >("slab");
  const [length, setLength] = useState("");
  const [width, setWidth] = useState("");
  const [depth, setDepth] = useState("");
  // A plan chosen anywhere fills the element's plan dimensions here, in the
  // unit the fields are currently in, without a second click.
  const [planNote, setPlanNote] = useState<string | null>(null);
  // The mix starts at the ratio a drawing usually names, so a visitor who only
  // knows the size of the pour is never stopped by three blank "parts" boxes.
  const defaultMix = MIX_PRESETS.find(
    (preset) => preset.key === DEFAULT_MIX_PRESET,
  )!;
  const [cement, setCement] = useState(defaultMix.parts[0]);
  const [sand, setSand] = useState(defaultMix.parts[1]);
  const [aggregate, setAggregate] = useState(defaultMix.parts[2]);
  const [waste, setWaste] = useState("0");
  const [bagMass, setBagMass] = useState("50");
  const [bars, setBars] = useState<
    Array<{ label: string; diameterMm: string; count: string; lengthM: string }>
  >([]);
  const [result, setResult] = useState<ConcreteTakeoffResult | null>(null);
  // Metres as the engine received them, so the build sequence quotes the same
  // dimensions the takeoff used rather than the raw text in the inputs.
  const [metricDims, setMetricDims] = useState<{
    l: number;
    w: number;
    d: number;
  } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const { market, preferredLengthUnit } = useMarket();
  const [dimensionUnit, setDimensionUnit] =
    useState<ExtendedLengthUnit>(preferredLengthUnit);

  const { building } = useBuildingSize();

  /**
   * Fill the element's plan dimensions from the shared building. Depth is not
   * read from a schedule: a building says how long and how wide, never how deep
   * a slab or beam is, so that stays the engineer's own input.
   */
  const applyBuildingEnvelope = useCallback(() => {
    const envelope = buildingEnvelope(building);
    if ("reason" in envelope) {
      setPlanNote(envelope.reason);
      return;
    }
    const inUnit = (metres: number) =>
      String(parseFloat(fromMetersExtended(metres, dimensionUnit).toFixed(2)));
    setLength(inUnit(envelope.lengthM));
    setWidth(inUnit(envelope.widthM));
    setPlanNote(
      `Length and width read from the measured building: ${envelope.lengthM.toFixed(2)} m x ${envelope.widthM.toFixed(2)} m. Depth stays yours to enter.`,
    );
  }, [building, dimensionUnit]);

  useAutoApplyBuilding(applyBuildingEnvelope);
  useEffect(() => {
    setDimensionUnit(preferredLengthUnit);
  }, [market.marketCode, preferredLengthUnit]);
  const { fieldsRef, resultsRef, missing, handleCalculate, reportMissing } =
    useCalculatorFeedback<HTMLDivElement>();

  const calculate = () => {
    const parsedDimensions = [length, width, depth].map((value) =>
      parseDimensionalInput(value, {
        defaultUnit: dimensionUnit,
        minMm: 0.000001,
        maxMm: 1_000_000_000,
      }),
    );
    const dimensionErrors = parsedDimensions.flatMap((parsed, index) =>
      parsed.ok
        ? []
        : [`${["Length", "Width", "Depth"][index]}: ${parsed.errors[0]}`],
    );
    if (dimensionErrors.length) {
      setErrors(dimensionErrors);
      setResult(null);
      // The amber block below lists every problem; the notice also returns the
      // cursor to the first box, which a message alone does not do.
      reportMissing(
        parsedDimensions.flatMap((parsed, index) =>
          parsed.ok
            ? []
            : [
                missingField(
                  ["takeoff-length", "takeoff-width", "takeoff-depth"][index],
                  ["Concrete length", "Concrete width", "Concrete depth"][
                    index
                  ],
                ),
              ],
        ),
      );
      return;
    }
    const [lengthParsed, widthParsed, depthParsed] = parsedDimensions;
    if (!lengthParsed.ok || !widthParsed.ok || !depthParsed.ok) return;
    const scheduled: RebarBarGroup[] = bars.map((bar) => ({
      label: bar.label,
      diameterMm: Number(bar.diameterMm),
      count: Number(bar.count),
      lengthM: Number(bar.lengthM),
    }));
    const response = calculateConcreteTakeoff({
      elementType,
      lengthM: lengthParsed.millimeters / 1000,
      widthM: widthParsed.millimeters / 1000,
      depthM: depthParsed.millimeters / 1000,
      cementParts: Number(cement),
      sandParts: Number(sand),
      aggregateParts: Number(aggregate),
      wastePercent: Number(waste),
      cementBagMassKg: Number(bagMass),
      rebarGroups: scheduled,
    });
    setErrors(response.errors);
    setResult(response.data);
    setMetricDims({
      l: lengthParsed.millimeters / 1000,
      w: widthParsed.millimeters / 1000,
      d: depthParsed.millimeters / 1000,
    });
  };
  // The schedule is data, not markup, so the preview can show a few lines of the
  // same list rather than a different one.
  const takeoffSchedule: Array<[string, string]> = result
    ? [
        [
          `Wet ${result.elementType} volume`,
          `${result.concreteVolumeM3.toFixed(3)} m³`,
        ],
        [
          "Wet volume with allowance",
          `${result.volumeWithWasteM3.toFixed(3)} m³`,
        ],
        ["Cement", `${result.cementBagsToBuy} whole ${bagMass} kg bags`],
        ["Sand", `${result.sandM3.toFixed(3)} m³`],
        ["Coarse aggregate", `${result.aggregateM3.toFixed(3)} m³`],
        [
          "Rebar weight",
          result.rebarWeightKg === null
            ? "Not calculated: add an engineer's schedule"
            : `${result.rebarWeightKg.toFixed(2)} kg (${(result.rebarWeightKg / 1000).toFixed(4)} t)`,
        ],
      ]
    : [];
  // The sequence is text plus engine quantities: no number is invented here.
  const buildSteps = result
    ? concreteElementSequence({
        elementType: result.elementType as
          "slab" | "beam" | "column" | "footing",
        volumeM3: result.concreteVolumeM3,
        volumeWithWasteM3: result.volumeWithWasteM3,
        cementBags: result.cementBagsToBuy,
        sandM3: result.sandM3,
        aggregateM3: result.aggregateM3,
        rebarKg: result.rebarWeightKg,
        lengthM: metricDims?.l ?? 0,
        widthM: metricDims?.w ?? 0,
        depthM: metricDims?.d ?? 0,
      })
    : [];

  const takeoffAccess = useEngineAccess("/concrete-takeoff-calculator");
  const designAccess = useEngineAccess("/structural-calculator");

  const buildConcreteQuote = (): QuoteOptions | null => {
    if (!result) return null;
    const lines: QuoteOptions["lines"] = [
      {
        label: `Wet ${result.elementType} volume`,
        quantity: `${result.concreteVolumeM3.toFixed(3)} m³`,
      },
      {
        label: "Wet volume with allowance",
        quantity: `${result.volumeWithWasteM3.toFixed(3)} m³`,
      },
      {
        label: "Cement",
        quantity: `${result.cementBagsToBuy} whole ${bagMass} kg bags`,
      },
      { label: "Sand", quantity: `${result.sandM3.toFixed(3)} m³` },
      {
        label: "Coarse aggregate",
        quantity: `${result.aggregateM3.toFixed(3)} m³`,
      },
      {
        label: "Rebar weight",
        quantity:
          result.rebarWeightKg === null
            ? "Not calculated: add an engineer's schedule"
            : `${result.rebarWeightKg.toFixed(2)} kg`,
      },
      ...result.rebarGroups.map((group) => ({
        label: `Rebar ${group.label || "group"} Ø${group.diameterMm}mm ×${group.count}`,
        quantity: `${group.totalLengthM.toFixed(2)} m · ${group.weightKg.toFixed(1)} kg`,
      })),
    ];
    return {
      title: `Concrete ${result.elementType} takeoff`,
      subtitle: `Mix ${result.mixParts.join(":")} · ${result.cementBagsToBuy} bags of ${bagMass} kg cement`,
      metaRows: [
        ["Element", result.elementType],
        ["Mix ratio", result.mixParts.join(":")],
        ["Cement bag mass", `${bagMass} kg`],
      ],
      lines,
      totals: [],
      warnings: result.assumptions.slice(0, 6),
      footer:
        "Quantity estimating only. Rectangular dimensions, concrete mix and reinforcement must match the project specification and qualified engineer's design.",
    };
  };
  const exportConcretePdf = () => {
    const quote = buildConcreteQuote();
    if (!quote) return;
    printQuote(quote, "frelux-concrete-takeoff.html");
  };
  const field = (
    label: string,
    value: string,
    set: (value: string) => void,
    placeholder: string,
    min = "0",
    help?: Parameters<typeof FieldHelper>[0]["guidance"],
  ) => (
    <div className="grid gap-1 text-sm font-medium">
      <label className="grid gap-1">
        {label}
        <input
          aria-label={label}
          className="input-field"
          type="number"
          min={min}
          step="any"
          value={value}
          onChange={(e) => set(e.target.value)}
          placeholder={placeholder}
        />
      </label>
      {help ? (
        <FieldHelper guidance={help} currentValue={value} onUseTypical={set} />
      ) : null}
    </div>
  );
  const dimensionField = (
    label: string,
    value: string,
    set: (value: string) => void,
    id?: string,
  ) => (
    <DimensionalInput
      id={id}
      label={label}
      value={value}
      onValueChange={set}
      unit={dimensionUnit}
      onUnitChange={setDimensionUnit}
      minMm={0.000001}
      maxMm={1_000_000_000}
    />
  );
  // Shared templates: a saved concrete takeoff refills this form, and the
  // current one saves as a template. Same loader as tile, POP ceiling and
  // plaster, so a template behaves the same wherever it is opened.
  const { templateData: loadedTemplate } = useTemplateLoader();
  const applyConcreteTemplate = (data: Record<string, unknown>) => {
    if (typeof data.elementType === "string")
      setElementType(
        data.elementType as "slab" | "beam" | "column" | "footing",
      );
    const text = (key: string) =>
      typeof data[key] === "string" || typeof data[key] === "number"
        ? String(data[key])
        : null;
    const lengthValue = text("length");
    if (lengthValue !== null) setLength(lengthValue);
    const widthValue = text("width");
    if (widthValue !== null) setWidth(widthValue);
    const depthValue = text("depth");
    if (depthValue !== null) setDepth(depthValue);
    const cementValue = text("cement");
    if (cementValue !== null) setCement(cementValue);
    const sandValue = text("sand");
    if (sandValue !== null) setSand(sandValue);
    const aggregateValue = text("aggregate");
    if (aggregateValue !== null) setAggregate(aggregateValue);
    const wasteValue = text("waste");
    if (wasteValue !== null) setWaste(wasteValue);
    const bagMassValue = text("bagMass");
    if (bagMassValue !== null) setBagMass(bagMassValue);
    if (Array.isArray(data.bars))
      setBars(
        data.bars as Array<{
          label: string;
          diameterMm: string;
          count: string;
          lengthM: string;
        }>,
      );
    setResult(null);
    setMetricDims(null);
    setErrors([]);
  };

  useEffect(() => {
    const data = loadedTemplate?.input_data;
    if (data) applyConcreteTemplate(data as Record<string, unknown>);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadedTemplate]);

  const concreteTemplateInput = useMemo(
    () => ({
      elementType,
      length,
      width,
      depth,
      cement,
      sand,
      aggregate,
      waste,
      bagMass,
      bars,
    }),
    [
      elementType,
      length,
      width,
      depth,
      cement,
      sand,
      aggregate,
      waste,
      bagMass,
      bars,
    ],
  );

  return (
    <div className="space-y-6">
      <div ref={fieldsRef} className="card p-5 sm:p-7">
        <MeasurementTip what="concrete element type and its three dimensions" />
        <h2 className="mt-4 text-xl font-bold">
          {t("Measured concrete quantities")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Rectangular element quantity takeoff only. It does not size or design
          structural elements. Measurements accept metric or imperial units;
          bare values use the selected default unit.
        </p>
        <div className="mt-5">
          <InlinePlanPicker
            unit={dimensionUnit === "feet" ? "feet" : "meters"}
            onBuildingApplied={applyBuildingEnvelope}
            className="mb-4"
          />
          {planNote && (
            <p
              role="status"
              className="mb-4 text-xs leading-snug text-muted-foreground"
            >
              {planNote}
            </p>
          )}
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="grid gap-1 text-sm font-medium">
            {t("Concrete element type")}
            <select
              aria-label={t("Concrete element type")}
              className="input-field"
              value={elementType}
              onChange={(e) =>
                setElementType(e.target.value as typeof elementType)
              }
            >
              <option value="slab">{t("Slab")}</option>
              <option value="beam">{t("Rectangular beam segment")}</option>
              <option value="column">{t("Rectangular column segment")}</option>
              <option value="footing">{t("Rectangular pad footing")}</option>
            </select>
          </label>
          {dimensionField(
            `${elementType === "column" ? "Column height" : elementType === "beam" ? "Beam length" : elementType === "footing" ? "Footing length" : "Slab length"}`,
            length,
            setLength,
            "takeoff-length",
          )}
          {dimensionField(
            `${elementType === "column" ? "Column side A" : elementType === "beam" ? "Beam width" : elementType === "footing" ? "Footing width" : "Slab width"}`,
            width,
            setWidth,
            "takeoff-width",
          )}
          {dimensionField(
            `${elementType === "column" ? "Column side B" : elementType === "beam" ? "Beam depth" : elementType === "footing" ? "Footing depth" : "Slab thickness"}`,
            depth,
            setDepth,
            "takeoff-depth",
          )}
          <MixRatioField
            cement={cement}
            sand={sand}
            aggregate={aggregate}
            onChangeParts={(parts) => {
              setCement(parts.cement);
              setSand(parts.sand);
              setAggregate(parts.aggregate);
            }}
          />
          {mixProblem(cement, sand, aggregate) ? (
            <p
              role="status"
              className="self-end text-xs font-normal text-amber-700 dark:text-amber-300"
            >
              {mixProblem(cement, sand, aggregate)}
            </p>
          ) : null}
          {field(
            "Additional concrete allowance (%)",
            waste,
            setWaste,
            "5",
            "0",
            "concrete-waste-allowance",
          )}
          {field(
            "Cement bag size (kg)",
            bagMass,
            setBagMass,
            "50",
            "0.1",
            "cement-bag-size",
          )}
        </div>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">
              {t("Rebar schedule (optional)")}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Only calculated from a supplied engineer/drawing schedule. No
              reinforcement design is inferred.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() =>
              setBars((items) => [
                ...items,
                { label: "", diameterMm: "", count: "", lengthM: "" },
              ])
            }
          >
            + Add bar group
          </Button>
        </div>
        {bars.map((bar, i) => (
          <div
            key={i}
            className="mt-3 grid gap-3 rounded-xl bg-muted/40 p-3 sm:grid-cols-4"
          >
            {(
              [
                ["label", "Schedule label"],
                ["diameterMm", "Bar diameter (mm)"],
                ["count", "Bar count"],
                ["lengthM", "Length per bar (m)"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="grid gap-1 text-xs font-medium text-muted-foreground"
              >
                {label}
                <input
                  aria-label={`${label} ${i + 1}`}
                  className="input-field"
                  type={key === "label" ? "text" : "number"}
                  min="0"
                  step="any"
                  value={bar[key]}
                  onChange={(e) =>
                    setBars((items) =>
                      items.map((item, j) =>
                        j === i ? { ...item, [key]: e.target.value } : item,
                      ),
                    )
                  }
                />
              </label>
            ))}
            <button
              type="button"
              className="text-left text-xs text-destructive"
              onClick={() =>
                setBars((items) => items.filter((_, j) => j !== i))
              }
            >
              {t("Remove bar group")}
            </button>
          </div>
        ))}
        <MissingFieldsNotice fields={missing} />

        <Button
          className="mt-5"
          onClick={() => {
            if (missing.length > 0) reportMissing([]);
            handleCalculate(calculate);
          }}
        >
          {t("Calculate concrete takeoff")}
        </Button>
        {errors.length > 0 && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-amber-500/40 bg-amber-50/60 p-4 text-sm text-amber-900 dark:bg-amber-950/20 dark:text-amber-200"
          >
            {errors.map((error) => (
              <p key={error}>{error}</p>
            ))}
          </div>
        )}
      </div>
      {result && buildSteps.length > 0 && (
        <div className="card-elevated p-5 sm:p-7">
          <div className="mb-4">
            <h3 className="font-semibold">
              How a {result.elementType} is built
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              The order the work actually happens in, with the quantities this
              takeoff produced.
            </p>
          </div>
          <AnimatedBuildSequence
            steps={buildSteps}
            kind={result.elementType === "slab" ? "layers" : "member"}
            member={
              result.elementType as "slab" | "beam" | "column" | "footing"
            }
            layers={result.elementType === "slab" ? SLAB_LAYERS : undefined}
            title={`How a ${result.elementType} is built`}
            caption={
              result.elementType === "slab"
                ? "Layer order under a ground slab: subgrade, blinding, then the reinforced slab."
                : "Section through the element: support, reinforcement, formwork, concrete."
            }
          />
        </div>
      )}
      {result && (
        <div ref={resultsRef} className="card-elevated p-5 sm:p-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-bold uppercase tracking-wider text-primary">
              {t("Material quantity schedule")}
            </p>
            <EngineerReviewBadge />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(takeoffAccess.limited
              ? takeoffSchedule.slice(0, takeoffAccess.visibleLines)
              : takeoffSchedule
            ).map(([label, value]) => (
              <div
                key={label}
                className="rounded-xl border border-border bg-card p-4"
              >
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 font-semibold">{value}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Mix ratio {result.mixParts.join(":")} · unrounded cement calculation{" "}
            {result.cementBagsRaw.toFixed(2)} bags
          </p>
          <ul className="mt-4 space-y-2 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
            {result.assumptions.map((note) => (
              <li key={note}>• {note}</li>
            ))}
          </ul>
          {takeoffAccess.limited && (
            <div className="mt-4">
              <EnginePreviewLock
                engine={takeoffAccess.engine!}
                hiddenLines={takeoffAccess.hiddenLines(takeoffSchedule.length)}
              />
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {takeoffAccess.canExport && (
              <button
                type="button"
                onClick={exportConcretePdf}
                className="btn-secondary text-sm"
              >
                {t("Export quote (PDF)")}
              </button>
            )}
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <LoadTemplateButton
                calculatorType="concrete"
                onLoad={(t) =>
                  applyConcreteTemplate(t.input_data as Record<string, unknown>)
                }
              />
              <SaveTemplateButton
                calculatorType="concrete"
                inputData={
                  concreteTemplateInput as unknown as Record<string, unknown>
                }
                defaultName={`${elementType} ${length}×${width}×${depth}`}
              />
            </div>
            <CalculatorResetButton onReset={resetInputs} className="mb-4" />
            <HowCalculatedSection
              methodologyText={methodologyText("structural")}
            />
            <QuoteShareButton
              build={buildConcreteQuote}
              kind="Concrete Takeoff"
              link="/concrete-takeoff-calculator"
            />
          </div>
          <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-50/50 p-3 text-xs text-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
            Quantity estimating only. Rectangular dimensions, concrete mix and
            reinforcement must match the project specification and qualified
            engineer's schedule. Irregular elements and combined pours are not
            modeled.
          </p>
        </div>
      )}
    </div>
  );
}

// ── Beam Calculator ──

/** Preliminary per-code capacity check on the recommended section. */
function CapacityCheckCard({
  capacity,
  designMoment,
  designShear,
  label,
  bLabel,
}: {
  capacity: DesignCapacityResult;
  designMoment: number;
  designShear: number | null;
  label: string;
  bLabel: string;
}) {
  const momentUtil =
    capacity.flexuralCapacityKNm && capacity.flexuralCapacityKNm > 0
      ? designMoment / capacity.flexuralCapacityKNm
      : null;
  const shearUtil =
    designShear !== null &&
    capacity.shearCapacityKN &&
    capacity.shearCapacityKN > 0
      ? designShear / capacity.shearCapacityKN
      : null;
  return (
    <div className="mt-4 rounded-lg border border-input bg-muted/40 p-4">
      <p className="text-sm font-semibold">
        Design code capacity check (preliminary): {label}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Authoritative {bLabel} expressions on the recommended section, using the
        code capacity factor {capacity.capacityFactor}. Not a certification: a
        licensed engineer must verify load combinations and detailing.
      </p>
      <div className="mt-2 grid md:grid-cols-2 gap-3 text-sm">
        {momentUtil !== null && (
          <CheckRow
            label="Flexural utilization"
            pass={momentUtil <= 1}
            value={`${designMoment.toFixed(1)} / ${capacity.flexuralCapacityKNm?.toFixed(1)} kN·m = ${(momentUtil * 100).toFixed(0)}%`}
          />
        )}
        {shearUtil !== null ? (
          <CheckRow
            label="Shear utilization"
            pass={shearUtil <= 1}
            value={`${designShear?.toFixed(1)} / ${capacity.shearCapacityKN?.toFixed(1)} kN = ${(shearUtil * 100).toFixed(0)}%`}
          />
        ) : (
          <p className="text-xs text-muted-foreground">
            Shear capacity not evaluated for this code in the preliminary
            engine; the legacy shear check above still governs.
          </p>
        )}
      </div>
      {capacity.warnings.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-yellow-600 dark:text-yellow-500">
          {capacity.warnings.map((w) => (
            <li key={w}>• {w}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Wind Load ──

function WindLoadCalculator() {
  const { t } = useLanguage();
  const { market } = useMarket();
  const zone = WIND_ZONE_DEFAULTS[market.marketCode];
  const defaultCode: WindCode = zone ? zone.code : ("EN_1991_1_4" as WindCode);
  const [code, setCode] = useState<WindCode>(defaultCode);
  const [vMs, setVMs] = useState(() => (zone ? zone.v_ms : 25));
  const [z, setZ] = useState(10);
  const [exposure, setExposure] = useState<ExposureCategory>("C");
  const [roofZone, setRoofZone] = useState<RoofCcZone>("corner");
  const [areaM2, setAreaM2] = useState(2);
  const [errors, setErrors] = useState<string[]>([]);
  const [showFormulas, setShowFormulas] = useState(false);

  // When the market settles or changes, the standard and wind speed follow it
  // and the shown result is recalculated for them, instead of leaving figures
  // worked under the previous market's standard on screen.
  const [recalcPending, setRecalcPending] = useState(false);
  useEffect(() => {
    const zn = WIND_ZONE_DEFAULTS[market.marketCode];
    setCode(zn ? zn.code : "EN_1991_1_4");
    setVMs(zn ? zn.v_ms : 25);
    setRecalcPending(true);
  }, [market.marketCode]);

  const calculate = useCallback(() => {
    try {
      if (!(vMs > 0)) throw new Error("Wind speed must be positive (m/s).");
      if (!(z > 0)) throw new Error("Reference height must be positive (m).");
      const formulas: string[] = [];
      if (code === "ASCE_7_22") {
        const asce = asceVelocityPressure({ v_ms: vMs, exposure, z });
        const uplift = roofUplift({
          qh_Nm2: asce.qz_Nm2,
          zone: roofZone,
          area_m2: areaM2,
        });
        const wall = windwardWallPressure(asce.qz_Nm2);
        formulas.push(
          asce.formula,
          uplift.formula,
          `Windward wall racking pressure p = qz·(0.8 + 0.18) = ${wall.toFixed(1)} N/m² (ASCE 7-22 Table 27.2-1)`,
        );
        setWindResult({
          formulas,
          rows: [
            {
              label: "Velocity pressure qz",
              value: `${(asce.qz_Nm2 / 1000).toFixed(2)} kPa`,
            },
            { label: "Exposure coefficient Kz", value: asce.kz.toFixed(3) },
            {
              label: `Roof uplift (${roofZone})`,
              value: `${(uplift.netPressure_Nm2 / 1000).toFixed(2)} kPa`,
            },
            {
              label: "Uplift force on panel",
              value: `${(uplift.force_N / 1000).toFixed(2)} kN`,
            },
            {
              label: "Windward wall pressure",
              value: `${(wall / 1000).toFixed(2)} kPa`,
            },
          ],
        });
      } else {
        const en = enPeakVelocityPressure({ vb_ms: vMs, z });
        formulas.push(en.formula);
        setWindResult({
          formulas,
          rows: [
            {
              label: "Basic pressure qb",
              value: `${(en.qb_Nm2 / 1000).toFixed(2)} kPa`,
            },
            { label: "Turbulence intensity Iv(z)", value: en.iv.toFixed(3) },
            { label: "Exposure factor ce(z)", value: en.ce.toFixed(3) },
            {
              label: "Peak velocity pressure qp(z)",
              value: `${(en.qp_Nm2 / 1000).toFixed(2)} kPa`,
            },
          ],
        });
      }
      setErrors([]);
    } catch (e) {
      setErrors([e instanceof Error ? e.message : String(e)]);
      setWindResult(null);
    }
  }, [code, vMs, z, exposure, roofZone, areaM2]);

  const [windResult, setWindResult] = useState<{
    rows: Array<{ label: string; value: string }>;
    formulas: string[];
  } | null>(null);

  // Work the opening figures once on first render. A failed calculation
  // (for example a wind speed of 0) leaves the result empty, so this must not
  // re-run on every render or React loops on the error state.
  const [primed, setPrimed] = useState(false);
  if (!primed) {
    setPrimed(true);
    calculate();
  }
  useEffect(() => {
    if (!recalcPending) return;
    setRecalcPending(false);
    calculate();
  }, [recalcPending, calculate]);

  return (
    <div className="space-y-6">
      <div className="card p-6 sm:p-8 dark:border-white/5 dark:bg-card">
        <InputGrid>
          <SelectInput
            label="Standard"
            value={code}
            onChange={(v) => setCode(v as WindCode)}
            options={[
              { v: "ASCE_7_22", l: "ASCE 7-22 (US/CA/MX/SA)" },
              { v: "EN_1991_1_4", l: "EN 1991-1-4 (UK/EU/AU/IN/NG/JP)" },
            ]}
          />
          <NumInput
            label="Basic wind speed V (m/s)"
            value={vMs}
            onChange={(n) => setVMs(n)}
            step="1"
          />
          <NumInput
            label="Reference height z (m)"
            value={z}
            onChange={(n) => setZ(n)}
            step="1"
          />
          {code === "ASCE_7_22" && (
            <>
              <SelectInput
                label="Exposure category"
                value={exposure}
                onChange={(v) => setExposure(v as ExposureCategory)}
                options={[
                  { v: "B", l: "B (urban/suburban)" },
                  { v: "C", l: "C (open terrain)" },
                  { v: "D", l: "D (flat, unobstructed coast)" },
                ]}
              />
              <SelectInput
                label="Roof uplift zone"
                value={roofZone}
                onChange={(v) => setRoofZone(v as RoofCcZone)}
                options={[
                  { v: "interior", l: "Interior (Zone 1)" },
                  { v: "edge", l: "Edge (Zone 2)" },
                  { v: "corner", l: "Corner (Zone 3)" },
                ]}
              />
              <NumInput
                label="Panel tributary area (m²)"
                value={areaM2}
                onChange={(n) => setAreaM2(n)}
                step="0.5"
              />
            </>
          )}
        </InputGrid>
        {zone && (
          <p className="mt-3 text-xs text-amber-600 dark:text-amber-400">
            {zone.label}. This market default is indicative only: confirm the
            site value with current local wind maps and a licensed engineer.
          </p>
        )}
        {errors.length > 0 && <WarningList warnings={errors} />}
        <div className="mt-4">
          <Button onClick={calculate} className="w-full sm:w-auto">
            <Calculator aria-hidden="true" className="w-4 h-4" />{" "}
            {t("Calculate Wind")}
          </Button>
        </div>
      </div>

      {windResult && (
        <ResultCard>
          <div className="grid md:grid-cols-3 gap-3 text-sm">
            {windResult.rows.map((r) => (
              <DetailItem key={r.label} label={r.label} value={r.value} />
            ))}
          </div>
          <FormulaToggle
            show={showFormulas}
            setShow={setShowFormulas}
            formulas={windResult.formulas}
          />
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportDesignSheet({
                  kind: "Wind",
                  title: `${code === "ASCE_7_22" ? "ASCE 7-22" : "EN 1991-1-4"} · V = ${vMs} m/s · z = ${z} m`,
                  metaRows: windResult.rows.map(
                    (r) => [r.label, r.value] as [string, string],
                  ),
                  checks: [],
                  formulas: windResult.formulas,
                  warnings: zone ? [zone.label] : [],
                })
              }
              className={ACTION_BTN}
            >
              {t("Export design sheet (PDF)")}
            </button>
          </div>
          <EngineerReviewBadge />
        </ResultCard>
      )}
    </div>
  );
}

// ── Seismic Detailing ──

function SeismicDetailingCalculator() {
  const { t } = useLanguage();
  const { market } = useMarket();
  const aciMarket = ["US", "CA", "MX", "SA"].includes(market.marketCode);
  const [standard, setStandard] = useState<"ACI" | "EC8">(
    aciMarket ? "ACI" : "EC8",
  );
  // Market detection can settle after first paint: the standard follows the
  // market so a US visitor is not left on Eurocode 8.
  useEffect(() => {
    setStandard(aciMarket ? "ACI" : "EC8");
  }, [aciMarket]);
  const [sds, setSds] = useState(0.4);
  const [riskCategory, setRiskCategory] = useState(2);
  const [beamDbLong, setBeamDbLong] = useState(20);
  const [beamDbHoop, setBeamDbHoop] = useState(10);
  const [beamH, setBeamH] = useState(500);
  const [beamSpan, setBeamSpan] = useState(5000);
  const [colDbLong, setColDbLong] = useState(25);
  const [colDbHoop, setColDbHoop] = useState(10);
  const [colHc, setColHc] = useState(400);
  const [colHeight, setColHeight] = useState(3000);
  const [dcClass, setDcClass] = useState<Ec8DuctilityClass>("DCM");
  const [ec8BeamH, setEc8BeamH] = useState(500);
  const [ec8ColH, setEc8ColH] = useState(400);
  const [ec8ColClear, setEc8ColClear] = useState(3000);
  const [result, setResult] = useState<{
    title: string;
    rows: Array<{ label: string; value: string }>;
    notes: string[];
    formulas: string[];
  } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [showFormulas, setShowFormulas] = useState(false);

  const calculate = useCallback(() => {
    try {
      if (standard === "ACI") {
        const sdc: SeismicDesignCategory = sdcFromInputs({
          sds,
          riskCategory,
        });
        const r = seismicDetailingAci(
          sdc,
          {
            dbLong: beamDbLong,
            dbHoop: beamDbHoop,
            h: beamH,
            clearSpan: beamSpan,
          },
          {
            dbLong: colDbLong,
            dbHoop: colDbHoop,
            hc: colHc,
            clearHeight: colHeight,
          },
        );
        setResult({
          title: `SDC ${sdc} · ${r.aciLevel} detailing`,
          rows: [
            { label: "Seismic Design Category", value: sdc },
            { label: "Detailing level", value: r.aciLevel },
            {
              label: "Beam hoop spacing (max)",
              value: r.beamCriticalRegionMm
                ? `${r.beamCriticalRegionMm} mm`
                : "n/a",
            },
            {
              label: "Beam critical region",
              value: r.beamCriticalLengthMm
                ? `${r.beamCriticalLengthMm} mm`
                : "n/a",
            },
            {
              label: "Column hoop spacing (max)",
              value: r.columnCriticalRegionMm
                ? `${r.columnCriticalRegionMm} mm`
                : "n/a",
            },
            {
              label: "Column critical region",
              value: r.columnCriticalLengthMm
                ? `${r.columnCriticalLengthMm} mm`
                : "n/a",
            },
            {
              label: "Foundation ties",
              value: r.foundationTies.required ? "Required" : "Not mandatory",
            },
          ],
          notes: [
            r.beamClause,
            r.columnClause,
            r.foundationTies.clause + ": " + r.foundationTies.requirement,
            ...r.notes,
          ],
          formulas: [],
        });
      } else {
        const r = ec8CriticalRegions(dcClass, ec8BeamH, ec8ColH, ec8ColClear);
        setResult({
          title: `EN 1998-1 · ${dcClass}`,
          rows: [
            { label: "Ductility class", value: dcClass },
            {
              label: "Beam critical region",
              value: r.beamCriticalRegionLengthMm
                ? `${r.beamCriticalRegionLengthMm} mm`
                : "Not applicable (DCL)",
            },
            {
              label: "Column critical region",
              value: r.columnCriticalRegionLengthMm
                ? `${r.columnCriticalRegionLengthMm} mm`
                : "Not applicable (DCL)",
            },
          ],
          notes: [...r.notes, r.clause],
          formulas: [],
        });
      }
      setErrors([]);
    } catch (e) {
      setErrors([e instanceof Error ? e.message : String(e)]);
      setResult(null);
    }
  }, [
    standard,
    sds,
    riskCategory,
    beamDbLong,
    beamDbHoop,
    beamH,
    beamSpan,
    colDbLong,
    colDbHoop,
    colHc,
    colHeight,
    dcClass,
    ec8BeamH,
    ec8ColH,
    ec8ColClear,
  ]);

  // Show the opening example once, and again after the market changes the
  // standard. Calling this during render looped forever when the inputs
  // were invalid, because the error path cleared the result it checked.
  const shownOnce = useRef<string | null>(null);
  useEffect(() => {
    if (shownOnce.current === standard) return;
    shownOnce.current = standard;
    calculate();
  }, [standard, calculate]);

  return (
    <div className="space-y-6">
      <div className="card p-6 sm:p-8 dark:border-white/5 dark:bg-card">
        <InputGrid>
          <SelectInput
            label="Standard"
            value={standard}
            onChange={(v) => setStandard(v as "ACI" | "EC8")}
            options={[
              { v: "ACI", l: "ASCE 7-22 + ACI 318-19 (US/CA/MX/SA)" },
              { v: "EC8", l: "EN 1998-1 (UK/EU/IN/AU)" },
            ]}
          />
          {standard === "ACI" ? (
            <>
              <NumInput
                label="Mapped S_DS (g)"
                value={sds}
                onChange={(n) => setSds(n)}
                step="0.05"
              />
              <SelectInput
                label="Risk category"
                value={String(riskCategory)}
                onChange={(v) => setRiskCategory(Number(v))}
                options={[
                  { v: "1", l: "I (low hazard)" },
                  { v: "2", l: "II (typical)" },
                  { v: "3", l: "III (high occupancy)" },
                  { v: "4", l: "IV (essential)" },
                ]}
              />
              <NumInput
                label="Beam long. bar dia (mm)"
                value={beamDbLong}
                onChange={(n) => setBeamDbLong(n)}
                step="2"
              />
              <NumInput
                label="Beam hoop dia (mm)"
                value={beamDbHoop}
                onChange={(n) => setBeamDbHoop(n)}
                step="2"
              />
              <NumInput
                label="Beam depth h (mm)"
                value={beamH}
                onChange={(n) => setBeamH(n)}
                step="50"
              />
              <NumInput
                label="Beam clear span (mm)"
                value={beamSpan}
                onChange={(n) => setBeamSpan(n)}
                step="100"
              />
              <NumInput
                label="Column long. bar dia (mm)"
                value={colDbLong}
                onChange={(n) => setColDbLong(n)}
                step="2"
              />
              <NumInput
                label="Column hoop dia (mm)"
                value={colDbHoop}
                onChange={(n) => setColDbHoop(n)}
                step="2"
              />
              <NumInput
                label="Column depth hc (mm)"
                value={colHc}
                onChange={(n) => setColHc(n)}
                step="50"
              />
              <NumInput
                label="Column clear height (mm)"
                value={colHeight}
                onChange={(n) => setColHeight(n)}
                step="100"
              />
            </>
          ) : (
            <>
              <SelectInput
                label="Ductility class"
                value={dcClass}
                onChange={(v) => setDcClass(v as Ec8DuctilityClass)}
                options={[
                  { v: "DCL", l: "DCL (low)" },
                  { v: "DCM", l: "DCM (medium)" },
                  { v: "DCH", l: "DCH (high)" },
                ]}
              />
              <NumInput
                label="Beam depth hb (mm)"
                value={ec8BeamH}
                onChange={(n) => setEc8BeamH(n)}
                step="50"
              />
              <NumInput
                label="Column depth hc (mm)"
                value={ec8ColH}
                onChange={(n) => setEc8ColH(n)}
                step="50"
              />
              <NumInput
                label="Column clear height lcl (mm)"
                value={ec8ColClear}
                onChange={(n) => setEc8ColClear(n)}
                step="100"
              />
            </>
          )}
        </InputGrid>
        <p className="mt-3 text-xs text-muted-foreground">
          Seismic inputs (S_DS, risk category, ductility class, site class) come
          from a site-specific seismic hazard study. FRELUX derives the
          detailing rules; it does not perform a seismic response analysis.
        </p>
        {errors.length > 0 && <WarningList warnings={errors} />}
        <div className="mt-4">
          <Button onClick={calculate} className="w-full sm:w-auto">
            <Calculator aria-hidden="true" className="w-4 h-4" /> Calculate
            Detailing
          </Button>
        </div>
      </div>

      {result && (
        <ResultCard>
          <h3 className="text-base font-semibold">{result.title}</h3>
          <div className="mt-2 grid md:grid-cols-3 gap-3 text-sm">
            {result.rows.map((r) => (
              <DetailItem key={r.label} label={r.label} value={r.value} />
            ))}
          </div>
          {result.notes.length > 0 && <WarningList warnings={result.notes} />}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportDesignSheet({
                  kind: "Seismic",
                  title: result.title,
                  metaRows: result.rows.map(
                    (r) => [r.label, r.value] as [string, string],
                  ),
                  checks: [],
                  formulas: result.formulas,
                  warnings: result.notes,
                })
              }
              className={ACTION_BTN}
            >
              {t("Export design sheet (PDF)")}
            </button>
          </div>
          <EngineerReviewBadge />
        </ResultCard>
      )}
    </div>
  );
}

// ── Bar Bending Schedule (BBS): BS 8666:2020 + ACI SP-66 + BVBS export ──

const BBS_SHAPES: Array<{ code: BsShapeCode; label: string; dims: string }> = [
  { code: "00", label: "00 - Straight bar", dims: "A" },
  { code: "11", label: "11 - Single bend (L)", dims: "A, B" },
  { code: "21", label: "21 - L-bar (2 bends)", dims: "A, B, C" },
  { code: "33", label: "33 - U-bar", dims: "A, B, C" },
  { code: "41", label: "41 - Link / stirrup", dims: "A, B, C, D, (E)" },
  { code: "51", label: "51 - Double link", dims: "A, B, C" },
  { code: "63", label: "63 - Closed link, 135 deg hooks", dims: "A, B, C" },
  { code: "67", label: "67 - Special (Clause 10)", dims: "A" },
  { code: "77", label: "77 - Helix (turns = C, lap = B)", dims: "A, C" },
];

function BarScheduleCalculator() {
  const { t } = useLanguage();
  const [shape, setShape] = useState<BsShapeCode>("21");
  const [d, setD] = useState(12);
  const [qty, setQty] = useState(10);
  const [dimA, setDimA] = useState(1000);
  const [dimB, setDimB] = useState(400);
  const [dimC, setDimC] = useState(200);
  const [dimD, setDimD] = useState(300);
  const [dimE, setDimE] = useState(0);
  const [minimizeHooks, setMinimizeHooks] = useState(false);
  const [showFormulas, setShowFormulas] = useState(false);

  // Lap / development inputs: the standard and the opening bar follow the
  // market (ACI and a #7 bar in ACI markets, EC2 and a 20 mm bar elsewhere),
  // including a market that settles after first paint.
  const { market } = useMarket();
  const aciMarket = ["US", "CA", "MX", "SA"].includes(market.marketCode);
  const [lapStd, setLapStd] = useState<"ACI" | "EC2">(
    aciMarket ? "ACI" : "EC2",
  );
  const [lapDia, setLapDia] = useState(aciMarket ? 22.2 : 20);
  const lapMarketRef = useRef(aciMarket);
  useEffect(() => {
    if (lapMarketRef.current === aciMarket) return;
    lapMarketRef.current = aciMarket;
    setLapStd(aciMarket ? "ACI" : "EC2");
    setLapDia(aciMarket ? 22.2 : 20);
  }, [aciMarket]);
  const [fy, setFy] = useState(420);
  const [fc, setFc] = useState(28);
  const [bond, setBond] = useState<"good" | "poor">("good");
  const [topBar, setTopBar] = useState<"top" | "other">("other");

  // The cutting length is worked from the inputs on screen. Holding it until
  // Calculate left a stale length beside a live bar mass, so changing the
  // bar size re-weighed the old length at the new size; and calculating
  // during render looped forever when a dimension was invalid.
  const { bbsResult, errors } = useMemo(() => {
    try {
      const res =
        minimizeHooks && (shape === "51" || shape === "63")
          ? bsMinimizedLinkLength(shape, { A: dimA, B: dimB, d })
          : bsShapeLength(shape, {
              A: dimA,
              B: dimB,
              C: dimC,
              D: dimD,
              E: dimE,
              d,
            });
      if (!(res.L > 0)) {
        return {
          bbsResult: null,
          errors: [
            "These dimensions give no bar: the bends take more than the legs. Check A, B and C.",
          ],
        };
      }
      return { bbsResult: res, errors: [] as string[] };
    } catch (e) {
      return {
        bbsResult: null,
        errors: [e instanceof Error ? e.message : String(e)],
      };
    }
  }, [shape, d, dimA, dimB, dimC, dimD, dimE, minimizeHooks]);


  const table2 = BS8666_TABLE2[d];
  const massPerM = BAR_MASS_KG_M[d] ?? 0;
  const totalLengthM = bbsResult ? (bbsResult.L / 1000) * qty : 0;
  const totalMass = totalLengthM * massPerM;

  const item: BbsItem = {
    pos: "1",
    count: qty,
    dia: d,
    steelGrade: "B500B",
    lengthMm: bbsResult ? bbsResult.L : 0,
    shapeCode: shape,
    dims: { A: dimA, B: dimB, C: dimC, D: dimD, E: dimE },
  };

  const downloadBvbs = () => {
    if (!bbsResult) return;
    const file = generateBvbsFile([item], {
      projectName: "FRELUX BBS",
      sender: "FRELUX",
    });
    const blob = new Blob([file], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "frelux-bbs-stabliste.bfx";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Lap / development results
  const lapResult = (() => {
    try {
      if (lapStd === "ACI") {
        const dev = aciTensionDevelopment({
          db: lapDia,
          fy,
          fc,
          castingPosition: topBar,
          spacingCase: "good",
        });
        const ldc = aciCompressionDevelopment({ db: lapDia, fy, fc });
        const lapT = aciTensionLap({
          db: lapDia,
          fy,
          fc,
          castingPosition: topBar,
          spacingCase: "good",
          spliceClass: "B",
        });
        const lapC = aciCompressionLap({ db: lapDia, fy, fc });
        return {
          rows: [
            {
              label: "Tension development ld",
              value: `${dev.ld.toFixed(0)} mm`,
            },
            {
              label: "Compression development ldc",
              value: `${ldc.ld.toFixed(0)} mm`,
            },
            {
              label: "Tension lap (Class B)",
              value: `${lapT.ls.toFixed(0)} mm`,
            },
            { label: "Compression lap", value: `${lapC.ls.toFixed(0)} mm` },
          ],
          formulas: [dev.formula, ldc.formula, lapT.formula, lapC.formula],
          notes: [...lapC.notes],
        };
      }
      const anch = ec2AnchorageLength({
        db: lapDia,
        fyk: 500,
        fck: fc,
        bondCondition: bond,
      });
      const anchC = ec2AnchorageLength({
        db: lapDia,
        fyk: 500,
        fck: fc,
        bondCondition: bond,
        member: "compression",
      });
      const lap = ec2LapLength({
        db: lapDia,
        fyk: 500,
        fck: fc,
        bondCondition: bond,
        percentLapped: 50,
      });
      return {
        rows: [
          {
            label: "Tension anchorage lbd",
            value: `${anch.lbd.toFixed(0)} mm`,
          },
          {
            label: "Compression anchorage lbd",
            value: `${anchC.lbd.toFixed(0)} mm`,
          },
          {
            label: "Lap length l0 (50% lapped)",
            value: `${lap.l0.toFixed(0)} mm`,
          },
          {
            label: "Design bond stress fbd",
            value: `${anch.fbd.toFixed(2)} MPa`,
          },
        ],
        formulas: [anch.formula, lap.formula],
        notes: [
          "EC2 path assumes straight ribbed bars, fyk = 500 MPa, alpha factors 1.0 and As,required/As,provided = 1.0 (full yield).",
        ],
      };
    } catch (e) {
      return {
        rows: [],
        formulas: [],
        notes: [e instanceof Error ? e.message : String(e)],
      };
    }
  })();

  const hook = aciHookGeometry(
    d <= 20 ? d : 20,
    shape === "41" || shape === "63" ? "seismic135" : "primary90",
  );

  return (
    <div className="space-y-6">
      <div className="card p-6 sm:p-8 dark:border-white/5 dark:bg-card">
        <h3 className="text-base font-semibold">
          Bar shape (BS 8666:2020 Table 3)
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Cutting lengths per BS 8666:2020 Table 3 formulas with the Table 2
          minimum scheduling radius. Mandrel diameters and end projections are
          shown so the schedule is fabrication-ready.
        </p>
        <div className="mt-4">
          <InputGrid>
            <SelectInput
              label="Shape code"
              value={shape}
              onChange={(v) => setShape(v as BsShapeCode)}
              options={BBS_SHAPES.map((sh) => ({ v: sh.code, l: sh.label }))}
            />
            <SelectInput
              label="Bar size d (mm)"
              value={String(d)}
              onChange={(v) => setD(Number(v))}
              options={Object.keys(BS8666_TABLE2).map((k) => ({
                v: k,
                l: `${k} mm`,
              }))}
            />
            <NumInput
              label="Quantity"
              value={qty}
              onChange={(n) => setQty(n)}
              step={"1"}
            />
            <NumInput
              label="A (mm)"
              value={dimA}
              onChange={(n) => setDimA(n)}
              step={"10"}
            />
            <NumInput
              label="B (mm)"
              value={dimB}
              onChange={(n) => setDimB(n)}
              step={"10"}
            />
            <NumInput
              label="C (mm)"
              value={dimC}
              onChange={(n) => setDimC(n)}
              step={"10"}
            />
            {shape === "41" && (
              <>
                <NumInput
                  label="D (mm)"
                  value={dimD}
                  onChange={(n) => setDimD(n)}
                  step={"10"}
                />
                <NumInput
                  label="E (mm, optional)"
                  value={dimE}
                  onChange={(n) => setDimE(n)}
                  step={"10"}
                />
              </>
            )}
            {(shape === "51" || shape === "63") && (
              <SelectInput
                label="Hook legs (C)/(D)"
                value={minimizeHooks ? "min" : "sched"}
                onChange={(v) => setMinimizeHooks(v === "min")}
                options={[
                  { v: "sched", l: "Scheduled dimensions" },
                  { v: "min", l: "Minimized hooks (Table 3 variant)" },
                ]}
              />
            )}
          </InputGrid>
        </div>
        {errors.length > 0 && <WarningList warnings={errors} />}
      </div>

      {bbsResult && (
        <ResultCard>
          <div className="grid md:grid-cols-3 gap-3 text-sm">
            <DetailItem
              label="Cutting length per bar"
              value={`${bbsResult.L.toFixed(0)} mm`}
            />
            <DetailItem
              label="Total length"
              value={`${totalLengthM.toFixed(2)} m`}
            />
            <DetailItem
              label="Total mass"
              value={`${totalMass.toFixed(1)} kg`}
            />
            <DetailItem
              label="Min scheduling radius r"
              value={table2 ? `${table2.r} mm` : "n/a"}
            />
            <DetailItem
              label="Min mandrel diameter M"
              value={table2 ? `${table2.M} mm` : "n/a"}
            />
            <DetailItem label="Bar mass" value={`${massPerM} kg/m`} />
            {shape === "41" || shape === "63" ? (
              <>
                <DetailItem
                  label="ACI 135 deg seismic hook bend dia"
                  value={`${hook.insideBendDiameter.toFixed(1)} mm`}
                />
                <DetailItem
                  label="Hook straight extension"
                  value={`${hook.straightExtension.toFixed(1)} mm`}
                />
              </>
            ) : null}
          </div>
          <FormulaToggle
            show={showFormulas}
            setShow={setShowFormulas}
            formulas={[
              bbsResult.formula,
              ...(shape === "41" || shape === "63" ? [hook.clause] : []),
            ]}
          />
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button type="button" onClick={downloadBvbs} className={ACTION_BTN}>
              {t("Export BVBS / .bfx (CNC machines)")}
            </button>
            <button
              type="button"
              onClick={() =>
                exportDesignSheet({
                  kind: "BBS",
                  title: `BS 8666 shape ${shape} - d${d} - ${qty} no.`,
                  metaRows: [
                    ["Shape code", shape],
                    ["Bar size", `${d} mm`],
                    ["Quantity", `${qty}`],
                    ["Cutting length per bar", `${bbsResult.L.toFixed(0)} mm`],
                    ["Total mass", `${totalMass.toFixed(1)} kg`],
                  ],
                  checks: [],
                  formulas: [bbsResult.formula],
                  warnings: [
                    "BVBS export is a compatible Stabliste subset: verify import on the target CNC controller before production use.",
                  ],
                })
              }
              className={ACTION_BTN}
            >
              {t("Export schedule sheet (PDF)")}
            </button>
          </div>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            BVBS export is a compatible Stabliste subset. Verify import into the
            target shear/bend line controller on a sample position before
            production use.
          </p>
          <EngineerReviewBadge />
        </ResultCard>
      )}

      <div className="card p-6 sm:p-8 dark:border-white/5 dark:bg-card">
        <h3 className="text-base font-semibold">
          {t("Lap and development lengths")}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Tension and compression development and lap lengths by bond
          conditions: ACI 318-19 Chapter 25 (simplified) or EN 1992-1-1 Sections
          8.4/8.7.
        </p>
        <div className="mt-4">
          <InputGrid>
            <SelectInput
              label="Standard"
              value={lapStd}
              onChange={(v) => setLapStd(v as "ACI" | "EC2")}
              options={[
                { v: "ACI", l: "ACI 318-19 (Ch. 25)" },
                { v: "EC2", l: "EN 1992-1-1 (EC2 8.4/8.7)" },
              ]}
            />
            <NumInput
              label="Bar diameter (mm)"
              value={lapDia}
              onChange={(n) => setLapDia(n)}
              step={"1.6"}
            />
            {lapStd === "ACI" ? (
              <>
                <NumInput
                  label="fy (MPa)"
                  value={fy}
                  onChange={(n) => setFy(n)}
                  step={"10"}
                />
                <NumInput
                  label="fc' (MPa)"
                  value={fc}
                  onChange={(n) => setFc(n)}
                  step={"1"}
                />
                <SelectInput
                  label="Casting position (psi_t)"
                  value={topBar}
                  onChange={(v) => setTopBar(v as "top" | "other")}
                  options={[
                    { v: "other", l: "Bottom/other (1.0)" },
                    { v: "top", l: "Top bar > 300 mm below (1.3)" },
                  ]}
                />
              </>
            ) : (
              <>
                <NumInput
                  label="fck (MPa)"
                  value={fc}
                  onChange={(n) => setFc(n)}
                  step={"1"}
                />
                <SelectInput
                  label="Bond condition (eta1)"
                  value={bond}
                  onChange={(v) => setBond(v as "good" | "poor")}
                  options={[
                    { v: "good", l: "Good bond (eta1 = 1.0)" },
                    { v: "poor", l: "Poor bond (eta1 = 0.7)" },
                  ]}
                />
              </>
            )}
          </InputGrid>
        </div>
        {lapResult.rows.length > 0 && (
          <div className="mt-4 grid md:grid-cols-3 gap-3 text-sm">
            {lapResult.rows.map((r) => (
              <DetailItem key={r.label} label={r.label} value={r.value} />
            ))}
          </div>
        )}
        {lapResult.notes.length > 0 && (
          <WarningList warnings={lapResult.notes} />
        )}
      </div>
    </div>
  );
}

/**
 * Reads a clear span from the measured building.
 *
 * A room is built from four walls, so its sides are the clear distances between
 * supports the schedule already defines. Nothing is derived for a room with a
 * missing side: the picker says so instead of filling a span.
 */
function MeasuredSpanPicker({
  onPick,
  hint,
}: {
  onPick: (span: {
    label: string;
    shortSpanM: number;
    longSpanM: number;
  }) => void;
  hint: string;
}) {
  const { t } = useLanguage();
  const { building } = useBuildingSize();
  const spans = useMemo(() => roomSpans(building), [building]);
  const usable = useMemo(
    () => spans.filter((r) => r.shortSpanM !== null && r.longSpanM !== null),
    [spans],
  );
  const [note, setNote] = useState<string | null>(null);

  if (spans.length === 0) return null;

  return (
    <div className="sm:col-span-2">
      <div className="flex flex-wrap items-center gap-2">
        <label
          className="text-xs font-medium text-muted-foreground"
          htmlFor="measured-span-room"
        >
          {t("Room")}
        </label>
        <select
          id="measured-span-room"
          defaultValue=""
          onChange={(event) => {
            const room = usable.find((r) => r.id === event.target.value);
            if (!room || room.shortSpanM === null || room.longSpanM === null) {
              const missing = spans.find((r) => r.id === event.target.value);
              setNote(
                missing?.reason ??
                  "That room has no usable span, so no span was filled.",
              );
              return;
            }
            onPick({
              label: room.label,
              shortSpanM: room.shortSpanM,
              longSpanM: room.longSpanM,
            });
            setNote(
              `${room.label}: ${room.shortSpanM.toFixed(2)} m clear by ${room.longSpanM.toFixed(2)} m, read from the measured building.`,
            );
          }}
          className="rounded-md border border-input bg-background px-2 py-1 text-sm"
        >
          <option value="">{t("Use measured room span")}</option>
          {usable.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label} ({r.shortSpanM?.toFixed(2)} x {r.longSpanM?.toFixed(2)}{" "}
              m)
            </option>
          ))}
        </select>
        <span className="text-xs text-muted-foreground">{t(hint)}</span>
      </div>
      {note && (
        <p
          role="status"
          className="mt-1 text-xs leading-snug text-muted-foreground"
        >
          {note}
        </p>
      )}
    </div>
  );
}

function BeamCalculator() {
  const { t } = useLanguage();
  const designAccess = useEngineAccess("/structural-calculator");
  // Lengths are entered in the unit the market actually uses. A US engineer
  // typing 16 into a field labelled metres would have designed a 16 m beam.
  const { preferredLengthUnit } = useMarket();
  // The opening beam is stated in each system: 4.5 m span, 3 m tributary,
  // 2 + 3 kPa, or 15 ft, 10 ft, 40 + 60 psf. A feet visitor used to get the
  // metric numbers relabelled, a 4.5 ft beam under 2 and 3 psf (about a
  // twentieth of the intended load).
  const opensImperial = preferredLengthUnit !== "meters";
  const [span, setSpan] = useState(opensImperial ? 15 : 4.5);
  const [lengthUnit, setLengthUnit] = useState<"m" | "ft">(
    opensImperial ? "ft" : "m",
  );
  const toMetres = (value: number) =>
    lengthUnit === "ft" ? value * 0.3048 : value;
  const [beamType, setBeamType] = useState<BeamType>("suspended_beam");
  const [support, setSupport] = useState<SupportCondition>("simply_supported");
  const [liveLoad, setLiveLoad] = useState(opensImperial ? 40 : 2.0);
  const [deadLoad, setDeadLoad] = useState(opensImperial ? 60 : 3.0);
  // The span already follows the market; the loads that decide the section
  // have to as well. The engine stays in kN and kPa and the conversion happens
  // once, exactly, at the edge.
  const [loadSystem, setLoadSystem] = useState<LoadUnitSystem>(
    opensImperial ? "imperial" : "metric",
  );
  const [tribWidth, setTribWidth] = useState(opensImperial ? 10 : 3.0);
  // The market can settle after the first render: convert what is typed so
  // the beam keeps its size and load instead of reading 4.5 m as 4.5 ft.
  const beamUnitRef = useRef<"m" | "ft">(opensImperial ? "ft" : "m");
  useEffect(() => {
    const next = preferredLengthUnit === "meters" ? "m" : "ft";
    if (beamUnitRef.current === next) return;
    beamUnitRef.current = next;
    const toFt = next === "ft";
    const len = (v: number) =>
      parseFloat((toFt ? v / 0.3048 : v * 0.3048).toFixed(2));
    const pr = (v: number) =>
      parseFloat(
        (toFt ? v / KPA_PER_PSF : v * KPA_PER_PSF).toFixed(toFt ? 0 : 2),
      );
    setLengthUnit(next);
    setSpan(len);
    setTribWidth(len);
    setLoadSystem(toFt ? "imperial" : "metric");
    setLiveLoad(pr);
    setDeadLoad(pr);
  }, [preferredLengthUnit]);

  const { market } = useMarket();
  const [jurisdiction, setJurisdiction] = useState<JurisdictionCode>(() =>
    defaultJurisdictionForMarket(market.marketCode),
  );

  // Follow the market's code until the engineer overrides it.
  useEffect(() => {
    setJurisdiction(defaultJurisdictionForMarket(market.marketCode));
  }, [market.marketCode]);
  const concreteStandard = useMemo(
    () => getConcreteStandardForMarket(market.marketCode),
    [market.marketCode],
  );
  const concreteOptions = useMemo(
    () => getConcreteGradeOptions(market.marketCode),
    [market.marketCode],
  );

  const [concreteGrade, setConcreteGrade] = useState<ConcreteGrade>(
    () => concreteStandard.defaultGrade as ConcreteGrade,
  );
  const [steelGrade, setSteelGrade] = useState<SteelGrade>("Fe500");
  const [cover, setCover] = useState(25);
  // Bearing width at each support, mm. Zero means not stated, and the engine
  // then applies only the clear span plus d limit and says so.
  const [supportWidth, setSupportWidth] = useState(0);
  const [result, setResult] = useState<ReturnType<typeof designBeam> | null>(
    null,
  );
  const [capacity, setCapacity] = useState<DesignCapacityResult | null>(null);
  const [showFormulas, setShowFormulas] = useState(false);

  useEffect(() => {
    setConcreteGrade(concreteStandard.defaultGrade as ConcreteGrade);
  }, [market.marketCode, concreteStandard.defaultGrade]);

  const calculate = useCallback(() => {
    const input: BeamDesignInput = {
      span: toMetres(span),
      beam_type: beamType,
      support_condition: support,
      live_load: pressureToKpa(liveLoad, loadSystem),
      dead_load: pressureToKpa(deadLoad, loadSystem),
      tributary_width: toMetres(tribWidth),
      concrete_grade: concreteGrade,
      steel_grade: steelGrade,
      cover_mm: cover,
      support_width_mm: supportWidth > 0 ? supportWidth : undefined,
      market_code: market.marketCode,
      jurisdiction_code: jurisdiction,
    };
    const beamResult = monitoredCalc("Structural Calculator", () =>
      designBeam(input),
    );
    setResult(beamResult);
    // Authoritative per-code capacity check on the recommended section
    const preset = resolveConcreteGrade(concreteGrade, market.marketCode);
    const code = jurisdictionToDesignCode(jurisdiction);
    if (code === null) {
      // Unmapped jurisdiction: quantities stand, capacity is withheld.
      setCapacity(null);
      return;
    }
    const codeFck =
      code === "BS_8110" || code === "IS_456"
        ? (preset.fcu ?? preset.fck ?? 25)
        : (preset.fck ?? preset.fcu ?? 25);
    try {
      setCapacity(
        designConcreteCapacity({
          code,
          b: beamResult.recommended_width,
          d: Math.max(beamResult.recommended_depth - cover - 25, 1),
          D: beamResult.recommended_depth,
          As: Math.max(beamResult.area_steel_required, 1),
          fck: codeFck,
          fy: STEEL_PROPS[steelGrade].fy,
        }),
      );
    } catch {
      setCapacity(null);
    }
  }, [
    span,
    beamType,
    support,
    liveLoad,
    deadLoad,
    loadSystem,
    tribWidth,
    concreteGrade,
    steelGrade,
    cover,
    supportWidth,
    market.marketCode,
    jurisdiction,
    lengthUnit,
  ]);

  if (!result) {
    calculate();
  }

  return (
    <div className="space-y-6">
      <div className="card p-6 sm:p-8 dark:border-white/5 dark:bg-card">
        <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
          {t(
            "Support bearing width caps the effective span at clear span plus bearing (BS 8110-1 cl. 3.4.1.1). Leave it at 0 if unknown: the engine then applies only the clear span plus d limit and states that the moment errs high rather than low.",
          )}
        </p>
        <LoadUnitToggle
          system={loadSystem}
          pressure
          onChange={(next) => {
            if (next === loadSystem) return;
            const f = next === "imperial" ? 1 / KPA_PER_PSF : KPA_PER_PSF;
            const r = (v: number) =>
              parseFloat((v * f).toFixed(next === "imperial" ? 0 : 2));
            setLiveLoad(r(liveLoad));
            setDeadLoad(r(deadLoad));
            setLoadSystem(next);
          }}
        />
        <InputGrid>
          <MeasuredSpanPicker
            hint="The span filled is the clear distance between the room walls."
            onPick={(picked) => {
              // The beam tab works in the market's length unit, so convert.
              const factor = lengthUnit === "ft" ? 1 / 0.3048 : 1;
              setSpan(parseFloat((picked.shortSpanM * factor).toFixed(2)));
            }}
          />
          <NumInput
            label={`Span (${lengthUnit})`}
            value={span}
            onChange={setSpan}
            step="0.1"
          />
          <NumInput
            label="Support bearing width (mm, optional)"
            value={supportWidth}
            onChange={setSupportWidth}
            step="25"
            emptyWhenZero
          />
          <SelectInput
            label="Design code"
            value={jurisdiction}
            onChange={(v) => setJurisdiction(v as JurisdictionCode)}
            options={Object.values(JURISDICTION_CODES).map((c) => ({
              v: c.code,
              l: c.label,
            }))}
          />
          <SelectInput
            label="Beam type"
            value={beamType}
            onChange={(v) => setBeamType(v as BeamType)}
            options={[
              { v: "ground_beam", l: "Ground Beam" },
              { v: "suspended_beam", l: "Suspended Beam" },
              { v: "ring_beam", l: "Ring Beam" },
              { v: "lintel", l: "Lintel" },
            ]}
          />
          <SelectInput
            label="Support condition"
            value={support}
            onChange={(v) => setSupport(v as SupportCondition)}
            options={[
              { v: "simply_supported", l: "Simply Supported" },
              { v: "fixed", l: "Fixed Ends" },
              { v: "continuous", l: "Continuous" },
              { v: "cantilever", l: "Cantilever" },
            ]}
          />
          <NumInput
            label={`Live load (${PRESSURE_UNIT[loadSystem]})`}
            value={liveLoad}
            onChange={setLiveLoad}
            step={loadSystem === "imperial" ? "10" : "0.5"}
          />
          <NumInput
            label={`Dead load (${PRESSURE_UNIT[loadSystem]})`}
            value={deadLoad}
            onChange={setDeadLoad}
            step={loadSystem === "imperial" ? "10" : "0.5"}
          />
          <NumInput
            label={`Tributary width (${lengthUnit})`}
            value={tribWidth}
            onChange={setTribWidth}
            step="0.5"
          />
          <SelectInput
            label={`Concrete grade (${concreteStandard.name})`}
            value={concreteGrade}
            onChange={(v) => setConcreteGrade(v as ConcreteGrade)}
            options={concreteOptions}
          />
          <SelectInput
            label="Steel grade"
            value={steelGrade}
            onChange={(v) => setSteelGrade(v as SteelGrade)}
            options={[
              { v: "Fe410", l: "Fe410 (410 MPa)" },
              { v: "Fe500", l: "Fe500 (500 MPa)" },
            ]}
          />
          <NumInput
            label="Cover (mm)"
            value={cover}
            onChange={setCover}
            step="5"
          />
        </InputGrid>

        <Button
          variant="default"
          onClick={calculate}
          className="btn-glow press-scale inline-flex items-center gap-2 px-6 py-3"
        >
          <Calculator aria-hidden="true" className="w-4 h-4" />{" "}
          {t("Calculate Beam")}
        </Button>
      </div>

      {result && (
        <ResultCard>
          <div className="mb-6">
            <CalculatorSchematic
              kind="beam"
              span={`${span} ${lengthUnit}`}
              support={support}
              section={`${result.recommended_width} × ${result.recommended_depth} mm`}
              bars={`${result.recommended_bar_count}Y${result.recommended_bar_diameter}`}
              load={
                loadSystem === "imperial"
                  ? `${(result.factored_load / KN_PER_M_PER_LB_PER_FT).toFixed(0)} ${LINE_LOAD_UNIT.imperial}`
                  : `${result.factored_load.toFixed(2)} ${LINE_LOAD_UNIT.metric}`
              }
            />
          </div>
          <div className="grid md:grid-cols-3 gap-4 mb-6">
            <StatBox
              label="Recommended Size"
              value={`${result.recommended_width} × ${result.recommended_depth}`}
              unit="mm"
            />
            <StatBox
              label="Main Bars"
              value={`${result.recommended_bar_count}Y${result.recommended_bar_diameter}`}
              unit=""
            />
            <StatBox
              label="Links"
              value={`Y${result.link_diameter} @ ${result.link_spacing}mm${result.shear_links_required ? " (designed for shear)" : " (nominal)"}`}
              unit=""
            />
          </div>

          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <CheckRow
              label="Shear Check"
              pass={result.shear_check_pass}
              value={`${result.shear_capacity} kN ≥ ${result.max_shear.toFixed(1)} kN`}
            />
            <CheckRow
              label="Deflection Check"
              pass={result.deflection_check_pass}
              value={`L/d = ${result.span_to_depth_ratio}`}
            />
          </div>

          {capacity && !designAccess.limited && (
            <CapacityCheckCard
              capacity={capacity}
              designMoment={result.max_moment}
              designShear={result.max_shear}
              label={JURISDICTION_CODES[jurisdiction].label}
              bLabel={JURISDICTION_CODES[jurisdiction].governingCode}
            />
          )}
          {capacity && designAccess.limited && designAccess.engine && (
            <div className="mt-4">
              <EnginePreviewLock engine={designAccess.engine} hiddenLines={1} />
            </div>
          )}

          <div className="grid md:grid-cols-3 gap-3 text-sm">
            <DetailItem
              label="Design load"
              value={`${result.factored_load.toFixed(2)} kN/m`}
            />
            <DetailItem
              label="Max moment"
              value={`${result.max_moment.toFixed(2)} kN·m`}
            />
            <DetailItem
              label="Max shear"
              value={`${result.max_shear.toFixed(2)} kN`}
            />
            <DetailItem
              label="Steel area"
              value={`${result.area_steel_required} mm²`}
            />
            {result.compression_steel_area ? (
              <DetailItem
                label="Compression steel"
                value={`${result.compression_steel_area} mm²`}
              />
            ) : null}
            <DetailItem
              label="Min steel"
              value={`${result.min_steel_area} mm²`}
            />
            <DetailItem
              label="Effective span"
              value={`${result.effective_span.toFixed(2)} m`}
            />
          </div>

          {result.warnings.length > 0 && (
            <WarningList warnings={result.warnings} />
          )}

          <FormulaToggle
            show={showFormulas}
            setShow={setShowFormulas}
            formulas={result.formula_transparency}
          />
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() =>
                result &&
                exportDesignSheet({
                  kind: "Beam",
                  title: `${result.recommended_width}×${result.recommended_depth}mm`,
                  metaRows: [
                    [
                      "Recommended size",
                      `${result.recommended_width}×${result.recommended_depth}mm`,
                    ],
                    ["Effective span", `${result.effective_span.toFixed(2)} m`],
                    ["Factored load", `${result.factored_load} kN/m`],
                    ["Max moment", `${result.max_moment} kNm`],
                    [
                      "Steel area required",
                      `${result.area_steel_required} mm²`,
                    ],
                  ],
                  checks: [
                    { label: "Shear check", pass: result.shear_check_pass },
                    {
                      label: "Deflection check",
                      pass: result.deflection_check_pass,
                    },
                  ],
                  formulas: result.formula_transparency,
                  warnings: result.warnings,
                })
              }
              className={ACTION_BTN}
            >
              {t("Export design sheet (PDF)")}
            </button>
            <SaveToProjectButton
              calculatorType="structural"
              calculatorSlug="beam-design-calculator"
              calcTitle={`Beam: ${result.recommended_width}×${result.recommended_depth}mm`}
              calcData={result}
              resultSummary={{
                type: "beam",
                recommended_width: result.recommended_width,
                recommended_depth: result.recommended_depth,
                shear_check_pass: result.shear_check_pass,
                deflection_check_pass: result.deflection_check_pass,
                factored_load: result.factored_load,
                max_moment: result.max_moment,
                area_steel_required: result.area_steel_required,
              }}
              compact
              label="Save to Project Workspace"
            />
            <NearbySuppliersLink material="structural steel and concrete" />
          </div>
        </ResultCard>
      )}
    </div>
  );
}

// ── Column Calculator ──

function ColumnCalculator() {
  const { t } = useLanguage();
  const { market, preferredLengthUnit: columnLengthUnitPref } = useMarket();
  // The opening column is the same in every market: 200 kN on a 3 m storey.
  // A feet visitor used to get those numbers relabelled, 200 kip (890 kN) on
  // a 3 ft (0.91 m) column, so the defaults are stated in each system.
  const opensImperial = columnLengthUnitPref !== "meters";
  const [axialLoad, setAxialLoad] = useState(opensImperial ? 45 : 200);
  const [height, setHeight] = useState(opensImperial ? 10 : 3.0);
  const [columnLengthUnit, setColumnLengthUnit] = useState<"m" | "ft">(
    opensImperial ? "ft" : "m",
  );
  // A column load is a force, so it follows the load system, not the length one.
  const [columnLoadSystem, setColumnLoadSystem] = useState<LoadUnitSystem>(
    opensImperial ? "imperial" : "metric",
  );
  // The market can settle after the first render. Converting here keeps the
  // column the same size instead of reading 3 m as 3 ft.
  const columnUnitRef = useRef<"m" | "ft">(opensImperial ? "ft" : "m");
  useEffect(() => {
    const nextUnit = columnLengthUnitPref === "meters" ? "m" : "ft";
    if (columnUnitRef.current === nextUnit) return;
    columnUnitRef.current = nextUnit;
    const toImperial = nextUnit === "ft";
    setColumnLengthUnit(nextUnit);
    setHeight((h) =>
      parseFloat((toImperial ? h / 0.3048 : h * 0.3048).toFixed(2)),
    );
    setColumnLoadSystem(toImperial ? "imperial" : "metric");
    setAxialLoad((l) =>
      parseFloat((toImperial ? l / KN_PER_KIP : l * KN_PER_KIP).toFixed(1)),
    );
  }, [columnLengthUnitPref]);
  const concreteStandard = useMemo(
    () => getConcreteStandardForMarket(market.marketCode),
    [market.marketCode],
  );
  const concreteOptions = useMemo(
    () => getConcreteGradeOptions(market.marketCode),
    [market.marketCode],
  );

  const [concreteGrade, setConcreteGrade] = useState<ConcreteGrade>(
    () => concreteStandard.defaultGrade as ConcreteGrade,
  );
  const [steelGrade, setSteelGrade] = useState<SteelGrade>("Fe500");
  const [cover, setCover] = useState(25);
  const [isRect, setIsRect] = useState(true);
  const [result, setResult] = useState<ReturnType<typeof designColumn> | null>(
    null,
  );
  const [showFormulas, setShowFormulas] = useState(false);

  useEffect(() => {
    setConcreteGrade(concreteStandard.defaultGrade as ConcreteGrade);
  }, [market.marketCode, concreteStandard.defaultGrade]);

  const calculate = useCallback(() => {
    const input: ColumnDesignInput = {
      axial_load: pointLoadToKn(axialLoad, columnLoadSystem),
      height: columnLengthUnit === "ft" ? height * 0.3048 : height,
      concrete_grade: concreteGrade,
      steel_grade: steelGrade,
      cover_mm: cover,
      market_code: market.marketCode,
      is_rectangular: isRect,
      unbraced_height_ratio: 0,
    };
    setResult(
      monitoredCalc("Structural Calculator", () => designColumn(input)),
    );
  }, [
    axialLoad,
    columnLoadSystem,
    height,
    columnLengthUnit,
    concreteGrade,
    steelGrade,
    cover,
    isRect,
    market.marketCode,
  ]);

  if (!result) calculate();

  return (
    <div className="space-y-6">
      <div className="card p-6 sm:p-8 dark:border-white/5 dark:bg-card">
        <LoadUnitToggle
          system={columnLoadSystem}
          onChange={(next) => {
            if (next === columnLoadSystem) return;
            const f = next === "imperial" ? 1 / KN_PER_KIP : KN_PER_KIP;
            setAxialLoad(parseFloat((axialLoad * f).toFixed(1)));
            setColumnLoadSystem(next);
          }}
        />
        <InputGrid>
          <NumInput
            label={`Axial load (${POINT_LOAD_UNIT[columnLoadSystem]})`}
            value={axialLoad}
            onChange={setAxialLoad}
            step="10"
          />
          <NumInput
            label={`Height (${columnLengthUnit})`}
            value={height}
            onChange={setHeight}
            step="0.1"
          />
          <SelectInput
            label={`Concrete grade (${concreteStandard.name})`}
            value={concreteGrade}
            onChange={(v) => setConcreteGrade(v as ConcreteGrade)}
            options={concreteOptions}
          />
          <SelectInput
            label="Steel grade"
            value={steelGrade}
            onChange={(v) => setSteelGrade(v as SteelGrade)}
            options={[
              { v: "Fe410", l: "Fe410 (410 MPa)" },
              { v: "Fe500", l: "Fe500 (500 MPa)" },
            ]}
          />
          <NumInput
            label="Cover (mm)"
            value={cover}
            onChange={setCover}
            step="5"
          />
          <SelectInput
            label="Section shape"
            value={isRect ? "rect" : "circular"}
            onChange={(v) => setIsRect(v === "rect")}
            options={[
              { v: "rect", l: "Rectangular" },
              { v: "circular", l: "Circular" },
            ]}
          />
        </InputGrid>

        <Button
          variant="default"
          onClick={calculate}
          className="btn-glow press-scale inline-flex items-center gap-2 px-6 py-3"
        >
          <Calculator aria-hidden="true" className="w-4 h-4" />{" "}
          {t("Calculate Column")}
        </Button>
      </div>

      {result && (
        <ResultCard>
          <div className="mb-6">
            <CalculatorSchematic
              kind="column"
              height={`${height} ${columnLengthUnit}`}
              section={`${result.recommended_width} × ${result.recommended_depth} mm`}
              bars={`${result.recommended_bar_count}Y${result.recommended_bar_diameter}`}
              load={`${result.factored_load.toFixed(1)} kN`}
            />
          </div>
          <div className="grid md:grid-cols-3 gap-4 mb-6">
            <StatBox
              label={isRect ? "Section Size" : "Diameter"}
              value={`${result.recommended_width} × ${result.recommended_depth}`}
              unit="mm"
            />
            <StatBox
              label="Main Bars"
              value={`${result.recommended_bar_count}Y${result.recommended_bar_diameter}`}
              unit=""
            />
            <StatBox
              label="Links"
              value={`Y${result.link_diameter} @ ${result.link_spacing}mm`}
              unit=""
            />
          </div>

          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <CheckRow
              label="Capacity Check"
              pass={result.capacity_check_pass}
              value={`${result.load_capacity} kN ≥ ${result.factored_load.toFixed(1)} kN`}
            />
            <CheckRow
              label="Slenderness"
              pass={result.slenderness_check}
              value={
                result.short_or_slender === "short"
                  ? "Short column ✓"
                  : "Slender, needs detailed analysis"
              }
            />
          </div>

          <div className="grid md:grid-cols-3 gap-3 text-sm">
            <DetailItem
              label="Factored load"
              value={`${result.factored_load.toFixed(1)} kN`}
            />
            <DetailItem
              label="Required area"
              value={`${result.required_area} mm²`}
            />
            <DetailItem label="Steel ratio" value={`${result.steel_ratio}%`} />
            <DetailItem
              label="Min ratio"
              value={`${result.min_steel_ratio}%`}
            />
            <DetailItem
              label="Max ratio"
              value={`${result.max_steel_ratio}%`}
            />
            <DetailItem
              label="Load capacity"
              value={`${result.load_capacity} kN`}
            />
          </div>

          {result.warnings.length > 0 && (
            <WarningList warnings={result.warnings} />
          )}
          <FormulaToggle
            show={showFormulas}
            setShow={setShowFormulas}
            formulas={result.formula_transparency}
          />
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() =>
                result &&
                exportDesignSheet({
                  kind: "Column",
                  title: `${result.required_area}mm² required area`,
                  metaRows: [
                    ["Required area", `${result.required_area} mm²`],
                    ["Steel ratio", `${result.steel_ratio}%`],
                    ["Max steel ratio", `${result.max_steel_ratio}%`],
                    ["Load capacity", `${result.load_capacity} kN`],
                    ["Factored load", `${result.factored_load} kN`],
                  ],
                  checks: [
                    {
                      label: "Capacity vs factored load",
                      pass: result.load_capacity >= result.factored_load,
                    },
                  ],
                  formulas: result.formula_transparency,
                  warnings: result.warnings,
                })
              }
              className={ACTION_BTN}
            >
              {t("Export design sheet (PDF)")}
            </button>
            <SaveToProjectButton
              calculatorType="structural"
              calculatorSlug="column-design-calculator"
              calcTitle={`Column: ${result.required_area}mm² area`}
              calcData={result}
              resultSummary={{
                type: "column",
                required_area: result.required_area,
                steel_ratio: result.steel_ratio,
                load_capacity: result.load_capacity,
                factored_load: result.factored_load,
              }}
              compact
              label="Save to Project Workspace"
            />
          </div>
        </ResultCard>
      )}
    </div>
  );
}

// ── Slab Calculator ──

function SlabCalculator() {
  const { t } = useLanguage();
  const designAccess = useEngineAccess("/structural-calculator");
  const { preferredLengthUnit } = useMarket();
  // Opening panel in each system: 4 × 6 m at 2 + 1.5 kPa, or 13 × 20 ft at
  // 40 + 30 psf. Feet visitors used to get a 4 × 6 ft panel at 2 psf.
  const opensImperial = preferredLengthUnit !== "meters";
  const [lengthUnit, setLengthUnit] = useState<"m" | "ft">(
    opensImperial ? "ft" : "m",
  );
  const toMetres = (value: number) =>
    lengthUnit === "ft" ? value * 0.3048 : value;
  const [loadSystem, setLoadSystem] = useState<LoadUnitSystem>(
    opensImperial ? "imperial" : "metric",
  );
  const [spanX, setSpanX] = useState(opensImperial ? 13 : 4.0);
  const [spanY, setSpanY] = useState(opensImperial ? 20 : 6.0);
  const [slabType, setSlabType] = useState<SlabType>("one_way");
  const [support, setSupport] = useState<SupportCondition>("simply_supported");
  const [liveLoad, setLiveLoad] = useState(opensImperial ? 40 : 2.0);
  const [deadLoad, setDeadLoad] = useState(opensImperial ? 30 : 1.5);
  const slabUnitRef = useRef<"m" | "ft">(opensImperial ? "ft" : "m");
  useEffect(() => {
    const next = preferredLengthUnit === "meters" ? "m" : "ft";
    if (slabUnitRef.current === next) return;
    slabUnitRef.current = next;
    const toFt = next === "ft";
    const len = (v: number) =>
      parseFloat((toFt ? v / 0.3048 : v * 0.3048).toFixed(2));
    const pr = (v: number) =>
      parseFloat(
        (toFt ? v / KPA_PER_PSF : v * KPA_PER_PSF).toFixed(toFt ? 0 : 2),
      );
    setLengthUnit(next);
    setSpanX(len);
    setSpanY(len);
    setLoadSystem(toFt ? "imperial" : "metric");
    setLiveLoad(pr);
    setDeadLoad(pr);
  }, [preferredLengthUnit]);

  const { market } = useMarket();
  const [jurisdiction, setJurisdiction] = useState<JurisdictionCode>(() =>
    defaultJurisdictionForMarket(market.marketCode),
  );

  // Follow the market's code until the engineer overrides it.
  useEffect(() => {
    setJurisdiction(defaultJurisdictionForMarket(market.marketCode));
  }, [market.marketCode]);
  const concreteStandard = useMemo(
    () => getConcreteStandardForMarket(market.marketCode),
    [market.marketCode],
  );
  const concreteOptions = useMemo(
    () => getConcreteGradeOptions(market.marketCode),
    [market.marketCode],
  );

  const [concreteGrade, setConcreteGrade] = useState<ConcreteGrade>(
    () => concreteStandard.defaultGrade as ConcreteGrade,
  );
  const [steelGrade, setSteelGrade] = useState<SteelGrade>("Fe500");
  const [cover, setCover] = useState(20);
  const [result, setResult] = useState<ReturnType<typeof designSlab> | null>(
    null,
  );
  const [capacity, setCapacity] = useState<DesignCapacityResult | null>(null);
  const [showFormulas, setShowFormulas] = useState(false);

  useEffect(() => {
    setConcreteGrade(concreteStandard.defaultGrade as ConcreteGrade);
  }, [market.marketCode, concreteStandard.defaultGrade]);

  const calculate = useCallback(() => {
    const input: SlabDesignInput = {
      span_x: toMetres(spanX),
      span_y: toMetres(spanY),
      slab_type: slabType,
      support_condition: support,
      live_load: pressureToKpa(liveLoad, loadSystem),
      dead_load: pressureToKpa(deadLoad, loadSystem),
      concrete_grade: concreteGrade,
      steel_grade: steelGrade,
      cover_mm: cover,
      market_code: market.marketCode,
      jurisdiction_code: jurisdiction,
    };
    const slabResult = monitoredCalc("Structural Calculator", () =>
      designSlab(input),
    );
    setResult(slabResult);
    // Authoritative per-code capacity check, 1 m strip of the slab
    const preset = resolveConcreteGrade(concreteGrade, market.marketCode);
    const code = jurisdictionToDesignCode(jurisdiction);
    if (code === null) {
      // Unmapped jurisdiction: quantities stand, capacity is withheld.
      setCapacity(null);
      return;
    }
    const codeFck =
      code === "BS_8110" || code === "IS_456"
        ? (preset.fcu ?? preset.fck ?? 25)
        : (preset.fck ?? preset.fcu ?? 25);
    try {
      setCapacity(
        designConcreteCapacity({
          code,
          b: 1000,
          d: Math.max(slabResult.recommended_thickness - cover - 10, 1),
          D: slabResult.recommended_thickness,
          As: Math.max(slabResult.steel_area_required, 1),
          fck: codeFck,
          fy: STEEL_PROPS[steelGrade].fy,
        }),
      );
    } catch {
      setCapacity(null);
    }
  }, [
    spanX,
    spanY,
    loadSystem,
    lengthUnit,
    slabType,
    support,
    liveLoad,
    deadLoad,
    concreteGrade,
    steelGrade,
    cover,
    market.marketCode,
    jurisdiction,
  ]);

  if (!result) calculate();

  return (
    <div className="space-y-6">
      <div className="card p-6 sm:p-8 dark:border-white/5 dark:bg-card">
        <LoadUnitToggle
          system={loadSystem}
          pressure
          onChange={(next) => {
            if (next === loadSystem) return;
            const f = next === "imperial" ? 1 / KPA_PER_PSF : KPA_PER_PSF;
            const r = (v: number) =>
              parseFloat((v * f).toFixed(next === "imperial" ? 0 : 2));
            setLiveLoad(r(liveLoad));
            setDeadLoad(r(deadLoad));
            setLoadSystem(next);
          }}
        />
        <InputGrid>
          <MeasuredSpanPicker
            hint="Both spans are filled, and one-way or two-way follows the 2:1 ratio."
            onPick={(picked) => {
              // Measured spans arrive in metres; the fields show the slab tab's
              // unit, so convert before filling them.
              const factor = lengthUnit === "ft" ? 1 / 0.3048 : 1;
              setSpanX(parseFloat((picked.shortSpanM * factor).toFixed(2)));
              setSpanY(parseFloat((picked.longSpanM * factor).toFixed(2)));
              const direction = slabSpanDirection(
                picked.shortSpanM,
                picked.longSpanM,
              );
              if (direction) setSlabType(direction);
            }}
          />
          <NumInput
            label={`Short span (${lengthUnit})`}
            value={spanX}
            onChange={setSpanX}
            step="0.1"
          />
          <NumInput
            label={`Long span (${lengthUnit})`}
            value={spanY}
            onChange={setSpanY}
            step="0.1"
          />
          <SelectInput
            label="Design code"
            value={jurisdiction}
            onChange={(v) => setJurisdiction(v as JurisdictionCode)}
            options={Object.values(JURISDICTION_CODES).map((c) => ({
              v: c.code,
              l: c.label,
            }))}
          />
          <SelectInput
            label="Slab type"
            value={slabType}
            onChange={(v) => setSlabType(v as SlabType)}
            options={[
              { v: "one_way", l: "One-way" },
              { v: "two_way", l: "Two-way" },
              { v: "cantilever_slab", l: "Cantilever" },
            ]}
          />
          <SelectInput
            label="Support condition"
            value={support}
            onChange={(v) => setSupport(v as SupportCondition)}
            options={[
              { v: "simply_supported", l: "Simply Supported" },
              { v: "fixed", l: "Fixed" },
              { v: "continuous", l: "Continuous" },
              { v: "cantilever", l: "Cantilever" },
            ]}
          />
          <NumInput
            label={`Live load (${PRESSURE_UNIT[loadSystem]})`}
            value={liveLoad}
            onChange={setLiveLoad}
            step={loadSystem === "imperial" ? "10" : "0.5"}
          />
          <NumInput
            label={`Dead load (${PRESSURE_UNIT[loadSystem]})`}
            value={deadLoad}
            onChange={setDeadLoad}
            step={loadSystem === "imperial" ? "10" : "0.5"}
          />
          <SelectInput
            label={`Concrete grade (${concreteStandard.name})`}
            value={concreteGrade}
            onChange={(v) => setConcreteGrade(v as ConcreteGrade)}
            options={concreteOptions}
          />
          <SelectInput
            label="Steel grade"
            value={steelGrade}
            onChange={(v) => setSteelGrade(v as SteelGrade)}
            options={[
              { v: "Fe410", l: "Fe410" },
              { v: "Fe500", l: "Fe500" },
            ]}
          />
          <NumInput
            label="Cover (mm)"
            value={cover}
            onChange={setCover}
            step="5"
          />
        </InputGrid>

        <Button
          variant="default"
          onClick={calculate}
          className="btn-glow press-scale inline-flex items-center gap-2 px-6 py-3"
        >
          <Calculator aria-hidden="true" className="w-4 h-4" />{" "}
          {t("Calculate Slab")}
        </Button>
      </div>

      {result && (
        <ResultCard>
          <div className="mb-6">
            <CalculatorSchematic
              kind="slab"
              spanX={`${spanX} ${lengthUnit}`}
              spanY={`${spanY} ${lengthUnit}`}
              thickness={`${result.recommended_thickness} mm`}
              bars={`Y${result.recommended_bar_diameter} @ ${result.recommended_bar_spacing} mm c/c`}
              slabType={result.slab_type.replace(/_/g, " ")}
            />
          </div>
          <div className="grid md:grid-cols-3 gap-4 mb-6">
            <StatBox
              label="Thickness"
              value={`${result.recommended_thickness}`}
              unit="mm"
            />
            <StatBox
              label="Short-span Bars"
              value={`Y${result.recommended_bar_diameter} @ ${result.recommended_bar_spacing}mm c/c`}
              unit=""
            />
            <StatBox
              label="Total Load"
              value={`${result.total_load}`}
              unit="kN/m²"
            />
            {result.recommended_bar_spacing_secondary ? (
              <StatBox
                label="Long-span Bars"
                value={`Y${result.recommended_bar_diameter} @ ${result.recommended_bar_spacing_secondary}mm c/c`}
                unit=""
              />
            ) : null}
          </div>

          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <CheckRow
              label="Deflection Check"
              pass={result.deflection_check_pass}
              value={`L/d = ${result.span_to_depth_ratio}`}
            />
            <CheckRow
              label="Shear"
              pass={result.link_check.includes("No shear")}
              value={result.link_check}
            />
            {result.punch_shear &&
            result.punch_shear.status !== "NOT CHECKED" ? (
              <CheckRow
                label="Punching Shear"
                pass={result.punch_shear.status === "PASS"}
                value={
                  result.punch_shear.status === "PASS"
                    ? `v = ${result.punch_shear.v_ed} N/mm² ≤ v_c = ${result.punch_shear.v_c}`
                    : `v = ${result.punch_shear.v_ed} N/mm² exceeds v_c = ${result.punch_shear.v_c}`
                }
              />
            ) : (
              <CheckRow
                label="Punching Shear"
                pass={false}
                value="Not checked: no column load given"
              />
            )}
          </div>

          {capacity && !designAccess.limited && (
            <CapacityCheckCard
              capacity={capacity}
              designMoment={result.max_moment}
              designShear={result.max_shear}
              label={JURISDICTION_CODES[jurisdiction].label}
              bLabel={JURISDICTION_CODES[jurisdiction].governingCode}
            />
          )}
          {capacity && designAccess.limited && designAccess.engine && (
            <div className="mt-4">
              <EnginePreviewLock engine={designAccess.engine} hiddenLines={1} />
            </div>
          )}

          <div className="grid md:grid-cols-3 gap-3 text-sm">
            <DetailItem
              label="Self weight"
              value={`${result.self_weight} kN/m²`}
            />
            <DetailItem
              label="Max moment"
              value={`${result.max_moment} kN·m/m`}
            />
            {result.support_steel_area ? (
              <DetailItem
                label="Support steel (top)"
                value={`${result.support_steel_area} mm²/m`}
              />
            ) : null}
            <DetailItem label="Max shear" value={`${result.max_shear} kN/m`} />
            <DetailItem
              label="Steel area (short span)"
              value={`${result.steel_area_required} mm²/m`}
            />
            {result.steel_area_secondary ? (
              <DetailItem
                label="Steel area (long span)"
                value={`${result.steel_area_secondary} mm²/m`}
              />
            ) : null}
            {result.moment_long_span ? (
              <DetailItem
                label="Long-span moment"
                value={`${result.moment_long_span} kN·m/m`}
              />
            ) : null}
            <DetailItem
              label="Required thickness"
              value={`${result.required_thickness} mm`}
            />
            <DetailItem
              label="Slab type"
              value={result.slab_type.replace(/_/g, " ")}
            />
          </div>

          {result.warnings.length > 0 && (
            <WarningList warnings={result.warnings} />
          )}
          <FormulaToggle
            show={showFormulas}
            setShow={setShowFormulas}
            formulas={result.formula_transparency}
          />
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() =>
                result &&
                exportDesignSheet({
                  kind: "Slab",
                  title: `${result.required_thickness}mm (${result.slab_type.replace(/_/g, " ")})`,
                  metaRows: [
                    ["Required thickness", `${result.required_thickness} mm`],
                    ["Slab type", result.slab_type.replace(/_/g, " ")],
                    ["Max moment", `${result.max_moment} kNm/m`],
                    ["Max shear", `${result.max_shear} kN/m`],
                    [
                      "Steel area required",
                      `${result.steel_area_required} mm²/m`,
                    ],
                  ],
                  checks: [
                    {
                      label: "Thickness vs span",
                      pass: result.required_thickness > 0,
                    },
                  ],
                  formulas: result.formula_transparency,
                  warnings: result.warnings,
                })
              }
              className={ACTION_BTN}
            >
              {t("Export design sheet (PDF)")}
            </button>
            <SaveToProjectButton
              calculatorType="structural"
              calculatorSlug="slab-design-calculator"
              calcTitle={`Slab: ${result.required_thickness}mm (${result.slab_type.replace(/_/g, " ")})`}
              calcData={result}
              resultSummary={{
                type: "slab",
                required_thickness: result.required_thickness,
                steel_area_required: result.steel_area_required,
                slab_type: result.slab_type,
                max_moment: result.max_moment,
                max_shear: result.max_shear,
              }}
              compact
              label="Save to Project Workspace"
            />
          </div>
        </ResultCard>
      )}
    </div>
  );
}

// ── Shared UI components ──

function InputGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">{children}</div>
  );
}

/**
 * Load units follow the market by default; this lets an engineer who thinks in
 * the other system say so without leaving the page. Values are converted in
 * place so the load itself never changes.
 */
function LoadUnitToggle({
  system,
  onChange,
  pressure = false,
}: {
  system: LoadUnitSystem;
  onChange: (next: LoadUnitSystem) => void;
  pressure?: boolean;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium text-muted-foreground">Loads:</span>
      <div className="inline-flex overflow-hidden rounded-lg border border-border dark:border-white/10">
        <button
          type="button"
          onClick={() => system !== "metric" && onChange("metric")}
          className={`px-3 py-1.5 text-xs font-medium transition-colors ${system === "metric" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted/50 dark:hover:bg-white/5"}`}
        >
          {pressure ? "kN/m²" : "kN"}
        </button>
        <button
          type="button"
          onClick={() => system !== "imperial" && onChange("imperial")}
          className={`px-3 py-1.5 text-xs font-medium transition-colors ${system === "imperial" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted/50 dark:hover:bg-white/5"}`}
        >
          {pressure ? "psf" : "kip"}
        </button>
      </div>
    </div>
  );
}

function NumInput({
  label,
  value,
  onChange,
  step,
  emptyWhenZero,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: string;
  /** Optional figures show empty rather than a zero the reader did not enter. */
  emptyWhenZero?: boolean;
}) {
  const fieldId = useId();
  return (
    <div>
      <label
        htmlFor={fieldId}
        className="text-xs font-medium text-muted-foreground mb-1 block"
      >
        {label}
      </label>
      <NumericInput
        id={fieldId}
        value={value}
        step={step}
        emptyWhenZero={emptyWhenZero}
        onValueChange={onChange}
        className="input-field"
      />
    </div>
  );
}

function SelectInput({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { v: string; l: string }[];
}) {
  const fieldId = useId();
  return (
    <div>
      <label
        htmlFor={fieldId}
        className="text-xs font-medium text-muted-foreground mb-1 block"
      >
        {label}
      </label>
      <select
        id={fieldId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="input-field"
      >
        {options.map((o) => (
          <option key={o.v} value={o.v}>
            {o.l}
          </option>
        ))}
      </select>
    </div>
  );
}

function ResultCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="card-elevated p-6 sm:p-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Preliminary member analysis only · excludes material takeoff and
          project-wide design coordination
        </p>
        <EngineerReviewBadge />
      </div>
      {children}
    </div>
  );
}

function StatBox({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-brand-purple/20 bg-gradient-to-br from-primary/5 to-primary/10 p-5 dark:border-brand-purple/30">
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
      <p className="relative text-xs font-medium text-muted-foreground mb-1.5">
        {label}
      </p>
      <p className="relative text-xl font-bold text-foreground dark:text-primary-foreground">
        {value}{" "}
        {unit && (
          <span className="text-sm font-normal text-muted-foreground">
            {unit}
          </span>
        )}
      </p>
    </div>
  );
}

function CheckRow({
  label,
  pass,
  value,
}: {
  label: string;
  pass: boolean;
  value: string;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl p-4 ${pass ? "bg-emerald-50 dark:bg-emerald-500/5" : "bg-red-50 dark:bg-red-500/5"}`}
    >
      {pass ? (
        <CheckCircle2
          aria-hidden="true"
          className="w-5 h-5 text-emerald-500 shrink-0"
        />
      ) : (
        <AlertTriangle className="w-5 h-5 text-red-500 shrink-0" />
      )}
      <div>
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="text-sm text-foreground dark:text-primary-foreground">
          {value}
        </p>
      </div>
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-b border-border/50 py-2 dark:border-white/5">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground dark:text-primary-foreground">
        {value}
      </span>
    </div>
  );
}

function WarningList({ warnings }: { warnings: string[] }) {
  return (
    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-500/20 dark:bg-amber-500/5">
      <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-2">
        ⚠️ Warnings
      </p>
      <ul className="space-y-1.5">
        {warnings.map((w, i) => (
          <li
            key={i}
            className="text-xs leading-relaxed text-amber-600 dark:text-amber-400"
          >
            • {w}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FormulaToggle({
  show,
  setShow,
  formulas,
}: {
  show: boolean;
  setShow: (v: boolean) => void;
  formulas: string[];
}) {
  return (
    <div className="mt-4">
      <Button
        variant="ghost"
        onClick={() => setShow(!show)}
        className="text-xs font-medium text-brand-purple hover:text-brand-purple-dark flex items-center gap-1.5 transition-colors"
      >
        {show ? (
          <ChevronDown aria-hidden="true" className="w-3.5 h-3.5" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5" />
        )}
        {show ? "Hide" : "Show"} calculation formulas
      </Button>
      {show && (
        <div className="mt-3 overflow-hidden rounded-xl bg-background p-5 dark:bg-black/40 space-y-1">
          {formulas.map((f, i) => (
            <p
              key={i}
              className="text-xs font-mono text-emerald-400 leading-relaxed"
            >
              {f}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
