import { useMemo, useState } from "react";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import { useMarket } from "@/lib/international/market-context";
import {
  DEFAULT_ESTABLISHMENT_PCT,
  mobilise,
} from "@/lib/engineering/mobilisation";
import AdSlot from "@/components/ui/AdSlot";

/**
 * Mobilisation: the cost of getting onto site, split into the haulage that is
 * arithmetic and the establishment allowance that is a commercial judgement.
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

/**
 * The worked example (a 25,000,000 contract, 2,500 per km haulage) is sized in
 * naira. Shown in any other currency those figures are meaningless, so outside
 * naira the money boxes start empty and ask for the visitor's own figures.
 */
const KM_PER_MILE = 1.609344;

const NAIRA_EXAMPLE = { contractSum: "25000000", costPerKm: "2500" };

/** Markets that work in feet quote haulage by the mile. */
function defaultDistanceUnit(lengthUnit: string): "km" | "mi" {
  return lengthUnit === "feet" || lengthUnit === "inches" ? "mi" : "km";
}

export default function Mobilisation() {
  const { symbol, code } = useDisplayCurrency();
  const { preferredLengthUnit } = useMarket();
  const naira = code === "NGN";
  const [contractSum, setContractSum] = useState(
    naira ? NAIRA_EXAMPLE.contractSum : "",
  );
  const [distanceUnit, setDistanceUnit] = useState<"km" | "mi">(() =>
    defaultDistanceUnit(preferredLengthUnit),
  );
  const [distance, setDistance] = useState(
    distanceUnit === "mi" ? "28" : "45",
  );
  const [trips, setTrips] = useState("6");
  const [costPerKm, setCostPerKm] = useState(naira ? NAIRA_EXAMPLE.costPerKm : "");
  const [pct, setPct] = useState(String(DEFAULT_ESTABLISHMENT_PCT * 100));
  const [minimum, setMinimum] = useState("0");

  const computed = useMemo(() => {
    try {
      // A cleared box reads as 0 through Number(""), which would silently drop
      // the whole establishment allowance from the total.
      if (contractSum.trim() === "" || costPerKm.trim() === "") {
        return { result: null, error: null as string | null, missing: true };
      }
      if (pct.trim() === "") {
        throw new Error("Enter the establishment percentage (0 if none).");
      }
      return {
        result: mobilise({
          contract_sum: Number(contractSum),
          distance_km: Number(distance),
          trips: Number(trips),
          cost_per_km: Number(costPerKm),
          establishment_pct: Number(pct) / 100,
          minimum_fee: Number(minimum),
          distance_unit: distanceUnit,
        }),
        error: null as string | null,
        missing: false,
      };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? error.message : "Enter valid figures.",
        missing: false,
      };
    }
  }, [contractSum, distance, trips, costPerKm, pct, minimum, distanceUnit]);

  const r = computed.result;
  const money = (value: number) =>
    `${symbol}${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

  return (
    <ToolShell route="/mobilisation">
      <Container className="pb-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <section
            aria-labelledby="inputs"
            className="rounded-2xl border border-border/60 bg-card p-5"
          >
            <h2 id="inputs" className="text-lg font-bold text-foreground">
              Contract and haulage
            </h2>
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className={labelClass}>Contract sum ({symbol})</span>
                <input
                  type="number"
                  className={inputClass}
                  value={contractSum}
                  onChange={(e) => setContractSum(e.target.value)}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className={labelClass}>
                    Distance one way ({distanceUnit})
                  </span>
                  <input
                    type="number"
                    className={inputClass}
                    value={distance}
                    onChange={(e) => setDistance(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Round trips</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={trips}
                    onChange={(e) => setTrips(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>
                    Cost per {distanceUnit === "mi" ? "mile" : "km"} ({symbol})
                  </span>
                  <input
                    type="number"
                    className={inputClass}
                    value={costPerKm}
                    onChange={(e) => setCostPerKm(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Establishment (%)</span>
                  <input
                    type="number"
                    step="0.1"
                    className={inputClass}
                    value={pct}
                    onChange={(e) => setPct(e.target.value)}
                  />
                </label>
              </div>
              <label className="block">
                <span className={labelClass}>Distance unit</span>
                <select
                  className={inputClass}
                  value={distanceUnit}
                  onChange={(e) => {
                    const next = e.target.value === "mi" ? "mi" : "km";
                    if (next === distanceUnit) return;
                    // Keep the same journey and the same haulage bill: the
                    // distance converts and the rate converts inversely.
                    const factor = next === "mi" ? 1 / KM_PER_MILE : KM_PER_MILE;
                    const convert = (v: string, f: number) =>
                      v.trim() === "" || !Number.isFinite(Number(v))
                        ? v
                        : String(Math.round(Number(v) * f * 100) / 100);
                    setDistance((v) => convert(v, factor));
                    setCostPerKm((v) => convert(v, 1 / factor));
                    setDistanceUnit(next);
                  }}
                >
                  <option value="km">Kilometres</option>
                  <option value="mi">Miles</option>
                </select>
              </label>
              <label className="block">
                <span className={labelClass}>
                  Minimum establishment fee ({symbol})
                </span>
                <input
                  type="number"
                  className={inputClass}
                  value={minimum}
                  onChange={(e) => setMinimum(e.target.value)}
                />
              </label>
            </div>
          </section>

          <section aria-labelledby="results" className="space-y-4">
            <h2 id="results" className="text-lg font-bold text-foreground">
              Mobilisation cost
            </h2>
            {computed.missing && (
              <p className="rounded-xl border border-border/60 bg-muted/30 p-4 text-sm text-muted-foreground">
                Enter your contract sum and your haulier's rate per{" "}
                {distanceUnit === "mi" ? "mile" : "km"} in {code}. There is no
                default for them outside naira; use the figures from your own
                contract and quote.
              </p>
            )}
            {computed.error && (
              <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
                {computed.error}
              </p>
            )}
            {r && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Stat
                    label="Transport"
                    value={money(r.transport_cost)}
                    unit="round trips"
                  />
                  <Stat
                    label="Establishment"
                    value={money(r.establishment_cost)}
                    unit="allowance"
                  />
                  <Stat
                    label="Total mobilisation"
                    value={money(r.total_cost)}
                    unit=""
                  />
                  <Stat
                    label="As a share of the contract"
                    value={(r.percent_of_contract * 100).toFixed(2)}
                    unit="%"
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
                    The establishment percentage defaults to the middle of the 1
                    to 3 per cent range mobilisation allowances sit in for
                    building work. It is yours to set, and the floor keeps a
                    small contract from getting an allowance that cannot pay for
                    a site office.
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
