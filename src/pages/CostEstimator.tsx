import {
  FieldHelper,
  type GuidanceKey,
} from "@/components/calculators/InputHelper";
import StandaloneEstimateAccuracyFeedback from "@/components/calculators/StandaloneEstimateAccuracyFeedback";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import { MacroTrackerCard } from "@/components/pricing/MacroTrackerCard";
import PriceFreshnessNotice from "@/components/prices/PriceFreshnessNotice";
import { SupplierOfferBadge } from "@/components/calculator/SupplierOfferBadge";
import { useEffect, useRef, useState, useMemo, type ReactNode } from "react";
import { useLocation, Link } from "react-router-dom";
import {
  CheckCircle2,
  ArrowRight,
  Info,
  AlertCircle,
  Loader2,
  MessageCircle,
  ShoppingBag,
  FileText,
  Save,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import RecommendedProducts from "@/components/estimation/RecommendedProducts";
import { useToast } from "@/components/ui/Toast";
import { calculateEstimatedTotal } from "@/lib/calc";
import { useSeoOfferCurrency } from "@/lib/international/market-context";
import { track } from "@/lib/analytics";
import {
  logAnalyticsEvent,
  fetchPaintProducts,
  fetchMaterialPrices,
  fetchSiteSettings,
  fetchPaintTypes,
} from "@/lib/queries";
import type { DbPaintType } from "@/types/database";
import { formatCurrency, formatNumber, classNames } from "@/lib/utils";
import { useMarket } from "@/lib/international/market-context";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import { formatAreaDual } from "@/lib/international/units-display";
import type {
  CostEstimateInput,
  CostEstimateResult,
  ProjectType,
  ContainerRecommendation,
} from "@/types";
import type {
  DbPaintProduct,
  DbMaterialPrice,
  DbSiteSettings,
} from "@/types/database";
import { shareCostEstimateOnWhatsApp } from "@/lib/share";
import {
  generateCostEstimateShoppingList,
  type ShoppingListItem,
} from "@/lib/shopping-list";
import { saveLocalProject } from "@/lib/local-projects";
import { ShoppingListModal } from "@/components/ui/ShoppingListModal";
import { useCalcDefaults } from "@/lib/use-calc-defaults";
import {
  EstimateDisclaimer,
  ReportCalculationIssue,
} from "@/components/calculators";
import LabourCostSection from "@/components/labour/LabourCostSection";
import {
  type LabourConfig,
  calculateLabourCost,
  DEFAULT_LABOUR_CONFIG,
} from "@/lib/labour";
import {
  coverageSourceLabel,
  litresForArea,
  resolvePaintCoverage,
} from "@/lib/paint/coverage";

interface PassedState {
  projectType?: ProjectType;
  paintableArea?: number;
  paintLiters?: number;
  coats?: number;
  paintType?: string;
  paintTypeName?: string;
  qualityId?: string | null;
  qualityName?: string | null;
  qualityPrice?: number | null;
  qualityPriceCurrency?: string | null;
  recommendedContainers?: ContainerRecommendation[];
  totalRecommendedLiters?: number;
  /** Canonical project location (location-intelligence) passed via router state. */
  projectLocation?: FreluxLocation | null;
}

import {
  useProjectLocationCurrency,
  type FreluxLocation,
} from "@/lib/location-intelligence";
import { useSeo } from "@/lib/seo";
import { trackCalculation } from "@/lib/achievements";
import { trackCalculationWithRewards } from "@/lib/rewards-integration";
import { trackRecentTool } from "@/lib/smart-defaults";
import { RelatedTools, CALC_LINKS } from "@/components/seo/SeoSections";
import SaveToProjectButton from "@/components/calculators/SaveToProjectButton";
import { printQuote } from "@/lib/estimation/quote-export";
import {
  totalWithTransportation,
  transportationRow,
  type TransportationChoice,
} from "@/lib/estimation/transportation";
import { useTransportation } from "@/hooks/useTransportation";
import TransportationField from "@/components/calculators/TransportationField";
import { PremiumFeatureGate } from "@/components/premium/PremiumFeatureGate";
import { useAuth } from "@/lib/auth";
import AdSlot from "@/components/ui/AdSlot";
import { SITE_URL } from "@/lib/seo";
import { getSafeError } from "@/lib/safeError";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import { methodologyText } from "@/lib/calculatorMethodology";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";

// Printable professional quote, market-currency formatted.
function exportCostQuote(args: {
  result: {
    paintCost: number;
    primerCost: number;
    fillerCost: number;
    puttyCost: number;
    sandpaperCost: number;
    brushesCost: number;
    rollersCost: number;
    otherMaterialsCost: number;
    laborCost: number;
    total: number;
    paintContainerCount: number;
  };
  includes: {
    primer: boolean;
    filler: boolean;
    putty: boolean;
    sandpaper: boolean;
    brushes: boolean;
    rollers: boolean;
    other: boolean;
  };
  currencySymbol: string;
  transportation?: TransportationChoice;
}) {
  const { result, includes, currencySymbol } = args;
  const fmt = (v: number) => formatCurrency(v, currencySymbol);
  const lines = [
    {
      label: `Paint (${result.paintContainerCount} containers)`,
      total: result.paintCost,
      on: true,
    },
    { label: "Primer", total: result.primerCost, on: includes.primer },
    { label: "Filler", total: result.fillerCost, on: includes.filler },
    { label: "Putty", total: result.puttyCost, on: includes.putty },
    { label: "Sandpaper", total: result.sandpaperCost, on: includes.sandpaper },
    { label: "Brushes", total: result.brushesCost, on: includes.brushes },
    { label: "Rollers", total: result.rollersCost, on: includes.rollers },
    {
      label: "Other materials",
      total: result.otherMaterialsCost,
      on: includes.other,
    },
  ].filter((l) => l.on);
  printQuote(
    {
      title: "FRELUX Painting Cost Estimate",
      subtitle: `Generated ${new Date().toLocaleDateString()}`,
      metaRows: [
        ["Material lines", String(lines.length)],
        ["Paintable area", "see estimate summary"],
      ],
      lines: lines.map((l) => ({
        label: l.label,
        quantity: "included",
        unit: "item",
        unit_price: "included",
        line_total: fmt(l.total),
      })),
      totals: [
        { label: "Material cost", value: fmt(result.total - result.laborCost) },
        {
          label: "Labour",
          value: formatCurrency(result.laborCost, currencySymbol),
        },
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
          value: fmt(
            totalWithTransportation(result.total, args.transportation),
          ),
          strong: true,
        },
      ],
      footer:
        "Estimates are indicative and not a formal quote. Prices reflect the configured material database for your market.",
    },
    "frelux-painting-cost-estimate.html",
  );
}

export default function CostEstimator({
  embedded = false,
}: { embedded?: boolean } = {}) {
  const resetInputs = () => {
    setInput({
      projectType: "room",
      paintableArea: 0,
      paintLiters: 0,
      coats: 2,
      paintType: "",
      paintProductId: null,
      paintProductName: "",
      paintContainerSize: 0,
      paintContainerPrice: 0,
      paintPricePerLiter: 0,
      paintUseContainerPricing: false,
      includePrimer: false,
      primerLiters: 0,
      primerPricePerLiter: 0,
      includeFiller: false,
      fillerCost: 0,
      includePutty: false,
      puttyCost: 0,
      includeSandpaper: false,
      sandpaperCost: 0,
      includeBrushes: false,
      brushesCost: 0,
      includeRollers: false,
      rollersCost: 0,
      includeOther: false,
      otherMaterialsCost: 0,
      laborMode: "manual",
      laborRatePerSqm: 0,
      laborTotal: 0,
      currency,
      currencySymbol,
    });
    setLabourConfig(DEFAULT_LABOUR_CONFIG);
    setManualBucketSize(20);
    setManualBucketPrice(0);
    setResult(null);
  };
  const { t } = useLanguage();
  const { defaults: calcDefaults } = useCalcDefaults("cost");
  const seoOfferCurrency = useSeoOfferCurrency();
  useSeo(
    !embedded
      ? {
          title:
            "Paint Cost Estimator, How Much Will Your Paint Materials Cost?",
          description:
            "Estimate the cost of your paint materials. Measure your room in the Paint Calculator, then carry your paint quantity and area over here for a full material cost breakdown. Labour not included.",
          canonicalPath: "/cost-estimator",
          ogType: "website",
          structuredDataArray: [
            {
              "@context": "https://schema.org",
              "@type": "WebApplication",
              name: "FRELUX Paint Cost Estimator",
              description:
                "Estimate the cost of your paint materials. Measure your room in the Paint Calculator, then carry your paint quantity and area over here for a full material cost breakdown. Labour not included.",
              url: `${SITE_URL}/cost-estimator`,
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
                  name: "Cost Estimator",
                  item: `${SITE_URL}/cost-estimator`,
                },
              ],
            },
          ],
        }
      : null,
  );

  const location = useLocation();
  const passed = (location.state as PassedState | null) ?? {};

  const mountedRef = useRef(true);
  useEffect(() => {
    trackRecentTool("/cost-estimator", "Cost Estimator", "DollarSign");
    return () => {
      mountedRef.current = false;
    };
  });
  const [products, setProducts] = useState<DbPaintProduct[]>([]);
  const [materials, setMaterials] = useState<DbMaterialPrice[]>([]);
  const [settings, setSettings] = useState<DbSiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [paintTypes, setPaintTypes] = useState<DbPaintType[]>([]);
  const [selectedPaintTypeId, setSelectedPaintTypeId] = useState<string>(
    passed.paintType ?? "",
  );
  const availableBucketSizes = useMemo(() => {
    if (selectedPaintTypeId) {
      const pt = paintTypes.find(
        (t) =>
          t.id === selectedPaintTypeId ||
          t.name.toLowerCase() === selectedPaintTypeId.toLowerCase(),
      );
      if (pt && pt.container_sizes && pt.container_sizes.length > 0) {
        return pt.container_sizes;
      }
    }
    return settings?.manual_paint_bucket_sizes ?? [20, 4];
  }, [selectedPaintTypeId, paintTypes, settings?.manual_paint_bucket_sizes]);

  // Coverage has one owner: the selected paint type, then the admin calc
  // rule, then the documented 10 m²/L. Deriving litres here means this page
  // and the Paint Calculator can no longer disagree about the same wall.
  const selectedPaintType = useMemo(
    () =>
      paintTypes.find(
        (t) =>
          t.id === selectedPaintTypeId ||
          t.name.toLowerCase() === selectedPaintTypeId.toLowerCase(),
      ) ?? null,
    [paintTypes, selectedPaintTypeId],
  );
  const coverage = useMemo(
    () =>
      resolvePaintCoverage(
        selectedPaintType,
        typeof calcDefaults.coverageM2PerLiter === "number"
          ? calcDefaults.coverageM2PerLiter
          : null,
      ),
    [selectedPaintType, calcDefaults.coverageM2PerLiter],
  );

  const [loadError, setLoadError] = useState<string | null>(null);

  const { market, preferredAreaUnit, setAreaUnit } = useMarket();
  const { toast } = useToast();
  const { symbol: displayCurrencySymbol, code: displayCurrencyCode } =
    useDisplayCurrency();

  // Regional data flow: project location -> display currency / market profile -> default currency.
  const {
    currencyCode: projectCurrencyCode,
    currencySymbol: projectCurrencySymbol,
  } = useProjectLocationCurrency(passed.projectLocation ?? null);
  const transportation = useTransportation("painting-cost");
  const currencySymbol =
    projectCurrencySymbol ??
    displayCurrencySymbol ??
    market.currencySymbol ??
    settings?.default_currency_symbol ??
    "₦";
  const currency =
    projectCurrencyCode ??
    displayCurrencyCode ??
    market.currencyCode ??
    settings?.default_currency ??
    "NGN";

  const [input, setInput] = useState<CostEstimateInput>({
    projectType: passed.projectType ?? "room",
    paintableArea: passed.paintableArea ?? 0,
    paintLiters: passed.paintLiters ?? 0,
    coats: passed.coats ?? 2,
    paintType: passed.paintType ?? "",
    paintProductId: null,
    paintProductName: "",
    paintContainerSize: 0,
    paintContainerPrice: 0,
    paintPricePerLiter: 0,
    paintUseContainerPricing: false,
    includePrimer: false,
    primerLiters: 0,
    primerPricePerLiter: 0,
    includeFiller: false,
    fillerCost: 0,
    includePutty: false,
    puttyCost: 0,
    includeSandpaper: false,
    sandpaperCost: 0,
    includeBrushes: false,
    brushesCost: 0,
    includeRollers: false,
    rollersCost: 0,
    includeOther: false,
    otherMaterialsCost: 0,
    laborMode: "manual" as const,
    laborRatePerSqm: 0,
    laborTotal: 0,
    currency,
    currencySymbol,
  });

  // Litres for the current area at the resolved coverage. Shown as a
  // suggestion so the figure always says which admin setting produced it.
  const suggestedLiters = useMemo(
    () =>
      input.paintableArea > 0
        ? litresForArea(input.paintableArea, input.coats ?? 2, coverage)
        : null,
    [input.paintableArea, input.coats, coverage],
  );
  const [result, setResult] = useState<CostEstimateResult | null>(null);
  const [shoppingListOpen, setShoppingListOpen] = useState(false);
  const [pdfGateOpen, setPdfGateOpen] = useState(false);
  const [pdfUnlocked, setPdfUnlocked] = useState(false);
  const { isPaid } = useAuth();
  const [shoppingListItems, setShoppingListItems] = useState<
    ShoppingListItem[]
  >([]);
  const [labourConfig, setLabourConfig] = useState<LabourConfig>(
    DEFAULT_LABOUR_CONFIG,
  );
  // Manual bucket pricing, user picks a bucket size (e.g. 20L, 4L) from
  // admin-configurable options and enters the price for that bucket.
  const [manualBucketSize, setManualBucketSize] = useState(20);
  const [manualBucketPrice, setManualBucketPrice] = useState(0);

  useEffect(() => {
    async function loadAll() {
      setLoading(true);
      const [prodRes, matRes, settingsRes, paintTypesRes] = await Promise.all([
        fetchPaintProducts(),
        fetchMaterialPrices(),
        fetchSiteSettings(),
        fetchPaintTypes(),
      ]);
      if (prodRes.error) setLoadError(getSafeError(prodRes.error));
      if (matRes.error) setLoadError(getSafeError(matRes.error));
      if (settingsRes.error) setLoadError(getSafeError(settingsRes.error));

      setProducts(prodRes.data);
      setMaterials(matRes.data);
      setSettings(settingsRes.data);
      setPaintTypes(paintTypesRes.data ?? []);

      // Pre-fill primer price from the first primer material.
      const primer = matRes.data.find((m) => m.category === "primer");
      if (primer) {
        setInput((prev) => ({
          ...prev,
          primerPricePerLiter: Number(primer.price),
        }));
      }

      // If quality-level pricing was passed from the Paint Calculator,
      // auto-fill the paint price per liter so the user doesn't have to
      // manually select a product or enter a price.
      if (passed.qualityPrice && passed.qualityPrice > 0) {
        const containerSizes =
          passed.recommendedContainers
            ?.map((c) => c.size)
            ?.filter((s): s is number => s > 0) ?? [];
        const containerSize = containerSizes[0] ?? 20;
        const containerPrice = passed.qualityPrice * containerSize;
        setInput((prev) => ({
          ...prev,
          paintPricePerLiter: passed.qualityPrice!,
          paintContainerSize: containerSize,
          paintContainerPrice: containerPrice,
          paintUseContainerPricing: true,
          paintProductName: passed.qualityName ?? "",
        }));
      }

      setLoading(false);
    }
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update currency in input when settings load.
  useEffect(() => {
    if (settings) {
      setInput((prev) => ({
        ...prev,
        currency: settings.default_currency,
        currencySymbol: settings.default_currency_symbol,
      }));
    }
  }, [settings]);

  // When a paint product is selected, fill container size and price so
  // the estimator uses actual container purchase cost. When no product is
  // selected (manual entry), use the manually chosen bucket size and price
  // so the estimator still calculates based on whole-bucket purchases.
  useEffect(() => {
    if (input.paintProductId) {
      const product = products.find((p) => p.id === input.paintProductId);
      if (product && Number(product.container_size) > 0) {
        setInput((prev) => ({
          ...prev,
          paintProductName: product.name,
          paintContainerSize: Number(product.container_size),
          paintContainerPrice: Number(product.price),
          paintPricePerLiter:
            Number(product.price) / Number(product.container_size),
          paintUseContainerPricing: true,
        }));
      }
    } else {
      // Manual entry, use bucket-based pricing with the user's selection.
      setInput((prev) => ({
        ...prev,
        paintProductName: "",
        paintContainerSize: manualBucketSize,
        paintContainerPrice: manualBucketPrice,
        paintPricePerLiter: 0,
        paintUseContainerPricing: manualBucketPrice > 0,
      }));
    }
  }, [input.paintProductId, products, manualBucketSize, manualBucketPrice]);

  function update<K extends keyof CostEstimateInput>(
    key: K,
    value: CostEstimateInput[K],
  ) {
    setInput((prev) => ({ ...prev, [key]: value }));
  }

  function handleWhatsAppShare() {
    if (!result) return;
    const paintTypeName =
      passed.paintTypeName ?? input.paintProductName ?? "Paint";
    shareCostEstimateOnWhatsApp({ result, input, paintTypeName });
  }

  async function handlePdfExport() {
    if (!result) return;
    // Paid subscribers bypass the gate
    if (isPaid || pdfUnlocked) {
      try {
        // One export engine site-wide: the shared quote document every other
        // calculator prints, so a FRELUX PDF always looks the same.
        exportCostQuote({
          result,
          includes: {
            primer: input.includePrimer,
            filler: input.includeFiller,
            putty: input.includePutty,
            sandpaper: input.includeSandpaper,
            brushes: input.includeBrushes,
            rollers: input.includeRollers,
            other: input.includeOther,
          },
          currencySymbol,
          transportation: transportation.choice,
        });
        // Session-scoped: reset unlock after use
        setPdfUnlocked(false);
      } catch (error) {
        // A failed export saves nothing, so say so rather than leave the user
        // waiting for a document that will never arrive.
        toast({
          title: "The quotation could not be exported",
          message:
            error instanceof Error
              ? error.message
              : "Please try again in a moment.",
          type: "error",
        });
      }
    } else {
      setPdfGateOpen(true);
    }
  }

  function handleShoppingList() {
    if (!result) return;
    const items = generateCostEstimateShoppingList(
      result,
      input,
      passed.paintTypeName ?? input.paintProductName ?? "Paint",
    );
    setShoppingListItems(items);
    setShoppingListOpen(true);
  }

  function handleSaveLocal() {
    if (!result) return;
    const name = `Cost Estimate: ${input.projectType}, ${formatCurrency(result.total, currencySymbol)}`;
    saveLocalProject(name, "cost_estimate", { input, result });
    toast({
      title: "Estimate saved to device!",
      message: "You can view and reload it anytime from My Projects.",
      type: "success",
    });
  }

  function compute() {
    const rawResult = calculateEstimatedTotal({
      ...input,
      laborMode: "manual" as const,
      laborTotal: 0,
    });
    const laborCost = calculateLabourCost(labourConfig, input.paintableArea);
    const r: CostEstimateResult = {
      ...rawResult,
      laborCost,
      total: rawResult.total + laborCost,
    };
    setResult(r);
    trackCalculation("cost");
    trackCalculationWithRewards("cost", "Cost Estimator");
    track("cost_estimate_completed", { total: r.total });
    logAnalyticsEvent("cost_estimate_completed", { total: r.total });
  }

  const hasArea = input.paintableArea > 0;

  function toggleMaterial(
    cat: string,
    costKey: keyof CostEstimateInput,
    includeKey: keyof CostEstimateInput,
  ) {
    const mat = materials.find((m) => m.category === cat);
    const isEnabling = !input[includeKey as keyof CostEstimateInput];
    update(includeKey, isEnabling as never);
    if (isEnabling && mat) {
      update(costKey, Number(mat.price) as never);
    }
  }

  if (loading) {
    return (
      <>
        {!embedded && (
          <PageHeader
            variant="tool"
            eyebrow="Tool"
            title={t("Cost Estimator")}
            subtitle={t(
              "Estimate the cost of your paint materials, buckets, primer, and supplies.",
            )}
            breadcrumbs={[
              { label: "Home", path: "/" },
              { label: "Calculators", path: "/construction-tools" },
              { label: "Cost Estimator" },
            ]}
          />
        )}
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />{" "}
          Loading pricing data…
        </div>
      </>
    );
  }

  return (
    <>
      {!embedded && (
        <PageHeader
          variant="tool"
          eyebrow="Tool"
          title={t("Cost Estimator")}
          subtitle="Estimate the cost of your paint materials. Prices are editable so you can match local rates. Labour not included."
          breadcrumbs={[
            { label: "Home", path: "/" },
            { label: "Calculators", path: "/construction-tools" },
            { label: "Cost Estimator" },
          ]}
        />
      )}
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        {loadError && (
          <div className="mb-6 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0"
            />
            <p>
              Some pricing data couldn't be loaded: {loadError}. You can still
              enter prices manually below.
            </p>
          </div>
        )}

        {!hasArea && (
          <div className="mb-6 flex items-start gap-3 rounded-lg border border-accent-yellow/30 bg-accent-yellow/10 p-4 text-sm text-card-foreground">
            <Info
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-accent-yellow"
            />
            <p>
              Tip: Use the{" "}
              <Link
                to="/paint-calculator/"
                className="font-semibold text-brand-purple underline"
              >
                {t("Paint Calculator")}
              </Link>{" "}
              first, then continue here. Your paintable area and paint quantity
              will carry over automatically.
            </p>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-5">
          <div className="calc-card card p-6 sm:p-8 dark:border-white/5 dark:bg-card lg:col-span-3">
            {/* Project summary */}
            <Section title={t("Project summary")}>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Project type">
                  <select
                    value={input.projectType}
                    onChange={(e) =>
                      update("projectType", e.target.value as ProjectType)
                    }
                    className="input-field"
                  >
                    <option value="room">{t("Room")}</option>
                    <option value="house">{t("House")}</option>
                    <option value="exterior">{t("Exterior")}</option>
                    <option value="fence">{t("Fence or Gate")}</option>
                  </select>
                </Field>
                <Field
                  label={`Paintable area (${preferredAreaUnit === "sqft" ? "sq ft" : "m²"})`}
                >
                  <div className="space-y-1">
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={
                          preferredAreaUnit === "sqft"
                            ? input.paintableArea
                              ? Number(
                                  (input.paintableArea * 10.7639).toFixed(2),
                                )
                              : ""
                            : input.paintableArea || ""
                        }
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          const sqmVal =
                            preferredAreaUnit === "sqft" ? val / 10.7639 : val;
                          update("paintableArea", sqmVal);
                        }}
                        className="input-field flex-1"
                        placeholder="0.00"
                      />
                      <div className="inline-flex rounded-lg border border-border overflow-hidden text-xs font-medium">
                        <button
                          type="button"
                          onClick={() => setAreaUnit("sqm")}
                          className={`px-2.5 py-1.5 transition-colors ${preferredAreaUnit === "sqm" ? "bg-primary text-primary-foreground font-semibold" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
                        >
                          m²
                        </button>
                        <button
                          type="button"
                          onClick={() => setAreaUnit("sqft")}
                          className={`px-2.5 py-1.5 transition-colors ${preferredAreaUnit === "sqft" ? "bg-primary text-primary-foreground font-semibold" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
                        >
                          sq ft
                        </button>
                      </div>
                    </div>
                    {input.paintableArea > 0 && (
                      <p className="text-xs text-muted-foreground">
                        {formatAreaDual(input.paintableArea)}
                      </p>
                    )}
                  </div>
                </Field>
                <Field label="Paint quantity (L)" help="paint-volume">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={input.paintLiters || ""}
                    onChange={(e) =>
                      update("paintLiters", Number(e.target.value))
                    }
                    className="input-field"
                    placeholder="0.00"
                  />
                  {suggestedLiters != null && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <span>
                        {suggestedLiters} L for {input.coats ?? 2} coats at{" "}
                        {coverage.m2PerLiter} m²/L from{" "}
                        {coverageSourceLabel(coverage.source)}.
                      </span>
                      {suggestedLiters !== input.paintLiters && (
                        <button
                          type="button"
                          onClick={() => update("paintLiters", suggestedLiters)}
                          className="font-semibold text-brand-purple underline-offset-2 hover:underline dark:text-brand-purple-lighter"
                        >
                          Use {suggestedLiters} L
                        </button>
                      )}
                    </div>
                  )}
                </Field>
              </div>
              {passed.paintTypeName && (
                <p className="mt-3 text-xs text-muted-foreground">
                  From calculator: {passed.paintTypeName}
                  {passed.qualityName ? ` · ${passed.qualityName}` : ""} ·{" "}
                  {passed.coats ?? 2} coats
                </p>
              )}
            </Section>

            {/* Paint cost */}
            <Section title={t("Paint")}>
              {paintTypes.length > 0 && (
                <div className="mb-4">
                  <Field
                    label={t("Paint type")}
                    hint="Select the paint type to configure standard bucket sizes and specifications"
                  >
                    <select
                      value={selectedPaintTypeId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setSelectedPaintTypeId(id);
                        const pt = paintTypes.find((t) => t.id === id);
                        if (pt) {
                          update("paintType", pt.name);
                          if (
                            pt.container_sizes &&
                            pt.container_sizes.length > 0
                          ) {
                            setManualBucketSize(pt.container_sizes[0]);
                          }
                        } else {
                          update("paintType", "");
                        }
                      }}
                      className="input-field"
                    >
                      <option value="">{t("Standard / Generic")}</option>
                      {paintTypes.map((pt) => (
                        <option key={pt.id} value={pt.id}>
                          {pt.name} ({pt.coverage_rate} {pt.coverage_unit})
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              )}
              {products.length > 0 ? (
                <Field
                  label="Paint product"
                  hint="Selecting a product calculates cost based on actual container purchases"
                >
                  <select
                    value={input.paintProductId ?? ""}
                    onChange={(e) =>
                      update("paintProductId", e.target.value || null)
                    }
                    className="input-field"
                  >
                    <option value="">{t("Manual price entry")}</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.brand ? ` (${p.brand})` : ""} · {p.container_size}L ·{" "}
                        {formatCurrency(Number(p.price), currencySymbol)}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No paint products configured. Enter a manual price per bucket
                  below.
                </p>
              )}

              {/* Product selected → show container pricing summary */}
              {input.paintProductId &&
              input.paintUseContainerPricing &&
              input.paintContainerSize > 0 ? (
                <div className="mt-4 rounded-lg border border-brand-purple/20 bg-primary/5 p-4">
                  <p className="text-sm font-semibold text-foreground dark:text-primary-foreground">
                    {t("Container based pricing")}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatNumber(input.paintLiters, 1)} L required ·{" "}
                    {input.paintContainerSize} L containers ·{" "}
                    {Math.ceil(input.paintLiters / input.paintContainerSize)}{" "}
                    container(s) needed ·{" "}
                    {formatCurrency(input.paintContainerPrice, currencySymbol)}{" "}
                    each
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Paint cost ={" "}
                    {Math.ceil(input.paintLiters / input.paintContainerSize)} ×{" "}
                    {formatCurrency(input.paintContainerPrice, currencySymbol)}{" "}
                    ={" "}
                    <span className="font-semibold text-foreground dark:text-primary-foreground">
                      {formatCurrency(
                        Math.ceil(
                          input.paintLiters / input.paintContainerSize,
                        ) * input.paintContainerPrice,
                        currencySymbol,
                      )}
                    </span>
                  </p>
                </div>
              ) : (
                <>
                  {/* Manual entry, always show inputs */}
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <Field
                      label="Paint bucket size"
                      hint="Select a bucket size"
                      help="paint-bucket-size"
                    >
                      <select
                        value={manualBucketSize}
                        onChange={(e) => {
                          setManualBucketSize(Number(e.target.value));
                        }}
                        className="input-field"
                      >
                        {availableBucketSizes.map((size) => (
                          <option key={size} value={size}>
                            {size} L
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field
                      label={`Price per ${manualBucketSize}L bucket (${currencySymbol})`}
                      hint="Manual entry"
                    >
                      <input
                        type="number"
                        min={0}
                        value={manualBucketPrice || ""}
                        onChange={(e) =>
                          setManualBucketPrice(Number(e.target.value))
                        }
                        className="input-field"
                        placeholder="0"
                      />
                    </Field>
                  </div>
                  {/* Show live cost summary below the inputs when a price is entered */}
                  {manualBucketPrice > 0 && input.paintLiters > 0 && (
                    <div className="mt-3 rounded-lg border border-brand-purple/20 bg-primary/5 p-4">
                      <p className="text-sm font-semibold text-foreground dark:text-primary-foreground">
                        {t("Bucket based pricing")}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatNumber(input.paintLiters, 1)} L required ·{" "}
                        {manualBucketSize} L buckets ·{" "}
                        {Math.ceil(input.paintLiters / manualBucketSize)}{" "}
                        bucket(s) needed ·{" "}
                        {formatCurrency(manualBucketPrice, currencySymbol)} each
                      </p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Paint cost ={" "}
                        {Math.ceil(input.paintLiters / manualBucketSize)} ×{" "}
                        {formatCurrency(manualBucketPrice, currencySymbol)} ={" "}
                        <span className="font-semibold text-foreground dark:text-primary-foreground">
                          {formatCurrency(
                            Math.ceil(input.paintLiters / manualBucketSize) *
                              manualBucketPrice,
                            currencySymbol,
                          )}
                        </span>
                      </p>
                    </div>
                  )}
                </>
              )}
            </Section>

            {/* Primer */}
            <Section title={t("Primer")}>
              <div className="flex items-center gap-3">
                <Toggle
                  checked={input.includePrimer}
                  onChange={(v) => update("includePrimer", v)}
                  label={t("Include primer")}
                />
                <span className="text-sm text-muted-foreground">
                  {t("Include primer")}
                </span>
              </div>
              {input.includePrimer && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Field label="Primer buckets">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={input.primerLiters || ""}
                      onChange={(e) =>
                        update("primerLiters", Number(e.target.value))
                      }
                      className="input-field"
                      placeholder="0.00"
                    />
                  </Field>
                  <Field label={`Primer price per bucket (${currencySymbol})`}>
                    <input
                      type="number"
                      min={0}
                      value={input.primerPricePerLiter || ""}
                      onChange={(e) =>
                        update("primerPricePerLiter", Number(e.target.value))
                      }
                      className="input-field"
                      placeholder="0"
                    />
                  </Field>
                </div>
              )}
            </Section>

            {/* Materials */}
            <Section title={t("Additional materials")}>
              <p className="mb-3 text-xs text-muted-foreground">
                Toggle materials to include them. Prices auto fill from
                configured data when available.
              </p>
              <div className="space-y-2">
                <MaterialToggle
                  label="Filler"
                  checked={input.includeFiller}
                  onToggle={() =>
                    toggleMaterial("filler", "fillerCost", "includeFiller")
                  }
                  cost={input.fillerCost}
                  symbol={currencySymbol}
                  onCostChange={(v) => update("fillerCost", v)}
                />
                <MaterialToggle
                  label="Putty"
                  checked={input.includePutty}
                  onToggle={() =>
                    toggleMaterial("putty", "puttyCost", "includePutty")
                  }
                  cost={input.puttyCost}
                  symbol={currencySymbol}
                  onCostChange={(v) => update("puttyCost", v)}
                />
                <MaterialToggle
                  label="Sandpaper"
                  checked={input.includeSandpaper}
                  onToggle={() =>
                    toggleMaterial(
                      "sandpaper",
                      "sandpaperCost",
                      "includeSandpaper",
                    )
                  }
                  cost={input.sandpaperCost}
                  symbol={currencySymbol}
                  onCostChange={(v) => update("sandpaperCost", v)}
                />
                <MaterialToggle
                  label="Brushes"
                  checked={input.includeBrushes}
                  onToggle={() =>
                    toggleMaterial("brushes", "brushesCost", "includeBrushes")
                  }
                  cost={input.brushesCost}
                  symbol={currencySymbol}
                  onCostChange={(v) => update("brushesCost", v)}
                />
                <MaterialToggle
                  label="Rollers"
                  checked={input.includeRollers}
                  onToggle={() =>
                    toggleMaterial("rollers", "rollersCost", "includeRollers")
                  }
                  cost={input.rollersCost}
                  symbol={currencySymbol}
                  onCostChange={(v) => update("rollersCost", v)}
                />
                <MaterialToggle
                  label="Other materials"
                  checked={input.includeOther}
                  onToggle={() => update("includeOther", !input.includeOther)}
                  cost={input.otherMaterialsCost}
                  symbol={currencySymbol}
                  onCostChange={(v) => update("otherMaterialsCost", v)}
                />
              </div>
            </Section>

            <LabourCostSection
              estimatorKey="paint"
              config={labourConfig}
              onChange={setLabourConfig}
              currencySymbol={currencySymbol}
              area={input.paintableArea}
              last
            />

            <Button
              variant="default"
              type="button"
              onClick={compute}
              className="btn-glow mt-6 w-full sm:w-auto"
            >
              {t("Calculate estimate")}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Button>
          </div>

          {/* Results panel */}
          <div className="lg:col-span-2">
            <div className="card sticky top-20 overflow-hidden">
              <div className="relative bg-gradient-to-br from-background to-primary p-6 text-primary-foreground">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary-foreground/60">
                  {t("Estimated total")}
                </p>
                {result ? (
                  <p className="mt-1 text-3xl font-bold sm:text-4xl">
                    {formatCurrency(result.total, currencySymbol)}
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
              {materials.length > 0 && (
                <div className="px-6 pt-4">
                  <PriceFreshnessNotice rows={materials} className="mt-0" />
                </div>
              )}
              <div className="space-y-2 p-6">
                <Row
                  label={
                    result && result.paintContainerCount > 0
                      ? `Paint (${result.paintContainerCount} containers)`
                      : "Paint"
                  }
                  value={
                    result
                      ? formatCurrency(result.paintCost, currencySymbol)
                      : "N/A"
                  }
                />
                {input.includePrimer && (
                  <Row
                    label="Primer"
                    value={
                      result
                        ? formatCurrency(result.primerCost, currencySymbol)
                        : "N/A"
                    }
                  />
                )}
                {input.includeFiller && (
                  <Row
                    label="Filler"
                    value={
                      result
                        ? formatCurrency(result.fillerCost, currencySymbol)
                        : "N/A"
                    }
                  />
                )}
                {input.includePutty && (
                  <Row
                    label="Putty"
                    value={
                      result
                        ? formatCurrency(result.puttyCost, currencySymbol)
                        : "N/A"
                    }
                  />
                )}
                {input.includeSandpaper && (
                  <Row
                    label="Sandpaper"
                    value={
                      result
                        ? formatCurrency(result.sandpaperCost, currencySymbol)
                        : "N/A"
                    }
                  />
                )}
                {input.includeBrushes && (
                  <Row
                    label="Brushes"
                    value={
                      result
                        ? formatCurrency(result.brushesCost, currencySymbol)
                        : "N/A"
                    }
                  />
                )}
                {input.includeRollers && (
                  <Row
                    label="Rollers"
                    value={
                      result
                        ? formatCurrency(result.rollersCost, currencySymbol)
                        : "N/A"
                    }
                  />
                )}
                {input.includeOther && (
                  <Row
                    label="Other"
                    value={
                      result
                        ? formatCurrency(
                            result.otherMaterialsCost,
                            currencySymbol,
                          )
                        : "N/A"
                    }
                  />
                )}
                <div className="border-t border-border/50 pt-2">
                  <Row
                    label="Material cost"
                    value={
                      result
                        ? formatCurrency(
                            result.total - result.laborCost,
                            currencySymbol,
                          )
                        : "N/A"
                    }
                  />
                  {labourConfig.includeLabour && (
                    <Row
                      label="Labour cost"
                      value={
                        result
                          ? formatCurrency(result.laborCost, currencySymbol)
                          : "N/A"
                      }
                    />
                  )}
                </div>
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
                    value={
                      result
                        ? formatCurrency(
                            totalWithTransportation(
                              result.total,
                              transportation.choice,
                            ),
                            currencySymbol,
                          )
                        : "N/A"
                    }
                    strong
                  />
                </div>
                <TransportationField
                  controls={transportation}
                  currencySymbol={currencySymbol}
                  className="mt-3"
                />
                {result && (
                  <div className="mt-2 flex items-start gap-2 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-green" />
                    Based on {formatAreaDual(input.paintableArea)} and{" "}
                    {formatNumber(input.paintLiters, 1)} L of paint.
                  </div>
                )}
              </div>
              <div className="px-6 pb-2">
                {/* The offer must match the paint this estimate actually
                    priced. A fixed product name showed supplier quotes for a
                    material the customer may not have chosen. */}
                <SupplierOfferBadge
                  materialName={input.paintProductName || "Paint"}
                  marketCode={market?.marketCode || "KE"}
                  quantity={Math.max(1, result?.paintContainerCount ?? 1)}
                />
              </div>
              <div className="border-t border-border/50 bg-muted/50 px-6 py-3 text-xs text-muted-foreground">
                Estimate only. Actual costs may vary depending on product brand,
                location, surface condition, market prices, and labor rates.
              </div>

              {/* Smart action buttons */}
              {result && (
                <>
                  <div className="grid grid-cols-2 gap-2 p-4 md:grid-cols-4">
                    <Button
                      variant="ghost"
                      type="button"
                      onClick={handleWhatsAppShare}
                      className="flex flex-col items-center gap-1.5 rounded-lg bg-accent-green/10 p-3 text-center transition-all hover:bg-accent-green/20"
                    >
                      <MessageCircle className="h-5 w-5 text-accent-green" />
                      <span className="text-xs font-semibold text-accent-green">
                        {t("WhatsApp")}
                      </span>
                    </Button>
                    <Button
                      variant="ghost"
                      type="button"
                      onClick={() => void handlePdfExport()}
                      className="flex flex-col items-center gap-1.5 rounded-lg bg-primary/10 p-3 text-center transition-all hover:bg-primary/20"
                    >
                      <FileText className="h-5 w-5 text-brand-purple" />
                      <span className="text-xs font-semibold text-brand-purple">
                        {t("Export PDF")}
                      </span>
                    </Button>
                    <Button
                      variant="ghost"
                      type="button"
                      onClick={handleShoppingList}
                      className="flex flex-col items-center gap-1.5 rounded-lg bg-accent-orange/10 p-3 text-center transition-all hover:bg-accent-orange/20"
                    >
                      <ShoppingBag className="h-5 w-5 text-accent-orange" />
                      <span className="text-xs font-semibold text-accent-orange">
                        {t("Shopping List")}
                      </span>
                    </Button>
                    <Button
                      variant="ghost"
                      type="button"
                      onClick={handleSaveLocal}
                      className="flex flex-col items-center gap-1.5 rounded-lg bg-muted p-3 text-center transition-all dark:bg-card-foreground/90 dark:hover:bg-card-foreground/80"
                    >
                      <Save className="h-5 w-5 text-muted-foreground dark:text-muted-foreground/80" />
                      <span className="text-xs font-semibold text-muted-foreground dark:text-muted-foreground/80">
                        {t("Save to Device")}
                      </span>
                    </Button>
                  </div>
                  <div className="mt-3 flex justify-center">
                    <SaveToProjectButton
                      calculatorType="cost"
                      calculatorSlug="cost-estimator"
                      calcTitle="Cost Estimate"
                      calcData={
                        { ...input, ...result } as Record<string, unknown>
                      }
                      resultSummary={
                        result as unknown as Record<string, unknown>
                      }
                      compact
                      label="Save to Project Workspace"
                    />
                  </div>
                </>
              )}

              {result && (
                <>
                  <CalculatorResetButton
                    onReset={resetInputs}
                    className="mb-4"
                  />
                  <ShareEstimateButton
                    showPdf={false}
                    estimate={
                      result
                        ? {
                            kind: "Painting Cost Estimate",
                            summaryLines: [
                              {
                                label: "Paint containers",
                                value: String(result.paintContainerCount ?? 0),
                              },
                            ],
                            lineItems: [],
                            totals: [
                              ...(result.paintCost
                                ? [
                                    {
                                      label: "Paint",
                                      value: formatCurrency(
                                        result.paintCost,
                                        currencySymbol,
                                      ),
                                    },
                                  ]
                                : []),
                              ...(result.laborCost
                                ? [
                                    {
                                      label: "Labour",
                                      value: formatCurrency(
                                        result.laborCost,
                                        currencySymbol,
                                      ),
                                    },
                                  ]
                                : []),
                              {
                                label: "Total",
                                value: formatCurrency(
                                  result.total,
                                  currencySymbol,
                                ),
                                emphasized: true,
                              },
                            ],
                            link: "/cost-estimator",
                          }
                        : null
                    }
                  />
                  <HowCalculatedSection
                    methodologyText={methodologyText("cost")}
                  />
                  <StandaloneEstimateAccuracyFeedback />
                  <EstimateDisclaimer text={calcDefaults.estimateDisclaimer} />
                  <ReportCalculationIssue
                    calculatorType="cost"
                    userInput={{
                      projectType: input.projectType,
                      area: input.paintableArea,
                      coats: input.coats,
                      includePrimer: input.includePrimer,
                    }}
                    actualResult={{
                      total: result.total,
                      materialCost: result.total - result.laborCost,
                      laborCost: result.laborCost,
                    }}
                  />
                </>
              )}
            </div>
          </div>
        </div>

        {shoppingListOpen && (
          <ShoppingListModal
            items={shoppingListItems}
            title={t("Cost Estimate Shopping List")}
            onClose={() => setShoppingListOpen(false)}
          />
        )}
      </div>
      {!embedded && (
        <RelatedTools
          links={[
            CALC_LINKS.paintCalculator,
            CALC_LINKS.screedingCalc,
            CALC_LINKS.popCeilingCalc,
            CALC_LINKS.tileCalc,
            CALC_LINKS.buildToRoof,
            CALC_LINKS.imageEstimator,
          ]}
        />
      )}
      {pdfGateOpen && (
        <PremiumFeatureGate
          featureKey="pdf_export"
          featureName="PDF Export"
          description="Export professional PDF quotations. One-time use, unlock each export."
          onUnlock={() => {
            setPdfUnlocked(true);
            setPdfGateOpen(false);
            void handlePdfExport();
          }}
          onClose={() => setPdfGateOpen(false)}
        />
      )}

      {/* Ad slot, placement "estimator_mid" */}
      <RecommendedProducts category="paint" />

      <AdSlot slotKey="estimator_mid" className="mt-8" />
      {/* Native banner slot, placement "estimator_native" */}
      <AdSlot slotKey="estimator_native" className="mt-8" />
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
        <span className="block text-sm font-semibold text-card-foreground">
          {label}
        </span>
        {hint && (
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {hint}
          </span>
        )}
        <div className="mt-1.5">{children}</div>
      </label>
      {help ? <FieldHelper guidance={help} /> : null}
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
  /** Accessible name; a switch without one is announced as just "switch". */
  label?: string;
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

function MaterialToggle({
  label,
  checked,
  onToggle,
  cost,
  symbol,
  onCostChange,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
  cost: number;
  symbol: string;
  onCostChange: (v: number) => void;
}) {
  return (
    <div
      className={classNames(
        "rounded-lg border p-3 transition-colors",
        checked ? "border-brand-purple/30 bg-primary/5" : "border-border",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Toggle
            checked={checked}
            onChange={onToggle}
            label={`Include ${label}`}
          />
          <span className="text-sm font-semibold text-card-foreground">
            {label}
          </span>
        </div>
        {checked && (
          <div className="flex items-center gap-2">
            <div className="relative w-28">
              <input
                type="number"
                min={0}
                value={cost || ""}
                onChange={(e) => onCostChange(Number(e.target.value))}
                className="input-field pr-7 text-sm"
                placeholder="0"
                aria-label={`${label} cost`}
              />
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                {symbol}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
