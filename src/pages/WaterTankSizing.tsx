import { useMemo, useState } from "react";
import AdSlot from "@/components/ui/AdSlot";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import { FieldHelper } from "@/components/calculators/InputHelper";
import { waterTank, type TankShape } from "@/lib/engineering/water-tank";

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
      <p className="mt-1 text-lg font-semibold text-foreground dark:text-primary-foreground">
        <span>{value}</span>{" "}
        <span className="text-sm font-normal text-muted-foreground">
          {unit}
        </span>
      </p>
    </div>
  );
}

export default function WaterTankSizing() {
  const [shape, setShape] = useState<TankShape>("rectangular");
  const [length, setLength] = useState("2");
  const [width, setWidth] = useState("1.5");
  const [height, setHeight] = useState("1");
  const [diameter, setDiameter] = useState("1.5");
  const [persons, setPersons] = useState("5");
  const [litres, setLitres] = useState("120");
  const [days, setDays] = useState("2");

  const computed = useMemo(() => {
    try {
      const result = waterTank({
        shape,
        length_m: shape === "rectangular" ? Number(length) : undefined,
        width_m: shape === "rectangular" ? Number(width) : undefined,
        height_m: Number(height),
        diameter_m: shape === "cylindrical" ? Number(diameter) : undefined,
        persons: Number(persons),
        litres_per_person_day: Number(litres),
        days_storage: Number(days),
      });
      return { result, error: null as string | null };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? error.message : "Enter valid figures.",
      };
    }
  }, [shape, length, width, height, diameter, persons, litres, days]);

  return (
    <ToolShell route="/water-tank">
      <Container className="pb-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <section
            aria-labelledby="inputs"
            className="rounded-2xl border border-border/60 bg-card p-5"
          >
            <h2
              id="inputs"
              className="text-lg font-bold text-foreground dark:text-primary-foreground"
            >
              Tank
            </h2>
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className={labelClass}>Shape</span>
                <select
                  className={inputClass}
                  value={shape}
                  onChange={(e) => setShape(e.target.value as TankShape)}
                >
                  <option value="rectangular">Rectangular</option>
                  <option value="cylindrical">Cylindrical</option>
                </select>
              </label>
              {shape === "rectangular" && (
                <>
                  <label className="block">
                    <span className={labelClass}>Internal length (m)</span>
                    <input
                      type="number"
                      className={inputClass}
                      value={length}
                      onChange={(e) => setLength(e.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Internal width (m)</span>
                    <input
                      type="number"
                      className={inputClass}
                      value={width}
                      onChange={(e) => setWidth(e.target.value)}
                    />
                  </label>
                </>
              )}
              <label className="block">
                <span className={labelClass}>Internal height (m)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                />
              </label>
              {shape === "cylindrical" && (
                <label className="block">
                  <span className={labelClass}>Internal diameter (m)</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={diameter}
                    onChange={(e) => setDiameter(e.target.value)}
                  />
                </label>
              )}
              <label className="block">
                <span className={labelClass}>Occupants</span>
                <input
                  type="number"
                  className={inputClass}
                  value={persons}
                  onChange={(e) => setPersons(e.target.value)}
                />
                <FieldHelper guidance="tank-occupants" currentValue={persons} />
              </label>
              <label className="block">
                <span className={labelClass}>Litres per person per day</span>
                <input
                  type="number"
                  className={inputClass}
                  value={litres}
                  onChange={(e) => setLitres(e.target.value)}
                />
                <FieldHelper
                  guidance="tank-litres-per-person"
                  currentValue={litres}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Days of storage</span>
                <input
                  type="number"
                  className={inputClass}
                  value={days}
                  onChange={(e) => setDays(e.target.value)}
                />
                <FieldHelper guidance="tank-days-storage" currentValue={days} />
              </label>
            </div>
          </section>

          <div className="space-y-6">
            {computed.error && (
              <p
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
              >
                {computed.error}
              </p>
            )}

            {computed.result && (
              <section
                aria-labelledby="capacity"
                className="rounded-2xl border border-border/60 bg-card p-5"
              >
                <h2
                  id="capacity"
                  className="text-lg font-bold text-foreground dark:text-primary-foreground"
                >
                  Result
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Stat
                    label="Capacity"
                    value={computed.result.capacity_l.toFixed(0)}
                    unit="litres"
                  />
                  <Stat
                    label="Requirement"
                    value={computed.result.required_l.toFixed(0)}
                    unit="litres"
                  />
                  <Stat
                    label="Surplus"
                    value={computed.result.surplus_l.toFixed(0)}
                    unit="litres"
                  />
                  <Stat
                    label="Covers"
                    value={computed.result.covers_days.toFixed(2)}
                    unit="days"
                  />
                  <p
                    className={
                      computed.result.sufficient
                        ? "text-sm text-emerald-700"
                        : "text-sm text-destructive"
                    }
                  >
                    {computed.result.sufficient
                      ? "The tank covers the storage period."
                      : "The tank falls short of the storage period."}
                  </p>
                </div>
                <ol className="mt-4 space-y-1 text-xs text-muted-foreground">
                  {computed.result.derivation.map((line: string) => (
                    <li key={line}>{line}</li>
                  ))}
                </ol>
              </section>
            )}

            <AdSlot slotKey="calculator_native" className="mt-2" />
          </div>
        </div>
      </Container>
    </ToolShell>
  );
}
