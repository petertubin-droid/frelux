import { useMemo, useState } from "react";
import AdSlot from "@/components/ui/AdSlot";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import { FieldHelper } from "@/components/calculators/InputHelper";
import { rateAnalysis } from "@/lib/engineering/rate-analysis";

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

export default function RateAnalysis() {
  const [material, setMaterial] = useState("1200");
  const [labour, setLabour] = useState("400");
  const [plant, setPlant] = useState("100");
  const [overhead, setOverhead] = useState("10");
  const [profit, setProfit] = useState("10");
  const [quantity, setQuantity] = useState("1");

  const computed = useMemo(() => {
    // A blank box is not a zero. Reading "" as 0 priced a job with no labour
    // when the visitor had only cleared the box to retype it, and a cleared
    // overheads box quietly dropped the 10 percent the engine defaults to.
    const fields: [string, string][] = [
      ["material per unit", material],
      ["labour per unit", labour],
      ["plant per unit", plant],
      ["overheads percentage", overhead],
      ["profit percentage", profit],
      ["quantity", quantity],
    ];
    const blank = fields.filter(([, value]) => value.trim() === "");
    if (blank.length > 0) {
      return {
        result: null,
        error: `Enter the ${blank.map(([name]) => name).join(", ")} (0 if there is none).`,
      };
    }
    try {
      const result = rateAnalysis({
        material: Number(material),
        labour: Number(labour),
        plant: Number(plant),
        overhead_pct: Number(overhead),
        profit_pct: Number(profit),
        quantity: Number(quantity),
      });
      return { result, error: null as string | null };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? error.message : "Enter valid figures.",
      };
    }
  }, [material, labour, plant, overhead, profit, quantity]);

  return (
    <ToolShell route="/rate-analysis">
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
              Cost build-up
            </h2>
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className={labelClass}>Material per unit</span>
                <input
                  type="number"
                  className={inputClass}
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Labour per unit</span>
                <input
                  type="number"
                  className={inputClass}
                  value={labour}
                  onChange={(e) => setLabour(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Plant per unit</span>
                <input
                  type="number"
                  className={inputClass}
                  value={plant}
                  onChange={(e) => setPlant(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Overheads (%)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={overhead}
                  onChange={(e) => setOverhead(e.target.value)}
                />
                <FieldHelper
                  guidance="rate-overhead-pct"
                  currentValue={overhead}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Profit (%)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={profit}
                  onChange={(e) => setProfit(e.target.value)}
                />
                <FieldHelper guidance="rate-profit-pct" currentValue={profit} />
              </label>
              <label className="block">
                <span className={labelClass}>Quantity</span>
                <input
                  type="number"
                  className={inputClass}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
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
                aria-labelledby="rate"
                className="rounded-2xl border border-border/60 bg-card p-5"
              >
                <h2
                  id="rate"
                  className="text-lg font-bold text-foreground dark:text-primary-foreground"
                >
                  Result
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Stat
                    label="Direct cost"
                    value={computed.result.direct.toFixed(2)}
                    unit="per unit"
                  />
                  <Stat
                    label="Overheads"
                    value={computed.result.overhead.toFixed(2)}
                    unit="per unit"
                  />
                  <Stat
                    label="Profit"
                    value={computed.result.profit.toFixed(2)}
                    unit="per unit"
                  />
                  <Stat
                    label="Rate"
                    value={computed.result.rate.toFixed(2)}
                    unit="per unit"
                  />
                  <Stat
                    label="Total"
                    value={computed.result.total.toFixed(2)}
                    unit="for the quantity"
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
