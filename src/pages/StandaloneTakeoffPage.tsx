import { methodologyText } from "@/lib/calculatorMethodology";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import { resolveWallMethodology } from "@/lib/engineering/wall-methodology";
import { getConstructionTypology } from "@/lib/estimation/construction-typologies";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useMarket } from "@/lib/international/market-context";
import { resolveMarketRoomUnit } from "@/lib/international/room-unit-defaults";
import Container from "@/components/ui/Container";
import AdSlot from "@/components/ui/AdSlot";
import AnimatedBuildSequence from "@/components/tools/AnimatedBuildSequence";
import {
  MASONRY_COURSE_SEQUENCE,
  PAVING_LAYERS,
  PAVING_SEQUENCE,
} from "@/lib/estimation/build-sequence";
import { buildSequenceHowTo } from "@/lib/build-sequence-seo";
import { Button } from "@/components/ui/shadcn/button";
import {
  AlertTriangle,
  BrickWall,
  CheckCircle2,
  Download,
  Ruler,
  RotateCcw,
} from "lucide-react";
import { printQuote, type QuoteOptions } from "@/lib/estimation/quote-export";
import { useEngineAccess } from "@/lib/use-engine-access";
import { getRuleValue, useCalcRules } from "@/lib/use-calc-defaults";
import { EnginePreviewLock } from "@/components/premium/EnginePreviewLock";
import { QuoteShareButton } from "@/components/calculators/QuoteShareButton";
import {
  buildSummaryRows,
  humaniseResultKey,
} from "@/lib/estimation/takeoff-rows";
import {
  sandPurchaseLabel,
  sandRowOverrides,
  sandVolumeLabel,
} from "@/lib/materials/sand-units";
import { useLanguage } from "@/lib/i18n";
import {
  calculateMasonryTakeoff,
  defaultLeafCountFor,
  resolveMarketMasonryConfig,
  wallThicknessForLeaves,
  type MasonryCalculationResult,
} from "@/lib/estimation/masonry-standalone-engine";
import {
  drywallTakeoffFromSchedule,
  masonryTakeoffFromSchedule,
  plasteringTakeoffFromSchedule,
} from "@/lib/estimation/building-schedule-takeoff";
import { useBuildingSize } from "@/lib/measurement/building-size-context";
import { BuildingTemplateSelector } from "@/components/measurement/BuildingTemplateSelector";
import {
  createAppliedBuildingFromPreset,
  physicalWallRunM,
} from "@/lib/measurement/building-schedule";
import ToolShell from "@/components/tools/ToolShell";
import {
  BuildingSchedulePanel,
  type AppliedBuilding,
} from "@/components/measurement/BuildingSchedulePanel";
import {
  calculatePlasteringTakeoff,
  type PlasteringCalculationResult,
} from "@/lib/estimation/plastering-standalone-engine";
import {
  calculateDrywallTakeoff,
  type DrywallCalculationResult,
} from "@/lib/estimation/drywall-standalone-engine";
import {
  calculatePavingTakeoff,
  type PavingCalculationResult,
} from "@/lib/estimation/paving-standalone-engine";
import {
  calculateDrainageTakeoff,
  type DrainageCalculationResult,
} from "@/lib/estimation/drainage-standalone-engine";
import {
  calculateTemporaryWorksTakeoff,
  type TemporaryWorksResult,
} from "@/lib/estimation/temporary-works-standalone-engine";
import {
  calculateInsulationTakeoff,
  type InsulationResult,
} from "@/lib/estimation/insulation-standalone-engine";
import {
  calculateDemolitionTakeoff,
  type DemolitionResult,
} from "@/lib/estimation/demolition-standalone-engine";
import {
  calculateSepticSizing,
  type SepticSizingResult,
} from "@/lib/estimation/septic-sizing-engine";
import { useAreaUnit, useMarketAreaUnit } from "@/lib/use-length-unit";
import DrywallMaterialsTable from "@/components/tools/DrywallMaterialsTable";
import OpeningsEditor, {
  rowsDeductionM2,
  type OpeningRow,
} from "@/components/estimators/OpeningsEditor";

type Engine =
  | "masonry"
  | "plastering"
  | "drywall"
  | "paving"
  | "drainage"
  | "temporary-works"
  | "insulation"
  | "demolition"
  | "septic";

type Result =
  | MasonryCalculationResult
  | PlasteringCalculationResult
  | DrywallCalculationResult
  | PavingCalculationResult
  | DrainageCalculationResult
  | TemporaryWorksResult
  | InsulationResult
  | DemolitionResult
  | SepticSizingResult;
const RESULT_LABELS: Record<string, string> = {
  unitsPerM2: "Units per m² (per leaf)",
  unitsPerM2Effective: "Units per m² (all leaves)",
  leafCount: "Wall leaves",
  grossWallAreaM2: "Gross wall area (m²)",
  netWallAreaM2: "Net wall area (m²)",
  openingsAreaM2: "Openings deducted (m²)",
  mortarVolumeM3Net: "Mortar volume, net (m³)",
  mortarVolumeM3Gross: "Mortar volume, with waste (m³)",
  cementBagsRequired: "Cement bags required",
  cementBagWeightKg: "Cement bag weight (kg)",
  sandVolumeM3: "Sand volume (m³)",
  sandWeightTonnes: "Sand weight (t)",
  jointingSandKg: "Jointing sand (kg)",
  inPlaceVolumeM3: "Debris in place (m³)",
  looseDebrisVolumeM3: "Debris loose (m³)",
  estimatedSkipLoads: "Skip loads",
  estimatedMassTonnes: "Debris mass (t)",
  formContactAreaM2: "Formwork contact area (m²)",
  grossFormworkSheetAreaM2: "Formwork with cutting allowance (m²)",
  reusableFormworkSheetEquivalentM2: "Formwork after reuse (m²)",
  formworkSheets: "Formwork sheets to buy",
  scaffoldStandards: "Scaffold standards (two rows)",
  scaffoldLedgers: "Scaffold ledgers",
  scaffoldTransoms: "Scaffold transoms",
  scaffoldDeckAreaM2: "Scaffold deck area (m²)",
  scaffoldGuardrailLengthM: "Scaffold guardrail (m)",
  areaM2: "Paved area (m²)",
  paversRequired: "Pavers required",
  beddingSandVolumeM3: "Bedding sand, loose (m³)",
  beddingSandTonnes: "Bedding sand (t)",
  looseSubbaseVolumeM3: "Sub-base, loose (m³)",
  compactedSubbaseVolumeM3: "Sub-base, compacted (m³)",
  subbaseTonnes: "Sub-base (t)",
  edgeUnits: "Edge units",
  paverWastePercent: "Paver cutting allowance (%)",
  waterLiters: "Water (L)",
};

const ENGINES: { id: Engine; label: string; subtitle: string }[] = [
  { id: "masonry", label: "Masonry", subtitle: "Brick and blockwork" },
  {
    id: "plastering",
    label: "Plastering",
    subtitle: "Render and finish coats",
  },
  { id: "drywall", label: "Drywall", subtitle: "Partitions and boards" },
  { id: "paving", label: "Paving", subtitle: "Pavers and sub-base" },
  { id: "drainage", label: "Drainage", subtitle: "Gravity run quantities" },
  {
    id: "septic",
    label: "Septic & soakaway",
    subtitle: "User-specified design inputs",
  },
  {
    id: "temporary-works",
    label: "Temporary works",
    subtitle: "Formwork and scaffold quantities",
  },
  {
    id: "insulation",
    label: "Insulation",
    subtitle: "Board, batt and roll quantities",
  },
  {
    id: "demolition",
    label: "Demolition",
    subtitle: "Debris and skip quantities",
  },
];
const INPUT_CLASS =
  "mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";

/** The figures the page opens on, and the ones Start over returns to. */
const OPENING_VALUES: Record<string, string> = {
  length: "10",
  height: "3",
  count: "1",
  waste: "5",
  leaves: "",
  area: "100",
  thickness: "12",
  // Insulation keeps its own thickness and layer count: "thickness" is the
  // 12 mm plaster coat, and sharing it opened insulation at 12 mm.
  insulationThickness: "100",
  layers: "1",
  paverLength: "200",
  paverWidth: "100",
  beddingDepth: "30",
  // Drainage keeps its own bedding fields: "beddingDepth" and "waste" are the
  // paving page's 30 mm sand bed and 5% cutting allowance, and sharing them
  // let the drainage page hold 30 mm while its engine used 100 mm.
  pipeBeddingDepth: "100",
  pipeBeddingWaste: "10",
  subbaseDepth: "150",
  spacing: "600",
  runLength: "20",
  diameter: "110",
  fall: "10",
  trenchWidth: "0.45",
  trenchDepth: "0.75",
  elementLength: "10",
  elementWidth: "8",
  elementDepth: "0.2",
  scaffoldLength: "12",
  scaffoldHeight: "6",
  // Formwork keeps its own allowance: "waste" is the masonry and paving
  // cutting allowance, and the admin formwork default used to land there
  // while the formwork takeoff ignored it and always used 10 %.
  formworkWaste: "10",
  formworkReuseCycles: "1",
  occupants: "4",
  dailyFlow: "120",
  retentionDays: "2",
  storageDays: "0",
  freeboard: "20",
  soilLoading: "",
  soakawayDepth: "2",
  packCoverage: "5",
  bulking: "1.35",
  skipCapacity: "6",
};

export default function StandaloneTakeoffPage({
  initialEngine = "masonry",
}: {
  initialEngine?: Engine;
}) {
  const resetInputs = () => {
    setResult(null);
    setError("");
    setBuilding(null);
    setBuildingNotes([]);
    setPlasterFaces(2);
    setBridgeProvenance("");
    // Start over is a new job: the typed figures, openings and board/surface
    // choices go back to the opening values (admin defaults re-apply below),
    // instead of silently carrying into the next takeoff.
    editedTakeoffFields.current.clear();
    setValues({ ...OPENING_VALUES });
    setManualOpenings([]);
    setBoardSides(2);
    setBoardLayers(1);
    setInsulationSurface("wall");
    setUnitId("");
    setResetCount((count) => count + 1);
  };
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const engineAccess = useEngineAccess(pathname);
  const { market, availableMarkets } = useMarket();
  const [searchParams] = useSearchParams();
  const [bridgeProvenance, setBridgeProvenance] = useState("");
  const [engine, setEngine] = useState<Engine>(initialEngine);
  const [marketCode, setMarketCode] = useState(market.marketCode);
  // Imperial markets measure walls in feet, so the wall fields and the engine
  // have to agree on the unit. The engine converts; the label states the unit.
  const wallLengthUnit: "m" | "ft" =
    resolveMarketRoomUnit({ ...market, marketCode }, "meters") === "feet"
      ? "ft"
      : "m";
  // Areas are typed in the market's unit and converted once, like the walls.
  const areaUnit = useAreaUnit(useMarketAreaUnit());
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  // The building sized in the shared bar is the default here, so a user who has
  // already described the house does not retype it for masonry or plastering.
  const sharedBuilding = useBuildingSize();
  const [building, setBuilding] = useState<AppliedBuilding | null>(
    () => sharedBuilding.building,
  );
  const applyBuilding = useCallback(
    (applied: AppliedBuilding | null) => {
      setBuilding(applied);
      sharedBuilding.setBuilding(applied);
    },
    [sharedBuilding],
  );
  const [plasterFaces, setPlasterFaces] = useState<1 | 2>(2);
  /**
   * Manual-mode openings. The engine already accepts them; the page simply
   * never passed them, so a wall with a door was measured solid.
   */
  const [manualOpenings, setManualOpenings] = useState<OpeningRow[]>([]);
  /** Drywall: a one-sided lining is a real job, not a mistake. */
  const [boardSides, setBoardSides] = useState<1 | 2>(2);
  const [boardLayers, setBoardLayers] = useState<1 | 2>(1);
  /** Insulation: a wall deducts its openings, a roof or floor has none. */
  const [insulationSurface, setInsulationSurface] = useState<
    "wall" | "roof" | "floor"
  >("wall");
  const [buildingNotes, setBuildingNotes] = useState<string[]>([]);
  const [values, setValues] = useState<Record<string, string>>(
    () => ({ ...OPENING_VALUES }),
  );
  // The shared takeoff page reads the same admin rules configured in
  // Admin → Estimation Config. Rules only seed untouched form defaults; they
  // never overwrite values the user has edited.
  const calcRuleType =
    engine === "temporary-works" ? "temporary_works" : engine;
  const {
    rules: takeoffRules,
    loading: takeoffRulesLoading,
    loadedCalculatorType,
  } = useCalcRules(calcRuleType);
  const editedTakeoffFields = useRef(new Set<string>());
  const [resetCount, setResetCount] = useState(0);
  useEffect(() => {
    if (takeoffRulesLoading || loadedCalculatorType !== calcRuleType) return;
    const mappings =
      engine === "drywall"
        ? [
            {
              rules: takeoffRules,
              field: "spacing",
              key: "default_stud_spacing_mm",
              fallback: 600,
              min: 100,
              max: 2000,
            },
            {
              rules: takeoffRules,
              field: "waste",
              key: "default_waste_margin_pct",
              fallback: 5,
              min: 0,
              max: 50,
            },
          ]
        : engine === "paving"
          ? [
              {
                rules: takeoffRules,
                field: "paverLength",
                key: "default_paver_length_mm",
                fallback: 200,
                min: 50,
                max: 2000,
              },
              {
                rules: takeoffRules,
                field: "paverWidth",
                key: "default_paver_width_mm",
                fallback: 100,
                min: 50,
                max: 2000,
              },
              {
                rules: takeoffRules,
                field: "waste",
                key: "default_waste_margin_pct",
                fallback: 5,
                min: 0,
                max: 50,
              },
              {
                rules: takeoffRules,
                field: "beddingDepth",
                key: "default_bedding_depth_mm",
                fallback: 30,
                min: 0,
                max: 500,
              },
              {
                rules: takeoffRules,
                field: "subbaseDepth",
                key: "default_subbase_depth_mm",
                fallback: 150,
                min: 0,
                max: 1000,
              },
            ]
          : engine === "septic"
            ? [
                {
                  rules: takeoffRules,
                  field: "dailyFlow",
                  key: "default_design_flow_litres_per_person_per_day",
                  fallback: 120,
                  min: 1,
                  max: 2000,
                },
                {
                  rules: takeoffRules,
                  field: "retentionDays",
                  key: "default_retention_days",
                  fallback: 2,
                  min: 0,
                  max: 30,
                },
                {
                  rules: takeoffRules,
                  field: "storageDays",
                  key: "default_storage_days",
                  fallback: 0,
                  min: 0,
                  max: 30,
                },
                {
                  rules: takeoffRules,
                  field: "freeboard",
                  key: "default_freeboard_percent",
                  fallback: 20,
                  min: 0,
                  max: 100,
                },
                {
                  rules: takeoffRules,
                  field: "soakawayDepth",
                  key: "default_soakaway_depth_m",
                  fallback: 2,
                  min: 0.1,
                  max: 20,
                },
              ]
            : engine === "drainage"
              ? [
                  {
                    rules: takeoffRules,
                    field: "diameter",
                    key: "default_pipe_diameter_mm",
                    fallback: 110,
                    min: 50,
                    max: 1000,
                  },
                  {
                    rules: takeoffRules,
                    field: "fall",
                    key: "default_fall_mm_per_m",
                    fallback: 10,
                    min: 1,
                    max: 100,
                  },
                  {
                    rules: takeoffRules,
                    field: "trenchWidth",
                    key: "default_trench_width_m",
                    fallback: 0.45,
                    min: 0.1,
                    max: 5,
                  },
                  {
                    rules: takeoffRules,
                    field: "trenchDepth",
                    key: "default_trench_depth_m",
                    fallback: 0.75,
                    min: 0.1,
                    max: 10,
                  },
                  {
                    rules: takeoffRules,
                    field: "pipeBeddingDepth",
                    key: "default_bedding_depth_mm",
                    fallback: 100,
                    min: 0,
                    max: 500,
                  },
                  {
                    rules: takeoffRules,
                    field: "pipeBeddingWaste",
                    key: "default_waste_margin_pct",
                    fallback: 10,
                    min: 0,
                    max: 50,
                  },
                ]
              : engine === "temporary-works"
                ? [
                    {
                      rules: takeoffRules,
                      field: "elementLength",
                      key: "default_element_length_m",
                      fallback: 10,
                      min: 0.5,
                      max: 100,
                    },
                    {
                      rules: takeoffRules,
                      field: "elementWidth",
                      key: "default_element_width_m",
                      fallback: 8,
                      min: 0.5,
                      max: 100,
                    },
                    {
                      rules: takeoffRules,
                      field: "elementDepth",
                      key: "default_element_depth_m",
                      fallback: 0.2,
                      min: 0.05,
                      max: 5,
                    },
                    {
                      rules: takeoffRules,
                      field: "scaffoldLength",
                      key: "default_scaffold_length_m",
                      fallback: 12,
                      min: 1,
                      max: 200,
                    },
                    {
                      rules: takeoffRules,
                      field: "scaffoldHeight",
                      key: "default_scaffold_height_m",
                      fallback: 6,
                      min: 1,
                      max: 100,
                    },
                    {
                      rules: takeoffRules,
                      field: "formworkWaste",
                      key: "default_formwork_waste_pct",
                      fallback: 10,
                      min: 0,
                      max: 50,
                    },
                    {
                      rules: takeoffRules,
                      field: "formworkReuseCycles",
                      key: "default_formwork_reuse_cycles",
                      fallback: 1,
                      min: 1,
                      max: 50,
                    },
                  ]
                : engine === "insulation"
                  ? [
                      {
                        rules: takeoffRules,
                        field: "insulationThickness",
                        key: "default_thickness_mm",
                        fallback: 100,
                        min: 10,
                        max: 500,
                      },
                      {
                        rules: takeoffRules,
                        field: "layers",
                        key: "default_layers",
                        fallback: 1,
                        min: 1,
                        max: 10,
                      },
                      {
                        rules: takeoffRules,
                        field: "packCoverage",
                        key: "default_pack_coverage_m2",
                        fallback: 5,
                        min: 0.1,
                        max: 100,
                      },
                      {
                        rules: takeoffRules,
                        field: "waste",
                        key: "default_waste_margin_pct",
                        fallback: 5,
                        min: 0,
                        max: 50,
                      },
                    ]
                  : engine === "demolition"
                    ? [
                        {
                          rules: takeoffRules,
                          field: "bulking",
                          key: "default_bulking_factor",
                          fallback: 1.35,
                          min: 1.0,
                          max: 3.0,
                        },
                        {
                          rules: takeoffRules,
                          field: "skipCapacity",
                          key: "default_skip_capacity_m3",
                          fallback: 6,
                          min: 1,
                          max: 50,
                        },
                      ]
                    : [];
    setValues((current) => {
      let changed = false;
      const next = { ...current };
      for (const item of mappings) {
        const configured = item.rules[item.key];
        if (!configured || editedTakeoffFields.current.has(item.field))
          continue;
        const value = getRuleValue(configured, item.fallback);
        if (!Number.isFinite(value) || value < item.min || value > item.max)
          continue;
        if (Number(current[item.field]) !== value) {
          next[item.field] = String(value);
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }, [
    calcRuleType,
    engine,
    takeoffRules,
    takeoffRulesLoading,
    loadedCalculatorType,
    resetCount,
  ]);
  const activeDefaultRules =
    takeoffRulesLoading || loadedCalculatorType !== calcRuleType
      ? []
      : engine === "drywall"
        ? ["default_stud_spacing_mm", "default_waste_margin_pct"].filter(
            (key) => takeoffRules[key],
          )
        : engine === "paving"
          ? [
              "default_paver_length_mm",
              "default_paver_width_mm",
              "default_waste_margin_pct",
              "default_bedding_depth_mm",
              "default_subbase_depth_mm",
            ].filter((key) => takeoffRules[key])
          : engine === "septic"
            ? [
                "default_design_flow_litres_per_person_per_day",
                "default_retention_days",
                "default_storage_days",
                "default_freeboard_percent",
                "default_soakaway_depth_m",
              ].filter((key) => takeoffRules[key])
            : engine === "drainage"
              ? [
                  "default_pipe_diameter_mm",
                  "default_fall_mm_per_m",
                  "default_trench_width_m",
                  "default_trench_depth_m",
                  "default_bedding_depth_mm",
                  "default_waste_margin_pct",
                ].filter((key) => takeoffRules[key])
              : engine === "temporary-works"
                ? [
                    "default_element_length_m",
                    "default_element_width_m",
                    "default_element_depth_m",
                    "default_scaffold_length_m",
                    "default_scaffold_height_m",
                    "default_formwork_waste_pct",
                    "default_formwork_reuse_cycles",
                  ].filter((key) => takeoffRules[key])
                : engine === "insulation"
                  ? [
                      "default_thickness_mm",
                      "default_layers",
                      "default_pack_coverage_m2",
                      "default_waste_margin_pct",
                    ].filter((key) => takeoffRules[key])
                  : engine === "demolition"
                    ? [
                        "default_bulking_factor",
                        "default_skip_capacity_m3",
                        "default_loading_efficiency_pct",
                      ].filter((key) => takeoffRules[key])
                    : [];
  const masonryConfig = useMemo(
    () => resolveMarketMasonryConfig(marketCode),
    [marketCode],
  );
  const wallMethodology = useMemo(
    () => resolveWallMethodology(marketCode),
    [marketCode],
  );
  const typology = useMemo(
    () => getConstructionTypology(marketCode),
    [marketCode],
  );
  const [unitId, setUnitId] = useState("");
  const activeMasonryUnit =
    masonryConfig.availableUnits.find(
      (unit) => unit.id === (unitId || masonryConfig.defaultUnit.id),
    ) ?? masonryConfig.defaultUnit;
  // Blank means "use the market's normal build-up": China and the UK default to
  // two leaves, everywhere else to one.
  const selectedLeaves = Math.max(
    1,
    Math.round(Number(values.leaves) || defaultLeafCountFor(marketCode)),
  );

  useEffect(() => {
    if (searchParams.get("source") !== "blueprint-takeoff") return;
    const marketParam = searchParams.get("market");
    if (
      marketParam &&
      availableMarkets.some((entry) => entry.country_code === marketParam)
    )
      setMarketCode(marketParam);
    const allowedKeys = ["length", "area", "runLength", "elementLength"];
    const targetKey = allowedKeys.find((key) => searchParams.has(key));
    const raw = targetKey ? searchParams.get(targetKey) : null;
    const measured = raw === null ? NaN : Number(raw);
    if (!targetKey || !Number.isFinite(measured) || measured <= 0) return;
    setValues((current) => ({ ...current, [targetKey]: String(measured) }));
    const plan = searchParams.get("plan") || "Unnamed plan";
    const page = searchParams.get("page") || "?";
    const mark = searchParams.get("label") || "Measurement";
    setBridgeProvenance(
      `${mark} from ${plan}, page ${page}. Imported quantity: ${measured} ${searchParams.get("unit") || "units"}. Verify before calculation.`,
    );
  }, [searchParams, availableMarkets]);
  const title =
    ENGINES.find((item) => item.id === engine)?.label ?? "Construction takeoff";
  const currentPath = `/${engine === "septic" ? "septic-sizing" : engine}-calculator`;

  useEffect(() => {
    setEngine(initialEngine);
    setResult(null);
    setError("");
  }, [initialEngine]);

  const howToMarkup =
    engine === "masonry"
      ? buildSequenceHowTo({
          name: "Build a sandcrete block wall",
          description:
            "Set out, build off a level foundation, bed each course on a full mortar joint, stagger the courses, form openings, then cure.",
          steps: MASONRY_COURSE_SEQUENCE,
          path: currentPath,
          totalTime: "P3D",
          supply: ["Sandcrete blocks", "Cement and sharp sand for mortar"],
          tool: ["Spirit level", "String line", "Bricklayer's trowel"],
        })
      : engine === "paving"
        ? buildSequenceHowTo({
            name: "Lay block paving",
            description:
              "Compact the subgrade, lay and compact the sub-base, screed the bedding sand, lay the pavers, then brush in jointing sand.",
            steps: PAVING_SEQUENCE,
            path: currentPath,
            totalTime: "P2D",
            supply: [
              "Pavers",
              "Sub-base material",
              "Bedding and jointing sand",
            ],
            tool: [
              "Plate compactor",
              "Rubber mallet",
              "String line",
              "Screed rail",
            ],
          })
        : undefined;
  const number = (key: string, fallback = 0) =>
    Number.isFinite(Number(values[key])) ? Number(values[key]) : fallback;
  /** A wall field typed in the visitor's unit, returned in metres. */
  const lengthM = (key: string, fallback = 0) =>
    wallLengthUnit === "ft"
      ? number(key, fallback) * 0.3048
      : number(key, fallback);
  /** An area field typed in the visitor's unit, returned in square metres. */
  const areaM2 = (key: string, fallback = 0) =>
    areaUnit.toSqm(number(key, fallback));
  const update = (key: string, value: string) => {
    editedTakeoffFields.current.add(key);
    setValues((old) => ({ ...old, [key]: value }));
  };
  const field = (
    key: string,
    label: string,
    unit = "m",
    min = 0,
    optional = false,
  ) => (
    <label className="block text-sm font-medium text-foreground" key={key}>
      {label}
      <span className="ml-1 text-muted-foreground">({unit})</span>
      <input
        className={INPUT_CLASS}
        type="number"
        min={min}
        step="any"
        value={values[key] ?? ""}
        onChange={(event) => update(key, event.target.value)}
        required={!optional}
      />
    </label>
  );
  const select = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    choices: { value: string; label: string }[],
  ) => (
    <label className="block text-sm font-medium text-foreground">
      {label}
      <select
        className={INPUT_CLASS}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {choices.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </select>
    </label>
  );
  const runCalculation = (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      let next: Result;
      setBuildingNotes([]);
      if (engine === "masonry") {
        if (building) {
          const measured = masonryTakeoffFromSchedule(
            building.schedule,
            {
              marketCode,
              selectedUnitId: unitId || undefined,
              wastePercent: number("waste", 5),
              leafCount: selectedLeaves,
              lengthUnit: wallLengthUnit,
            },
            // A partition is laid once, not once for each room it divides.
            { physicalWallRunM: physicalWallRunM(building) },
          );
          next = measured.result;
          // Trace the total back to the rooms, and quote the openings the engine
          // actually deducted rather than the schedule's opening area, so the
          // note cannot claim a deduction the arithmetic did not make.
          setBuildingNotes([
            `Measured from ${building.label}: ${building.schedule.rooms.length} room${
              building.schedule.rooms.length === 1 ? "" : "s"
            }, ${building.totals.wallRunM.toFixed(2)} m of room walls, ${measured.result.openingsAreaM2.toFixed(2)} m² of openings deducted.`,
            ...measured.notes,
          ]);
        } else {
          next = calculateMasonryTakeoff({
            marketCode,
            wallLengthM: lengthM("length"),
            wallHeightM: lengthM("height"),
            wallCount: number("count", 1),
            selectedUnitId: unitId || undefined,
            wastePercent: number("waste", 5),
            leafCount: selectedLeaves,
            // The engine reads opening sizes in the wall's entry unit.
            openings:
              manualOpenings.length > 0
                ? manualOpenings.map((row, index) => ({
                    id: row.id,
                    description: row.label || `Opening ${index + 1}`,
                    widthM:
                      wallLengthUnit === "ft"
                        ? row.widthM / 0.3048
                        : row.widthM,
                    heightM:
                      wallLengthUnit === "ft"
                        ? row.heightM / 0.3048
                        : row.heightM,
                    quantity: row.count,
                  }))
                : undefined,
          });
        }
      } else if (engine === "plastering") {
        if (building) {
          // One face of a wall in a building schedule is the outside of the
          // building, which is rendered rather than plastered, and render takes a
          // richer mix and a slower rate. Two faces is internal plaster.
          const applicationType =
            plasterFaces === 1 ? "external_render" : "internal_plaster";
          const measured = plasteringTakeoffFromSchedule(
            building.schedule,
            {
              marketCode,
              thicknessMm: number("thickness", 12),
              wastePercent: number("waste", 5),
              applicationType,
            },
            plasterFaces,
          );
          next = measured.result;
          setBuildingNotes([
            `Measured from ${building.label}: ${building.schedule.rooms.length} room${
              building.schedule.rooms.length === 1 ? "" : "s"
            }, ${building.totals.wallRunM.toFixed(2)} m of wall run, ${measured.measuredAreaM2.toFixed(2)} m² after openings, across ${plasterFaces} face${plasterFaces === 1 ? "" : "s"} priced as ${plasterFaces === 1 ? "an external render" : "internal plaster"}.`,
          ]);
        } else {
          // Plaster and render is a finishing trade: openings come off with the
          // shared policy, and one face is an external render.
          const grossArea = areaM2("area");
          const deducted = rowsDeductionM2(manualOpenings, "trade");
          next = calculatePlasteringTakeoff({
            marketCode,
            surfaceAreaM2: Math.max(0, grossArea - deducted),
            thicknessMm: number("thickness", 12),
            wastePercent: number("waste", 5),
            applicationType:
              plasterFaces === 1 ? "external_render" : "internal_plaster",
          });
        }
      } else if (engine === "drywall") {
        if (building) {
          const measured = drywallTakeoffFromSchedule(building.schedule, {
            marketCode,
            studSpacingMm: number("spacing", 600),
            wastePercent: number("waste", 10),
            boardSides,
            boardLayers,
          });
          next = measured.result;
          setBuildingNotes([
            `Measured from ${building.label}: ${building.schedule.rooms.length} room${
              building.schedule.rooms.length === 1 ? "" : "s"
            }, ${building.totals.wallRunM.toFixed(2)} m of partition run, ${measured.result.openingsAreaM2.toFixed(2)} m² of openings deducted, ${measured.result.openingStudCount} jamb and header studs added.`,
            ...measured.notes,
          ]);
        } else {
          next = calculateDrywallTakeoff({
            marketCode,
            wallLengthM: lengthM("length"),
            wallHeightM: lengthM("height"),
            wallCount: number("count", 1),
            studSpacingMm: number("spacing", 600),
            wastePercent: number("waste", 10),
            boardSides,
            boardLayers,
            // A door or window in a partition takes board off the face and adds
            // jamb and header studs. Both are the user's input, not a default.
            openings:
              manualOpenings.length > 0
                ? manualOpenings.map((row) => ({
                    id: row.id,
                    widthM: row.widthM,
                    heightM: row.heightM,
                    quantity: row.count,
                  }))
                : undefined,
          });
        }
      } else if (engine === "paving")
        next = calculatePavingTakeoff({
          marketCode,
          areaM2: areaM2("area"),
          paverLengthMm: number("paverLength", 200),
          paverWidthMm: number("paverWidth", 100),
          wastePercent: number("waste", 5),
          beddingDepthMm: number("beddingDepth", 30),
          subbaseDepthMm: number("subbaseDepth", 150),
        });
      else if (engine === "drainage")
        next = calculateDrainageTakeoff({
          marketCode,
          runs: [
            {
              lengthM: number("runLength"),
              pipeDiameterMm: number("diameter", 110),
              fallMmPerM: number("fall", 10),
            },
          ],
          trenchWidthM: number("trenchWidth", 0.45),
          trenchDepthM: number("trenchDepth", 0.75),
          // The bed the page shows is the bed the engine sizes.
          beddingDepthM: number("pipeBeddingDepth", 100) / 1000,
          beddingWastePercent: number("pipeBeddingWaste", 10),
        });
      else if (engine === "insulation") {
        // A wall is insulated between its openings, so they come off the area
        // with the shared finishing policy. A roof or floor has none to deduct.
        const entered = areaM2("area");
        const deducted =
          insulationSurface === "wall"
            ? rowsDeductionM2(manualOpenings, "trade")
            : 0;
        next = calculateInsulationTakeoff({
          marketCode,
          areaM2: Math.max(0, entered - deducted),
          thicknessMm: number("insulationThickness", 100),
          layers: number("layers", 1),
          packCoverageM2: number("packCoverage", 0),
          wastePercent: number("waste", 5),
        });
      } else if (engine === "demolition")
        next = calculateDemolitionTakeoff({
          marketCode,
          items: [
            {
              type: "wall",
              lengthM: number("elementLength"),
              widthM: number("elementWidth"),
              thicknessM: number("elementDepth"),
            },
          ],
          bulkingFactor: number("bulking", 1.35),
          skipCapacityM3: number("skipCapacity", 0),
        });
      else if (engine === "septic")
        next = calculateSepticSizing({
          marketCode,
          occupants: number("occupants"),
          designFlowLitresPerPersonPerDay: number("dailyFlow"),
          retentionDays: number("retentionDays"),
          storageAllowanceDays: number("storageDays"),
          freeboardPercent: number("freeboard"),
          acceptedSoilLoadingRateLitresPerM2PerDay:
            number("soilLoading") || undefined,
          soakawayDepthM: number("soakawayDepth") || undefined,
        });
      else
        next = calculateTemporaryWorksTakeoff({
          marketCode,
          elements: [
            {
              type: "slab",
              lengthM: number("elementLength"),
              widthM: number("elementWidth"),
              depthOrHeightM: number("elementDepth"),
            },
          ],
          formworkWastePercent: number("formworkWaste", 10),
          formworkReuseCycles: number("formworkReuseCycles", 1),
          scaffoldRunLengthM: number("scaffoldLength"),
          scaffoldWorkingHeightM: number("scaffoldHeight"),
        });
      const activeKeys: Record<Engine, string[]> = {
        masonry: ["length", "height", "count", "waste"],
        plastering: ["area", "thickness", "waste"],
        drywall: ["length", "height", "count", "spacing", "waste"],
        paving: [
          "area",
          "paverLength",
          "paverWidth",
          "waste",
          "beddingDepth",
          "subbaseDepth",
        ],
        drainage: [
          "runLength",
          "diameter",
          "fall",
          "trenchWidth",
          "trenchDepth",
          "pipeBeddingDepth",
          "pipeBeddingWaste",
        ],
        septic: [
          "occupants",
          "dailyFlow",
          "retentionDays",
          "storageDays",
          "freeboard",
          "soilLoading",
          "soakawayDepth",
        ],
        "temporary-works": [
          "elementLength",
          "elementWidth",
          "elementDepth",
          "scaffoldLength",
          "scaffoldHeight",
          "formworkWaste",
          "formworkReuseCycles",
        ],
        insulation: [
          "area",
          "insulationThickness",
          "layers",
          "packCoverage",
          "waste",
        ],
        demolition: [
          "elementLength",
          "elementWidth",
          "elementDepth",
          "bulking",
          "skipCapacity",
        ],
      };
      const numericValues = activeKeys[engine]
        .map((key) => values[key])
        .filter((v) => v !== "")
        .map(Number);
      if (numericValues.some((value) => !Number.isFinite(value) || value < 0))
        throw new Error("Enter valid non-negative measurements.");
      const requiredPositive: Partial<Record<Engine, string[]>> = {
        masonry: ["length", "height"],
        plastering: ["area", "thickness"],
        drywall: ["length", "height"],
        paving: [
          "area",
          "paverLength",
          "paverWidth",
          "beddingDepth",
          "subbaseDepth",
        ],
        drainage: ["runLength", "diameter", "trenchWidth", "trenchDepth"],
        septic: ["occupants", "dailyFlow", "retentionDays"],
        insulation: ["area", "insulationThickness", "layers"],
        demolition: ["elementLength", "elementWidth", "elementDepth"],
        "temporary-works": ["elementLength", "elementWidth", "elementDepth"],
      };
      if (requiredPositive[engine]?.some((key) => number(key) <= 0))
        throw new Error(
          "Enter a value greater than zero for the required measurements.",
        );
      setResult(next);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to calculate these quantities.",
      );
    }
  };
  const selectEngine = (id: Engine) => {
    setEngine(id);
    setResult(null);
    setError("");
    const route = id === "septic" ? "septic-sizing" : id;
    navigate(`/${route}-calculator`);
  };
  const rows = result
    ? buildSummaryRows(
        result as unknown as Record<string, unknown>,
        RESULT_LABELS,
        sandRowOverrides(marketCode),
      )
    : [];
  const buildTakeoffQuote = (): QuoteOptions | null => {
    if (!result) return null;
    const record = result as unknown as Record<string, unknown>;
    const skip =
      /packagingEvidence|warnings|notices|assumptions|safetyNotice|steps/i;
    const prettify = humaniseResultKey;
    const lines = Object.entries(record)
      .filter(([key, value]) => {
        if (key === "marketCode" || skip.test(key)) return false;
        const type = typeof value;
        if (type !== "string" && type !== "number" && type !== "boolean")
          return false;
        return value !== "" && value !== null;
      })
      .slice(0, 24)
      .flatMap(([key, value]) => {
        if (/^sand(VolumeM3|_volume_m3|M3)$/.test(key)) {
          const volume = Number(value);
          const purchase = sandPurchaseLabel(volume, marketCode);
          return [
            {
              label: "Sand volume",
              quantity: sandVolumeLabel(volume, marketCode),
            },
            ...(purchase ? [{ label: "Buy sand", quantity: purchase }] : []),
          ];
        }
        if (/^sand(WeightTonnes|_weight_tonnes)$/.test(key)) return [];
        return [{ label: prettify(key), quantity: String(value) }];
      });
    const warnings = [
      ...(Array.isArray(record.warnings) ? (record.warnings as string[]) : []),
      ...(Array.isArray(record.assumptions)
        ? (record.assumptions as string[])
        : []),
      ...(Array.isArray(record.cautions) ? (record.cautions as string[]) : []),
    ].slice(0, 8);
    return {
      title: `${title} takeoff`,
      subtitle: `Market ${marketCode} · ${lines.length} measured quantities`,
      metaRows: [
        ["Tool", title],
        ["Market", marketCode],
      ],
      lines,
      totals: [],
      warnings,
      footer:
        "Quantity takeoff only. Confirm product datasheets, site measurements, local requirements and waste assumptions with the responsible professional.",
    };
  };
  const exportTakeoffPdf = () => {
    if (!engineAccess.canExport) return;
    const quote = buildTakeoffQuote();
    if (!quote) return;
    printQuote(quote, `frelux-${engine}-takeoff.html`);
  };
  return (
    <ToolShell
      route={currentPath}
      structuredData={howToMarkup}
      disclaimerText="Confirm product datasheets, site measurements, local requirements, soil conditions, and waste assumptions with the responsible professional. Drainage, sanitation, and temporary-works quantities are planning takeoffs, not engineered designs."
    >
      <div className="min-h-screen bg-background pb-16">
        <Container className="space-y-6 py-6 sm:py-8">
          <div className="rounded-2xl border border-border bg-card p-2 shadow-sm">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {ENGINES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectEngine(item.id)}
                  aria-current={engine === item.id ? "page" : undefined}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-left text-xs font-medium transition ${engine === item.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
                >
                  <span className="block">{item.label}</span>
                  <span
                    className={`mt-0.5 block text-xs ${engine === item.id ? "text-primary-foreground/80" : "text-muted-foreground"}`}
                  >
                    {item.subtitle}
                  </span>
                </button>
              ))}
            </div>
          </div>
          {bridgeProvenance && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm"
            >
              <strong>{t("Imported measured quantity for review")}</strong>
              <p className="mt-1 text-muted-foreground">{bridgeProvenance}</p>
            </div>
          )}
          {(engine === "masonry" ||
            engine === "plastering" ||
            engine === "drywall") && (
            <div className="mb-6 space-y-3">
              <BuildingTemplateSelector
                label="Building template and design plan"
                unit="meters"
                onSelectPreset={(preset) => {
                  // The template or plan is the building every engine below
                  // measures: blockwork, plastering and drywall all read it.
                  applyBuilding(
                    createAppliedBuildingFromPreset(preset, "meters"),
                  );
                }}
                onClear={() => {
                  setBuilding(null);
                  setBuildingNotes([]);
                }}
              />
              <BuildingSchedulePanel
                marketCode={marketCode}
                onChange={applyBuilding}
                onClear={() => {
                  setBuilding(null);
                  setBuildingNotes([]);
                }}
              />
              {engine === "plastering" && (
                <label className="block max-w-xs text-sm font-medium text-foreground">
                  {t("Faces to plaster")}
                  <select
                    className={INPUT_CLASS}
                    value={String(plasterFaces)}
                    onChange={(event) =>
                      setPlasterFaces(event.target.value === "1" ? 1 : 2)
                    }
                  >
                    <option value="1">
                      {t("One face, an external render")}
                    </option>
                    <option value="2">
                      {t("Both faces, an internal wall")}
                    </option>
                  </select>
                </label>
              )}
              {building && (
                <p role="status" className="text-xs text-muted-foreground">
                  {t("Measuring")} {building.label}: {building.totals.roomCount}{" "}
                  {t("rooms, run")} {building.totals.wallRunM.toFixed(1)} m,{" "}
                  {building.totals.netWallAreaM2.toFixed(2)} m²{" "}
                  {t(
                    "of wall after openings. Run the calculation to price these rooms.",
                  )}
                </p>
              )}
            </div>
          )}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
            <form
              onSubmit={runCalculation}
              className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7 dark:border-white/5"
            >
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">
                    {t("Project measurements")}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t(
                      "Choose the working market, then enter measured dimensions.",
                    )}
                  </p>
                  {activeDefaultRules.length > 0 && (
                    <p
                      className="mt-2 text-xs text-muted-foreground"
                      role="status"
                    >
                      {t(
                        "Administrator-configured starting values are loaded and remain editable.",
                      )}
                      {engine === "septic" &&
                        ` ${t("Confirm all septic design criteria with the relevant local authority; these are not permit or environmental design values.")}`}
                      {engine === "drainage" &&
                        ` ${t("Verify drainage falls and invert levels against local authority hydraulic and stormwater requirements.")}`}
                      {engine === "temporary-works" &&
                        ` ${t("Scaffold member grids and formwork contact areas are geometric takeoffs; engineered safety sign-off remains mandatory.")}`}
                      {engine === "demolition" &&
                        ` ${t("Debris volumes exclude hazardous materials, environmental permits, and waste classification requirements.")}`}
                    </p>
                  )}
                </div>
                <Ruler className="h-5 w-5 text-primary" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {select(
                  "Market",
                  marketCode,
                  (code) => {
                    setMarketCode(code);
                    setUnitId("");
                    // A market change also resets the wall build-up, because the
                    // normal wall differs: China 240 mm, UK cavity, others single
                    // leaf.
                    setValues((current) => ({ ...current, leaves: "" }));
                  },
                  availableMarkets.map((entry) => ({
                    value: entry.country_code,
                    label: entry.country_name,
                  })),
                )}
                {engine === "masonry" &&
                  select(
                    "Masonry unit",
                    unitId || masonryConfig.defaultUnit.id,
                    setUnitId,
                    masonryConfig.availableUnits.map((unit) => ({
                      value: unit.id,
                      label: unit.name,
                    })),
                  )}
                {engine === "masonry" &&
                  select(
                    "Wall build-up",
                    String(selectedLeaves),
                    (value) => update("leaves", value),
                    [1, 2, 3].map((count) => ({
                      value: String(count),
                      label: `${count} ${count === 1 ? "leaf" : "leaves"} (${wallThicknessForLeaves(
                        activeMasonryUnit.widthMm,
                        activeMasonryUnit.standardJointMm,
                        count,
                      ).toFixed(0)} mm)`,
                    })),
                  )}
                {engine === "masonry" && (
                  <div className="md:col-span-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        Regional Wall Methodology:{" "}
                        {wallMethodology.methodSummary}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {wallMethodology.source}
                      </span>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3 text-muted-foreground text-[11px]">
                      <div className="rounded bg-background/60 p-2 border border-border/30">
                        <span className="block font-medium text-foreground">
                          Foundation Wall:
                        </span>
                        <span>
                          {wallMethodology.foundationWall.description} (
                          {wallMethodology.foundationWall.thicknessMm} mm)
                        </span>
                      </div>
                      <div className="rounded bg-background/60 p-2 border border-border/30">
                        <span className="block font-medium text-foreground">
                          External Wall:
                        </span>
                        <span>
                          {wallMethodology.externalWall.description} (
                          {wallMethodology.externalWall.thicknessMm} mm)
                        </span>
                      </div>
                      <div className="rounded bg-background/60 p-2 border border-border/30">
                        <span className="block font-medium text-foreground">
                          Partition:
                        </span>
                        <span>
                          {wallMethodology.partitionWall.description} (
                          {wallMethodology.partitionWall.thicknessMm} mm)
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] italic text-muted-foreground">
                      Standards reference: {typology.applicableStandards}. Each
                      leaf carries its own units, mortar and cement, and joints
                      between leaves are counted in the thickness shown.
                    </p>
                  </div>
                )}
                {engine === "masonry" && (
                  <>
                    {field("length", "Wall length", wallLengthUnit)}{" "}
                    {field("height", "Wall height", wallLengthUnit)}{" "}
                    {field("count", "Number of similar walls", "walls", 1)}{" "}
                    {field("waste", "Cut/breakage allowance", "%")}
                    <div className="mt-4">
                      <OpeningsEditor
                        openings={manualOpenings}
                        onChange={setManualOpenings}
                        unitSystem="metric"
                        title="Doors and windows"
                        description="Every opening entered here is deducted from the wall before blocks and mortar are counted."
                        deductionPolicy="structural"
                        variant="bare"
                      />
                    </div>
                  </>
                )}
                {engine === "plastering" && (
                  <>
                    {field("area", "Surface area", areaUnit.label)}{" "}
                    {field("thickness", "Total coat thickness", "mm")}{" "}
                    {field("waste", "Material allowance", "%")}
                    <div className="mt-4">
                      <OpeningsEditor
                        openings={manualOpenings}
                        onChange={setManualOpenings}
                        unitSystem="metric"
                        title="Doors and windows"
                        description="Enter the surface area above, then the openings in it. They are deducted with the shared finishing policy before plaster is priced."
                        deductionPolicy="trade"
                        variant="bare"
                      />
                    </div>
                  </>
                )}
                {engine === "drywall" && (
                  <>
                    {field("length", "Partition run length", wallLengthUnit)}{" "}
                    {field("height", "Partition height", wallLengthUnit)}{" "}
                    {field("count", "Number of similar runs", "walls", 1)}{" "}
                    {field("spacing", "Stud spacing", "mm", 100)}{" "}
                    {field("waste", "Board allowance", "%")}
                    <label className="mt-3 block max-w-xs text-sm font-medium text-foreground">
                      {t("Board sides")}
                      <select
                        className={INPUT_CLASS}
                        value={String(boardSides)}
                        onChange={(event) =>
                          setBoardSides(event.target.value === "1" ? 1 : 2)
                        }
                      >
                        <option value="2">{t("Both sides boarded")}</option>
                        <option value="1">{t("One side only")}</option>
                      </select>
                    </label>
                    <label className="mt-3 block max-w-xs text-sm font-medium text-foreground">
                      {t("Board layers")}
                      <select
                        className={INPUT_CLASS}
                        value={String(boardLayers)}
                        onChange={(event) =>
                          setBoardLayers(event.target.value === "2" ? 2 : 1)
                        }
                      >
                        <option value="1">{t("Single layer")}</option>
                        <option value="2">{t("Two layers")}</option>
                      </select>
                    </label>
                    <div className="mt-4">
                      <OpeningsEditor
                        openings={manualOpenings}
                        onChange={setManualOpenings}
                        unitSystem="metric"
                        title="Doors and windows"
                        description="Each opening takes board off the face and adds two jamb studs and a header to the framing."
                        deductionPolicy="structural"
                        variant="bare"
                      />
                    </div>
                  </>
                )}
                {engine === "paving" && (
                  <>
                    {field("area", "Paved area", areaUnit.label)}{" "}
                    {field("paverLength", "Paver length", "mm")}{" "}
                    {field("paverWidth", "Paver width", "mm")}{" "}
                    {field("waste", "Cutting allowance", "%")}
                  </>
                )}
                {engine === "drainage" && (
                  <>
                    {field("runLength", "Drain run length")}{" "}
                    {field("diameter", "Pipe diameter", "mm")}{" "}
                    {field("fall", "Specified fall", "mm/m")}{" "}
                    {field("trenchWidth", "Trench width")}{" "}
                    {field("trenchDepth", "Trench depth")}{" "}
                    {field(
                      "pipeBeddingDepth",
                      "Bedding depth under pipe",
                      "mm",
                    )}{" "}
                    {field("pipeBeddingWaste", "Bedding waste", "%")}
                  </>
                )}
                {engine === "septic" && (
                  <>
                    {field("occupants", "Design population", "people", 1)}{" "}
                    {field(
                      "dailyFlow",
                      "Approved daily flow per person",
                      "L/person/day",
                      1,
                    )}{" "}
                    {field("retentionDays", "Required retention", "days", 0)}{" "}
                    {field(
                      "storageDays",
                      "Additional storage allowance",
                      "days",
                      0,
                    )}{" "}
                    {field("freeboard", "Freeboard allowance", "%", 0)}{" "}
                    {field(
                      "soilLoading",
                      "Accepted soil loading rate (optional)",
                      "L/m²/day",
                      0,
                      true,
                    )}{" "}
                    {field(
                      "soakawayDepth",
                      "Soakaway effective depth (optional)",
                      "m",
                      0,
                      true,
                    )}
                  </>
                )}
                {engine === "temporary-works" && (
                  <>
                    {field("elementLength", "Slab length")}{" "}
                    {field("elementWidth", "Slab width")}{" "}
                    {field("elementDepth", "Slab thickness")}{" "}
                    {field("scaffoldLength", "Scaffold run")}{" "}
                    {field("scaffoldHeight", "Working height")}{" "}
                    {field("formworkWaste", "Formwork cutting allowance", "%")}{" "}
                    {field(
                      "formworkReuseCycles",
                      "Formwork reuse cycles",
                      "uses",
                      1,
                    )}
                  </>
                )}
                {engine === "insulation" && (
                  <>
                    <label className="mb-3 block max-w-xs text-sm font-medium text-foreground">
                      {t("Surface being insulated")}
                      <select
                        className={INPUT_CLASS}
                        value={insulationSurface}
                        onChange={(event) =>
                          setInsulationSurface(
                            event.target.value as "wall" | "roof" | "floor",
                          )
                        }
                      >
                        <option value="wall">{t("Wall")}</option>
                        <option value="roof">{t("Roof")}</option>
                        <option value="floor">{t("Floor")}</option>
                      </select>
                    </label>
                    {field("area", "Insulated area", areaUnit.label)}{" "}
                    {field("insulationThickness", "Insulation thickness", "mm")}{" "}
                    {field("layers", "Number of layers", "layers", 1)}{" "}
                    {field(
                      "packCoverage",
                      "Product pack coverage",
                      "m² per pack",
                    )}{" "}
                    {field("waste", "Cutting allowance", "%")}
                    {insulationSurface === "wall" ? (
                      <div className="mt-4">
                        <OpeningsEditor
                          openings={manualOpenings}
                          onChange={setManualOpenings}
                          unitSystem="metric"
                          title="Doors and windows"
                          description="A wall is insulated between its openings. Enter the gross wall area above and the openings here; they are deducted with the shared finishing policy."
                          deductionPolicy="trade"
                          variant="bare"
                        />
                      </div>
                    ) : null}
                  </>
                )}
                {engine === "demolition" && (
                  <>
                    {field("elementLength", "Element length")}{" "}
                    {field("elementWidth", "Element height/width")}{" "}
                    {field("elementDepth", "Element thickness")}{" "}
                    {field("bulking", "Debris bulking factor", "factor", 1)}{" "}
                    {field("skipCapacity", "Skip capacity", "m³")}
                  </>
                )}
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button type="submit" className="rounded-xl">
                  {t("Calculate quantities")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl"
                  onClick={() => setResult(null)}
                >
                  <RotateCcw className="mr-2 h-4 w-4" />
                  {t("Clear results")}
                </Button>
              </div>
              {error && (
                <p role="alert" className="mt-4 text-sm text-destructive">
                  {error}
                </p>
              )}
              {buildingNotes.length > 0 && (
                <ul className="mt-4 space-y-1 text-xs text-muted-foreground">
                  {buildingNotes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              )}
            </form>
            <section
              className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7 dark:border-white/5"
              aria-live="polite"
            >
              <div className="mb-5 flex items-start gap-3">
                <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
                  <BrickWall className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">
                    {t("Quantity summary")}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {result
                      ? `Calculated for ${marketCode}`
                      : "Your results will appear here."}
                  </p>
                </div>
              </div>
              {result ? (
                <>
                  {Array.isArray(
                    (result as unknown as { notices?: unknown }).notices,
                  ) &&
                    (
                      result as unknown as {
                        notices: { code: string; message: string }[];
                      }
                    ).notices.length > 0 && (
                      <ul className="mb-5 space-y-2 rounded-xl border border-amber-300/70 bg-amber-50 p-4 text-sm text-amber-900">
                        {(
                          result as unknown as {
                            notices: { code: string; message: string }[];
                          }
                        ).notices.map((notice) => (
                          <li key={notice.code} className="flex gap-2">
                            <AlertTriangle
                              className="mt-0.5 h-4 w-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{notice.message}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  {/* Drainage returns its fall, trench-depth and bedding
                      checks as cautions; the page used to drop them. */}
                  {Array.isArray(
                    (result as unknown as { cautions?: unknown }).cautions,
                  ) &&
                    (result as unknown as { cautions: string[] }).cautions
                      .length > 0 && (
                      <ul
                        className="mb-5 space-y-2 rounded-xl border border-amber-300/70 bg-amber-50 p-4 text-sm text-amber-900"
                        aria-label={t("Design cautions")}
                      >
                        {(
                          result as unknown as { cautions: string[] }
                        ).cautions.map((caution) => (
                          <li key={caution} className="flex gap-2">
                            <AlertTriangle
                              className="mt-0.5 h-4 w-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{caution}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  <div className="divide-y divide-border">
                    {(engineAccess.limited
                      ? rows.slice(0, engineAccess.visibleLines)
                      : rows
                    ).map((row) => (
                      <div
                        key={row.label}
                        className="flex min-w-0 items-start justify-between gap-4 py-3"
                      >
                        <span className="min-w-0 text-sm text-muted-foreground [overflow-wrap:anywhere]">
                          {row.label}
                        </span>
                        <span className="min-w-0 max-w-[60%] text-right text-sm font-semibold [overflow-wrap:anywhere]">
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                  {engineAccess.limited && engineAccess.engine && (
                    <div className="mt-5">
                      <EnginePreviewLock
                        engine={engineAccess.engine}
                        hiddenLines={engineAccess.hiddenLines(rows.length)}
                      />
                    </div>
                  )}
                  {engine === "drywall" && (
                    <DrywallMaterialsTable
                      result={result as unknown as DrywallCalculationResult}
                    />
                  )}
                  {"packagingEvidence" in result &&
                    result.packagingEvidence && (
                      <div className="mt-5 rounded-xl border border-border bg-muted/30 p-4 text-sm">
                        <div className="font-semibold">
                          {result.packagingEvidence.label}
                        </div>
                        <p className="mt-1 text-muted-foreground">
                          {result.packagingEvidence.guidance}
                        </p>
                        {result.packagingEvidence.sources.length > 0 && (
                          <ul className="mt-3 space-y-1 border-t border-border pt-3">
                            {result.packagingEvidence.sources.map((source) => (
                              <li key={source.url}>
                                <a
                                  href={source.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-medium text-primary underline underline-offset-2"
                                >
                                  {source.publisher} source ↗
                                </a>
                                <span className="text-muted-foreground">
                                  {" "}
                                  · {source.scopeNote}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  <div className="mt-5 flex flex-wrap items-center gap-2">
                    {engineAccess.canExport && (
                      <Button
                        type="button"
                        variant="outline"
                        className="rounded-xl"
                        onClick={exportTakeoffPdf}
                      >
                        <Download className="mr-2 h-4 w-4" />
                        {t("Export PDF")}
                      </Button>
                    )}
                    <CalculatorResetButton
                      onReset={resetInputs}
                      className="mb-4"
                    />
                    <HowCalculatedSection
                      methodologyText={methodologyText("standalone-takeoff")}
                    />
                    <QuoteShareButton
                      build={buildTakeoffQuote}
                      kind={`${title} Takeoff`}
                      link={currentPath}
                    />
                  </div>
                  <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                    Calculation assumptions and output are shown for review;
                    results are not a safety certification.
                  </p>
                </>
              ) : (
                <div className="flex min-h-52 flex-col items-center justify-center rounded-2xl border border-dashed border-border text-center">
                  <Ruler className="mb-3 h-7 w-7 text-muted-foreground/60" />
                  <p className="text-sm font-medium">
                    {t("Ready when you are")}
                  </p>
                  <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                    Enter the measured quantities and run the estimate to see a
                    material breakdown.
                  </p>
                </div>
              )}
            </section>
          </div>
          <AdSlot slotKey="calculator_mid" className="mt-8" />
          {/* Native banner slot, placement "calculator_native" */}
          <AdSlot slotKey="calculator_native" className="mt-8" />

          {engine === "masonry" && (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
              <p className="text-xs font-bold uppercase tracking-[.14em] text-primary">
                Build sequence
              </p>
              <h2 className="mt-2 text-lg font-semibold">
                How the wall goes up
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Each course is staggered against the one below, so vertical
                joints never line up. Tap a step to see what happens on site and
                what to check before moving on.
              </p>
              <div className="mt-4">
                <AnimatedBuildSequence
                  steps={MASONRY_COURSE_SEQUENCE}
                  kind="courses"
                  title="Blockwork build sequence"
                  caption="Running bond: every course offset half a block, bed joint in mortar."
                />
              </div>
            </section>
          )}
          {engine === "paving" && (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
              <p className="text-xs font-bold uppercase tracking-[.14em] text-primary">
                Build sequence
              </p>
              <h2 className="mt-2 text-lg font-semibold">
                How paving is laid, layer by layer
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                The bedding layer levels the pavers. It is never used to correct
                a sub-base that was not compacted.
              </p>
              <div className="mt-4">
                <AnimatedBuildSequence
                  steps={PAVING_SEQUENCE}
                  kind="layers"
                  layers={PAVING_LAYERS}
                  title="Paving layer build-up"
                  caption="Subgrade, sub-base, bedding sand, pavers, jointing sand."
                />
              </div>
            </section>
          )}
        </Container>
      </div>
    </ToolShell>
  );
}
