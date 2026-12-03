import { slabPropFormworkCalculatorGuide } from "@/content/calculator-guides/slab-prop-formwork-calculator";
/**
 * Quick Slab Prop & Formwork Calculator.
 *
 * The page owns the inputs and the buyer's own price entries; the engine owns
 * every number. The plan drawn beside the inputs is produced from the same
 * geometry the takeoff prices, so the prop grid on the drawing is the prop grid
 * in the shopping list.
 */

import { useMemo, useState } from "react";
import {
  DEFAULT_JOIST_SPACING_M,
  DEFAULT_REUSE_CYCLES,
  DEFAULT_WASTE_PERCENT,
  calculateSlabFormworkAndProps,
  slabFormworkGeometry,
  type SlabFormworkInput,
} from "@/lib/estimation/slab-formwork-props-engine";
import type { SpecialtyResult } from "@/lib/estimation/specialty";
import {
  mergePriceOverrides,
  useSpecialtyPrices,
} from "@/components/calculators/useSpecialtyPrices";
import SpecialtyCalculatorShell from "@/components/calculators/SpecialtyCalculatorShell";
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

export default function SlabPropFormworkCalculator() {
  const { priceMap, ruleRows, bookSummary } = useSpecialtyPrices(
    "slab_formwork_props",
  );
  const [unit, setUnit] = useState<Unit>("meters");
  const [length, setLength] = useState("");
  const [width, setWidth] = useState("");
  const [thickness, setThickness] = useState("");
  const [propGrid, setPropGrid] = useState("");
  const [joistSpacing, setJoistSpacing] = useState("");
  const [waste, setWaste] = useState("");
  const [reuse, setReuse] = useState("");
  const [edges, setEdges] = useState<"yes" | "no">("yes");
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [result, setResult] = useState<SpecialtyResult | null>(null);

  const { resolve } = usePriceBook();
  const { market, marketCode } = useMarket();
  const priceCurrency = market?.currencyCode ?? "NGN";
  const bookRates = resolve(priceCurrency).rates;
  const prices = useMemo(
    () => mergePriceOverrides(applyPriceBook(priceMap, bookRates), overrides),
    [priceMap, overrides, bookRates],
  );

  // Defaults come from the admin rules table where a row exists, so a market
  // can retune the prop grid without a deploy; the printed default is the
  // fallback, never a second source of truth.
  const ruleNumber = (key: string, fallback: number): number => {
    const row = ruleRows.find((r) => r.rule_key === key);
    const value = Number(row?.rule_value?.value);
    return Number.isFinite(value) && value > 0 ? value : fallback;
  };

  const input: SlabFormworkInput = {
    length_m: unitToMeters(Number(length), unit),
    width_m: unitToMeters(Number(width), unit),
    thickness_m:
      thickness.trim() === "" ? 0 : unitToMeters(Number(thickness), unit),
    prop_grid_m:
      propGrid.trim() === ""
        ? ruleNumber("prop_grid_m", 1.2)
        : unitToMeters(Number(propGrid), unit),
    joist_spacing_m:
      joistSpacing.trim() === ""
        ? ruleNumber("joist_spacing_m", DEFAULT_JOIST_SPACING_M)
        : unitToMeters(Number(joistSpacing), unit),
    waste_percent:
      waste.trim() === ""
        ? ruleNumber("waste_percent", DEFAULT_WASTE_PERCENT)
        : Number(waste),
    reuse_cycles:
      reuse.trim() === ""
        ? ruleNumber("reuse_cycles", DEFAULT_REUSE_CYCLES)
        : Number(reuse),
    include_edge_formwork: edges === "yes",
    marketCode,
  };

  const preview = useMemo(() => {
    if (!(Number(length) > 0) || !(Number(width) > 0)) return null;
    const geometry = slabFormworkGeometry(input);
    return geometry.ok ? geometry.geometry : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    length,
    width,
    thickness,
    propGrid,
    joistSpacing,
    waste,
    reuse,
    edges,
    unit,
    ruleRows,
    marketCode,
  ]);

  const run = () => {
    const res = calculateSlabFormworkAndProps(input, prices);
    setResult(res);
    track("calculator_completed", {
      calculator: "slab_formwork_props",
      incomplete: res.incomplete,
      lines: res.lines.length,
    });
  };

  const resetInputs = () => {
    setLength("");
    setWidth("");
    setThickness("");
    setPropGrid("");
    setJoistSpacing("");
    setWaste("");
    setReuse("");
    setEdges("yes");
    setOverrides({});
    setResult(null);
  };

  const unitLabel = unitShortLabel(unit);

  return (
    <SpecialtyCalculatorShell
      guide={slabPropFormworkCalculatorGuide}
      onReset={resetInputs}
      methodology="slab-formwork-props"
      calculatorType="slab_formwork_props"
      routePath="/slab-prop-formwork-calculator"
      limitations={[
        "This is a material takeoff for one pour, not a propping design. Prop spacing, bearer sizes, prop capacity at the extended height and striking time are temporary works engineering decisions.",
        "Props are priced as purchase items. On most jobs they are hired, and the hire charge is a commercial quote rather than a material price.",
        "Concrete, reinforcement, pumps, release agents and labour are outside the list.",
      ]}
      result={result}
      onRun={run}
      priceOverrides={overrides}
      onPriceOverride={(slug, value) =>
        setOverrides((prev) => ({ ...prev, [slug]: value }))
      }
      bookSummary={bookSummary}
      quoteTitle="FRELUX Slab Props & Formwork Estimate"
      quoteFooter="Indicative material takeoff for one slab pour, not a propping or formwork design. Confirm prop spacing and striking times with a temporary works designer before you pour."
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
              Slab dimensions
            </p>
            <UnitToggle value={unit} onChange={setUnit} />
          </div>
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
              hint="Sets the edge formwork depth."
            />
            <SelectField
              label="Form the slab edges too?"
              value={edges}
              onChange={(v) => setEdges(v as "yes" | "no")}
              options={[
                { value: "yes", label: "Yes, form the edges" },
                { value: "no", label: "No, soffit only" },
              ]}
              hint="A visible slab edge needs a side form as deep as the slab."
            />
          </div>

          <p className="mt-6 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Propping and deck (blank uses the market default)
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <NumberField
              label="Prop grid both ways"
              unit={unitLabel}
              value={propGrid}
              onChange={setPropGrid}
              placeholder="1.2 m default"
              hint="Props stand at every intersection, including the slab edges."
            />
            <NumberField
              label="Joist spacing"
              unit={unitLabel}
              value={joistSpacing}
              onChange={setJoistSpacing}
              placeholder="0.4 m default"
              hint="400 mm suits an 18 mm ply deck."
            />
            <NumberField
              label="Cutting waste"
              unit="%"
              value={waste}
              onChange={setWaste}
              placeholder="7.5"
            />
            <NumberField
              label="Pours per sheet (reuse)"
              unit="pours"
              value={reuse}
              onChange={setReuse}
              placeholder="4"
              min={1}
              hint="Lowers the cost per pour, not the sheets you need now."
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
              propGrid={`${propGrid.trim() === "" ? `${ruleNumber("prop_grid_m", 1.2).toFixed(2)} m` : `${propGrid} ${unitLabel}`}`}
              propRows={preview.prop_rows}
              propColumns={preview.prop_columns}
              props={preview.props}
              thickness={
                thickness.trim() === ""
                  ? "not entered"
                  : `${thickness} ${unitLabel}`
              }
            />
            <div className="mt-4 rounded-lg border border-border bg-card p-3.5 text-xs">
              <div className="flex items-center justify-between font-semibold text-foreground">
                <span>Layout check</span>
                <span className="rounded bg-primary/10 px-2 py-0.5 font-medium text-primary">
                  {preview.props} props · {preview.sheets} sheets
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 text-muted-foreground sm:grid-cols-4">
                <div>
                  <span className="block font-medium text-foreground">
                    Soffit
                  </span>
                  <span>{preview.soffit_area_m2.toFixed(2)} m²</span>
                </div>
                <div>
                  <span className="block font-medium text-foreground">
                    Edges
                  </span>
                  <span>{preview.edge_area_m2.toFixed(2)} m²</span>
                </div>
                <div>
                  <span className="block font-medium text-foreground">
                    Bearers
                  </span>
                  <span>{preview.primary_bearer_lm.toFixed(1)} m</span>
                </div>
                <div>
                  <span className="block font-medium text-foreground">
                    Joists
                  </span>
                  <span>{preview.secondary_joist_lm.toFixed(1)} m</span>
                </div>
              </div>
              <p className="mt-2 text-muted-foreground">
                Props are counted at grid intersections: {preview.prop_rows}{" "}
                rows by {preview.prop_columns} columns.
              </p>
            </div>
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
