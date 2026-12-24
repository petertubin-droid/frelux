import { useMemo, useState } from "react";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import {
  DEFAULT_STRIP_DEPTH_M,
  DEFAULT_TRUCK_CAPACITY_M3,
  TOPSOIL_BULKING,
  VEGETATION_LABELS,
  VEGETATION_PRODUCTIVITY_M2_PER_DAY,
  clearSite,
  type VegetationClass,
} from "@/lib/engineering/site-clearance";
import AdSlot from "@/components/ui/AdSlot";

/**
 * Site clearance: the cleared area, the topsoil that leaves site, and the days
 * it takes to do both.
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

export default function SiteClearance() {
  const [area, setArea] = useState("600");
  const [vegetation, setVegetation] = useState<VegetationClass>("light_shrub");
  const [strip, setStrip] = useState(String(DEFAULT_STRIP_DEPTH_M));
  const [productivity, setProductivity] = useState(
    String(VEGETATION_PRODUCTIVITY_M2_PER_DAY.light_shrub),
  );
  const [truck, setTruck] = useState(String(DEFAULT_TRUCK_CAPACITY_M3));

  const computed = useMemo(() => {
    try {
      // Number("") is 0, which is a valid "clear without stripping" depth, so
      // a cleared box would silently drop all the topsoil and its loads.
      if (strip.trim() === "") {
        throw new Error("Enter the topsoil strip depth (0 to clear without stripping).");
      }
      return {
        result: clearSite({
          area_m2: Number(area),
          vegetation,
          strip_depth_m: Number(strip),
          productivity_m2_per_day: Number(productivity),
          truck_capacity_m3: Number(truck),
        }),
        error: null as string | null,
      };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? error.message : "Enter valid figures.",
      };
    }
  }, [area, vegetation, strip, productivity, truck]);

  const r = computed.result;

  return (
    <ToolShell route="/site-clearance">
      <Container className="pb-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <section
            aria-labelledby="inputs"
            className="rounded-2xl border border-border/60 bg-card p-5"
          >
            <h2 id="inputs" className="text-lg font-bold text-foreground">
              Site
            </h2>
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className={labelClass}>Area to clear (m2)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Vegetation</span>
                <select
                  className={inputClass}
                  value={vegetation}
                  onChange={(e) => {
                    const next = e.target.value as VegetationClass;
                    setVegetation(next);
                    setProductivity(
                      String(VEGETATION_PRODUCTIVITY_M2_PER_DAY[next]),
                    );
                  }}
                >
                  {(Object.keys(VEGETATION_LABELS) as VegetationClass[]).map(
                    (key) => (
                      <option key={key} value={key}>
                        {VEGETATION_LABELS[key]}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className={labelClass}>Topsoil strip (m)</span>
                  <input
                    type="number"
                    step="0.05"
                    className={inputClass}
                    value={strip}
                    onChange={(e) => setStrip(e.target.value)}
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
                <span className={labelClass}>
                  Productivity (m2 per machine day)
                </span>
                <input
                  type="number"
                  className={inputClass}
                  value={productivity}
                  onChange={(e) => setProductivity(e.target.value)}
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
                    label="Cleared area"
                    value={r.area_m2.toFixed(0)}
                    unit="m2"
                  />
                  <Stat
                    label="In square feet"
                    value={r.area_ft2.toFixed(0)}
                    unit="ft2"
                  />
                  <Stat
                    label="Topsoil stripped"
                    value={r.topsoil_volume_m3.toFixed(2)}
                    unit="m3 bank"
                  />
                  <Stat
                    label="Bulked spoil"
                    value={r.loose_volume_m3.toFixed(2)}
                    unit="m3 loose"
                  />
                  <Stat
                    label="Tipper loads"
                    value={String(r.loads)}
                    unit="loads"
                  />
                  <Stat
                    label="Clearing time"
                    value={
                      r.machine_days > 0 ? r.machine_days.toFixed(1) : "under 0.1"
                    }
                    unit="machine days"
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
                    Topsoil bulks {Math.round(TOPSOIL_BULKING * 100)}% because
                    it is loose and organic; subsoil bulks less.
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
