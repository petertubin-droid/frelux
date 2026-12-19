import CalculatorGuideBlock from "@/components/calculators/CalculatorGuideBlock";
import { windowBlindsEstimatorGuide } from "@/content/calculator-guides/window-blinds-estimator";
// =========================================================
// WINDOW BLIND ESTIMATOR (/window-blind-calculator)
//
// A job is a schedule of openings, not one window, so the page collects the
// whole list: label, type, size, count and whether it is motorised. The
// deterministic engine prices each row (rate, then the market minimum, then the
// type's waste allowance), applies the grade, adds extras and fitting, and the
// page shows the schedule, the blended rate and every assumption beside it.
//
// Nigeria carries verified rates. Every other market is asked for its own rate
// rather than being handed a Lagos price, extras are priced only when the owner
// supplies the figure, and tax is never assumed.
// =========================================================

import { methodologyText } from "@/lib/calculatorMethodology";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Blinds, Info, Plus, Ruler, Trash2, Wrench } from "lucide-react";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import { formatCurrency } from "@/lib/utils";
import {
  BLIND_EXTRAS,
  BLIND_GRADES,
  BLIND_MARKETS,
  BLIND_TYPES,
  type BlindExtraKey,
  type BlindGradeKey,
  type BlindTypeKey,
} from "@/config/window-blinds";
import {
  calculateBlindProject,
  type BlindOpening,
  type LengthUnit,
} from "@/lib/estimation/window-blinds-engine";
import AdSlot from "@/components/ui/AdSlot";
import { NumericInput } from "@/components/ui/NumericInput";

const labelClass = "text-sm font-medium text-foreground";
const fieldClass =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary";

const SAMPLE_SIZES = [
  { label: "3 x 4 ft", width: 3, height: 4 },
  { label: "4 x 4 ft", width: 4, height: 4 },
  { label: "5 x 4 ft", width: 5, height: 4 },
  { label: "6 x 4 ft", width: 6, height: 4 },
  { label: "Door 3 x 7 ft", width: 3, height: 7 },
];

/**
 * Whole-home starting points. Most people arrive knowing their house, not their
 * window schedule, so these fill the openings list with ordinary Nigerian room
 * sizes and let them correct the few numbers that differ. Sized in feet; the
 * setter converts when the page is measuring in metres.
 */
const HOME_PRESETS: {
  key: string;
  label: string;
  note: string;
  rooms: {
    label: string;
    typeKey: BlindTypeKey;
    width: number;
    height: number;
  }[];
}[] = [
  {
    key: "flat-3",
    label: "3-bedroom flat",
    note: "8 openings",
    rooms: [
      { label: "Living room, main", typeKey: "day-night", width: 6, height: 4 },
      { label: "Living room, side", typeKey: "day-night", width: 4, height: 4 },
      { label: "Dining", typeKey: "day-night", width: 4, height: 4 },
      { label: "Bedroom 1", typeKey: "roller", width: 4, height: 4 },
      { label: "Bedroom 2", typeKey: "roller", width: 4, height: 4 },
      { label: "Bedroom 3", typeKey: "roller", width: 3, height: 4 },
      { label: "Kitchen", typeKey: "roller", width: 3, height: 3 },
      { label: "Bathroom", typeKey: "roller", width: 2, height: 3 },
    ],
  },
  {
    key: "duplex-4",
    label: "4-bedroom duplex",
    note: "11 openings",
    rooms: [
      { label: "Living room, main", typeKey: "day-night", width: 6, height: 5 },
      { label: "Living room, side", typeKey: "day-night", width: 5, height: 4 },
      { label: "Dining", typeKey: "day-night", width: 5, height: 4 },
      { label: "Kitchen", typeKey: "roller", width: 4, height: 3 },
      { label: "Bedroom 1", typeKey: "roller", width: 5, height: 4 },
      { label: "Bedroom 2", typeKey: "roller", width: 4, height: 4 },
      { label: "Bedroom 3", typeKey: "roller", width: 4, height: 4 },
      { label: "Bedroom 4", typeKey: "roller", width: 4, height: 4 },
      { label: "Study", typeKey: "roller", width: 4, height: 4 },
      { label: "Bathroom 1", typeKey: "roller", width: 2, height: 3 },
      { label: "Bathroom 2", typeKey: "roller", width: 2, height: 3 },
    ],
  },
  {
    key: "single-room",
    label: "Single room",
    note: "2 openings",
    rooms: [
      { label: "Room, main", typeKey: "day-night", width: 4, height: 4 },
      { label: "Room, side", typeKey: "roller", width: 3, height: 3 },
    ],
  },
  {
    key: "shop",
    label: "Shop front",
    note: "2 openings",
    rooms: [
      { label: "Shop front", typeKey: "roller", width: 8, height: 7 },
      { label: "Back door", typeKey: "roller", width: 3, height: 7 },
    ],
  },
];

let rowSeq = 0;
const nextId = () => `row-${++rowSeq}`;

const newOpening = (over: Partial<BlindOpening> = {}): BlindOpening => ({
  id: nextId(),
  label: "",
  typeKey: "day-night",
  width: 4,
  height: 4,
  quantity: 1,
  motorised: false,
  ...over,
});

export default function WindowBlindsEstimator() {
  const resetInputs = () => {
    // Back to the page as it opened: Nigeria in feet, nothing typed. Leaving
    // the market or a typed extra behind meant a "reset" page could still be
    // pricing in another market or carrying a quoted motor price.
    setMarket("NG");
    setExtras({});
    setUnit("ft");
    setGrade("standard");
    setInstall(true);
    setOpenings([
      newOpening({ label: "Living room", typeKey: "day-night" }),
      newOpening({ label: "Bedroom", typeKey: "roller", width: 3 }),
    ]);
    setActiveRow(null);
    setManualRate("");
    setManualMinimum("");
    setTaxRate("");
  };

  const [market, setMarket] = useState("NG");
  const [unit, setUnit] = useState<LengthUnit>("ft");
  const [grade, setGrade] = useState<BlindGradeKey>("standard");
  const [install, setInstall] = useState(true);
  const [openings, setOpenings] = useState<BlindOpening[]>([
    newOpening({ label: "Living room", typeKey: "day-night" }),
    newOpening({ label: "Bedroom", typeKey: "roller", width: 3 }),
  ]);
  const [activeRow, setActiveRow] = useState<string | null>(null);
  const [manualRate, setManualRate] = useState("");
  const [manualMinimum, setManualMinimum] = useState("");
  const [taxRate, setTaxRate] = useState("");
  const [extras, setExtras] = useState<Partial<Record<BlindExtraKey, string>>>(
    {},
  );

  const marketOption =
    BLIND_MARKETS.find((m) => m.code === market) ?? BLIND_MARKETS[0];

  const result = useMemo(() => {
    const extrasNumbers: Partial<Record<BlindExtraKey, number>> = {};
    for (const extra of BLIND_EXTRAS) {
      const raw = Number(extras[extra.key]);
      if (raw > 0) extrasNumbers[extra.key] = raw;
    }
    return calculateBlindProject({
      market,
      unit,
      grade,
      openings,
      install,
      extras: extrasNumbers,
      manualPerM2: Number(manualRate) || undefined,
      manualMinimumPerWindow: Number(manualMinimum) || undefined,
      taxRatePct: Number(taxRate) || undefined,
    });
  }, [
    market,
    unit,
    grade,
    openings,
    install,
    extras,
    manualRate,
    manualMinimum,
    taxRate,
  ]);

  const money = (value: number | null) =>
    value === null
      ? "Needs a price"
      : formatCurrency(
          value,
          result.currencySymbol ?? marketOption.currencySymbol,
        );

  const patch = (id: string, changes: Partial<BlindOpening>) =>
    setOpenings((rows) =>
      rows.map((row) => (row.id === id ? { ...row, ...changes } : row)),
    );

  const switchMarket = (code: string) => {
    setMarket(code);
    const next = BLIND_MARKETS.find((m) => m.code === code);
    if (next && next.defaultUnit !== unit) {
      const factor = next.defaultUnit === "m" ? 0.3048 : 1 / 0.3048;
      setUnit(next.defaultUnit);
      setOpenings((rows) =>
        rows.map((row) => ({
          ...row,
          width: Math.round(row.width * factor * 100) / 100,
          height: Math.round(row.height * factor * 100) / 100,
        })),
      );
    }
  };

  const switchUnit = (next: LengthUnit) => {
    if (next === unit) return;
    const factor = next === "m" ? 0.3048 : 1 / 0.3048;
    setUnit(next);
    setOpenings((rows) =>
      rows.map((row) => ({
        ...row,
        width: Math.round(row.width * factor * 100) / 100,
        height: Math.round(row.height * factor * 100) / 100,
      })),
    );
  };

  const applySample = (sample: { width: number; height: number }) => {
    const target = activeRow ?? openings[openings.length - 1]?.id;
    if (!target) return;
    const factor = unit === "m" ? 0.3048 : 1;
    patch(target, {
      width: Math.round(sample.width * factor * 100) / 100,
      height: Math.round(sample.height * factor * 100) / 100,
    });
  };

  /** Replace the schedule with a typical home, converted to the current unit. */
  const applyHomePreset = (preset: (typeof HOME_PRESETS)[number]) => {
    const factor = unit === "m" ? 0.3048 : 1;
    const round = (n: number) => Math.round(n * factor * 100) / 100;
    setOpenings(
      preset.rooms.map((room) =>
        newOpening({
          label: room.label,
          typeKey: room.typeKey,
          width: round(room.width),
          height: round(room.height),
        }),
      ),
    );
    setActiveRow(null);
  };

  /**
   * One sentence in plain words, above the line items. The figures below stay
   * exactly as the engine computed them; this only says what they mean.
   */
  const windowCount = result.geometry.windowCount;
  const jobTotal = result.totals.totalInclTax ?? result.totals.total;
  const plainSummary = (() => {
    const noun = windowCount === 1 ? "window" : "windows";
    const head = `You are covering ${windowCount} ${noun}, about ${result.geometry.totalChargeableAreaM2} m2 of blind.`;
    if (jobTotal === null) {
      return `${head} Add a local rate below to turn this into a price.`;
    }
    return windowCount > 0
      ? `${head} That is roughly ${money(jobTotal / windowCount)} per window at the rates you entered.`
      : head;
  })();

  const downloadCsv = () => {
    const header = [
      "Opening",
      "Type",
      "Width m",
      "Height m",
      "Area m2",
      "Charged m2",
      "Windows",
      "Rate per m2",
      "Minimum",
      "Per window",
      "Blinds",
      "Extras",
      "Panels",
      "Panel width m",
    ];
    const rows = result.rows.map((row) => [
      row.label,
      row.typeLabel,
      String(row.widthM),
      String(row.heightM),
      String(row.areaM2),
      String(row.chargeableAreaM2),
      String(row.quantity),
      row.ratePerM2 === null ? "manual" : String(row.ratePerM2),
      row.minimumPerWindow === null ? "none" : String(row.minimumPerWindow),
      row.perWindow === null ? "manual" : String(row.perWindow),
      row.blindsTotal === null ? "manual" : String(row.blindsTotal),
      row.extrasTotal === null ? "manual" : String(row.extrasTotal),
      String(row.panels),
      String(row.panelWidthM),
    ]);
    const summary = [
      [],
      ["Windows", String(result.geometry.windowCount)],
      ["Charged area m2", String(result.geometry.totalChargeableAreaM2)],
      [
        "Blended rate per m2",
        result.geometry.blendedRatePerM2 === null
          ? "manual"
          : String(result.geometry.blendedRatePerM2),
      ],
      [
        "Blinds",
        result.totals.blinds === null ? "manual" : String(result.totals.blinds),
      ],
      [
        "Extras",
        result.totals.extras === null ? "manual" : String(result.totals.extras),
      ],
      [
        "Fitting",
        result.totals.installation === null
          ? "not priced"
          : String(result.totals.installation),
      ],
      [
        "Total before tax",
        result.totals.total === null ? "manual" : String(result.totals.total),
      ],
      [
        "Tax percent",
        result.taxRatePct === null ? "not applied" : String(result.taxRatePct),
      ],
      [
        "Tax",
        result.totals.tax === null ? "manual" : String(result.totals.tax),
      ],
      [
        "Total including tax",
        result.totals.totalInclTax === null
          ? "manual"
          : String(result.totals.totalInclTax),
      ],
      [],
      ["Assumption"],
      ...result.assumptions.map((a) => [a]),
    ];
    const csv = [header, ...rows, ...summary]
      .map((row) => row.map((cell) => `"${cell}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "frelux-window-blind-schedule.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ToolShell route="/window-blind-calculator">
      <div className="bg-background">
        <Container className="py-8 md:py-12">
          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
            <section className="space-y-6">
              <div className="rounded-xl border border-border bg-card p-4 md:p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className={labelClass} htmlFor="blind-market">
                      Market
                    </label>
                    <select
                      id="blind-market"
                      className={fieldClass}
                      value={market}
                      onChange={(e) => switchMarket(e.target.value)}
                    >
                      {BLIND_MARKETS.map((m) => (
                        <option key={m.code} value={m.code}>
                          {m.name}
                          {m.priced ? "" : " (rate needed)"}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <span className={labelClass}>Measure in</span>
                    <div className="flex gap-2">
                      {(["ft", "m"] as LengthUnit[]).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => switchUnit(u)}
                          className={
                            unit === u
                              ? "flex-1 rounded-xl bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
                              : "flex-1 rounded-xl border border-border px-3 py-2 text-sm"
                          }
                        >
                          {u === "ft" ? "Feet" : "Metres"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className={labelClass}>Grade</span>
                    <div className="flex gap-2">
                      {BLIND_GRADES.map((g) => (
                        <button
                          key={g.key}
                          type="button"
                          onClick={() => setGrade(g.key)}
                          title={g.note}
                          className={
                            grade === g.key
                              ? "flex-1 rounded-xl bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
                              : "flex-1 rounded-xl border border-border px-3 py-2 text-sm"
                          }
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex items-center gap-2 self-end pb-2 text-sm">
                    <input
                      type="checkbox"
                      checked={install}
                      onChange={(e) => setInstall(e.target.checked)}
                    />
                    Include fitting
                  </label>
                </div>

                <div className="mt-4">
                  <p className="text-xs text-muted-foreground">
                    Quick sizes, applied to the opening you last edited
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {SAMPLE_SIZES.map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        onClick={() => applySample(sample)}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card p-4 md:p-5">
                <h2 className="text-sm font-medium text-foreground">
                  Start with a typical home
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Tap the closest match. It replaces the openings below with a
                  full schedule, then you change only the windows that differ.
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {HOME_PRESETS.map((preset) => (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => applyHomePreset(preset)}
                      className="rounded-xl border border-border px-3 py-2 text-left hover:bg-muted"
                    >
                      <span className="block text-sm font-medium text-foreground">
                        {preset.label}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {preset.note}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card p-4 md:p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Blinds className="h-4 w-4 text-primary" />
                    <h2 className="text-sm font-medium text-foreground">
                      Openings
                    </h2>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {result.geometry.windowCount} window
                    {result.geometry.windowCount === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="mt-3 space-y-3">
                  {openings.map((row) => (
                    <div
                      key={row.id}
                      onFocus={() => setActiveRow(row.id)}
                      className="rounded-xl border border-border p-3"
                    >
                      <div className="grid gap-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]">
                        <input
                          aria-label="Opening name"
                          placeholder="Living room"
                          className={fieldClass}
                          value={row.label}
                          onChange={(e) =>
                            patch(row.id, { label: e.target.value })
                          }
                        />
                        <select
                          aria-label="Blind type"
                          className={fieldClass}
                          value={row.typeKey}
                          onChange={(e) =>
                            patch(row.id, {
                              typeKey: e.target.value as BlindTypeKey,
                            })
                          }
                        >
                          {BLIND_TYPES.map((type) => (
                            <option key={type.key} value={type.key}>
                              {type.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          aria-label={`Remove ${row.label || "opening"}`}
                          onClick={() =>
                            setOpenings((rows) =>
                              rows.filter((r) => r.id !== row.id),
                            )
                          }
                          className="justify-self-end rounded-lg border border-border p-2 text-muted-foreground hover:bg-muted"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <label className="space-y-1 text-xs">
                          <span className="text-muted-foreground">
                            Width ({unit})
                          </span>
                          <NumericInput
                            value={row.width}
                            inputMode="decimal"
                            onValueChange={(n) =>
                              patch(row.id, {
                                width: n,
                              })
                            }
                            className={fieldClass}
                          />
                        </label>
                        <label className="space-y-1 text-xs">
                          <span className="text-muted-foreground">
                            Drop ({unit})
                          </span>
                          <NumericInput
                            value={row.height}
                            inputMode="decimal"
                            onValueChange={(n) =>
                              patch(row.id, {
                                height: n,
                              })
                            }
                            className={fieldClass}
                          />
                        </label>
                        <label className="space-y-1 text-xs">
                          <span className="text-muted-foreground">
                            How many
                          </span>
                          <NumericInput
                            aria-label="How many"
                            className={fieldClass}
                            inputMode="numeric"
                            min={1}
                            step={1}
                            value={row.quantity}
                            onValueChange={(n) =>
                              patch(row.id, {
                                quantity: Math.max(1, Math.round(n) || 1),
                              })
                            }
                          />
                        </label>
                        <div className="flex flex-wrap items-end gap-3 pb-2 text-xs">
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={Boolean(row.motorised)}
                              onChange={(e) =>
                                patch(row.id, { motorised: e.target.checked })
                              }
                            />
                            Motorised
                          </label>
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={Boolean(row.cassette)}
                              onChange={(e) =>
                                patch(row.id, { cassette: e.target.checked })
                              }
                            />
                            Cassette
                          </label>
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={Boolean(row.removeOld)}
                              onChange={(e) =>
                                patch(row.id, { removeOld: e.target.checked })
                              }
                            />
                            Remove old
                          </label>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setOpenings((rows) => [...rows, newOpening({ label: "" })])
                  }
                  className="mt-3 inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted"
                >
                  <Plus className="h-4 w-4" /> Add opening
                </button>
              </div>

              <div className="rounded-xl border border-border bg-card p-4 md:p-5">
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-primary" />
                  <h2 className="text-sm font-medium text-foreground">
                    Extras, priced by you
                  </h2>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  A motor, a cassette headrail and taking down old blinds vary
                  too much by supplier for a made up figure. Enter what you were
                  quoted and the estimator adds it.
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="space-y-1 text-xs">
                    <span className="text-muted-foreground">
                      Tax percent (optional)
                    </span>
                    <input
                      className={fieldClass}
                      inputMode="decimal"
                      placeholder="VAT or sales tax"
                      value={taxRate}
                      onChange={(e) => setTaxRate(e.target.value)}
                    />
                  </label>
                  {BLIND_EXTRAS.map((extra) => (
                    <label key={extra.key} className="space-y-1 text-xs">
                      <span className="text-muted-foreground">
                        {extra.label} ({marketOption.currencySymbol})
                      </span>
                      <input
                        className={fieldClass}
                        inputMode="decimal"
                        placeholder={extra.detail}
                        value={extras[extra.key] ?? ""}
                        onChange={(e) =>
                          setExtras((current) => ({
                            ...current,
                            [extra.key]: e.target.value,
                          }))
                        }
                      />
                    </label>
                  ))}
                </div>
              </div>

              {result.missing.length > 0 && (
                <div className="rounded-xl border border-dashed border-border bg-card p-4 md:p-5">
                  <h2 className="text-sm font-medium text-foreground">
                    This needs a local rate
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {marketOption.priced
                      ? "One of these openings has no verified local rate yet. Enter the rate a shop quoted."
                      : `There is no verified blind price book for ${marketOption.name}. Enter what a local shop quoted and the estimator does the rest.`}
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-xs">
                      <span className="text-muted-foreground">
                        Rate per m2 ({marketOption.currencySymbol})
                      </span>
                      <input
                        className={fieldClass}
                        inputMode="decimal"
                        value={manualRate}
                        onChange={(e) => setManualRate(e.target.value)}
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="text-muted-foreground">
                        Minimum per window (optional)
                      </span>
                      <input
                        className={fieldClass}
                        inputMode="decimal"
                        value={manualMinimum}
                        onChange={(e) => setManualMinimum(e.target.value)}
                      />
                    </label>
                  </div>
                </div>
              )}
            </section>

            <aside className="space-y-4">
              <div className="rounded-xl border border-border bg-card p-4 md:p-5">
                <h2 className="text-sm font-medium text-foreground">
                  Job estimate
                </h2>
                <p className="mt-1 text-sm text-foreground" aria-live="polite">
                  {plainSummary}
                </p>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Charged area</dt>
                    <dd>{result.geometry.totalChargeableAreaM2} m2</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Blended rate</dt>
                    <dd>
                      {result.geometry.blendedRatePerM2 === null
                        ? "manual"
                        : formatCurrency(
                            result.geometry.blendedRatePerM2,
                            result.currencySymbol ??
                              marketOption.currencySymbol,
                          )}
                      <span className="text-muted-foreground"> /m2</span>
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Blinds</dt>
                    <dd>{money(result.totals.blinds)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Extras</dt>
                    <dd>{money(result.totals.extras)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="flex items-center gap-1 text-muted-foreground">
                      <Wrench className="h-3.5 w-3.5" /> Fitting
                    </dt>
                    <dd>{money(result.totals.installation)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 border-t border-border pt-2">
                    <dt className="font-medium">Total before tax</dt>
                    <dd className="text-lg font-semibold">
                      {money(result.totals.total)}
                    </dd>
                  </div>
                  {result.taxRatePct !== null && (
                    <>
                      <div
                        className="flex items-baseline justify-between gap-3"
                        data-testid="tax-line"
                      >
                        <dt className="text-muted-foreground">
                          Tax at {result.taxRatePct} percent
                        </dt>
                        <dd>{money(result.totals.tax)}</dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-3">
                        <dt className="font-medium">Total including tax</dt>
                        <dd className="text-lg font-semibold">
                          {money(result.totals.totalInclTax)}
                        </dd>
                      </div>
                    </>
                  )}
                </dl>
                <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                  <Ruler className="h-3.5 w-3.5" />
                  {result.taxRatePct === null
                    ? "Tax is not applied until you enter a rate"
                    : "Tax is the rate you entered, not a local assumption"}
                </p>
                <div className="mt-4">
                  <CalculatorResetButton
                    onReset={resetInputs}
                    className="mb-4"
                  />
                  <HowCalculatedSection
                    methodologyText={methodologyText("window-blinds")}
                  />
                  <ShareEstimateButton
                    showPdf
                    estimate={{
                      kind: "Window Blinds Estimate",
                      summaryLines: [
                        {
                          label: "Windows",
                          value: String(result.geometry.windowCount),
                        },
                        {
                          label: "Blinds",
                          value:
                            result.totals.blinds === null
                              ? "manual"
                              : money(result.totals.blinds),
                        },
                        {
                          label: "Extras",
                          value:
                            result.totals.extras === null
                              ? "manual"
                              : money(result.totals.extras),
                        },
                        {
                          label: "Fitting",
                          value:
                            result.totals.installation === null
                              ? "manual"
                              : money(result.totals.installation),
                        },
                      ],
                      lineItems: result.rows.map((row) => ({
                        description: row.label,
                        quantity: `${row.quantity} × ${row.typeLabel}${row.cassette ? " with cassette" : ""}`,
                        amount:
                          row.blindsTotal === null
                            ? null
                            : money(row.blindsTotal),
                      })),
                      totals: [
                        {
                          label: "Subtotal",
                          value:
                            result.totals.total === null
                              ? "manual"
                              : money(result.totals.total),
                        },
                        ...(result.totals.tax !== null
                          ? [
                              {
                                label: "Tax",
                                value: money(result.totals.tax),
                              },
                            ]
                          : []),
                        ...(jobTotal !== null
                          ? [
                              {
                                label: "Total",
                                value: money(jobTotal),
                                emphasized: true,
                              },
                            ]
                          : []),
                      ],
                      link: "/window-blind-calculator",
                    }}
                    compact
                  />
                </div>
                <button
                  type="button"
                  onClick={downloadCsv}
                  className="mt-4 w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"
                >
                  Download schedule (CSV)
                </button>
              </div>

              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <h2 className="border-b border-border p-4 text-sm font-medium text-foreground">
                  Schedule
                </h2>
                <div className="divide-y divide-border">
                  {result.rows.map((row) => (
                    <div
                      key={row.id}
                      className="flex items-start justify-between gap-3 p-3 text-sm"
                    >
                      <div>
                        <div className="font-medium text-foreground">
                          {row.label || row.typeLabel}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {row.typeLabel} · {row.widthM} x {row.heightM} m ·{" "}
                          {row.quantity} off
                          {row.panels > 1
                            ? ` · ${row.panels} panels of ${row.panelWidthM} m`
                            : ""}
                          {row.motorised ? " · motorised" : ""}
                          {row.cassette ? " · cassette" : ""}
                          {row.removeOld ? " · removal" : ""}
                        </div>
                      </div>
                      <div className="text-right">
                        <div>
                          {row.blindsTotal === null
                            ? "manual"
                            : money(row.blindsTotal)}
                        </div>
                        {row.extrasTotal ? (
                          <div className="text-xs text-muted-foreground">
                            + {money(row.extrasTotal)} extras
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card p-4 md:p-5">
                <h2 className="text-sm font-medium text-foreground">
                  How this was worked out
                </h2>
                <ul className="mt-2 space-y-2 text-xs text-muted-foreground">
                  {result.assumptions.map((assumption) => (
                    <li key={assumption} className="flex gap-2">
                      <span
                        aria-hidden
                        className="mt-1 h-1 w-1 shrink-0 rounded-full bg-muted-foreground"
                      />
                      <span>{assumption}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
                  Source: {result.provenance.source}
                </p>
              </div>

              <p className="flex items-start gap-2 rounded-xl border border-border bg-card p-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Sizes are the finished opening. Blinds need 10 to 20 mm
                clearance inside a reveal, which the waste allowance already
                covers.
              </p>
            </aside>
          </div>

          <section aria-labelledby="blind-steps" className="mt-10 space-y-4">
            <h2
              id="blind-steps"
              className="text-lg font-semibold text-foreground"
            >
              How this estimate is built
            </h2>
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  n: "1",
                  title: "Measure the opening",
                  body: "Width across the reveal and the drop from head to sill, in feet or metres. Both are converted to metres before any rate is applied.",
                },
                {
                  n: "2",
                  title: "Charge the area",
                  body: "The measured area is multiplied by the waste allowance for that blind type, because folded fabric is cut with more spare than a rigid slat.",
                },
                {
                  n: "3",
                  title: "Apply rate and minimum",
                  body: "The area is priced at the market rate, then lifted to the minimum charge per window whenever the opening prices below it.",
                },
                {
                  n: "4",
                  title: "Scale and finish",
                  body: "Count, grade, extras and fitting are added, giving a price per window and a total for the schedule before tax.",
                },
              ].map((step) => (
                <li
                  key={step.n}
                  className="rounded-xl border border-border bg-card p-4"
                >
                  <span className="text-xs font-medium text-muted-foreground">
                    Step {step.n}
                  </span>
                  <h3 className="mt-1 text-sm font-medium text-foreground">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="blind-types" className="mt-10 space-y-4">
            <h2
              id="blind-types"
              className="text-lg font-semibold text-foreground"
            >
              Blind types and what they cost
            </h2>
            <p className="max-w-3xl text-sm text-muted-foreground">
              Every band below is the top of what the Nigerian market actually
              quotes, from vendor price lists and marketplace listings scanned
              in November 2026. The estimator prices at the top of the band,
              because under quoting a blind costs the installer money.
            </p>
            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th scope="col" className="p-3 font-medium">
                      Type
                    </th>
                    <th scope="col" className="p-3 font-medium">
                      Made of
                    </th>
                    <th scope="col" className="p-3 font-medium">
                      Local band
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {BLIND_TYPES.map((type) => (
                    <tr key={type.key}>
                      <th
                        scope="row"
                        className="p-3 font-medium text-foreground"
                      >
                        {type.label}
                      </th>
                      <td className="p-3 text-muted-foreground">
                        {type.family}
                      </td>
                      <td className="p-3 text-muted-foreground">
                        {type.observedBand}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="blind-next" className="mt-10 space-y-3">
            <h2
              id="blind-next"
              className="text-lg font-semibold text-foreground"
            >
              Next in the job
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                {
                  to: "/fence-block-calculator",
                  label: "Fence and coach blocks",
                  note: "Perimeter wall, blocks, cement and sand.",
                },
                {
                  to: "/german-floor-calculator",
                  label: "German floor",
                  note: "Laterite, slab and mix for a ground floor.",
                },
                {
                  to: "/construction-tools",
                  label: "All construction tools",
                  note: "Every calculator in the FRELUX set.",
                },
              ].map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className="rounded-xl border border-border bg-card p-4 hover:bg-muted"
                >
                  <span className="block text-sm font-medium text-foreground">
                    {link.label}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {link.note}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <AdSlot slotKey="estimator_mid" className="mt-8" />

          <div className="mt-10">
            <CalculatorGuideBlock guide={windowBlindsEstimatorGuide} />
          </div>
        </Container>
      </div>
    </ToolShell>
  );
}
