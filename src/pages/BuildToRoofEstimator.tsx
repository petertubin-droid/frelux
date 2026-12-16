import { BuildingTemplateSelector } from "@/components/measurement/BuildingTemplateSelector";
import { useBuildingSize } from "@/lib/measurement/building-size-context";
import { findBuildingPreset } from "@/lib/measurement/building-presets";
import { createAppliedBuildingFromPreset } from "@/lib/measurement/building-schedule";
import { presetBuildToRoofPatch } from "@/lib/measurement/template-engine-inputs";
import { supabase } from "@/lib/supabase";
import type { OpeningGroup } from "@/lib/estimation/openings";
import { methodologyText } from "@/lib/calculatorMethodology";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import CalculatorGuideBlock from "@/components/calculators/CalculatorGuideBlock";
import { buildToRoofEstimatorGuide } from "@/content/calculator-guides/build-to-roof-estimator";
import AdSlot from "@/components/ui/AdSlot";
import { newRowId, withRowIds } from "@/lib/ux/row-ids";
import RecommendedProducts from "@/components/estimation/RecommendedProducts";
import { stageStudioImport } from "@/lib/document-studio";
import ToolShell from "@/components/tools/ToolShell";
import SaveToProjectButton from "@/components/calculators/SaveToProjectButton";
import { ConstructionExtractionPanel } from "@/components/estimation/ConstructionExtractionPanel";
import React, {
  useState,
  useMemo,
  useCallback,
  useEffect,
  useId,
  useRef,
} from "react";
import {
  hasPlanQuery,
  planFromSearch,
  planRoofInput,
  planSeedFromSearch,
} from "@/lib/plans/plan-handoff";
import {
  readSelectedPlan,
  rememberSelectedPlan,
} from "@/lib/plans/selected-plan-store";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import MarketScopeNotice from "@/components/MarketScopeNotice";
import {
  getConstructionTypology,
  resolveDefaultTypology,
} from "@/lib/estimation/construction-typologies";
import { resolveWallMethodology } from "@/lib/engineering/wall-methodology";
import { useWasteSettings } from "@/lib/waste/use-waste-settings";
import { startingWastePercent } from "@/lib/waste/waste-factor";
import type { WasteMaterialKey } from "@/lib/waste/waste-factor";
import {
  resolveMarketCement,
  resolveMarketSandM3,
  resolveMarketRebar,
} from "@/lib/estimation/structural-market";
import { APPROVED_MARKET_CODES } from "@/lib/international/countries";
import { currencySymbolOrCode } from "@/lib/international/currency-format";
import { useMarket } from "@/lib/international/market-context";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import { formatAreaDual } from "@/lib/international/units-display";
import { CalculatorInput } from "@/components/estimation/CalculatorInput";
import {
  FormItem,
  FormLabel,
  FormControl,
  FormDescription,
  FormMessage,
} from "@/components/ui/shadcn/form";
import { useEstimatorDraft } from "@/hooks/useEstimatorDraft";
import {
  Check,
  CheckCircle,
  SlidersHorizontal,
  Building2,
  ChevronRight,
  ChevronLeft,
  Calculator,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Info,
  Package,
  Users,
  DollarSign,
  TrendingUp,
  ShieldCheck,
  Layers,
  Home,
  Ruler,
  Hammer,
  FolderOpen,
  ArrowRight,
  Settings,
  Camera,
  Gem,
  BadgeCheck,
  FileDown,
} from "lucide-react";
import {
  calculateBuildToRoof,
  convertBuildToRoofUnits,
  validateBuildToRoofInput,
  DEFAULT_PRICES,
  DEFAULT_LABOUR,
  ZERO_LABOUR,
  ZERO_PRICES,
  buildRoleLabour,
  DEFAULT_WASTAGE,
} from "@/lib/estimation/build-to-roof-engine";
import type {
  WastageConfig,
  BuildToRoofInput,
  BuildToRoofResult,
  BuildingType,
  FoundationType,
  RoofType,
  BlockSize,
  RoofingMaterial,
  StructuralMemberInput,
  StructuralTypologyType,
} from "@/types/build-to-roof";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { printQuote, type QuoteOptions } from "@/lib/estimation/quote-export";
import {
  totalWithTransportation,
  transportationRow,
} from "@/lib/estimation/transportation";
import { useTransportation } from "@/hooks/useTransportation";
import TransportationField from "@/components/calculators/TransportationField";
import { ROOF_CSV_HEADERS, buildRoofCsvRows } from "@/lib/estimation/roof-csv";
import { downloadCsv } from "@/lib/export-utils";
import { quoteToShareable } from "@/lib/estimate-sharing";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import { SubscriptionGate } from "@/components/subscription/SubscriptionGate";
import { RoofViewPanel } from "@/components/roof-view/RoofViewPanel";
import { RoofGeometryEditor } from "@/components/roof-view/RoofGeometryEditor";
import { createDefaultRoofGeometry } from "@/lib/roof/geometry-engine";
import type { RoofGeometry } from "@/lib/roof/geometry-types";
import { trackBuildToRoofRewards } from "@/lib/rewards-integration";
import { monitoredCalc } from "@/lib/calculator-monitor";
import { resolveRebarStockLength } from "@/config/steel-stock";
import {
  rebarStockLabel,
  studioCurrencyFor,
} from "@/lib/estimation/build-to-roof-display";
import { SITE_URL } from "@/lib/seo";
import { Button } from "@/components/ui/shadcn/button";
import { useEngineAccess } from "@/lib/use-engine-access";
import { EnginePreviewLock } from "@/components/premium/EnginePreviewLock";
import { useLanguage } from "@/lib/i18n";
import {
  FieldHelper,
  type GuidanceKey,
} from "@/components/calculators/InputHelper";

const PHASES = [
  {
    id: 1,
    title: "Building Footprint & Envelope",
    shortTitle: "Envelope",
    description: "Dimensions, openings, project info",
    icon: Home,
  },
  {
    id: 2,
    title: "Assemblies (Modular)",
    shortTitle: "Assemblies",
    description: "Foundation, walls, roofing modules",
    icon: Layers,
  },
  {
    id: 3,
    title: "Material & Labor Rates",
    shortTitle: "Rates & Pricing",
    description: "Market standard or custom rates",
    icon: DollarSign,
  },
  {
    id: 4,
    title: "Summary BOQ & Export",
    shortTitle: "Summary BOQ",
    description: "Complete bill of quantities & export",
    icon: Calculator,
  },
] as const;

const BUILDING_TYPES: { value: BuildingType; label: string }[] = [
  { value: "bungalow", label: "Bungalow" },
  { value: "duplex", label: "Duplex" },
  { value: "two_storey", label: "Two-Storey" },
  { value: "apartment", label: "Apartment" },
  { value: "office", label: "Office" },
  { value: "shop", label: "Shop / Commercial" },
  { value: "custom", label: "Custom Building" },
];

const FOUNDATION_TYPES: { value: FoundationType; label: string }[] = [
  { value: "strip_footing", label: "Strip Footing" },
  { value: "pad_footing", label: "Pad Footing" },
  { value: "raft", label: "Raft Foundation" },
  { value: "pile", label: "Pile Foundation" },
  { value: "custom", label: "Custom" },
];

const ROOF_TYPES: { value: RoofType; label: string }[] = [
  { value: "gable", label: "Gable" },
  { value: "hip", label: "Hip" },
  { value: "mono_pitch", label: "Mono-Pitch" },
  { value: "flat", label: "Flat" },
  { value: "custom", label: "Custom" },
];

const BLOCK_SIZES: { value: BlockSize; label: string; description: string }[] =
  [
    {
      value: "9inch",
      label: "9-inch Block",
      description: "Hollow · Best for foundations & storey buildings",
    },
    {
      value: "6inch",
      label: "6-inch Block",
      description: "Hollow or solid · Internal walls & partitions",
    },
    {
      value: "5inch",
      label: "5-inch Block",
      description: "Solid only · Non-load-bearing partitions",
    },
    {
      value: "custom",
      label: "Custom",
      description: "Specify custom dimensions",
    },
  ];

const ROOFING_MATERIALS: { value: RoofingMaterial; label: string }[] = [
  { value: "long_span_aluminium", label: "Long Span Aluminium" },
  { value: "stone_coated", label: "Stone Coated" },
  { value: "gi_sheet", label: "GI Sheet" },
  { value: "shingle", label: "Shingle" },
  { value: "custom", label: "Custom" },
];

// ── Reusable input components ──

// Price-field props implementing the owner-approved local-price behavior:
// a price key with no market book value renders EMPTY with an "Enter
// local price" placeholder (never a Nigerian default); typing a value
// supplies the local price and clears the missing flag.
function priceFieldProps(
  key: string,
  prices: BuildToRoofInput["prices"],
  update: (key: "prices", value: BuildToRoofInput["prices"]) => void,
  missing: string[],
  setMissing: (v: string[]) => void,
) {
  const isMissing = missing.includes(key);
  return {
    value: isMissing
      ? ""
      : ((prices as unknown as Record<string, number | undefined>)[key] ?? ""),
    placeholder: isMissing ? "Enter local price" : undefined,
    hint: isMissing
      ? "No verified price in your market - enter yours"
      : undefined,
    onChange: (v: string) => {
      const parsed = parseFloat(v) || 0;
      const next = {
        ...(prices as unknown as Record<string, number>),
        [key]: parsed,
      } as unknown as BuildToRoofInput["prices"];
      update("prices", next);
      if (parsed > 0 && isMissing) setMissing(missing.filter((k) => k !== key));
    },
  };
}

function Field({
  id,
  label,
  value,
  onChange,
  type = "number",
  unit,
  placeholder,
  step,
  min,
  max,
  hint,
  error,
  required,
  className,
  help,
}: {
  id?: string;
  label: string;
  value: number | string;
  onChange: (v: string) => void;
  type?: "text" | "number" | "email" | "tel";
  unit?: string;
  placeholder?: string;
  step?: string | number;
  min?: string | number;
  max?: string | number;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  help?: GuidanceKey;
}) {
  // A number field keeps its own draft so an emptied box stays empty. The
  // page commits `parseFloat(v) || 0`, which would otherwise paint "0" back
  // and make the next number be typed behind a zero.
  const [draft, setDraft] = useState(() => String(value ?? ""));
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!editing) setDraft(String(value ?? ""));
  }, [value, editing]);

  if (type === "number") {
    return (
      <CalculatorInput
        id={id}
        label={label}
        type={type}
        unit={unit}
        placeholder={placeholder}
        step={step}
        min={min}
        max={max}
        hint={
          editing && draft.trim() === "" && value !== "" && value !== undefined
            ? `Empty: the estimate still uses ${value}. Type a number to change it.`
            : hint
        }
        error={error}
        required={required}
        className={className}
        help={help}
        value={draft}
        onChange={(raw) => {
          setEditing(true);
          setDraft(raw);
          if (raw.trim() === "") return; // keep the last committed number
          onChange(raw);
        }}
        onBlur={() => {
          setEditing(false);
          if (draft.trim() === "") setDraft(String(value ?? ""));
        }}
      />
    );
  }

  return (
    <CalculatorInput
      id={id}
      label={label}
      value={value}
      onChange={onChange}
      type={type}
      unit={unit}
      help={help}
      placeholder={placeholder}
      step={step}
      min={min}
      max={max}
      hint={hint}
      error={error}
      required={required}
      className={className}
    />
  );
}

function SelectField({
  id: customId,
  label,
  value,
  onChange,
  options,
  hint,
  error,
  required,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  hint?: string;
  error?: string;
  required?: boolean;
}) {
  const reactId = useId();
  const selectId = customId || `select-${reactId}`;
  return (
    <FormItem>
      <FormLabel htmlFor={selectId} error={!!error} required={required}>
        {label}
      </FormLabel>
      <FormControl error={!!error}>
        <select
          id={selectId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
          className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 sm:py-3 text-sm text-foreground focus:border-brand-purple focus:outline-none focus:ring-2 focus:ring-brand-purple/20 transition-all duration-200 hover:border-border cursor-pointer"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </FormControl>
      {hint && !error && <FormDescription>{hint}</FormDescription>}
      {error && <FormMessage>{error}</FormMessage>}
    </FormItem>
  );
}

function SectionCard({
  title,
  icon: Icon,
  children,
  className = "",
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      data-btr-section={title}
      aria-label={title}
      className={`scroll-mt-24 rounded-2xl border border-border bg-card shadow-card p-4 sm:p-6 transition-shadow duration-300 hover:shadow-card-hover ${className}`}
    >
      <div className="flex items-center gap-2.5 mb-4 sm:mb-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary/15 to-primary/5 ring-1 ring-brand-purple/10">
          <Icon className="w-4.5 h-4.5 text-brand-purple" />
        </div>
        <h3 className="font-semibold text-foreground text-base sm:text-lg">
          {title}
        </h3>
      </div>
      {children}
    </section>
  );
}

/**
 * "On this step" links for long phases. It reads the section cards the phase
 * actually rendered, so conditional sections only appear when they are shown.
 */
function PhaseSectionNav({
  containerRef,
  phase,
}: {
  containerRef: React.RefObject<HTMLDivElement | null>;
  phase: number;
}) {
  const [sections, setSections] = useState<string[]>([]);
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const read = () =>
      setSections(
        Array.from(root.querySelectorAll<HTMLElement>("[data-btr-section]"))
          .map((el) => el.dataset.btrSection ?? "")
          .filter(Boolean),
      );
    read();
    if (typeof MutationObserver === "undefined") return;
    const obs = new MutationObserver(read);
    obs.observe(root, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, [containerRef, phase]);

  if (sections.length < 3) return null;
  const jump = (title: string) => {
    const el = Array.from(
      containerRef.current?.querySelectorAll<HTMLElement>(
        "[data-btr-section]",
      ) ?? [],
    ).find((node) => node.dataset.btrSection === title);
    if (!el) return;
    const reduce =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView?.({
      behavior: reduce ? "auto" : "smooth",
      block: "start",
    });
    const heading = el.querySelector<HTMLElement>("h3");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  };
  return (
    <nav
      aria-label="Sections in this step"
      data-testid="btr-section-nav"
      className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/40 p-2.5"
    >
      <span className="px-1 text-xs font-medium text-muted-foreground">
        On this step:
      </span>
      {sections.map((title) => (
        <button
          key={title}
          type="button"
          onClick={() => jump(title)}
          className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-brand-purple/40 hover:bg-primary/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-purple/30"
        >
          {title}
        </button>
      ))}
    </nav>
  );
}

// ── Main component ──

/** Wastage fields that also exist in the shared allowance catalogue. */
const WASTAGE_TO_MATERIAL: Partial<
  Record<keyof WastageConfig, WasteMaterialKey>
> = {
  cement: "cement",
  sand: "sand",
  granite: "granite",
  timber: "timber",
  roofing_sheets: "roofing",
  reinforcement: "steel",
};

export default function BuildToRoofEstimator({
  embedded = false,
}: { embedded?: boolean } = {}) {
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  // The plan arrives in the query string from a design-plan card. Read it from
  // the router so a client-side navigation re-seeds, and so a test can assert it:
  // the previous window.location read was invisible to both.
  const [searchParams] = useSearchParams();
  const search = searchParams.toString();
  const { market, marketCode } = useMarket();
  const planInUrl = useMemo(
    () => planFromSearch(`?${search}`, marketCode),
    [search, marketCode],
  );
  const { setBuilding } = useBuildingSize();
  const typology = useMemo(
    () => getConstructionTypology(marketCode),
    [marketCode],
  );
  const wallMethodology = useMemo(
    () => resolveWallMethodology(marketCode),
    [marketCode],
  );
  const { symbol: displayCurrencySymbol } = useDisplayCurrency();
  const currencySymbol =
    displayCurrencySymbol ||
    market.currencySymbol ||
    currencySymbolOrCode(market?.currencyCode ?? "");

  const [phase, setPhase] = useState<1 | 2 | 3 | 4>(1);
  const [useStandardRates, setUseStandardRates] = useState(true);
  const [includedStages, setIncludedStages] = useState({
    foundation: true,
    walls: true,
    roof: true,
  });

  const toggleStage = (stage: "foundation" | "walls" | "roof") => {
    setIncludedStages((prev) => {
      const next = { ...prev, [stage]: !prev[stage] };
      setInput((inp) => ({
        ...inp,
        included_stages: next,
      }));
      return next;
    });
  };

  const [result, setResult] = useState<BuildToRoofResult | null>(null);
  const [roofGeometry, setRoofGeometry] = useState<RoofGeometry>(() =>
    createDefaultRoofGeometry(),
  );

  // Wastage here is per material and long predates the shared allowance. The
  // six materials present in both follow the shared store, so a choice made in
  // one calculator holds in the other. Blocks and hardcore have no shared
  // counterpart and stay as this page configures them.
  const { settings: wasteSettings, setMaterialPercent } = useWasteSettings();
  const bridgedWastage = useMemo<WastageConfig>(() => {
    const shared = (key: WasteMaterialKey, fallback: number) =>
      startingWastePercent(wasteSettings, key, fallback);
    return {
      ...DEFAULT_WASTAGE,
      cement: shared("cement", DEFAULT_WASTAGE.cement),
      sand: shared("sand", DEFAULT_WASTAGE.sand),
      granite: shared("granite", DEFAULT_WASTAGE.granite),
      timber: shared("timber", DEFAULT_WASTAGE.timber),
      roofing_sheets: shared("roofing", DEFAULT_WASTAGE.roofing_sheets),
      reinforcement: shared("steel", DEFAULT_WASTAGE.reinforcement),
    };
  }, [wasteSettings]);
  const setWaste = (key: string, raw: string) => {
    const value = parseFloat(raw) || 0;
    update("wastage", { ...input.wastage, [key]: value });
    const material = WASTAGE_TO_MATERIAL[key as keyof WastageConfig];
    if (material) setMaterialPercent(material, value);
  };

  const [input, setInput] = useState<BuildToRoofInput>(() => ({
    project_name: "",
    location: "",
    building_type: "bungalow",
    structural_typology: resolveDefaultTypology(marketCode),
    number_of_floors: 1,
    measurement_unit: "m",
    building_length: 15,
    building_width: 10,
    floor_to_floor_height: 3,
    wall_thickness: 0.225,
    internal_wall_length: 25,
    internal_wall_thickness: 0.15,
    openings: [],
    // Same areas as the old flat pair (4 doors at 0.9 x 2.1, 6 windows at
    // 1.2 x 1.2), so the default takeoff does not move. The schedule is now
    // the authoritative shape because a real building has several sizes.
    openingGroups: [
      {
        category: "internal_door",
        label: "Internal doors",
        widthMm: 900,
        heightMm: 2100,
        count: 4,
      },
      {
        category: "window",
        label: "Windows",
        widthMm: 1200,
        heightMm: 1200,
        count: 6,
      },
    ],
    foundation_type: "strip_footing",
    foundation_depth: 0.9,
    foundation_width: 0.675,
    footing_thickness: 0.225,
    blinding_thickness: 0.075,
    hardcore_thickness: 0.15,
    dpc_length: 50,
    block_size: "9inch",
    block_length: 18, // inches (450mm ≈ 18")
    block_height: 9, // inches (225mm ≈ 9")
    block_width: 9, // inches (225mm ≈ 9")
    concrete_mix_cement: 1,
    concrete_mix_sand: 2,
    concrete_mix_granite: 4,
    mortar_mix_cement: 1,
    mortar_mix_sand: 6,
    roof_type: "gable",
    roof_pitch_degrees: 25,
    roof_overhang: 0.6,
    roofing_material: "long_span_aluminium",
    structural_members: [],
    has_engineer_schedule: false,
    wastage: bridgedWastage,
    // Nigeria starts from its surveyed figures; every other market starts
    // unpriced until its own price book (or the user) fills the fields.
    market_code: marketCode,
    prices: marketCode === "NG" ? DEFAULT_PRICES : ZERO_PRICES,
    labour: marketCode === "NG" ? DEFAULT_LABOUR : ZERO_LABOUR,
    contingency_percent: 5,
    included_stages: {
      foundation: true,
      walls: true,
      roof: true,
    },
    // A design plan opened from a building type page replaces the defaults
    // before the first render, so the measured fields and the takeoff agree.
    ...planSeedFromSearch(`?${search}`, marketCode),
  }));

  // Apply explicit dimensions patch or building preset carried from elevation or building catalogue.
  useEffect(() => {
    const state = location.state as {
      mathematicalElevationPatch?: Partial<BuildToRoofInput>;
      buildingPresetId?: string;
    } | null;
    if (state?.buildingPresetId) {
      const found = findBuildingPreset(marketCode, state.buildingPresetId);
      if (found) {
        // One shared mapping: envelope, storeys, wall thickness, partition run,
        // roof and the template's own opening schedule, in the form's unit.
        const patch = presetBuildToRoofPatch(
          found,
          marketCode,
          input.measurement_unit === "ft" ? "ft" : "m",
        );
        setInput((prev) => ({
          ...prev,
          project_name: prev.project_name || found.label,
          ...patch,
          building_type: patch.building_type as BuildingType,
        }));
        setSelectedPresetId(found.id);
        const applied = createAppliedBuildingFromPreset(
          found,
          input.measurement_unit === "ft" ? "feet" : "meters",
        );
        setBuilding(applied);
      }
    }
    const patch = state?.mathematicalElevationPatch;
    if (patch) {
      setInput((prev) => ({ ...prev, ...patch }));
    }
    if (state?.mathematicalElevationPatch || state?.buildingPresetId) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [
    location.pathname,
    location.state,
    navigate,
    marketCode,
    input.measurement_unit,
    setBuilding,
  ]);

  // Draft persistence and recovery hook
  const {
    isRestored,
    hasSavedDraft,
    lastSavedAt,
    clearDraft,
    dismissRestored,
  } = useEstimatorDraft<BuildToRoofInput>("build_to_roof", input, {
    // An explicit plan beats an old draft: the visitor asked for this building,
    // and silently swapping in last week's dimensions is what made the deep link
    // look dead. A rejected draft is simply not restored.
    validateDraft: (data: unknown): data is BuildToRoofInput =>
      !hasPlanQuery(`?${search}`) && typeof data === "object" && data !== null,
    onRestore: (saved) => {
      // A draft priced in another market keeps its building but not its
      // prices or labour, which are in that market's currency.
      const savedMarket = (saved.market_code ?? "NG").toUpperCase();
      setInput(
        savedMarket === marketCode
          ? saved
          : {
              ...saved,
              market_code: marketCode,
              prices: marketCode === "NG" ? DEFAULT_PRICES : ZERO_PRICES,
              labour: marketCode === "NG" ? DEFAULT_LABOUR : ZERO_LABOUR,
            },
      );
      if (saved.included_stages) {
        setIncludedStages({
          foundation: saved.included_stages.foundation !== false,
          walls: saved.included_stages.walls !== false,
          roof: saved.included_stages.roof !== false,
        });
      }
    },
    showToast: true,
    customToastTitle: "Calculation restored",
    customToastMessage:
      "We restored your previous calculation. Click 'Start fresh' to reset.",
  });

  // Market price book prefill (non-NG only): cement onto the 50 kg bag
  // basis, sand as a real bulk m3 price, and rebar by diameter. Missing books keep the NG default.
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    // The plan in the URL wins; otherwise the one this visitor chose last time,
    // so a reload does not silently forget which of the six they picked.
    () => planInUrl?.id ?? readSelectedPlan()?.planId ?? "",
  );

  // Re-seed when the URL asks for a different plan while the page is open, and
  // remember which plan is loaded so a reload does not lose it.
  useEffect(() => {
    if (!planInUrl) return;
    const seed = planSeedFromSearch(`?${search}`, marketCode);
    // Rooms edited in the plan editor arrive as router state alongside the
    // plan id. The patch effect above applies them first in the same commit,
    // so the published seed must not be laid back over them here: the edited
    // figures win, and the seed only fills what the edit did not carry.
    const carried = (
      location.state as {
        mathematicalElevationPatch?: Partial<BuildToRoofInput>;
      } | null
    )?.mathematicalElevationPatch;
    setInput((prev) => ({ ...prev, ...seed, ...(carried ?? {}) }));
    setSelectedPresetId(planInUrl.id);
    rememberSelectedPlan({
      planId: planInUrl.id,
      typeKey: planInUrl.typeKey,
      label: planInUrl.preset.label,
    });
    // search is the only input: the resolved plan is derived from it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const [marketCementNote, setMarketCementNote] = useState<string | null>(null);
  const [marketRebarNote, setMarketRebarNote] = useState<string | null>(null);
  // Price keys with no market book value and no user-entered local price.
  // Owner-approved behavior (2026-10-24): never carry Nigerian defaults into
  // another market's estimate; unpriced items show "enter your local price".
  const [missingLocalPrices, setMissingLocalPrices] = useState<string[]>([]);
  const [marketBlockNote, setMarketBlockNote] = useState<string | null>(null);
  const phaseBodyRef = useRef<HTMLDivElement | null>(null);
  // The market's own verified masonry sizes, for the block tip. Null means
  // the market has no verified table (Nigeria uses its own fixed tip).
  const [marketUnitSizes, setMarketUnitSizes] = useState<string[] | null>(null);

  // True while the market's price book is loading, so a calculation cannot
  // run on the previous market's figures.
  const [marketPricesLoading, setMarketPricesLoading] = useState(true);
  // The figures the market's book resolved, so "Start fresh" can return to
  // them instead of to Nigerian values.
  const marketPricesRef = useRef<Partial<BuildToRoofInput["prices"]>>({});
  const previousMarketRef = useRef<string | null>(null);
  const [calcPending, setCalcPending] = useState(false);

  useEffect(() => {
    let alive = true;
    setMarketPricesLoading(true);
    marketPricesRef.current = {};
    // A market switch starts from that market's base, never from the last
    // market's prices and labour in the wrong currency. The first run keeps
    // what the page opened with (its market-aware defaults or a restored
    // draft); only a real switch resets.
    if (
      previousMarketRef.current !== null &&
      previousMarketRef.current !== marketCode
    ) {
      setInput((prev) => ({
        ...prev,
        market_code: marketCode,
        prices:
          marketCode === "NG" ? { ...DEFAULT_PRICES } : { ...ZERO_PRICES },
        labour:
          marketCode === "NG" ? { ...DEFAULT_LABOUR } : { ...ZERO_LABOUR },
      }));
      setMissingLocalPrices([]);
    }
    previousMarketRef.current = marketCode;
    (async () => {
      // Masonry is a market fact too: a US wall is 8 x 8 x 16 inch CMU, a UK
      // wall is brickwork, not a Nigerian 9 inch sandcrete block. The market's
      // default unit seeds the block fields so the quantity maths is not
      // silently Nigerian everywhere.
      if (marketCode !== "NG") {
        const { masonryUnitsForMarket } =
          await import("@/config/masonry-units");
        const units = masonryUnitsForMarket(marketCode);
        const marketUnit = units[0];
        if (!alive) return;
        setMarketUnitSizes(
          units
            .filter((u) => !u.substitutedFromMarket)
            .map(
              (u) =>
                `${u.label} (${Math.round(u.lengthM * 1000)} x ${Math.round(u.heightM * 1000)} x ${Math.round(u.thicknessM * 1000)} mm)`,
            ),
        );
        if (marketUnit && !marketUnit.substitutedFromMarket) {
          const toInches = (m: number) => Math.round((m / 0.0254) * 100) / 100;
          setInput((prev) => ({
            ...prev,
            block_size: "custom",
            block_length: toInches(marketUnit.lengthM),
            block_height: toInches(marketUnit.heightM),
            block_width: toInches(marketUnit.thicknessM),
            wall_thickness: marketUnit.thicknessM,
          }));
          setMarketBlockNote(
            `Block fields set from the ${marketCode} masonry table: ${marketUnit.label} (${Math.round(marketUnit.lengthM * 1000)} x ${Math.round(marketUnit.heightM * 1000)} x ${Math.round(marketUnit.thicknessM * 1000)} mm). Change them in the Walls step if your site differs.`,
          );
        } else {
          setMarketBlockNote(
            `No verified masonry unit for ${marketCode}. The wall is sized from the dimensions you enter; no Nigerian block size is assumed.`,
          );
        }
      } else {
        setMarketBlockNote(null);
        setMarketUnitSizes(null);
      }

      if (marketCode === "NG") {
        setMarketCementNote(null);
        setMarketRebarNote(null);
        // Query dynamic material prices and labor rates from admin database
        try {
          const [{ data: matData }, { data: labData }] = await Promise.all([
            supabase
              .from("material_prices")
              .select("name, unit_price, is_active")
              .eq("is_active", true),
            supabase
              .from("labor_rates")
              .select("role, rate_per_unit, is_active")
              .eq("is_active", true),
          ]);

          if (!alive) return;
          if (matData && matData.length > 0) {
            const priceUpdates: Partial<BuildToRoofInput["prices"]> = {};
            for (const item of matData) {
              const lower = (item.name || "").toLowerCase();
              const price = Number(item.unit_price) || 0;
              if (price <= 0) continue;
              if (lower.includes("cement")) priceUpdates.cement_per_bag = price;
              else if (
                lower.includes("sand") &&
                (lower.includes("trip") || lower.includes("tipper"))
              )
                priceUpdates.sand_per_trip = price;
              else if (lower.includes("sand")) priceUpdates.sand_per_m3 = price;
              else if (
                lower.includes("granite") &&
                (lower.includes("trip") || lower.includes("tipper"))
              )
                priceUpdates.granite_per_trip = price;
              else if (lower.includes("granite"))
                priceUpdates.granite_per_m3 = price;
              else if (
                lower.includes("9-inch") ||
                lower.includes("9 inch") ||
                lower.includes("block")
              )
                priceUpdates.block_per_piece = price;
              else if (lower.includes("12mm"))
                priceUpdates.rebar_12mm_per_length = price;
              else if (lower.includes("16mm"))
                priceUpdates.rebar_16mm_per_length = price;
              else if (lower.includes("20mm"))
                priceUpdates.rebar_20mm_per_length = price;
              else if (lower.includes("25mm"))
                priceUpdates.rebar_25mm_per_length = price;
              else if (lower.includes("binding wire"))
                priceUpdates.binding_wire_per_kg = price;
              else if (lower.includes("timber"))
                priceUpdates.timber_per_m = price;
              else if (
                lower.includes("roofing sheet") ||
                lower.includes("aluminium")
              )
                priceUpdates.roofing_sheet_per_piece = price;
            }
            if (Object.keys(priceUpdates).length > 0) {
              setInput((prev) => ({
                ...prev,
                prices: { ...prev.prices, ...priceUpdates },
              }));
            }
          }

          if (labData && labData.length > 0) {
            const labourUpdates: Partial<BuildToRoofInput["labour"]> = {};
            for (const item of labData) {
              const lower = (item.role || "").toLowerCase();
              const rate = Number(item.rate_per_unit) || 0;
              if (rate <= 0) continue;
              if (lower.includes("block") || lower.includes("mason"))
                labourUpdates.blockwork_per_block = rate;
              else if (lower.includes("concrete"))
                labourUpdates.concrete_per_m3 = rate;
              else if (lower.includes("steel") || lower.includes("rebar"))
                labourUpdates.reinforcement_per_tonne = rate;
              else if (
                lower.includes("carpenter") ||
                lower.includes("formwork")
              )
                labourUpdates.formwork_per_m2 = rate;
              else if (lower.includes("roof"))
                labourUpdates.roofing_per_m2 = rate;
              else if (lower.includes("excavat"))
                labourUpdates.excavation_per_m3 = rate;
            }
            if (Object.keys(labourUpdates).length > 0) {
              setInput((prev) => ({
                ...prev,
                labour: { ...prev.labour, ...labourUpdates },
              }));
            }
          }
        } catch {
          // Retain default prices if fetch fails
        }
        if (alive) setMarketPricesLoading(false);
        return;
      }
      const [cement, sandM3, rebar] = await Promise.all([
        resolveMarketCement(marketCode),
        resolveMarketSandM3(marketCode),
        resolveMarketRebar(marketCode),
      ]);
      if (!alive) return;

      const rebarOverrides: Partial<BuildToRoofInput["prices"]> = {};
      if (rebar.overrides["rebar-12mm-per-length"] != null) {
        rebarOverrides.rebar_12mm_per_length =
          rebar.overrides["rebar-12mm-per-length"];
      }
      if (rebar.overrides["rebar-16mm-per-length"] != null) {
        rebarOverrides.rebar_16mm_per_length =
          rebar.overrides["rebar-16mm-per-length"];
      }
      if (rebar.overrides["rebar-20mm-per-length"] != null) {
        rebarOverrides.rebar_20mm_per_length =
          rebar.overrides["rebar-20mm-per-length"];
      }
      if (rebar.overrides["rebar-25mm-per-length"] != null) {
        rebarOverrides.rebar_25mm_per_length =
          rebar.overrides["rebar-25mm-per-length"];
      }

      // Resolved keys are prefilled from the market's own price book.
      // Unresolved keys are reset (never Nigerian defaults) and marked
      // "enter your local price" per the owner-approved behavior.
      const resolvedKeys = new Set<string>([
        ...(cement ? ["cement_per_bag"] : []),
        ...(sandM3 != null ? ["sand_per_m3"] : []),
        ...Object.keys(rebarOverrides),
      ]);
      const REBAR_KEYS = [
        "rebar_12mm_per_length",
        "rebar_16mm_per_length",
        "rebar_20mm_per_length",
        "rebar_25mm_per_length",
      ];
      // Every material price field that the market's own book did not
      // resolve. No Nigerian default is carried into another market's
      // estimate (owner-approved 2026-10-24); these require a local
      // price. Keys the user already entered are preserved.
      const ALL_PRICE_KEYS = Object.keys(DEFAULT_PRICES).filter(
        (k) =>
          typeof DEFAULT_PRICES[k as keyof typeof DEFAULT_PRICES] === "number",
      );
      const unresolved = ALL_PRICE_KEYS.filter((k) => !resolvedKeys.has(k));
      const missing = unresolved;
      setInput((prev) => ({
        ...prev,
        prices: {
          ...prev.prices,
          ...(cement
            ? { cement_per_bag: cement.price50kgBasis }
            : { cement_per_bag: 0 }),
          ...(sandM3 != null ? { sand_per_m3: sandM3 } : { sand_per_m3: 0 }),
          ...rebarOverrides,
          ...(Object.fromEntries(unresolved.map((k) => [k, 0])) as Partial<
            BuildToRoofInput["prices"]
          >),
        },
      }));
      setMissingLocalPrices(missing);
      marketPricesRef.current = {
        ...(cement ? { cement_per_bag: cement.price50kgBasis } : {}),
        ...(sandM3 != null ? { sand_per_m3: sandM3 } : {}),
        ...rebarOverrides,
      };
      setMarketPricesLoading(false);
      setMarketCementNote(
        cement
          ? `Cement prefilled from the ${marketCode} price book: ${cement.materialName} at ${cement.bookPrice} per ${cement.packKg} kg pack, converted to the 50 kg bag basis.`
          : `No verified cement price in the ${marketCode} book. Enter your local price in the Prices step; no default is assumed.`,
      );
      const rebarResolvedCount = Object.keys(rebarOverrides).length;
      if (rebarResolvedCount > 0) {
        setMarketRebarNote(
          `Rebar prefilled from the ${marketCode} price book (${rebarResolvedCount}/4 diameters resolved per ${resolveRebarStockLength(marketCode).lengthM} m stock length).${
            rebar.unresolved.length > 0
              ? ` Unresolved diameters (${rebar.unresolved.join(", ")}) require your local price in the Prices step.`
              : ""
          }`,
        );
      } else {
        setMarketRebarNote(
          `No verified rebar prices in the ${marketCode} book. Enter your local prices in the Prices step; no defaults are assumed.`,
        );
      }
    })().catch(() => {
      if (alive) setMarketPricesLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [marketCode]);

  const update = useCallback(
    <K extends keyof BuildToRoofInput>(key: K, value: BuildToRoofInput[K]) => {
      setInput((prev) => ({ ...prev, [key]: value }));
      // Typing a rate is a custom rate: the mode switch says so instead of
      // claiming the market book is still in use.
      if (key === "prices" || key === "labour") setUseStandardRates(false);
    },
    [],
  );

  // The market book's rates as loaded, so "Country Standard Rates" really
  // puts them back instead of only changing the wording.
  const bookRatesRef = useRef<{
    prices: BuildToRoofInput["prices"];
    labour: BuildToRoofInput["labour"];
  } | null>(null);
  const inputRef = useRef(input);
  useEffect(() => {
    inputRef.current = input;
  }, [input]);
  useEffect(() => {
    if (marketPricesLoading) return;
    bookRatesRef.current = {
      prices: { ...inputRef.current.prices },
      labour: { ...inputRef.current.labour },
    };
    setUseStandardRates(true);
  }, [marketPricesLoading]);
  const restoreBookRates = useCallback(() => {
    const book = bookRatesRef.current;
    if (book) {
      setInput((prev) => ({
        ...prev,
        prices: { ...book.prices },
        labour: { ...book.labour },
      }));
    }
    setUseStandardRates(true);
  }, []);

  // ── AI extraction: apply user-confirmed values into the existing manual
  // input state. The deterministic engine is untouched, this only fills the
  // same fields the user would have typed by hand. Manual editing in the
  // following steps remains fully available.
  const [extractionApplied, setExtractionApplied] = useState(0);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const applyExtractionPatch = useCallback(
    (
      patch: Partial<BuildToRoofInput>,
      meta: { appliedCount: number; fileName?: string },
    ) => {
      setInput((prev) => {
        // AI-extracted dimensions are validated in METRES (mirrors the
        // server clamps). If the form is in feet, convert them so the
        // engine's own ft→m pass doesn't shrink them by 3.28×.
        let normalized = patch;
        if (prev.measurement_unit === "ft") {
          const factor = 1 / 0.3048;
          normalized = {
            ...patch,
            building_length:
              patch.building_length !== undefined
                ? patch.building_length * factor
                : undefined,
            building_width:
              patch.building_width !== undefined
                ? patch.building_width * factor
                : undefined,
            floor_to_floor_height:
              patch.floor_to_floor_height !== undefined
                ? patch.floor_to_floor_height * factor
                : undefined,
            wall_thickness:
              patch.wall_thickness !== undefined
                ? patch.wall_thickness * factor
                : undefined,
            internal_wall_length:
              patch.internal_wall_length !== undefined
                ? patch.internal_wall_length * factor
                : undefined,
            roof_overhang:
              patch.roof_overhang !== undefined
                ? patch.roof_overhang * factor
                : undefined,
            openings: patch.openings?.map((o) => ({
              ...o,
              width: o.width * factor,
              height: o.height * factor,
            })),
          };
        }
        return { ...prev, ...normalized };
      });
      setExtractionApplied(meta.appliedCount);
    },
    [],
  );

  const calculate = useCallback(() => {
    if (marketPricesLoading) {
      // Run as soon as the market's prices arrive, not on the last market's.
      setCalcPending(true);
      return;
    }
    const fullInput: BuildToRoofInput = {
      ...input,
      // The engine needs the market for trips, bag size, rebar stock length
      // and to keep Nigerian rates out of other markets.
      market_code: marketCode,
      included_stages: includedStages,
    };
    const errors = validateBuildToRoofInput(fullInput);
    if (errors.length > 0) {
      setValidationErrors(errors);
      setResult(null);
      return;
    }
    setValidationErrors([]);
    let r;
    try {
      r = monitoredCalc("Build-to-Roof Estimator", () =>
        calculateBuildToRoof(fullInput),
      );
    } catch (error) {
      // A market with no price book gets a stated reason, never a total in
      // another country's currency.
      setValidationErrors([(error as Error).message]);
      setResult(null);
      return;
    }
    setResult(r);
    setPhase(4);
    trackBuildToRoofRewards();
  }, [input, includedStages, marketCode, marketPricesLoading]);

  useEffect(() => {
    if (calcPending && !marketPricesLoading) {
      setCalcPending(false);
      calculate();
    }
  }, [calcPending, marketPricesLoading, calculate]);

  // ── Step rendering ──

  // A name of only spaces is not a name.
  const canProceed = useMemo(
    () => input.project_name.trim().length > 0,
    [input.project_name],
  );
  // A visitor who arrives from a plan card keeps that plan for every other
  // tool. The estimator's own inputs are seeded from the same query by
  // planSeedFromSearch(); this hands the plan to the shared building so the
  // blockwork, plastering, tiling and paint engines measure the same house.
  useEffect(() => {
    if (!planInUrl) return;
    // setBuilding is stable. Depending on the whole context value re-ran this
    // every time the building it had just set changed, without end.
    setBuilding(createAppliedBuildingFromPreset(planInUrl.preset, "meters"));
  }, [planInUrl, setBuilding]);

  return (
    <SubscriptionGate feature="build_to_roof_estimator">
      <div className="min-h-screen bg-gradient-to-b from-muted/50 to-muted/50">
        <MarketScopeNotice />
        {/* Shared page header. The marketing mesh, shimmer, grid overlay and
            rotating tagline that used to live here were all decoration on a
            working tool, and they fought the sticky phase bar directly below.
            The photo backdrop comes from the shared header treatment, which
            carries the same identity on every tool page. */}
        {/* The heading, breadcrumbs, question set and related tools come from
            the catalogue entry through the shared shell. The planning
            disclosure below is this page's own and is more specific than the
            shell's, so the shell leaves its copy out. */}
        <ToolShell
          route="/build-to-roof-estimator"
          hideDisclaimer
          actions={
            <Link
              to="/image-estimator/"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 dark:border-white/10 dark:text-primary-foreground"
            >
              <Camera aria-hidden="true" className="h-4 w-4" />
              {t("Estimate from a photo")}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          }
        >
          <div className="max-w-6xl mx-auto px-4 pt-3">
            <Link
              to="/mathematical-plan-elevation"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:border-primary/40"
            >
              <Ruler aria-hidden="true" className="h-4 w-4 text-primary" />
              Open manual-dimension elevation (no AI drawing analysis)
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>

          {/* Premium sticky 4-Phase progress bar with direct jump */}
          <div className="sticky top-16 z-30 border-b border-border bg-background/95 backdrop-blur-lg shadow-sm">
            <div className="max-w-6xl mx-auto px-3 sm:px-4">
              {/* Wraps instead of scrolling with a hidden scrollbar, so every
                  phase stays visible on a phone. */}
              <nav
                aria-label="Estimate phases"
                className="flex flex-wrap items-center gap-1.5 py-2.5 sm:py-3"
              >
                {PHASES.map((p) => {
                  const Icon = p.icon;
                  const isActive = p.id === phase;
                  const isDone = p.id < phase;
                  return (
                    <Button
                      variant="ghost"
                      key={p.id}
                      aria-current={isActive ? "step" : undefined}
                      onClick={() => {
                        if (p.id === 4) {
                          calculate();
                        } else {
                          setPhase(p.id as 1 | 2 | 3 | 4);
                        }
                      }}
                      className={`flex items-center gap-2 rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 ${
                        isActive
                          ? "bg-gradient-to-r from-primary to-primary-light text-primary-foreground shadow-md shadow-brand-purple/20 scale-[1.02]"
                          : isDone
                            ? "bg-primary/10 text-brand-purple hover:bg-primary/15"
                            : "text-muted-foreground hover:bg-muted/60"
                      }`}
                    >
                      <div
                        className={`flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold ${
                          isActive
                            ? "bg-primary-foreground text-primary"
                            : isDone
                              ? "bg-brand-purple text-primary-foreground"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {isDone ? (
                          <Check className="w-3 h-3 stroke-[3]" />
                        ) : (
                          p.id
                        )}
                      </div>
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="hidden md:inline">{p.title}</span>
                      <span className="md:hidden">{p.shortTitle}</span>
                    </Button>
                  );
                })}
              </nav>

              {/* Progress line with glow */}
              <div className="h-1 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-primary to-accent-green transition-all duration-500 ease-out animate-progress-glow rounded-full"
                  style={{ width: `${(phase / 4) * 100}%` }}
                />
              </div>

              {/* Draft status & quick actions */}
              <div className="flex items-center justify-between text-xs text-muted-foreground py-1.5 px-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="font-medium text-foreground/80">
                    {hasSavedDraft
                      ? "Draft saved locally"
                      : "Auto-saving draft..."}
                  </span>
                  {lastSavedAt && (
                    <span className="text-xs text-muted-foreground/70 hidden sm:inline">
                      (last saved{" "}
                      {new Date(lastSavedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      )
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm(
                        "Start fresh? This will reset all current specifications.",
                      )
                    ) {
                      clearDraft();
                      setInput({
                        project_name: "",
                        location: "",
                        building_type: "bungalow",
                        number_of_floors: 1,
                        measurement_unit: "m",
                        building_length: 15,
                        building_width: 10,
                        floor_to_floor_height: 3,
                        wall_thickness: 0.225,
                        internal_wall_length: 25,
                        internal_wall_thickness: 0.15,
                        openings: [],
                        openingGroups: [
                          {
                            category: "internal_door",
                            label: "Internal doors",
                            widthMm: 900,
                            heightMm: 2100,
                            count: 4,
                          },
                          {
                            category: "window",
                            label: "Windows",
                            widthMm: 1200,
                            heightMm: 1200,
                            count: 6,
                          },
                        ],
                        foundation_type: "strip_footing",
                        foundation_depth: 0.9,
                        foundation_width: 0.675,
                        footing_thickness: 0.225,
                        blinding_thickness: 0.075,
                        hardcore_thickness: 0.15,
                        dpc_length: 50,
                        block_size: "9inch",
                        block_length: 18,
                        block_height: 9,
                        block_width: 9,
                        concrete_mix_cement: 1,
                        concrete_mix_sand: 2,
                        concrete_mix_granite: 4,
                        mortar_mix_cement: 1,
                        mortar_mix_sand: 6,
                        roof_type: "gable",
                        roof_pitch_degrees: 25,
                        roof_overhang: 0.6,
                        roofing_material: "long_span_aluminium",
                        structural_members: [],
                        has_engineer_schedule: false,
                        wastage: bridgedWastage,
                        market_code: marketCode,
                        // Back to this market's own figures, not Nigeria's.
                        prices:
                          marketCode === "NG"
                            ? DEFAULT_PRICES
                            : {
                                ...ZERO_PRICES,
                                ...marketPricesRef.current,
                              },
                        labour:
                          marketCode === "NG" ? DEFAULT_LABOUR : ZERO_LABOUR,
                        contingency_percent: 5,
                        included_stages: {
                          foundation: true,
                          walls: true,
                          roof: true,
                        },
                      });
                      setIncludedStages({
                        foundation: true,
                        walls: true,
                        roof: true,
                      });
                      setResult(null);
                      setPhase(1);
                    }
                  }}
                  className="text-xs font-medium text-muted-foreground hover:text-brand-purple hover:underline"
                >
                  {t("Start fresh")}
                </button>
              </div>
            </div>
          </div>

          <div className="max-w-6xl mx-auto px-4 py-4 sm:py-6">
            {/* Restored draft banner */}
            {isRestored && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-xs sm:text-sm text-foreground shadow-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>
                    {t("We restored your previous calculation draft.")}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      clearDraft();
                      setResult(null);
                      setPhase(1);
                    }}
                    className="font-semibold text-brand-purple hover:underline"
                  >
                    {t("Start fresh")}
                  </button>
                  <button
                    type="button"
                    onClick={dismissRestored}
                    className="text-muted-foreground hover:text-foreground text-xs"
                  >
                    {t("Dismiss")}
                  </button>
                </div>
              </div>
            )}

            {/* Phase content */}
            {result && phase === 4 ? (
              <EstimateResult
                result={result}
                embedded={embedded}
                missingLocalPrices={missingLocalPrices}
                onBack={() => {
                  setResult(null);
                  setPhase(3);
                }}
              />
            ) : (
              <>
                <div
                  key={phase}
                  ref={phaseBodyRef}
                  className="animate-step-slide-in space-y-6"
                >
                  <PhaseSectionNav containerRef={phaseBodyRef} phase={phase} />
                  {/* Phase 1: Building Footprint & Envelope */}
                  {phase === 1 && (
                    <div className="space-y-6">
                      <div className="space-y-4">
                        <SectionCard
                          title={t("Project Information")}
                          icon={Home}
                        >
                          <div className="grid md:grid-cols-2 gap-4">
                            {/* Regional Construction Typology banner */}
                            <div
                              className="md:col-span-2 rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm"
                              data-testid="regional-construction-typology"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-semibold text-foreground">
                                  Regional Structural Typology: {typology.name}
                                </p>
                                <span className="rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                                  {typology.applicableStandards}
                                </span>
                              </div>
                              <div className="mt-2.5 grid gap-2 sm:grid-cols-2 text-xs text-muted-foreground">
                                <div>
                                  <span className="font-medium text-foreground">
                                    Structural System:
                                  </span>{" "}
                                  {typology.primaryStructuralSystem}
                                </div>
                                <div>
                                  <span className="font-medium text-foreground">
                                    Wall Assembly:
                                  </span>{" "}
                                  {typology.wallTypology}
                                </div>
                                <div>
                                  <span className="font-medium text-foreground">
                                    Foundation Typology:
                                  </span>{" "}
                                  {typology.foundationTypology}
                                </div>
                                <div>
                                  <span className="font-medium text-foreground">
                                    Roof System:
                                  </span>{" "}
                                  {typology.roofTypology}
                                </div>
                              </div>
                              {/* Wall Methodology Details */}
                              <div className="mt-3 border-t border-primary/15 pt-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-1">
                                  <p className="font-semibold text-foreground">
                                    Wall Construction Methodology (
                                    {wallMethodology.marketCode})
                                  </p>
                                  <span className="text-[11px] text-muted-foreground font-mono">
                                    {wallMethodology.source}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {wallMethodology.methodSummary}
                                </p>
                                <div className="mt-2 grid gap-2 sm:grid-cols-3 text-xs text-muted-foreground">
                                  <div className="rounded bg-background/60 p-2 border border-border/40">
                                    <span className="block font-medium text-foreground">
                                      Foundation Wall:
                                    </span>
                                    <span>
                                      {
                                        wallMethodology.foundationWall
                                          .description
                                      }{" "}
                                      (
                                      {
                                        wallMethodology.foundationWall
                                          .thicknessMm
                                      }{" "}
                                      mm)
                                    </span>
                                  </div>
                                  <div className="rounded bg-background/60 p-2 border border-border/40">
                                    <span className="block font-medium text-foreground">
                                      External Wall:
                                    </span>
                                    <span>
                                      {wallMethodology.externalWall.description}{" "}
                                      (
                                      {wallMethodology.externalWall.thicknessMm}{" "}
                                      mm)
                                    </span>
                                  </div>
                                  <div className="rounded bg-background/60 p-2 border border-border/40">
                                    <span className="block font-medium text-foreground">
                                      Partition Wall:
                                    </span>
                                    <span>
                                      {
                                        wallMethodology.partitionWall
                                          .description
                                      }{" "}
                                      (
                                      {
                                        wallMethodology.partitionWall
                                          .thicknessMm
                                      }{" "}
                                      mm)
                                    </span>
                                  </div>
                                </div>
                                {wallMethodology.framingNote && (
                                  <div className="mt-2 text-[11px] text-muted-foreground">
                                    <span className="font-medium text-foreground">
                                      Framing Note:
                                    </span>{" "}
                                    {wallMethodology.framingNote}
                                  </div>
                                )}
                              </div>
                              <p className="mt-2.5 text-xs italic text-muted-foreground">
                                {typology.disclaimer}
                              </p>
                            </div>
                            <Field
                              label="Project name"
                              type="text"
                              value={input.project_name}
                              onChange={(v) => update("project_name", v)}
                              placeholder="e.g. 3-Bedroom Bungalow"
                            />
                            <Field
                              label="Location"
                              type="text"
                              value={input.location}
                              onChange={(v) => update("location", v)}
                              placeholder="e.g. Your City"
                            />
                            <div className="md:col-span-2">
                              <BuildingTemplateSelector
                                marketCode={marketCode}
                                selectedPresetId={selectedPresetId}
                                unit={
                                  input.measurement_unit === "ft"
                                    ? "feet"
                                    : "meters"
                                }
                                onSelectPreset={(preset, footprint) => {
                                  setSelectedPresetId(preset.id);
                                  const perUnit =
                                    input.measurement_unit === "ft"
                                      ? 1 / 0.3048
                                      : 1;
                                  setInput((prev) => ({
                                    ...prev,
                                    project_name:
                                      prev.project_name || preset.label,
                                    building_type:
                                      footprint.buildingType as BuildingType,
                                    building_length: parseFloat(
                                      (footprint.lengthM * perUnit).toFixed(1),
                                    ),
                                    building_width: parseFloat(
                                      (footprint.widthM * perUnit).toFixed(1),
                                    ),
                                    number_of_floors: footprint.storeys,
                                    floor_to_floor_height: parseFloat(
                                      (footprint.wallHeightM * perUnit).toFixed(
                                        1,
                                      ),
                                    ),
                                    wall_thickness: parseFloat(
                                      (
                                        footprint.wallThicknessM * perUnit
                                      ).toFixed(3),
                                    ),
                                    roof_pitch_degrees: footprint.roofPitchDeg,
                                    roof_type: footprint.roofType,
                                  }));
                                }}
                                onClear={() => setSelectedPresetId("")}
                                onApplyMeasuredBuilding={(envelope) => {
                                  const perUnit =
                                    input.measurement_unit === "ft"
                                      ? 1 / 0.3048
                                      : 1;
                                  setInput((prev) => ({
                                    ...prev,
                                    building_length: parseFloat(
                                      (envelope.lengthM * perUnit).toFixed(1),
                                    ),
                                    building_width: parseFloat(
                                      (envelope.widthM * perUnit).toFixed(1),
                                    ),
                                    ...(envelope.heightM !== null
                                      ? {
                                          floor_to_floor_height: parseFloat(
                                            (
                                              envelope.heightM * perUnit
                                            ).toFixed(1),
                                          ),
                                        }
                                      : {}),
                                  }));
                                }}
                              />
                            </div>
                            <SelectField
                              label="Building type"
                              value={input.building_type}
                              onChange={(v) =>
                                update("building_type", v as BuildingType)
                              }
                              options={BUILDING_TYPES}
                            />
                            <SelectField
                              label="Takeoff assembly"
                              value={
                                input.structural_typology ??
                                resolveDefaultTypology(marketCode)
                              }
                              onChange={(v) =>
                                update(
                                  "structural_typology",
                                  v as StructuralTypologyType,
                                )
                              }
                              options={[
                                {
                                  value: "rc_frame_block_infill",
                                  label: "RC frame + block infill",
                                },
                                {
                                  value: "north_american_timber",
                                  label: "Light-frame timber",
                                },
                                {
                                  value: "light_gauge_steel",
                                  label: "Light-gauge steel",
                                },
                                {
                                  value: "european_cavity_wall",
                                  label: "Insulated cavity wall",
                                },
                              ]}
                              hint="Regional default is only a starting point. Confirm the actual drawing assembly."
                            />
                            <Field
                              label="Number of floors"
                              help="floors"
                              type="number"
                              value={input.number_of_floors}
                              onChange={(v) =>
                                update("number_of_floors", parseInt(v) || 1)
                              }
                            />
                          </div>
                        </SectionCard>
                      </div>
                      <SectionCard
                        title={t("Building Dimensions")}
                        icon={Ruler}
                      >
                        <div className="flex items-center gap-2 mb-4">
                          <span className="text-sm font-medium text-muted-foreground">
                            Measurement unit:
                          </span>
                          <div className="inline-flex rounded-lg border border-border overflow-hidden">
                            <Button
                              variant="ghost"
                              onClick={() => {
                                if (input.measurement_unit === "ft") {
                                  // Convert EVERY ft-mappable field to m, the
                                  // engine reads all of them in the active unit.
                                  setInput((prev) => ({
                                    ...convertBuildToRoofUnits(prev, 0.3048),
                                    measurement_unit: "m" as const,
                                  }));
                                }
                              }}
                              className={`px-3 py-1.5 text-sm font-medium ${input.measurement_unit === "m" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted/50"}`}
                            >
                              {t("Meters (m)")}
                            </Button>
                            <Button
                              variant="ghost"
                              onClick={() => {
                                if (input.measurement_unit === "m") {
                                  // Convert EVERY ft-mappable field to ft, the
                                  // engine reads all of them in the active unit.
                                  setInput((prev) => ({
                                    ...convertBuildToRoofUnits(
                                      prev,
                                      1 / 0.3048,
                                    ),
                                    measurement_unit: "ft" as const,
                                  }));
                                }
                              }}
                              className={`px-3 py-1.5 text-sm font-medium ${input.measurement_unit === "ft" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted/50"}`}
                            >
                              {t("Feet (ft)")}
                            </Button>
                          </div>
                        </div>
                        <div className="grid md:grid-cols-3 gap-4">
                          <Field
                            label="Building length"
                            unit={input.measurement_unit}
                            value={input.building_length}
                            onChange={(v) =>
                              update("building_length", parseFloat(v) || 0)
                            }
                            step="0.1"
                          />
                          <Field
                            label="Building width"
                            unit={input.measurement_unit}
                            value={input.building_width}
                            onChange={(v) =>
                              update("building_width", parseFloat(v) || 0)
                            }
                            step="0.1"
                          />
                          <Field
                            label="Floor-to-floor height"
                            help="floor-to-floor-height"
                            unit={input.measurement_unit}
                            value={input.floor_to_floor_height}
                            onChange={(v) =>
                              update(
                                "floor_to_floor_height",
                                parseFloat(v) || 0,
                              )
                            }
                            step="0.1"
                          />
                          <Field
                            label="External wall thickness"
                            help="wall-thickness"
                            unit={input.measurement_unit}
                            value={input.wall_thickness}
                            onChange={(v) =>
                              update("wall_thickness", parseFloat(v) || 0)
                            }
                            step="0.025"
                          />
                          <Field
                            label="Internal wall total length"
                            unit={input.measurement_unit}
                            value={input.internal_wall_length}
                            onChange={(v) =>
                              update("internal_wall_length", parseFloat(v) || 0)
                            }
                            step="0.5"
                          />
                          <Field
                            label="Internal wall thickness"
                            unit={input.measurement_unit}
                            value={input.internal_wall_thickness}
                            onChange={(v) =>
                              update(
                                "internal_wall_thickness",
                                parseFloat(v) || 0,
                              )
                            }
                            step="0.025"
                          />
                        </div>
                        <div className="mt-4 rounded-xl bg-blue-50 border border-blue-100 p-3 sm:p-4 flex items-start gap-2 dark:bg-blue-950/30 dark:border-blue-900">
                          <Info
                            aria-hidden="true"
                            className="w-4 h-4 text-blue-500 mt-0.5 shrink-0"
                          />
                          <p className="text-xs text-blue-700 dark:text-blue-300">
                            Enter the total length of all internal partition
                            walls combined. This is used for block and mortar
                            calculations.
                          </p>
                        </div>
                      </SectionCard>
                      <SectionCard
                        title={t("Door & Window Openings")}
                        icon={FolderOpen}
                      >
                        <p className="text-sm text-muted-foreground mb-4">
                          Openings are used only as wall deductions. Door/window
                          purchase and installation costs are NOT included in
                          the Build-to-Roof total.
                        </p>
                        <div className="space-y-4">
                          {(
                            [
                              { key: "window", label: "Windows" },
                              {
                                key: "internal_door",
                                label: "Internal doors",
                              },
                              {
                                key: "entrance_door",
                                label: "Entrance / security doors",
                              },
                            ] as const
                          ).map(({ key, label }) => {
                            const groups = input.openingGroups ?? [];
                            const rows = groups
                              .map((g, idx) => ({ g, idx }))
                              .filter((r) => r.g.category === key);
                            const count = rows.reduce(
                              (t, r) => t + (r.g.count || 0),
                              0,
                            );
                            const area = rows.reduce(
                              (t, r) =>
                                t +
                                ((r.g.widthMm * r.g.heightMm) / 1e6) *
                                  (r.g.count || 0),
                              0,
                            );
                            const setAt = (
                              idx: number,
                              patch: Partial<OpeningGroup>,
                            ) => {
                              update(
                                "openingGroups",
                                groups.map((g, i) =>
                                  i === idx ? { ...g, ...patch } : g,
                                ),
                              );
                            };
                            return (
                              <div
                                key={key}
                                className="rounded-xl border border-border/50 bg-muted/30 p-3 space-y-2"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <h4 className="text-sm font-semibold text-foreground">
                                    {t(label)}
                                  </h4>
                                  <span className="text-xs text-muted-foreground">
                                    {count} total, {area.toFixed(2)} m²
                                  </span>
                                </div>
                                {rows.length === 0 && (
                                  <p className="text-xs text-muted-foreground">
                                    None entered yet.
                                  </p>
                                )}
                                {rows.map(({ g, idx }) => (
                                  <div
                                    key={g.id ?? `row-${idx}`}
                                    className="grid grid-cols-2 md:grid-cols-5 gap-2 sm:gap-3 items-end"
                                  >
                                    <Field
                                      label={t("Label")}
                                      value={g.label ?? ""}
                                      onChange={(v) => setAt(idx, { label: v })}
                                    />
                                    <Field
                                      label="Width (mm)"
                                      value={g.widthMm}
                                      onChange={(v) =>
                                        setAt(idx, {
                                          widthMm: parseFloat(v) || 0,
                                        })
                                      }
                                    />
                                    <Field
                                      label="Height (mm)"
                                      value={g.heightMm}
                                      onChange={(v) =>
                                        setAt(idx, {
                                          heightMm: parseFloat(v) || 0,
                                        })
                                      }
                                    />
                                    <Field
                                      label={t("Count")}
                                      value={g.count}
                                      onChange={(v) =>
                                        setAt(idx, {
                                          count: parseInt(v) || 0,
                                        })
                                      }
                                    />
                                    <Button
                                      variant="ghost"
                                      onClick={() =>
                                        update(
                                          "openingGroups",
                                          // Every remaining row gets a fixed
                                          // id, so its fields keep their own
                                          // values after the deletion.
                                          withRowIds(
                                            groups.filter((_, i) => i !== idx),
                                          ),
                                        )
                                      }
                                      className="text-sm text-red-500 hover:text-red-700 font-medium"
                                    >
                                      {t("Remove")}
                                    </Button>
                                  </div>
                                ))}
                                <Button
                                  variant="ghost"
                                  onClick={() =>
                                    update("openingGroups", [
                                      ...groups,
                                      {
                                        id: newRowId(),
                                        category: key,
                                        label: "",
                                        widthMm:
                                          key === "window"
                                            ? 1200
                                            : key === "internal_door"
                                              ? 900
                                              : 1000,
                                        heightMm:
                                          key === "window" ? 1200 : 2100,
                                        count: 1,
                                      },
                                    ])
                                  }
                                  className="text-sm text-brand-purple hover:text-brand-purple-dark font-medium flex items-center gap-1"
                                >
                                  + {t("Add size")}
                                </Button>
                              </div>
                            );
                          })}
                        </div>
                      </SectionCard>
                      <SectionCard
                        title={t("Upload Architectural Drawing (Optional)")}
                        icon={Upload}
                      >
                        <ConstructionExtractionPanel
                          currentOpenings={input.openings}
                          onApply={applyExtractionPatch}
                        />
                        {extractionApplied > 0 && (
                          <div className="mt-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900 p-3 flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                            <span className="text-sm text-emerald-700 dark:text-emerald-300">
                              {extractionApplied} confirmed value
                              {extractionApplied === 1 ? "" : "s"} added to your
                              estimate. Review and adjust them in the next
                              steps, or calculate now.
                            </span>
                          </div>
                        )}
                      </SectionCard>
                    </div>
                  )}

                  {/* Phase 2: Assemblies (Modular / Toggleable) */}
                  {phase === 2 && (
                    <div className="space-y-6">
                      <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                          <div>
                            <h3 className="text-base sm:text-lg font-bold text-foreground">
                              {t("Modular Assemblies Configuration")}
                            </h3>
                            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                              Include or skip specific building stages. You can
                              customize which assemblies to quantify (e.g. Roof
                              only, Foundation only, or Full Build).
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center rounded-md bg-brand-purple/10 px-2.5 py-1 text-xs font-semibold text-brand-purple">
                              {
                                [
                                  includedStages.foundation,
                                  includedStages.walls,
                                  includedStages.roof,
                                ].filter(Boolean).length
                              }{" "}
                              of 3 Assemblies Active
                            </span>
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                          {/* Foundation toggle */}
                          <div
                            role="button"
                            tabIndex={0}
                            aria-pressed={includedStages.foundation}
                            onClick={() => toggleStage("foundation")}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                toggleStage("foundation");
                              }
                            }}
                            className={`cursor-pointer rounded-xl border p-4 transition-all duration-200 ${
                              includedStages.foundation
                                ? "border-brand-purple/50 bg-brand-purple/5 shadow-xs"
                                : "border-border/60 bg-muted/20 opacity-60 hover:opacity-80"
                            }`}
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <Layers
                                  className={`w-4 h-4 ${
                                    includedStages.foundation
                                      ? "text-brand-purple"
                                      : "text-muted-foreground"
                                  }`}
                                />
                                <span className="text-sm font-bold text-foreground">
                                  {t("Foundation")}
                                </span>
                              </div>
                              <span
                                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                                  includedStages.foundation
                                    ? "bg-brand-purple text-primary-foreground"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {includedStages.foundation
                                  ? "Included"
                                  : "Skipped"}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Excavation, footing concrete, blinding, hardcore
                              fill & DPC.
                            </p>
                          </div>

                          {/* Walls toggle */}
                          <div
                            role="button"
                            tabIndex={0}
                            aria-pressed={includedStages.walls}
                            onClick={() => toggleStage("walls")}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                toggleStage("walls");
                              }
                            }}
                            className={`cursor-pointer rounded-xl border p-4 transition-all duration-200 ${
                              includedStages.walls
                                ? "border-brand-purple/50 bg-brand-purple/5 shadow-xs"
                                : "border-border/60 bg-muted/20 opacity-60 hover:opacity-80"
                            }`}
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <Settings
                                  className={`w-4 h-4 ${
                                    includedStages.walls
                                      ? "text-brand-purple"
                                      : "text-muted-foreground"
                                  }`}
                                />
                                <span className="text-sm font-bold text-foreground">
                                  {t("Superstructure Walls")}
                                </span>
                              </div>
                              <span
                                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                                  includedStages.walls
                                    ? "bg-brand-purple text-primary-foreground"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {includedStages.walls ? "Included" : "Skipped"}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              External & internal blockwork, mortar joints,
                              lintels & window deductions.
                            </p>
                          </div>

                          {/* Roof toggle */}
                          <div
                            role="button"
                            tabIndex={0}
                            aria-pressed={includedStages.roof}
                            onClick={() => toggleStage("roof")}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                toggleStage("roof");
                              }
                            }}
                            className={`cursor-pointer rounded-xl border p-4 transition-all duration-200 ${
                              includedStages.roof
                                ? "border-brand-purple/50 bg-brand-purple/5 shadow-xs"
                                : "border-border/60 bg-muted/20 opacity-60 hover:opacity-80"
                            }`}
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <Building2
                                  className={`w-4 h-4 ${
                                    includedStages.roof
                                      ? "text-brand-purple"
                                      : "text-muted-foreground"
                                  }`}
                                />
                                <span className="text-sm font-bold text-foreground">
                                  {t("Roofing & Trusses")}
                                </span>
                              </div>
                              <span
                                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                                  includedStages.roof
                                    ? "bg-brand-purple text-primary-foreground"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {includedStages.roof ? "Included" : "Skipped"}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Timber trusses, rafters, purlins, facial boards &
                              covering sheets.
                            </p>
                          </div>
                        </div>
                      </div>

                      {includedStages.foundation ? (
                        <SectionCard
                          title={t("Foundation Details")}
                          icon={Layers}
                        >
                          <div className="grid md:grid-cols-3 gap-4">
                            <SelectField
                              label="Foundation type"
                              value={input.foundation_type}
                              onChange={(v) =>
                                update("foundation_type", v as FoundationType)
                              }
                              options={FOUNDATION_TYPES}
                            />
                            {input.foundation_type !== "strip_footing" && (
                              <p className="text-xs text-amber-600 dark:text-amber-400 mt-1.5">
                                Quantities are modelled on continuous
                                strip-footing geometry. For pad, raft or pile
                                foundations, treat the excavation, concrete and
                                blockwork figures as strip-footing equivalents,
                                verify with your engineer.
                              </p>
                            )}
                            <Field
                              label="Foundation depth"
                              unit={input.measurement_unit}
                              value={input.foundation_depth}
                              onChange={(v) =>
                                update("foundation_depth", parseFloat(v) || 0)
                              }
                              step="0.1"
                            />
                            <Field
                              label="Foundation width"
                              unit={input.measurement_unit}
                              value={input.foundation_width}
                              onChange={(v) =>
                                update("foundation_width", parseFloat(v) || 0)
                              }
                              step="0.025"
                            />
                            <Field
                              label="Footing thickness"
                              unit={input.measurement_unit}
                              value={input.footing_thickness}
                              onChange={(v) =>
                                update("footing_thickness", parseFloat(v) || 0)
                              }
                              step="0.025"
                            />
                            <Field
                              label="Blinding thickness"
                              unit={input.measurement_unit}
                              value={input.blinding_thickness}
                              onChange={(v) =>
                                update("blinding_thickness", parseFloat(v) || 0)
                              }
                              step="0.025"
                            />
                            <Field
                              label="Hardcore thickness"
                              unit={input.measurement_unit}
                              value={input.hardcore_thickness}
                              onChange={(v) =>
                                update("hardcore_thickness", parseFloat(v) || 0)
                              }
                              step="0.025"
                            />
                            <Field
                              label="DPC length"
                              unit={input.measurement_unit}
                              value={input.dpc_length}
                              onChange={(v) =>
                                update("dpc_length", parseFloat(v) || 0)
                              }
                            />
                          </div>
                        </SectionCard>
                      ) : (
                        <div className="rounded-xl border border-dashed border-border/80 bg-muted/20 p-4 text-xs text-muted-foreground flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Layers className="w-4 h-4 text-muted-foreground" />
                            <span>
                              Foundation & Substructure is currently excluded
                              from calculation.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleStage("foundation")}
                            className="font-semibold text-brand-purple hover:underline"
                          >
                            {t("Include Foundation")}
                          </button>
                        </div>
                      )}

                      {includedStages.walls ? (
                        <div className="space-y-4">
                          <SectionCard
                            title={t("Block Specification")}
                            icon={Settings}
                          >
                            <div
                              data-testid="btr-block-tip"
                              className="col-span-full -mt-2 mb-2 rounded-lg bg-blue-50 border border-blue-100 p-2.5 dark:bg-blue-950/30 dark:border-blue-900"
                            >
                              <p className="text-xs text-blue-600 dark:text-blue-400">
                                <strong>
                                  Common block sizes in your market:
                                </strong>{" "}
                                {marketCode === "NG"
                                  ? "9-inch (hollow), foundations & external load-bearing walls · 6-inch (hollow or solid), internal partitions · 5-inch (solid only), non-load-bearing partitions"
                                  : marketUnitSizes &&
                                      marketUnitSizes.length > 0
                                    ? marketUnitSizes.join(" · ")
                                    : `No verified masonry sizes for ${marketCode}. Enter your local block length, height and thickness below.`}
                              </p>
                              {marketBlockNote && (
                                <p className="mt-1 text-xs text-blue-600 dark:text-blue-400">
                                  {marketBlockNote}
                                </p>
                              )}
                            </div>
                            <div className="grid md:grid-cols-4 gap-4">
                              <SelectField
                                label="Block size"
                                value={input.block_size}
                                onChange={(v) => {
                                  const size = v as BlockSize;
                                  const dims: Record<
                                    string,
                                    [number, number, number]
                                  > = {
                                    "9inch": [18, 9, 9],
                                    "6inch": [18, 9, 6],
                                    "5inch": [18, 9, 5],
                                  };
                                  const d = dims[v] || [18, 9, 9];
                                  setInput((prev) => ({
                                    ...prev,
                                    block_size: size,
                                    block_length: d[0],
                                    block_height: d[1],
                                    block_width: d[2],
                                  }));
                                }}
                                options={BLOCK_SIZES}
                              />
                              <Field
                                label="Block length"
                                unit="in"
                                value={input.block_length}
                                onChange={(v) =>
                                  update("block_length", parseFloat(v) || 0)
                                }
                              />
                              <Field
                                label="Block height"
                                unit="in"
                                value={input.block_height}
                                onChange={(v) =>
                                  update("block_height", parseFloat(v) || 0)
                                }
                              />
                              <Field
                                label="Block width"
                                unit="in"
                                value={input.block_width}
                                onChange={(v) =>
                                  update("block_width", parseFloat(v) || 0)
                                }
                              />
                            </div>
                          </SectionCard>
                          <SectionCard
                            title={t("Concrete Mix Ratio")}
                            icon={Settings}
                          >
                            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                              <Field
                                label="Cement (parts)"
                                value={input.concrete_mix_cement}
                                onChange={(v) =>
                                  update(
                                    "concrete_mix_cement",
                                    parseFloat(v) || 1,
                                  )
                                }
                              />
                              <Field
                                label="Sand (parts)"
                                value={input.concrete_mix_sand}
                                onChange={(v) =>
                                  update(
                                    "concrete_mix_sand",
                                    parseFloat(v) || 1,
                                  )
                                }
                              />
                              <Field
                                label="Granite (parts)"
                                value={input.concrete_mix_granite}
                                onChange={(v) =>
                                  update(
                                    "concrete_mix_granite",
                                    parseFloat(v) || 1,
                                  )
                                }
                              />
                            </div>
                            <p className="mt-2 text-xs text-muted-foreground">
                              Current ratio: {input.concrete_mix_cement}:
                              {input.concrete_mix_sand}:
                              {input.concrete_mix_granite} (assumed budgeting
                              mix, not a structural specification. Use the mix
                              specified by your engineer's design).
                            </p>
                            <div className="mt-4 space-y-2">
                              <p className="text-xs font-semibold text-foreground">
                                {t("Blinding mix (lean)")}
                              </p>
                              <div className="grid grid-cols-3 gap-4">
                                {(
                                  [
                                    ["blinding_mix_cement", "Cement", 1],
                                    ["blinding_mix_sand", "Sand", 3],
                                    ["blinding_mix_granite", "Granite", 6],
                                  ] as const
                                ).map(([key, label, fallback]) => (
                                  <Field
                                    key={key}
                                    label={`Blinding ${label.toLowerCase()} (parts)`}
                                    value={input[key] ?? fallback}
                                    onChange={(v) =>
                                      update(key, parseFloat(v) || 0)
                                    }
                                  />
                                ))}
                              </div>
                            </div>
                            <div className="mt-4 space-y-2">
                              <label className="flex items-center gap-2 text-xs font-semibold text-foreground">
                                <input
                                  type="checkbox"
                                  data-testid="btr-frame-mix-toggle"
                                  checked={input.frame_mix_cement !== undefined}
                                  onChange={(e) =>
                                    setInput((prev) => ({
                                      ...prev,
                                      frame_mix_cement: e.target.checked
                                        ? prev.concrete_mix_cement
                                        : undefined,
                                      frame_mix_sand: e.target.checked
                                        ? prev.concrete_mix_sand
                                        : undefined,
                                      frame_mix_granite: e.target.checked
                                        ? prev.concrete_mix_granite
                                        : undefined,
                                    }))
                                  }
                                />
                                {t(
                                  "Separate mix for columns, beams and lintels",
                                )}
                              </label>
                              {input.frame_mix_cement !== undefined && (
                                <div className="grid grid-cols-3 gap-4">
                                  {(
                                    [
                                      ["frame_mix_cement", "Cement"],
                                      ["frame_mix_sand", "Sand"],
                                      ["frame_mix_granite", "Granite"],
                                    ] as const
                                  ).map(([key, label]) => (
                                    <Field
                                      key={key}
                                      label={`Frame ${label.toLowerCase()} (parts)`}
                                      value={input[key] ?? ""}
                                      onChange={(v) =>
                                        update(key, parseFloat(v) || 0)
                                      }
                                    />
                                  ))}
                                </div>
                              )}
                            </div>
                          </SectionCard>
                          <SectionCard
                            title={t("Mortar Mix Ratio")}
                            icon={Settings}
                          >
                            <div className="grid grid-cols-2 gap-4">
                              <Field
                                label="Cement (parts)"
                                value={input.mortar_mix_cement}
                                onChange={(v) =>
                                  update(
                                    "mortar_mix_cement",
                                    parseFloat(v) || 1,
                                  )
                                }
                              />
                              <Field
                                label="Sand (parts)"
                                value={input.mortar_mix_sand}
                                onChange={(v) =>
                                  update("mortar_mix_sand", parseFloat(v) || 1)
                                }
                              />
                            </div>
                            <p className="mt-2 text-xs text-muted-foreground">
                              Current ratio: {input.mortar_mix_cement}:
                              {input.mortar_mix_sand} (assumed budgeting mix,
                              adjust to your site practice or engineer's
                              specification).
                            </p>
                          </SectionCard>
                          <SectionCard
                            title={t("Wastage Allowances")}
                            icon={TrendingUp}
                          >
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                              <Field
                                label="Blocks"
                                unit="%"
                                value={input.wastage.blocks}
                                onChange={(v) => setWaste("blocks", v)}
                              />
                              <Field
                                label="Cement"
                                unit="%"
                                value={input.wastage.cement}
                                onChange={(v) => setWaste("cement", v)}
                              />
                              <Field
                                label="Sand"
                                unit="%"
                                value={input.wastage.sand}
                                onChange={(v) => setWaste("sand", v)}
                              />
                              <Field
                                label="Granite"
                                unit="%"
                                value={input.wastage.granite}
                                onChange={(v) => setWaste("granite", v)}
                              />
                              <Field
                                label="Reinforcement"
                                unit="%"
                                value={input.wastage.reinforcement}
                                onChange={(v) => setWaste("reinforcement", v)}
                              />
                              <Field
                                label="Timber"
                                unit="%"
                                value={input.wastage.timber}
                                onChange={(v) => setWaste("timber", v)}
                              />
                              <Field
                                label="Roofing sheets"
                                unit="%"
                                value={input.wastage.roofing_sheets}
                                onChange={(v) => setWaste("roofing_sheets", v)}
                              />
                              <Field
                                label="Hardcore"
                                unit="%"
                                value={input.wastage.hardcore}
                                onChange={(v) => setWaste("hardcore", v)}
                              />
                            </div>
                          </SectionCard>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-border/80 bg-muted/20 p-4 text-xs text-muted-foreground flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Settings className="w-4 h-4 text-muted-foreground" />
                            <span>
                              Superstructure Blockwork & Walls are currently
                              excluded from calculation.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleStage("walls")}
                            className="font-semibold text-brand-purple hover:underline"
                          >
                            {t("Include Walls")}
                          </button>
                        </div>
                      )}

                      {includedStages.roof ? (
                        <SectionCard
                          title={t("Roof Configuration")}
                          icon={Building2}
                        >
                          {/* Roof View, optional aerial imagery (Feature 2) */}
                          <div className="mb-4">
                            <RoofViewPanel />
                          </div>
                          {/* Roof Geometry Editor, editable tracing (Feature 3) */}
                          <div className="mb-4">
                            <p className="text-xs font-semibold text-muted-foreground mb-2">
                              {t("Roof Geometry (trace your roof outline)")}
                            </p>
                            <RoofGeometryEditor
                              geometry={roofGeometry}
                              onChange={setRoofGeometry}
                            />
                            <p className="text-xs text-muted-foreground mt-2">
                              Traced geometry is a visual reference only,
                              estimates use the dimensions and roof type you
                              enter below. Complex roof geometry (L-shaped,
                              T-shaped, cross-gable, intersecting hips, multiple
                              ridges or valleys) requires manual configuration
                              or future support.
                            </p>
                          </div>
                          <div className="grid md:grid-cols-3 gap-4">
                            <div>
                              <SelectField
                                label="Roof type"
                                value={input.roof_type}
                                onChange={(v) =>
                                  update("roof_type", v as RoofType)
                                }
                                options={ROOF_TYPES}
                              />
                              {input.roof_type === "custom" && (
                                <p className="text-xs text-amber-600 dark:text-amber-400 mt-1.5">
                                  Custom roofs are estimated with the explicit
                                  gable-equivalent model (2 planes, single
                                  ridge) at your entered pitch. Verify
                                  quantities manually for non-rectangular or
                                  multi-ridge roofs.
                                </p>
                              )}
                            </div>
                            <Field
                              label="Roof pitch"
                              unit="°"
                              value={input.roof_pitch_degrees}
                              onChange={(v) =>
                                update("roof_pitch_degrees", parseFloat(v) || 0)
                              }
                            />
                            <Field
                              label="Overhang"
                              unit={input.measurement_unit}
                              value={input.roof_overhang}
                              onChange={(v) =>
                                update("roof_overhang", parseFloat(v) || 0)
                              }
                              step="0.1"
                            />
                            <SelectField
                              label="Roofing material"
                              value={input.roofing_material}
                              onChange={(v) =>
                                update("roofing_material", v as RoofingMaterial)
                              }
                              options={ROOFING_MATERIALS}
                            />
                          </div>
                        </SectionCard>
                      ) : (
                        <div className="rounded-xl border border-dashed border-border/80 bg-muted/20 p-4 text-xs text-muted-foreground flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-muted-foreground" />
                            <span>
                              Roofing & Trusses are currently excluded from
                              calculation.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleStage("roof")}
                            className="font-semibold text-brand-purple hover:underline"
                          >
                            {t("Include Roof")}
                          </button>
                        </div>
                      )}

                      <div className="space-y-4">
                        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-6 dark:border-amber-900/60 dark:bg-amber-950/30">
                          <div className="flex items-start gap-3">
                            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                            <div>
                              <h3 className="font-semibold text-amber-900 mb-1 dark:text-amber-100">
                                {t("Structural Engineering Safety Boundary")}
                              </h3>
                              <p className="text-sm text-amber-800 dark:text-amber-200">
                                FRELUX does NOT design or certify foundation
                                sizes, column sizes, beam sizes, slab
                                thicknesses, or reinforcement. If you have an
                                engineer's structural schedule, enter the
                                verified dimensions below for accurate material
                                quantification. Without an engineer's schedule,
                                structural quantities cannot be reliably
                                determined and are marked as preliminary.
                              </p>
                            </div>
                          </div>
                        </div>
                        <SectionCard
                          title={t("Engineer-Supplied Structural Schedule")}
                          icon={Hammer}
                        >
                          <label className="flex items-center gap-2 mb-4 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={input.has_engineer_schedule}
                              onChange={(e) =>
                                update(
                                  "has_engineer_schedule",
                                  e.target.checked,
                                )
                              }
                              className="w-4 h-4 rounded border-border text-brand-purple focus:ring-brand-purple/20"
                            />
                            <span className="text-sm font-medium text-card-foreground">
                              {t(
                                "I have an engineer-supplied structural schedule",
                              )}
                            </span>
                          </label>
                          {input.has_engineer_schedule && (
                            <div className="space-y-3">
                              {input.structural_members.map((member, i) => (
                                <div
                                  key={member.id || `member-${i}`}
                                  className="grid grid-cols-2 md:grid-cols-6 gap-2 sm:gap-3 items-end p-3 rounded-xl bg-muted/50 border border-border/50"
                                >
                                  <div>
                                    <label
                                      htmlFor={`member-type-${i}`}
                                      className="text-xs font-medium text-muted-foreground mb-1 block"
                                    >
                                      {t("Type")}
                                    </label>
                                    <select
                                      id={`member-type-${i}`}
                                      aria-label={`Structural member ${i + 1} type`}
                                      value={member.type}
                                      onChange={(e) => {
                                        const members = [
                                          ...input.structural_members,
                                        ];
                                        members[i] = {
                                          ...member,
                                          type: e.target
                                            .value as StructuralMemberInput["type"],
                                        };
                                        update("structural_members", members);
                                      }}
                                      className="w-full rounded-lg border border-border px-2 py-1.5 text-xs"
                                    >
                                      <option value="column">
                                        {t("Column")}
                                      </option>
                                      <option value="ground_beam">
                                        {t("Ground Beam")}
                                      </option>
                                      <option value="suspended_beam">
                                        {t("Suspended Beam")}
                                      </option>
                                      <option value="ring_beam">
                                        {t("Ring Beam")}
                                      </option>
                                      <option value="lintel">
                                        {t("Lintel")}
                                      </option>
                                      <option value="slab">{t("Slab")}</option>
                                      <option value="other">
                                        {t("Other")}
                                      </option>
                                    </select>
                                  </div>
                                  <Field
                                    label="Label"
                                    value={member.label}
                                    onChange={(v) => {
                                      const members = [
                                        ...input.structural_members,
                                      ];
                                      members[i] = { ...member, label: v };
                                      update("structural_members", members);
                                    }}
                                    type="text"
                                  />
                                  <Field
                                    label={`L (${input.measurement_unit})`}
                                    value={member.length}
                                    onChange={(v) => {
                                      const members = [
                                        ...input.structural_members,
                                      ];
                                      members[i] = {
                                        ...member,
                                        length: parseFloat(v) || 0,
                                      };
                                      update("structural_members", members);
                                    }}
                                    step="0.1"
                                  />
                                  <Field
                                    label={`W (${input.measurement_unit})`}
                                    value={member.width}
                                    onChange={(v) => {
                                      const members = [
                                        ...input.structural_members,
                                      ];
                                      members[i] = {
                                        ...member,
                                        width: parseFloat(v) || 0,
                                      };
                                      update("structural_members", members);
                                    }}
                                    step="0.025"
                                  />
                                  <Field
                                    label={`D (${input.measurement_unit})`}
                                    value={member.depth}
                                    onChange={(v) => {
                                      const members = [
                                        ...input.structural_members,
                                      ];
                                      members[i] = {
                                        ...member,
                                        depth: parseFloat(v) || 0,
                                      };
                                      update("structural_members", members);
                                    }}
                                    step="0.025"
                                  />
                                  <Field
                                    label="Qty"
                                    value={member.quantity}
                                    onChange={(v) => {
                                      const members = [
                                        ...input.structural_members,
                                      ];
                                      members[i] = {
                                        ...member,
                                        quantity: parseInt(v) || 1,
                                      };
                                      update("structural_members", members);
                                    }}
                                  />
                                  <Button
                                    variant="ghost"
                                    onClick={() =>
                                      update(
                                        "structural_members",
                                        withRowIds(
                                          input.structural_members.filter(
                                            (_, idx) => idx !== i,
                                          ),
                                        ),
                                      )
                                    }
                                    className="col-span-2 md:col-span-6 text-xs text-red-500 hover:text-red-700 font-medium text-left"
                                  >
                                    {t("Remove member")}
                                  </Button>
                                </div>
                              ))}
                              <Button
                                variant="ghost"
                                onClick={() =>
                                  update("structural_members", [
                                    ...input.structural_members,
                                    {
                                      id: newRowId(),
                                      type: "column",
                                      label: "New Member",
                                      length: 3,
                                      width: 0.225,
                                      depth: 0.225,
                                      quantity: 1,
                                    },
                                  ])
                                }
                                className="text-sm text-brand-purple hover:text-brand-purple-dark font-medium"
                              >
                                + Add structural member
                              </Button>
                            </div>
                          )}
                          {!input.has_engineer_schedule && (
                            <div className="rounded-lg bg-muted/50 border border-border/50 p-4">
                              <p className="text-sm text-muted-foreground">
                                No engineer's schedule provided. Structural
                                concrete quantities will not be calculated. The
                                estimate will be labeled as{" "}
                                <span className="font-medium text-amber-600 dark:text-amber-400">
                                  preliminary
                                </span>{" "}
                                for structural items.
                              </p>
                            </div>
                          )}
                        </SectionCard>
                      </div>
                    </div>
                  )}

                  {/* Phase 3: Material & Labor Rates */}
                  {phase === 3 && (
                    <div className="space-y-6">
                      <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h3 className="text-base sm:text-lg font-bold text-foreground">
                              {t("Material & Labor Rates Mode")}
                            </h3>
                            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                              Select whether to calculate using verified country
                              market books or your own custom rates.
                            </p>
                          </div>
                          <div className="inline-flex rounded-xl border border-border bg-muted/40 p-1">
                            <button
                              type="button"
                              aria-pressed={useStandardRates}
                              data-testid="btr-rates-standard"
                              onClick={restoreBookRates}
                              className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-all ${
                                useStandardRates
                                  ? "bg-brand-purple text-primary-foreground shadow-sm"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {t("Country Standard Rates")}
                            </button>
                            <button
                              type="button"
                              aria-pressed={!useStandardRates}
                              data-testid="btr-rates-custom"
                              onClick={() => setUseStandardRates(false)}
                              className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-all ${
                                !useStandardRates
                                  ? "bg-brand-purple text-primary-foreground shadow-sm"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {t("Custom Contractor Rates")}
                            </button>
                          </div>
                        </div>

                        {useStandardRates ? (
                          <div className="mt-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-3.5 text-xs text-emerald-800 dark:text-emerald-200">
                            <div className="flex items-center gap-2 font-semibold">
                              <BadgeCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              <span>
                                Active: Country Standard Rates for {marketCode}
                              </span>
                            </div>
                            <p className="mt-1 text-emerald-700 dark:text-emerald-300">
                              The prices and labour rates below are the ones
                              loaded from the {marketCode} price book. Editing
                              any of them switches to custom rates; choosing
                              this option again puts the book rates back.
                            </p>
                          </div>
                        ) : (
                          <div className="mt-4 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-800 dark:text-amber-200">
                            <div className="flex items-center gap-2 font-semibold">
                              <SlidersHorizontal className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                              <span>Active: Custom Contractor Rates</span>
                            </div>
                            <p className="mt-1 text-amber-700 dark:text-amber-300">
                              You have changed rates from the price book, and
                              the estimate uses your figures. Choose "Country
                              Standard Rates" to put the book rates back.
                            </p>
                          </div>
                        )}
                      </div>
                      <div className="space-y-4">
                        <SectionCard
                          title={`Material Prices (${currencySymbol})`}
                          icon={DollarSign}
                        >
                          {marketCementNote && (
                            <p
                              className="mb-3 rounded-md border border-border bg-muted/40 p-2 text-xs text-muted-foreground"
                              data-testid="market-cement-note"
                            >
                              {marketCementNote}
                            </p>
                          )}
                          {marketRebarNote && (
                            <p
                              className="mb-3 rounded-md border border-border bg-muted/40 p-2 text-xs text-muted-foreground"
                              data-testid="market-rebar-note"
                            >
                              {marketRebarNote}
                            </p>
                          )}
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                            <Field
                              label="Cement per bag"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "cement_per_bag",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Block per piece"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "block_per_piece",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Sand per m³ (ref)"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "sand_per_m3",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Sand per trip (3.5m³)"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "sand_per_trip",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Granite per m³ (ref)"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "granite_per_m3",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Granite per trip (3.5m³)"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "granite_per_trip",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Reinforcement per tonne (bulk)"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "reinforcement_per_tonne",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <div className="col-span-2">
                              <p className="text-xs text-muted-foreground mb-1">
                                Rebar prices (per {rebarStockLabel(marketCode)}{" "}
                                stock length):
                              </p>
                            </div>
                            <Field
                              label={`12mm rebar per ${rebarStockLabel(marketCode)} length`}
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "rebar_12mm_per_length",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label={`16mm rebar per ${rebarStockLabel(marketCode)} length`}
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "rebar_16mm_per_length",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="20mm rebar/length"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "rebar_20mm_per_length",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label={`25mm rebar per ${rebarStockLabel(marketCode)} length`}
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "rebar_25mm_per_length",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Binding wire per kg"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "binding_wire_per_kg",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Timber per meter"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "timber_per_m",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Roofing sheet per piece"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "roofing_sheet_per_piece",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Ridge cap per meter"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "ridge_cap_per_meter",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Roofing screws per piece"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "roofing_screws_per_piece",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Fascia per meter"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "fascia_per_meter",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Long span per m² (cover area)"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "roofing_sheet_per_m2",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Long span per metre run (0.9 m cover)"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "roofing_long_span_per_m",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Partition block per piece"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "internal_block_per_piece",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="2×6 timber per meter"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "timber_2x6_per_m",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Gutter per meter"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "gutter_per_meter",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Flashing per meter"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "flashing_per_meter",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Ceiling insulation per m²"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "insulation_per_m2",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="DPC per meter"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "dpc_per_meter",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Formwork per m²"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "formwork_per_m2",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Hardcore per m³"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "hardcore_per_m3",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="DPM per m²"
                              unit={currencySymbol}
                              {...priceFieldProps(
                                "dpm_per_m2",
                                input.prices,
                                update,
                                missingLocalPrices,
                                setMissingLocalPrices,
                              )}
                            />
                            <Field
                              label="Contingency"
                              unit="%"
                              value={input.contingency_percent}
                              onChange={(v) =>
                                update(
                                  "contingency_percent",
                                  parseFloat(v) || 0,
                                )
                              }
                            />
                          </div>
                          <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                            <Info aria-hidden="true" className="w-3.5 h-3.5" />
                            <span>
                              Prices are user-configurable and not permanently
                              stored. Update with current local market rates.
                            </span>
                          </div>
                        </SectionCard>
                      </div>
                      <div className="space-y-4">
                        <SectionCard
                          title={`Task-Based Labour Rates (${currencySymbol})`}
                          icon={Users}
                        >
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                            <Field
                              label="Excavation per m³"
                              unit={currencySymbol}
                              value={input.labour.excavation_per_m3}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  excavation_per_m3: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Blockwork per block"
                              unit={currencySymbol}
                              value={input.labour.blockwork_per_block}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  blockwork_per_block: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Concrete per m³"
                              unit={currencySymbol}
                              value={input.labour.concrete_per_m3}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  concrete_per_m3: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Reinforcement per tonne"
                              unit={currencySymbol}
                              value={input.labour.reinforcement_per_tonne}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  reinforcement_per_tonne: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Formwork per m²"
                              unit={currencySymbol}
                              value={input.labour.formwork_per_m2}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  formwork_per_m2: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Roofing per m²"
                              unit={currencySymbol}
                              value={input.labour.roofing_per_m2}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  roofing_per_m2: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Blinding per m³"
                              unit={currencySymbol}
                              value={input.labour.blinding_per_m3}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  blinding_per_m3: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Hardcore per m³"
                              unit={currencySymbol}
                              value={input.labour.hardcore_per_m3}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  hardcore_per_m3: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Sand filling per m³"
                              unit={currencySymbol}
                              value={input.labour.sand_filling_per_m3}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  sand_filling_per_m3: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Compaction per m³"
                              unit={currencySymbol}
                              value={input.labour.compaction_per_m3}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  compaction_per_m3: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Backfilling per m³"
                              unit={currencySymbol}
                              value={input.labour.backfilling_per_m3}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  backfilling_per_m3: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="General labour per day"
                              unit={currencySymbol}
                              value={input.labour.general_labour_per_day}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  general_labour_per_day: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Site prep days"
                              unit="days"
                              value={input.labour.general_labour_days}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  general_labour_days: parseFloat(v) || 0,
                                })
                              }
                            />
                          </div>
                        </SectionCard>
                        <SectionCard
                          title={`Role-Based Daily/Contract Rates (${currencySymbol})`}
                          icon={Users}
                        >
                          <div className="col-span-full -mt-2 mb-2 rounded-lg bg-blue-50 border border-blue-100 p-2.5 dark:bg-blue-950/30 dark:border-blue-900">
                            <p className="text-xs text-blue-600 dark:text-blue-400">
                              <strong>Construction labour roles:</strong>{" "}
                              Foreman, supervisor and contractor are always
                              added. Bricklayer, carpenter and concrete labourer
                              days are only added when their per-block, per-m²
                              or per-m³ rate above is 0, so the same work is
                              never paid twice.
                            </p>
                          </div>
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                            <Field
                              label="Bricklayer per day"
                              unit={`${currencySymbol}/day`}
                              value={input.labour.bricklayer_per_day}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  bricklayer_per_day: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Bricklayer days"
                              unit="days"
                              value={input.labour.bricklayer_days}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  bricklayer_days: parseFloat(v) || 0,
                                })
                              }
                            />
                            <div></div>
                            <Field
                              label="Foreman per day"
                              unit={`${currencySymbol}/day`}
                              value={input.labour.foreman_per_day}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  foreman_per_day: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Foreman days"
                              unit="days"
                              value={input.labour.foreman_days}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  foreman_days: parseFloat(v) || 0,
                                })
                              }
                            />
                            <div></div>
                            <Field
                              label="Supervisor per day"
                              unit={`${currencySymbol}/day`}
                              value={input.labour.supervisor_per_day}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  supervisor_per_day: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Supervisor days"
                              unit="days"
                              value={input.labour.supervisor_days}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  supervisor_days: parseFloat(v) || 0,
                                })
                              }
                            />
                            <div></div>
                            <Field
                              label="Carpenter per day"
                              unit={`${currencySymbol}/day`}
                              value={input.labour.carpenter_per_day}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  carpenter_per_day: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Carpenter days"
                              unit="days"
                              value={input.labour.carpenter_days}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  carpenter_days: parseFloat(v) || 0,
                                })
                              }
                            />
                            <div></div>
                            <Field
                              label="Concrete labourer per day"
                              unit={`${currencySymbol}/day`}
                              value={input.labour.concrete_labourer_per_day}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  concrete_labourer_per_day: parseFloat(v) || 0,
                                })
                              }
                            />
                            <Field
                              label="Concrete labourer days"
                              unit="days"
                              value={input.labour.concrete_labourer_days}
                              onChange={(v) =>
                                update("labour", {
                                  ...input.labour,
                                  concrete_labourer_days: parseFloat(v) || 0,
                                })
                              }
                            />
                            <div></div>
                            <div className="md:col-span-3 border-t border-border/50 pt-4 mt-2">
                              <p className="text-sm font-medium text-card-foreground mb-3">
                                {t("Contractor Payment")}
                              </p>
                              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                <div>
                                  <label
                                    htmlFor="btr-contractor-fee-type"
                                    className="text-sm font-medium text-muted-foreground mb-1 block"
                                  >
                                    {t("Payment type")}
                                  </label>
                                  <select
                                    id="btr-contractor-fee-type"
                                    value={input.labour.contractor_fee_type}
                                    onChange={(e) =>
                                      update("labour", {
                                        ...input.labour,
                                        contractor_fee_type: e.target.value as
                                          "daily" | "contract" | "percent",
                                      })
                                    }
                                    className="w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground focus:border-brand-purple focus:outline-none focus:ring-2 focus:ring-brand-purple/20 transition-all"
                                  >
                                    <option value="percent">
                                      {t("Percentage of the job")}
                                    </option>
                                    <option value="contract">
                                      {t("Lump sum (contract)")}
                                    </option>
                                    <option value="daily">
                                      {t("Daily rate")}
                                    </option>
                                  </select>
                                </div>
                                {input.labour.contractor_fee_type ===
                                "percent" ? (
                                  <Field
                                    label="Contractor fee"
                                    unit="% of materials and measured labour"
                                    value={
                                      input.labour.contractor_fee_percent ?? 0
                                    }
                                    onChange={(v) =>
                                      update("labour", {
                                        ...input.labour,
                                        contractor_fee_percent:
                                          parseFloat(v) || 0,
                                      })
                                    }
                                  />
                                ) : input.labour.contractor_fee_type ===
                                  "contract" ? (
                                  <Field
                                    label="Contractor fee (lump sum)"
                                    unit={currencySymbol}
                                    value={input.labour.contractor_fee}
                                    onChange={(v) =>
                                      update("labour", {
                                        ...input.labour,
                                        contractor_fee: parseFloat(v) || 0,
                                      })
                                    }
                                  />
                                ) : (
                                  <>
                                    <Field
                                      label="Contractor per day"
                                      unit={`${currencySymbol}/day`}
                                      value={input.labour.contractor_fee}
                                      onChange={(v) =>
                                        update("labour", {
                                          ...input.labour,
                                          contractor_fee: parseFloat(v) || 0,
                                        })
                                      }
                                    />
                                    <Field
                                      label="Contractor days"
                                      unit="days"
                                      value={input.labour.contractor_days}
                                      onChange={(v) =>
                                        update("labour", {
                                          ...input.labour,
                                          contractor_days: parseFloat(v) || 0,
                                        })
                                      }
                                    />
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="mt-4 rounded-lg bg-muted/50 border border-border/50 p-3 space-y-1">
                            {(() => {
                              // The same rule the engine uses, so the panel
                              // never shows a trade the estimate will not pay.
                              const roles = buildRoleLabour(input.labour, 0, 0);
                              const dayTotal = roles.reduce(
                                (sum, r) => sum + r.total,
                                0,
                              );
                              const skipped = roles.filter(
                                (r) => r.total === 0,
                              );
                              return (
                                <>
                                  <p className="text-xs text-muted-foreground">
                                    Day-rate total: {currencySymbol}
                                    {dayTotal.toLocaleString()}
                                    {input.labour.contractor_fee_type ===
                                    "percent"
                                      ? `, plus ${input.labour.contractor_fee_percent ?? 0}% contractor's fee on the job`
                                      : ""}
                                  </p>
                                  {skipped.map((r) => (
                                    <p
                                      key={r.role}
                                      className="text-xs text-muted-foreground"
                                    >
                                      {r.note}
                                    </p>
                                  ))}
                                </>
                              );
                            })()}
                          </div>
                        </SectionCard>
                      </div>
                    </div>
                  )}

                  {/* Phase 4: Summary BOQ & Export */}
                  {phase === 4 && !result && (
                    <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 text-center space-y-4">
                      <Calculator className="w-12 h-12 text-brand-purple mx-auto animate-bounce" />
                      <h3 className="text-xl font-bold text-foreground">
                        Ready to generate your Bill of Quantities?
                      </h3>
                      <p className="text-sm text-muted-foreground max-w-md mx-auto">
                        We will calculate all quantities, material shopping
                        lists, labour requirements, and costs according to your
                        active assemblies and pricing specifications.
                      </p>
                      <Button
                        onClick={calculate}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-accent-green to-green-600 px-6 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-accent-green/20 hover:shadow-xl hover:shadow-accent-green/30"
                      >
                        <Calculator className="w-4 h-4" />
                        <span>{t("Generate Summary BOQ & Estimate")}</span>
                      </Button>
                    </div>
                  )}
                </div>

                {/* Errors show on the phase the user is on: calculating from
                    Phase 3 used to fail with nothing on screen. */}
                {validationErrors.length > 0 && (
                  <div
                    role="alert"
                    data-testid="btr-validation-errors"
                    className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-left"
                  >
                    <p className="text-xs font-semibold text-destructive mb-1.5">
                      Please fix these issues before calculating:
                    </p>
                    <ul className="text-xs text-destructive space-y-1 list-disc list-inside">
                      {validationErrors.map((e) => (
                        <li key={e}>{e}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {phase === 1 && !canProceed && (
                  <p
                    data-testid="btr-phase-missing"
                    className="mt-4 text-xs text-muted-foreground"
                  >
                    Still needed on this phase: a project name.
                  </p>
                )}

                {/* Navigation */}
                <div className="relative flex items-center justify-between mt-6 sm:mt-8 pt-4 border-t border-border/50">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      if (phase === 4) setPhase(3);
                      else if (phase === 3) setPhase(2);
                      else if (phase === 2) setPhase(1);
                    }}
                    disabled={phase === 1}
                    className="inline-flex items-center gap-1 rounded-xl px-3.5 sm:px-4 py-2.5 text-sm font-medium text-muted-foreground disabled:opacity-40 disabled:cursor-not-allowed transition-colors active:scale-95"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span className="hidden sm:inline">{t("Back")}</span>
                  </Button>

                  <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
                    <span>Phase {phase} of 4:</span>
                    <span className="font-semibold text-foreground">
                      {PHASES[phase - 1].shortTitle}
                    </span>
                  </div>

                  {phase < 3 ? (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        if (phase === 1) setPhase(2);
                        else if (phase === 2) setPhase(3);
                      }}
                      disabled={phase === 1 && !canProceed}
                      className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-primary to-primary-light px-4 sm:px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-md shadow-brand-purple/20 disabled:opacity-40 hover:shadow-lg hover:shadow-brand-purple/25 transition-all active:scale-95"
                    >
                      <span className="hidden sm:inline">
                        {t("Next Phase")}
                      </span>
                      <span className="sm:hidden">{t("Next")}</span>
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  ) : phase === 3 ? (
                    <Button
                      variant="ghost"
                      onClick={calculate}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-accent-green to-green-600 px-5 sm:px-6 py-2.5 sm:py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-accent-green/20 hover:shadow-xl hover:shadow-accent-green/30 transition-all active:scale-95"
                    >
                      <Calculator aria-hidden="true" className="w-4 h-4" />
                      <span className="hidden sm:inline">
                        {t("Generate Summary BOQ")}
                      </span>
                      <span className="sm:hidden">{t("Estimate")}</span>
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      onClick={() => setPhase(3)}
                      className="inline-flex items-center gap-1 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
                    >
                      <span>{t("Adjust Specifications")}</span>
                    </Button>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Educational Guide */}
          <div className="mx-auto max-w-5xl px-4 sm:px-6 mt-8">
            <CalculatorGuideBlock guide={buildToRoofEstimatorGuide} />
          </div>

          {/* Planning & Budgeting Disclaimer */}
          <div className="mx-auto max-w-5xl px-4 sm:px-6 mt-6">
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-amber-900 dark:text-amber-100">
                    {t("Planning & Budgeting Estimate")}
                  </p>
                  <p className="text-xs text-amber-700 mt-1 dark:text-amber-300">
                    This estimate is for planning and budgeting purposes only.
                    Actual requirements and costs may vary depending on
                    location, current material prices, building design, site
                    conditions, and professional specifications. FRELUX does not
                    replace a qualified structural engineer, architect, or
                    quantity surveyor.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </ToolShell>
      </div>
    </SubscriptionGate>
  );
}

// ── Estimate Result Dashboard ──

function EstimateResult({
  result,
  onBack,
  missingLocalPrices = [],
  embedded = false,
}: {
  result: BuildToRoofResult;
  onBack: () => void;
  missingLocalPrices?: string[];
  embedded?: boolean;
}) {
  const { t } = useLanguage();
  const { market, marketCode } = useMarket();
  const engineAccess = useEngineAccess("/build-to-roof-estimator");
  const { symbol: displayCurrencySymbol } = useDisplayCurrency();
  const transportation = useTransportation("build-to-roof");
  const transportRow = transportationRow(transportation.choice, formatCurrency);
  const confidenceColors: Record<string, string> = {
    high: "bg-green-50 text-green-700 border-green-200 dark:bg-green-950/30 dark:text-green-300 dark:border-green-900/60",
    moderate:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-900/60",
    preliminary:
      "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/30 dark:text-orange-300 dark:border-orange-900/60",
  };

  // Printable professional quote, worldwide-currency formatted.
  const quoteOptions = (): QuoteOptions => {
    const materialLines = result.stages.flatMap((stage) =>
      stage.materials.map((m) => ({
        label: m.label,
        quantity: formatNumber(m.final_quantity),
        unit: m.unit,
        unit_price: "included",
        line_total: formatCurrency(m.total_cost),
        // The quote carries the ordering advice, so the yard knows which trips
        // to send rather than a volume to interpret.
        detail: m.order_label
          ? `${stage.stage_label} · Buy sand: ${m.order_label}`
          : m.volume_m3 != null
            ? `${stage.stage_label} · ${formatNumber(m.volume_m3)} m³`
            : stage.stage_label,
      })),
    );
    const labourLines = result.stages.flatMap((stage) =>
      stage.labour.map((l) => ({
        label: `${l.label} (labour)`,
        quantity: formatNumber(l.quantity),
        unit: "task",
        unit_price: formatCurrency(l.rate),
        line_total: formatCurrency(l.total_cost),
        detail: stage.stage_label,
      })),
    );
    return {
      title: `FRELUX Build-to-Roof Estimate: ${result.project_name}`,
      subtitle: `Generated ${new Date().toLocaleDateString()} · ${result.total_floor_area} m² · ${result.stages.length} construction stages`,
      metaRows: [
        ["Project", result.project_name],
        ["Total floor area", `${result.total_floor_area} m²`],
        ["Construction stage", result.construction_stage],
        ["Confidence", result.confidence],
        ["Market price age", `${result.price_age_days} day(s) old`],
      ],
      lines: [...materialLines, ...labourLines],
      totals: [
        {
          label: "Materials total",
          value: formatCurrency(result.materials_total),
        },
        { label: "Labour total", value: formatCurrency(result.labour_total) },
        {
          label: "Wastage allowance",
          value: formatCurrency(result.wastage_allowance),
        },
        { label: "Contingency", value: formatCurrency(result.contingency) },
        ...(transportRow
          ? [{ label: "Transportation", value: transportRow.value }]
          : []),
        {
          label: "Grand total",
          value: formatCurrency(
            totalWithTransportation(result.grand_total, transportation.choice),
          ),
          strong: true,
        },
      ],
      footer:
        "Estimates are indicative and not a formal quote. Quantities include wastage where the takeoff specifies it; costs use the market prices you entered or loaded at estimate time.",
    };
  };

  const exportQuote = () => {
    printQuote(quoteOptions(), "frelux-build-to-roof-estimate.html");
  };

  return (
    <div className="space-y-4 sm:space-y-6 animate-step-slide-in">
      {/* Project Summary */}
      <div className="rounded-2xl border border-border bg-card shadow-card p-4 sm:p-6 animate-card-reveal">
        <div className="flex items-start justify-between flex-wrap gap-3 sm:gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg sm:text-xl font-bold text-foreground truncate">
              {result.project_name}
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {result.location} · {formatAreaDual(result.total_floor_area)}{" "}
              total floor area
            </p>
          </div>
          <div
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${confidenceColors[result.confidence]} animate-badge-pop-in`}
          >
            {result.confidence === "high"
              ? "High Confidence"
              : result.confidence === "moderate"
                ? "Moderate Confidence"
                : "Preliminary Estimate"}
          </div>
        </div>
        <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          <ArrowRight className="w-3.5 h-3.5 text-accent-green" />
          {result.construction_stage}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {result.confidence_reason}
        </p>
      </div>

      {/* Owner-approved honesty state: items still missing local prices */}
      {missingLocalPrices.length > 0 && (
        <div
          className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-800 dark:text-amber-200"
          data-testid="missing-local-prices-notice"
        >
          <p className="font-semibold">
            {missingLocalPrices.length} material price
            {missingLocalPrices.length > 1 ? "s" : ""} still need your local
            rate
          </p>
          <p className="mt-1 leading-relaxed">
            No default was assumed for your market. Quantities are complete; the
            total below excludes {missingLocalPrices.length} unpriced item
            {missingLocalPrices.length > 1 ? "s" : ""} until you enter local
            price{missingLocalPrices.length > 1 ? "s" : ""} in the Prices step (
            {missingLocalPrices.slice(0, 6).join(", ")}
            {missingLocalPrices.length > 6 ? ", …" : ""}).
          </p>
        </div>
      )}

      {/* Grand Total */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-border bg-brand-navy p-4 sm:p-6 text-primary-foreground animate-stat-count-in col-span-2 md:col-span-1 relative overflow-hidden">
          <div
            className="absolute inset-0 opacity-20"
            style={{
              background:
                "radial-gradient(at 70% 30%, rgba(109, 40, 217, 0.4) 0px, transparent 60%)",
            }}
          />
          <div className="relative">
            <p className="text-xs text-primary-foreground/60 mb-1">
              {missingLocalPrices.length > 0
                ? "Estimated Cost (partial - local prices pending)"
                : "Estimated Build-to-Roof Cost"}
            </p>
            <p className="text-xl sm:text-2xl font-bold">
              {formatCurrency(
                totalWithTransportation(
                  result.grand_total,
                  transportation.choice,
                ),
              )}
            </p>
            {transportation.choice.enabled && (
              <p className="mt-1 text-xs text-primary-foreground/60">
                incl. transportation{" "}
                {transportation.choice.amount > 0
                  ? formatCurrency(transportation.choice.amount)
                  : "(to be agreed)"}
              </p>
            )}
          </div>
        </div>
        <div
          className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-card animate-stat-count-in"
          style={{ animationDelay: "0.04s" }}
        >
          <p className="text-xs text-muted-foreground mb-1">{t("Materials")}</p>
          <p className="text-lg sm:text-xl font-bold text-foreground">
            {formatCurrency(result.materials_total)}
          </p>
        </div>
        <div
          className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-card animate-stat-count-in"
          style={{ animationDelay: "0.08s" }}
        >
          <p className="text-xs text-muted-foreground mb-1">{t("Labour")}</p>
          <p className="text-lg sm:text-xl font-bold text-foreground">
            {formatCurrency(result.labour_total)}
          </p>
        </div>
        <div
          className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-card animate-stat-count-in col-span-2 md:col-span-1"
          style={{ animationDelay: "0.12s" }}
        >
          <p className="text-xs text-muted-foreground mb-1">
            {t("Contingency")}
          </p>
          <p className="text-lg sm:text-xl font-bold text-foreground">
            {formatCurrency(result.contingency)}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Wastage: {formatCurrency(result.wastage_allowance)}
          </p>
        </div>
      </div>

      <TransportationField
        controls={transportation}
        currencySymbol={displayCurrencySymbol}
        className="mt-3"
      />

      {/* Premium Cost Breakdown Table */}
      <div
        className="rounded-2xl border border-border bg-card shadow-card overflow-hidden animate-card-reveal"
        style={{ animationDelay: "0.16s" }}
      >
        <div className="flex items-center justify-between p-6 pb-3">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <DollarSign className="w-4 h-4 text-brand-purple" />
            </div>
            {t("Cost Breakdown by Stage")}
          </h3>
          <span className="text-xs font-medium text-muted-foreground">
            {result.stages.length} stages
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-border/50 bg-muted/50 text-left">
                <th className="px-6 py-3 font-medium text-muted-foreground">
                  {t("Stage")}
                </th>
                <th className="px-6 py-3 font-medium text-muted-foreground text-right">
                  {t("Materials")}
                </th>
                <th className="px-6 py-3 font-medium text-muted-foreground text-right">
                  {t("Labour")}
                </th>
                <th className="px-4 sm:px-6 py-3 font-medium text-muted-foreground text-right">
                  {t("Total")}
                </th>
              </tr>
            </thead>
            <tbody>
              {result.stages.map((stage, i) => (
                <tr
                  key={i}
                  className="border-b border-border/50 hover:bg-muted/50 transition-colors"
                >
                  <td className="px-4 sm:px-6 py-3 font-medium text-foreground">
                    {stage.stage_label}
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right text-muted-foreground">
                    {formatCurrency(stage.materials_total)}
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right text-muted-foreground">
                    {formatCurrency(stage.labour_total)}
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right font-semibold text-foreground">
                    {formatCurrency(stage.stage_total)}
                  </td>
                </tr>
              ))}
              <tr className="border-t-2 border-border bg-muted/50">
                <td className="px-4 sm:px-6 py-3 font-bold text-foreground">
                  {t("TOTAL")}
                </td>
                <td className="px-4 sm:px-6 py-3 text-right font-semibold text-foreground">
                  {formatCurrency(result.materials_total)}
                </td>
                <td className="px-4 sm:px-6 py-3 text-right font-semibold text-foreground">
                  {formatCurrency(result.labour_total)}
                </td>
                <td className="px-6 py-3 text-right font-bold text-brand-purple">
                  {formatCurrency(result.materials_total + result.labour_total)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Premium Shopping List */}
      <div
        className="rounded-2xl border border-border bg-card shadow-card overflow-hidden animate-card-reveal"
        style={{ animationDelay: "0.2s" }}
      >
        <div className="flex items-center justify-between p-4 sm:p-6 pb-3">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <Package className="w-4 h-4 text-brand-purple" />
            </div>
            {t("Consolidated Material Shopping List")}
          </h3>
          <span className="text-xs font-medium text-muted-foreground">
            {result.shopping_list.length} items
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-border/50 bg-muted/50 text-left">
                <th className="px-4 sm:px-6 py-3 font-medium text-muted-foreground">
                  {t("Material")}
                </th>
                <th className="px-6 py-3 font-medium text-muted-foreground text-right">
                  {t("Quantity")}
                </th>
                <th className="px-6 py-3 font-medium text-muted-foreground text-right">
                  {t("Unit")}
                </th>
                <th className="px-6 py-3 font-medium text-muted-foreground text-right">
                  {t("Est. Cost")}
                </th>
              </tr>
            </thead>
            <tbody>
              {result.shopping_list.map((item, i) => (
                <tr key={i} className="border-b border-border/50">
                  <td className="px-4 sm:px-6 py-3 font-medium text-foreground">
                    {item.label}
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right text-muted-foreground">
                    {formatNumber(item.total_quantity)}
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right text-muted-foreground">
                    {item.unit}
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right font-semibold text-foreground">
                    {formatCurrency(item.total_cost)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Premium Reinforcement Breakdown */}
      {result.reinforcement_breakdown &&
        result.reinforcement_breakdown.items.length > 0 && (
          <div
            className="rounded-2xl border border-border bg-card shadow-card p-4 sm:p-6 animate-card-reveal"
            style={{ animationDelay: "0.24s" }}
          >
            <div className="flex items-center gap-2.5 mb-1">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                <TrendingUp className="w-4 h-4 text-brand-purple" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">
                {t("Reinforcement Breakdown")}
              </h3>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              {t("Steel rods split by diameter, priced per stock length")} (
              {rebarStockLabel(marketCode)})
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium text-muted-foreground">
                      {t("Bar Type")}
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">
                      {t("Diameter")}
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">
                      {t("Total Length")}
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">
                      {t("Std Lengths")} (
                      {result.reinforcement_breakdown?.items[0]
                        ?.stock_length_m ?? 12}{" "}
                      m)
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">
                      {t("Weight")}
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">
                      {t("Unit Price")}
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">
                      {t("Cost")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {result.reinforcement_breakdown.items.map((item, i) => (
                    <tr key={i} className="hover:bg-muted/50">
                      <td className="px-4 py-3 font-medium text-foreground">
                        {item.label}
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {item.diameter_mm}mm
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {item.total_length_m.toFixed(1)} m
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-foreground">
                        {item.standard_lengths} lengths
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {item.weight_tonnes.toFixed(3)} t
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {formatCurrency(item.unit_price)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-foreground">
                        {formatCurrency(item.total_cost)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-muted/50 font-semibold">
                    <td className="px-4 py-3" colSpan={3}>
                      {t("Total Steel")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {result.reinforcement_breakdown.total_length_m.toFixed(1)}{" "}
                      m
                    </td>
                    <td className="px-4 py-3 text-right">
                      {result.reinforcement_breakdown.total_weight_tonnes.toFixed(
                        3,
                      )}{" "}
                      t
                    </td>
                    <td className="px-4 py-3 text-right" colSpan={2}>
                      {formatCurrency(
                        result.reinforcement_breakdown.total_cost,
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Binding wire:{" "}
              {result.reinforcement_breakdown.binding_wire_kg.toFixed(1)} kg (
              {formatCurrency(result.reinforcement_breakdown.binding_wire_cost)}
              )
            </p>
          </div>
        )}

      {engineAccess.limited && engineAccess.engine && (
        <div className="mt-6">
          <EnginePreviewLock
            engine={engineAccess.engine}
            hiddenLines={engineAccess.hiddenLines(
              result.stages.reduce((n, stage) => n + stage.materials.length, 0),
            )}
          />
        </div>
      )}

      {/* Detailed Quantities per Stage */}
      {result.stages.map((stage, i) => (
        <details
          key={i}
          className="rounded-2xl border border-border bg-card shadow-card"
        >
          <summary className="cursor-pointer p-4 sm:p-6 flex items-center justify-between">
            <span className="font-semibold text-foreground flex items-center gap-2">
              <Layers className="w-5 h-5 text-brand-purple" />
              {stage.stage_label}, Detailed Quantities
            </span>
            <span className="text-sm text-muted-foreground">
              {formatCurrency(stage.stage_total)}
            </span>
          </summary>
          <div className="px-6 pb-6 space-y-4">
            {/* Quantities */}
            <div>
              <h4 className="text-xs font-medium text-muted-foreground uppercase mb-2">
                {t("Quantity Takeoff")}
              </h4>
              <div className="space-y-2">
                {stage.quantities.map((q, j) => (
                  <div key={j} className="rounded-lg bg-muted/50 p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-card-foreground">
                        {q.label}
                      </span>
                      <span className="text-sm font-semibold text-foreground">
                        {formatNumber(q.base_quantity)} {q.unit}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{q.formula}</p>
                    {q.wastage_percent > 0 && (
                      <p className="text-xs text-amber-600 mt-1 dark:text-amber-400">
                        +{q.wastage_percent}% wastage →{" "}
                        {formatNumber(q.final_quantity)} {q.unit}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
            {/* Materials */}
            {stage.materials.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-muted-foreground uppercase mb-2">
                  {t("Materials")}
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/50 text-left">
                        <th className="py-2 font-medium text-muted-foreground">
                          {t("Item")}
                        </th>
                        <th className="py-2 font-medium text-muted-foreground text-right">
                          {t("Qty")}
                        </th>
                        <th className="py-2 font-medium text-muted-foreground text-right">
                          {t("Unit")}
                        </th>
                        <th className="py-2 font-medium text-muted-foreground text-right">
                          {t("Cost")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(engineAccess.limited
                        ? stage.materials.slice(0, engineAccess.visibleLines)
                        : stage.materials
                      ).map((m, j) => (
                        <tr key={j} className="border-b border-border/50">
                          <td className="py-2 text-card-foreground">
                            {m.label}
                            {m.order_label ? (
                              // The same sentence the blockwork and plastering
                              // takeoffs print: which trips to order.
                              <span className="block text-xs text-muted-foreground">
                                Buy sand: {m.order_label}
                              </span>
                            ) : m.volume_m3 != null ? (
                              <span className="block text-xs text-muted-foreground">
                                {formatNumber(m.volume_m3)} m³
                                {m.weight_tonnes != null
                                  ? ` · ${formatNumber(m.weight_tonnes)} t`
                                  : ""}
                              </span>
                            ) : null}
                          </td>
                          <td className="py-2 text-right text-muted-foreground">
                            {formatNumber(m.final_quantity)}
                          </td>
                          <td className="py-2 text-right text-muted-foreground">
                            {m.unit}
                          </td>
                          <td className="py-2 text-right font-medium text-foreground">
                            {formatCurrency(m.total_cost)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {/* Labour */}
            {stage.labour.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-muted-foreground uppercase mb-2">
                  {t("Labour")}
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/50 text-left">
                        <th className="py-2 font-medium text-muted-foreground">
                          {t("Task")}
                        </th>
                        <th className="py-2 font-medium text-muted-foreground text-right">
                          {t("Qty")}
                        </th>
                        <th className="py-2 font-medium text-muted-foreground text-right">
                          {t("Rate")}
                        </th>
                        <th className="py-2 font-medium text-muted-foreground text-right">
                          {t("Cost")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {stage.labour.map((l, j) => (
                        <tr key={j} className="border-b border-border/50">
                          <td className="py-2 text-card-foreground">
                            {l.label}
                          </td>
                          <td className="py-2 text-right text-muted-foreground">
                            {formatNumber(l.quantity)}
                          </td>
                          <td className="py-2 text-right text-muted-foreground">
                            {formatCurrency(l.rate)}
                          </td>
                          <td className="py-2 text-right font-medium text-foreground">
                            {formatCurrency(l.total_cost)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </details>
      ))}

      {/* Premium Assumptions & Limitations */}
      <div className="grid md:grid-cols-2 gap-4">
        <div
          className="rounded-2xl border border-border bg-card shadow-card p-4 sm:p-6 animate-card-reveal"
          style={{ animationDelay: "0.28s" }}
        >
          <h3 className="font-semibold text-foreground flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/30">
              <Info aria-hidden="true" className="w-4 h-4 text-blue-500" />
            </div>
            {t("Assumptions")}
          </h3>
          <ul className="space-y-1.5">
            {result.assumptions.map((a, i) => (
              <li
                key={i}
                className="text-sm text-muted-foreground flex items-start gap-2"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-green-400 shrink-0 mt-0.5" />
                <span>{a}</span>
              </li>
            ))}
          </ul>
        </div>
        <div
          className="rounded-2xl border border-border bg-card shadow-card p-4 sm:p-6 animate-card-reveal"
          style={{ animationDelay: "0.32s" }}
        >
          <h3 className="font-semibold text-foreground flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-950/30">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            </div>
            {t("Limitations & Missing Info")}
          </h3>
          <ul className="space-y-1.5">
            {result.limitations.map((l, i) => (
              <li
                key={i}
                className="text-sm text-muted-foreground flex items-start gap-2"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>{l}</span>
              </li>
            ))}
            {result.missing_info.map((m, i) => (
              <li
                key={`m${i}`}
                className="text-sm text-amber-700 flex items-start gap-2 dark:text-amber-300"
              >
                <Info
                  aria-hidden="true"
                  className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5"
                />
                <span>{m}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Premium Price Info with Freshness Indicator */}
      <div
        className={`rounded-2xl border p-4 sm:p-6 animate-card-reveal ${result.price_stale ? "border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30" : "border-border bg-muted/40"}`}
        style={{ animationDelay: "0.36s" }}
      >
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${result.price_stale ? "bg-amber-100 dark:bg-amber-900/50" : "bg-green-100 dark:bg-green-900/40"}`}
            >
              {result.price_stale ? (
                <AlertTriangle className="w-4 h-4 text-amber-500" />
              ) : (
                <BadgeCheck className="w-4 h-4 text-green-500" />
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-card-foreground">
                Price Date:
              </span>{" "}
              {result.price_date} ·
              <span className="font-medium text-card-foreground ml-2">
                Source:
              </span>{" "}
              {result.price_source}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              result.price_stale
                ? "bg-amber-100 text-amber-800"
                : "bg-green-100 text-green-800"
            }`}
          >
            {result.price_stale ? "Stale" : "Fresh"} ({result.price_age_days}d
            old)
          </span>
        </div>
        {result.price_stale && (
          <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
            Prices are older than 30 days. For accurate estimates, update
            current market prices before procurement.
          </p>
        )}

        {/* Save to Project Workspace */}
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          {engineAccess.canExport && (
            <Button
              variant="outline"
              onClick={exportQuote}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors active:scale-95"
            >
              <FileDown className="h-4 w-4" />
              {t("Export quote (PDF)")}
            </Button>
          )}
          {engineAccess.canExport && (
            <Button
              variant="outline"
              onClick={() =>
                downloadCsv(
                  "frelux-build-to-roof-estimate",
                  buildRoofCsvRows(result),
                  ROOF_CSV_HEADERS,
                )
              }
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors active:scale-95"
            >
              <FileDown className="h-4 w-4" />
              {t("Export CSV")}
            </Button>
          )}
          <HowCalculatedSection
            methodologyText={methodologyText("build-to-roof")}
          />
          <ShareEstimateButton
            showPdf={false}
            estimate={quoteToShareable(
              quoteOptions(),
              "/build-to-roof-estimator",
            )}
            compact
          />
          <Button
            variant="outline"
            onClick={() => {
              stageStudioImport({
                title:
                  result.project_name || "Roofing and construction estimate",
                document_type: "bill_of_quantities",
                currency: studioCurrencyFor(market),
                notes: `Project: ${result.project_name}. Location: ${result.location}. Floor area: ${result.total_floor_area} m². Materials subtotal: ${result.materials_total}. Labour subtotal: ${result.labour_total}. Wastage allowance: ${result.wastage_allowance}. Contingency: ${result.contingency}. Grand total: ${result.grand_total}. Price source: ${result.price_source}, dated ${result.price_date}.`,
                materials: result.shopping_list.map((item) => ({
                  label: item.label,
                  quantity: item.total_quantity,
                  unit: item.unit,
                  unitPrice: item.unit_price,
                })),
              });
              window.location.assign("/document-studio?calculatorImport=1");
            }}
            className="inline-flex items-center gap-2 rounded-xl border-primary/40 px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary/5 transition-colors active:scale-95"
          >
            <FileDown className="h-4 w-4" />
            {t("Customize in Studio")}
          </Button>
          <SaveToProjectButton
            calculatorType="build_to_roof"
            calculatorSlug="build-to-roof-estimator"
            calcTitle={`Build-to-Roof: ${result.project_name} (${result.total_floor_area} m²)`}
            calcData={result}
            resultSummary={{
              grand_total: result.grand_total,
              materials_total: result.materials_total,
              labour_total: result.labour_total,
              total_floor_area: result.total_floor_area,
              construction_stage: result.construction_stage,
              confidence: result.confidence,
            }}
            compact
            label="Save to Project Workspace"
          />
        </div>
      </div>

      {/* Premium Actions */}
      <div className="flex items-center justify-between flex-wrap gap-3 pt-2">
        <Button
          variant="ghost"
          onClick={onBack}
          className="inline-flex items-center gap-1 rounded-xl px-3.5 sm:px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors active:scale-95"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="hidden sm:inline">{t("Edit Inputs")}</span>
          <span className="sm:hidden">{t("Edit")}</span>
        </Button>
      </div>
      {/* Product suggestions and ads sit after the report, under a label,
          so they are never read as part of the estimate. */}
      <section
        aria-label="Sponsored and suggested products"
        data-testid="btr-sponsored"
        className="mt-10 border-t border-border pt-6"
      >
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t("Sponsored and suggested products, not part of your estimate")}
        </p>
        <RecommendedProducts category="roofing" />
        <AdSlot slotKey="calculator_mid" className="mt-8" />
        <AdSlot slotKey="calculator_native" className="mt-8" />
      </section>
    </div>
  );
}
