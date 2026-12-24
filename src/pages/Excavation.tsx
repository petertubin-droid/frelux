import { useMemo, useState } from "react";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import { useMarket } from "@/lib/international/market-context";
import {
  BULKING_FACTOR,
  DEFAULT_TRUCK_CAPACITY_M3,
  DEFAULT_WORKING_SPACE_M,
  SOIL_LABELS,
  excavate,
  type ExcavationShape,
  type SoilType,
} from "@/lib/engineering/excavation";
import AdSlot from "@/components/ui/AdSlot";

/**
 * Excavation volumes: the hole, the spoil and what leaves site.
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
const M3_PER_YD3 = 0.764554857984;

type LengthUnit = "m" | "ft";

/** Opening figures in each unit: a 10 m (33 ft) strip-footing trench. */
const DEFAULTS: Record<
  LengthUnit,
  { length: string; width: string; depth: string; workingSpace: string; truck: string }
> = {
  m: {
    length: "10",
    width: "0.6",
    depth: "1.2",
    workingSpace: String(DEFAULT_WORKING_SPACE_M),
    truck: String(DEFAULT_TRUCK_CAPACITY_M3),
  },
  ft: { length: "33", width: "2", depth: "4", workingSpace: "1", truck: "10" },
};

/** Markets that work in feet dig in feet and cart by the cubic yard. */
function defaultUnit(preferred: string): LengthUnit {
  return preferred === "feet" || preferred === "inches" ? "ft" : "m";
}

/** Convert a typed box between units, keeping a blank or non-number as typed. */
function convertBox(text: string, factor: number): string {
  if (text.trim() === "") return text;
  const n = Number(text);
  if (!Number.isFinite(n)) return text;
  return String(Number((n * factor).toFixed(3)));
}

export default function Excavation() {
  const { preferredLengthUnit } = useMarket();
  const [unit, setUnit] = useState<LengthUnit>(() =>
    defaultUnit(preferredLengthUnit),
  );
  const start = DEFAULTS[unit];
  const [shape, setShape] = useState<ExcavationShape>("trench");
  const [length, setLength] = useState(start.length);
  const [width, setWidth] = useState(start.width);
  const [depth, setDepth] = useState(start.depth);
  const [count, setCount] = useState("1");
  const [workingSpace, setWorkingSpace] = useState(start.workingSpace);
  const [soil, setSoil] = useState<SoilType>("common_earth");
  const [backfill, setBackfill] = useState("0.6");
  const [truck, setTruck] = useState(start.truck);

  const lu = unit === "ft" ? "ft" : "m";
  const vu = unit === "ft" ? "yd3" : "m3";

  const switchUnit = (next: LengthUnit) => {
    if (next === unit) return;
    const len = next === "ft" ? 1 / M_PER_FT : M_PER_FT;
    const vol = next === "ft" ? 1 / M3_PER_YD3 : M3_PER_YD3;
    setLength(convertBox(length, len));
    setWidth(convertBox(width, len));
    setDepth(convertBox(depth, len));
    setWorkingSpace(convertBox(workingSpace, len));
    setTruck(convertBox(truck, vol));
    setUnit(next);
  };

  const computed = useMemo(() => {
    try {
      // Number("") is 0. For working space and backfill 0 is a real answer
      // (a bulk cut, nothing put back), so a cleared box must not stand for it.
      const blanks: Array<[string, string]> = [
        [length, "the length"],
        [width, "the width"],
        [depth, "the depth"],
        [count, "the number of runs or pits"],
        [workingSpace, "the working space (0 for a bulk cut)"],
        [backfill, "the backfill fraction (0 if all of it is carted away)"],
        [truck, "the truck capacity"],
      ];
      const missing = blanks.filter(([v]) => v.trim() === "").map(([, n]) => n);
      if (missing.length > 0) {
        throw new Error(`Enter ${missing.join(", ")}.`);
      }
      const len = unit === "ft" ? M_PER_FT : 1;
      const vol = unit === "ft" ? M3_PER_YD3 : 1;
      return {
        result: excavate({
          length_m: Number(length) * len,
          width_m: Number(width) * len,
          depth_m: Number(depth) * len,
          count: Number(count),
          working_space_m: Number(workingSpace) * len,
          soil,
          shape,
          backfill_fraction: Number(backfill),
          truck_capacity_m3: Number(truck) * vol,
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
  }, [length, width, depth, count, workingSpace, soil, shape, backfill, truck, unit]);

  const r = computed.result;
  /** A volume in the visitor's unit, from the engine's cubic metres. */
  const vol = (m3: number) =>
    (unit === "ft" ? m3 / M3_PER_YD3 : m3).toFixed(2);
  const len = (m: number) => (unit === "ft" ? m / M_PER_FT : m).toFixed(2);

  return (
    <ToolShell route="/excavation">
      <Container className="pb-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <section
            aria-labelledby="inputs"
            className="rounded-2xl border border-border/60 bg-card p-5"
          >
            <h2 id="inputs" className="text-lg font-bold text-foreground">
              Trench or pit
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
                    <option value="m">Metres, m3</option>
                    <option value="ft">Feet, cubic yards</option>
                  </select>
                </label>
                <label className="block">
                  <span className={labelClass}>Dig</span>
                  <select
                    className={inputClass}
                    value={shape}
                    onChange={(e) => setShape(e.target.value as ExcavationShape)}
                  >
                    <option value="trench">Trench run</option>
                    <option value="pit">Isolated pit</option>
                  </select>
                </label>
                <label className="block">
                  <span className={labelClass}>Length ({lu})</span>
                  <input
                    type="number"
                    step="any"
                    className={inputClass}
                    value={length}
                    onChange={(e) => setLength(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Width ({lu})</span>
                  <input
                    type="number"
                    step="any"
                    className={inputClass}
                    value={width}
                    onChange={(e) => setWidth(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Depth ({lu})</span>
                  <input
                    type="number"
                    step="any"
                    className={inputClass}
                    value={depth}
                    onChange={(e) => setDepth(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Number of runs or pits</span>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    className={inputClass}
                    value={count}
                    onChange={(e) => setCount(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>
                    Working space each side ({lu})
                  </span>
                  <input
                    type="number"
                    step="any"
                    className={inputClass}
                    value={workingSpace}
                    onChange={(e) => setWorkingSpace(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Truck capacity ({vu})</span>
                  <input
                    type="number"
                    step="any"
                    className={inputClass}
                    value={truck}
                    onChange={(e) => setTruck(e.target.value)}
                  />
                </label>
              </div>
              <label className="block">
                <span className={labelClass}>Soil</span>
                <select
                  className={inputClass}
                  value={soil}
                  onChange={(e) => setSoil(e.target.value as SoilType)}
                >
                  {(Object.keys(SOIL_LABELS) as SoilType[]).map((key) => (
                    <option key={key} value={key}>
                      {SOIL_LABELS[key]} (
                      {Math.round(BULKING_FACTOR[key] * 100)}% bulking)
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className={labelClass}>
                  Backfill as a fraction of dug volume (0-1)
                </span>
                <input
                  type="number"
                  step="0.05"
                  className={inputClass}
                  value={backfill}
                  onChange={(e) => setBackfill(e.target.value)}
                />
              </label>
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
                  <Stat
                    label="Dug volume (bank)"
                    value={vol(r.bank_volume_m3)}
                    unit={vu}
                  />
                  <Stat
                    label="Bulked spoil"
                    value={vol(r.loose_volume_m3)}
                    unit={`${vu} loose`}
                  />
                  <Stat
                    label="Backfill"
                    value={vol(r.backfill_volume_m3)}
                    unit={vu}
                  />
                  <Stat
                    label="Cart away"
                    value={vol(r.disposal_volume_m3)}
                    unit={`${vu} loose`}
                  />
                  <Stat
                    label="Tipper loads"
                    value={String(r.loads)}
                    unit="loads"
                  />
                  {unit === "ft" ? (
                    <Stat
                      label="In cubic metres"
                      value={r.bank_volume_m3.toFixed(2)}
                      unit="m3 bank"
                    />
                  ) : (
                    <Stat
                      label="In cubic yards"
                      value={r.bank_volume_yd3.toFixed(2)}
                      unit="yd3 bank"
                    />
                  )}
                </div>
                <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    The arithmetic{unit === "ft" ? " (worked in metres)" : ""}
                  </p>
                  <p className="mt-1 break-words font-mono text-xs text-foreground">
                    {r.expression}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {shape === "pit"
                      ? `Dug ${len(r.dug_length_m)} x ${len(r.dug_width_m)} ${lu} per pit, with the working space on all four sides`
                      : `Dug width ${len(r.dug_width_m)} ${lu} includes the working space each side`}
                    ; plan area {unit === "ft"
                      ? (r.plan_area_m2 / (M_PER_FT * M_PER_FT)).toFixed(2)
                      : r.plan_area_m2.toFixed(2)}{" "}
                    {unit === "ft" ? "ft2" : "m2"} is the concrete or pipe, not
                    the hole.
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
