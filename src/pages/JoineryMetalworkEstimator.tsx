import { useMemo, useState } from "react";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import AdSlot from "@/components/ui/AdSlot";
import UnitToggle from "@/components/measurement/UnitToggle";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import EstimateDisclaimer from "@/components/calculators/EstimateDisclaimer";
import StandaloneEstimateAccuracyFeedback from "@/components/calculators/StandaloneEstimateAccuracyFeedback";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import { useMarket } from "@/lib/international/market-context";
import { formatCurrency, unitLongLabel, unitToMeters } from "@/lib/utils";
import type { Unit } from "@/types";
import {
  calculateJoineryMetalwork,
  type JoineryResult,
} from "@/lib/estimation/joinery-metalwork-engine";

/**
 * Joinery, glass and metalwork estimator.
 *
 * Fabricated work is quoted, not listed, so the page asks for the runs and
 * openings and returns the quantities a fabricator prices against. Rates are
 * optional and entered by the visitor: with no rate the line stays a quantity,
 * and the page never invents a cabinet or balustrade price.
 */

interface Fields {
  baseRun: string;
  wallUnits: string;
  worktopRun: string;
  wardrobeRun: string;
  wardrobeHeight: string;
  railingRun: string;
  railingHeight: string;
  burglaryWidth: string;
  burglaryHeight: string;
  burglaryCount: string;
  securityDoors: string;
  windowWidth: string;
  windowHeight: string;
  windowCount: string;
}

interface RateFields {
  baseCabinet: string;
  wallUnit: string;
  worktopPerM: string;
  wardrobeDoor: string;
  railingPerM: string;
  burglaryPerM2: string;
  securityDoor: string;
  aluminiumWindowPerM2: string;
}

const initialFields = (): Fields => ({
  baseRun: "",
  wallUnits: "",
  worktopRun: "",
  wardrobeRun: "",
  wardrobeHeight: "",
  railingRun: "",
  railingHeight: "",
  burglaryWidth: "",
  burglaryHeight: "",
  burglaryCount: "",
  securityDoors: "",
  windowWidth: "",
  windowHeight: "",
  windowCount: "",
});

const initialRates = (): RateFields => ({
  baseCabinet: "",
  wallUnit: "",
  worktopPerM: "",
  wardrobeDoor: "",
  railingPerM: "",
  burglaryPerM2: "",
  securityDoor: "",
  aluminiumWindowPerM2: "",
});

const number = (value: string) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export default function JoineryMetalworkEstimator() {
  const { market } = useMarket();
  const currencySymbol = market?.currencySymbol ?? "₦";
  const [unit, setUnit] = useState<Unit>("feet");
  const [fields, setFields] = useState<Fields>(initialFields);
  const [rates, setRates] = useState<RateFields>(initialRates);
  const [result, setResult] = useState<JoineryResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isImperial = unit === "feet" || unit === "inches";

  const set = (key: keyof Fields) => (value: string) =>
    setFields((current) => ({ ...current, [key]: value }));
  const setRate = (key: keyof RateFields) => (value: string) =>
    setRates((current) => ({ ...current, [key]: value }));

  const hasMeasurement = Object.values(fields).some(
    (value) => Number(value) > 0,
  );

  const calculate = () => {
    setError(null);
    try {
      const burglaryOpenings =
        number(fields.burglaryWidth) > 0 && number(fields.burglaryHeight) > 0
          ? [
              {
                widthM: unitToMeters(number(fields.burglaryWidth), unit),
                heightM: unitToMeters(number(fields.burglaryHeight), unit),
                count: Math.max(
                  1,
                  Math.floor(number(fields.burglaryCount) || 1),
                ),
              },
            ]
          : [];
      const windowOpenings =
        number(fields.windowWidth) > 0 && number(fields.windowHeight) > 0
          ? [
              {
                widthM: unitToMeters(number(fields.windowWidth), unit),
                heightM: unitToMeters(number(fields.windowHeight), unit),
                count: Math.max(1, Math.floor(number(fields.windowCount) || 1)),
              },
            ]
          : [];

      setResult(
        calculateJoineryMetalwork({
          kitchenBaseRunM: unitToMeters(number(fields.baseRun), unit),
          kitchenWallUnitCount: number(fields.wallUnits),
          worktopRunM: unitToMeters(number(fields.worktopRun), unit),
          wardrobeRunM: unitToMeters(number(fields.wardrobeRun), unit),
          wardrobeHeightM: unitToMeters(number(fields.wardrobeHeight), unit),
          railingRunM: unitToMeters(number(fields.railingRun), unit),
          railingHeightM: unitToMeters(number(fields.railingHeight), unit),
          burglaryOpenings,
          securityDoorCount: number(fields.securityDoors),
          aluminiumWindowOpenings: windowOpenings,
          rates: {
            baseCabinet: number(rates.baseCabinet) || undefined,
            wallUnit: number(rates.wallUnit) || undefined,
            worktopPerM: number(rates.worktopPerM)
              ? isImperial
                ? number(rates.worktopPerM) / 0.3048
                : number(rates.worktopPerM)
              : undefined,
            wardrobeDoor: number(rates.wardrobeDoor) || undefined,
            railingPerM: number(rates.railingPerM)
              ? isImperial
                ? number(rates.railingPerM) / 0.3048
                : number(rates.railingPerM)
              : undefined,
            burglaryPerM2: number(rates.burglaryPerM2)
              ? isImperial
                ? number(rates.burglaryPerM2) / (0.3048 * 0.3048)
                : number(rates.burglaryPerM2)
              : undefined,
            securityDoor: number(rates.securityDoor) || undefined,
            aluminiumWindowPerM2: number(rates.aluminiumWindowPerM2)
              ? isImperial
                ? number(rates.aluminiumWindowPerM2) / (0.3048 * 0.3048)
                : number(rates.aluminiumWindowPerM2)
              : undefined,
          },
        }),
      );
    } catch (caught) {
      setResult(null);
      setError(
        caught instanceof Error ? caught.message : "Check the measurements.",
      );
    }
  };

  const reset = () => {
    setFields(initialFields());
    setRates(initialRates());
    setResult(null);
    setError(null);
  };

  const pricedLines = useMemo(
    () => result?.lines.filter((line) => line.amount !== null) ?? [],
    [result],
  );

  const formatLineQuantity = (quantity: number, lineUnit: string) => {
    if (isImperial) {
      if (lineUnit === "m") {
        return `${(quantity / 0.3048).toFixed(1)} ft (${quantity} m)`;
      }
      if (lineUnit === "m²") {
        return `${(quantity * 10.7639104).toFixed(2)} sq ft (${quantity} m²)`;
      }
    }
    return `${quantity} ${lineUnit}`;
  };

  const inputClass =
    "mt-1 h-11 w-full rounded-lg border border-border/70 bg-card px-3 text-sm";
  const labelClass = "block text-xs font-medium text-muted-foreground";

  return (
    <ToolShell route="/joinery-metalwork">
      <Container className="pb-12">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              Joinery, glass and metalwork estimator
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Cabinets, wardrobes, balustrades, burglary proof, security doors
              and aluminium windows, counted the way a fabricator quotes them.
              Enter your own rates to price the work.
            </p>
          </div>
          <UnitToggle value={unit} onChange={setUnit} />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <section aria-labelledby="inputs" className="space-y-5">
            <h2 id="inputs" className="text-lg font-bold text-foreground">
              What is being fabricated
            </h2>

            <div className="rounded-xl border border-border/70 p-4">
              <h3 className="text-sm font-semibold">Kitchen</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <label className={labelClass}>
                  Base run ({unitLongLabel(unit)})
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={fields.baseRun}
                    onChange={(event) => set("baseRun")(event.target.value)}
                  />
                </label>
                <label className={labelClass}>
                  Wall units (count)
                  <input
                    className={inputClass}
                    inputMode="numeric"
                    value={fields.wallUnits}
                    onChange={(event) => set("wallUnits")(event.target.value)}
                  />
                </label>
                <label className={labelClass}>
                  Worktop run ({unitLongLabel(unit)}, optional)
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={fields.worktopRun}
                    onChange={(event) => set("worktopRun")(event.target.value)}
                  />
                </label>
              </div>
            </div>

            <div className="rounded-xl border border-border/70 p-4">
              <h3 className="text-sm font-semibold">Wardrobe</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  Run ({unitLongLabel(unit)})
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={fields.wardrobeRun}
                    onChange={(event) => set("wardrobeRun")(event.target.value)}
                  />
                </label>
                <label className={labelClass}>
                  Height ({unitLongLabel(unit)})
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={fields.wardrobeHeight}
                    onChange={(event) =>
                      set("wardrobeHeight")(event.target.value)
                    }
                  />
                </label>
              </div>
            </div>

            <div className="rounded-xl border border-border/70 p-4">
              <h3 className="text-sm font-semibold">Balustrade or railing</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  Run ({unitLongLabel(unit)})
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={fields.railingRun}
                    onChange={(event) => set("railingRun")(event.target.value)}
                  />
                </label>
                <label className={labelClass}>
                  Height ({unitLongLabel(unit)})
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={fields.railingHeight}
                    onChange={(event) =>
                      set("railingHeight")(event.target.value)
                    }
                  />
                </label>
              </div>
            </div>

            <div className="rounded-xl border border-border/70 p-4">
              <h3 className="text-sm font-semibold">
                Burglary proof and security doors
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                <label className={labelClass}>
                  Opening width ({unitLongLabel(unit)})
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={fields.burglaryWidth}
                    onChange={(event) =>
                      set("burglaryWidth")(event.target.value)
                    }
                  />
                </label>
                <label className={labelClass}>
                  Opening height ({unitLongLabel(unit)})
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={fields.burglaryHeight}
                    onChange={(event) =>
                      set("burglaryHeight")(event.target.value)
                    }
                  />
                </label>
                <label className={labelClass}>
                  How many openings
                  <input
                    className={inputClass}
                    inputMode="numeric"
                    value={fields.burglaryCount}
                    onChange={(event) =>
                      set("burglaryCount")(event.target.value)
                    }
                  />
                </label>
                <label className={labelClass}>
                  Security doors (count)
                  <input
                    className={inputClass}
                    inputMode="numeric"
                    value={fields.securityDoors}
                    onChange={(event) =>
                      set("securityDoors")(event.target.value)
                    }
                  />
                </label>
              </div>
            </div>

            <div className="rounded-xl border border-border/70 p-4">
              <h3 className="text-sm font-semibold">Aluminium windows</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <label className={labelClass}>
                  Width ({unitLongLabel(unit)})
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={fields.windowWidth}
                    onChange={(event) => set("windowWidth")(event.target.value)}
                  />
                </label>
                <label className={labelClass}>
                  Height ({unitLongLabel(unit)})
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={fields.windowHeight}
                    onChange={(event) =>
                      set("windowHeight")(event.target.value)
                    }
                  />
                </label>
                <label className={labelClass}>
                  How many windows
                  <input
                    className={inputClass}
                    inputMode="numeric"
                    value={fields.windowCount}
                    onChange={(event) => set("windowCount")(event.target.value)}
                  />
                </label>
              </div>
            </div>

            <div className="rounded-xl border border-border/70 p-4">
              <h3 className="text-sm font-semibold">
                Your fabricator rates (optional)
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Fabricated work is quoted, not listed, so these come from your
                own quotes. Leave a rate blank and that line stays a quantity.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                <label className={labelClass}>
                  Per base cabinet
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={rates.baseCabinet}
                    onChange={(event) =>
                      setRate("baseCabinet")(event.target.value)
                    }
                  />
                </label>
                <label className={labelClass}>
                  Per wall unit
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={rates.wallUnit}
                    onChange={(event) =>
                      setRate("wallUnit")(event.target.value)
                    }
                  />
                </label>
                <label className={labelClass}>
                  Per {isImperial ? "ft" : "m"} of worktop
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={rates.worktopPerM}
                    onChange={(event) =>
                      setRate("worktopPerM")(event.target.value)
                    }
                  />
                </label>
                <label className={labelClass}>
                  Per wardrobe door
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={rates.wardrobeDoor}
                    onChange={(event) =>
                      setRate("wardrobeDoor")(event.target.value)
                    }
                  />
                </label>
                <label className={labelClass}>
                  Per {isImperial ? "ft" : "m"} of railing
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={rates.railingPerM}
                    onChange={(event) =>
                      setRate("railingPerM")(event.target.value)
                    }
                  />
                </label>
                <label className={labelClass}>
                  Per {isImperial ? "sq ft" : "m²"} burglary proof
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={rates.burglaryPerM2}
                    onChange={(event) =>
                      setRate("burglaryPerM2")(event.target.value)
                    }
                  />
                </label>
                <label className={labelClass}>
                  Per security door
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={rates.securityDoor}
                    onChange={(event) =>
                      setRate("securityDoor")(event.target.value)
                    }
                  />
                </label>
                <label className={labelClass}>
                  Per {isImperial ? "sq ft" : "m²"} window
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={rates.aluminiumWindowPerM2}
                    onChange={(event) =>
                      setRate("aluminiumWindowPerM2")(event.target.value)
                    }
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={calculate}
                className="inline-flex min-h-11 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground"
              >
                Calculate quantities
              </button>
              <CalculatorResetButton onReset={reset} />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </section>

          <section aria-labelledby="results" className="space-y-4">
            <h2 id="results" className="text-lg font-bold text-foreground">
              Fabricator quantities
            </h2>
            {!result && (
              <p className="rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">
                {hasMeasurement
                  ? "Press calculate to see the quantities."
                  : "Enter a run, an opening or a count to begin."}
              </p>
            )}
            {result && result.lines.length === 0 && (
              <p className="rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">
                Nothing measured yet, so there is nothing to quote.
              </p>
            )}
            {result && result.lines.length > 0 && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ShareEstimateButton
                    showPdf
                    estimate={{
                      kind: "Joinery and metalwork quantities",
                      summaryLines: [
                        {
                          label: "Lines",
                          value: String(result.lines.length),
                        },
                        {
                          label: "Priced",
                          value: String(result.pricedLines),
                        },
                      ],
                      lineItems: result.lines.map((line) => ({
                        description: line.label,
                        quantity: `${line.quantity} ${line.unit}`,
                        amount:
                          line.amount === null
                            ? undefined
                            : formatCurrency(line.amount, currencySymbol),
                      })),
                      totals: [
                        {
                          label: "Priced total",
                          value:
                            result.total === null
                              ? "No rates entered"
                              : formatCurrency(result.total, currencySymbol),
                          emphasized: true,
                        },
                      ],
                      notes: [
                        "Quantities counted at trade modules. Member sizes, glass thickness and ratings are the fabricator's decision.",
                      ],
                      link: "/joinery-metalwork",
                    }}
                  />
                </div>
                <div className="space-y-2">
                  {result.lines.map((line) => (
                    <div
                      key={line.key}
                      className="rounded-xl border border-border/70 p-3"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <b className="text-sm">{line.label}</b>
                        <span className="text-sm font-semibold">
                          {formatLineQuantity(line.quantity, line.unit)}
                          {line.amount !== null
                            ? ` · ${formatCurrency(line.amount, currencySymbol)}`
                            : ""}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {line.detail}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl bg-primary/5 p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold">Priced total</span>
                    <span className="text-xl font-bold">
                      {result.total === null
                        ? "No rates entered"
                        : formatCurrency(result.total, currencySymbol)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {result.pricedLines} of {result.lines.length} lines carry a
                    rate. The rest are quantities for your fabricator to quote.
                  </p>
                </div>
                {pricedLines.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Priced lines:{" "}
                    {pricedLines.map((line) => line.label).join(", ")}.
                  </p>
                )}
                <HowCalculatedSection
                  methodologyText="Cabinets and wardrobe doors are counted at the 600 mm module the trade uses, so a run is divided by 600 mm and rounded up. Wardrobes are divided into 1.2 m bays with one rail per bay and two faces of carcass board at the height you enter. Balustrade posts are counted at the 1.8 m maximum spacing plus one at the end, with infill bars at 110 mm centres, which is the gap limit for a balustrade. Burglary proof is counted with vertical bars at 100 mm and horizontals at 300 mm, per opening and repeated by the count. Aluminium windows are counted and measured as width times height times the count. A line is priced only when you enter a rate for it."
                  assumptions={result.assumptions.map((text, index) => ({
                    label: `Rule ${index + 1}`,
                    value: text,
                  }))}
                />
                <EstimateDisclaimer />
                <StandaloneEstimateAccuracyFeedback />
              </>
            )}
          </section>
        </div>
        <div className="mt-8">
          <AdSlot slotKey="calculator_mid" />
        </div>
      </Container>
    </ToolShell>
  );
}
