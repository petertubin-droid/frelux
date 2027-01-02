import { useBuildingSize } from "@/lib/measurement/building-size-context";
import { findBuildingPreset } from "@/lib/measurement/building-presets";
import { createAppliedBuildingFromPreset } from "@/lib/measurement/building-schedule";
import { presetBuildToRoofPatch } from "@/lib/measurement/template-engine-inputs";
import { supabase } from "@/lib/supabase";
import CalculatorGuideBlock from "@/components/calculators/CalculatorGuideBlock";
import { buildToRoofEstimatorGuide } from "@/content/calculator-guides/build-to-roof-estimator";
import ToolShell from "@/components/tools/ToolShell";
import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  hasPlanQuery,
  planFromSearch,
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
import { currencySymbolOrCode } from "@/lib/international/currency-format";
import { useMarket } from "@/lib/international/market-context";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import { useEstimatorDraft } from "@/hooks/useEstimatorDraft";
import {
  Check,
  CheckCircle,
  ChevronRight,
  ChevronLeft,
  Calculator,
  DollarSign,
  ShieldCheck,
  Layers,
  Home,
  Ruler,
  ArrowRight,
  Camera,
} from "lucide-react";
import {
  calculateBuildToRoof,
  validateBuildToRoofInput,
  DEFAULT_PRICES,
  DEFAULT_LABOUR,
  ZERO_LABOUR,
  ZERO_PRICES,
  DEFAULT_WASTAGE,
} from "@/lib/estimation/build-to-roof-engine";
import { resolveBuildToRoofBookPrices } from "@/lib/estimation/build-to-roof-price-book";
import type {
  WastageConfig,
  BuildToRoofInput,
  BuildToRoofResult,
  BuildingType,
  FoundationType,
  RoofType,
  BlockSize,
  RoofingMaterial,
} from "@/types/build-to-roof";
import { SubscriptionGate } from "@/components/subscription/SubscriptionGate";
import { createDefaultRoofGeometry } from "@/lib/roof/geometry-engine";
import type { RoofGeometry } from "@/lib/roof/geometry-types";
import { trackBuildToRoofRewards } from "@/lib/rewards-integration";
import { monitoredCalc } from "@/lib/calculator-monitor";
import { resolveRebarStockLength } from "@/config/steel-stock";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";
import { PhaseSectionNav } from "@/components/build-to-roof/fields";
import { RatesPhase } from "@/components/build-to-roof/RatesPhase";
import { AssembliesPhase } from "@/components/build-to-roof/AssembliesPhase";
import { EnvelopePhase } from "@/components/build-to-roof/EnvelopePhase";
import EstimateResult from "@/components/build-to-roof/EstimateResult";
import AuditTrackNextSteps from "@/components/audit-track/AuditTrackNextSteps";
import { baselineFromResult } from "@/lib/quote-audit/estimate-baseline";
import { useSeo } from "@/lib/seo";
import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";

/** The catalogue entry holds the title the prerender gives crawlers. */
const CATALOGUE_ENTRY = CONSTRUCTION_TOOLS.find(
  (tool) => tool.to === "/build-to-roof-estimator",
);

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
  // The page used to set no title, so after loading it kept the home page's
  // ("FRELUX: Building Cost in Nigeria...") in the tab and in what a screen
  // reader announces. It now keeps the one crawlers already get.
  useSeo(
    !embedded && CATALOGUE_ENTRY?.seoTitle
      ? {
          title: CATALOGUE_ENTRY.seoTitle,
          description: CATALOGUE_ENTRY.seoDescription ?? CATALOGUE_ENTRY.does,
          canonicalPath: "/build-to-roof-estimator",
          ogType: "website",
        }
      : null,
  );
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
  // Rates the visitor typed, with the value each replaced. A price book that
  // arrives after the visitor has started typing must not overwrite those
  // figures or call them "Country Standard Rates".
  const typedRatesRef = useRef<{
    prices: Record<string, { before: number; typed: number }>;
    labour: Record<string, { before: number; typed: number }>;
  }>({ prices: {}, labour: {} });

  useEffect(() => {
    let alive = true;
    setMarketPricesLoading(true);
    marketPricesRef.current = {};
    // Rates typed for another market are in another currency.
    typedRatesRef.current = { prices: {}, labour: {} };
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
        // Material prices come from the NG price book; labour rates from the
        // admin labour table.
        try {
          const [book, { data: labData }] = await Promise.all([
            resolveBuildToRoofBookPrices("NG"),
            supabase
              .from("labor_rates")
              .select("role, rate_per_unit, is_active")
              .eq("is_active", true),
          ]);

          if (!alive) return;
          marketPricesRef.current = { ...book.prices };
          if (Object.keys(book.prices).length > 0) {
            setInput((prev) => ({
              ...prev,
              prices: { ...prev.prices, ...book.prices },
            }));
          }
          const naira = (value: number) =>
            `\u20a6${Math.round(value).toLocaleString("en-NG")}`;
          const notInBook =
            book.missing.length > 0
              ? ` Not in the price book yet, so the reference figure is shown: ${book.missing
                  .map((key) => key.replace(/_/g, " "))
                  .join(", ")}.`
              : "";
          setMarketCementNote(
            (book.prices.cement_per_bag != null
              ? `Material prices from the NG price book. Cement: ${naira(book.prices.cement_per_bag)} per 50 kg bag.`
              : "Material prices from the NG price book.") + notInBook,
          );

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
          // The price book could not be read: the reference figures stay and
          // the visitor is told so.
          if (alive)
            setMarketCementNote(
              "The NG price book could not be loaded, so reference prices are shown. Check them in the Prices step.",
            );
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
      if (key === "prices" || key === "labour") {
        const group = key as "prices" | "labour";
        const prevGroup = inputRef.current[group] as unknown as Record<
          string,
          unknown
        >;
        const nextGroup = value as unknown as Record<string, unknown>;
        const typed = typedRatesRef.current[group];
        for (const k of Object.keys(nextGroup)) {
          const next = nextGroup[k];
          const before = prevGroup[k];
          if (typeof next !== "number" || next === before) continue;
          typed[k] = {
            before:
              typed[k]?.before ?? (typeof before === "number" ? before : 0),
            typed: next,
          };
        }
      }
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
    const book = {
      prices: { ...inputRef.current.prices },
      labour: { ...inputRef.current.labour },
    };
    const typed = typedRatesRef.current;
    const typedAny =
      Object.keys(typed.prices).length + Object.keys(typed.labour).length > 0;
    if (!typedAny) {
      bookRatesRef.current = book;
      setUseStandardRates(true);
      return;
    }
    // The visitor typed while the book loaded. The book's figure is what the
    // load wrote; a key the load left alone keeps the value it had before
    // the visitor typed. The typed figures stay on the form, still custom.
    for (const group of ["prices", "labour"] as const) {
      const target = book[group] as unknown as Record<string, unknown>;
      for (const [k, t] of Object.entries(typed[group])) {
        if (target[k] === t.typed) target[k] = t.before;
      }
    }
    bookRatesRef.current = book;
    setInput((prev) => ({
      ...prev,
      prices: {
        ...prev.prices,
        ...Object.fromEntries(
          Object.entries(typed.prices).map(([k, t]) => [k, t.typed]),
        ),
      },
      labour: {
        ...prev.labour,
        ...Object.fromEntries(
          Object.entries(typed.labour).map(([k, t]) => [k, t.typed]),
        ),
      },
    }));
    setUseStandardRates(false);
  }, [marketPricesLoading]);
  const restoreBookRates = useCallback(() => {
    const book = bookRatesRef.current;
    typedRatesRef.current = { prices: {}, labour: {} };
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
    <SubscriptionGate feature="build_to_roof_estimator" headingLevel="h1">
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
                            ? {
                                ...DEFAULT_PRICES,
                                ...marketPricesRef.current,
                              }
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
                      typedRatesRef.current = { prices: {}, labour: {} };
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
              <>
                <EstimateResult
                  result={result}
                  embedded={embedded}
                  missingLocalPrices={missingLocalPrices}
                  onBack={() => {
                    setResult(null);
                    setPhase(3);
                  }}
                />
                {!embedded && (
                  <AuditTrackNextSteps
                    className="mt-6"
                    getBaseline={() =>
                      baselineFromResult(result, {
                        source: "build-to-roof",
                        marketCode,
                        currencyCode: market.currencyCode,
                      })
                    }
                  />
                )}
              </>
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
                    <EnvelopePhase
                      BUILDING_TYPES={BUILDING_TYPES}
                      applyExtractionPatch={applyExtractionPatch}
                      extractionApplied={extractionApplied}
                      input={input}
                      marketCode={marketCode}
                      selectedPresetId={selectedPresetId}
                      setInput={setInput}
                      setSelectedPresetId={setSelectedPresetId}
                      t={t}
                      typology={typology}
                      update={update}
                      wallMethodology={wallMethodology}
                    />
                  )}

                  {/* Phase 2: Assemblies (Modular / Toggleable) */}
                  {phase === 2 && (
                    <AssembliesPhase
                      BLOCK_SIZES={BLOCK_SIZES}
                      FOUNDATION_TYPES={FOUNDATION_TYPES}
                      ROOFING_MATERIALS={ROOFING_MATERIALS}
                      ROOF_TYPES={ROOF_TYPES}
                      includedStages={includedStages}
                      input={input}
                      marketBlockNote={marketBlockNote}
                      marketCode={marketCode}
                      marketUnitSizes={marketUnitSizes}
                      roofGeometry={roofGeometry}
                      setInput={setInput}
                      setRoofGeometry={setRoofGeometry}
                      setWaste={setWaste}
                      t={t}
                      toggleStage={toggleStage}
                      update={update}
                    />
                  )}

                  {/* Phase 3: Material & Labor Rates */}
                  {phase === 3 && (
                    <RatesPhase
                      currencySymbol={currencySymbol}
                      input={input}
                      marketCementNote={marketCementNote}
                      marketCode={marketCode}
                      marketRebarNote={marketRebarNote}
                      missingLocalPrices={missingLocalPrices}
                      restoreBookRates={restoreBookRates}
                      setMissingLocalPrices={setMissingLocalPrices}
                      setUseStandardRates={setUseStandardRates}
                      t={t}
                      update={update}
                      useStandardRates={useStandardRates}
                    />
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
