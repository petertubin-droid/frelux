import { useMemo, useState } from "react";
import AdSlot from "@/components/ui/AdSlot";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import { FieldHelper } from "@/components/calculators/InputHelper";
import { claddingSheets } from "@/lib/engineering/cladding";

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

export default function CladdingSheets() {
  const [length, setLength] = useState("20");
  const [height, setHeight] = useState("3");
  const [cover, setCover] = useState("1000");
  const [sheet, setSheet] = useState("3000");
  const [lap, setLap] = useState("150");
  const [waste, setWaste] = useState("10");

  const computed = useMemo(() => {
    try {
      const result = claddingSheets({
        wall_length_m: Number(length),
        wall_height_m: Number(height),
        cover_width_mm: Number(cover),
        sheet_length_mm: Number(sheet),
        end_lap_mm: Number(lap),
        waste_pct: Number(waste),
      });
      return { result, error: null as string | null };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? error.message : "Enter valid figures.",
      };
    }
  }, [length, height, cover, sheet, lap, waste]);

  return (
    <ToolShell route="/cladding">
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
              Wall and sheet
            </h2>
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className={labelClass}>Wall length (m)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={length}
                  onChange={(e) => setLength(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Wall height (m)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Cover width (mm)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={cover}
                  onChange={(e) => setCover(e.target.value)}
                />
                <FieldHelper
                  guidance="cladding-cover-width"
                  currentValue={cover}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Sheet length (mm)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={sheet}
                  onChange={(e) => setSheet(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>End lap (mm)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={lap}
                  onChange={(e) => setLap(e.target.value)}
                />
                <FieldHelper guidance="cladding-end-lap" currentValue={lap} />
              </label>
              <label className="block">
                <span className={labelClass}>Waste (%)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={waste}
                  onChange={(e) => setWaste(e.target.value)}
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
                aria-labelledby="sheets"
                className="rounded-2xl border border-border/60 bg-card p-5"
              >
                <h2
                  id="sheets"
                  className="text-lg font-bold text-foreground dark:text-primary-foreground"
                >
                  Result
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Stat
                    label="Wall area"
                    value={computed.result.wall_area_m2.toFixed(2)}
                    unit="m²"
                  />
                  <Stat
                    label="Sheets across"
                    value={String(computed.result.sheets_across)}
                    unit="sheets"
                  />
                  <Stat
                    label="Rows"
                    value={String(computed.result.rows)}
                    unit="rows"
                  />
                  <Stat
                    label="Sheets to buy"
                    value={String(computed.result.sheets_with_waste)}
                    unit="sheets"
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
