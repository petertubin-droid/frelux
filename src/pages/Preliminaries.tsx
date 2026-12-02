import { useMemo, useState } from "react";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import { preliminaries } from "@/lib/engineering/preliminaries";

/**
 * Preliminaries built up from a programme: time-related items costed by the
 * week, fixed items once, and percentage items against the measured works.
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

export default function Preliminaries() {
  const { symbol } = useDisplayCurrency();
  const [works, setWorks] = useState("25000000");
  const [weeks, setWeeks] = useState("24");
  const [staffCount, setStaffCount] = useState("2");
  const [staffRate, setStaffRate] = useState("180000");
  const [facilities, setFacilities] = useState("45000");
  const [standing, setStanding] = useState("0");
  const [insurance, setInsurance] = useState("0.5");
  const [bond, setBond] = useState("0");
  const [handover, setHandover] = useState("250000");

  const computed = useMemo(() => {
    try {
      return {
        result: preliminaries({
          measured_works_total: Number(works),
          weeks: Number(weeks),
          staff_count: Number(staffCount),
          staff_rate_per_week: Number(staffRate),
          facilities_per_week: Number(facilities),
          plant_standing_per_week: Number(standing),
          insurance_pct: Number(insurance),
          bond_pct: Number(bond),
          handover_allowance: Number(handover),
        }),
        error: null as string | null,
      };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? error.message : "Enter valid figures.",
      };
    }
  }, [
    works,
    weeks,
    staffCount,
    staffRate,
    facilities,
    standing,
    insurance,
    bond,
    handover,
  ]);

  const r = computed.result;
  const money = (value: number) =>
    `${symbol}${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

  return (
    <ToolShell route="/preliminaries">
      <Container className="pb-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <section
            aria-labelledby="inputs"
            className="rounded-2xl border border-border/60 bg-card p-5"
          >
            <h2 id="inputs" className="text-lg font-bold text-foreground">
              Works and programme
            </h2>
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className={labelClass}>Measured works ({symbol})</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={works}
                    onChange={(e) => setWorks(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Programme (weeks)</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={weeks}
                    onChange={(e) => setWeeks(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Site staff</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={staffCount}
                    onChange={(e) => setStaffCount(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Cost per staff per week</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={staffRate}
                    onChange={(e) => setStaffRate(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Facilities per week</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={facilities}
                    onChange={(e) => setFacilities(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Plant standing per week</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={standing}
                    onChange={(e) => setStanding(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Insurance (%)</span>
                  <input
                    type="number"
                    step="0.1"
                    className={inputClass}
                    value={insurance}
                    onChange={(e) => setInsurance(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Performance bond (%)</span>
                  <input
                    type="number"
                    step="0.1"
                    className={inputClass}
                    value={bond}
                    onChange={(e) => setBond(e.target.value)}
                  />
                </label>
              </div>
              <label className="block">
                <span className={labelClass}>
                  Cleaning and handover ({symbol})
                </span>
                <input
                  type="number"
                  className={inputClass}
                  value={handover}
                  onChange={(e) => setHandover(e.target.value)}
                />
              </label>
            </div>
          </section>

          <section aria-labelledby="results" className="space-y-4">
            <h2 id="results" className="text-lg font-bold text-foreground">
              Preliminaries build-up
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
                    label="Time-related"
                    value={money(r.time_related_total)}
                    unit="by the week"
                  />
                  <Stat
                    label="Fixed"
                    value={money(r.fixed_total)}
                    unit="once"
                  />
                  <Stat
                    label="Percentage"
                    value={money(r.percentage_total)}
                    unit="of the works"
                  />
                  <Stat
                    label="Total preliminaries"
                    value={money(r.total)}
                    unit=""
                  />
                  <Stat
                    label="As a share of the works"
                    value={(r.percent_of_works * 100).toFixed(2)}
                    unit="%"
                  />
                </div>
                <div className="overflow-hidden rounded-xl border border-border/60">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2">Item</th>
                        <th className="px-3 py-2">Basis</th>
                        <th className="px-3 py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.items.map((item) => (
                        <tr
                          key={item.label}
                          className="border-t border-border/50"
                        >
                          <td className="px-3 py-2 font-medium text-foreground">
                            {item.label}
                          </td>
                          <td className="px-3 py-2 text-muted-foreground">
                            {item.basis}
                          </td>
                          <td className="px-3 py-2 text-right text-foreground">
                            {money(item.amount)}
                          </td>
                        </tr>
                      ))}
                      {r.items.length === 0 && (
                        <tr>
                          <td
                            className="px-3 py-3 text-muted-foreground"
                            colSpan={3}
                          >
                            Add a programme length and at least one cost to
                            build up preliminaries.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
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
