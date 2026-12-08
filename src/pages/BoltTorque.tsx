import { useMemo, useState } from "react";
import AdSlot from "@/components/ui/AdSlot";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import { FieldHelper } from "@/components/calculators/InputHelper";
import { boltTorque } from "@/lib/engineering/bolt-torque";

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

export default function BoltTorque() {
  const [diameter, setDiameter] = useState("20");
  const [pitch, setPitch] = useState("");
  const [propertyClass, setPropertyClass] = useState("8.8");
  const [nutFactor, setNutFactor] = useState("0.2");

  const computed = useMemo(() => {
    try {
      const result = boltTorque({
        diameter_mm: Number(diameter),
        pitch_mm: pitch.trim() === "" ? undefined : Number(pitch),
        property_class: propertyClass,
        nut_factor: Number(nutFactor),
      });
      return { result, error: null as string | null };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? error.message : "Enter valid figures.",
      };
    }
  }, [diameter, pitch, propertyClass, nutFactor]);

  return (
    <ToolShell route="/bolt-torque">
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
              Bolt
            </h2>
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className={labelClass}>Diameter (mm)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={diameter}
                  onChange={(e) => setDiameter(e.target.value)}
                />
                <FieldHelper guidance="bolt-diameter" currentValue={diameter} />
              </label>
              <label className="block">
                <span className={labelClass}>Pitch (mm, blank for coarse)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={pitch}
                  onChange={(e) => setPitch(e.target.value)}
                />
                <FieldHelper guidance="bolt-pitch" currentValue={pitch} />
              </label>
              <label className="block">
                <span className={labelClass}>Property class</span>
                <select
                  className={inputClass}
                  value={propertyClass}
                  onChange={(e) => setPropertyClass(e.target.value)}
                >
                  <option value="4.6">4.6</option>
                  <option value="4.8">4.8</option>
                  <option value="5.8">5.8</option>
                  <option value="8.8">8.8</option>
                  <option value="10.9">10.9</option>
                  <option value="12.9">12.9</option>
                </select>
              </label>
              <label className="block">
                <span className={labelClass}>Nut factor K</span>
                <input
                  type="number"
                  step="0.01"
                  className={inputClass}
                  value={nutFactor}
                  onChange={(e) => setNutFactor(e.target.value)}
                />
                <FieldHelper
                  guidance="bolt-nut-factor"
                  currentValue={nutFactor}
                />
                <span className="mt-1 block text-xs text-muted-foreground">
                  0.20 as-received, 0.16 waxed, 0.12 lubricated. Confirm by
                  torque test.
                </span>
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
                aria-labelledby="torque"
                className="rounded-2xl border border-border/60 bg-card p-5"
              >
                <h2
                  id="torque"
                  className="text-lg font-bold text-foreground dark:text-primary-foreground"
                >
                  Result
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Stat
                    label="Stress area"
                    value={computed.result.stress_area_mm2.toFixed(2)}
                    unit="mm²"
                  />
                  <Stat
                    label="Preload"
                    value={computed.result.preload_kn.toFixed(2)}
                    unit="kN"
                  />
                  <Stat
                    label="Torque"
                    value={computed.result.torque_nm.toFixed(1)}
                    unit="N·m"
                  />
                  <Stat
                    label="Proof stress"
                    value={String(computed.result.proof_stress_mpa)}
                    unit="MPa"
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
