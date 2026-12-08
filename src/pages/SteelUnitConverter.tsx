import { useMemo, useState } from "react";
import AdSlot from "@/components/ui/AdSlot";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import { FieldHelper } from "@/components/calculators/InputHelper";
import {
  plateUnits,
  kgPerMToLbPerFt,
  lbPerFtToKgPerM,
  metresToFeet,
  feetToMetres,
  kgToLb,
  lbToKg,
} from "@/lib/engineering/steel-unit-converter";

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

export default function SteelUnitConverter() {
  const [thickness, setThickness] = useState("10");
  const [kgPerM, setKgPerM] = useState("100");
  const [lbPerFt, setLbPerFt] = useState("67.197");
  const [metres, setMetres] = useState("10");
  const [feet, setFeet] = useState("32.808");
  const [kg, setKg] = useState("1000");
  const [lb, setLb] = useState("2204.62");

  const computed = useMemo(() => {
    try {
      const result = {
        derivation: [
          "1 in = 25.4 mm, 1 ft = 0.3048 m, 1 lb = 0.45359237 kg",
          "1 kg/m = 0.671969 lb/ft and 1 lb/ft = 1.488164 kg/m",
          "Plate mass per square metre = thickness in mm x 7.85 kg/m2 per mm",
        ],
      };
      return { result, error: null as string | null };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? error.message : "Enter valid figures.",
      };
    }
  }, [thickness, kgPerM, lbPerFt, metres, feet, kg, lb]);

  return (
    <ToolShell route="/steel-unit-converter">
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
              Convert
            </h2>
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className={labelClass}>Plate thickness (mm)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={thickness}
                  onChange={(e) => setThickness(e.target.value)}
                />
                <FieldHelper
                  guidance="element-thickness"
                  currentValue={thickness}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Mass per metre (kg/m)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={kgPerM}
                  onChange={(e) => setKgPerM(e.target.value)}
                />
                <FieldHelper
                  guidance="steel-mass-per-metre"
                  currentValue={kgPerM}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Mass per foot (lb/ft)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={lbPerFt}
                  onChange={(e) => setLbPerFt(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Length (m)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={metres}
                  onChange={(e) => setMetres(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Length (ft)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={feet}
                  onChange={(e) => setFeet(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Mass (kg)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={kg}
                  onChange={(e) => setKg(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Mass (lb)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={lb}
                  onChange={(e) => setLb(e.target.value)}
                />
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
                aria-labelledby="conversions"
                className="rounded-2xl border border-border/60 bg-card p-5"
              >
                <h2
                  id="conversions"
                  className="text-lg font-bold text-foreground dark:text-primary-foreground"
                >
                  Result
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Stat
                    label="Plate per m²"
                    value={
                      plateUnits(Number(thickness) || 0)[0]?.value.toFixed(3) ??
                      "0"
                    }
                    unit="kg/m²"
                  />
                  <Stat
                    label="kg/m in lb/ft"
                    value={kgPerMToLbPerFt(Number(kgPerM) || 0).toFixed(3)}
                    unit="lb/ft"
                  />
                  <Stat
                    label="lb/ft in kg/m"
                    value={lbPerFtToKgPerM(Number(lbPerFt) || 0).toFixed(3)}
                    unit="kg/m"
                  />
                  <Stat
                    label="m in ft"
                    value={metresToFeet(Number(metres) || 0).toFixed(3)}
                    unit="ft"
                  />
                  <Stat
                    label="ft in m"
                    value={feetToMetres(Number(feet) || 0).toFixed(3)}
                    unit="m"
                  />
                  <Stat
                    label="kg in lb"
                    value={kgToLb(Number(kg) || 0).toFixed(3)}
                    unit="lb"
                  />
                  <Stat
                    label="lb in kg"
                    value={lbToKg(Number(lb) || 0).toFixed(3)}
                    unit="kg"
                  />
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
