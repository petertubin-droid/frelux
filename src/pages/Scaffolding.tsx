import { useMemo, useState } from "react";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import {
  DEFAULT_BAY_LENGTH_M,
  DEFAULT_BOARDS_PER_BAY,
  DEFAULT_LIFT_HEIGHT_M,
  DEFAULT_TIE_SPACING_M,
  scaffold,
} from "@/lib/engineering/scaffolding";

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

export default function Scaffolding() {
  const { symbol } = useDisplayCurrency();
  const [perimeter, setPerimeter] = useState("48");
  const [height, setHeight] = useState("6");
  const [lift, setLift] = useState(String(DEFAULT_LIFT_HEIGHT_M));
  const [bay, setBay] = useState(String(DEFAULT_BAY_LENGTH_M));
  const [boards, setBoards] = useState(String(DEFAULT_BOARDS_PER_BAY));
  const [ties, setTies] = useState(String(DEFAULT_TIE_SPACING_M));
  const [rate, setRate] = useState("0");
  const [weeks, setWeeks] = useState("4");

  const computed = useMemo(() => {
    try {
      return {
        result: scaffold({
          perimeter_m: Number(perimeter),
          height_m: Number(height),
          lift_height_m: Number(lift),
          bay_length_m: Number(bay),
          boards_per_bay: Number(boards),
          tie_spacing_m: Number(ties),
          hire_rate_per_m2_week: Number(rate) > 0 ? Number(rate) : undefined,
          weeks: Number(weeks) > 0 ? Number(weeks) : undefined,
        }),
        error: null as string | null,
      };
    } catch (error) {
      return {
        result: null,
        error:
          error instanceof Error ? error.message : "Enter valid dimensions.",
      };
    }
  }, [perimeter, height, lift, bay, boards, ties, rate, weeks]);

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
                  <span className={labelClass}>Perimeter (m)</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={perimeter}
                    onChange={(e) => setPerimeter(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Height (m)</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Lift height (m)</span>
                  <input
                    type="number"
                    step="0.1"
                    className={inputClass}
                    value={lift}
                    onChange={(e) => setLift(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Bay length (m)</span>
                  <input
                    type="number"
                    step="0.1"
                    className={inputClass}
                    value={bay}
                    onChange={(e) => setBay(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Boards per bay</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={boards}
                    onChange={(e) => setBoards(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Tie spacing (m)</span>
                  <input
                    type="number"
                    step="0.5"
                    className={inputClass}
                    value={ties}
                    onChange={(e) => setTies(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>
                    Hire rate per m2 per week ({symbol})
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
              <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
                {computed.error}
              </p>
            )}
            {r && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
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
                <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    The arithmetic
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
    </ToolShell>
  );
}
