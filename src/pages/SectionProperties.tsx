import { useMemo, useState } from "react";
import AdSlot from "@/components/ui/AdSlot";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import {
  EFFECTIVE_LENGTH_FACTOR,
  columnBuckling,
  sectionProperties,
  type EndCondition,
  type SectionKind,
} from "@/lib/engineering/section-properties";

/**
 * Section properties and column buckling, in one place.
 *
 * The two questions are asked together on site: what are the properties of this
 * section, and will it carry the load as a column at this length. Splitting them
 * across two pages forces the reader to carry I and r across by hand.
 */

const DEFAULTS = {
  kind: "rectangle" as SectionKind,
  b: 150,
  h: 300,
  t: 10,
  tw: 8,
  tf: 12,
  d: 200,
  length: 4000,
  end: "pinned_pinned" as EndCondition,
  e_gpa: 200,
  fy: 275,
};

const KIND_LABELS: { id: SectionKind; label: string }[] = [
  { id: "rectangle", label: "Rectangle" },
  { id: "circle", label: "Circle" },
  { id: "hollow_rectangle", label: "Hollow rectangle" },
  { id: "i_section", label: "I section" },
];

const END_LABELS: { id: EndCondition; label: string }[] = [
  { id: "pinned_pinned", label: "Pinned both ends (K 1.0)" },
  { id: "fixed_fixed", label: "Fixed both ends (K 0.5)" },
  { id: "fixed_pinned", label: "Fixed base, pinned top (K 0.7)" },
  { id: "fixed_free", label: "Cantilever, free top (K 2.0)" },
];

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

export default function SectionProperties() {
  const [kind, setKind] = useState<SectionKind>(DEFAULTS.kind);
  const [b, setB] = useState(String(DEFAULTS.b));
  const [h, setH] = useState(String(DEFAULTS.h));
  const [t, setT] = useState(String(DEFAULTS.t));
  const [tw, setTw] = useState(String(DEFAULTS.tw));
  const [tf, setTf] = useState(String(DEFAULTS.tf));
  const [d, setD] = useState(String(DEFAULTS.d));
  const [length, setLength] = useState(String(DEFAULTS.length));
  const [end, setEnd] = useState<EndCondition>(DEFAULTS.end);
  const [eGpa, setEGpa] = useState(String(DEFAULTS.e_gpa));
  const [fy, setFy] = useState(String(DEFAULTS.fy));

  const computed = useMemo(() => {
    try {
      const section = sectionProperties({
        kind,
        b: Number(b),
        h: Number(h),
        t: Number(t),
        tw: Number(tw),
        tf: Number(tf),
        d: Number(d),
      });
      const buckling = columnBuckling({
        section,
        e_modulus: Number(eGpa) * 1000,
        length: Number(length),
        end_condition: end,
        yield_strength: Number(fy),
      });
      return { section, buckling, error: null as string | null };
    } catch (error) {
      return {
        section: null,
        buckling: null,
        error:
          error instanceof Error ? error.message : "Enter valid dimensions.",
      };
    }
  }, [kind, b, h, t, tw, tf, d, length, end, eGpa, fy]);

  const k = EFFECTIVE_LENGTH_FACTOR[end];

  return (
    <ToolShell route="/section-properties">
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
              Section and column
            </h2>
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className={labelClass}>Section type</span>
                <select
                  className={inputClass}
                  value={kind}
                  onChange={(event) =>
                    setKind(event.target.value as SectionKind)
                  }
                >
                  {KIND_LABELS.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              {kind === "circle" ? (
                <label className="block">
                  <span className={labelClass}>Diameter (mm)</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={d}
                    onChange={(e) => setD(e.target.value)}
                  />
                </label>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className={labelClass}>Width B (mm)</span>
                    <input
                      type="number"
                      className={inputClass}
                      value={b}
                      onChange={(e) => setB(e.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Depth H (mm)</span>
                    <input
                      type="number"
                      className={inputClass}
                      value={h}
                      onChange={(e) => setH(e.target.value)}
                    />
                  </label>
                </div>
              )}

              {kind === "hollow_rectangle" && (
                <label className="block">
                  <span className={labelClass}>Wall thickness (mm)</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={t}
                    onChange={(e) => setT(e.target.value)}
                  />
                </label>
              )}

              {kind === "i_section" && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className={labelClass}>Web thickness (mm)</span>
                    <input
                      type="number"
                      className={inputClass}
                      value={tw}
                      onChange={(e) => setTw(e.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Flange thickness (mm)</span>
                    <input
                      type="number"
                      className={inputClass}
                      value={tf}
                      onChange={(e) => setTf(e.target.value)}
                    />
                  </label>
                </div>
              )}

              <label className="block">
                <span className={labelClass}>Column length (mm)</span>
                <input
                  type="number"
                  className={inputClass}
                  value={length}
                  onChange={(e) => setLength(e.target.value)}
                />
              </label>
              <label className="block">
                <span className={labelClass}>End condition</span>
                <select
                  className={inputClass}
                  value={end}
                  onChange={(event) =>
                    setEnd(event.target.value as EndCondition)
                  }
                >
                  {END_LABELS.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className={labelClass}>E (GPa)</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={eGpa}
                    onChange={(e) => setEGpa(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Yield (N/mm²)</span>
                  <input
                    type="number"
                    className={inputClass}
                    value={fy}
                    onChange={(e) => setFy(e.target.value)}
                  />
                </label>
              </div>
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

            {computed.section && (
              <section
                aria-labelledby="properties"
                className="rounded-2xl border border-border/60 bg-card p-5"
              >
                <h2
                  id="properties"
                  className="text-lg font-bold text-foreground dark:text-primary-foreground"
                >
                  Section properties
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Stat
                    label="Area"
                    value={computed.section.area.toFixed(0)}
                    unit="mm²"
                  />
                  <Stat
                    label="Second moment of area I"
                    value={computed.section.inertia.toFixed(0)}
                    unit="mm⁴"
                  />
                  <Stat
                    label="Section modulus Z"
                    value={computed.section.modulus.toFixed(0)}
                    unit="mm³"
                  />
                  <Stat
                    label="Radius of gyration r"
                    value={computed.section.gyration.toFixed(2)}
                    unit="mm"
                  />
                  <Stat
                    label="Minor axis I"
                    value={computed.section.inertia_minor.toFixed(0)}
                    unit="mm⁴"
                  />
                  <Stat
                    label="Minor axis Z"
                    value={computed.section.modulus_minor.toFixed(0)}
                    unit="mm³"
                  />
                  <Stat
                    label="Minor axis r"
                    value={computed.section.gyration_minor.toFixed(2)}
                    unit="mm"
                  />
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  I, Z and r are about the strong axis at mid depth; the minor
                  axis figures are about the vertical centre line. Z is I
                  divided by half the depth (or half the width for the minor
                  axis), and r is the square root of I over the area.
                </p>
              </section>
            )}

            {computed.buckling && (
              <section
                aria-labelledby="buckling"
                className="rounded-2xl border border-border/60 bg-card p-5"
              >
                <h2
                  id="buckling"
                  className="text-lg font-bold text-foreground dark:text-primary-foreground"
                >
                  Column buckling
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Stat
                    label="Effective length factor K"
                    value={k.toFixed(1)}
                    unit=""
                  />
                  <Stat
                    label="Effective length KL"
                    value={computed.buckling.effective_length.toFixed(0)}
                    unit="mm"
                  />
                  <Stat
                    label="Buckles about"
                    value={
                      computed.buckling.axis === "minor"
                        ? "Minor axis"
                        : "Either axis"
                    }
                    unit={`r ${computed.buckling.gyration.toFixed(2)} mm`}
                  />
                  <Stat
                    label="Slenderness KL/r"
                    value={computed.buckling.slenderness.toFixed(1)}
                    unit=""
                  />
                  <Stat
                    label="Euler critical load"
                    value={computed.buckling.critical_load_kn.toFixed(1)}
                    unit="kN"
                  />
                  <Stat
                    label="Critical stress"
                    value={computed.buckling.critical_stress.toFixed(1)}
                    unit="N/mm²"
                  />
                </div>
                <p className="mt-3 text-sm text-muted-foreground">
                  {!(Number(fy) > 0)
                    ? "Enter the yield strength to see whether the column yields or buckles first."
                    : computed.buckling.yields_before_buckling
                    ? `The Euler stress exceeds the ${Number(fy).toFixed(0)} N/mm² yield strength, so this column yields before it buckles: a stocky column is governed by squash, not by the Euler curve.`
                    : `The Euler stress is below the ${Number(fy).toFixed(0)} N/mm² yield strength, so buckling governs at this length.`}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  The Euler load is for a column with no restraint between its
                  ends, buckling about its weaker axis. It is the elastic
                  upper bound, not a design resistance: a code check (for
                  example EN 1993-1-1 or AISC 360) reduces it for imperfections
                  and inelastic buckling, and a licensed engineer must verify
                  anything that gets built.
                </p>
              </section>
            )}

            <AdSlot slotKey="calculator_native" className="mt-2" />
          </div>
        </div>
      </Container>
    </ToolShell>
  );
}
