import StandaloneEstimateAccuracyFeedback from "@/components/calculators/StandaloneEstimateAccuracyFeedback";
import CalculatorGuideBlock from "@/components/calculators/CalculatorGuideBlock";
import { paintCalculatorGuide } from "@/content/calculator-guides/paint-calculator";
import DeviceRoomsBar from "@/components/rooms/DeviceRoomsBar";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import { useNavigate } from "react-router-dom";
import { resolveCityAwarePriceByRole } from "@/lib/price-index/calculator-prices";
import { CityPriceSelect } from "@/components/price-index/CityPriceSelect";
import { useProjectCity } from "@/lib/price-index/use-project-city";
import {
  useSeoOfferCurrency,
  useQuoteCurrencyCode,
} from "@/lib/international/market-context";
import { useMarket, useLocalTerm } from "@/lib/international/market-context";
import { useLanguage } from "@/lib/i18n";
import { resolveMarketRoomUnit } from "@/lib/international/room-unit-defaults";
import {
  paintPackLabel,
  paintPackNoun,
  marketSellsPaintByGallon,
} from "@/lib/estimation/paint-packaging";
import { useTemplateLoader } from "@/lib/useTemplateLoader";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  isValidElement,
  cloneElement,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import {
  Home,
  Building2,
  Trees,
  Fence,
  RotateCcw,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  Plus,
  Trash2,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import MeasurementTip from "@/components/ui/MeasurementTip";
import { useCalculatorFeedback } from "@/hooks/useCalculatorFeedback";
import RecommendedProducts from "@/components/estimation/RecommendedProducts";
import { WorkWeatherBanner } from "@/components/ui/WorkWeatherBanner";
import MultiStepProgress from "@/components/ui/MultiStepProgress";
import TemplatePicker from "@/components/ui/TemplatePicker";
import CountUp from "@/components/ui/CountUp";
import StickyActionBar from "@/components/ui/StickyActionBar";
import { useToast } from "@/components/ui/Toast";
import {
  calculatePaint,
  type CalcConfig,
  SURFACE_CONDITION_FACTORS,
  COLOR_CONDITION_INFO,
} from "@/lib/calc";
import {
  calculateRoom,
  getPackSizeLitres,
  type PaintEngineConfig,
} from "@/lib/estimation/paint-engine";
import {
  expandEngineRooms,
  expandLegacyInputs,
  aggregateEngineRooms,
  aggregateCalculatorResults,
  houseRowsFromPreset,
  newSurfaceRunRow,
  surfaceRunArea,
  fenceBreakdownM2,
  fenceRunProblems,
  convertPaintInputUnit,
} from "@/lib/estimation/multi-unit";
import {
  getBuildingPresets,
  type BuildingPreset,
} from "@/lib/measurement/building-presets";
import type { FenceBreakdown, HouseRoomRow, SurfaceRunRow } from "@/types";
import type {
  EstimationProduct,
  EstimationProductQuality,
  EstimationPrice,
  EstimationCalcRule,
} from "@/types/estimation";
import {
  fetchEstimationProducts,
  fetchProductQualityLevels,
  fetchActivePriceForMarket,
  fetchCalcRules,
} from "@/lib/estimation/queries";
import { track } from "@/lib/analytics";
import { formatCurrency, unitShortLabel, unitLongLabel } from "@/lib/utils";
import { DISPLAY_CURRENCIES } from "@/lib/international/fx-display";
import {
  logAnalyticsEvent,
  fetchPaintTypes,
  saveUserProject,
} from "@/lib/queries";
import {
  fetchSurfaceConditions,
  fetchColourConditions,
} from "@/lib/estimation/queries";
import {
  formatArea,
  formatNumber,
  classNames,
  SQFT_PER_SQM,
} from "@/lib/utils";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import { useAuth } from "@/lib/auth";
import { useCalcDefaults, type CalcDefaults } from "@/lib/use-calc-defaults";
import {
  HowCalculatedSection,
  EstimateDisclaimer,
  ReportCalculationIssue,
  SaveToProjectButton,
} from "@/components/calculators";
import CalculatorNearMe from "@/components/calculators/CalculatorNearMe";
import UnitToggle from "@/components/measurement/UnitToggle";
import {
  COVERAGE_UNCONFIGURED_MESSAGE,
  coverageRuleRate,
  resolveStoredPaintCoverage,
} from "@/lib/estimation/paint-coverage";
import type {
  CalculatorInput,
  CalculatorResult,
  ProjectType,
  OpeningDimensions,
  SurfaceCondition,
  ColorCondition,
  Unit,
} from "@/types";
import type { DbPaintType } from "@/types/database";
import type {
  EstimationSurfaceCondition,
  EstimationColourCondition,
} from "@/types/estimation";
import { RewardedFeatureGate } from "@/components/rewarded/RewardedFeatureGate";
import { AdvancedCalculator } from "@/components/rewarded/AdvancedCalculator";
import { NearbySuppliersLink } from "@/components/map/NearbySuppliersLink";

const projectTypes: {
  value: ProjectType;
  label: string;
  description: string;
  icon: typeof Home;
}[] = [
  {
    value: "room",
    label: "Room",
    description: "A single interior room",
    icon: Home,
  },
  {
    value: "house",
    label: "House",
    description: "Whole house interior",
    icon: Building2,
  },
  {
    value: "exterior",
    label: "Exterior",
    description: "Outside walls",
    icon: Trees,
  },
  {
    value: "fence",
    label: "Fence or Gate",
    description: "Fence, gate, or railing",
    icon: Fence,
  },
];

// Defaults are fetched from admin-configured calc rules via useCalcDefaults
// WASTE_OPTIONS and defaultDoorDims/defaultWindowDims are set dynamically in the component

const ADVANCED_FEATURES = [
  "AI-powered project analysis & breakdown",
  "Smart cost optimization recommendations",
  "Labour, transport & markup cost adjuster",
  "Multiple waste percentage scenarios",
  "Profit and tax/VAT calculator",
  "Ask AI: get expert answers about your project",
  "Save estimates and export professional PDF quotations",
  "AI risk assessment & quality checks",
  "AI recommendations for reducing waste",
  "AI assistant for calculation questions",
];

import { useSeo } from "@/lib/seo";
import { RelatedTools, CALC_LINKS } from "@/components/seo/SeoSections";
import { monitoredCalc } from "@/lib/calculator-monitor";
import AdSlot from "@/components/ui/AdSlot";
import { SITE_URL } from "@/lib/seo";
import { getSafeError } from "@/lib/safeError";
import { Button } from "@/components/ui/shadcn/button";
import { WasteMarginControl } from "@/components/ui/WasteMarginControl";
import { useWasteBridge } from "@/lib/waste/use-waste-settings";
import DisplayPreferencesBar from "@/components/measurement/DisplayPreferencesBar";
import { stageStudioImport } from "@/lib/document-studio";
import { NumericInput } from "@/components/ui/NumericInput";
import {
  FieldHelper,
  type GuidanceKey,
} from "@/components/calculators/InputHelper";

export default function PaintCalculator({
  embedded = false,
}: { embedded?: boolean } = {}) {
  const resetInputs = () => {
    setInput({
      projectType: "room",
      length: 0,
      width: 0,
      wallHeight: 0,
      doors: 0,
      doorDims: defaultDoorDims,
      windows: 0,
      windowDims: defaultWindowDims,
      coats: 2,
      // Keep the paint: blanking it left the next Calculate with nothing to
      // quote (the paint list only loads once, on mount).
      paintType: input.paintType || paintTypes[0]?.id || "",
      unit: roomUnit,
      includeCeiling: false,
      wasteMargin: sharedWaste.value,
      surfaceCondition: "screeded",
      colorCondition: "same_or_light",
      includePrimer: false,
      roomCount: 1,
      buildingPresetId: "",
      houseRooms: [],
      surfaceRuns: undefined,
    });
    setStep(1);
    setResult(null);
    setErrors({});
    setStepAttempted(false);
    setSelectedQualityId("");
  };

  const navigate = useNavigate();
  const { marketCode, market } = useMarket();
  const quoteCurrencyCode = useQuoteCurrencyCode();
  const { citySlug } = useProjectCity();
  const { t } = useLanguage();
  const roomUnit = resolveMarketRoomUnit(market, "feet");
  const { defaults: calcDefaults, rules: _calcRules } =
    useCalcDefaults("painting");
  const WASTE_OPTIONS = (calcDefaults.wasteMarginOptions as number[]) ?? [
    0, 1, 2, 5,
  ];
  const defaultDoorDims: OpeningDimensions = {
    width: calcDefaults.doorWidthM,
    height: calcDefaults.doorHeightM,
  };
  const defaultWindowDims: OpeningDimensions = {
    width: calcDefaults.windowWidthM,
    height: calcDefaults.windowHeightM,
  };
  const { toast } = useToast();
  const { user } = useAuth();
  const seoOfferCurrency = useSeoOfferCurrency();
  useSeo(
    !embedded
      ? {
          title: "Paint Calculator, How Much Paint Do I Need?",
          description:
            "Free paint calculator. Enter your room dimensions, doors, windows, and coats to estimate how many containers of paint your project requires.",
          canonicalPath: "/paint-calculator",
          ogType: "website",
          structuredDataArray: [
            {
              "@context": "https://schema.org",
              "@type": "WebApplication",
              name: "FRELUX Project Calculator",
              description:
                "Free paint calculator. Enter your room dimensions, doors, windows, and coats to estimate how many containers of paint your project requires.",
              url: `${SITE_URL}/paint-calculator`,
              applicationCategory: "CalculatorApplication",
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
                  name: "Paint Calculator",
                  item: `${SITE_URL}/paint-calculator`,
                },
              ],
            },
          ],
        }
      : null,
  );

  const [step, setStep] = useState(1);
  const [result, setResult] = useState<CalculatorResult | null>(null);
  // The shared allowance seeds this margin and remembers what the visitor
  // chooses here. The engine still applies it once, inside the calculation.
  const sharedWaste = useWasteBridge("paint", 0);
  const [input, setInput] = useState<CalculatorInput>({
    projectType: "room",
    length: 0,
    width: 0,
    wallHeight: 0,
    doors: 0,
    doorDims: defaultDoorDims,
    windows: 0,
    windowDims: defaultWindowDims,
    coats: 2,
    paintType: "",
    unit: roomUnit,
    includeCeiling: false,
    wasteMargin: sharedWaste.value,
    surfaceCondition: "screeded",
    colorCondition: "same_or_light",
    includePrimer: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Set when a step button is pressed and the step is not finished, so the
  // summary only appears in answer to a press and not while typing.
  const [stepAttempted, setStepAttempted] = useState(false);
  const { fieldsRef, resultsRef, handleCalculate } =
    useCalculatorFeedback<HTMLDivElement>();

  // Template prefill (?template=<id>): public/private templates open
  // the calculator with their inputs pre-filled, already converted to
  // the visitor's market room unit by useTemplateLoader.
  const { templateData: loadedTemplate } = useTemplateLoader();
  useEffect(() => {
    if (!loadedTemplate?.input_data) return;
    const d = loadedTemplate.input_data as Partial<CalculatorInput>;
    setInput((prev) => ({
      ...prev,
      ...d,
      projectType: d.projectType === "exterior" ? "exterior" : prev.projectType,
    }));
  }, [loadedTemplate]);

  // First-visit market detection can resolve after first render: sync the
  // pristine input's unit to the market default without touching edits.
  const appliedRoomUnitRef = useRef(roomUnit);
  useEffect(() => {
    if (roomUnit === appliedRoomUnitRef.current) return;
    const previous = appliedRoomUnitRef.current;
    appliedRoomUnitRef.current = roomUnit;
    setInput((s) => (s.unit === previous ? { ...s, unit: roomUnit } : s));
  }, [roomUnit]);
  const [paintTypes, setPaintTypes] = useState<DbPaintType[]>([]);
  const [typesLoading, setTypesLoading] = useState(true);
  const [typesError, setTypesError] = useState<string | null>(null);
  const [dbSurfaceConditions, setDbSurfaceConditions] = useState<
    EstimationSurfaceCondition[]
  >([]);
  const [dbColourConditions, setDbColourConditions] = useState<
    EstimationColourCondition[]
  >([]);
  const [estProducts, setEstProducts] = useState<EstimationProduct[]>([]);
  const [estQualities, setEstQualities] = useState<
    Map<string, EstimationProductQuality[]>
  >(new Map());
  const [estPrices, setEstPrices] = useState<Map<string, EstimationPrice>>(
    new Map(),
  );
  const [estCalcRules, setEstCalcRules] = useState<
    Map<string, EstimationCalcRule>
  >(new Map());
  const [selectedQualityId, setSelectedQualityId] = useState<string>("");

  const mountedRef = useRef(true);
  useEffect(() => {
    const isMounted = mountedRef;
    async function loadTypes() {
      const { data, error } = await fetchPaintTypes();
      if (error) setTypesError(getSafeError(error));
      if (!isMounted.current) return;
      setPaintTypes(data);
      if (data.length > 0 && !input.paintType) {
        if (!isMounted.current) return;
        setInput((prev) => ({ ...prev, paintType: data[0].id }));
      }
      if (!isMounted.current) return;
      setTypesLoading(false);
    }
    async function loadConditions() {
      const [surfRes, colourRes] = await Promise.all([
        fetchSurfaceConditions(),
        fetchColourConditions(),
      ]);
      if (surfRes.data) setDbSurfaceConditions(surfRes.data);
      if (colourRes.data) setDbColourConditions(colourRes.data);
    }
    async function loadEstimationEngine() {
      try {
        const [prodRes, rulesRes] = await Promise.all([
          fetchEstimationProducts(),
          fetchCalcRules(),
        ]);
        const prodList = (prodRes.data ?? []) as EstimationProduct[];
        setEstProducts(prodList);
        const ruleMap = new Map<string, EstimationCalcRule>();
        for (const r of (rulesRes.data ?? []) as EstimationCalcRule[]) {
          ruleMap.set(r.rule_key, r);
        }
        setEstCalcRules(ruleMap);

        // Load qualities for each product
        const qualMap = new Map<string, EstimationProductQuality[]>();
        const priceMap = new Map<string, EstimationPrice>();
        for (const p of prodList) {
          const { data: quals } = await fetchProductQualityLevels(p.id);
          qualMap.set(p.id, (quals ?? []) as EstimationProductQuality[]);
          // Load prices for each quality
          for (const q of (quals ?? []) as EstimationProductQuality[]) {
            const { data: priceData } = await fetchActivePriceForMarket(
              "quality",
              q.id,
              marketCode,
            );
            if (priceData) {
              priceMap.set(q.id, priceData as EstimationPrice);
            } else {
              // Role-based market fallback: this market's price book is
              // material-typed (no NG-style quality tiers), so resolve the
              // tier by role - premium tiers -> interior-paint-premium,
              // everything else -> interior-paint. Local brand names and
              // prices come from the market's verified book; unpriced roles
              // resolve to nothing and the estimate flags them.
              const role = /premium|luxur/i.test(q.name ?? "")
                ? "interior-paint-premium"
                : "interior-paint";
              // City figure where the local evidence supports one, otherwise
              // the market book price. Never blended or extrapolated.
              const resolved = await resolveCityAwarePriceByRole(
                role,
                marketCode,
                citySlug,
              );
              if (resolved) {
                priceMap.set(q.id, resolved.price as EstimationPrice);
              }
            }
          }
        }
        setEstQualities(qualMap);
        setEstPrices(priceMap);
      } catch (e) {
        if (import.meta.env.DEV)
          console.error("Failed to load estimation engine config:", e);
      }
    }
    loadTypes();
    loadConditions();
    loadEstimationEngine();
    return () => {
      mountedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marketCode, citySlug]);

  // Override the hardcoded surface condition factor if DB has a value
  const effectiveSurfaceFactor = useMemo(() => {
    const dbMatch = dbSurfaceConditions.find(
      (s) => s.condition_key === (input.surfaceCondition ?? "screeded"),
    );
    if (dbMatch?.coverage_adjustment_factor != null)
      return dbMatch.coverage_adjustment_factor;
    return (
      SURFACE_CONDITION_FACTORS[input.surfaceCondition ?? "screeded"]?.factor ??
      1.0
    );
  }, [dbSurfaceConditions, input.surfaceCondition]);

  // Override min coats if DB has a value
  const effectiveMinCoats = useMemo(() => {
    const dbMatch = dbColourConditions.find(
      (c) => c.condition_key === (input.colorCondition ?? "same_or_light"),
    );
    if (dbMatch?.min_coats_override != null) return dbMatch.min_coats_override;
    return (
      COLOR_CONDITION_INFO[input.colorCondition ?? "same_or_light"]?.minCoats ??
      2
    );
  }, [dbColourConditions, input.colorCondition]);

  const calcConfig: CalcConfig | undefined = useMemo(() => {
    const selected = paintTypes.find(
      (t) => t.id === input.paintType || t.name === input.paintType,
    );
    if (!selected) return undefined;
    return {
      coverageRate: Number(selected.coverage_rate),
      containerSizes: selected.container_sizes,
      surfaceFactorOverride:
        effectiveSurfaceFactor !== 1.0 ? effectiveSurfaceFactor : undefined,
      minCoatsOverride: effectiveMinCoats > 2 ? effectiveMinCoats : undefined,
      marketCode,
    };
  }, [
    paintTypes,
    input.paintType,
    effectiveSurfaceFactor,
    effectiveMinCoats,
    marketCode,
  ]);

  const selectedPaintType = paintTypes.find(
    (t) => t.id === input.paintType || t.name === input.paintType,
  );

  // Match the selected paint type to an estimation product for quality selection
  const matchedEstProduct = useMemo(() => {
    if (estProducts.length === 0) return null;
    const selectedPaint = paintTypes.find(
      (t) => t.id === input.paintType || t.name === input.paintType,
    );
    if (!selectedPaint) return null;
    const byName = estProducts.find(
      (p) =>
        p.name.toLowerCase() === selectedPaint.name.toLowerCase() ||
        p.category === selectedPaint.name.toLowerCase(),
    );
    return byName ?? null;
  }, [estProducts, paintTypes, input.paintType]);

  // Active qualities for the matched product (type-specific)
  const availableQualities = useMemo(() => {
    if (!matchedEstProduct) return [];
    const all = estQualities.get(matchedEstProduct.id) ?? [];
    return all.filter((q) => q.is_active);
  }, [matchedEstProduct, estQualities]);

  // The selected quality object
  const selectedQuality = useMemo(() => {
    if (!selectedQualityId || !matchedEstProduct) return null;
    return availableQualities.find((q) => q.id === selectedQualityId) ?? null;
  }, [selectedQualityId, matchedEstProduct, availableQualities]);

  // The price for the selected quality
  const selectedQualityPrice = useMemo(() => {
    if (!selectedQuality) return null;
    return estPrices.get(selectedQuality.id) ?? null;
  }, [selectedQuality, estPrices]);

  // Reset quality when paint type changes
  useEffect(() => {
    setSelectedQualityId("");
  }, [input.paintType]);

  // Merge DB-driven surface conditions with hardcoded fallbacks.
  // If DB has coverage_adjustment_factor, use it; otherwise fall back to hardcoded.
  const surfaceConditionOptions = useMemo(() => {
    const options: {
      key: SurfaceCondition;
      label: string;
      factor: number;
      description: string;
      primerRecommended: boolean;
    }[] = [];
    // If DB has surface conditions, use them
    if (dbSurfaceConditions.length > 0) {
      for (const sc of dbSurfaceConditions) {
        // Map DB condition_key to our SurfaceCondition type
        const key = sc.condition_key as SurfaceCondition;
        const factor =
          sc.coverage_adjustment_factor ??
          SURFACE_CONDITION_FACTORS.smooth.factor;
        // Check if we have a hardcoded label for this key, otherwise use the DB name
        const hardcoded = SURFACE_CONDITION_FACTORS[key];
        options.push({
          key,
          label: sc.name,
          factor,
          description: sc.description ?? hardcoded?.description ?? "",
          primerRecommended: sc.primer_recommended,
        });
      }
    }
    // No configuration rows: fall back to the documented table so the
    // calculator still works offline. A configured list is never padded with a
    // duplicate of an option it already carries.
    if (options.length === 0) {
      for (const [key, entry] of Object.entries(SURFACE_CONDITION_FACTORS)) {
        options.push({
          key: key as SurfaceCondition,
          label: entry.label,
          factor: entry.factor,
          description: entry.description,
          primerRecommended: key === "new_plaster",
        });
      }
    }
    return options;
  }, [dbSurfaceConditions]);

  // Merge DB-driven colour conditions with hardcoded fallbacks
  const colourConditionOptions = useMemo(() => {
    const options: {
      key: ColorCondition;
      label: string;
      warning: string | null;
      minCoats: number;
    }[] = [];
    if (dbColourConditions.length > 0) {
      for (const cc of dbColourConditions) {
        const key = cc.condition_key as ColorCondition;
        const hardcoded = COLOR_CONDITION_INFO[key];
        options.push({
          key,
          label: cc.name,
          warning: cc.requires_warning
            ? (hardcoded?.warning ??
              "Additional preparation or paint may be required.")
            : null,
          minCoats: cc.min_coats_override ?? hardcoded?.minCoats ?? 2,
        });
      }
    }
    if (!options.find((o) => o.key === "same_or_light")) {
      options.unshift({
        key: "same_or_light",
        label: COLOR_CONDITION_INFO.same_or_light.label,
        warning: null,
        minCoats: 2,
      });
    }
    return options;
  }, [dbColourConditions]);

  function update<K extends keyof CalculatorInput>(
    key: K,
    value: CalculatorInput[K],
  ) {
    if (key === "projectType") {
      const mode = value as CalculatorInput["projectType"];
      setInput((prev) => {
        const next = { ...prev, projectType: mode };
        if (mode === "house" && !prev.houseRooms) next.houseRooms = [];
        if ((mode === "exterior" || mode === "fence") && !prev.surfaceRuns) {
          next.surfaceRuns = [newSurfaceRunRow(1, mode === "fence")];
        }
        return next;
      });
      setErrors((e) => ({ ...e, [key]: "" }));
      return;
    }
    if (key === "unit") {
      // Convert what the visitor typed; switching used to relabel it, so a
      // 4 m room became a 4 ft room and was quoted about a tenth of the paint.
      setInput((prev) => convertPaintInputUnit(prev, value as Unit));
      setErrors((e) => ({ ...e, [key]: "" }));
      return;
    }
    setInput((prev) => ({ ...prev, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  }

  // ── House mode: market-aware building presets + editable room rows ──
  const marketPresets: BuildingPreset[] = getBuildingPresets(marketCode);

  function applyPreset(presetId: string) {
    const seeded = houseRowsFromPreset(marketCode, presetId, input.unit);
    if (!seeded) return;
    setInput((prev) => ({
      ...prev,
      buildingPresetId: presetId,
      houseRooms: seeded.rows,
      wallHeight: seeded.wallHeight,
    }));
    setErrors((e) => ({ ...e, houseRooms: "" }));
  }

  function updateHouseRoom(id: string, patch: Partial<HouseRoomRow>) {
    setInput((prev) => ({
      ...prev,
      houseRooms: (prev.houseRooms ?? []).map((r) =>
        r.id === id ? { ...r, ...patch } : r,
      ),
    }));
  }

  function addHouseRoom() {
    setInput((prev) => ({
      ...prev,
      houseRooms: [
        ...(prev.houseRooms ?? []),
        {
          id: `room-${Date.now()}`,
          label: `Room ${(prev.houseRooms?.length ?? 0) + 1}`,
          length: 0,
          width: 0,
          quantity: 1,
          doors: 1,
          windows: 1,
        },
      ],
    }));
  }

  function removeHouseRoom(id: string) {
    setInput((prev) => ({
      ...prev,
      houseRooms: (prev.houseRooms ?? []).filter((r) => r.id !== id),
    }));
  }

  /** Rooms measured in another trade, added without retyping them. */
  function importHouseRooms(rows: HouseRoomRow[]) {
    setInput((prev) => ({
      ...prev,
      houseRooms: [...(prev.houseRooms ?? []), ...rows],
    }));
  }

  /** Custom house input: add any number of identical single rooms in one step. */
  const [houseQuickAdd, setHouseQuickAdd] = useState({
    length: 0,
    width: 0,
    count: 1,
    label: "",
  });

  function addIdenticalHouseRooms() {
    const { length, width, count, label } = houseQuickAdd;
    if (length <= 0 || width <= 0 || count < 1) return;
    setInput((prev) => ({
      ...prev,
      houseRooms: [
        ...(prev.houseRooms ?? []),
        {
          id: `room-${Date.now()}`,
          label:
            label.trim() || (count > 1 ? `${count} identical rooms` : "Room"),
          length,
          width,
          quantity: count,
          doors: 1,
          windows: 1,
        },
      ],
    }));
    setHouseQuickAdd({ length: 0, width: 0, count: 1, label: "" });
  }

  // ── Exterior / Fence mode: editable surface runs ──
  function updateRun(id: string, patch: Partial<SurfaceRunRow>) {
    setInput((prev) => ({
      ...prev,
      surfaceRuns: (prev.surfaceRuns ?? []).map((r) =>
        r.id === id ? { ...r, ...patch } : r,
      ),
    }));
  }

  function addRun() {
    const isFence = input.projectType === "fence";
    setInput((prev) => ({
      ...prev,
      surfaceRuns: [
        ...(prev.surfaceRuns ?? []),
        newSurfaceRunRow((prev.surfaceRuns?.length ?? 0) + 1, isFence),
      ],
    }));
  }

  function removeRun(id: string) {
    setInput((prev) => ({
      ...prev,
      surfaceRuns: (prev.surfaceRuns ?? []).filter((r) => r.id !== id),
    }));
  }

  function validateStep(s: number): boolean {
    const e: Record<string, string> = {};
    if (s === 2) {
      if (input.projectType === "house") {
        const rows = input.houseRooms ?? [];
        if (rows.length === 0) {
          e.houseRooms = "Pick a house type above or add rooms manually";
        } else if (rows.some((r) => r.length <= 0 || r.width <= 0)) {
          e.houseRooms = "Every room needs a length and a width";
        }
        if (input.wallHeight <= 0) e.wallHeight = "Enter a valid wall height";
      } else if (input.projectType === "fence") {
        const runs = input.surfaceRuns ?? [];
        if (runs.length === 0) {
          e.surfaceRuns = "Add at least one fence section";
        } else {
          const problems = runs.flatMap((r) => fenceRunProblems(r));
          if (problems.length > 0) e.surfaceRuns = problems.join(" ");
          else if (runs.every((r) => surfaceRunArea(r, "fence").totalArea <= 0))
            e.surfaceRuns =
              "Every gate is set to a separate metal paint, so there is nothing to buy with this paint. Switch a gate to this paint or add a fence section.";
        }
      } else if (input.projectType === "exterior") {
        const runs = input.surfaceRuns ?? [];
        if (runs.length === 0) {
          e.surfaceRuns = "Add at least one wall run";
        } else if (runs.some((r) => r.length <= 0 || r.height <= 0)) {
          e.surfaceRuns = "Every run needs a length and a height";
        }
      } else {
        if (input.length <= 0) e.length = "Enter a valid length";
        // Width is optional, no validation needed when blank.
        if (input.wallHeight <= 0) e.wallHeight = "Enter a valid wall height";
        if ((input.roomCount ?? 1) < 1) e.roomCount = "Enter at least 1 room";
      }
    }
    if (s === 3) {
      if (input.doors < 0) e.doors = "Doors cannot be negative";
      if (input.windows < 0) e.windows = "Windows cannot be negative";
      if (input.coats < 1) e.coats = "Enter at least 1 coat";
      if (input.wasteMargin < 0 || input.wasteMargin > 100)
        e.wasteMargin = "Waste margin must be 0 to 100";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function next() {
    if (!validateStep(step)) {
      // Continue used to fail silently, leaving only the inline messages. The
      // step notice is the one place that says the step is not finished yet,
      // so a blocked press has to raise it here as well as on Calculate.
      setStepAttempted(true);
      return;
    }
    setStepAttempted(false);
    if (step === 1) {
      track("calculator_started", { projectType: input.projectType });
      logAnalyticsEvent("calculator_started", {
        projectType: input.projectType,
      });
    }
    setStep((s) => Math.min(3, s + 1));
  }

  function back() {
    setStepAttempted(false);
    setErrors({});
    setStep((s) => Math.max(1, s - 1));
  }

  function compute() {
    if (!validateStep(3)) {
      setStepAttempted(true);
      return;
    }
    setStepAttempted(false);

    // Validate quality selection if estimation products are available
    if (
      matchedEstProduct &&
      availableQualities.length > 0 &&
      !selectedQualityId
    ) {
      toast({
        type: "warning",
        title: "Quality required",
        message: "Please select a paint quality level before calculating.",
      });
      return;
    }

    // Coverage is the administrator's to set, so a paint type with no rate is
    // a configuration gap, not a reason to quote zero buckets. Refuse, and say
    // where the rate belongs.
    // Rates are compared in m²/L, so each is converted from the unit it was
    // saved in (m²/gal, m²/bucket, ft²/gal) before it is judged.
    const configuredCoverage = resolveStoredPaintCoverage({
      quality: selectedQuality ?? null,
      paintType: selectedPaintType ?? null,
      rule: estCalcRules.get("paint_coverage_rate") ?? null,
    });
    if (!configuredCoverage) {
      toast({
        type: "warning",
        title: "Coverage not configured",
        message: COVERAGE_UNCONFIGURED_MESSAGE,
      });
      setErrors((prev) => ({
        ...prev,
        paintType: "No coverage rate is configured for this paint.",
      }));
      setStepAttempted(true);
      return;
    }

    // Try the central Paint Calculation Engine first (uses DB-configured coverage/prices)
    const estProduct = estProducts.find(
      (p) => p.slug === "emulsion" || p.slug === "matt" || p.slug === "satin",
    );
    if (estProduct && estQualities.size > 0) {
      // Use the matched product from the paint type selection
      const matchedProduct = matchedEstProduct ?? estProduct;

      // Use the user-selected quality, not the first one
      const allQuals = estQualities.get(matchedProduct.id) ?? [];
      const matchedQuality = selectedQuality
        ? (allQuals.find((q) => q.id === selectedQuality.id) ?? null)
        : (allQuals.find((q) => q.is_active) ?? null);
      const price = matchedQuality
        ? (estPrices.get(matchedQuality.id) ?? null)
        : null;

      const ceilingRule = estCalcRules.get("ceiling_quantity_per_room") ?? null;
      const ceilingCoverageRule =
        estCalcRules.get("ceiling_coverage_rate") ?? null;
      const packSizeRule = estCalcRules.get("pack_size_bucket_litres") ?? null;
      const roundingRule = estCalcRules.get("purchase_rounding_rule") ?? null;
      const standardHeightRule =
        estCalcRules.get("standard_room_height") ?? null;
      const heightAdjustmentRule =
        estCalcRules.get("height_adjustment_rule") ?? null;
      const openingDeductionRule =
        estCalcRules.get("opening_deduction_rule") ?? null;
      const coatCountRule = estCalcRules.get("standard_coat_count") ?? null;
      const calibrationReferencesRule =
        estCalcRules.get("frelux_calibration_references") ?? null;

      // ── Multi-unit project expansion (Room count / House preset /
      // Exterior runs / Fence partitions, all 32 markets) ──
      const engineRooms = expandEngineRooms({
        ...input,
        paintType: matchedProduct.id,
        qualityId: matchedQuality?.id ?? "",
      });
      if (engineRooms.length === 0) {
        toast({
          type: "warning",
          title: "Nothing to calculate",
          message:
            input.projectType === "house"
              ? "Pick a house type or add at least one room."
              : "Add at least one wall run or fence section.",
        });
        return;
      }

      // Coverage comes from the administrator, never from the source: the
      // quality's own rate first, then the paint type's, then the fallback rule
      // set in Admin, Coverage rates. The engine is handed the resolved rate so
      // a product with no rate anywhere is refused instead of guessed.
      const coverageRule = estCalcRules.get("paint_coverage_rate") ?? null;
      // The resolved rate is in m²/L, so it is handed on with that unit. Before,
      // it kept the quality's own unit: a paint type rate of 10 m²/L under a
      // quality saved "per bucket" reached the engine as 10 m² per bucket
      // (0.5 m²/L) and the job was quoted twenty times the paint.
      const resolvedCoverage = resolveStoredPaintCoverage({
        quality: matchedQuality ?? null,
        paintType: selectedPaintType ?? null,
        rule: coverageRule,
        packLitres: getPackSizeLitres(matchedProduct, packSizeRule, marketCode),
      });
      const qualityWithCoverage = matchedQuality
        ? {
            ...matchedQuality,
            coverage: resolvedCoverage
              ? resolvedCoverage.rate
              : matchedQuality.coverage,
            // A calibrated quality keeps its unit: the engine matches it
            // against the calibration references by that unit.
            coverage_unit:
              resolvedCoverage &&
              matchedQuality.coverage_unit !== "frelux_calibration"
                ? "m2_per_liter"
                : matchedQuality.coverage_unit,
          }
        : matchedQuality;
      if (!resolvedCoverage && matchedQuality) {
        toast({
          type: "warning",
          title: "Coverage not configured",
          message: COVERAGE_UNCONFIGURED_MESSAGE,
        });
      }

      const engineConfig: PaintEngineConfig = {
        product: matchedProduct,
        marketCode,
        quality: qualityWithCoverage,
        price: price,
        primer_price: null,
        ceilingRule,
        ceilingCoverageRule,
        packSizeRule,
        roundingRule,
        standardHeightRule,
        heightAdjustmentRule,
        openingDeductionRule,
        coatCountRule,
        calibrationReferencesRule,
        colourConditions: dbColourConditions,
        surfaceConditions: dbSurfaceConditions,
        calcVersionId: null,
      };

      // Run the engine per physical unit, then aggregate the purchase
      // at project level (buckets round once on the whole project).
      const roomResults = engineRooms.map((room) =>
        calculateRoom(room, engineConfig),
      );
      const totals = aggregateEngineRooms(
        roomResults,
        roundingRule,
        input.wasteMargin,
      );

      // Convert project totals to the CalculatorResult format
      const first = roomResults[0];
      const containers =
        totals.practical_total_buckets > 0
          ? [
              {
                size: totals.pack_size_litres,
                count: totals.practical_total_buckets,
              },
            ]
          : [];
      const primerContainers =
        totals.primer_buckets > 0
          ? [
              {
                size: totals.pack_size_litres,
                count: totals.primer_buckets,
              },
            ]
          : [];

      const r: CalculatorResult = {
        projectType: input.projectType,
        unit: input.unit,
        wallArea: totals.gross_wall_area_m2,
        ceilingArea: totals.ceiling_area_m2,
        doorArea: totals.door_area_m2,
        windowArea: totals.window_area_m2,
        paintableArea: totals.net_wall_area_m2,
        coats: first?.effective_coats ?? input.coats,
        paintType: input.paintType,
        coverageRate: first?.coverage_rate ?? 0,
        baseCoverageRate: first?.coverage_rate ?? 0,
        surfaceCondition: (first?.surface_condition?.condition_key ??
          "screeded") as SurfaceCondition,
        surfaceConditionFactor: first?.surface_factor ?? 1,
        paintRequiredLiters: totals.bare_total_litres,
        wasteMargin: input.wasteMargin,
        adjustedLiters: totals.theoretical_total_litres,
        recommendedContainers: containers,
        totalRecommendedLiters: totals.practical_total_litres,
        leftoverLiters: totals.leftover_litres,
        primerLiters: totals.primer_litres,
        primerContainers,
        primerTotalLiters: totals.primer_buckets * totals.pack_size_litres,
        heightWarning: totals.height_warning,
        colorWarning:
          roomResults.find((x) => x.colour_condition?.requires_warning)
            ?.colour_condition?.name ?? null,
        primerRecommended: roomResults.some((x) => x.primer_recommended),
        ...(input.projectType === "fence"
          ? { fenceBreakdown: fenceBreakdownM2(input) }
          : {}),
      };

      setResult(r);
      track("calculator_completed", {
        projectType: input.projectType,
        area: r.paintableArea,
        liters: r.adjustedLiters,
      });
      logAnalyticsEvent("calculator_completed", {
        projectType: input.projectType,
        area: r.paintableArea,
        liters: r.adjustedLiters,
      });
      return;
    }

    // Fall back to legacy calculation (aggregated across all units)
    if (paintTypes.length === 0) return;
    const r = monitoredCalc("Painting Calculator", () => {
      const units = expandLegacyInputs(input);
      const results = units.map((u) => calculatePaint(u, calcConfig));
      const agg = aggregateCalculatorResults(
        results,
        calcConfig?.containerSizes,
        calcConfig?.marketCode,
      );
      if (agg && input.projectType === "fence")
        agg.fenceBreakdown = fenceBreakdownM2(input);
      return agg;
    });
    if (!r) {
      toast({
        type: "warning",
        title: "Nothing to calculate",
        message: "Add at least one room, wall run, or fence section.",
      });
      return;
    }
    setResult(r);
    track("calculator_completed", {
      projectType: input.projectType,
      area: r.paintableArea,
      liters: r.adjustedLiters,
    });
    logAnalyticsEvent("calculator_completed", {
      projectType: input.projectType,
      area: r.paintableArea,
      liters: r.adjustedLiters,
    });
  }

  function startOver() {
    setStep(1);
    setResult(null);
    setSelectedQualityId("");
    setInput({
      projectType: "room",
      length: 0,
      width: 0,
      wallHeight: 0,
      doors: 0,
      doorDims: defaultDoorDims,
      windows: 0,
      windowDims: defaultWindowDims,
      coats: 2,
      paintType: paintTypes[0]?.id ?? "",
      unit: roomUnit,
      includeCeiling: false,
      wasteMargin: 0,
      surfaceCondition: "screeded",
      colorCondition: "same_or_light",
      includePrimer: false,
      // Multi-unit state resets with the calculator.
      roomCount: 1,
      buildingPresetId: "",
      houseRooms: [],
      surfaceRuns: undefined,
    });
  }

  function handleLoadTemplate(data: Record<string, unknown>) {
    setInput((prev) => ({ ...prev, ...data }) as CalculatorInput);
    toast({
      type: "info",
      title: "Template loaded",
      message: "Adjust values and recalculate.",
    });
  }

  async function handleSave() {
    if (!user) {
      toast({
        type: "warning",
        title: "Sign in required",
        message: "Sign in to save your calculations.",
      });
      return;
    }
    const name = `Paint: ${input.projectType}, ${formatArea(result?.paintableArea ?? 0, { unit: input.unit === "meters" ? "sqm" : "sqft" })}`;
    const configSnapshot = {
      paintTypeName: selectedPaintType?.name ?? null,
      paintTypeCoverageRate: selectedPaintType?.coverage_rate ?? null,
      qualityName: selectedQuality?.name ?? null,
      qualityId: selectedQuality?.id ?? null,
      unitPrice: selectedQualityPrice?.price ?? null,
      currency: selectedQualityPrice?.currency ?? null,
      surfaceCondition: input.surfaceCondition ?? null,
      colourCondition: input.colorCondition ?? null,
      wasteMargin: input.wasteMargin ?? null,
      engineVersion: "paint-engine-v1",
    };
    const { error } = await saveUserProject(
      name,
      "paint_calc",
      { input, result, configSnapshot },
      undefined,
    );
    if (error) {
      toast({ type: "error", title: "Failed to save", message: error });
      return;
    }
    toast({
      type: "success",
      title: "Project saved",
      message: "Find it in My Projects.",
    });
  }

  function handleExport() {
    if (!result) return;
    const materials = [
      ...result.recommendedContainers.map((container) => ({
        label: `Paint ${paintPackLabel(container.size, marketCode)} ${paintPackNoun(container.size, marketCode)}`,
        quantity: container.count,
        unit: "container",
        unitPrice: 0,
      })),
      ...result.primerContainers.map((container) => ({
        label: `Primer ${paintPackLabel(container.size, marketCode)} ${paintPackNoun(container.size, marketCode)}`,
        quantity: container.count,
        unit: "container",
        unitPrice: 0,
      })),
    ];
    const currency = quoteCurrencyCode;
    const exportArea = formatArea(result.paintableArea, {
      unit: input.unit === "meters" ? "sqm" : "sqft",
    });
    const title = `Paint estimate · ${exportArea}`;
    const notes = `Verified paintable area: ${exportArea}. Coats: ${result.coats}. Paint required: ${result.totalRecommendedLiters} L. This calculator does not supply material prices, so the quote starts with zero unit prices for explicit review.`;
    const payload = {
      title,
      materials,
      notes,
      document_type: "quotation",
      currency,
    };
    stageStudioImport(payload);
    navigate("/document-studio?calculatorImport=1");
  }

  async function handleShare() {
    if (!result || !user) {
      toast({
        type: "warning",
        title: "Sign in required",
        message: "Sign in to share your calculations.",
      });
      return;
    }
    toast({
      type: "info",
      title: "Share link copied",
      message: "Shareable link copied to clipboard.",
    });
  }

  function handleAskAi() {
    toast({
      type: "info",
      title: "AI Assistant",
      message: "Redirecting to the Smart Color Assistant.",
    });
  }

  return (
    <>
      {!embedded && (
        <>
          <div className="mx-auto flex max-w-5xl justify-end px-4 pt-4 sm:px-6">
            <CityPriceSelect />
          </div>
          <PageHeader
            variant="tool"
            image="https://images.pexels.com/photos/6474478/pexels-photo-6474478.jpeg?auto=compress&cs=tinysrgb&w=1600"
            eyebrow="Tool"
            title={t("Paint Calculator")}
            methodologyLink={Boolean(result)}
            subtitle={t(
              "Estimate how many paint buckets your project requires, step by step.",
            )}
            breadcrumbs={[
              { label: "Home", path: "/" },
              { label: "Calculators", path: "/construction-tools" },
              { label: "Paint Calculator" },
            ]}
          />
          <WorkWeatherBanner workType="painting" />
        </>
      )}

      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        {typesError && (
          <div className="mb-6 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Couldn't load paint types: {typesError}. Please try again later.
            </p>
          </div>
        )}

        {!result && paintTypes.length === 0 && !typesLoading && (
          <div className="rounded-xl border border-dashed border-border bg-muted/50 p-8 text-center">
            <p className="text-sm font-semibold text-muted-foreground">
              No paint types configured
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              An administrator needs to add paint types with coverage rates
              before the calculator can produce results.
            </p>
          </div>
        )}

        {!result && paintTypes.length > 0 && (
          <div className="mb-6">
            <MultiStepProgress
              steps={[
                { label: t("Project type"), shortLabel: "Type" },
                { label: t("Measurements"), shortLabel: "Measure" },
                { label: t("Surface details"), shortLabel: "Details" },
              ]}
              current={step - 1}
            />
          </div>
        )}

        {!result && paintTypes.length > 0 ? (
          <div
            ref={fieldsRef}
            className="mt-8 card p-6 sm:p-8 dark:border-white/5 dark:bg-card"
          >
            <div className="mb-6 flex justify-end">
              <TemplatePicker
                calculatorType="paint"
                onLoad={handleLoadTemplate}
                currentData={input as unknown as Record<string, unknown>}
              />
            </div>
            <DisplayPreferencesBar
              compact
              className="mb-4"
              onSystemChange={(system) =>
                update("unit", system === "imperial" ? "feet" : "meters")
              }
            />
            <div className="mb-5">
              <MeasurementTip what="measurement unit, surface and room sizes" />
            </div>

            {step === 1 && <Step1 input={input} update={update} />}
            {step === 2 && (
              <Step2
                input={input}
                update={update}
                errors={errors}
                presets={marketPresets}
                onApplyPreset={applyPreset}
                onAddHouseRoom={addHouseRoom}
                onUpdateHouseRoom={updateHouseRoom}
                onImportHouseRooms={importHouseRooms}
                marketCode={marketCode}
                onRemoveHouseRoom={removeHouseRoom}
                onAddRun={addRun}
                onUpdateRun={updateRun}
                onRemoveRun={removeRun}
                houseQuickAdd={houseQuickAdd}
                onSetHouseQuickAdd={setHouseQuickAdd}
                onAddIdenticalHouseRooms={addIdenticalHouseRooms}
              />
            )}
            {step === 3 && (
              <Step3
                input={input}
                update={update}
                onWasteChange={(w) => {
                  update("wasteMargin", w);
                  sharedWaste.setValue(w);
                }}
                errors={errors}
                paintTypes={paintTypes}
                typesLoading={typesLoading}
                wasteOptions={WASTE_OPTIONS}
                surfaceConditionOptions={surfaceConditionOptions}
                colourConditionOptions={colourConditionOptions}
                matchedEstProduct={matchedEstProduct}
                availableQualities={availableQualities}
                selectedQualityId={selectedQualityId}
                onSelectQuality={setSelectedQualityId}
                selectedQualityPrice={selectedQualityPrice}
                qualityPriceMap={estPrices}
              />
            )}

            {stepAttempted && Object.keys(errors).length > 0 && (
              <div
                role="alert"
                aria-live="assertive"
                data-testid="paint-step-notice"
                className="mt-6 rounded-xl border border-destructive/40 bg-destructive/5 p-4"
              >
                <p className="text-sm font-semibold text-foreground">
                  {Object.keys(errors).length === 1
                    ? "This step is not finished"
                    : "This step has unfinished fields"}
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {Object.entries(errors).map(([key, message]) => (
                    <li key={key}>{message}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-8 flex items-center justify-between border-t border-border/50 pt-6">
              <Button
                variant="secondary"
                type="button"
                onClick={back}
                disabled={step === 1}
                className="disabled:opacity-40"
              >
                Back
              </Button>
              {step < 3 ? (
                <Button
                  variant="default"
                  type="button"
                  onClick={next}
                  className="btn-primary"
                >
                  Continue
                </Button>
              ) : (
                <Button
                  variant="default"
                  type="button"
                  onClick={() => handleCalculate(compute)}
                  className="btn-glow"
                >
                  {t("Calculate")}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        ) : null}

        {result && (
          <div ref={resultsRef}>
            <CalculatorResetButton onReset={resetInputs} className="mb-4" />
            <ResultCard
              result={result}
              input={input}
              paintTypeName={selectedPaintType?.name ?? input.paintType}
              qualityName={selectedQuality?.name ?? null}
              qualityId={selectedQuality?.id ?? null}
              qualityPrice={selectedQualityPrice?.price ?? null}
              qualityPriceCurrency={selectedQualityPrice?.currency ?? null}
              onAgain={() => setResult(null)}
              onStartOver={startOver}
              calcDefaults={calcDefaults}
              onSave={handleSave}
              onExport={handleExport}
              onShare={handleShare}
              onAskAi={handleAskAi}
            />
          </div>
        )}

        {result && (
          <div className="mt-4 flex justify-center">
            <SaveToProjectButton
              calculatorType="paint"
              calculatorSlug="paint-calculator"
              calcTitle={`Paint: ${input.projectType}, ${formatArea(
                result.paintableArea ?? 0,
                {
                  unit: input.unit === "meters" ? "sqm" : "sqft",
                },
              )}`}
              calcData={input as unknown as Record<string, unknown>}
              resultSummary={{
                paintableArea: result.paintableArea,
                totalBuckets: result.recommendedContainers.reduce(
                  (sum, c) => sum + c.count,
                  0,
                ),
                totalRecommendedLiters: result.totalRecommendedLiters,
                primerBuckets: result.primerContainers.reduce(
                  (sum, c) => sum + c.count,
                  0,
                ),
                paintType: selectedPaintType?.name ?? input.paintType,
                coats: result.coats,
              }}
              materials={[
                ...result.recommendedContainers.map((c) => ({
                  name: `${paintPackLabel(c.size, marketCode)} paint ${paintPackNoun(c.size, marketCode)}`,
                  category: "paint",
                  quantity: c.count,
                  unit: "containers",
                })),
                ...result.primerContainers.map((c) => ({
                  name: `${paintPackLabel(c.size, marketCode)} primer ${paintPackNoun(c.size, marketCode)}`,
                  category: "primer",
                  quantity: c.count,
                  unit: "containers",
                })),
              ]}
            />
            <NearbySuppliersLink material="paint" />
          </div>
        )}

        {result && <StickyActionBar onRecalculate={() => setResult(null)} />}

        {result && (
          <RewardedFeatureGate
            toolKey="advanced_calculator"
            featureName="AI Advanced Calculator"
            features={ADVANCED_FEATURES}
          >
            {(access) => (
              <AdvancedCalculator
                toolKey="paint"
                toolLabel="Paint Calculator"
                contextSummary={`Paint Calculator Results:
- Project type: ${input.projectType}
- Paintable area: ${formatArea(result.paintableArea, { unit: input.unit === "meters" ? "sqm" : "sqft" })}
- Coats: ${result.coats}
- Paint type: ${selectedPaintType?.name ?? input.paintType}
- Surface condition: ${result.surfaceCondition}
- Coverage rate: ${formatArea(result.coverageRate, { unit: input.unit === "meters" ? "sqm" : "sqft" })} per litre per coat
- Paint required: ${formatNumber(result.adjustedLiters)}L (adjusted for ${input.wasteMargin}% waste)
- Recommended containers: ${result.recommendedContainers.map((c) => `${c.count} × ${paintPackLabel(c.size, marketCode)}`).join(", ")}
- Total recommended: ${formatNumber(result.totalRecommendedLiters)}L
- Leftover: ${formatNumber(result.leftoverLiters)}L
${result.primerContainers.length > 0 ? `- Primer: ${result.primerContainers.map((c) => `${c.count} × ${paintPackLabel(c.size, marketCode)}`).join(", ")} (${formatNumber(result.primerTotalLiters)}L)` : "- Primer: none needed"}
- Waste margin: ${input.wasteMargin}%`}
                clientHash={access.clientHash}
              />
            )}
          </RewardedFeatureGate>
        )}
      </div>
      {!embedded && (
        <RelatedTools
          links={[
            CALC_LINKS.paintCost,
            CALC_LINKS.paintingEstimator,
            CALC_LINKS.aiColor,
            CALC_LINKS.finishEstimator,
            CALC_LINKS.screedingCalc,
            CALC_LINKS.templates,
          ]}
        />
      )}

      {/* Ad slot, placement "calculator_mid" */}
      <RecommendedProducts category="paint" />

      <CalculatorGuideBlock guide={paintCalculatorGuide} />

      <AdSlot slotKey="calculator_mid" className="mt-8" />
      {/* Native banner slot, placement "calculator_native" */}
      <AdSlot slotKey="calculator_native" className="mt-8" />
    </>
  );
}

function Step1({
  input,
  update,
}: {
  input: CalculatorInput;
  update: <K extends keyof CalculatorInput>(
    key: K,
    value: CalculatorInput[K],
  ) => void;
}) {
  return (
    <div>
      <h2 className="text-lg font-bold text-foreground dark:text-primary-foreground">
        Choose project type
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Select what you're painting to tailor the calculation.
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {projectTypes.map((p) => {
          const Icon = p.icon;
          const selected = input.projectType === p.value;
          return (
            <button
              key={p.value}
              type="button"
              onClick={() => update("projectType", p.value)}
              className={
                "select-card flex whitespace-normal min-w-0 h-auto items-start gap-3 rounded-xl border p-4 text-left transition-colors hover:bg-accent/40 " +
                (selected
                  ? "select-card-active border-brand-purple bg-primary/5 ring-2 ring-brand-purple/20"
                  : "border-border")
              }
            >
              <span
                className={
                  "inline-flex h-10 w-10 items-center justify-center rounded-lg " +
                  (selected
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground")
                }
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground dark:text-primary-foreground">
                  {p.label}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {p.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Step2({
  input,
  update,
  errors,
  presets,
  onApplyPreset,
  onAddHouseRoom,
  onUpdateHouseRoom,
  onRemoveHouseRoom,
  onImportHouseRooms,
  marketCode,
  onAddRun,
  onUpdateRun,
  onRemoveRun,
  houseQuickAdd,
  onSetHouseQuickAdd,
  onAddIdenticalHouseRooms,
}: {
  input: CalculatorInput;
  update: <K extends keyof CalculatorInput>(
    key: K,
    value: CalculatorInput[K],
  ) => void;
  errors: Record<string, string>;
  presets: BuildingPreset[];
  onApplyPreset: (presetId: string) => void;
  onAddHouseRoom: () => void;
  onUpdateHouseRoom: (id: string, patch: Partial<HouseRoomRow>) => void;
  onRemoveHouseRoom: (id: string) => void;
  onImportHouseRooms: (rows: HouseRoomRow[]) => void;
  marketCode?: string | null;
  onAddRun: () => void;
  onUpdateRun: (id: string, patch: Partial<SurfaceRunRow>) => void;
  onRemoveRun: (id: string) => void;
  houseQuickAdd: {
    length: number;
    width: number;
    count: number;
    label: string;
  };
  onSetHouseQuickAdd: (q: {
    length: number;
    width: number;
    count: number;
    label: string;
  }) => void;
  onAddIdenticalHouseRooms: () => void;
}) {
  const { t } = useLanguage();
  const unitLabel = unitShortLabel(input.unit);
  const mode = input.projectType;
  const isFence = mode === "fence";
  const isExterior = mode === "exterior";
  const isHouse = mode === "house";
  const houseRows = input.houseRooms ?? [];
  const runRows = input.surfaceRuns ?? [];

  return (
    <div>
      <h2 className="text-lg font-bold text-foreground dark:text-primary-foreground">
        Enter measurements
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {isHouse
          ? "Pick a house type to load a room breakdown you can edit, or build your own room list."
          : isExterior
            ? "Add each outside wall run. Length × height is one face; choose both faces if the wall is painted on both sides."
            : isFence
              ? "Add each fence section. Enter the length and height of ONE partition (measured between pillars), the number of partitions, and whether one or both faces are painted. Add gates with their own size, and pillars or the top of the wall if they are painted. The painted area is shown under each section before you calculate."
              : t("Provide the dimensions of the area you're painting.")}
      </p>

      <div className="mt-5">
        <UnitToggle value={input.unit} onChange={(u) => update("unit", u)} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Currently using{" "}
        <span className="font-semibold text-muted-foreground">
          {unitLongLabel(input.unit)}
        </span>
        .
      </p>

      {/* ── Single Room: one room, N identical rooms ── */}
      {mode === "room" && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <Field label={t("Length")} suffix={unitLabel} error={errors.length}>
              <input
                type="number"
                min={0}
                step="0.01"
                value={input.length || ""}
                onChange={(e) => update("length", Number(e.target.value))}
                className="input-field"
                placeholder="0.00"
              />
            </Field>
            <Field
              label={t("Width (Optional if not applicable)")}
              suffix={unitLabel}
              hint="Leave blank if only one pair of walls needs painting"
            >
              <input
                type="number"
                min={0}
                step="0.01"
                value={input.width || ""}
                onChange={(e) => update("width", Number(e.target.value))}
                className="input-field"
                placeholder="0.00"
              />
            </Field>
            <Field
              label={t("Wall height")}
              suffix={unitLabel}
              error={errors.wallHeight}
            >
              <input
                type="number"
                min={0}
                step="0.01"
                value={input.wallHeight || ""}
                onChange={(e) => update("wallHeight", Number(e.target.value))}
                className="input-field"
                placeholder="0.00"
              />
            </Field>
          </div>

          <div className="mt-4 max-w-xs">
            <Field
              label="Number of identical rooms"
              help="identical-rooms"
              hint="Painting 5 identical bedrooms? Set 5 and buy for all at once."
              error={errors.roomCount}
            >
              <NumericInput
                inputMode="numeric"
                min={1}
                step={1}
                value={input.roomCount ?? 1}
                onValueChange={(v) =>
                  update("roomCount", Math.max(1, Math.round(v) || 1))
                }
                className="input-field"
              />
            </Field>
          </div>

          <div className="mt-4 flex items-center gap-3 rounded-lg border border-border p-4">
            <Toggle
              checked={input.includeCeiling}
              onChange={(v) => update("includeCeiling", v)}
              label="Include ceiling"
            />
            <div>
              <p className="text-sm font-semibold text-card-foreground">
                Include ceiling
              </p>
              <p className="text-xs text-muted-foreground">
                Adds the ceiling area (length × width) to the paintable surface.
                Requires width to be entered.
              </p>
            </div>
          </div>
        </>
      )}

      {/* ── House / Building: market preset + editable rooms ── */}
      {isHouse && (
        <>
          <div className="mt-6 max-w-xl">
            <label
              htmlFor="building-preset"
              className="mb-1 block text-sm font-semibold text-foreground dark:text-primary-foreground"
            >
              House type
            </label>
            <select
              id="building-preset"
              value={input.buildingPresetId ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "custom") {
                  update("buildingPresetId", "");
                } else {
                  onApplyPreset(v);
                }
              }}
              className="input-field"
            >
              <option value="">Select a house type...</option>
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
              <option value="custom">Custom, build my own room list</option>
            </select>
            {errors.houseRooms && (
              <p className="mt-1 text-xs text-destructive">
                {errors.houseRooms}
              </p>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              {presets.length > 0
                ? `Common in your market: ${presets
                    .slice(0, 3)
                    .map((p) => p.label)
                    .join(", ")}.`
                : ""}
            </p>
            <DeviceRoomsBar
              rooms={houseRows}
              onImport={onImportHouseRooms}
              unit={input.unit}
              market={marketCode}
              className="mt-3"
            />
          </div>

          <div className="mt-4 max-w-xs">
            <Field
              label="Wall height (all rooms)"
              suffix={unitLabel}
              error={errors.wallHeight}
            >
              <input
                type="number"
                min={0}
                step="0.01"
                value={input.wallHeight || ""}
                onChange={(e) => update("wallHeight", Number(e.target.value))}
                className="input-field"
                placeholder="0.00"
              />
            </Field>
          </div>

          <div className="mt-4 flex items-center gap-3 rounded-lg border border-border p-4">
            <Toggle
              checked={input.includeCeiling}
              onChange={(v) => update("includeCeiling", v)}
              label="Include ceilings"
            />
            <div>
              <p className="text-sm font-semibold text-card-foreground">
                Include ceilings
              </p>
              <p className="text-xs text-muted-foreground">
                Adds each room's ceiling area to the paintable surface.
              </p>
            </div>
          </div>

          {houseRows.length > 0 && (
            <div className="mt-5 space-y-3">
              {houseRows.map((row) => (
                <div
                  key={row.id}
                  className="rounded-xl border border-border p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) =>
                        onUpdateHouseRoom(row.id, { label: e.target.value })
                      }
                      className="input-field max-w-xs font-semibold"
                      aria-label="Room name"
                    />
                    <Button
                      variant="ghost"
                      type="button"
                      onClick={() => onRemoveHouseRoom(row.id)}
                      aria-label={`Remove ${row.label}`}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-6">
                    <Field label="Length" suffix={unitLabel}>
                      <input
                        type="number"
                        min={0}
                        step="0.1"
                        value={row.length || ""}
                        onChange={(e) =>
                          onUpdateHouseRoom(row.id, {
                            length: Number(e.target.value),
                          })
                        }
                        className="input-field"
                        placeholder="0"
                      />
                    </Field>
                    <Field label="Width" suffix={unitLabel}>
                      <input
                        type="number"
                        min={0}
                        step="0.1"
                        value={row.width || ""}
                        onChange={(e) =>
                          onUpdateHouseRoom(row.id, {
                            width: Number(e.target.value),
                          })
                        }
                        className="input-field"
                        placeholder="0"
                      />
                    </Field>
                    <Field label="Height" suffix={unitLabel}>
                      <input
                        type="number"
                        min={0}
                        step="0.1"
                        value={row.height ?? ""}
                        onChange={(e) =>
                          onUpdateHouseRoom(row.id, {
                            height: Number(e.target.value),
                          })
                        }
                        className="input-field"
                        placeholder="Project"
                      />
                    </Field>
                    <Field label="Identical" hint="e.g. ×3 bedrooms this size">
                      <NumericInput
                        inputMode="numeric"
                        min={1}
                        step={1}
                        value={row.quantity}
                        onValueChange={(v) =>
                          onUpdateHouseRoom(row.id, {
                            quantity: Math.max(1, Math.round(v) || 1),
                          })
                        }
                        className="input-field"
                      />
                    </Field>
                    <Field label="Doors">
                      <NumericInput
                        value={row.doors}
                        min={0}
                        step={1}
                        onValueChange={(n) =>
                          onUpdateHouseRoom(row.id, {
                            doors: Math.max(0, n),
                          })
                        }
                        className="input-field"
                      />
                    </Field>
                    <Field label="Windows">
                      <NumericInput
                        value={row.windows}
                        min={0}
                        step={1}
                        onValueChange={(n) =>
                          onUpdateHouseRoom(row.id, {
                            windows: Math.max(0, n),
                          })
                        }
                        className="input-field"
                      />
                    </Field>
                  </div>
                </div>
              ))}
            </div>
          )}

          <Button
            variant="ghost"
            type="button"
            onClick={onAddHouseRoom}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
          >
            <Plus size={18} />
            Add Room
          </Button>

          {/* Quick add: any number of identical single rooms in one step */}
          <div className="mt-5 rounded-xl border border-border/70 bg-muted/30 p-4">
            <p className="text-sm font-semibold text-foreground dark:text-primary-foreground">
              Quick add identical rooms
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Painting 5 identical bedrooms? Enter one room's size and the
              number of rooms.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Field label="Length" suffix={unitLabel}>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={houseQuickAdd.length || ""}
                  onChange={(e) =>
                    onSetHouseQuickAdd({
                      ...houseQuickAdd,
                      length: Number(e.target.value),
                    })
                  }
                  className="input-field"
                  placeholder="0"
                />
              </Field>
              <Field label="Width" suffix={unitLabel}>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={houseQuickAdd.width || ""}
                  onChange={(e) =>
                    onSetHouseQuickAdd({
                      ...houseQuickAdd,
                      width: Number(e.target.value),
                    })
                  }
                  className="input-field"
                  placeholder="0"
                />
              </Field>
              <Field label="Number of rooms">
                <NumericInput
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={houseQuickAdd.count}
                  onValueChange={(v) =>
                    onSetHouseQuickAdd({
                      ...houseQuickAdd,
                      count: Math.max(1, Math.round(v) || 1),
                    })
                  }
                  className="input-field"
                />
              </Field>
              <Field label="Name (optional)">
                <input
                  type="text"
                  value={houseQuickAdd.label}
                  onChange={(e) =>
                    onSetHouseQuickAdd({
                      ...houseQuickAdd,
                      label: e.target.value,
                    })
                  }
                  className="input-field"
                  placeholder="Bedrooms"
                />
              </Field>
              <div className="flex items-end">
                <Button
                  variant="outline"
                  type="button"
                  onClick={onAddIdenticalHouseRooms}
                  disabled={
                    houseQuickAdd.length <= 0 || houseQuickAdd.width <= 0
                  }
                  className="w-full"
                >
                  <Plus className="h-4 w-4" />
                  Add Rooms
                </Button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── Exterior / Fence: wall & partition runs ── */}
      {(isExterior || isFence) && (
        <>
          {errors.surfaceRuns && (
            <p className="mt-4 text-xs text-destructive">
              {errors.surfaceRuns}
            </p>
          )}
          <div className="mt-5 space-y-3">
            {runRows.map((run) => (
              <div key={run.id} className="rounded-xl border border-border p-4">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={run.label}
                    onChange={(e) =>
                      onUpdateRun(run.id, { label: e.target.value })
                    }
                    className="input-field max-w-xs font-semibold"
                    aria-label="Run name"
                  />
                  <Button
                    variant="ghost"
                    type="button"
                    onClick={() => onRemoveRun(run.id)}
                    aria-label={`Remove ${run.label}`}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <Field
                    label={isFence ? "Length per partition" : "Length"}
                    suffix={unitLabel}
                    hint={isFence ? "one panel, post to post" : undefined}
                  >
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      value={run.length || ""}
                      onChange={(e) =>
                        onUpdateRun(run.id, {
                          length: Number(e.target.value),
                        })
                      }
                      className="input-field"
                      placeholder="0"
                      aria-label={isFence ? "Length per partition" : "Length"}
                    />
                  </Field>
                  <Field
                    label={isFence ? "Height per partition" : "Height"}
                    suffix={unitLabel}
                  >
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      value={run.height || ""}
                      onChange={(e) =>
                        onUpdateRun(run.id, {
                          height: Number(e.target.value),
                        })
                      }
                      className="input-field"
                      placeholder="0"
                      aria-label={isFence ? "Height per partition" : "Height"}
                    />
                  </Field>
                  <Field
                    label={isFence ? "Partitions" : "Identical"}
                    hint={isFence ? "same-size fence panels" : "same-size runs"}
                  >
                    <NumericInput
                      inputMode="numeric"
                      min={1}
                      step={1}
                      value={run.quantity}
                      onValueChange={(v) =>
                        onUpdateRun(run.id, {
                          quantity: Math.max(1, Math.round(v) || 1),
                        })
                      }
                      className="input-field"
                      aria-label={isFence ? "Partitions" : "Identical runs"}
                    />
                  </Field>
                  <Field label="Faces painted" hint="one or both sides">
                    <select
                      value={String(surfaceRunArea(run, mode).faces)}
                      onChange={(e) =>
                        onUpdateRun(run.id, {
                          faces: e.target.value === "1" ? 1 : 2,
                        })
                      }
                      className="input-field"
                      aria-label="Faces painted"
                    >
                      <option value="2">Both sides</option>
                      <option value="1">One side only</option>
                    </select>
                  </Field>
                  <Field
                    label={isFence ? "Gates" : "Doors"}
                    hint={isFence ? "in this section" : "per run"}
                  >
                    <NumericInput
                      value={run.doors}
                      min={0}
                      step={1}
                      onValueChange={(n) =>
                        onUpdateRun(run.id, {
                          doors: Math.max(0, n),
                        })
                      }
                      className="input-field"
                    />
                  </Field>
                  <Field
                    label={isFence ? "Other openings" : "Windows"}
                    hint={isFence ? "holes through the wall" : "per run"}
                  >
                    <NumericInput
                      value={run.windows}
                      min={0}
                      step={1}
                      onValueChange={(n) =>
                        onUpdateRun(run.id, {
                          windows: Math.max(0, n),
                        })
                      }
                      className="input-field"
                    />
                  </Field>
                </div>
                {isFence && (
                  <FenceRunExtras
                    run={run}
                    unitLabel={unitLabel}
                    onUpdate={(patch) => onUpdateRun(run.id, patch)}
                  />
                )}
                <RunAreaSummary
                  run={run}
                  mode={mode}
                  unitLabel={unitLabel}
                  isFence={isFence}
                />
              </div>
            ))}
          </div>

          {runRows.length > 1 && (
            <p
              className="mt-3 text-sm font-semibold text-foreground"
              data-testid="runs-total-area"
            >
              Total painted area before openings:{" "}
              {formatRunArea(
                runRows.reduce(
                  (s, r) => s + surfaceRunArea(r, mode).totalArea,
                  0,
                ),
              )}{" "}
              {unitLabel}²
            </p>
          )}

          <Button
            variant="ghost"
            type="button"
            onClick={onAddRun}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
          >
            <Plus size={18} />
            {isFence ? "Add Fence Section" : "Add Wall Run"}
          </Button>
        </>
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        Calculations are performed in metric internally; feet values are
        converted automatically.
      </p>
    </div>
  );
}

function Step3({
  input,
  update,
  onWasteChange,
  errors,
  paintTypes,
  typesLoading,
  wasteOptions,
  surfaceConditionOptions,
  colourConditionOptions,
  matchedEstProduct,
  availableQualities,
  selectedQualityId,
  onSelectQuality,
  selectedQualityPrice,
  qualityPriceMap,
}: {
  input: CalculatorInput;
  update: <K extends keyof CalculatorInput>(
    key: K,
    value: CalculatorInput[K],
  ) => void;
  /** Updates this page and remembers the choice for paint everywhere. */
  onWasteChange: (percent: number) => void;
  errors: Record<string, string>;
  paintTypes: DbPaintType[];
  typesLoading: boolean;
  wasteOptions: number[];
  surfaceConditionOptions: {
    key: SurfaceCondition;
    label: string;
    factor: number;
    description: string;
    primerRecommended: boolean;
  }[];
  colourConditionOptions: {
    key: ColorCondition;
    label: string;
    warning: string | null;
    minCoats: number;
  }[];
  matchedEstProduct: EstimationProduct | null;
  availableQualities: EstimationProductQuality[];
  selectedQualityId: string;
  onSelectQuality: (id: string) => void;
  selectedQualityPrice: EstimationPrice | null;
  qualityPriceMap: Map<string, EstimationPrice>;
}) {
  const [showDoorDims, setShowDoorDims] = useState(false);
  const [showWindowDims, setShowWindowDims] = useState(false);

  // Resolve the selected quality object from availableQualities + selectedQualityId
  const selectedQuality =
    availableQualities.find((q) => q.id === selectedQualityId) ?? null;

  // Fence and exterior projects typically have no doors/windows to subtract.
  // Openings live on the room/house/run rows in multi-unit modes;
  // only single-room mode uses the global door/window inputs.
  // Exterior wall runs take their door and window sizes from here too, so
  // the sizes must be editable there as well (they were hidden before and
  // every exterior door was silently quoted at the default size).
  const showOpenings =
    input.projectType === "room" || input.projectType === "exterior";
  // Market-aware pack term (e.g. "1 gal / 5 gal pail"); NG keeps its
  // established "bucket" phrasing, markets without a curated term keep
  // the neutral fallback below.
  const localTerm = useLocalTerm();
  const paintPackTerm = localTerm("paint_bucket", "");
  const perContainerText = paintPackTerm || "bucket";

  function updateDoorDim(key: keyof OpeningDimensions, value: number) {
    update("doorDims", { ...input.doorDims, [key]: value });
  }
  function updateWindowDim(key: keyof OpeningDimensions, value: number) {
    update("windowDims", { ...input.windowDims, [key]: value });
  }

  return (
    <div>
      <h2 className="text-lg font-bold text-foreground dark:text-primary-foreground">
        Surface details
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Tell us about the finish you want
        {showOpenings ? ", plus doors and windows" : ""}.
      </p>

      {showOpenings && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            {input.projectType === "room" && (
              <Field label="Number of doors" error={errors.doors}>
                <input
                  type="number"
                  min={0}
                  value={input.doors || ""}
                  onChange={(e) => update("doors", Number(e.target.value))}
                  placeholder="0"
                  className="input-field"
                />
              </Field>
            )}
            <Button
              variant="ghost"
              type="button"
              onClick={() => setShowDoorDims((v) => !v)}
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-brand-purple hover:underline"
            >
              <ChevronDown
                className={
                  "h-3 w-3 transition-transform " +
                  (showDoorDims ? "rotate-180" : "")
                }
              />
              {input.projectType === "exterior"
                ? "Door size for every wall run"
                : "Custom door dimensions"}
            </Button>
            {showDoorDims && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Field label="Door width (m)">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={input.doorDims.width || ""}
                    onChange={(e) =>
                      updateDoorDim("width", Number(e.target.value))
                    }
                    className="input-field text-sm"
                  />
                </Field>
                <Field label="Door height (m)">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={input.doorDims.height || ""}
                    onChange={(e) =>
                      updateDoorDim("height", Number(e.target.value))
                    }
                    className="input-field text-sm"
                  />
                </Field>
              </div>
            )}
          </div>
          <div>
            {input.projectType === "room" && (
              <Field label="Number of windows" error={errors.windows}>
                <input
                  type="number"
                  min={0}
                  value={input.windows || ""}
                  onChange={(e) => update("windows", Number(e.target.value))}
                  placeholder="0"
                  className="input-field"
                />
              </Field>
            )}
            <Button
              variant="ghost"
              type="button"
              onClick={() => setShowWindowDims((v) => !v)}
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-brand-purple hover:underline"
            >
              <ChevronDown
                className={
                  "h-3 w-3 transition-transform " +
                  (showWindowDims ? "rotate-180" : "")
                }
              />
              {input.projectType === "exterior"
                ? "Window size for every wall run"
                : "Custom window dimensions"}
            </Button>
            {showWindowDims && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Field label="Window width (m)">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={input.windowDims.width || ""}
                    onChange={(e) =>
                      updateWindowDim("width", Number(e.target.value))
                    }
                    className="input-field text-sm"
                  />
                </Field>
                <Field label="Window height (m)">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={input.windowDims.height || ""}
                    onChange={(e) =>
                      updateWindowDim("height", Number(e.target.value))
                    }
                    className="input-field text-sm"
                  />
                </Field>
              </div>
            )}
          </div>
        </div>
      )}

      <div className={"mt-4 " + (showOpenings ? "" : "mt-6")}>
        <Field label="Number of paint coats" error={errors.coats}>
          <input
            type="number"
            min={1}
            max={6}
            value={input.coats}
            onChange={(e) => update("coats", Number(e.target.value))}
            className="input-field"
          />
        </Field>
      </div>

      <div className="mt-4">
        <Field label="Paint type">
          <select
            value={input.paintType}
            onChange={(e) => update("paintType", e.target.value)}
            className="input-field"
          >
            {typesLoading && <option value="">Loading…</option>}
            {paintTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} (
                {coverageLabel(
                  t.coverage_rate,
                  input.unit === "meters" ? "sqm" : "sqft",
                )}{" "}
                per coat)
              </option>
            ))}
          </select>
        </Field>
      </div>

      {/* Quality selection, type-specific, dynamic from admin config */}
      {matchedEstProduct && (
        <div className="mt-4">
          <span className="block text-sm font-semibold text-card-foreground dark:text-muted-foreground/60">
            Quality
          </span>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Select the quality level for {matchedEstProduct.name}.
          </p>
          {availableQualities.length === 0 ? (
            <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-400">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                No active quality levels are configured for{" "}
                {matchedEstProduct.name}. An administrator needs to add quality
                levels before this paint type can be calculated.
              </span>
            </div>
          ) : (
            <>
              <select
                aria-label={`Select quality for ${matchedEstProduct.name}`}
                value={selectedQualityId}
                onChange={(e) => onSelectQuality(e.target.value)}
                className="input-field mt-2"
              >
                <option value="">Select quality</option>
                {availableQualities.map((q) => {
                  const qp = qualityPriceMap.get(q.id);
                  const price = qp
                    ? ` · ${formatCurrency(qp.price)} / ${perContainerText}`
                    : "";
                  const coverage = q.coverage
                    ? ` · ${coverageLabel(q.coverage, input.unit === "meters" ? "sqm" : "sqft")}`
                    : "";
                  return (
                    <option key={q.id} value={q.id}>
                      {q.name}
                      {coverage}
                      {price}
                    </option>
                  );
                })}
              </select>
              {selectedQualityId && selectedQuality && (
                <div className="mt-2 rounded-lg border border-brand-purple/20 bg-primary/5 p-3 text-xs dark:border-brand-purple/30 dark:bg-primary/10">
                  <p className="font-semibold text-brand-purple dark:text-brand-purple-lighter">
                    {selectedQuality.name}
                  </p>
                  {selectedQuality.coverage && (
                    <p className="mt-0.5 text-muted-foreground dark:text-muted-foreground">
                      Coverage:{" "}
                      {coverageLabel(
                        selectedQuality.coverage,
                        input.unit === "meters" ? "sqm" : "sqft",
                      )}{" "}
                      per coat
                    </p>
                  )}
                  {selectedQualityPrice && (
                    <p className="mt-0.5 text-muted-foreground dark:text-muted-foreground">
                      Price:{" "}
                      {formatCurrency(
                        selectedQualityPrice.price,
                        DISPLAY_CURRENCIES.find(
                          (c) =>
                            c.code ===
                            selectedQualityPrice.currency.toUpperCase(),
                        )?.symbol ?? selectedQualityPrice.currency,
                      )}{" "}
                      per {perContainerText}
                    </p>
                  )}
                  {selectedQuality.description && (
                    <p className="mt-0.5 text-muted-foreground dark:text-muted-foreground">
                      {selectedQuality.description}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <div className="mt-4">
        <span className="block text-sm font-semibold text-card-foreground">
          Optional extra allowance
        </span>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Optional buffer for site-specific application losses or touch-ups.
          Container rounding is calculated separately.
        </p>
        <WasteMarginControl
          value={input.wasteMargin}
          onChange={onWasteChange}
          options={wasteOptions}
        />
        {errors.wasteMargin && (
          <span className="mt-1 block text-xs text-red-600">
            {errors.wasteMargin}
          </span>
        )}
      </div>

      {/* Surface condition */}
      <div className="mt-4">
        <label
          htmlFor="paint-surface-condition"
          className="block text-sm font-semibold text-card-foreground"
        >
          Surface condition
        </label>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Affects coverage, rough surfaces absorb more paint.
        </p>
        <select
          id="paint-surface-condition"
          value={input.surfaceCondition ?? "screeded"}
          onChange={(e) =>
            update("surfaceCondition", e.target.value as SurfaceCondition)
          }
          className="input-field mt-2"
        >
          {surfaceConditionOptions.map((opt) => (
            <option key={opt.key} value={opt.key}>
              {opt.label} ({Math.round((1 - opt.factor) * 100)}% more paint)
            </option>
          ))}
        </select>
      </div>

      {/* Colour condition */}
      <div className="mt-4">
        <label
          htmlFor="paint-colour-change"
          className="block text-sm font-semibold text-card-foreground"
        >
          Colour change
        </label>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Dark colours over light may need extra coats or primer.
        </p>
        <select
          id="paint-colour-change"
          value={input.colorCondition ?? "same_or_light"}
          onChange={(e) =>
            update("colorCondition", e.target.value as ColorCondition)
          }
          className="input-field mt-2"
        >
          {colourConditionOptions.map((opt) => (
            <option key={opt.key} value={opt.key}>
              {opt.label}
            </option>
          ))}
        </select>
        {colourConditionOptions.find(
          (o) => o.key === (input.colorCondition ?? "same_or_light"),
        )?.warning && (
          <p className="mt-1 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-700">
            <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
            {
              colourConditionOptions.find(
                (o) => o.key === (input.colorCondition ?? "same_or_light"),
              )?.warning
            }
          </p>
        )}
      </div>

      {/* Primer toggle */}
      <div className="mt-4 flex items-center gap-3 rounded-lg border border-border p-4">
        <Toggle
          checked={input.includePrimer ?? false}
          onChange={(v) => update("includePrimer", v)}
          label="Include primer / sealer"
        />
        <div>
          <p className="text-sm font-semibold text-card-foreground">
            Include primer / sealer
          </p>
          <p className="text-xs text-muted-foreground">
            {surfaceConditionOptions.find(
              (o) => o.key === (input.surfaceCondition ?? "screeded"),
            )?.primerRecommended
              ? "Recommended for this surface condition."
              : "Recommended for new surfaces and strong colour transitions."}
          </p>
        </div>
      </div>
    </div>
  );
}

function ResultCard({
  result,
  input,
  paintTypeName,
  qualityName,
  qualityId,
  qualityPrice,
  qualityPriceCurrency,
  onAgain,
  onStartOver,
  onSave: _onSave,
  onExport: _onExport,
  onShare: _onShare,
  onAskAi: _onAskAi,
  calcDefaults,
}: {
  result: CalculatorResult;
  input: CalculatorInput;
  paintTypeName: string;
  qualityName: string | null;
  qualityId: string | null;
  qualityPrice: number | null;
  qualityPriceCurrency: string | null;
  onAgain: () => void;
  onStartOver: () => void;
  onSave?: () => void;
  onExport?: () => void;
  onShare?: () => void;
  onAskAi?: () => void;
  calcDefaults: CalcDefaults;
}) {
  const { t } = useLanguage();
  const { marketCode } = useMarket();
  // Market-aware pack term (e.g. "1 gal / 5 gal pail"); NG keeps its
  // established "buckets" phrasing unchanged.
  const localTerm = useLocalTerm();
  const paintPackTerm = localTerm("paint_bucket", "");
  const bucketNoun = paintPackTerm
    ? `containers (${paintPackTerm})`
    : "buckets";
  // The customer works in the unit they measured the room in. Areas follow that
  // unit, never the engine's internal square metres.
  const areaUnit: "sqft" | "sqm" = input.unit === "meters" ? "sqm" : "sqft";
  const area = (sqm: number, digits = 0) =>
    formatArea(sqm, { unit: areaUnit, digits });
  // Paint and primer are two products a primed job has to buy, so the headline
  // and the purchase total count both. Before this, a fence that needed one
  // bucket of paint and one of primer said "1 bucket" and the visitor came home
  // short of primer.
  const paintBuckets = result.recommendedContainers.reduce(
    (s2, c) => s2 + c.count,
    0,
  );
  const primerBuckets = result.primerContainers.reduce(
    (s2, c) => s2 + c.count,
    0,
  );
  const totalBuckets = paintBuckets + primerBuckets;
  /** "1 bucket", not "1 buckets": the count is read before the noun. */
  const nounFor = (count: number) =>
    paintPackTerm
      ? `containers (${paintPackTerm})`
      : count === 1
        ? "bucket"
        : "buckets";
  const primerExcess =
    primerBuckets > 0
      ? Math.max(0, result.primerTotalLiters - result.primerLiters)
      : 0;
  return (
    <div className="mt-8 card overflow-hidden dark:border-white/5 animate-fade-in-up dark:border-white/5">
      <div className="relative bg-gradient-to-br from-background to-primary p-6 text-primary-foreground sm:p-8">
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          aria-hidden="true"
        >
          <div className="absolute -top-1/2 -right-10 h-40 w-40 rounded-full bg-white/5 blur-3xl" />
        </div>
        <div className="relative flex items-center gap-2 text-accent-green">
          <CheckCircle2 className="h-5 w-5" />
          <span className="text-sm font-semibold uppercase tracking-widest">
            Your estimate
          </span>
        </div>
        <p className="relative mt-3 text-sm text-primary-foreground/60">
          {input.projectType} project · {result.coats} coat
          {result.coats > 1 ? "s" : ""} · {paintTypeName}
          {qualityName && ` · ${qualityName}`}
          {input.wasteMargin > 0 && ` · ${input.wasteMargin}% waste margin`}
          {result.surfaceCondition !== "smooth" &&
            ` · ${SURFACE_CONDITION_FACTORS[result.surfaceCondition]?.label ?? ""}`}
        </p>
        <p className="relative mt-1 text-4xl font-bold sm:text-5xl animate-count-glow">
          {totalBuckets} {nounFor(totalBuckets)}
        </p>
        <p className="relative mt-1 text-sm text-primary-foreground/60">
          {primerBuckets > 0
            ? `estimated paint and primer ${nounFor(totalBuckets)} required for your project`
            : `estimated paint ${nounFor(totalBuckets)} required for your project`}
        </p>
      </div>

      <div className="grid gap-4 p-6 sm:grid-cols-2 sm:p-8 dark:bg-card">
        <Stat label="Paintable area" value={area(result.paintableArea)} />
        <Stat label="Paint type" value={paintTypeName} />
        {qualityName && <Stat label="Quality" value={qualityName} />}
        <Stat
          label="Coverage rate (per litre)"
          value={`${area(result.coverageRate)} per coat`}
        />
        <Stat
          label={paintPackTerm ? "Paint containers" : "Paint buckets"}
          value={`${paintBuckets} ${nounFor(paintBuckets)}`}
          countValue={paintBuckets}
          decimals={0}
          suffix={` ${nounFor(paintBuckets)}`}
        />
        {primerBuckets > 0 && (
          <Stat
            label={paintPackTerm ? "Primer containers" : "Primer buckets"}
            value={`${primerBuckets} ${nounFor(primerBuckets)}`}
            countValue={primerBuckets}
            decimals={0}
            suffix={` ${nounFor(primerBuckets)}`}
          />
        )}
        {input.wasteMargin > 0 && (
          <Stat
            label="Paint buckets after waste margin"
            value={`${paintBuckets} ${nounFor(paintBuckets)}`}
            countValue={paintBuckets}
            decimals={0}
            suffix={` ${bucketNoun}`}
          />
        )}
        <Stat
          label={
            paintPackTerm
              ? "Total paint to purchase"
              : "Total buckets to purchase"
          }
          value={`${totalBuckets} ${nounFor(totalBuckets)}`}
          countValue={totalBuckets}
          decimals={0}
          suffix={` ${nounFor(totalBuckets)}`}
          highlight
        />
        {result.leftoverLiters > 0 && (
          <Stat
            label={
              primerBuckets > 0
                ? "Excess paint"
                : paintPackTerm
                  ? "Excess paint"
                  : "Excess from buckets"
            }
            value={`${formatNumber(result.leftoverLiters, 1)} L`}
            countValue={result.leftoverLiters}
            decimals={1}
            suffix=" L"
          />
        )}
        {primerExcess > 0 && (
          <Stat
            label="Excess primer"
            value={`${formatNumber(primerExcess, 1)} L`}
            countValue={primerExcess}
            decimals={1}
            suffix=" L"
          />
        )}
        {result.coats !== input.coats && (
          <Stat label="Effective coats" value={`${result.coats}`} />
        )}
      </div>

      {/* Warnings */}
      {(result.heightWarning || result.colorWarning) && (
        <div className="border-t border-border/50 px-6 py-4 sm:px-8 dark:border-white/5 space-y-2">
          {result.heightWarning && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {result.heightWarning}
            </div>
          )}
          {result.colorWarning && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {result.colorWarning}
            </div>
          )}
        </div>
      )}

      {/* Primer */}
      {result.primerLiters > 0 && (
        <div className="border-t border-border/50 px-6 py-4 sm:px-8 dark:border-white/5">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Primer / sealer
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {result.primerContainers.map((c, i) => (
              <span
                key={i}
                className="rounded-lg border border-border bg-muted/50 dark:border-white/5 dark:bg-white/5 px-3 py-1.5 text-sm font-semibold text-foreground dark:text-primary-foreground"
              >
                {c.count} × {paintPackLabel(c.size, marketCode)}{" "}
                {paintPackNoun(c.size, marketCode)}
              </span>
            ))}
            <span className="rounded-lg border border-brand-purple/20 bg-primary/5 px-3 py-1.5 text-sm font-semibold text-brand-purple">
              {result.primerContainers.reduce((s, c) => s + c.count, 0)}{" "}
              {bucketNoun} needed
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Primer covers more area per litre than paint (admin-configured).
            Applied as 1 coat before painting.
          </p>
        </div>
      )}

      <div className="border-t border-border/50 px-6 py-4 sm:px-8 dark:border-white/5">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Recommended containers
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {result.recommendedContainers.map((c, i) => (
            <span
              key={`paint-${i}`}
              className="rounded-lg border border-border bg-muted/50 dark:border-white/5 dark:bg-white/5 px-3 py-1.5 text-sm font-semibold text-foreground dark:text-primary-foreground"
            >
              {c.count} × {paintPackLabel(c.size, marketCode)}{" "}
              {paintPackNoun(c.size, marketCode)}
            </span>
          ))}
          {result.primerContainers.map((c, i) => (
            <span
              key={`primer-${i}`}
              className="rounded-lg border border-border bg-muted/50 dark:border-white/5 dark:bg-white/5 px-3 py-1.5 text-sm font-semibold text-foreground dark:text-primary-foreground"
            >
              {c.count} × {paintPackLabel(c.size, marketCode)} primer{" "}
              {paintPackNoun(c.size, marketCode)}
            </span>
          ))}
        </div>
      </div>

      <div className="px-6 pt-4 sm:px-8">
        <ShareEstimateButton
          estimate={{
            kind: "Paint Estimate",
            title: input.projectType,
            summaryLines: [
              { label: "Paintable area", value: area(result.paintableArea) },
              { label: "Paint type", value: paintTypeName },
              ...(qualityName
                ? [{ label: "Quality", value: qualityName }]
                : []),
              { label: "Coats", value: String(result.coats) },
            ],
            lineItems: [
              ...result.recommendedContainers.map((c) => ({
                description: `${paintPackNoun(c.size, marketCode)} ${paintPackLabel(c.size, marketCode)}`,
                quantity: `${c.count} × ${paintPackLabel(c.size, marketCode)}`,
              })),
              ...result.primerContainers.map((c) => ({
                section: "Primer",
                description: `${paintPackNoun(c.size, marketCode)} ${paintPackLabel(c.size, marketCode)}`,
                quantity: `${c.count} × ${paintPackLabel(c.size, marketCode)}`,
              })),
            ],
            totals: [
              {
                label: "Paint required",
                value: `${totalBuckets} ${bucketNoun}`,
                emphasized: true,
              },
            ],
            link: "/paint-calculator",
            notes: [
              "Paint amounts are calculated for the stated coats and surface condition. Final amounts vary with texture and application method.",
              ...(result.fenceBreakdown &&
              result.fenceBreakdown.separateGateArea > 0
                ? [
                    `Gates (${area(result.fenceBreakdown.separateGateArea)}, both sides) are not in these buckets: buy a metal paint for them separately.`,
                  ]
                : []),
            ],
          }}
          compact
        />
      </div>

      <div className="border-t border-border/50 bg-muted/50 px-6 py-4 text-xs text-muted-foreground sm:px-8 dark:border-white/5 dark:bg-white/5 dark:text-muted-foreground">
        {result.fenceBreakdown ? (
          <FenceBreakdownLine breakdown={result.fenceBreakdown} area={area} />
        ) : (
          <>
            Wall area: {area(result.wallArea)}
            {result.ceilingArea > 0 &&
              ` · Ceiling: ${area(result.ceilingArea)}`}
            {result.doorArea > 0 && ` · Doors: ${area(result.doorArea)}`}
            {result.windowArea > 0 && ` · Windows: ${area(result.windowArea)}`}
          </>
        )}
        <br />
        Base coverage {area(result.baseCoverageRate)} per litre → adjusted{" "}
        {area(result.coverageRate)} per litre (
        {SURFACE_CONDITION_FACTORS[result.surfaceCondition]?.label ??
          "Screeded"}
        ). {result.coats} coat(s). Final amounts vary by surface texture,
        application method, and product.
      </div>

      {/* Find Near Me */}
      <div className="px-6 py-4 sm:px-8">
        <CalculatorNearMe
          tradeSlug="painting"
          materialName={paintTypeName}
          projectType="painting"
        />
      </div>

      <div className="px-6 pb-2 sm:px-8">
        <HowCalculatedSection
          methodologyText={(calcDefaults.howCalculatedText as string) || ""}
          geometryBreakdown={{
            grossAreaM2: result.wallArea + result.ceilingArea,
            deductionsM2: result.doorArea + result.windowArea,
            netAreaM2: result.paintableArea,
            dimensionsSummary: `${input.length} × ${input.width} × ${input.wallHeight} ${input.unit === "meters" ? "m" : "ft"}`,
          }}
          siteModifiers={{
            surfacePorosity:
              SURFACE_CONDITION_FACTORS[result.surfaceCondition]?.label,
            porosityMultiplier:
              SURFACE_CONDITION_FACTORS[result.surfaceCondition]?.factor,
          }}
          packagingDetails={{
            theoreticalAmount: result.paintRequiredLiters,
            practicalPurchaseAmount: result.totalRecommendedLiters,
            unitLabel: "litres",
            packSizeLabel: "assorted drums",
            surplusQuantity: result.leftoverLiters,
          }}
          assumptions={[
            {
              label: "Base coverage",
              value: `${coverageLabel(result.baseCoverageRate, input.unit === "meters" ? "sqm" : "sqft")} per coat`,
            },
            {
              label: "Adjusted coverage",
              value: `${coverageLabel(result.coverageRate, input.unit === "meters" ? "sqm" : "sqft")} (${SURFACE_CONDITION_FACTORS[result.surfaceCondition]?.label ?? "Smooth"})`,
            },
            {
              label: "Coats",
              value: `${result.coats}${result.coats !== input.coats ? ` (min for colour change)` : ""}`,
            },
            { label: "Waste margin", value: `${input.wasteMargin}%` },
            {
              label: "Container sizes",
              value: marketSellsPaintByGallon(marketCode)
                ? "Local can sizes (gallon market)"
                : "20 L buckets only",
            },
            {
              label: "Primer",
              value:
                result.primerLiters > 0
                  ? `${formatNumber(result.primerLiters, 1)} L included`
                  : "Not included",
            },
            {
              label: "Door dimensions",
              value: `${calcDefaults.doorWidthM}m × ${calcDefaults.doorHeightM}m`,
            },
            {
              label: "Window dimensions",
              value: `${calcDefaults.windowWidthM}m × ${calcDefaults.windowHeightM}m`,
            },
          ]}
        />
        <StandaloneEstimateAccuracyFeedback />
        <EstimateDisclaimer text={calcDefaults.estimateDisclaimer} />
        <ReportCalculationIssue
          calculatorType="painting"
          userInput={{
            projectType: input.projectType,
            length: input.length,
            width: input.width,
            wallHeight: input.wallHeight,
            coats: input.coats,
            unit: input.unit,
          }}
          actualResult={{
            paintRequiredLiters: result.paintRequiredLiters,
            adjustedLiters: result.adjustedLiters,
            totalRecommendedLiters: result.totalRecommendedLiters,
          }}
        />
      </div>

      <div className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <Button
          variant="secondary"
          type="button"
          onClick={onAgain}
          className="press-scale"
        >
          <RotateCcw className="h-4 w-4" />
          {t("Calculate Again")}
        </Button>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            variant="secondary"
            type="button"
            onClick={onStartOver}
            className="press-scale"
          >
            Start Over
          </Button>
          <Link
            to="/paint-calculator/?mode=cost"
            state={{
              projectType: input.projectType,
              paintableArea: result.paintableArea,
              paintLiters: result.adjustedLiters,
              coats: input.coats,
              paintType: input.paintType,
              paintTypeName,
              qualityId,
              qualityName,
              qualityPrice,
              qualityPriceCurrency,
              recommendedContainers: result.recommendedContainers,
              totalRecommendedLiters: result.totalRecommendedLiters,
            }}
            className="btn-primary press-scale group"
          >
            Continue to Cost Estimate
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

/**
 * Convert a published coverage rate to the unit the visitor is working in.
 *
 * Catalogue rates are stored per square metre, sometimes as a range ("6-8").
 * A customer never reads an m² figure, so each number is converted in place
 * and the punctuation is kept, which keeps a range honest instead of collapsing
 * it to a single misleading figure.
 */
function coverageLabel(
  value: string | number | null | undefined,
  unit: "sqft" | "sqm",
): string {
  if (value === null || value === undefined || value === "") return "";
  const text =
    unit === "sqm"
      ? String(value)
      : String(value).replace(/(\d+(?:\.\d+)?)/g, (n) =>
          formatNumber(Number(n) * SQFT_PER_SQM),
        );
  return `${text} ${unit === "sqm" ? "m²" : "sq ft"}/L`;
}

function Stat({
  label,
  value,
  countValue,
  decimals = 0,
  suffix,
  highlight,
}: {
  label: string;
  value: string;
  countValue?: number;
  decimals?: number;
  suffix?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-4 transition-all ${highlight ? "stat-card-highlight" : "stat-card"}`}
    >
      <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </p>
      <p
        className={`mt-1.5 text-xl font-bold tabular-nums ${highlight ? "text-brand-purple dark:text-brand-purple-lighter" : "text-foreground dark:text-primary-foreground"}`}
      >
        {countValue !== undefined ? (
          <CountUp value={countValue} decimals={decimals} suffix={suffix} />
        ) : (
          value
        )}
      </p>
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  /** Accessible name: the switch had none, so it read as an unnamed switch. */
  label: string;
}) {
  return (
    // Plain <button>, not shadcn's <Button variant="ghost">, whose hover
    // state gets "stuck" on touch devices after a tap until the next tap
    // elsewhere, masking the checked-state color change.
    <button
      type="button"
      role="switch"
      onClick={() => onChange(!checked)}
      className={
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border-0 p-0 transition-colors " +
        (checked ? "bg-accent-green" : "bg-muted")
      }
      aria-checked={checked}
      aria-label={label}
    >
      <span
        className={
          "inline-block h-4 w-4 translate-x-0.5 rounded-full bg-card shadow transition-transform dark:bg-card " +
          (checked ? "translate-x-4" : "")
        }
      />
    </button>
  );
}

/** Number input that keeps a blank field blank instead of showing 0. */
function DimInput({
  label,
  value,
  onChange,
  step = "0.01",
}: {
  label: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  step?: string;
}) {
  return (
    <input
      type="number"
      min={0}
      step={step}
      value={value ?? ""}
      onChange={(e) =>
        onChange(e.target.value === "" ? undefined : Number(e.target.value))
      }
      className="input-field"
      placeholder="0"
      aria-label={label}
    />
  );
}

/**
 * Fence-only details: gate size and finish, other opening size, pillars and
 * the top of the wall. Every size is asked for, never assumed: gates and
 * pillars vary too much between jobs and markets for a default to be safe.
 */
function FenceRunExtras({
  run,
  unitLabel,
  onUpdate,
}: {
  run: SurfaceRunRow;
  unitLabel: string;
  onUpdate: (patch: Partial<SurfaceRunRow>) => void;
}) {
  const gates = Math.round(Number(run.doors) || 0);
  const openings = Math.round(Number(run.windows) || 0);
  return (
    <div className="mt-3 space-y-3">
      {gates > 0 && (
        <fieldset
          className="rounded-lg border border-border/70 p-3"
          data-testid="gate-details"
        >
          <legend className="px-1 text-xs font-semibold text-foreground">
            {gates === 1 ? "Gate" : `Gates (each of the ${gates})`}
          </legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Field label="Gate width" suffix={unitLabel} hint="whole gate">
              <DimInput
                label="Gate width"
                value={run.gateWidth}
                onChange={(v) => onUpdate({ gateWidth: v })}
              />
            </Field>
            <Field label="Gate height" suffix={unitLabel}>
              <DimInput
                label="Gate height"
                value={run.gateHeight}
                onChange={(v) => onUpdate({ gateHeight: v })}
              />
            </Field>
            <Field label="Gate style">
              <select
                value={run.gateStyle ?? "solid"}
                onChange={(e) =>
                  onUpdate({
                    gateStyle: e.target.value === "open" ? "open" : "solid",
                  })
                }
                className="input-field"
                aria-label="Gate style"
              >
                <option value="solid">Solid sheet</option>
                <option value="open">Open bars or grille</option>
              </select>
            </Field>
            {run.gateStyle === "open" && (
              <Field label="Metal share" suffix="%" hint="of the gate outline">
                <DimInput
                  label="Metal share"
                  step="1"
                  value={run.gateMetalPercent}
                  onChange={(v) => onUpdate({ gateMetalPercent: v })}
                />
              </Field>
            )}
            <Field label="Gate paint">
              <select
                value={run.gatePaint ?? "same"}
                onChange={(e) =>
                  onUpdate({
                    gatePaint:
                      e.target.value === "separate" ? "separate" : "same",
                  })
                }
                className="input-field"
                aria-label="Gate paint"
              >
                <option value="same">This paint</option>
                <option value="separate">Separate metal paint</option>
              </select>
            </Field>
          </div>
          <label className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={!!run.gateInLength}
              onChange={(e) => onUpdate({ gateInLength: e.target.checked })}
            />
            <span>
              The gate sits inside the length entered above, so take its gap off
              the fence. Leave unticked when partitions are measured between
              pillars and the gate is separate.
            </span>
          </label>
        </fieldset>
      )}

      {openings > 0 && (
        <fieldset className="rounded-lg border border-border/70 p-3">
          <legend className="px-1 text-xs font-semibold text-foreground">
            Each other opening
          </legend>
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <Field label="Opening width" suffix={unitLabel}>
              <DimInput
                label="Opening width"
                value={run.openingWidth}
                onChange={(v) => onUpdate({ openingWidth: v })}
              />
            </Field>
            <Field label="Opening height" suffix={unitLabel}>
              <DimInput
                label="Opening height"
                value={run.openingHeight}
                onChange={(v) => onUpdate({ openingHeight: v })}
              />
            </Field>
          </div>
        </fieldset>
      )}

      <details
        className="rounded-lg border border-border/70 p-3"
        open={(run.pillars ?? 0) > 0 || !!run.paintTop}
      >
        <summary className="cursor-pointer text-xs font-semibold text-foreground">
          Pillars and top of wall (optional)
        </summary>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Pillars" hint="usually partitions + 1">
            <DimInput
              label="Pillars"
              step="1"
              value={run.pillars}
              onChange={(v) =>
                onUpdate({
                  pillars: v === undefined ? undefined : Math.round(v),
                })
              }
            />
          </Field>
          <Field label="Pillar width" suffix={unitLabel} hint="one face">
            <DimInput
              label="Pillar width"
              value={run.pillarSize}
              onChange={(v) => onUpdate({ pillarSize: v })}
            />
          </Field>
          <Field label="Pillar height" suffix={unitLabel} hint="blank = fence">
            <DimInput
              label="Pillar height"
              value={run.pillarHeight}
              onChange={(v) => onUpdate({ pillarHeight: v })}
            />
          </Field>
          <Field label="Wall thickness" suffix={unitLabel}>
            <DimInput
              label="Wall thickness"
              value={run.wallThickness}
              onChange={(v) => onUpdate({ wallThickness: v })}
            />
          </Field>
        </div>
        <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={!!run.paintTop}
            onChange={(e) => onUpdate({ paintTop: e.target.checked })}
          />
          Paint the top of the wall and pillars too
        </label>
      </details>
    </div>
  );
}

/** Fence result: what the painted area is made of, and any gate left out. */
function FenceBreakdownLine({
  breakdown: b,
  area,
}: {
  breakdown: FenceBreakdown;
  area: (m2: number) => string;
}) {
  const parts = [`Fence panels: ${area(b.panelArea)}`];
  if (b.pillarArea > 0) parts.push(`Pillars: ${area(b.pillarArea)}`);
  if (b.topArea > 0) parts.push(`Top of wall: ${area(b.topArea)}`);
  if (b.gateArea > 0) parts.push(`Gates: ${area(b.gateArea)}`);
  if (b.gateGapArea > 0) parts.push(`Gate gap: −${area(b.gateGapArea)}`);
  if (b.openingArea > 0) parts.push(`Openings: −${area(b.openingArea)}`);
  return (
    <span data-testid="fence-breakdown">
      {parts.join(" · ")}
      {b.separateGateArea > 0 && (
        <>
          <br />
          <span className="text-amber-700 dark:text-amber-400">
            Gates {area(b.separateGateArea)} (both sides) are not in these
            buckets: buy a metal paint for them separately.
          </span>
        </>
      )}
    </span>
  );
}

function formatRunArea(n: number): string {
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

/**
 * Live working for one exterior/fence row: partitions × length × height ×
 * faces = painted area. Shown before Calculate so a missing partition size
 * or a one-sided fence is visible instead of silently under-quoted.
 */
function RunAreaSummary({
  run,
  mode,
  unitLabel,
  isFence,
}: {
  run: SurfaceRunRow;
  mode: CalculatorInput["projectType"];
  unitLabel: string;
  isFence: boolean;
}) {
  const a = surfaceRunArea(run, mode);
  if (a.faceArea <= 0 && a.gateArea <= 0 && a.separateGateArea <= 0) {
    return (
      <p className="mt-3 text-xs text-muted-foreground">
        {isFence
          ? "Enter the length and height of one partition to see the painted area."
          : "Enter a length and height to see the painted area."}
      </p>
    );
  }
  const copyWord = isFence
    ? a.copies === 1
      ? "partition"
      : "partitions"
    : a.copies === 1
      ? "run"
      : "runs";
  const extras: string[] = [];
  if (a.pillarArea > 0)
    extras.push(`+ ${formatRunArea(a.pillarArea)} ${unitLabel}² pillars`);
  if (a.topArea > 0)
    extras.push(`+ ${formatRunArea(a.topArea)} ${unitLabel}² top of wall`);
  if (a.gateArea > 0)
    extras.push(
      `+ ${formatRunArea(a.gateArea)} ${unitLabel}² gate${Math.round(run.doors) === 1 ? "" : "s"} (both sides)`,
    );
  if (a.gateGapArea > 0)
    extras.push(`− ${formatRunArea(a.gateGapArea)} ${unitLabel}² gate gap`);
  if (a.openingArea > 0)
    extras.push(`− ${formatRunArea(a.openingArea)} ${unitLabel}² openings`);
  return (
    <div className="mt-3 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
      {a.faceArea > 0 && (
        <p data-testid="run-area-summary">
          {a.copies} {copyWord} × {formatRunArea(Number(run.length))}{" "}
          {unitLabel} × {formatRunArea(Number(run.height))} {unitLabel} ×{" "}
          {a.faces} {a.faces === 1 ? "face" : "faces"} ={" "}
          <span className="font-semibold text-foreground">
            {formatRunArea(a.grossArea)} {unitLabel}²
          </span>{" "}
          painted area
          {isFence && a.copies > 1
            ? ` (${formatRunArea(a.totalLength)} ${unitLabel} of fence line)`
            : ""}
        </p>
      )}
      {extras.length > 0 && (
        <p className="mt-1" data-testid="run-net-summary">
          {extras.join(" ")} ={" "}
          <span className="font-semibold text-foreground">
            {formatRunArea(a.netArea)} {unitLabel}²
          </span>{" "}
          to paint with this paint
        </p>
      )}
      {a.separateGateArea > 0 && (
        <p
          className="mt-1 text-amber-700 dark:text-amber-400"
          data-testid="run-separate-gate"
        >
          Gate: {formatRunArea(a.separateGateArea)} {unitLabel}² (both sides) is
          left out of these buckets. Buy a metal paint (gloss or enamel) for it
          separately.
        </p>
      )}
      {isFence && a.faceArea > 0 && a.faces === 1 && (
        <p className="mt-1 text-amber-700 dark:text-amber-400">
          Only one side of this fence is quoted. Switch to both sides if the
          back face is painted too.
        </p>
      )}
    </div>
  );
}

function Field({
  label,
  suffix,
  hint,
  error,
  help,
  children,
}: {
  label: string;
  suffix?: string;
  hint?: string;
  error?: string;
  help?: GuidanceKey;
  children: ReactNode;
}) {
  const errorId = `${label.toLowerCase().replace(/\s+/g, "-")}-error`;
  const decoratedChildren = isValidElement(children)
    ? cloneElement(children, {
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? errorId : undefined,
      } as Record<string, unknown>)
    : children;
  return (
    <div className="block">
      <label className="block">
        <span className="block text-sm font-semibold text-card-foreground">
          {label}
        </span>
        {hint && (
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {hint}
          </span>
        )}
        <div
          className={classNames(
            "relative mt-1.5",
            error &&
              "[&_.input-field]:border-red-400 [&_.input-field]:focus:border-red-500 [&_.input-field]:focus:ring-red-300/40 dark:[&_.input-field]:border-red-500/60 dark:[&_.input-field]:focus:border-red-400",
          )}
        >
          {decoratedChildren}
          {suffix && (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
              {suffix}
            </span>
          )}
        </div>
        {error && (
          <span
            id={errorId}
            role="alert"
            className="mt-1 flex items-center gap-1 text-xs text-red-600"
          >
            <AlertCircle aria-hidden="true" className="h-3 w-3 shrink-0" />
            {error}
          </span>
        )}
      </label>
      {help ? <FieldHelper guidance={help} /> : null}
    </div>
  );
}
