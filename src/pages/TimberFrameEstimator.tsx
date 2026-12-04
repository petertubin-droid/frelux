import { useMemo, useState } from "react";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import PageHeader from "@/components/ui/PageHeader";
import AdSlot from "@/components/ui/AdSlot";
import UnitToggle from "@/components/measurement/UnitToggle";
import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import EstimateDisclaimer from "@/components/calculators/EstimateDisclaimer";
import StandaloneEstimateAccuracyFeedback from "@/components/calculators/StandaloneEstimateAccuracyFeedback";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import { useMarket } from "@/lib/international/market-context";
import OpeningsEditor, {
  type OpeningRow,
} from "@/components/estimators/OpeningsEditor";
import { usePriceBook } from "@/lib/pricing/price-book-context";
import { formatCurrency, unitLongLabel, unitToMeters } from "@/lib/utils";
import type { Unit } from "@/types";
import {
  calculateCarpentryFrame,
  priceFrameRoles,
  type FrameWallRun,
} from "@/lib/estimation/carpentry-frame-engine";

/**
 * Timber frame and carpentry takeoff.
 *
 * The page collects wall runs in the unit the visitor prefers (feet by default,
 * metric on request), converts once at the engine boundary, and shows the
 * quantities with the market's own timber rate where that market has one. It
 * never sizes a member: heights, lintel spans and light sections come back as
 * arithmetic flags for an engineer to decide.
 */

interface WallRow {
  id: number;
  length: string;
  height: string;
  openingWidth: string;
  openingHeight: string;
  openingCount: string;
}

const SECTION_OPTIONS = [
  { value: "38x89", label: "2 x 4 in (38 x 89 mm)", widthMm: 38, depthMm: 89 },
  {
    value: "38x140",
    label: "2 x 6 in (38 x 140 mm)",
    widthMm: 38,
    depthMm: 140,
  },
  { value: "45x95", label: "C16 4 x 2 (45 x 95 mm)", widthMm: 45, depthMm: 95 },
  {
    value: "45x145",
    label: "C16 6 x 2 (45 x 145 mm)",
    widthMm: 45,
    depthMm: 145,
  },
];

const SPACING_OPTIONS = [
  { value: "400", label: "400 mm (16 in) centres" },
  { value: "600", label: "600 mm (24 in) centres" },
];

const emptyRow = (id: number): WallRow => ({
  id,
  length: "",
  height: "",
  openingWidth: "",
  openingHeight: "",
  openingCount: "1",
});

export default function TimberFrameEstimator() {
  const { market } = useMarket();
  const { resolve } = usePriceBook();
  const [unit, setUnit] = useState<Unit>("feet");
  const [rows, setRows] = useState<WallRow[]>([emptyRow(1)]);
  /**
   * A run usually has more than one opening: a door and a window are different
   * sizes, and the single width/height pair this page used to offer could not
   * express both. Each wall now carries its own list.
   */
  const [rowOpenings, setRowOpenings] = useState<Record<number, OpeningRow[]>>(
    {},
  );
  const [spacingMm, setSpacingMm] = useState("400");
  const [section, setSection] = useState("38x89");
  const [plates, setPlates] = useState("3");
  const [noggings, setNoggings] = useState("1350");
  const [sheathing, setSheathing] = useState<"none" | "osb" | "ply">("none");
  const [waste, setWaste] = useState("10");

  const currency = market?.currencyCode ?? "NGN";
  const currencySymbol = market?.currencySymbol ?? "₦";
  const isFeet = unit === "feet";
  const chosenSection =
    SECTION_OPTIONS.find((option) => option.value === section) ??
    SECTION_OPTIONS[0];

  const reset = () => {
    setRows([emptyRow(1)]);
    setSpacingMm("400");
    setSection("38x89");
    setPlates("3");
    setNoggings("1350");
    setSheathing("none");
    setWaste("10");
    setUnit("feet");
  };

  const outcome = useMemo(() => {
    const walls: FrameWallRun[] = [];
    for (const row of rows) {
      {
        const lengthM = unitToMeters(Number(row.length), unit);
        const heightM = unitToMeters(Number(row.height), unit);
        if (!Number.isFinite(lengthM) || !Number.isFinite(heightM)) continue;
        if (lengthM <= 0 || heightM <= 0) continue;
        const shared = rowOpenings[row.id] ?? [];
        const count = Math.max(0, Math.floor(Number(row.openingCount) || 0));
        const openingWidthM = unitToMeters(Number(row.openingWidth), unit);
        const openingHeightM = unitToMeters(Number(row.openingHeight), unit);
        // A wall with rows uses them; the single width/height pair is the
        // fallback for a wall the visitor described the old way. Adding the two
        // would double an opening that was entered both ways.
        const openings: { widthM: number; heightM: number; count: number }[] =
          shared.length > 0
            ? shared
                .filter((opening) => opening.widthM > 0 && opening.heightM > 0)
                .map((opening) => ({
                  widthM: opening.widthM,
                  heightM: opening.heightM,
                  count: Math.max(1, Math.round(opening.count || 1)),
                }))
            : count > 0 &&
                Number.isFinite(openingWidthM) &&
                Number.isFinite(openingHeightM) &&
                openingWidthM > 0 &&
                openingHeightM > 0
              ? [{ widthM: openingWidthM, heightM: openingHeightM, count }]
              : [];
        walls.push({ lengthM, heightM, openings });
      }
    }

    if (!walls.length) return null;
    return calculateCarpentryFrame({
      marketCode: market?.marketCode ?? "NG",
      walls,
      studSpacingMm: Number(spacingMm),
      studWidthMm: chosenSection.widthMm,
      studDepthMm: chosenSection.depthMm,
      plateCount: Math.max(2, Number(plates) || 3),
      noggingSpacingMm: Number(noggings) || 0,
      sheathing,
      wastePercent: Math.max(0, Number(waste) || 0),
    });
  }, [
    rows,
    rowOpenings,
    unit,
    spacingMm,
    chosenSection,
    plates,
    noggings,
    sheathing,
    waste,
    market,
  ]);

  const rates = resolve(currency).rates;
  const timberRate = rates["timber-per-m"];

  const priced = useMemo(() => {
    if (!outcome?.ok || !outcome.data) return null;
    return priceFrameRoles(
      outcome.data,
      {
        "timber-stud": timberRate,
        "timber-plate": timberRate,
        "timber-nogging": timberRate,
        "timber-lintel": timberRate,
      },
      currency,
    );
  }, [outcome, timberRate, currency]);

  const update = (id: number, key: keyof WallRow, value: string) =>
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, [key]: value } : row)),
    );

  const data = outcome?.ok ? outcome.data : null;

  const estimate = data
    ? {
        kind: "Timber Frame Takeoff",
        title: `${rows.filter((r) => Number(r.length) > 0).length} wall run(s)`,
        summaryLines: [
          {
            label: "Section",
            value: `${chosenSection.widthMm} x ${chosenSection.depthMm} mm`,
          },
          { label: "Centres", value: `${spacingMm} mm` },
          { label: "Net face", value: `${data.totals.netFaceM2} m2` },
        ],
        lineItems: priced
          ? priced.lines.map((line) => ({
              description: `${line.role} (${line.quantity} ${line.unit})`,
              quantity: `${line.quantity} ${line.unit}`,
              amount:
                line.amount === null
                  ? undefined
                  : formatCurrency(line.amount, currencySymbol),
            }))
          : data.roles.map((line) => ({
              description: `${line.role} (${line.quantity} ${line.unit})`,
              quantity: `${line.quantity} ${line.unit}`,
            })),
        totals: priced
          ? [
              {
                label: "Priced total",
                value: formatCurrency(priced.total, currencySymbol),
                emphasized: true,
              },
            ]
          : [],
        notes: data.checks,
        link: "/timber-frame",
      }
    : null;

  return (
    <ToolShell route="/timber-frame">
      <Container className="py-8">
        <PageHeader
          title="Timber Frame & Carpentry Takeoff"
          subtitle="Studs, plates, noggings, lintels, sheathing and fixings from your wall runs, priced from your market's own timber rate."
        />

        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <div className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-sm dark:border-white/5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-semibold text-foreground">
                Wall runs
              </span>
              <UnitToggle value={unit} onChange={setUnit} />
            </div>

            {rows.map((row) => (
              <div
                key={row.id}
                className="space-y-3 rounded-xl border border-border/60 p-3 dark:border-white/10"
              >
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs font-medium text-muted-foreground">
                    Length ({unitLongLabel(unit)})
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={row.length}
                      onChange={(e) => update(row.id, "length", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground dark:border-white/10 dark:bg-card"
                    />
                  </label>
                  <label className="text-xs font-medium text-muted-foreground">
                    Height ({unitLongLabel(unit)})
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={row.height}
                      onChange={(e) => update(row.id, "height", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground dark:border-white/10 dark:bg-card"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <label className="text-xs font-medium text-muted-foreground">
                    Opening width
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={row.openingWidth}
                      onChange={(e) =>
                        update(row.id, "openingWidth", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground dark:border-white/10 dark:bg-card"
                    />
                  </label>
                  <label className="text-xs font-medium text-muted-foreground">
                    Opening height
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={row.openingHeight}
                      onChange={(e) =>
                        update(row.id, "openingHeight", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground dark:border-white/10 dark:bg-card"
                    />
                  </label>
                  <label className="text-xs font-medium text-muted-foreground">
                    How many
                    <input
                      type="number"
                      min="0"
                      step="1"
                      inputMode="numeric"
                      value={row.openingCount}
                      onChange={(e) =>
                        update(row.id, "openingCount", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground dark:border-white/10 dark:bg-card"
                    />
                  </label>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  A run with a door and a window of different sizes: list them
                  below instead. The three boxes above are the single-opening
                  shortcut and are ignored while this list has rows.
                </p>
                <div className="mt-2">
                  <OpeningsEditor
                    openings={rowOpenings[row.id] ?? []}
                    onChange={(list) =>
                      setRowOpenings((current) => ({
                        ...current,
                        [row.id]: list,
                      }))
                    }
                    unitSystem={unit === "feet" ? "imperial" : "metric"}
                    title="Openings in this wall"
                    description="Each opening is a hole in the frame and in the sheathing, and each one gets a lintel."
                    deductionPolicy="structural"
                    variant="bare"
                  />
                </div>
              </div>
            ))}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setRows((current) => [
                    ...current,
                    emptyRow(
                      current.reduce((max, row) => Math.max(max, row.id), 0) +
                        1,
                    ),
                  ])
                }
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground dark:border-white/10"
              >
                Add another wall
              </button>
              <CalculatorResetButton onReset={reset} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-medium text-muted-foreground">
                Stud section
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground dark:border-white/10 dark:bg-card"
                >
                  {SECTION_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                Centres
                <select
                  value={spacingMm}
                  onChange={(e) => setSpacingMm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground dark:border-white/10 dark:bg-card"
                >
                  {SPACING_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                Plates per wall
                <input
                  type="number"
                  min="2"
                  step="1"
                  value={plates}
                  onChange={(e) => setPlates(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground dark:border-white/10 dark:bg-card"
                />
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                Nogging spacing (mm)
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={noggings}
                  onChange={(e) => setNoggings(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground dark:border-white/10 dark:bg-card"
                />
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                Sheathing
                <select
                  value={sheathing}
                  onChange={(e) =>
                    setSheathing(e.target.value as "none" | "osb" | "ply")
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground dark:border-white/10 dark:bg-card"
                >
                  <option value="none">None</option>
                  <option value="osb">OSB</option>
                  <option value="ply">Plywood</option>
                </select>
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                Waste (%)
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={waste}
                  onChange={(e) => setWaste(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground dark:border-white/10 dark:bg-card"
                />
              </label>
            </div>
          </div>

          <div className="space-y-4">
            {!data ? (
              <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center text-sm text-muted-foreground">
                Enter a wall length and height to see the takeoff.
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm dark:border-white/5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-base font-bold text-foreground">
                      Takeoff
                    </h2>
                    <ShareEstimateButton estimate={estimate} showPdf />
                  </div>
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    {[
                      [
                        "Net wall face",
                        isFeet
                          ? `${(data.totals.netFaceM2 * 10.7639104).toFixed(1)} sq ft (${data.totals.netFaceM2} m²)`
                          : `${data.totals.netFaceM2} m²`,
                      ],
                      ["Studs", `${data.totals.studs}`],
                      [
                        "Stud length",
                        isFeet
                          ? `${(data.totals.studLengthM / 0.3048).toFixed(1)} ft (${data.totals.studLengthM} m)`
                          : `${data.totals.studLengthM} m`,
                      ],
                      [
                        "Plates",
                        isFeet
                          ? `${(data.totals.plateLengthM / 0.3048).toFixed(1)} ft (${data.totals.plateLengthM} m)`
                          : `${data.totals.plateLengthM} m`,
                      ],
                      [
                        "Noggings",
                        isFeet
                          ? `${(data.totals.noggingLengthM / 0.3048).toFixed(1)} ft (${data.totals.noggingLengthM} m)`
                          : `${data.totals.noggingLengthM} m`,
                      ],
                      ["Lintels", `${data.totals.lintels}`],
                      [
                        "Sheathing",
                        isFeet
                          ? `${(data.totals.sheathingM2 * 10.7639104).toFixed(1)} sq ft (${data.totals.sheathingM2} m²)`
                          : `${data.totals.sheathingM2} m²`,
                      ],
                      ["Sheets", `${data.totals.sheathingSheets}`],
                      [
                        "Fixings",
                        isFeet
                          ? `${(data.totals.fixingsKg * 2.20462).toFixed(1)} lb (${data.totals.fixingsKg} kg)`
                          : `${data.totals.fixingsKg} kg`,
                      ],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-xs text-muted-foreground">
                          {label}
                        </dt>
                        <dd className="font-semibold text-foreground">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                {priced && (
                  <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm dark:border-white/5">
                    <h2 className="mb-3 font-display text-base font-bold text-foreground">
                      Prices
                    </h2>
                    <ul className="space-y-2 text-sm">
                      {priced.lines.map((line) => (
                        <li
                          key={line.role}
                          className="flex items-start justify-between gap-3"
                        >
                          <span className="text-muted-foreground">
                            {line.role}{" "}
                            <span className="text-xs">
                              (
                              {isFeet && line.unit === "m"
                                ? `${(line.quantity / 0.3048).toFixed(1)} ft (${line.quantity} m)`
                                : `${line.quantity} ${line.unit}`}
                              )
                            </span>
                          </span>
                          <span className="font-medium text-foreground">
                            {line.amount === null
                              ? "No market rate"
                              : formatCurrency(line.amount, currencySymbol)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-sm font-bold text-foreground dark:border-white/10">
                      <span>Total</span>
                      <span>
                        {formatCurrency(priced.total, currencySymbol)}
                      </span>
                    </div>
                    {priced.unpriced.length > 0 && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        {priced.unpriced.join(", ")} could not be priced in this
                        market, so those lines are quantity only.
                      </p>
                    )}
                  </div>
                )}

                {data.checks.length > 0 && (
                  <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
                    <h2 className="mb-2 text-sm font-semibold text-amber-700 dark:text-amber-300">
                      Needs an engineer
                    </h2>
                    <ul className="space-y-1 text-xs leading-relaxed text-amber-700 dark:text-amber-300">
                      {data.checks.map((check) => (
                        <li key={check}>{check}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <HowCalculatedSection
                  methodologyText="Studs are counted at your centres with one at each end of every run, plates run the full length, noggings sit between studs at your vertical spacing, lintels are cut at opening width plus 150 mm bearing each side, sheathing covers the net face, and fixings come from a stated count per stud, nogging and sheet. Board sections and the market timber rate are shown beside each line."
                  assumptions={[
                    {
                      label: "Board foot",
                      value:
                        "0.002359737 m3 (length in feet x width in inches x depth in inches / 12)",
                    },
                    { label: "Lintel bearing", value: "150 mm each end" },
                    { label: "Fixing allowance", value: "4.4 g per fixing" },
                  ]}
                />

                <EstimateDisclaimer
                  subject="Timber frame takeoff"
                  notes="Quantities and prices only. Member sizing, grade, restraint, bracing, fixings specification and lintel design are engineering decisions this tool does not make."
                />
              </>
            )}

            <AdSlot slotKey="calculator_mid" />
            <StandaloneEstimateAccuracyFeedback />
          </div>
        </div>
      </Container>
    </ToolShell>
  );
}
