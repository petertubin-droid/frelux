import StandaloneEstimateAccuracyFeedback from "@/components/calculators/StandaloneEstimateAccuracyFeedback";
import { NumericInput } from "@/components/ui/NumericInput";
import CalculatorGuideBlock from "@/components/calculators/CalculatorGuideBlock";
import { tileCalculatorGuide } from "@/content/calculator-guides/tile-calculator";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import {
  useEffect,
  useId,
  useRef,
  useState,
  isValidElement,
  cloneElement,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import { useMarket } from "@/lib/international/market-context";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import {
  totalWithTransportation,
  transportationRow,
} from "@/lib/estimation/transportation";
import { useTransportation } from "@/hooks/useTransportation";
import TransportationField from "@/components/calculators/TransportationField";
import { MaterialPriceField } from "@/components/pricing/MaterialPriceField";
import { SandQuantityHint } from "@/components/pricing/SandQuantityHint";
import {
  bookUnitMatches,
  defaultSandUnit,
  findSandUnit,
  measureInSiteUnits,
  sandUnitOptions,
  unitsToBuy,
} from "@/config/aggregate-units";
import {
  FRELUX_PRICE_NOTICE,
  type PriceSource,
} from "@/lib/pricing/material-price-source";
import { useSeoOfferCurrency } from "@/lib/international/market-context";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import { formatArea } from "@/lib/utils";
import OpeningsEditor, {
  rowsDeductionM2,
  type OpeningRow,
} from "@/components/estimators/OpeningsEditor";
import { squareMetresToArea } from "@/lib/use-length-unit";
import { resolveMarketRoomUnit } from "@/lib/international/room-unit-defaults";
import {
  RotateCcw,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Grid3x3,
  Plus,
  Trash2,
  Home,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import RecommendedProducts from "@/components/estimation/RecommendedProducts";
import { WorkWeatherBanner } from "@/components/ui/WorkWeatherBanner";
import { calculateTile } from "@/lib/pop-tile-calc";
import {
  getBuildingPresets,
  type BuildingPreset,
} from "@/lib/measurement/building-presets";
import {
  houseFloorAreaM2,
  houseRowsFromPreset,
} from "@/lib/estimation/multi-unit";
import type { HouseRoomRow } from "@/types";
import DeviceRoomsBar from "@/components/rooms/DeviceRoomsBar";
import { track } from "@/lib/analytics";
import {
  logAnalyticsEvent,
  fetchTileSizes,
  fetchTileMaterials,
  fetchSiteSettings,
  saveUserProject,
} from "@/lib/queries";
import { SaveToProjectButton } from "@/components/calculators";
import {
  formatNumber,
  formatCurrency,
  classNames,
  unitShortLabel,
} from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { useSeo } from "@/lib/seo";
import { useCalcDefaults } from "@/lib/use-calc-defaults";
import { RewardedFeatureGate } from "@/components/rewarded/RewardedFeatureGate";
import { AdvancedCalculator } from "@/components/rewarded/AdvancedCalculator";
import {
  HowCalculatedSection,
  EstimateDisclaimer,
  ReportCalculationIssue,
} from "@/components/calculators";
import CalculatorNearMe from "@/components/calculators/CalculatorNearMe";
import { saveEstimateHistory } from "@/lib/crm";
import ProConnectCTA from "@/components/pro-connect/ProConnectCTA";
// Engine integration
import { useEngineFeatures } from "@/lib/measurement";
import {
  EngineConfidenceBadge,
  EngineConfidenceDetail,
  EngineExplanationPanel,
  EngineAlreadyHaveInput,
  EngineWasteSelector,
  EngineMaterialSummaryCard,
} from "@/components/engine";
import { useTemplateLoader } from "@/lib/useTemplateLoader";
import type { TileCalcInput, TileCalcResult, Unit } from "@/types";
import type {
  DbTileSize,
  DbTileMaterial,
  DbSiteSettings,
} from "@/types/database";
import SaveTemplateButton from "@/components/templates/SaveTemplateButton";
import LoadTemplateButton from "@/components/templates/LoadTemplateButton";
import { trackCalculation } from "@/lib/achievements";
import { trackCalculationWithRewards } from "@/lib/rewards-integration";
import { trackRecentTool } from "@/lib/smart-defaults";

import { RelatedTools, CALC_LINKS } from "@/components/seo/SeoSections";
import { FaqItemsWithSchema } from "@/components/seo/ToolFaqs";
import { TileCalculatorSeo } from "@/components/seo/SeoContent";
import { monitoredCalc } from "@/lib/calculator-monitor";
import AdSlot from "@/components/ui/AdSlot";
import { SITE_URL } from "@/lib/seo";
import { Button } from "@/components/ui/shadcn/button";
import { WasteMarginControl } from "@/components/ui/WasteMarginControl";
import { useWasteSettings } from "@/lib/waste/use-waste-settings";
import DisplayPreferencesBar from "@/components/measurement/DisplayPreferencesBar";
import UnitToggle from "@/components/measurement/UnitToggle";
import MeasurementTip from "@/components/ui/MeasurementTip";
import MissingFieldsNotice from "@/components/ui/MissingFieldsNotice";
import { useCalculatorFeedback } from "@/hooks/useCalculatorFeedback";
import { tx } from "@/lib/i18n";
import { NearbySuppliersLink } from "@/components/map/NearbySuppliersLink";
import {
  FieldHelper,
  type GuidanceKey,
} from "@/components/calculators/InputHelper";
const ADVANCED_FEATURES = [
  "AI-powered project analysis & breakdown",
  "Smart cost optimization recommendations",
  "Labour, transport & markup cost adjuster",
  "Multiple waste percentage scenarios",
  "Profit and tax/VAT calculator",
  "Ask AI: get expert answers about your tiling project",
  "Save estimates and export professional PDF quotations",
  "AI recommendations for reducing waste",
];

/**
 * The opening area a tiled wall should deduct, in the page's own area unit.
 *
 * The rows are deducted with the shared finishing policy, so a 0.9 x 2.1 m door
 * takes 1.607 m2 off a tiled wall exactly as it does off a painted one.
 */
export function tileOpeningAreaDisplay(
  rows: OpeningRow[],
  unit: string,
): number {
  const sqm = rowsDeductionM2(rows, "trade");
  const display = squareMetresToArea(sqm, unit === "feet" ? "sqft" : "sqm");
  return Number(display.toFixed(2));
}

export default function TileCalculator({
  embedded = false,
}: { embedded?: boolean } = {}) {
  const { defaults: calcDefaults } = useCalcDefaults("tile");
  const seoOfferCurrency = useSeoOfferCurrency();
  useSeo(
    !embedded
      ? {
          title: "Tile Calculator: How Many Tiles Do I Need?",
          description:
            "Free tile calculator. Enter your floor or wall dimensions and tile size to calculate tile quantity, boxes, adhesive, grout, and labour cost.",
          canonicalPath: "/tile-calculator",
          ogType: "website",
          keywords:
            "tile calculator, how many tiles do i need, tile quantity calculator, floor tile calculator, wall tile calculator",
          structuredDataArray: [
            {
              "@context": "https://schema.org",
              "@type": "SoftwareApplication",
              name: "FRELUX Tile Calculator",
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
                  name: "Tile Calculator",
                  item: `${SITE_URL}/tile-calculator`,
                },
              ],
            },
            {
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: [
                {
                  "@type": "Question",
                  name: "How do I calculate how many tiles I need?",
                  acceptedAnswer: {
                    "@type": "Answer",
                    text: "Measure the area to be tiled and divide by the area of one tile. Add 10–15% for cuts and breakage.",
                  },
                },
                {
                  "@type": "Question",
                  name: "How much extra tile should I buy?",
                  acceptedAnswer: {
                    "@type": "Answer",
                    text: "Buy 10–15% more tiles than calculated to cover cuts, breakage, and future repairs.",
                  },
                },
              ],
            },
          ],
        }
      : null,
  );

  const { user } = useAuth();
  const mountedRef = useRef(true);
  useEffect(() => {
    trackRecentTool("/tile-calculator", "Tile Calculator", "Grid3x3");
    return () => {
      mountedRef.current = false;
    };
  });
  const [tileSizes, setTileSizes] = useState<DbTileSize[]>([]);
  const [tileMaterials, setTileMaterials] = useState<DbTileMaterial[]>([]);
  const [settings, setSettings] = useState<DbSiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<TileCalcResult | null>(null);
  // Engine features
  const engine = useEngineFeatures({ calculatorType: "tile" });
  const [alreadyHave, setAlreadyHave] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  const { market, marketCode } = useMarket();
  const { symbol: displayCurrencySymbol, code: displayCurrencyCode } =
    useDisplayCurrency();
  // Globalization: the visitor's market currency wins; the site setting is only
  // the fallback for a market with no currency configured.
  const currencySymbol =
    market?.currencySymbol ??
    displayCurrencySymbol ??
    settings?.default_currency_symbol ??
    "";
  const currency =
    market?.currencyCode ??
    displayCurrencyCode ??
    settings?.default_currency ??
    "";
  const [tileMode, setTileMode] = useState<"single" | "house">("single");
  const [houseRooms, setHouseRooms] = useState<HouseRoomRow[]>([]);
  const [presetId, setPresetId] = useState("");
  /**
   * Wall openings as rows rather than one typed total. The rows are deducted
   * with the shared finishing policy, so the same door comes off a tiled wall
   * exactly as it comes off a painted one.
   */
  const [wallOpenings, setWallOpenings] = useState<OpeningRow[]>([]);
  const [quickAdd, setQuickAdd] = useState({ length: 0, width: 0, count: 1 });
  const marketPresets: BuildingPreset[] = getBuildingPresets(marketCode);
  // The shared waste allowance seeds this page's margin, and edits here flow
  // back to it. The engine still applies the margin exactly once, inside
  // calculateTiles, so nothing is doubled.
  const {
    percentFor: sharedWastePercentFor,
    setMaterialPercent: rememberWastePercent,
  } = useWasteSettings();
  const [input, setInput] = useState<TileCalcInput>({
    surfaceType: "floor",
    method: "adhesive",
    length: 0,
    quantity: 1,
    width: 0,
    height: 0,
    tileWidthMm: 300,
    tileHeightMm: 300,
    tilesPerBox: 11,
    // Prices start empty on purpose. A calculator must never ship its own
    // material price: the user either accepts the FRELUX figure (labelled
    // indicative) or types the price they were quoted.
    tilePricePerBox: 0,
    adhesiveCoverageRate: 5,
    adhesivePricePerBag: 0,
    cementCoverageRate: 5,
    cementPricePerBag: 0,
    cementPackageSize: 1,
    sandCoverageRate: 5,
    sandPricePerBag: 0,
    sandPackageSize: 1,
    sandUnitKey: defaultSandUnit(market.marketCode).key,
    sandUnitLabel: defaultSandUnit(market.marketCode).label,
    sandUnitCubicMetres: defaultSandUnit(market.marketCode).cubicMetres,
    bedThicknessMm: 25,
    groutCoverageRate: 20,
    groutPricePerKg: 0,
    spacerCoverageRate: 50,
    spacerPricePerPack: 0,
    spacerPackageSize: 1,
    wasteMargin: sharedWastePercentFor("tiles"),
    openingArea: 0,
    layoutPattern: "straight",
    labourRatePerSqm: 2000,
    unit: resolveMarketRoomUnit(market, "meters"),
  });

  // The engine takes one opening area, so the rows are totalled into the field
  // the page already had. Nothing is clobbered while the rows are empty: a
  // visitor who typed a single figure keeps it.
  useEffect(() => {
    if (input.surfaceType !== "wall" || wallOpenings.length === 0) return;
    const display = tileOpeningAreaDisplay(wallOpenings, input.unit);
    setInput((s) =>
      s.openingArea === display ? s : { ...s, openingArea: display },
    );
  }, [wallOpenings, input.unit, input.surfaceType]);

  // "Start over" returns to the figures the page opened with. The opening input
  // is captured on the first render, so values handed over from another
  // calculator come back too, market sand unit included.
  const openingInput = useRef(input);
  const resetInputs = () => {
    setInput(openingInput.current);
    setResult(null);
    setAlreadyHave(0);
    setTileMode("single");
    setPresetId("");
  };
  // Every material price carries its source. "frelux" means the figure in
  // the price book, which is indicative until verified; "custom" means the
  // number the user typed. The engine only ever sees one number per material.
  type PriceKey = "tile" | "adhesive" | "cement" | "sand" | "grout" | "spacer";
  const PRICE_FIELD: Record<PriceKey, keyof TileCalcInput> = {
    tile: "tilePricePerBox",
    adhesive: "adhesivePricePerBag",
    cement: "cementPricePerBag",
    sand: "sandPricePerBag",
    grout: "groutPricePerKg",
    spacer: "spacerPricePerPack",
  };
  const [sandBook, setSandBook] = useState<{
    price: number | null;
    unit: string | null;
  }>({ price: null, unit: null });
  const [freluxPrices, setFreluxPrices] = useState<
    Record<PriceKey, number | null>
  >({
    tile: null,
    adhesive: null,
    cement: null,
    sand: null,
    grout: null,
    spacer: null,
  });
  const [priceSources, setPriceSources] = useState<
    Record<PriceKey, PriceSource>
  >({
    tile: "frelux",
    adhesive: "frelux",
    cement: "frelux",
    sand: "frelux",
    grout: "frelux",
    spacer: "frelux",
  });
  const setPriceSource = (key: PriceKey, source: PriceSource) => {
    setPriceSources((prev) => ({ ...prev, [key]: source }));
    // Switching to FRELUX restores the book figure. Switching to custom
    // clears it, so a typed price is always the user's own and never a book
    // price wearing a custom label.
    update(
      PRICE_FIELD[key],
      (source === "frelux" ? (freluxPrices[key] ?? 0) : 0) as never,
    );
  };
  const customPrice = (key: PriceKey) =>
    priceSources[key] === "custom"
      ? Number(input[PRICE_FIELD[key]] ?? 0)
      : null;
  const setCustomPrice = (key: PriceKey, value: number | null) =>
    update(PRICE_FIELD[key], (value ?? 0) as never);

  // Tile sizes are stored in millimetres, the unit the quantity engine uses.
  // Imperial markets buy tiles by the inch (12x24, 6x6), so the fields show and
  // accept inches there and convert once on the way in.
  const [sizeUnit, setSizeUnit] = useState<"mm" | "in">(() =>
    resolveMarketRoomUnit(market, "meters") === "feet" ? "in" : "mm",
  );
  const mmToSize = (mm: number) =>
    sizeUnit === "mm" ? mm : Math.round((mm / 25.4) * 10) / 10;
  const sizeToMm = (value: number) =>
    sizeUnit === "mm" ? Math.round(value) : Math.round(value * 25.4);
  const tileSizeLabel = `${mmToSize(input.tileWidthMm)}×${mmToSize(
    input.tileHeightMm,
  )}${sizeUnit === "mm" ? "mm" : "in"}`;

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

  // The purchase unit for sand is market specific: a trip in Nigeria, a bulk
  // bag in the United Kingdom, a cubic yard in the United States.
  useEffect(() => {
    const unit = defaultSandUnit(market.marketCode);
    setInput((prev) =>
      prev.sandUnitLabel
        ? prev
        : {
            ...prev,
            sandUnitKey: unit.key,
            sandUnitLabel: unit.label,
            sandUnitCubicMetres: unit.cubicMetres,
          },
    );
  }, [market]);

  const { templateData: loadedTemplate } = useTemplateLoader();
  useEffect(() => {
    if (loadedTemplate?.input_data) {
      setInput(loadedTemplate.input_data as unknown as TileCalcInput);
    }
  }, [loadedTemplate]);

  useEffect(() => {
    async function load() {
      const [sizesRes, matRes, settingsRes] = await Promise.all([
        fetchTileSizes(),
        fetchTileMaterials(),
        fetchSiteSettings(),
      ]);
      setTileSizes(sizesRes.data);
      setTileMaterials(matRes.data);
      setSettings(settingsRes.data);

      // Remember what the price book holds for this market. These figures are
      // the FRELUX side of the choice, and they are shown as indicative, never
      // as a supplier quote.
      const bookPrice = (category: string) => {
        const row = matRes.data.find((m) => m.category === category);
        const price = row ? Number(row.unit_price) : NaN;
        return Number.isFinite(price) && price > 0 ? price : null;
      };
      const sandRow = matRes.data.find((m) => m.category === "sand");
      setSandBook({
        price: bookPrice("sand"),
        unit: sandRow?.unit ?? null,
      });
      setFreluxPrices({
        tile: null,
        adhesive: bookPrice("adhesive"),
        cement: bookPrice("cement"),
        sand: null,
        grout: bookPrice("grout"),
        spacer: bookPrice("spacer"),
      });

      // Auto-fill material prices from seeded data
      const adhesive = matRes.data.find((m) => m.category === "adhesive");
      if (adhesive) {
        setInput((prev) => ({
          ...prev,
          adhesiveCoverageRate: Number(adhesive.coverage_rate),
          adhesivePricePerBag: Number(adhesive.unit_price),
        }));
      }
      const cement = matRes.data.find((m) => m.category === "cement");
      if (cement) {
        setInput((prev) => ({
          ...prev,
          cementCoverageRate: Number(cement.coverage_rate),
          cementPricePerBag: Number(cement.unit_price),
          cementPackageSize: Number(cement.package_size) || 1,
        }));
      }
      const sand = matRes.data.find((m) => m.category === "sand");
      if (sand) {
        setInput((prev) => ({
          ...prev,
          sandCoverageRate: Number(sand.coverage_rate),
          sandPricePerBag: Number(sand.unit_price),
          sandPackageSize: Number(sand.package_size) || 1,
        }));
      }
      const grout = matRes.data.find((m) => m.category === "grout");
      if (grout) {
        setInput((prev) => ({
          ...prev,
          groutCoverageRate: Number(grout.coverage_rate),
          groutPricePerKg: Number(grout.unit_price),
        }));
      }
      const spacer = matRes.data.find((m) => m.category === "spacer");
      if (spacer) {
        setInput((prev) => ({
          ...prev,
          spacerCoverageRate: Number(spacer.coverage_rate),
          spacerPricePerPack: Number(spacer.unit_price),
          spacerPackageSize: Number(spacer.package_size) || 1,
        }));
      }
      const labour = matRes.data.find((m) => m.category === "labour");
      if (labour) {
        setInput((prev) => ({
          ...prev,
          labourRatePerSqm: Number(labour.labour_rate_per_sqm),
        }));
      }

      setLoading(false);
    }
    load();
  }, []);

  const sandUnit = findSandUnit(
    market.marketCode,
    input.sandUnitKey,
    input.sandUnitLabel,
  );
  const sandUnitOptionsForMarket = sandUnitOptions(market.marketCode);
  // A "per bag" sand price cannot stand in for a trip, so the book figure is
  // only offered when it is quoted in the unit being bought.
  const freluxSandPrice = bookUnitMatches(sandUnit.key, sandBook.unit)
    ? sandBook.price
    : null;

  function update<K extends keyof TileCalcInput>(
    key: K,
    value: TileCalcInput[K],
  ) {
    setInput((prev) => ({ ...prev, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  }

  function onTileSizeChange(sizeId: string) {
    const size = tileSizes.find((s) => s.id === sizeId);
    if (size) {
      setInput((prev) => ({
        ...prev,
        tileWidthMm: size.width_mm,
        tileHeightMm: size.height_mm,
        tilesPerBox: size.tiles_per_box,
      }));
    }
  }

  // ── Whole House mode: market presets + editable room floors ──
  function applyTilePreset(id: string) {
    const seeded = houseRowsFromPreset(marketCode, id, input.unit);
    if (!seeded) return;
    setPresetId(id);
    setHouseRooms(seeded.rows);
  }

  function updateHouseRoom(id: string, patch: Partial<HouseRoomRow>) {
    setHouseRooms((rows) =>
      rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    );
  }

  function removeHouseRoom(id: string) {
    setHouseRooms((rows) => rows.filter((r) => r.id !== id));
  }

  function addHouseRoom() {
    setHouseRooms((rows) => [
      ...rows,
      {
        id: `tile-room-${Date.now()}`,
        label: `Room ${rows.length + 1}`,
        length: 0,
        width: 0,
        quantity: 1,
        doors: 0,
        windows: 0,
      },
    ]);
  }

  /** Quick-add: N identical single rooms in one step (custom input). */
  function addIdenticalRooms() {
    const { length, width, count } = quickAdd;
    if (length <= 0 || width <= 0 || count < 1) return;
    setHouseRooms((rows) => [
      ...rows,
      {
        id: `tile-room-${Date.now()}`,
        label: `${count > 1 ? `${count} identical rooms` : "Room"}`,
        length,
        width,
        quantity: count,
        doors: 0,
        windows: 0,
      },
    ]);
    setQuickAdd({ length: 0, width: 0, count: 1 });
  }

  function compute() {
    const e: Record<string, string> = {};
    if (tileMode === "house") {
      if (houseRooms.length === 0)
        e.houseRooms = "Pick a house type above or add rooms manually";
      else if (houseRooms.some((r) => r.length <= 0 || r.width <= 0))
        e.houseRooms = "Every room needs a length and a width";
      setErrors(e);
      if (Object.keys(e).length > 0) return;

      // Whole-house floors: sum every room's floor area (converted to
      // m²), then buy tiles ONCE for the whole project so boxes and
      // consumables round on the combined area, not per room.
      const totalAreaM2 = houseFloorAreaM2(houseRooms, input.unit);
      const houseInput: TileCalcInput = {
        ...input,
        surfaceType: "floor",
        unit: "meters",
        length: Math.round(totalAreaM2 * 10000) / 10000,
        width: 1,
        height: 0,
        quantity: 1,
      };
      const r = monitoredCalc("Tile Calculator", () =>
        calculateTile(houseInput, tileMaterials, currency, currencySymbol),
      );
      finishCompute(r, "house");
      return;
    }

    if (input.length <= 0) e.length = "Enter a valid length";
    if (input.surfaceType === "floor" && input.width <= 0)
      e.width = "Enter a valid width";
    if (input.surfaceType === "wall" && input.height <= 0)
      e.height = "Enter a valid height";
    if (input.surfaceType === "wall") {
      const openingArea = input.openingArea ?? 0;
      const grossArea =
        input.length *
        input.height *
        Math.max(1, Math.round(input.quantity ?? 1));
      if (!Number.isFinite(openingArea) || openingArea < 0) {
        e.openingArea = "Enter a valid opening area, or 0 if there are none";
      } else if (openingArea > grossArea) {
        e.openingArea = "Opening area cannot exceed the total gross wall area";
      }
    }
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    const r = monitoredCalc("Tile Calculator", () =>
      calculateTile(
        { ...input, marketCode },
        tileMaterials,
        currency,
        currencySymbol,
      ),
    );
    finishCompute(r, input.surfaceType);
    return;
  }

  function finishCompute(r: TileCalcResult, mode: string) {
    trackCalculation("tile");
    trackCalculationWithRewards("tile", "Tile Calculator");
    setResult(r);
    track("tile_calculated", {
      surfaceType: mode,
      area: r.surfaceArea,
      tiles: r.tilesNeeded,
    });
    void saveEstimateHistory(user?.id ?? null, {
      calculator_type: "tile",
      project_name: `Tile: ${mode}`,
      input_data: {
        tileMode: mode,
        ...(mode === "house" ? { houseRooms } : input),
      } as unknown as Record<string, unknown>,
      result_data: r as unknown as Record<string, unknown>,
    }).catch(() => {});
    logAnalyticsEvent("tile_calculated", {
      surfaceType: mode,
      area: r.surfaceArea,
      tiles: r.tilesNeeded,
    });
  }

  function startOver() {
    setResult(null);
    setInput({ ...input, length: 0, width: 0, height: 0 });
  }

  async function handleSave() {
    if (!user || !result) return;
    setSaving(true);
    const { error } = await saveUserProject("Tile Calculation", "tile", {
      ...input,
      result,
    });
    setSaveMsg(error ? `Save failed: ${error}` : "Saved to your projects");
    setSaving(false);
    setTimeout(() => setSaveMsg(""), 3000);
  }

  const { fieldsRef, resultsRef, missing, handleCalculate } =
    useCalculatorFeedback<HTMLDivElement>();

  if (loading) {
    return (
      <>
        {!embedded && (
          <>
            <PageHeader
              eyebrow="Calculate"
              title={tx("Tile Calculator")}
              methodologyLink={Boolean(result)}
              subtitle={tx("Calculate tile quantities, adhesive, and grout.")}
              breadcrumbs={[
                { label: "Home", path: "/" },
                { label: "Calculators", path: "/construction-tools" },
                { label: "Tile Calculator" },
              ]}
            />
            <WorkWeatherBanner workType="tiling" />
          </>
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
          eyebrow="Calculate"
          title={tx("Tile Calculator")}
          subtitle="Calculate tile quantity, boxes, adhesive, grout, and labour cost for your tiling project."
          breadcrumbs={[
            { label: "Home", path: "/" },
            { label: "Calculators", path: "/construction-tools" },
            { label: "Tile Calculator" },
          ]}
        />
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <LoadTemplateButton
          calculatorType="tile"
          onLoad={(t) => setInput(t.input_data as unknown as TileCalcInput)}
        />
        <SaveTemplateButton
          calculatorType="tile"
          inputData={input as unknown as Record<string, unknown>}
          defaultName={`${input.length}×${input.width} ${input.surfaceType}`}
        />
      </div>
      <div
        role="region"
        aria-label={tx("Tile calculator")}
        className="mx-auto max-w-3xl px-4 py-10 sm:px-6"
      >
        {!result && (
          <div className="calc-card card p-6 sm:p-8 dark:border-white/5 dark:bg-card">
            {/* Project mode: single surface or whole house */}
            <h2 className="text-lg font-bold text-foreground dark:text-primary-foreground">
              What are you tiling?
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              One surface, or the floors of a whole house?
            </p>
            <DisplayPreferencesBar
              compact
              className="mt-4 text-left"
              onSystemChange={(system) =>
                update("unit", system === "imperial" ? "feet" : "meters")
              }
            />
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    value: "single",
                    label: "Single Surface",
                    desc: "One floor or wall (or several identical ones)",
                    icon: <Grid3x3 aria-hidden="true" className="h-5 w-5" />,
                  },
                  {
                    value: "house",
                    label: "Whole House Floors",
                    desc: "Pick a house type and tile every room floor",
                    icon: <Home aria-hidden="true" className="h-5 w-5" />,
                  },
                ] as const
              ).map((m) => {
                const selected = tileMode === m.value;
                return (
                  <Button
                    variant="ghost"
                    key={m.value}
                    type="button"
                    onClick={() => setTileMode(m.value)}
                    className={
                      "select-card flex whitespace-normal min-w-0 h-auto items-start gap-3 rounded-xl border p-4 text-left " +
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
                      {m.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-foreground dark:text-primary-foreground">
                        {m.label}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {m.desc}
                      </span>
                    </span>
                  </Button>
                );
              })}
            </div>

            {tileMode === "house" ? (
              <>
                <TileHouseEditor
                  marketPresets={marketPresets}
                  presetId={presetId}
                  onApplyPreset={applyTilePreset}
                  rooms={houseRooms}
                  onUpdateRoom={updateHouseRoom}
                  onRemoveRoom={removeHouseRoom}
                  onAddRoom={addHouseRoom}
                  quickAdd={quickAdd}
                  setQuickAdd={setQuickAdd}
                  onAddIdenticalRooms={addIdenticalRooms}
                  unitShort={unitShortLabel(input.unit)}
                  error={errors.houseRooms}
                  unit={input.unit}
                  onUnitChange={(u) => {
                    update("unit", u);
                    // Reseed the preset in the new unit so numbers stay
                    // consistent; manual rooms are left untouched.
                    if (presetId) applyTilePreset(presetId);
                  }}
                />
                <DeviceRoomsBar
                  rooms={houseRooms}
                  onImport={(rows) =>
                    setHouseRooms((current) => [...current, ...rows])
                  }
                  unit={input.unit}
                  market={marketCode}
                  className="mt-4"
                />
              </>
            ) : (
              <>
                {/* Surface type */}
                <h2 className="text-lg font-bold text-foreground dark:text-primary-foreground">
                  {tx("Surface type")}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Are you tiling a floor or a wall?
                </p>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      {
                        value: "floor",
                        label: "Floor",
                        desc: "Tile a floor surface",
                      },
                      {
                        value: "wall",
                        label: "Wall",
                        desc: "Tile a wall surface",
                      },
                    ] as const
                  ).map((s) => {
                    const selected = input.surfaceType === s.value;
                    return (
                      <Button
                        variant="ghost"
                        key={s.value}
                        type="button"
                        onClick={() => update("surfaceType", s.value)}
                        className={
                          "select-card flex whitespace-normal min-w-0 h-auto items-start gap-3 rounded-xl border p-4 text-left " +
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
                          <Grid3x3 aria-hidden="true" className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-foreground dark:text-primary-foreground">
                            {s.label}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {s.desc}
                          </span>
                        </span>
                      </Button>
                    );
                  })}
                </div>

                {/* Unit toggle */}
                <div className="mt-6">
                  <div className="inline-flex rounded-lg border border-border p-1">
                    <UnitToggle
                      value={input.unit}
                      onChange={(u) => update("unit", u)}
                    />
                  </div>
                  <div className="mt-3">
                    <MeasurementTip what="measurement unit and tile size" />
                  </div>
                </div>

                {/* Dimensions */}
                <div ref={fieldsRef} className="mt-6 grid gap-4 sm:grid-cols-2">
                  <Field
                    label={
                      input.surfaceType === "floor"
                        ? "Floor length"
                        : "Wall length"
                    }
                    suffix={unitShortLabel(input.unit)}
                    error={errors.length}
                  >
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      aria-required="true"
                      data-required="true"
                      data-field-label={
                        input.surfaceType === "floor"
                          ? "Floor length"
                          : "Wall length"
                      }
                      value={input.length || ""}
                      onChange={(e) => update("length", Number(e.target.value))}
                      className="input-field"
                      placeholder="0.00"
                    />
                  </Field>
                  {input.surfaceType === "floor" ? (
                    <Field
                      label="Floor width"
                      suffix={unitShortLabel(input.unit)}
                      error={errors.width}
                    >
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        aria-required="true"
                        data-required="true"
                        data-field-label="Floor width"
                        value={input.width || ""}
                        onChange={(e) =>
                          update("width", Number(e.target.value))
                        }
                        className="input-field"
                        placeholder="0.00"
                      />
                    </Field>
                  ) : (
                    <Field
                      label="Wall height"
                      suffix={unitShortLabel(input.unit)}
                      error={errors.height}
                    >
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={input.height || ""}
                        onChange={(e) =>
                          update("height", Number(e.target.value))
                        }
                        className="input-field"
                        placeholder="0.00"
                      />
                    </Field>
                  )}
                  {input.surfaceType === "wall" && (
                    <Field
                      label="Total door and window opening area"
                      suffix={`${unitShortLabel(input.unit)}²`}
                      error={errors.openingArea}
                      hint="Enter the combined area across all identical walls. Use 0 if there are no openings."
                    >
                      <input
                        type="number"
                        min={0}
                        max={
                          input.length *
                          input.height *
                          Math.max(1, Math.round(input.quantity ?? 1))
                        }
                        step="0.01"
                        value={input.openingArea || ""}
                        aria-invalid={Boolean(errors.openingArea)}
                        onChange={(e) =>
                          update(
                            "openingArea" as keyof typeof input,
                            Math.min(
                              input.length *
                                input.height *
                                Math.max(1, Math.round(input.quantity ?? 1)),
                              Math.max(0, Number(e.target.value) || 0),
                            ),
                          )
                        }
                        className="input-field"
                      />
                    </Field>
                  )}
                  {input.surfaceType === "wall" && (
                    <div className="mt-3">
                      <OpeningsEditor
                        openings={wallOpenings}
                        onChange={setWallOpenings}
                        unitSystem={
                          input.unit === "feet" ? "imperial" : "metric"
                        }
                        title="Doors and windows in the tiled walls"
                        description="Enter the openings instead of one combined figure. They are deducted with the shared finishing policy and the total fills the field above."
                        deductionPolicy="trade"
                        variant="bare"
                      />
                    </div>
                  )}
                </div>

                {/* Identical surfaces */}
                <div className="mt-4 max-w-xs">
                  <Field
                    label="Number of identical surfaces"
                    hint="Tiling 3 identical bedroom floors? Set 3 and buy for all at once."
                  >
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={input.quantity ?? 1}
                      onChange={(e) =>
                        update(
                          "quantity" as keyof typeof input,
                          Math.max(1, Math.round(Number(e.target.value) || 1)),
                        )
                      }
                      className="input-field"
                    />
                  </Field>
                </div>
              </>
            )}

            {/* Tile size */}
            <div className="mt-6">
              <Field
                label="Tile size"
                hint="Select a standard size or enter custom dimensions"
                help="tile-size"
              >
                <select
                  onChange={(e) => onTileSizeChange(e.target.value)}
                  className="input-field"
                  defaultValue=""
                >
                  <option value="">{tx("Custom size")}</option>
                  {tileSizes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.tiles_per_box}/box)
                    </option>
                  ))}
                </select>
              </Field>
              <div
                role="group"
                aria-label="Tile size unit"
                className="mt-4 flex w-fit overflow-hidden rounded-md border border-input"
              >
                {(["mm", "in"] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    aria-pressed={sizeUnit === u}
                    onClick={() => setSizeUnit(u)}
                    className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                      sizeUnit === u
                        ? "bg-primary text-primary-foreground"
                        : "bg-transparent text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {u === "mm" ? "mm" : "inch"}
                  </button>
                ))}
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field
                  label={`Tile width (${sizeUnit === "mm" ? "mm" : "in"})`}
                >
                  <input
                    type="number"
                    min={sizeUnit === "mm" ? 1 : 0.1}
                    step={sizeUnit === "mm" ? 1 : 0.5}
                    value={mmToSize(input.tileWidthMm)}
                    onChange={(e) =>
                      update(
                        "tileWidthMm",
                        Math.max(1, sizeToMm(Number(e.target.value))),
                      )
                    }
                    className="input-field"
                  />
                </Field>
                <Field
                  label={`Tile height (${sizeUnit === "mm" ? "mm" : "in"})`}
                >
                  <input
                    type="number"
                    min={sizeUnit === "mm" ? 1 : 0.1}
                    step={sizeUnit === "mm" ? 1 : 0.5}
                    value={mmToSize(input.tileHeightMm)}
                    onChange={(e) =>
                      update(
                        "tileHeightMm",
                        Math.max(1, sizeToMm(Number(e.target.value))),
                      )
                    }
                    className="input-field"
                  />
                </Field>
              </div>
            </div>

            {/* Pricing */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field label="Tiles per box">
                <input
                  type="number"
                  min={1}
                  value={input.tilesPerBox}
                  onChange={(e) =>
                    update("tilesPerBox", Number(e.target.value))
                  }
                  className="input-field"
                />
              </Field>
              <Field label={`Price per box (${currencySymbol})`}>
                <input
                  type="number"
                  min={0}
                  value={input.tilePricePerBox || ""}
                  onChange={(e) =>
                    update("tilePricePerBox", Number(e.target.value))
                  }
                  className="input-field"
                  placeholder="0"
                />
              </Field>
            </div>

            {/* Installation method */}
            <div className="mt-6">
              <h2 className="text-lg font-bold text-foreground">
                {tx("Installation method")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {tx("Choose how the tiles will be installed.")}
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      value: "adhesive",
                      label: "Tile Adhesive Method",
                      desc: "Pre-mixed adhesive (recommended)",
                    },
                    {
                      value: "traditional",
                      label: "Traditional Method",
                      desc: "Cement + sharp sand mix",
                    },
                  ] as const
                ).map((m) => {
                  const selected = input.method === m.value;
                  return (
                    <Button
                      variant="ghost"
                      key={m.value}
                      type="button"
                      onClick={() => update("method", m.value)}
                      className={
                        "select-card flex whitespace-normal min-w-0 h-auto items-start gap-3 rounded-xl border p-4 text-left " +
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
                        <Grid3x3 aria-hidden="true" className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-foreground">
                          {m.label}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {m.desc}
                        </span>
                      </span>
                    </Button>
                  );
                })}
              </div>
            </div>

            <div
              role="note"
              className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <span className="font-semibold">Prices are yours to set. </span>
              {FRELUX_PRICE_NOTICE}
            </div>

            {/* Material inputs based on method */}
            {input.method === "adhesive" && (
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <MaterialPriceField
                  label="Tile adhesive"
                  unitLabel="per bag"
                  currencySymbol={currencySymbol}
                  source={priceSources.adhesive}
                  onSourceChange={(source) =>
                    setPriceSource("adhesive", source)
                  }
                  customValue={customPrice("adhesive")}
                  onCustomChange={(value) => setCustomPrice("adhesive", value)}
                  freluxValue={freluxPrices.adhesive}
                />
                <Field label="Adhesive coverage (m²/bag)">
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={input.adhesiveCoverageRate || ""}
                    onChange={(e) =>
                      update("adhesiveCoverageRate", Number(e.target.value))
                    }
                    className="input-field"
                    placeholder="0"
                  />
                </Field>
              </div>
            )}

            {input.method === "traditional" && (
              <div className="mt-6 space-y-4 rounded-lg border border-primary/20 bg-primary/5 p-4">
                <p className="text-xs font-semibold text-muted-foreground">
                  Cement and sharp sand
                </p>

                <div className="grid gap-4 sm:grid-cols-2">
                  <MaterialPriceField
                    label="Cement"
                    unitLabel="per bag"
                    currencySymbol={currencySymbol}
                    source={priceSources.cement}
                    onSourceChange={(source) =>
                      setPriceSource("cement", source)
                    }
                    customValue={customPrice("cement")}
                    onCustomChange={(value) => setCustomPrice("cement", value)}
                    freluxValue={freluxPrices.cement}
                  />
                  <Field label="Cement coverage (m² per bag)">
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      value={input.cementCoverageRate || ""}
                      onChange={(e) =>
                        update("cementCoverageRate", Number(e.target.value))
                      }
                      className="input-field"
                      placeholder="0"
                    />
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Sand is bought by">
                    <select
                      className="input-field"
                      value={sandUnit.label}
                      onChange={(e) => {
                        const chosen = sandUnitOptionsForMarket.find(
                          (unit) => unit.label === e.target.value,
                        );
                        if (!chosen) return;
                        setInput((prev) => ({
                          ...prev,
                          sandUnitKey: chosen.key,
                          sandUnitLabel: chosen.label,
                          sandUnitCubicMetres: chosen.cubicMetres,
                        }));
                      }}
                    >
                      {sandUnitOptionsForMarket.map((unit) => (
                        <option key={unit.label} value={unit.label}>
                          {unit.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Mortar bed depth (mm)">
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={input.bedThicknessMm ?? 25}
                      onChange={(e) =>
                        update("bedThicknessMm", Number(e.target.value))
                      }
                      className="input-field"
                      placeholder="25"
                    />
                  </Field>
                </div>

                <MaterialPriceField
                  label={`Sharp sand (${sandUnit.label.toLowerCase()})`}
                  unitLabel="per unit"
                  currencySymbol={currencySymbol}
                  source={priceSources.sand}
                  onSourceChange={(source) => setPriceSource("sand", source)}
                  customValue={customPrice("sand")}
                  onCustomChange={(value) => setCustomPrice("sand", value)}
                  freluxValue={freluxSandPrice}
                  hint={`${sandUnit.note} One ${sandUnit.label.toLowerCase()} is about ${sandUnit.cubicMetres} m³.`}
                />
                <SandQuantityHint
                  volume={
                    input.length * input.width > 0
                      ? ((input.length *
                          input.width *
                          (input.bedThicknessMm ?? 25)) /
                          1000) *
                        0.8 *
                        (1 + input.wasteMargin / 100)
                      : 0
                  }
                  unit={sandUnit}
                  market={market.marketCode}
                />
              </div>
            )}

            {/* Grout + spacers: prices come from the book or from the user */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <MaterialPriceField
                label="Grout"
                unitLabel="per kg"
                currencySymbol={currencySymbol}
                source={priceSources.grout}
                onSourceChange={(source) => setPriceSource("grout", source)}
                customValue={customPrice("grout")}
                onCustomChange={(value) => setCustomPrice("grout", value)}
                freluxValue={freluxPrices.grout}
              />
              <Field label="Grout coverage (m² per kg)">
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={input.groutCoverageRate || ""}
                  onChange={(e) =>
                    update("groutCoverageRate", Number(e.target.value))
                  }
                  className="input-field"
                  placeholder="0"
                />
              </Field>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <MaterialPriceField
                label="Tile spacers"
                unitLabel="per pack"
                currencySymbol={currencySymbol}
                source={priceSources.spacer}
                onSourceChange={(source) => setPriceSource("spacer", source)}
                customValue={customPrice("spacer")}
                onCustomChange={(value) => setCustomPrice("spacer", value)}
                freluxValue={freluxPrices.spacer}
              />
              <Field label="Spacer coverage (m²/pack)">
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={input.spacerCoverageRate || ""}
                  onChange={(e) =>
                    update("spacerCoverageRate", Number(e.target.value))
                  }
                  className="input-field"
                  placeholder="0"
                />
              </Field>
            </div>

            {/* Layout drives a recommendation, never a silent calculation change. */}
            <div className="mt-6 max-w-md">
              <Field
                label="Tile layout pattern"
                hint="Pattern advice is indicative only; confirm the actual cut layout before ordering."
              >
                <select
                  value={input.layoutPattern ?? "straight"}
                  onChange={(e) =>
                    update(
                      "layoutPattern" as keyof typeof input,
                      e.target.value as "straight" | "diagonal",
                    )
                  }
                  className="input-field"
                >
                  <option value="straight">Straight / grid</option>
                  <option value="diagonal">Diagonal</option>
                </select>
              </Field>
              <p className="mt-2 text-xs text-muted-foreground">
                {input.layoutPattern === "diagonal"
                  ? "One published guide suggests 15% extra for intricate or diagonal layouts; actual cuts, tile size, and room geometry still matter."
                  : "One published guide suggests 10% extra for straightforward layouts; actual cuts and room geometry still matter."}{" "}
                Choose an allowance below to apply it; this recommendation never
                changes your setting automatically.{" "}
                <a
                  className="underline underline-offset-2"
                  href="https://www.cletile.com/blogs/cle-education/how-much-extra-tile-to-buy"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Read the guidance
                </a>
                .
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(input.layoutPattern === "diagonal" ? [15] : [10]).map(
                  (recommendedWaste) => (
                    <Button
                      key={recommendedWaste}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => update("wasteMargin", recommendedWaste)}
                    >
                      Apply {recommendedWaste}%
                    </Button>
                  ),
                )}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Uneven or unsound substrate needs assessment and preparation;
                extra tiles do not correct it.
              </p>
            </div>

            {/* Waste margin */}
            <div className="mt-6">
              <span className="block text-sm font-semibold text-card-foreground">
                {tx("Waste / safety margin")}
              </span>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Buys extra tiles for cuts, breakage, and future repairs, the
                quantity is multiplied by a factor (10% = ×1.10, 15% = ×1.15).
              </p>
              <WasteMarginControl
                value={input.wasteMargin}
                onChange={(w) => {
                  update("wasteMargin", w);
                  rememberWastePercent("tiles", w);
                }}
                options={[0, 5, 10, 15, 20]}
              />
            </div>

            <div className="mt-4">
              <MissingFieldsNotice fields={missing} />
            </div>

            {Object.keys(errors).length > 0 && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <p>{tx("Please fix the errors above before calculating.")}</p>
              </div>
            )}

            <Button
              variant="default"
              type="button"
              onClick={() => handleCalculate(compute)}
              className="btn-glow mt-6 w-full sm:w-auto"
            >
              {tx("Calculate Tiles")} <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        {result && (
          <div ref={resultsRef}>
            <CalculatorResetButton onReset={resetInputs} className="mb-4" />
            <TileResultCard
              result={result}
              input={input}
              tileSizeLabel={tileSizeLabel}
              currencySymbol={currencySymbol}
              onAgain={() => setResult(null)}
              onStartOver={startOver}
              user={user}
              onSave={handleSave}
              saving={saving}
              saveMsg={saveMsg}
              calcDefaults={{
                howCalculatedText:
                  (calcDefaults.howCalculatedText as string) || "",
                estimateDisclaimer: calcDefaults.estimateDisclaimer,
              }}
              engine={engine}
              alreadyHave={alreadyHave}
              onAlreadyHaveChange={setAlreadyHave}
            />
          </div>
        )}

        {result && (
          <RewardedFeatureGate
            toolKey="advanced_calculator"
            featureName="AI Advanced Calculator"
            features={ADVANCED_FEATURES}
          >
            {(access) => (
              <AdvancedCalculator
                toolKey="tile"
                toolLabel="Tile Calculator"
                contextSummary={`Tile Calculator Results:
- Surface type: ${input.surfaceType}
- Method: ${input.method}
- Gross surface area: ${formatNumber(result.surfaceArea)} m²
- Opening deductions: ${formatNumber(result.openingArea)} m²
- Net tiled area: ${formatNumber(result.netSurfaceArea)} m²
- Tile size: ${tileSizeLabel}
- Tiles needed: ${result.tilesNeeded}
- Boxes needed: ${result.boxesNeeded}
- Tile cost: ${result.currencySymbol}${formatNumber(result.tileCost)}
- Adhesive: ${formatNumber(result.adhesiveNeeded)} bags @ ${result.currencySymbol}${formatNumber(result.adhesiveCost)}
- Cement: ${formatNumber(result.cementNeeded)} bags @ ${result.currencySymbol}${formatNumber(result.cementCost)}
- Sand: ${formatNumber(result.sandNeeded)} m³ @ ${result.currencySymbol}${formatNumber(result.sandCost)}
- Grout: ${formatNumber(result.groutNeeded)} kg @ ${result.currencySymbol}${formatNumber(result.groutCost)}
- Spacers: ${result.spacerNeeded} packs @ ${result.currencySymbol}${formatNumber(result.spacerCost)}
- Material cost: ${result.currencySymbol}${formatNumber(result.materialCost)}
- Labour: ${result.currencySymbol}${formatNumber(result.labourCost)}
- Grand total: ${result.currencySymbol}${formatNumber(result.grandTotal)}
- Waste margin: ${input.wasteMargin}%`}
                clientHash={access.clientHash}
              />
            )}
          </RewardedFeatureGate>
        )}
      </div>

      {!embedded && (
        <>
          <TileCalculatorSeo />

          <FaqItemsWithSchema
            faqs={[
              {
                question: "How do I calculate how many tiles I need?",
                answer:
                  "Measure the area to be tiled and divide by the area of one tile. Add 10–15% for cuts and breakage. The calculator does this automatically and also estimates adhesive and grout.",
              },
              {
                question: "How much extra tile should I buy?",
                answer:
                  "Buy 10–15% more tiles than the calculated quantity to cover cuts, breakage, and future repairs. The calculator includes a waste factor for this.",
              },
              {
                question:
                  "Does the calculator work for both floor and wall tiles?",
                answer:
                  "Yes. Select the surface type (floor or wall) and enter your dimensions. The calculator adjusts for the different tile sizes and materials typically used.",
              },
            ]}
          />

          <RelatedTools
            links={[
              CALC_LINKS.tileCalc,
              CALC_LINKS.paintCalculator,
              CALC_LINKS.screedingCalc,
              CALC_LINKS.popCeilingCalc,
              CALC_LINKS.buildToRoof,
              CALC_LINKS.imageEstimator,
            ]}
          />
          <ProConnectCTA calculatorType="tile" />
        </>
      )}

      <CalculatorGuideBlock guide={tileCalculatorGuide} />

      {/* Ad slot, placement "calculator_mid" */}
      <AdSlot slotKey="calculator_mid" className="mt-8" />
      {/* Native banner slot, placement "calculator_native" */}
      <AdSlot slotKey="calculator_native" className="mt-8" />
    </>
  );
}

function TileResultCard({
  result,
  input,
  currencySymbol,
  onAgain,
  onStartOver,
  user,
  onSave,
  saving,
  saveMsg,
  calcDefaults,
  engine,
  alreadyHave,
  onAlreadyHaveChange,
  tileSizeLabel,
}: {
  result: TileCalcResult;
  input: TileCalcInput;
  currencySymbol: string;
  onAgain: () => void;
  onStartOver: () => void;
  user: { email?: string } | null;
  onSave: () => void;
  saving: boolean;
  saveMsg: string;
  calcDefaults: { howCalculatedText: string; estimateDisclaimer: string };
  engine: ReturnType<typeof useEngineFeatures>;
  alreadyHave: number;
  onAlreadyHaveChange: (n: number) => void;
  tileSizeLabel: string;
}) {
  // Areas follow the unit the room was measured in; a customer never reads
  // the engine's square metres.
  const areaUnit: "sqft" | "sqm" = input.unit === "meters" ? "sqm" : "sqft";
  const area = (sqm: number, digits = 0) =>
    formatArea(sqm, { unit: areaUnit, digits });
  const transportation = useTransportation("tile");
  const transportRow = transportationRow(transportation.choice, (v) =>
    formatCurrency(v, currencySymbol),
  );
  return (
    <div className="mt-8 card overflow-hidden dark:border-white/5">
      <div className="relative bg-gradient-to-br from-background to-primary p-6 text-primary-foreground sm:p-8">
        <div className="flex items-center gap-2 text-accent-green">
          <CheckCircle2 className="h-5 w-5" />
          <span className="text-sm font-semibold uppercase tracking-widest">
            {tx("Your Tile Estimate")}
          </span>
        </div>
        <p className="mt-3 text-sm text-primary-foreground/60">
          {input.surfaceType === "floor" ? "Floor" : "Wall"} tiling ·{" "}
          {tileSizeLabel} · {input.wasteMargin}% waste
        </p>
        <p className="calc-result mt-1 text-4xl font-bold sm:text-5xl">
          {result.boxesNeeded} box(es)
        </p>
        <p className="mt-1 text-sm text-primary-foreground/60">
          {result.tilesNeeded} tiles needed
        </p>
      </div>

      <div className="grid gap-4 p-6 sm:grid-cols-2 sm:p-8 dark:bg-card">
        <Stat label="Gross area" value={area(result.surfaceArea)} />
        {result.openingArea > 0 && (
          <Stat
            label="Opening deductions"
            value={`−${area(result.openingArea)}`}
          />
        )}
        <Stat label="Net tiled area" value={area(result.netSurfaceArea)} />
        <Stat label="Tile area" value={area(result.tileArea, 2)} />
        <Stat label="Tiles needed" value={`${result.tilesNeeded}`} />
        <Stat label="Boxes needed" value={`${result.boxesNeeded}`} />
        {result.method === "adhesive" && (
          <Stat
            label="Adhesive needed"
            value={`${result.adhesiveNeeded} bag(s)`}
          />
        )}
        {result.method === "traditional" && (
          <Stat label="Cement needed" value={`${result.cementNeeded} bag(s)`} />
        )}
        {result.method === "traditional" && (
          <Stat
            label="Sharp sand needed"
            value={`${result.sandNeeded} bag(s)`}
          />
        )}
        <Stat label="Grout needed" value={`${result.groutNeeded} kg`} />
        <Stat
          label="Tile spacers needed"
          value={`${result.spacerNeeded} pack(s)`}
        />
      </div>

      <div className="mt-2 space-y-2 px-6 pb-6 sm:px-8">
        <Row
          label="Tile cost"
          value={formatCurrency(result.tileCost, currencySymbol)}
        />
        {result.method === "adhesive" && (
          <Row
            label="Adhesive cost"
            value={formatCurrency(result.adhesiveCost, currencySymbol)}
          />
        )}
        {result.method === "traditional" && (
          <Row
            label="Cement cost"
            value={formatCurrency(result.cementCost, currencySymbol)}
          />
        )}
        {result.method === "traditional" && (
          <Row
            label="Sharp sand cost"
            value={formatCurrency(result.sandCost, currencySymbol)}
          />
        )}
        <Row
          label="Grout cost"
          value={formatCurrency(result.groutCost, currencySymbol)}
        />
        <Row
          label="Tile spacers cost"
          value={formatCurrency(result.spacerCost, currencySymbol)}
        />
        <Row
          label="Labour cost"
          value={formatCurrency(result.labourCost, currencySymbol)}
        />
        {transportRow && (
          <Row label="Transportation" value={transportRow.value} />
        )}
        <div className="border-t border-border/50 pt-2">
          <Row
            label={
              transportation.choice.enabled
                ? "Grand total (incl. transportation)"
                : "Grand total"
            }
            value={formatCurrency(
              totalWithTransportation(result.grandTotal, transportation.choice),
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
      </div>

      <div className="px-6 pb-4 sm:px-8">
        <ShareEstimateButton
          estimate={{
            kind: "Tile Estimate",
            title: `${input.surfaceType === "floor" ? "Floor" : "Wall"} tiling`,
            summaryLines: [
              { label: "Tiled area", value: area(result.netSurfaceArea) },
              { label: "Tile size", value: tileSizeLabel },
              { label: "Waste margin", value: `${input.wasteMargin}%` },
              { label: "Tiles needed", value: `${result.tilesNeeded}` },
            ],
            lineItems: [
              {
                description: "Tiles",
                quantity: `${result.boxesNeeded} box(es)`,
                amount: formatCurrency(result.tileCost, currencySymbol),
              },
              ...(result.method === "adhesive"
                ? [
                    {
                      description: "Adhesive",
                      quantity: `${result.adhesiveNeeded} bag(s)`,
                      amount: formatCurrency(
                        result.adhesiveCost,
                        currencySymbol,
                      ),
                    },
                  ]
                : [
                    {
                      description: "Cement",
                      quantity: `${result.cementNeeded} bag(s)`,
                      amount: formatCurrency(result.cementCost, currencySymbol),
                    },
                    {
                      description: "Sharp sand",
                      quantity: `${result.sandNeeded} bag(s)`,
                      amount: formatCurrency(result.sandCost, currencySymbol),
                    },
                  ]),
              {
                description: "Grout",
                quantity: `${result.groutNeeded} kg`,
                amount: formatCurrency(result.groutCost, currencySymbol),
              },
              {
                description: "Tile spacers",
                quantity: `${result.spacerNeeded} pack(s)`,
                amount: formatCurrency(result.spacerCost, currencySymbol),
              },
              {
                section: "Labour",
                description: "Tiling labour",
                amount: formatCurrency(result.labourCost, currencySymbol),
              },
            ],
            totals: [
              ...(transportRow
                ? [{ label: "Transportation", value: transportRow.value }]
                : []),
              {
                label: "Grand total",
                value: formatCurrency(
                  totalWithTransportation(
                    result.grandTotal,
                    transportation.choice,
                  ),
                  currencySymbol,
                ),
                emphasized: true,
              },
            ],
            link: "/tile-calculator",
          }}
          compact
        />
      </div>

      {saveMsg && (
        <p className="px-6 pb-2 text-sm text-brand-purple sm:px-8">{saveMsg}</p>
      )}

      {/* ── Engine Features (Additive) ── */}
      <div className="space-y-3 px-6 pb-4 sm:px-8">
        <div className="flex items-center gap-2">
          <EngineConfidenceBadge
            result={engine.assessConfidence({
              ruleValid: true,
              inputComplete: true,
              materialSpecComplete: result.tilesNeeded > 0,
              marketPriceAvailable: result.materialCost > 0,
              sourceReliability: "verified",
              productMatched: result.boxesNeeded > 0,
            })}
          />
        </div>

        <EngineAlreadyHaveInput
          required={result.boxesNeeded}
          alreadyHave={alreadyHave}
          onAlreadyHaveChange={onAlreadyHaveChange}
          unit="boxes"
        />

        <EngineWasteSelector
          resolution={engine.wasteResolution}
          userWaste={engine.userWaste}
          onUserWasteChange={engine.setUserWaste}
        />

        <EngineExplanationPanel
          result={engine.buildExplanation({
            subject: "Tile Calculation",
            resultSummary: `${result.boxesNeeded} boxes needed (${result.tilesNeeded} tiles) for ${formatNumber(result.netSurfaceArea)} m² net tiled area`,
            steps: [
              {
                description: "Gross surface area",
                value: `${formatNumber(result.surfaceArea)} m²`,
              },
              ...(result.openingArea > 0
                ? [
                    {
                      description: "Opening deductions",
                      value: `${formatNumber(result.openingArea)} m²`,
                    },
                  ]
                : []),
              {
                description: "Net tiled area",
                value: `${formatNumber(result.netSurfaceArea)} m²`,
              },
              {
                description: "Tile area",
                value: `${formatNumber(result.tileArea, 3)} m²`,
              },
              {
                description: "Tiles needed",
                value: String(result.tilesNeeded),
              },
              {
                description: "Boxes needed",
                value: String(result.boxesNeeded),
              },
              {
                description: "Waste amount",
                value: `${result.wasteAmount} tiles`,
              },
              ...(result.method === "adhesive"
                ? [
                    {
                      description: "Adhesive needed",
                      value: `${result.adhesiveNeeded} bags`,
                    },
                  ]
                : []),
              ...(result.method === "traditional"
                ? [
                    {
                      description: "Cement needed",
                      value: `${result.cementNeeded} bags`,
                    },
                  ]
                : []),
              {
                description: "Grout needed",
                value: `${result.groutNeeded} kg`,
              },
              {
                description: "Grand total",
                value: formatCurrency(result.grandTotal, currencySymbol),
              },
            ],
            notes: [
              `Method: ${result.method}`,
              `Waste margin: ${input.wasteMargin}%`,
            ],
          })}
        />

        <EngineConfidenceDetail
          result={engine.assessConfidence({
            ruleValid: true,
            inputComplete: true,
            materialSpecComplete: result.tilesNeeded > 0,
            marketPriceAvailable: result.materialCost > 0,
            sourceReliability: "verified",
            productMatched: result.boxesNeeded > 0,
          })}
        />

        <EngineMaterialSummaryCard
          summary={engine.buildMaterialSummary([
            {
              materialId: "tiles",
              productName: "Tiles",
              totalQuantity: result.boxesNeeded,
              quantityUnit: "boxes",
              spaceIds: ["surface"],
            },
            ...(result.method === "adhesive"
              ? [
                  {
                    materialId: "adhesive",
                    productName: "Adhesive",
                    totalQuantity: result.adhesiveNeeded,
                    quantityUnit: "bags",
                    spaceIds: ["surface"],
                  },
                ]
              : []),
            ...(result.method === "traditional"
              ? [
                  {
                    materialId: "cement",
                    productName: "Cement",
                    totalQuantity: result.cementNeeded,
                    quantityUnit: "bags",
                    spaceIds: ["surface"],
                  },
                ]
              : []),
            {
              materialId: "grout",
              productName: "Grout",
              totalQuantity: result.groutNeeded,
              quantityUnit: "kg",
              spaceIds: ["surface"],
            },
          ])}
        />
      </div>

      <HowCalculatedSection
        methodologyText={calcDefaults.howCalculatedText}
        geometryBreakdown={{
          grossAreaM2: result.surfaceArea,
          deductionsM2: result.openingArea,
          netAreaM2: result.netSurfaceArea,
          dimensionsSummary: `${input.length} × ${input.width} m`,
        }}
        siteModifiers={{
          layoutComplexity:
            input.surfaceType === "floor"
              ? "Standard Floor Layout"
              : "Wall Layout",
          cuttingWastePercent: input.wasteMargin,
        }}
        packagingDetails={{
          theoreticalAmount: result.tilesNeeded,
          practicalPurchaseAmount: result.boxesNeeded,
          unitLabel: "tiles",
          packSizeLabel: `boxes (${input.tilesPerBox} tiles/box)`,
          surplusQuantity: Math.max(
            0,
            result.boxesNeeded * input.tilesPerBox - result.tilesNeeded,
          ),
        }}
        assumptions={[
          { label: "Surface type", value: input.surfaceType },
          {
            label: "Opening area",
            value: `${formatNumber(result.openingArea)} m²`,
          },
          {
            label: "Tile size",
            value: tileSizeLabel,
          },
          { label: "Waste margin", value: `${input.wasteMargin}%` },
          { label: "Method", value: input.method },
        ]}
      />
      <StandaloneEstimateAccuracyFeedback />
      <EstimateDisclaimer text={calcDefaults.estimateDisclaimer} />
      <ReportCalculationIssue
        calculatorType="tile"
        userInput={{
          surfaceType: input.surfaceType,
          tileWidthMm: input.tileWidthMm,
          tileHeightMm: input.tileHeightMm,
          wasteMargin: input.wasteMargin,
          openingArea: input.openingArea,
          layoutPattern: input.layoutPattern,
          method: input.method,
        }}
        actualResult={{
          surfaceArea: result.surfaceArea,
          openingArea: result.openingArea,
          netSurfaceArea: result.netSurfaceArea,
          tilesNeeded: result.tilesNeeded,
          boxesNeeded: result.boxesNeeded,
          grandTotal: result.grandTotal,
        }}
      />

      <div className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <Button
          variant="secondary"
          type="button"
          onClick={onAgain}
          className="btn-secondary"
        >
          <RotateCcw aria-hidden="true" className="h-4 w-4" />{" "}
          {tx("Calculate Again")}
        </Button>
        <div className="flex flex-col gap-3 sm:flex-row">
          {user && (
            <>
              <Button
                variant="secondary"
                type="button"
                onClick={onSave}
                disabled={saving}
                className="disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save to Projects"}
              </Button>
              <div className="mt-3 flex justify-center">
                <SaveToProjectButton
                  calculatorType="tile"
                  calculatorSlug="tile-calculator"
                  calcTitle="Tile Calculation"
                  calcData={{ ...input, ...result }}
                  resultSummary={result as unknown as Record<string, unknown>}
                  compact
                  label="Save to Project Workspace"
                />
                <NearbySuppliersLink material="floor tiles" />
              </div>
            </>
          )}
          <Button
            variant="secondary"
            type="button"
            onClick={onStartOver}
            className="btn-secondary"
          >
            {tx("Start Over")}
          </Button>
          <Link
            to="/tile-calculator/?mode=cost"
            state={{
              surfaceArea: result.surfaceArea,
              grandTotal: result.grandTotal,
              input,
            }}
            className="btn-primary"
          >
            {tx("Continue to Cost Estimate")} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Post as Job CTA */}
      <div className="mt-4 rounded-xl border border-brand-purple/20 bg-primary/5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-foreground dark:text-primary-foreground">
              Need a pro for this tiling job?
            </p>
            <p className="text-xs text-muted-foreground dark:text-muted-foreground">
              Post this estimate as a job and get bids from verified tilers near
              you.
            </p>
          </div>
          <a
            href={`/marketplace/post/?project_type=tiling&budget_min=${Math.round(result.grandTotal * 0.9)}&budget_max=${Math.round(result.grandTotal * 1.2)}&title=Tiling, ${result.surfaceArea.toFixed(1)} m²`}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 whitespace-nowrap"
          >
            {tx("Post as Job")}
          </a>
        </div>
      </div>

      {/* Find Near Me */}
      <div className="mt-4">
        <CalculatorNearMe
          tradeSlug="tiling"
          materialName="Tiles"
          projectType="tiling"
        />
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

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat-card dark:border-white/5 dark:bg-card">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
        {label}
      </p>
      <p className="mt-1.5 text-xl font-bold text-foreground dark:text-primary-foreground">
        {value}
      </p>
    </div>
  );
}

function Field({
  label,
  hint,
  suffix,
  error,
  help,
  children,
}: {
  label: string;
  hint?: string;
  suffix?: string;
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

/**
 * Whole-house floors editor: market-aware house-type preset plus an
 * editable room list. Identical rooms stay grouped via quantity, and
 * the quick-add builder seeds N identical single rooms in one step.
 */
function TileHouseEditor({
  marketPresets,
  presetId,
  onApplyPreset,
  rooms,
  onUpdateRoom,
  onRemoveRoom,
  onAddRoom,
  quickAdd,
  setQuickAdd,
  onAddIdenticalRooms,
  unitShort,
  error,
  unit,
  onUnitChange,
}: {
  marketPresets: BuildingPreset[];
  presetId: string;
  onApplyPreset: (presetId: string) => void;
  rooms: HouseRoomRow[];
  onUpdateRoom: (id: string, patch: Partial<HouseRoomRow>) => void;
  onRemoveRoom: (id: string) => void;
  onAddRoom: () => void;
  quickAdd: { length: number; width: number; count: number };
  setQuickAdd: (q: { length: number; width: number; count: number }) => void;
  onAddIdenticalRooms: () => void;
  unitShort: string;
  error?: string;
  unit: Unit;
  onUnitChange: (unit: Unit) => void;
}) {
  const selectId = useId();
  return (
    <div>
      <div className="mt-6">
        <div className="inline-flex rounded-lg border border-border p-1">
          <UnitToggle value={unit} onChange={onUnitChange} />
        </div>
      </div>

      <div className="mt-5 max-w-xl">
        <label
          htmlFor={selectId}
          className="mb-1 block text-sm font-semibold text-foreground dark:text-primary-foreground"
        >
          {tx("House type")}
        </label>
        <select
          id={selectId}
          value={presetId}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "custom") {
              onApplyPreset("");
              e.currentTarget.value = "";
              return;
            }
            onApplyPreset(v);
          }}
          className="input-field"
        >
          <option value="">{tx("Select a house type...")}</option>
          {marketPresets.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label} — {preset.description}
            </option>
          ))}
          <option value="custom">Custom — build my own room list</option>
        </select>
        {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
        <p className="mt-1 text-xs text-muted-foreground">
          Loads every room's floor from a typical{" "}
          {marketPresets[0]?.label ? "local" : ""} layout. Common in your
          market:{" "}
          {marketPresets
            .slice(0, 3)
            .map((p) => p.label)
            .join(", ")}
          .
        </p>
      </div>

      {rooms.length > 0 && (
        <div className="mt-5 space-y-3">
          {rooms.map((row) => (
            <div key={row.id} className="rounded-xl border border-border p-4">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={row.label}
                  onChange={(e) =>
                    onUpdateRoom(row.id, { label: e.target.value })
                  }
                  className="input-field max-w-xs font-semibold"
                  aria-label={tx("Room name")}
                />
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => onRemoveRoom(row.id)}
                  aria-label={`Remove ${row.label}`}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Field label="Floor length" suffix={unitShort}>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={row.length || ""}
                    onChange={(e) =>
                      onUpdateRoom(row.id, { length: Number(e.target.value) })
                    }
                    className="input-field"
                    placeholder="0"
                  />
                </Field>
                <Field label="Floor width" suffix={unitShort}>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={row.width || ""}
                    onChange={(e) =>
                      onUpdateRoom(row.id, { width: Number(e.target.value) })
                    }
                    className="input-field"
                    placeholder="0"
                  />
                </Field>
                <Field label="Wall height" suffix={unitShort}>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={row.height ?? ""}
                    onChange={(e) =>
                      onUpdateRoom(row.id, { height: Number(e.target.value) })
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
                      onUpdateRoom(row.id, {
                        quantity: Math.max(1, Math.round(v) || 1),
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
        onClick={onAddRoom}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
      >
        <Plus size={18} />
        {tx("Add Room")}
      </Button>

      {/* Quick-add: any number of identical single rooms in one step */}
      <div className="mt-5 rounded-xl border border-border/70 bg-muted/30 p-4">
        <p className="text-sm font-semibold text-foreground dark:text-primary-foreground">
          {tx("Quick add identical rooms")}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Tiling 5 identical bedrooms? Enter one room's floor size and the
          number of rooms.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Length" suffix={unitShort}>
            <input
              type="number"
              min={0}
              step="0.1"
              value={quickAdd.length || ""}
              onChange={(e) =>
                setQuickAdd({ ...quickAdd, length: Number(e.target.value) })
              }
              className="input-field"
              placeholder="0"
            />
          </Field>
          <Field label="Width" suffix={unitShort}>
            <input
              type="number"
              min={0}
              step="0.1"
              value={quickAdd.width || ""}
              onChange={(e) =>
                setQuickAdd({ ...quickAdd, width: Number(e.target.value) })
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
              value={quickAdd.count}
              onValueChange={(v) =>
                setQuickAdd({
                  ...quickAdd,
                  count: Math.max(1, Math.round(v) || 1),
                })
              }
              className="input-field"
            />
          </Field>
          <div className="flex items-end">
            <Button
              variant="outline"
              type="button"
              onClick={onAddIdenticalRooms}
              disabled={quickAdd.length <= 0 || quickAdd.width <= 0}
              className="w-full"
            >
              <Plus className="h-4 w-4" />
              {tx("Add Rooms")}
            </Button>
          </div>
        </div>
      </div>

      <RecommendedProducts category="flooring" />

      <p className="mt-4 text-xs text-muted-foreground">
        Whole-house mode tiles every room's floor. For bathroom or kitchen wall
        tiles, switch to Single Surface and use Wall with the identical surfaces
        count. Boxes and materials are bought once for the whole project, so
        quantities round on the combined area.
      </p>
    </div>
  );
}
