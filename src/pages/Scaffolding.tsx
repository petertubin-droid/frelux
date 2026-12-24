import { useMemo, useRef, useState } from "react";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import { useMarket } from "@/lib/international/market-context";
import {
  DEFAULT_BAY_LENGTH_M,
  DEFAULT_BOARDS_PER_BAY,
  DEFAULT_LIFT_HEIGHT_M,
  DEFAULT_TIE_SPACING_M,
  scaffold,
} from "@/lib/engineering/scaffolding";
import AdSlot from "@/components/ui/AdSlot";

/**
 * Scaffolding: the face area hire is charged on and the pieces the erector
 * handles.
 */

const inputClass =
  "mt-1 h-11 w-full rounded-lg border border-border/60 bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";
const labelClass =
  "text-xs font-semibold uppercase tracking-wide text-muted-foreground";

function Stat({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold text-foreground">
        <span>{value}</span>{" "}
        <span className="text-sm font-normal text-muted-foreground">
          {unit}
        </span>
      </p>
    </div>
  );
}

const M_PER_FT = 0.3048;
const M2_PER_FT2 = M_PER_FT * M_PER_FT;

type LengthUnit = "m" | "ft";

/**
 * Opening figures in each unit. Feet: a 160 ft x 20 ft face on 6 ft 6 in lifts
 * and 7 ft bays (a common frame-scaffold bay), ties on a 13 ft (about 4 m)
 * grid; check the tie spacing against local rules.
 */
const DEFAULTS: Record<
  LengthUnit,
  { perimeter: string; height: string; lift: string; bay: string; ties: string }
> = {
  m: {
    perimeter: "48",
    height: "6",
    lift: String(DEFAULT_LIFT_HEIGHT_M),
    bay: String(DEFAULT_BAY_LENGTH_M),
    ties: String(DEFAULT_TIE_SPACING_M),
  },
  ft: { perimeter: "160", height: "20", lift: "6.5", bay: "7", ties: "13" },
};

function defaultUnit(preferred: string): LengthUnit {
  return preferred === "feet" || preferred === "inches" ? "ft" : "m";
}

/**
 * Convert a typed box between units, keeping a blank or non-number as typed.
 * Six significant figures, so a rate (150 per m2 = 13.9355 per ft2) survives a
 * round trip back to what was typed.
 */
function convertBox(text: string, factor: number): string {
  if (text.trim() === "") return text;
  const n = Number(text);
  if (!Number.isFinite(n)) return text;
  return String(Number((n * factor).toPrecision(6)));
}

export default function Scaffolding() {
  const { symbol } = useDisplayCurrency();
  const { preferredLengthUnit } = useMarket();
  const [unit, setUnit] = useState<LengthUnit>(() =>
    defaultUnit(preferredLengthUnit),
  );
  const start = DEFAULTS[unit];
  const [perimeter, setPerimeter] = useState(start.perimeter);
  const [height, setHeight] = useState(start.height);
  const [lift, setLift] = useState(start.lift);
  const [bay, setBay] = useState(start.bay);
  const [boards, setBoards] = useState(String(DEFAULT_BOARDS_PER_BAY));
  const [ties, setTies] = useState(start.ties);
  const [rate, setRate] = useState("");
  const [weeks, setWeeks] = useState("4");

  const lu = unit;
  const au = unit === "ft" ? "ft2" : "m2";

  /**
   * The figures as typed before the last unit switch. Switching straight back
   * restores them, so 48 m does not come back as 47.9999 m after a round trip.
   */
  const lastSwitch = useRef<{
    from: LengthUnit;
    typed: string[];
    shown: string[];
  } | null>(null);

  const switchUnit = (next: LengthUnit) => {
    if (next === unit) return;
    const current = [perimeter, height, lift, bay, ties, rate];
    const back = lastSwitch.current;
    let shown: string[];
    if (
      back &&
      back.from === next &&
      back.shown.every((v, i) => v === current[i])
    ) {
      shown = back.typed;
      lastSwitch.current = null;
    } else {
      const len = next === "ft" ? 1 / M_PER_FT : M_PER_FT;
      // a rate per m2 is a larger number than the same rate per ft2
      const area = next === "ft" ? M2_PER_FT2 : 1 / M2_PER_FT2;
      shown = [
        ...current.slice(0, 5).map((v) => convertBox(v, len)),
        convertBox(rate, area),
      ];
      lastSwitch.current = { from: unit, typed: current, shown };
    }
    const [p, h, l, b, t, r] = shown;
    setPerimeter(p);
    setHeight(h);
    setLift(l);
    setBay(b);
    setTies(t);
    setRate(r);
    setUnit(next);
  };

  const computed = useMemo(() => {
    try {
      // Number("") is 0; name a cleared box rather than let the engine read it.
      const blanks: Array<[string, string]> = [
        [perimeter, "the perimeter"],
        [height, "the height"],
        [lift, "the lift height"],
        [bay, "the bay length"],
        [boards, "the boards per bay"],
        [ties, "the tie spacing"],
      ];
      const missing = blanks.filter(([v]) => v.trim() === "").map(([, n]) => n);
      if (missing.length > 0) throw new Error(`Enter ${missing.join(", ")}.`);
      const rateN = rate.trim() === "" ? 0 : Number(rate);
      const weeksN = weeks.trim() === "" ? 0 : Number(weeks);
      if (!Number.isFinite(rateN) || rateN < 0) {
        throw new Error("The hire rate cannot be negative.");
      }
      if (!Number.isFinite(weeksN) || weeksN < 0) {
        throw new Error("The hire period cannot be negative.");
      }
      const len = unit === "ft" ? M_PER_FT : 1;
      return {
        result: scaffold({
          perimeter_m: Number(perimeter) * len,
          height_m: Number(height) * len,
          lift_height_m: Number(lift) * len,
          bay_length_m: Number(bay) * len,
          boards_per_bay: Number(boards),
          tie_spacing_m: Number(ties) * len,
          // the engine takes a rate per m2; a rate per ft2 is 10.76 x that per m2
          hire_rate_per_m2_week:
            rateN > 0 ? (unit === "ft" ? rateN / M2_PER_FT2 : rateN) : undefined,
          weeks: weeksN > 0 ? weeksN : undefined,
        }),
        // a rate with no period (or a period with no rate) cannot be priced;
        // say which box is missing instead of quietly leaving hire off
        hireNote:
          rateN > 0 && weeksN === 0
            ? "Enter the hire period to price the hire."
            : null,
        error: null as string | null,
      };
    } catch (error) {
      return {
        result: null,
        hireNote: null,
        error:
          error instanceof Error ? error.message : "Enter valid dimensions.",
      };
    }
  }, [perimeter, height, lift, bay, boards, ties, rate, weeks, unit]);

  const r = computed.result;

  return (
    <ToolShell route="/scaffolding">
      <Container className="pb-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <section
            aria-labelledby="inputs"
            className="rounded-2xl border border-border/60 bg-card p-5"
          >
            <h2 id="inputs" className="text-lg font-bold text-foreground">
              Face and convention
            </h2>
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className={labelClass}>Units</span>
                  <select
                    className={inputClass}
                    value={unit}
                    onChange={(e) => switchUnit(e.target.value as LengthUnit)}
                  >
                    <option value="m">Metres</option>
                    <option value="ft">Feet</option>
                  </select>
                </label>
                <label className="block">
                  <span className={labelClass}>Perimeter ({lu})</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={perimeter}
                    onChange={(e) => setPerimeter(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Height ({lu})</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Lift height ({lu})</span>
                  <input
                    type="number"
                    step="any"
                    className={inputClass}
                    value={lift}
                    onChange={(e) => setLift(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Bay length ({lu})</span>
                  <input
                    type="number"
                    step="any"
                    className={inputClass}
                    value={bay}
                    onChange={(e) => setBay(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Boards per bay</span>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    className={inputClass}
                    value={boards}
                    onChange={(e) => setBoards(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Tie spacing ({lu})</span>
                  <input
                    type="number"
                    step="any"
                    className={inputClass}
                    value={ties}
                    onChange={(e) => setTies(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>
                    Hire rate per {au} per week ({symbol})
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    className={inputClass}
                    value={rate}
                    onChange={(e) => setRate(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Hire period (weeks)</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={weeks}
                    onChange={(e) => setWeeks(e.target.value)}
                  />
                </label>
              </div>
            </div>
          </section>

          <section aria-labelledby="results" className="space-y-4">
            <h2 id="results" className="text-lg font-bold text-foreground">
              Quantities
            </h2>
            {computed.error && (
              <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
                {computed.error}
              </p>
            )}
            {r && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  {unit === "ft" ? (
                    <>
                      <Stat
                        label="Face area"
                        value={r.face_area_ft2.toFixed(0)}
                        unit="ft2"
                      />
                      <Stat
                        label="In square metres"
                        value={r.face_area_m2.toFixed(2)}
                        unit="m2"
                      />
                    </>
                  ) : (
                    <>
                      <Stat
                        label="Face area"
                        value={r.face_area_m2.toFixed(2)}
                        unit="m2"
                      />
                      <Stat
                        label="In square feet"
                        value={r.face_area_ft2.toFixed(0)}
                        unit="ft2"
                      />
                    </>
                  )}
                  <Stat label="Lifts" value={String(r.lifts)} unit="lifts" />
                  <Stat label="Bays" value={String(r.bays)} unit="bays" />
                  <Stat
                    label="Standards"
                    value={String(r.standards)}
                    unit="tubes"
                  />
                  <Stat
                    label="Ledgers"
                    value={String(r.ledgers)}
                    unit="tubes"
                  />
                  <Stat
                    label="Transoms"
                    value={String(r.transoms)}
                    unit="transoms"
                  />
                  <Stat label="Boards" value={String(r.boards)} unit="boards" />
                  <Stat label="Ties" value={String(r.ties)} unit="ties" />
                  {r.hire_cost !== null && (
                    <Stat
                      label="Hire"
                      value={`${symbol}${r.hire_cost.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
                      unit="for the period"
                    />
                  )}
                </div>
                {computed.hireNote && (
                  <p className="rounded-xl border border-border/60 bg-muted/30 p-4 text-sm text-foreground">
                    {computed.hireNote}
                  </p>
                )}
                <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    The arithmetic{unit === "ft" ? " (worked in metres)" : ""}
                  </p>
                  <p className="mt-1 break-words font-mono text-xs text-foreground">
                    {r.expression}
                  </p>
                </div>
              </>
            )}
          </section>
        </div>
      </Container>
      {/* One in-content ad after the tool (hidden for paid subscribers). */}
      <AdSlot
        slotKey="calculator_native"
        className="mx-auto mt-8 w-full max-w-5xl px-4 sm:px-6"
      />
    </ToolShell>
  );
}
