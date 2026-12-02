import { useMemo, useState } from "react";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import {
  BULKING_FACTOR,
  DEFAULT_TRUCK_CAPACITY_M3,
  DEFAULT_WORKING_SPACE_M,
  SOIL_LABELS,
  excavate,
  type SoilType,
} from "@/lib/engineering/excavation";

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

const DEFAULTS = {
  length: 10,
  width: 0.6,
  depth: 1.2,
  count: 1,
  workingSpace: DEFAULT_WORKING_SPACE_M,
  soil: "common_earth" as SoilType,
  backfill: 0.6,
  truck: DEFAULT_TRUCK_CAPACITY_M3,
};

export default function Excavation() {
  const [length, setLength] = useState(String(DEFAULTS.length));
  const [width, setWidth] = useState(String(DEFAULTS.width));
  const [depth, setDepth] = useState(String(DEFAULTS.depth));
  const [count, setCount] = useState(String(DEFAULTS.count));
  const [workingSpace, setWorkingSpace] = useState(
    String(DEFAULTS.workingSpace),
  );
  const [soil, setSoil] = useState<SoilType>(DEFAULTS.soil);
  const [backfill, setBackfill] = useState(String(DEFAULTS.backfill));
  const [truck, setTruck] = useState(String(DEFAULTS.truck));

  const computed = useMemo(() => {
    try {
      return {
        result: excavate({
          length_m: Number(length),
          width_m: Number(width),
          depth_m: Number(depth),
          count: Number(count),
          working_space_m: Number(workingSpace),
          soil,
          backfill_fraction: Number(backfill),
          truck_capacity_m3: Number(truck),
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
  }, [length, width, depth, count, workingSpace, soil, backfill, truck]);

  const r = computed.result;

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
                  <span className={labelClass}>Length (m)</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={length}
                    onChange={(e) => setLength(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Width (m)</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={width}
                    onChange={(e) => setWidth(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Depth (m)</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={depth}
                    onChange={(e) => setDepth(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Number of pits</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={count}
                    onChange={(e) => setCount(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>
                    Working space each side (m)
                  </span>
                  <input
                    type="number"
                    className={inputClass}
                    value={workingSpace}
                    onChange={(e) => setWorkingSpace(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Truck capacity (m3)</span>
                  <input
                    type="number"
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
              <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
                {computed.error}
              </p>
            )}
            {r && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Stat
                    label="Dug volume (bank)"
                    value={r.bank_volume_m3.toFixed(2)}
                    unit="m3"
                  />
                  <Stat
                    label="Bulked spoil"
                    value={r.loose_volume_m3.toFixed(2)}
                    unit="m3 loose"
                  />
                  <Stat
                    label="Backfill"
                    value={r.backfill_volume_m3.toFixed(2)}
                    unit="m3"
                  />
                  <Stat
                    label="Cart away"
                    value={r.disposal_volume_m3.toFixed(2)}
                    unit="m3 loose"
                  />
                  <Stat
                    label="Tipper loads"
                    value={String(r.loads)}
                    unit="loads"
                  />
                  <Stat
                    label="In cubic yards"
                    value={r.bank_volume_yd3.toFixed(2)}
                    unit="yd3 bank"
                  />
                </div>
                <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    The arithmetic
                  </p>
                  <p className="mt-1 break-words font-mono text-xs text-foreground">
                    {r.expression}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Dug width {r.dug_width_m.toFixed(2)} m includes the working
                    space each side; plan area {r.plan_area_m2.toFixed(2)} m2 is
                    the concrete or pipe, not the hole.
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
