import { slabPropFormworkCalculatorGuide } from "@/content/calculator-guides/slab-prop-formwork-calculator";
/**
 * Acrow Prop & Steel Formwork Calculator (slab, beams and columns).
 *
 * The page owns the inputs and the buyer's own price entries; the engine
 * (acrow-formwork-engine, built on the quick slab takeoff's geometry) owns
 * every number. The plan drawn beside the inputs comes from the same slab
 * geometry the takeoff prices, so the prop grid on the drawing is the prop
 * grid in the shopping list.
 *
 * Buy or rent: the steel items can be priced as purchases or as daily or
 * weekly hire. Purchase prices and hire rates are separate price book rows, so
 * a buyer can enter both and the comparison panel shows which suits the pour.
 */

import { useMemo, useState } from "react";
import { formatByCode } from "@/lib/international/currency-format";
import { slabFormworkGeometry } from "@/lib/estimation/slab-formwork-props-engine";
import {
  BEARER_TYPES,
  DECK_SURFACES,
  DEFAULT_BAMBOO_SPACING_M,
  DEFAULT_BEAM_PROP_SPACING_M,
  DEFAULT_CLAMP_SPACING_M,
  DEFAULT_PUSH_PULL_PER_COLUMN,
  DEFAULT_RELEASE_OIL_COVERAGE_M2_PER_L,
  PROP_GRID_PRESETS,
  calculateAcrowFormwork,
  defaultBuildUpM,
  type AcrowFormworkInput,
  type AcrowFormworkResult,
  type BearerType,
  type DeckSurface,
  type PricingMode,
  type PropGridPreset,
} from "@/lib/estimation/acrow-formwork-engine";
import {
  mergePriceOverrides,
  useSpecialtyPrices,
} from "@/components/calculators/useSpecialtyPrices";
import SpecialtyCalculatorShell from "@/components/calculators/SpecialtyCalculatorShell";
import SaveToProjectButton from "@/components/calculators/SaveToProjectButton";
import { CalculatorSchematic } from "@/components/engineering/CalculatorSchematic";
import {
  NumberField,
  SelectField,
} from "@/components/calculators/SpecialtyFields";
import { track } from "@/lib/analytics";
import { useMarket } from "@/lib/international/market-context";
import { usePriceBook } from "@/lib/pricing/price-book-context";
import { applyPriceBook } from "@/lib/pricing/price-book";
import UnitToggle from "@/components/measurement/UnitToggle";
import { unitShortLabel, unitToMeters } from "@/lib/utils";
import type { Unit } from "@/types";

type YesNo = "yes" | "no";

const PRICING_LABELS: Record<PricingMode, string> = {
  purchase: "Buy outright",
  hire_daily: "Rent, daily rate",
  hire_weekly: "Rent, weekly rate",
};

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-6 text-xs font-medium uppercase tracking-wide text-muted-foreground">
      {children}
    </p>
  );
}

export default function SlabPropFormworkCalculator() {
  const { priceMap, ruleRows, bookSummary } = useSpecialtyPrices(
    "slab_formwork_props",
  );
  const [unit, setUnit] = useState<Unit>("meters");
  // Elements
  const [doSlab, setDoSlab] = useState<YesNo>("yes");
  const [doBeams, setDoBeams] = useState<YesNo>("no");
  const [doColumns, setDoColumns] = useState<YesNo>("no");
  // Slab
  const [length, setLength] = useState("");
  const [width, setWidth] = useState("");
  const [thickness, setThickness] = useState("");
  const [headroom, setHeadroom] = useState("");
  const [edges, setEdges] = useState<YesNo>("yes");
  // Beams
  const [beamLength, setBeamLength] = useState("");
  const [beamRuns, setBeamRuns] = useState("");
  const [beamWidth, setBeamWidth] = useState("");
  const [beamDepth, setBeamDepth] = useState("");
  const [beamSpacing, setBeamSpacing] = useState("");
  // Columns
  const [colCount, setColCount] = useState("");
  const [colA, setColA] = useState("");
  const [colB, setColB] = useState("");
  const [colHeight, setColHeight] = useState("");
  const [pushPull, setPushPull] = useState("");
  const [clampSpacing, setClampSpacing] = useState("");
  // System
  const [gridPreset, setGridPreset] = useState<PropGridPreset | "custom">(
    "standard",
  );
  const [customGrid, setCustomGrid] = useState("");
  const [joistSpacing, setJoistSpacing] = useState("");
  const [surface, setSurface] = useState<DeckSurface>("plywood");
  const [bearer, setBearer] = useState<BearerType>("timber");
  const [waste, setWaste] = useState("");
  const [propSwl, setPropSwl] = useState("");
  // Buy or rent
  const [pricingMode, setPricingMode] = useState<PricingMode>("purchase");
  const [hireDays, setHireDays] = useState("");
  const [bambooSpacing, setBambooSpacing] = useState("");

  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [ranInput, setRanInput] = useState<AcrowFormworkInput | null>(null);

  const { resolve } = usePriceBook();
  const { market } = useMarket();
  const priceCurrency = market?.currencyCode ?? "NGN";
  const bookRates = resolve(priceCurrency).rates;
  const prices = useMemo(
    () => mergePriceOverrides(applyPriceBook(priceMap, bookRates), overrides),
    [priceMap, overrides, bookRates],
  );

  // Defaults come from the admin rules table where a row exists, so a market
  // can retune them without a deploy; the printed default is the fallback.
  const ruleNumber = (key: string, fallback: number): number => {
    const row = ruleRows.find((r) => r.rule_key === key);
    const value = Number(row?.rule_value?.value);
    return Number.isFinite(value) && value > 0 ? value : fallback;
  };
  const len = (v: string) =>
    v.trim() === "" ? NaN : unitToMeters(Number(v), unit);
  const optLen = (v: string, fallback: number) =>
    v.trim() === "" ? fallback : unitToMeters(Number(v), unit);
  const optNum = (v: string, fallback: number) =>
    v.trim() === "" ? fallback : Number(v);

  const propGrid =
    gridPreset === "custom"
      ? optLen(customGrid, ruleNumber("prop_grid_m", PROP_GRID_PRESETS.standard))
      : gridPreset === "standard"
        ? ruleNumber("prop_grid_m", PROP_GRID_PRESETS.standard)
        : PROP_GRID_PRESETS[gridPreset];
  const defaultHireDays = ruleNumber("hire_days", 14);

  const buildInput = (mode: PricingMode = pricingMode): AcrowFormworkInput => ({
    slab:
      doSlab === "yes"
        ? {
            length_m: len(length),
            width_m: len(width),
            thickness_m: thickness.trim() === "" ? 0 : len(thickness),
            include_edge_formwork: edges === "yes",
          }
        : null,
    beams:
      doBeams === "yes"
        ? {
            total_length_m: len(beamLength),
            runs: Number(beamRuns),
            width_m: len(beamWidth),
            depth_m: len(beamDepth),
            prop_spacing_m: optLen(
              beamSpacing,
              ruleNumber("beam_prop_spacing_m", DEFAULT_BEAM_PROP_SPACING_M),
            ),
          }
        : null,
    columns:
      doColumns === "yes"
        ? {
            count: Number(colCount),
            side_a_m: len(colA),
            side_b_m: len(colB),
            height_m: len(colHeight),
            push_pull_per_column: optNum(
              pushPull,
              ruleNumber("push_pull_per_column", DEFAULT_PUSH_PULL_PER_COLUMN),
            ),
            clamp_spacing_m: optLen(
              clampSpacing,
              ruleNumber("clamp_spacing_m", DEFAULT_CLAMP_SPACING_M),
            ),
          }
        : null,
    headroom_m: headroom.trim() === "" ? null : len(headroom),
    prop_grid_m: propGrid,
    joist_spacing_m: optLen(joistSpacing, ruleNumber("joist_spacing_m", 0.4)),
    surface,
    bearer,
    waste_percent: waste.trim() === "" ? null : Number(waste),
    prop_swl_kn: propSwl.trim() === "" ? null : Number(propSwl),
    release_oil_coverage_m2_per_l: ruleNumber(
      "release_oil_coverage_m2_per_l",
      DEFAULT_RELEASE_OIL_COVERAGE_M2_PER_L,
    ),
    pricing_mode: mode,
    hire_days: optNum(hireDays, defaultHireDays),
    bamboo_spacing_m: optLen(bambooSpacing, DEFAULT_BAMBOO_SPACING_M),
  });

  // Recomputes when a price is typed, so the buyer's quote shows at once.
  const result: AcrowFormworkResult | null = useMemo(
    () => (ranInput ? calculateAcrowFormwork(ranInput, prices) : null),
    [ranInput, prices],
  );

  // The same takeoff priced each way, for the buy-or-rent comparison.
  const comparison = useMemo(() => {
    if (!ranInput || !result?.ok) return null;
    return (["purchase", "hire_daily", "hire_weekly"] as PricingMode[]).map(
      (mode) => {
        const r = calculateAcrowFormwork(
          { ...ranInput, pricing_mode: mode },
          prices,
        );
        return {
          mode,
          total: r.material_subtotal,
          missing: r.lines.filter((l) => l.line_total === null).length,
        };
      },
    );
  }, [ranInput, result?.ok, prices]);

  // Currency figures go through the shared formatter, not Intl directly.
  // Whole-unit rounding misstated any hire rate or unit price that carries
  // minor units (1,250.75 shown as 1,251), and the browser locale replaced the
  // site's display locale.
  // "native" prints the currency's own minor units: none for JPY/KRW, two for
  // NGN/USD/GBP, three for KWD/BHD.
  const money = (n: number) => formatByCode(n, priceCurrency, { decimals: "native" });

  const preview = useMemo(() => {
    if (doSlab !== "yes" || !(Number(length) > 0) || !(Number(width) > 0))
      return null;
    const g = slabFormworkGeometry({
      length_m: len(length),
      width_m: len(width),
      thickness_m: thickness.trim() === "" ? 0 : len(thickness),
      prop_grid_m: propGrid,
      include_edge_formwork: false,
    });
    return g.ok ? g.geometry : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doSlab, length, width, thickness, propGrid, unit]);

  const run = () => {
    const input = buildInput();
    setRanInput(input);
    const res = calculateAcrowFormwork(input, prices);
    track("calculator_completed", {
      calculator: "slab_formwork_props",
      incomplete: res.incomplete,
      lines: res.lines.length,
      pricing_mode: pricingMode,
      elements: [
        doSlab === "yes" ? "slab" : null,
        doBeams === "yes" ? "beams" : null,
        doColumns === "yes" ? "columns" : null,
      ]
        .filter(Boolean)
        .join(","),
    });
  };

  const resetInputs = () => {
    for (const set of [
      setLength,
      setWidth,
      setThickness,
      setHeadroom,
      setBeamLength,
      setBeamRuns,
      setBeamWidth,
      setBeamDepth,
      setBeamSpacing,
      setColCount,
      setColA,
      setColB,
      setColHeight,
      setPushPull,
      setClampSpacing,
      setCustomGrid,
      setJoistSpacing,
      setWaste,
      setPropSwl,
      setHireDays,
      setBambooSpacing,
    ])
      set("");
    setDoSlab("yes");
    setDoBeams("no");
    setDoColumns("no");
    setEdges("yes");
    setGridPreset("standard");
    setSurface("plywood");
    setBearer("timber");
    setPricingMode("purchase");
    setOverrides({});
    setRanInput(null);
  };

  const unitLabel = unitShortLabel(unit);
  const yesNo = [
    { value: "yes", label: "Yes" },
    { value: "no", label: "No" },
  ];
  const isHire = pricingMode !== "purchase";
  const cheapest = comparison
    ?.filter((c) => c.total !== null)
    .sort((a, b) => (a.total ?? 0) - (b.total ?? 0))[0];

  return (
    <SpecialtyCalculatorShell
      guide={slabPropFormworkCalculatorGuide}
      onReset={resetInputs}
      methodology="slab-formwork-props"
      calculatorType="slab_formwork_props"
      routePath="/slab-prop-formwork-calculator"
      limitations={[
        "This is a material takeoff with a screening load check, not a propping design. Prop layout, bracing, bearer sizes and striking time are temporary works engineering decisions.",
        "Prop working loads are read from a published manufacturer capacity table at the extended height unless you enter your supplier's figure. The supplier's chart for the props delivered governs.",
        "Hire and purchase rates are your supplier's quotes. FRELUX does not survey hire rates, so those lines show an entry box until a rate is recorded.",
        "Concrete, reinforcement, pumps and labour are outside the list.",
      ]}
      result={result}
      onRun={run}
      priceOverrides={overrides}
      onPriceOverride={(slug, value) =>
        setOverrides((prev) => ({ ...prev, [slug]: value }))
      }
      bookSummary={bookSummary}
      quoteTitle="FRELUX Acrow Prop & Formwork Estimate"
      quoteFooter="Indicative material takeoff for slab, beam and column formwork, not a propping or formwork design. Confirm prop spacing, capacity and striking times with a temporary works designer before you pour."
      extraActions={
        result?.ok ? (
          <SaveToProjectButton
            calculatorType="slab_formwork_props"
            calculatorSlug="slab-prop-formwork-calculator"
            calcTitle={`Acrow prop & formwork (${PRICING_LABELS[pricingMode].toLowerCase()})`}
            calcData={{ ...ranInput, currency: priceCurrency }}
            resultSummary={{
              prop_size: result.prop_size,
              slab_props: result.slab_props,
              beam_props: result.beam_props,
              contact_area_m2: result.contact_area_m2,
              deck_pieces: result.deck_pieces,
              pricing_mode: pricingMode,
              total: result.material_subtotal,
              currency: priceCurrency,
            }}
            materials={result.lines.map((l) => ({
              name: l.label,
              category: "Formwork",
              quantity: l.quantity ?? 0,
              unit: l.unit,
              unit_price: l.unit_price,
              ...(l.unit_price !== null
                ? { estimated_price: l.unit_price }
                : {}),
            }))}
            label="Save to project / BOQ"
            compact
          />
        ) : null
      }
      afterResults={
        result?.ok ? (
          <div className="space-y-4">
            {comparison ? (
              <section
                aria-labelledby="buy-or-rent"
                className="rounded-xl border border-border bg-card p-4"
              >
                <h2 id="buy-or-rent" className="font-semibold">
                  Buy or rent?
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  The same takeoff priced three ways for{" "}
                  {ranInput?.hire_days ?? defaultHireDays} days in place. Enter
                  purchase prices and hire rates in the list to compare;
                  timber, boards and oil are bought either way.
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {comparison.map((c) => (
                    <button
                      key={c.mode}
                      type="button"
                      onClick={() => {
                        setPricingMode(c.mode);
                        setRanInput((prev) =>
                          prev ? { ...prev, pricing_mode: c.mode } : prev,
                        );
                      }}
                      aria-pressed={pricingMode === c.mode}
                      className={`rounded-lg border p-3 text-left text-sm transition-colors ${
                        pricingMode === c.mode
                          ? "border-primary bg-primary/5"
                          : "border-border hover:bg-muted/50"
                      }`}
                    >
                      <span className="block font-medium">
                        {PRICING_LABELS[c.mode]}
                      </span>
                      <span className="mt-1 block tabular-nums">
                        {c.total !== null
                          ? money(c.total)
                          : `${c.missing} line(s) need a rate`}
                      </span>
                      {cheapest && cheapest.mode === c.mode && comparison.filter((x) => x.total !== null).length > 1 ? (
                        <span className="mt-1 inline-block rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">
                          Cheapest for this pour
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </section>
            ) : null}

            {result.load_checks.length > 0 ? (
              <section
                aria-labelledby="load-check"
                className="rounded-xl border border-border bg-card p-4"
              >
                <h2 id="load-check" className="font-semibold">
                  Wet concrete load check
                </h2>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {result.load_checks.map((c) => (
                    <li key={c.element} className="flex flex-wrap gap-x-2">
                      <span className="font-medium capitalize">
                        {c.element} props:
                      </span>
                      <span className="tabular-nums">
                        {c.load_kn} kN per prop
                        {c.swl_kn !== null
                          ? ` vs ${c.swl_kn} kN working load (${Math.round((c.utilisation ?? 0) * 100)}%)`
                          : " (enter the prop working load to check)"}
                      </span>
                      {c.ok === true ? (
                        <span className="text-emerald-700 dark:text-emerald-400">
                          within capacity
                        </span>
                      ) : c.ok === false ? (
                        <span className="text-red-700 dark:text-red-400">
                          over capacity: use {c.max_spacing_m} m or closer
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {result.bamboo ? (
              <section
                aria-labelledby="bamboo-compare"
                className="rounded-xl border border-border bg-card p-4"
              >
                <h2 id="bamboo-compare" className="font-semibold">
                  Steel props vs bamboo
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Bamboo at {result.bamboo.spacing_m} m centres needs{" "}
                  {result.bamboo.props} props, cut {result.bamboo.pieces_per_pole}{" "}
                  per 6 m pole: {result.bamboo.poles} poles. The deck and
                  bearers are the same either way.
                </p>
                <p className="mt-2 text-sm tabular-nums">
                  {result.bamboo.bamboo_cost !== null &&
                  result.bamboo.steel_prop_cost !== null ? (
                    <>
                      Bamboo {money(result.bamboo.bamboo_cost)} · Steel props{" "}
                      {money(result.bamboo.steel_prop_cost)} (
                      {PRICING_LABELS[pricingMode].toLowerCase()}) ·{" "}
                      <strong>
                        {result.bamboo.cheaper === "bamboo"
                          ? `bamboo is ${money(result.bamboo.saving_with_bamboo ?? 0)} cheaper`
                          : result.bamboo.cheaper === "steel"
                            ? `steel props save ${money(-(result.bamboo.saving_with_bamboo ?? 0))}`
                            : "same cost"}
                      </strong>
                    </>
                  ) : (
                    "Price the props, forkheads and a 6 m bamboo pole to see the cost difference."
                  )}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Cost only. Bamboo has no rated load capacity, so this does not
                  show it can carry the slab.
                </p>
              </section>
            ) : null}
          </div>
        ) : null
      }
      crossLinks={[
        {
          label: "Suspended slab & stair takeoff",
          to: "/suspended-slab-stair-calculator",
          description:
            "The full design takeoff for the same slab: concrete, reinforcement and formwork, floor by floor.",
        },
        {
          label: "Reinforcement calculator",
          to: "/reinforcement",
          description:
            "Bar schedules and binding wire for the slab this formwork is carrying.",
        },
        {
          label: "External scaffolding estimator",
          to: "/external-scaffolding-calculator",
          description:
            "The access scaffold the crew needs to reach the slab edge and the columns.",
        },
      ]}
      inputs={
        <>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              What are you forming?
            </p>
            <UnitToggle value={unit} onChange={setUnit} />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <SelectField
              label="Decking slab (soffit)"
              value={doSlab}
              onChange={(v) => setDoSlab(v as YesNo)}
              options={yesNo}
            />
            <SelectField
              label="Beams"
              value={doBeams}
              onChange={(v) => setDoBeams(v as YesNo)}
              options={yesNo}
            />
            <SelectField
              label="Columns"
              value={doColumns}
              onChange={(v) => setDoColumns(v as YesNo)}
              options={yesNo}
            />
          </div>

          {doSlab === "yes" || doBeams === "yes" ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <NumberField
                label="Floor-to-soffit headroom"
                unit={unitLabel}
                value={headroom}
                onChange={setHeadroom}
                placeholder="3.0"
                required
                hint="Floor to the underside of the slab. Sets the Acrow prop size."
              />
            </div>
          ) : null}

          {doSlab === "yes" ? (
            <>
              <SectionLabel>Slab</SectionLabel>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <NumberField
                  label="Slab length"
                  help="element-length"
                  unit={unitLabel}
                  value={length}
                  onChange={setLength}
                  placeholder="6.0"
                  required
                />
                <NumberField
                  label="Slab width"
                  help="element-width"
                  unit={unitLabel}
                  value={width}
                  onChange={setWidth}
                  placeholder="4.0"
                  required
                />
                <NumberField
                  label="Slab thickness"
                  help="element-thickness"
                  unit={unitLabel}
                  value={thickness}
                  onChange={setThickness}
                  placeholder="0.15"
                  required
                  hint="Sets the concrete load on each prop and the edge form depth."
                />
                <SelectField
                  label="Form the slab edges too?"
                  value={edges}
                  onChange={(v) => setEdges(v as YesNo)}
                  options={[
                    { value: "yes", label: "Yes, form the edges" },
                    { value: "no", label: "No, soffit only" },
                  ]}
                />
              </div>
            </>
          ) : null}

          {doBeams === "yes" ? (
            <>
              <SectionLabel>Beams</SectionLabel>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <NumberField
                  label="Total beam length"
                  unit={unitLabel}
                  value={beamLength}
                  onChange={setBeamLength}
                  placeholder="24"
                  required
                />
                <NumberField
                  label="Number of beam runs"
                  unit="runs"
                  value={beamRuns}
                  onChange={setBeamRuns}
                  placeholder="4"
                  min={1}
                  required
                  hint="Each run gets a prop at both ends."
                />
                <NumberField
                  label="Beam width"
                  unit={unitLabel}
                  value={beamWidth}
                  onChange={setBeamWidth}
                  placeholder="0.23"
                  required
                />
                <NumberField
                  label="Beam depth (overall)"
                  unit={unitLabel}
                  value={beamDepth}
                  onChange={setBeamDepth}
                  placeholder="0.45"
                  required
                  hint="Including the slab cast with it."
                />
                <NumberField
                  label="Beam prop spacing"
                  unit={unitLabel}
                  value={beamSpacing}
                  onChange={setBeamSpacing}
                  placeholder="1.2 m default"
                  hint="1.0 to 1.2 m is usual."
                />
              </div>
            </>
          ) : null}

          {doColumns === "yes" ? (
            <>
              <SectionLabel>Columns</SectionLabel>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <NumberField
                  label="Number of columns"
                  unit="nr"
                  value={colCount}
                  onChange={setColCount}
                  placeholder="10"
                  min={1}
                  required
                />
                <NumberField
                  label="Column height"
                  unit={unitLabel}
                  value={colHeight}
                  onChange={setColHeight}
                  placeholder="3.0"
                  required
                />
                <NumberField
                  label="Column side A"
                  unit={unitLabel}
                  value={colA}
                  onChange={setColA}
                  placeholder="0.23"
                  required
                />
                <NumberField
                  label="Column side B"
                  unit={unitLabel}
                  value={colB}
                  onChange={setColB}
                  placeholder="0.23"
                  required
                />
                <NumberField
                  label="Push-pull props per column"
                  unit="props"
                  value={pushPull}
                  onChange={setPushPull}
                  placeholder="2"
                  min={2}
                  hint="2 on adjacent faces, or up to 4."
                />
                <NumberField
                  label="Clamp spacing"
                  unit={unitLabel}
                  value={clampSpacing}
                  onChange={setClampSpacing}
                  placeholder="0.6 m default"
                  hint="0.45 to 0.6 m up the column."
                />
              </div>
            </>
          ) : null}

          <SectionLabel>Propping and deck system</SectionLabel>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Prop grid"
              value={gridPreset}
              onChange={(v) => setGridPreset(v as PropGridPreset | "custom")}
              options={[
                { value: "heavy", label: "Heavy duty, 1.0 x 1.0 m" },
                {
                  value: "standard",
                  label: `Standard, ${ruleNumber("prop_grid_m", PROP_GRID_PRESETS.standard)} x ${ruleNumber("prop_grid_m", PROP_GRID_PRESETS.standard)} m`,
                },
                { value: "light", label: "Light, 1.5 x 1.5 m" },
                { value: "custom", label: "Custom" },
              ]}
              hint="The load check tells you if the grid is too wide."
            />
            {gridPreset === "custom" ? (
              <NumberField
                label="Custom prop grid"
                unit={unitLabel}
                value={customGrid}
                onChange={setCustomGrid}
                placeholder="1.2"
              />
            ) : null}
            <SelectField
              label="Deck surface"
              value={surface}
              onChange={(v) => setSurface(v as DeckSurface)}
              options={(Object.keys(DECK_SURFACES) as DeckSurface[]).map(
                (k) => ({ value: k, label: DECK_SURFACES[k].label }),
              )}
            />
            <SelectField
              label="Bearers"
              value={bearer}
              onChange={(v) => setBearer(v as BearerType)}
              options={(Object.keys(BEARER_TYPES) as BearerType[]).map(
                (k) => ({ value: k, label: BEARER_TYPES[k].label }),
              )}
              hint={`Build-up under the deck: ${defaultBuildUpM(surface, bearer).toFixed(2)} m.`}
            />
            {DECK_SURFACES[surface].needs_joists ? (
              <NumberField
                label="Joist spacing"
                unit={unitLabel}
                value={joistSpacing}
                onChange={setJoistSpacing}
                placeholder="0.4 m default"
              />
            ) : null}
            <NumberField
              label="Cutting waste"
              unit="%"
              value={waste}
              onChange={setWaste}
              placeholder={`${DECK_SURFACES[surface].waste_percent}`}
            />
            <NumberField
              label="Prop working load (optional)"
              unit="kN"
              value={propSwl}
              onChange={setPropSwl}
              placeholder="From the capacity table"
              hint="Your supplier's safe working load at this height."
            />
          </div>

          <SectionLabel>Buy or rent</SectionLabel>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Pricing"
              value={pricingMode}
              onChange={(v) => setPricingMode(v as PricingMode)}
              options={(Object.keys(PRICING_LABELS) as PricingMode[]).map(
                (k) => ({ value: k, label: PRICING_LABELS[k] }),
              )}
              hint="Props, forkheads, steel panels, H20/steel bearers, push-pull props and clamps can be hired."
            />
            {isHire ? (
              <NumberField
                label="Days in place (curing period)"
                unit="days"
                value={hireDays}
                onChange={setHireDays}
                placeholder={`${defaultHireDays}`}
                min={1}
                hint="Until the engineer allows the props to be struck."
              />
            ) : null}
            <NumberField
              label="Bamboo prop spacing (comparison)"
              unit={unitLabel}
              value={bambooSpacing}
              onChange={setBambooSpacing}
              placeholder={`${DEFAULT_BAMBOO_SPACING_M}`}
            />
          </div>
        </>
      }
      notes={
        preview ? (
          <>
            <CalculatorSchematic
              kind="slab-props"
              spanLength={`${length} ${unitLabel}`}
              spanWidth={`${width} ${unitLabel}`}
              propGrid={`${propGrid.toFixed(2)} m`}
              propRows={preview.prop_rows}
              propColumns={preview.prop_columns}
              props={preview.props}
              thickness={
                thickness.trim() === ""
                  ? "not entered"
                  : `${thickness} ${unitLabel}`
              }
            />
            <p className="mt-3 text-xs text-muted-foreground">
              Props are counted at grid intersections: {preview.prop_rows} rows
              by {preview.prop_columns} columns = {preview.props} slab props.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Enter the slab length and width to see the prop layout drawn beside
            the takeoff.
          </p>
        )
      }
    />
  );
}
