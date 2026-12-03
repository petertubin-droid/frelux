import { externalScaffoldingEstimatorGuide } from "@/content/calculator-guides/external-scaffolding-estimator";
/**
 * External Scaffolding Estimator (tube and fitting, or bamboo).
 *
 * The page owns the inputs and the buyer's price entries; the geometry and the
 * member counts come from the shared engineering scaffold engine, so the
 * elevation drawn beside the inputs is the elevation the takeoff prices.
 */

import { useMemo, useState } from "react";
import {
  DEFAULT_DECK_WIDTH_M,
  calculateExternalScaffold,
  externalScaffoldGeometry,
  type ExternalScaffoldInput,
  type ScaffoldSystem,
} from "@/lib/estimation/external-scaffold-engine";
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

export default function ExternalScaffoldingEstimator() {
  const { priceMap, ruleRows, bookSummary } =
    useSpecialtyPrices("external_scaffold");
  const [unit, setUnit] = useState<Unit>("meters");
  const [run, setRun] = useState("");
  const [height, setHeight] = useState("");
  const [system, setSystem] = useState<ScaffoldSystem>("tube");
  const [lift, setLift] = useState("");
  const [bay, setBay] = useState("");
  const [boardsPerBay, setBoardsPerBay] = useState("");
  const [tieSpacing, setTieSpacing] = useState("");
  const [deckWidth, setDeckWidth] = useState("");
  const [netting, setNetting] = useState<"yes" | "no">("no");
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

  const ruleNumber = (key: string, fallback: number): number => {
    const row = ruleRows.find((r) => r.rule_key === key);
    const value = Number(row?.rule_value?.value);
    return Number.isFinite(value) && value > 0 ? value : fallback;
  };

  const toM = (value: string, fallbackKey: string, fallback: number) =>
    value.trim() === ""
      ? ruleNumber(fallbackKey, fallback)
      : unitToMeters(Number(value), unit);

  const input: ExternalScaffoldInput = {
    run_length_m: unitToMeters(Number(run), unit),
    height_m: unitToMeters(Number(height), unit),
    system,
    lift_height_m: toM(lift, "lift_height_m", 2),
    bay_length_m: toM(bay, "bay_length_m", 2.4),
    boards_per_bay:
      boardsPerBay.trim() === ""
        ? ruleNumber("boards_per_bay", 4)
        : Number(boardsPerBay),
    tie_spacing_m: toM(tieSpacing, "tie_spacing_m", 4),
    deck_width_m: toM(deckWidth, "deck_width_m", DEFAULT_DECK_WIDTH_M),
    netting: netting === "yes",
    marketCode,
  };

  const preview = useMemo(() => {
    if (!(Number(run) > 0) || !(Number(height) > 0)) return null;
    const geometry = externalScaffoldGeometry(input);
    return geometry.ok ? geometry.geometry : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    run,
    height,
    system,
    lift,
    bay,
    boardsPerBay,
    tieSpacing,
    deckWidth,
    netting,
    unit,
    ruleRows,
    marketCode,
  ]);

  const runCalc = () => {
    const res = calculateExternalScaffold(input, prices);
    setResult(res);
    track("calculator_completed", {
      calculator: "external_scaffold",
      system,
      incomplete: res.incomplete,
      lines: res.lines.length,
    });
  };

  const resetInputs = () => {
    setRun("");
    setHeight("");
    setSystem("tube");
    setLift("");
    setBay("");
    setBoardsPerBay("");
    setTieSpacing("");
    setDeckWidth("");
    setNetting("no");
    setOverrides({});
    setResult(null);
  };

  const unitLabel = unitShortLabel(unit);

  return (
    <SpecialtyCalculatorShell
      guide={externalScaffoldingEstimatorGuide}
      onReset={resetInputs}
      methodology="external-scaffold"
      calculatorType="external_scaffold"
      routePath="/external-scaffolding-calculator"
      limitations={[
        "This is a material takeoff for one erection, not a scaffold design. Tie patterns, foundations, loading and stability are temporary works engineering decisions.",
        "Scaffold is normally hired. The weekly hire charge for the face area is a commercial quote and is not part of the material total.",
        "Erection and dismantling labour, sole boards, guardrails, toe boards and inspection are outside the list.",
      ]}
      result={result}
      onRun={runCalc}
      priceOverrides={overrides}
      onPriceOverride={(slug, value) =>
        setOverrides((prev) => ({ ...prev, [slug]: value }))
      }
      bookSummary={bookSummary}
      quoteTitle="FRELUX External Scaffolding Estimate"
      quoteFooter="Indicative material takeoff for one scaffold erection, not a scaffold design. Confirm ties, foundations and loading with a competent temporary works designer."
      crossLinks={[
        {
          label: "Exterior painting calculator",
          to: "/paint-calculator",
          description:
            "The paint for the elevation this scaffold gives you access to.",
        },
        {
          label: "Plaster & render calculator",
          to: "/plaster-render-calculator",
          description:
            "Render and plaster quantities for the same facade, storey by storey.",
        },
        {
          label: "Slab props & formwork",
          to: "/slab-prop-formwork-calculator",
          description:
            "The temporary works inside the building, propping the slabs you are working towards.",
        },
      ]}
      inputs={
        <>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Elevation to scaffold
            </p>
            <UnitToggle value={unit} onChange={setUnit} />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <NumberField
              label="Length of the face"
              help="element-length"
              unit={unitLabel}
              value={run}
              onChange={setRun}
              placeholder="30"
              hint="The run along the wall, not the building perimeter unless you are wrapping it."
              required
            />
            <NumberField
              label="Scaffold height"
              help="scaffold-height"
              unit={unitLabel}
              value={height}
              onChange={setHeight}
              placeholder="6"
              required
            />
            <SelectField
              label="Scaffold system"
              help="scaffold-system"
              value={system}
              onChange={(v) => setSystem(v as ScaffoldSystem)}
              options={[
                { value: "tube", label: "Steel tube and fitting" },
                { value: "bamboo", label: "Bamboo, lashed" },
              ]}
              hint="Bamboo uses the same frame geometry with poles, lashings and planks."
            />
            <SelectField
              label="Debris netting"
              value={netting}
              onChange={(v) => setNetting(v as "yes" | "no")}
              options={[
                { value: "no", label: "No netting" },
                { value: "yes", label: "Wrap the elevation" },
              ]}
              hint="Netting adds wind load: the tie pattern has to carry it."
            />
          </div>

          <p className="mt-6 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Frame spacings (blank uses the market default)
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <NumberField
              label="Bay length"
              help="scaffold-bay"
              unit={unitLabel}
              value={bay}
              onChange={setBay}
              placeholder="2.4 m default"
            />
            <NumberField
              label="Lift height"
              unit={unitLabel}
              value={lift}
              onChange={setLift}
              placeholder="2.0 m default"
            />
            <NumberField
              label="Boards per bay"
              unit="boards"
              value={boardsPerBay}
              onChange={setBoardsPerBay}
              placeholder="4"
              min={1}
            />
            <NumberField
              label="Tie spacing"
              unit={unitLabel}
              value={tieSpacing}
              onChange={setTieSpacing}
              placeholder="4.0 m default"
              hint="Horizontal and vertical grid for the wall ties."
            />
            <NumberField
              label="Deck width"
              unit={unitLabel}
              value={deckWidth}
              onChange={setDeckWidth}
              placeholder="1.05 m default"
              hint="What the transoms span, and how wide the platform is."
            />
          </div>
        </>
      }
      notes={
        preview ? (
          <>
            <CalculatorSchematic
              kind="scaffold-elevation"
              runLength={`${run} ${unitLabel}`}
              height={`${height} ${unitLabel}`}
              lifts={preview.lifts}
              bays={preview.bays}
              system={preview.system}
              deck={`${preview.deck_width_m} m deck`}
              ties={preview.ties}
            />
            <div className="mt-4 rounded-lg border border-border bg-card p-3.5 text-xs">
              <div className="flex items-center justify-between font-semibold text-foreground">
                <span>Frame check</span>
                <span className="rounded bg-primary/10 px-2 py-0.5 font-medium text-primary">
                  {preview.face_area_m2.toFixed(1)} m² face
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 text-muted-foreground sm:grid-cols-4">
                <div>
                  <span className="block font-medium text-foreground">
                    Standards
                  </span>
                  <span>{preview.standards}</span>
                </div>
                <div>
                  <span className="block font-medium text-foreground">
                    Ledgers
                  </span>
                  <span>{preview.ledgers}</span>
                </div>
                <div>
                  <span className="block font-medium text-foreground">
                    Transoms
                  </span>
                  <span>{preview.transoms}</span>
                </div>
                <div>
                  <span className="block font-medium text-foreground">
                    Boards
                  </span>
                  <span>{preview.boards}</span>
                </div>
              </div>
              <p className="mt-2 text-muted-foreground">
                {preview.lifts} lifts x {preview.bays} bays ·{" "}
                {preview.system === "bamboo"
                  ? `${preview.bamboo_poles} bamboo poles, ${preview.lashing_m.toFixed(0)} m of lashing`
                  : `${preview.tube_lm.toFixed(1)} m of tube, ${preview.couplers} couplers`}{" "}
                · {preview.ties} ties
              </p>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Enter the elevation length and height to see the scaffold drawn
            beside the takeoff.
          </p>
        )
      }
    />
  );
}
