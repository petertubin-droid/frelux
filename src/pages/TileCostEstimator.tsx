import StandaloneEstimateAccuracyFeedback from "@/components/calculators/StandaloneEstimateAccuracyFeedback";
import { methodologyText } from "@/lib/calculatorMethodology";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import AdSlot from "@/components/ui/AdSlot";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAreaUnit, useMarketAreaUnit } from "@/lib/use-length-unit";
import { useLocation } from "react-router-dom";
import { ArrowRight, Loader2, CheckCircle2 } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import MeasurementTip from "@/components/ui/MeasurementTip";
import MissingFieldsNotice from "@/components/ui/MissingFieldsNotice";
import { useCalculatorFeedback } from "@/hooks/useCalculatorFeedback";
import { calculateTile } from "@/lib/pop-tile-calc";
import { useSeoOfferCurrency } from "@/lib/international/market-context";
import { calculateLabourCost } from "@/lib/labour";
import LabourCostSection, {
  useLabourConfig,
} from "@/components/labour/LabourCostSection";
import { useMarket } from "@/lib/international/market-context";
import { track } from "@/lib/analytics";
import {
  logAnalyticsEvent,
  fetchTileSizes,
  fetchTileMaterials,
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
import type { TileCalcInput, TileCalcResult, Unit } from "@/types";
// Engine integration
import { useEngineFeatures } from "@/lib/measurement";
import {
  EngineConfidenceBadge,
  EngineExplanationPanel,
  EngineMaterialSummaryCard,
} from "@/components/engine";
import type {
  DbTileSize,
  DbTileMaterial,
  DbSiteSettings,
} from "@/types/database";
import { RelatedTools, CALC_LINKS } from "@/components/seo/SeoSections";
import { monitoredCalc } from "@/lib/calculator-monitor";
import SaveToProjectButton from "@/components/calculators/SaveToProjectButton";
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
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import { useNavigate } from "react-router-dom";
import { SITE_URL } from "@/lib/seo";
import { Button } from "@/components/ui/shadcn/button";

import UnitToggle from "@/components/measurement/UnitToggle";
import { useLanguage } from "@/lib/i18n";
import { NearbySuppliersLink } from "@/components/map/NearbySuppliersLink";
import {
  FieldHelper,
  type GuidanceKey,
} from "@/components/calculators/InputHelper";
import {
  ACTION_BTN,
  ACTION_BTN_PRIMARY,
} from "@/components/calculators/CalculatorActions";
interface PassedState {
  surfaceArea?: number;
  grandTotal?: number;
  input?: Partial<TileCalcInput>;
  /** Canonical project location (location-intelligence) passed via router state. */
  projectLocation?: FreluxLocation | null;
}

// Printable professional quote, market-currency formatted.
function tileQuoteOptions(
  result: {
    surfaceArea: number;
    openingArea: number;
    netSurfaceArea: number;
    tilesNeeded: number;
    boxesNeeded: number;
    tileCost: number;
    adhesiveNeeded: number;
    adhesiveCost: number;
    cementNeeded: number;
    cementCost: number;
    sandNeeded: number;
    sandCost: number;
    groutNeeded: number;
    groutCost: number;
    spacerNeeded: number;
    spacerCost: number;
    wasteAmount: number;
    materialCost: number;
    labourCost: number;
    grandTotal: number;
    currencySymbol: string;
    warnings?: string[];
  },
  method: string,
  area: (m2: number) => string,
  transportation?: TransportationChoice,
): QuoteOptions {
  const fmt = (v: number) => formatCurrency(v, result.currencySymbol);
  return {
    title: "FRELUX Tile Cost Estimate",
    subtitle: `Generated ${new Date().toLocaleDateString()} · ${method} installation`,
    metaRows: [
      ["Gross surface area", area(result.surfaceArea)],
      ...(result.openingArea > 0
        ? [
            ["Opening deductions", `−${area(result.openingArea)}`] as [
              string,
              string,
            ],
          ]
        : []),
      ["Net tiled area", area(result.netSurfaceArea)],
      ["Tiles needed", String(result.tilesNeeded)],
      ["Boxes needed", String(result.boxesNeeded)],
      ["Waste allowance", area(result.wasteAmount)],
    ],
    lines: [
      {
        label: "Tiles",
        quantity: String(result.boxesNeeded),
        unit: "boxes",
        unit_price: "included",
        line_total: fmt(result.tileCost),
        detail: `${result.tilesNeeded} tiles incl. waste`,
      },
      {
        label: "Adhesive",
        quantity: formatNumber(result.adhesiveNeeded),
        unit: "kg",
        unit_price: "included",
        line_total: fmt(result.adhesiveCost),
      },
      {
        label: "Cement",
        quantity: formatNumber(result.cementNeeded),
        unit: "bags",
        unit_price: "included",
        line_total: fmt(result.cementCost),
      },
      {
        label: "Sand",
        quantity: formatNumber(result.sandNeeded),
        unit: "trips",
        unit_price: "included",
        line_total: fmt(result.sandCost),
      },
      {
        label: "Grout",
        quantity: formatNumber(result.groutNeeded),
        unit: "kg",
        unit_price: "included",
        line_total: fmt(result.groutCost),
      },
      {
        label: "Spacers",
        quantity: formatNumber(result.spacerNeeded),
        unit: "pcs",
        unit_price: "included",
        line_total: fmt(result.spacerCost),
      },
    ].filter((l) => l.line_total !== fmt(0)),
    totals: [
      { label: "Material cost", value: fmt(result.materialCost) },
      { label: "Labour", value: fmt(result.labourCost) },
      ...(transportationRow(transportation, fmt)
        ? [
            {
              label: "Transportation",
              value: transportationRow(transportation, fmt)!.value,
            },
          ]
        : []),
      {
        label: "Grand total",
        value: fmt(totalWithTransportation(result.grandTotal, transportation)),
        strong: true,
      },
    ],
    warnings: result.warnings ?? [],
    footer:
      "Estimates are indicative and not a formal quote. Tile quantities include the configured waste margin; prices use the configured material database for your market.",
  };
}

function exportTileQuote(
  result: Parameters<typeof tileQuoteOptions>[0],
  method: string,
  area: (m2: number) => string,
  transportation?: TransportationChoice,
) {
  printQuote(
    tileQuoteOptions(result, method, area, transportation),
    "frelux-tile-cost-estimate.html",
  );
}

export default function TileCostEstimator({
  embedded = false,
}: { embedded?: boolean } = {}) {
  const { t } = useLanguage();
  const { fieldsRef, resultsRef, missing, handleCalculate } =
    useCalculatorFeedback<HTMLDivElement>();

  const navigate = useNavigate();
  const { marketCode, market } = useMarket();
  const { defaults: calcDefaults } = useCalcDefaults("tile_cost");
  const seoOfferCurrency = useSeoOfferCurrency();
  useSeo(
    !embedded
      ? {
          title: "Tiling Cost Calculator: Tiles, Adhesive, Grout & Labour",
          description:
            "What does tiling cost? Price a bathroom, kitchen or floor tiling job: tiles, adhesive, grout and labour from your measured area and local rates.",
          canonicalPath: "/tile-cost-estimator",
          ogType: "website",
          structuredData: {
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: "FRELUX Tile Cost Estimator",
            description:
              "Estimate the full cost of your tile installation project including tiles, adhesive, grout, labour, and waste.",
            url: `${SITE_URL}/tile-cost-estimator`,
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

  // The engine answers in square metres; the market decides how the visitor
  // reads that area, so every figure goes through one conversion.
  const areaUnit = useAreaUnit(useMarketAreaUnit());
  const area = (m2: number) =>
    `${formatNumber(areaUnit.fromSqm(m2))} ${areaUnit.label}`;

  const [, setTileSizes] = useState<DbTileSize[]>([]);
  const [tileMaterials, setTileMaterials] = useState<DbTileMaterial[]>([]);
  // True when the visitor's market has no verified adhesive/grout set
  // and the NG reference materials were used instead (never silent).
  const [usingNgReference, setUsingNgReference] = useState(false);
  // Market without configured tile materials: no NG substitution is
  // applied automatically (owner-approved 2026-10-24). Adhesive/grout
  // rates and prices are manual inputs below.
  const [marketNotConfigured, setMarketNotConfigured] = useState(false);
  const [settings, setSettings] = useState<DbSiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<TileCalcResult | null>(null);
  const [openingError, setOpeningError] = useState("");
  // Engine features
  const engine = useEngineFeatures({ calculatorType: "tile_cost" });
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const transportation = useTransportation("tile-cost");
  const { config: labourConfig, setConfig: setLabourConfig } = useLabourConfig(
    "tile",
    marketCode,
  );

  const [input, setInput] = useState<TileCalcInput>({
    surfaceType: passed.input?.surfaceType ?? "floor",
    length: passed.input?.length ?? 0,
    width: passed.input?.width ?? 0,
    height: passed.input?.height ?? 0,
    tileWidthMm: passed.input?.tileWidthMm ?? 300,
    tileHeightMm: passed.input?.tileHeightMm ?? 300,
    tilesPerBox: passed.input?.tilesPerBox ?? 11,
    tilePricePerBox: passed.input?.tilePricePerBox ?? 12000,
    adhesiveCoverageRate: passed.input?.adhesiveCoverageRate ?? 5,
    adhesivePricePerBag: passed.input?.adhesivePricePerBag ?? 4500,
    groutCoverageRate: passed.input?.groutCoverageRate ?? 20,
    groutPricePerKg: passed.input?.groutPricePerKg ?? 1500,
    method: passed.input?.method ?? "adhesive",
    cementCoverageRate: passed.input?.cementCoverageRate ?? 2,
    cementPricePerBag: passed.input?.cementPricePerBag ?? 3500,
    cementPackageSize: passed.input?.cementPackageSize ?? 50,
    sandCoverageRate: passed.input?.sandCoverageRate ?? 0.04,
    // No fallback price: sand is either priced by the user or by the book.
    sandPricePerBag: passed.input?.sandPricePerBag ?? 0,
    sandUnitCubicMetres: passed.input?.sandUnitCubicMetres,
    sandUnitKey: passed.input?.sandUnitKey,
    sandUnitLabel: passed.input?.sandUnitLabel,
    bedThicknessMm: passed.input?.bedThicknessMm,
    sandPackageSize: passed.input?.sandPackageSize ?? 25,
    spacerCoverageRate: passed.input?.spacerCoverageRate ?? 10,
    spacerPricePerPack: passed.input?.spacerPricePerPack ?? 500,
    spacerPackageSize: passed.input?.spacerPackageSize ?? 200,
    wasteMargin: passed.input?.wasteMargin ?? 10,
    labourRatePerSqm: passed.input?.labourRatePerSqm ?? 2000,
    unit: passed.input?.unit ?? "meters",
  });

  // Opening figures, including anything passed in from the tile calculator.
  const openingInput = useRef(input);
  const resetInputs = () => {
    setInput(openingInput.current);
    setUsingNgReference(false);
    setResult(null);
  };

  // Regional data flow: a calculator opened from a saved project follows
  // the project's location → active market profile currency. No location
  // (or unsupported region) → existing settings-based behavior unchanged.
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
      const [sizesRes, matRes, settingsRes] = await Promise.all([
        fetchTileSizes(),
        fetchTileMaterials(undefined, marketCode),
        fetchSiteSettings(),
      ]);
      setTileSizes(sizesRes.data);
      setTileMaterials(matRes.data);
      setUsingNgReference(marketCode !== "NG" && Boolean(matRes.fellBackToNg));
      setMarketNotConfigured(matRes.data.length === 0 && marketCode !== "NG");
      setSettings(settingsRes.data);

      const adhesive = matRes.data.find((m) => m.category === "adhesive");
      if (adhesive) {
        setInput((prev) => ({
          ...prev,
          adhesiveCoverageRate: Number(adhesive.coverage_rate),
          adhesivePricePerBag: Number(adhesive.unit_price),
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

      setLoading(false);
    }
    load();

    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Auto-calculate when area is passed
  useEffect(() => {
    if (passed.surfaceArea && passed.surfaceArea > 0 && !passed.input) {
      const sqrtArea = Math.sqrt(passed.surfaceArea);
      const inputWithArea: TileCalcInput = {
        ...input,
        length: sqrtArea,
        width: sqrtArea,
      };
      const rawResult = monitoredCalc("Tile Cost Estimator", () =>
        calculateTile(
          { ...inputWithArea, labourRatePerSqm: 0 },
          tileMaterials,
          currency,
          currencySymbol,
        ),
      );
      const labourCost = calculateLabourCost(
        labourConfig,
        rawResult.netSurfaceArea,
      );
      const r: TileCalcResult = {
        ...rawResult,
        labourCost,
        grandTotal: rawResult.materialCost + labourCost,
      };
      setResult(r);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passed.surfaceArea, tileMaterials, labourConfig]);

  function update<K extends keyof TileCalcInput>(
    key: K,
    value: TileCalcInput[K],
  ) {
    setInput((prev) => ({ ...prev, [key]: value }));
    if (key === "openingArea") setOpeningError("");
  }

  function compute() {
    if (input.surfaceType === "wall") {
      const grossArea =
        input.length *
        input.height *
        Math.max(1, Math.round(input.quantity ?? 1));
      if (
        !Number.isFinite(input.openingArea ?? 0) ||
        (input.openingArea ?? 0) < 0 ||
        (input.openingArea ?? 0) > grossArea
      ) {
        setOpeningError(
          "Opening area must be between 0 and the total gross wall area.",
        );
        return;
      }
    }
    const rawResult = monitoredCalc("Tile Cost Estimator", () =>
      calculateTile(
        { ...input, labourRatePerSqm: 0 },
        tileMaterials,
        currency,
        currencySymbol,
      ),
    );
    const labourCost = calculateLabourCost(
      labourConfig,
      rawResult.netSurfaceArea,
    );
    const r: TileCalcResult = {
      ...rawResult,
      labourCost,
      grandTotal: rawResult.materialCost + labourCost,
    };
    setResult(r);
    track("tile_estimate_generated", {
      surfaceType: input.surfaceType,
      total: r.grandTotal,
    });
    logAnalyticsEvent("tile_estimate_generated", {
      surfaceType: input.surfaceType,
      total: r.grandTotal,
    });
  }

  async function handleSave() {
    if (!result) return;
    setSaving(true);
    const { error } = await saveUserProject("Tile Cost Estimate", "tile", {
      ...input,
      result,
      labourConfig,
    });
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
            title={t("Tile Cost Estimator")}
            subtitle={t(
              "Estimate material and labour costs for your tile installation.",
            )}
            breadcrumbs={[
              { label: "Home", path: "/" },
              { label: "Calculators", path: "/construction-tools" },
              { label: "Tile Cost Estimator" },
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
          title={t("Tile Cost Estimator")}
          subtitle={t(
            "Estimate tile, adhesive, grout, and labour costs for your tiling project.",
          )}
          breadcrumbs={[
            { label: "Home", path: "/" },
            { label: "Calculators", path: "/construction-tools" },
            { label: "Tile Cost Estimator" },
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
                data-testid="tile-market-not-configured-notice"
              >
                <p className="font-semibold">
                  No verified {marketCode} tile material system yet.
                </p>
                <p className="mt-1 text-muted-foreground">
                  No default is assumed for your market. Enter your local
                  adhesive and grout coverage rates and prices below, or
                  explicitly use the Nigerian reference set.
                </p>
                <button
                  type="button"
                  className="mt-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                  onClick={async () => {
                    const res = await fetchTileMaterials(undefined, "NG");
                    setTileMaterials(res.data);
                    setUsingNgReference(true);
                    setMarketNotConfigured(false);
                  }}
                >
                  {t("Use Nigerian reference materials (marked)")}
                </button>
              </div>
            )}
            {usingNgReference && (
              <div
                className="mb-4 rounded-lg border border-border bg-muted/40 p-3 text-xs"
                data-testid="ng-reference-notice"
              >
                No {marketCode} adhesive and grout set is verified yet, so this
                estimate uses the Nigerian reference materials. Verify products
                and prices for your market before ordering.
              </div>
            )}
            <div className="mb-4">
              <MeasurementTip what="measurement unit and surface dimensions" />
            </div>
            <Section title={t("Surface")}>
              <Field label="Surface type">
                <select
                  value={input.surfaceType}
                  onChange={(e) =>
                    update("surfaceType", e.target.value as "floor" | "wall")
                  }
                  className="input-field dark:bg-card dark:border-white/10"
                >
                  <option value="floor">{t("Floor")}</option>
                  <option value="wall">{t("Wall")}</option>
                </select>
              </Field>
              <div className="mt-4 inline-flex rounded-lg border border-border dark:border-white/5 p-1">
                <UnitToggle
                  value={input.unit}
                  onChange={(u) => update("unit", u)}
                />
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field
                  label={
                    input.surfaceType === "floor"
                      ? "Floor length"
                      : "Wall length"
                  }
                  suffix={unitShortLabel(input.unit)}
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
                    className="input-field dark:bg-card dark:border-white/10"
                    placeholder="0.00"
                  />
                </Field>
                {input.surfaceType === "floor" ? (
                  <Field
                    label="Floor width"
                    suffix={unitShortLabel(input.unit)}
                  >
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      aria-required="true"
                      data-required="true"
                      data-field-label="Floor width"
                      value={input.width || ""}
                      onChange={(e) => update("width", Number(e.target.value))}
                      className="input-field dark:bg-card dark:border-white/10"
                      placeholder="0.00"
                    />
                  </Field>
                ) : (
                  <Field
                    label="Wall height"
                    suffix={unitShortLabel(input.unit)}
                  >
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      aria-required="true"
                      data-required="true"
                      data-field-label="Wall height"
                      value={input.height || ""}
                      onChange={(e) => update("height", Number(e.target.value))}
                      className="input-field dark:bg-card dark:border-white/10"
                      placeholder="0.00"
                    />
                  </Field>
                )}
                {input.surfaceType === "wall" && (
                  <Field
                    label="Total door and window opening area"
                    suffix={`${unitShortLabel(input.unit)}²`}
                    hint="Combined area across all identical walls; use 0 if there are no openings."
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
                      aria-invalid={Boolean(openingError)}
                      aria-describedby={
                        openingError ? "tile-opening-error" : undefined
                      }
                      onChange={(e) =>
                        update(
                          "openingArea",
                          Math.min(
                            input.length *
                              input.height *
                              Math.max(1, Math.round(input.quantity ?? 1)),
                            Math.max(0, Number(e.target.value) || 0),
                          ),
                        )
                      }
                      className="input-field dark:bg-card dark:border-white/10"
                    />
                    {openingError && (
                      <span
                        id="tile-opening-error"
                        role="alert"
                        className="mt-1 block text-xs text-destructive"
                      >
                        {openingError}
                      </span>
                    )}
                  </Field>
                )}
              </div>
            </Section>

            <Section title={t("Tile specifications")}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Tile width (mm)" help="tile-size">
                  <input
                    type="number"
                    min={1}
                    value={input.tileWidthMm}
                    onChange={(e) =>
                      update("tileWidthMm", Number(e.target.value))
                    }
                    className="input-field dark:bg-card dark:border-white/10"
                  />
                </Field>
                <Field label="Tile height (mm)">
                  <input
                    type="number"
                    min={1}
                    value={input.tileHeightMm}
                    onChange={(e) =>
                      update("tileHeightMm", Number(e.target.value))
                    }
                    className="input-field dark:bg-card dark:border-white/10"
                  />
                </Field>
                <Field label="Tiles per box" help="tiles-per-box">
                  <input
                    type="number"
                    min={1}
                    value={input.tilesPerBox}
                    onChange={(e) =>
                      update("tilesPerBox", Number(e.target.value))
                    }
                    className="input-field dark:bg-card dark:border-white/10"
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
                    className="input-field dark:bg-card dark:border-white/10"
                    placeholder="0"
                  />
                </Field>
              </div>
            </Section>

            <Section title={t("Materials")}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={`Adhesive price per bag (${currencySymbol})`}>
                  <input
                    type="number"
                    min={0}
                    value={input.adhesivePricePerBag || ""}
                    onChange={(e) =>
                      update("adhesivePricePerBag", Number(e.target.value))
                    }
                    className="input-field dark:bg-card dark:border-white/10"
                    placeholder="0"
                  />
                </Field>
                <Field label="Adhesive coverage (m²/bag)">
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={input.adhesiveCoverageRate || ""}
                    onChange={(e) =>
                      update("adhesiveCoverageRate", Number(e.target.value))
                    }
                    className="input-field dark:bg-card dark:border-white/10"
                    placeholder="0"
                  />
                </Field>
                <Field label={`Grout price per kg (${currencySymbol})`}>
                  <input
                    type="number"
                    min={0}
                    value={input.groutPricePerKg || ""}
                    onChange={(e) =>
                      update("groutPricePerKg", Number(e.target.value))
                    }
                    className="input-field dark:bg-card dark:border-white/10"
                    placeholder="0"
                  />
                </Field>
                <Field label="Grout coverage (m²/kg)">
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={input.groutCoverageRate || ""}
                    onChange={(e) =>
                      update("groutCoverageRate", Number(e.target.value))
                    }
                    className="input-field dark:bg-card dark:border-white/10"
                    placeholder="0"
                  />
                </Field>
                <Field label="Waste margin (%)">
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={input.wasteMargin}
                    onChange={(e) =>
                      update("wasteMargin", Number(e.target.value))
                    }
                    className="input-field dark:bg-card dark:border-white/10"
                  />
                </Field>
              </div>
            </Section>

            <LabourCostSection
              market={marketCode}
              estimatorKey="tile"
              config={labourConfig}
              onChange={setLabourConfig}
              currencySymbol={currencySymbol}
              area={result?.netSurfaceArea ?? 0}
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
                {result && (result.warnings ?? []).length > 0 && (
                  <div className="mb-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-400">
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
                {result ? (
                  <>
                    <Row
                      label="Gross surface area"
                      value={area(result.surfaceArea)}
                    />
                    {result.openingArea > 0 && (
                      <Row
                        label="Opening deductions"
                        value={`−${area(result.openingArea)}`}
                      />
                    )}
                    <Row
                      label="Net tiled area"
                      value={area(result.netSurfaceArea)}
                    />
                    <Row label="Tiles needed" value={`${result.tilesNeeded}`} />
                    <Row label="Boxes needed" value={`${result.boxesNeeded}`} />
                    <Row
                      label="Tile cost"
                      value={formatCurrency(result.tileCost, currencySymbol)}
                    />
                    <Row
                      label="Adhesive cost"
                      value={formatCurrency(
                        result.adhesiveCost,
                        currencySymbol,
                      )}
                    />
                    <Row
                      label="Grout cost"
                      value={formatCurrency(result.groutCost, currencySymbol)}
                    />
                    <div className="border-t border-border/50 pt-2">
                      <Row
                        label="Material cost"
                        value={formatCurrency(
                          result.materialCost,
                          currencySymbol,
                        )}
                      />
                      {labourConfig.includeLabour && (
                        <Row
                          label="Labour cost"
                          value={formatCurrency(
                            result.labourCost,
                            currencySymbol,
                          )}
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
                      {input.surfaceType === "floor" ? "Floor" : "Wall"} tiling
                      with {input.wasteMargin}% waste margin.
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
                            materialSpecComplete: result.tilesNeeded > 0,
                            marketPriceAvailable: result.materialCost > 0,
                            sourceReliability: "trusted",
                            productMatched: result.boxesNeeded > 0,
                          })}
                        />
                      </div>
                      <div className="mt-3 flex justify-center">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              exportTileQuote(
                                result,
                                result.method,
                                area,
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
                            methodologyText={methodologyText("tile-cost")}
                          />
                          <ShareEstimateButton
                            showPdf={false}
                            estimate={quoteToShareable(
                              tileQuoteOptions(
                                result,
                                result.method,
                                area,
                                transportation.choice,
                              ),
                              "/tile-cost-estimator",
                            )}
                            compact
                            className="flex-1"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const opts = {
                                title: "Tile Cost Estimate",
                                subtitle: `Surface: ${area(result.surfaceArea)} · ${result.method}`,
                                metaRows: [
                                  ["Surface area", area(result.surfaceArea)],
                                  ["Tiles needed", String(result.tilesNeeded)],
                                  ["Boxes needed", String(result.boxesNeeded)],
                                ] as [string, string][],
                                lines: [
                                  {
                                    label: "Tiles",
                                    quantity: String(result.boxesNeeded),
                                    unit: "boxes",
                                    unit_price: String(
                                      result.tileCost /
                                        (result.boxesNeeded || 1),
                                    ),
                                    line_total: String(result.tileCost),
                                    detail: `${result.tilesNeeded} tiles`,
                                  },
                                  {
                                    label: "Adhesive",
                                    quantity: String(result.adhesiveNeeded),
                                    unit: "kg",
                                    unit_price: "0",
                                    line_total: String(result.adhesiveCost),
                                  },
                                  {
                                    label: "Grout",
                                    quantity: String(result.groutNeeded),
                                    unit: "kg",
                                    unit_price: "0",
                                    line_total: String(result.groutCost),
                                  },
                                  {
                                    label: "Labour",
                                    quantity: "1",
                                    unit: "lot",
                                    unit_price: String(result.labourCost),
                                    line_total: String(result.labourCost),
                                  },
                                ],
                                totals: [
                                  {
                                    label: "Grand Total",
                                    value: formatCurrency(
                                      result.grandTotal,
                                      result.currencySymbol,
                                    ),
                                    strong: true,
                                  },
                                ],
                              };
                              exportQuoteToDocumentStudio(opts, currency);
                              navigate("/document-studio?calculatorImport=1");
                            }}
                            className={ACTION_BTN_PRIMARY}
                          >
                            {t("Open in Document Studio")}
                          </button>
                        </div>
                        <SaveToProjectButton
                          calculatorType="cost"
                          calculatorSlug="tile-cost-estimator"
                          calcTitle="Tile Cost Estimate"
                          calcData={{ ...input, ...result }}
                          resultSummary={
                            result as unknown as Record<string, unknown>
                          }
                          compact
                          label="Save to Project Workspace"
                        />
                        <NearbySuppliersLink material="floor tiles" />
                      </div>

                      <EngineExplanationPanel
                        result={engine.buildExplanation({
                          subject: "Tile Cost Estimate",
                          resultSummary: `${formatCurrency(result.grandTotal, currencySymbol)} total for ${area(result.netSurfaceArea)} net tiled area`,
                          steps: [
                            {
                              description: "Gross surface area",
                              value: area(result.surfaceArea),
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
                              description: "Tiles needed",
                              value: String(result.tilesNeeded),
                            },
                            {
                              description: "Boxes needed",
                              value: String(result.boxesNeeded),
                            },
                            {
                              description: "Tile cost",
                              value: formatCurrency(
                                result.tileCost,
                                currencySymbol,
                              ),
                            },
                            ...(result.method === "adhesive"
                              ? [
                                  {
                                    description: "Adhesive cost",
                                    value: formatCurrency(
                                      result.adhesiveCost,
                                      currencySymbol,
                                    ),
                                  },
                                ]
                              : []),
                            {
                              description: "Grout cost",
                              value: formatCurrency(
                                result.groutCost,
                                currencySymbol,
                              ),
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
                            `Method: ${result.method}`,
                            `Waste margin: ${input.wasteMargin}%`,
                            `Gross surface: ${area(result.surfaceArea)}; openings: ${area(result.openingArea)}; net tiled area: ${area(result.netSurfaceArea)}`,
                          ],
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
                  <StandaloneEstimateAccuracyFeedback />
                  <EstimateDisclaimer text={calcDefaults.estimateDisclaimer} />
                  <AdSlot slotKey="calculator_mid" className="mt-8" />
                  <AdSlot slotKey="calculator_native" className="mt-8" />
                  <ReportCalculationIssue
                    calculatorType="tile_cost"
                    userInput={{
                      surfaceType: input.surfaceType,
                      surfaceArea: result?.surfaceArea ?? 0,
                      wasteMargin: input.wasteMargin,
                    }}
                    actualResult={{
                      materialCost: result.materialCost,
                      grandTotal: result.grandTotal,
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
        <RelatedTools
          links={[
            CALC_LINKS.tileCalc,
            CALC_LINKS.buildToRoof,
            CALC_LINKS.screedingCalc,
            CALC_LINKS.popCeilingCalc,
            CALC_LINKS.buildToRoof,
            CALC_LINKS.imageEstimator,
          ]}
        />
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
