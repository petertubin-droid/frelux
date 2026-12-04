/**
 * Soil test classifier: turns results the user already has (sieve analysis,
 * Atterberg limits, SPT, shear strength) into a soil class, condition and a
 * preliminary foundation screening.
 *
 * Nothing here is saved or applied on its own. The user decides whether the
 * class or the preliminary bearing figure feeds the scenario comparison.
 */
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/shadcn/button";
import {
  classifySoil,
  resolveSoilBasis,
  screenFoundation,
  type BasedValue,
  type RegionalSoilEstimate,
  type SoilTestInput,
} from "@/lib/site-intelligence/soil-classification";
import { SOIL_DESCRIPTIONS } from "@/lib/engineering/foundation-calculator";

type FieldKey =
  | "percent_fines"
  | "percent_gravel"
  | "percent_passing_2mm"
  | "percent_passing_0425mm"
  | "d10_mm"
  | "d30_mm"
  | "d60_mm"
  | "liquid_limit"
  | "plastic_limit"
  | "moisture_content"
  | "spt_n"
  | "spt_energy_ratio"
  | "effective_stress_kpa"
  | "undrained_shear_kpa"
  | "unit_weight_kn_m3"
  | "groundwater_depth_m";

const GROUPS: Array<{ title: string; fields: Array<{ key: FieldKey; label: string; hint?: string }> }> = [
  {
    title: "Particle size (sieve analysis)",
    fields: [
      { key: "percent_fines", label: "Passing 0.075 mm (%)", hint: "Fines: silt and clay" },
      { key: "percent_gravel", label: "Retained on 4.75 mm (%)", hint: "Gravel fraction" },
      { key: "percent_passing_2mm", label: "Passing 2 mm (%)", hint: "Optional, for AASHTO" },
      { key: "percent_passing_0425mm", label: "Passing 0.425 mm (%)", hint: "Optional, for AASHTO" },
      { key: "d10_mm", label: "D10 (mm)" },
      { key: "d30_mm", label: "D30 (mm)" },
      { key: "d60_mm", label: "D60 (mm)" },
    ],
  },
  {
    title: "Plasticity (Atterberg limits)",
    fields: [
      { key: "liquid_limit", label: "Liquid limit (%)" },
      { key: "plastic_limit", label: "Plastic limit (%)" },
      { key: "moisture_content", label: "Natural moisture (%)" },
    ],
  },
  {
    title: "Strength and density",
    fields: [
      { key: "spt_n", label: "SPT N (blows/300 mm)" },
      { key: "spt_energy_ratio", label: "Hammer energy ratio (%)", hint: "Leave blank if N is already N60" },
      { key: "effective_stress_kpa", label: "Effective stress at test (kPa)", hint: "Optional, for (N1)60" },
      { key: "undrained_shear_kpa", label: "Undrained shear strength (kPa)", hint: "Vane, triaxial or penetrometer" },
      { key: "unit_weight_kn_m3", label: "Bulk unit weight (kN/m³)" },
      { key: "groundwater_depth_m", label: "Groundwater depth (m)" },
    ],
  },
];

const BASIS_LABEL: Record<BasedValue["basis"], string> = {
  measured: "measured",
  derived: "derived",
  correlation: "correlation estimate",
  typical: "typical value",
};

function Valued({ label, v, unit }: { label: string; v: BasedValue | null; unit: string }) {
  if (!v) return null;
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">
        {v.value} {unit}{" "}
        <span className="text-xs font-normal text-muted-foreground">({BASIS_LABEL[v.basis]})</span>
      </dd>
      <dd className="text-xs text-muted-foreground">{v.method}</dd>
    </div>
  );
}

export interface SoilTestClassifierProps {
  regional: RegionalSoilEstimate | null;
  userSelectionSlug: string | null;
  foundationDepthM: number | null;
  footingWidthM?: number | null;
  /** Called only when the user chooses to use the tested class. */
  onApplyClass?: (slug: string) => void;
  /** Called only when the user chooses to try the preliminary bearing figure. */
  onApplyBearing?: (kpa: number) => void;
}

export function SoilTestClassifier({
  regional,
  userSelectionSlug,
  foundationDepthM,
  footingWidthM,
  onApplyClass,
  onApplyBearing,
}: SoilTestClassifierProps) {
  const [values, setValues] = useState<Partial<Record<FieldKey, string>>>({});
  const [flags, setFlags] = useState({ non_plastic: false, organic: false, peat: false, lateritic: false });

  const input = useMemo<SoilTestInput>(() => {
    const out: SoilTestInput = { ...flags };
    for (const [k, raw] of Object.entries(values)) {
      if (raw == null || raw.trim() === "") continue;
      const n = Number(raw);
      (out as Record<string, unknown>)[k] = Number.isFinite(n) ? n : Number.NaN;
    }
    return out;
  }, [values, flags]);

  const entered = Object.values(values).some((v) => v && v.trim() !== "") || flags.peat || flags.lateritic;
  const result = useMemo(() => (entered ? classifySoil(input) : null), [entered, input]);
  const basis = useMemo(
    () => resolveSoilBasis({ tests: result, user_selection_slug: userSelectionSlug, regional }),
    [result, userSelectionSlug, regional],
  );
  const screening = useMemo(
    () =>
      screenFoundation({
        basis,
        tests: result,
        regional,
        foundation_depth_m: foundationDepthM,
        footing_width_m: footingWidthM ?? 1,
        groundwater_depth_m: input.groundwater_depth_m ?? null,
      }),
    [basis, result, regional, foundationDepthM, footingWidthM, input.groundwater_depth_m],
  );

  const set = (k: FieldKey) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((prev) => ({ ...prev, [k]: e.target.value }));

  return (
    <div className="space-y-4 rounded-xl border border-border/70 bg-card p-4" data-testid="soil-test-classifier">
      <div>
        <h3 className="text-base font-semibold">Classify from site test results</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter whatever results you have from a trial pit, borehole or lab sheet. The soil is classified with
          USCS (ASTM D2487) and AASHTO M 145. Strength values that come from correlations are labelled as estimates.
          Nothing is saved unless you apply it.
        </p>
      </div>

      {GROUPS.map((g) => (
        <fieldset key={g.title} className="space-y-2">
          <legend className="text-sm font-medium">{g.title}</legend>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {g.fields.map((f) => {
              const id = `soil-test-${f.key}`;
              return (
                <div key={f.key} className="flex flex-col gap-1">
                  <label htmlFor={id} className="text-xs text-muted-foreground">
                    {f.label}
                  </label>
                  <input
                    id={id}
                    type="number"
                    inputMode="decimal"
                    step="any"
                    value={values[f.key] ?? ""}
                    onChange={set(f.key)}
                    aria-describedby={f.hint ? `${id}-hint` : undefined}
                    className="h-9 rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                  {f.hint && (
                    <span id={`${id}-hint`} className="text-[11px] text-muted-foreground">
                      {f.hint}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Field log</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          {(
            [
              ["non_plastic", "Non-plastic fines"],
              ["organic", "Organic"],
              ["peat", "Peat"],
              ["lateritic", "Logged as laterite"],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={flags[k]}
                onChange={(e) => setFlags((prev) => ({ ...prev, [k]: e.target.checked }))}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div aria-live="polite" className="space-y-3">
        {!result && (
          <p className="text-sm text-muted-foreground">
            {regional
              ? `No test results yet. The regional profile records ${regional.classification_slug} ground, which is a screening estimate only.`
              : "No test results yet."}
          </p>
        )}

        {result && result.errors.length > 0 && (
          <ul role="alert" className="list-disc space-y-1 rounded-lg border border-destructive/40 bg-destructive/5 p-3 pl-6 text-sm text-destructive">
            {result.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}

        {result && result.errors.length === 0 && (
          <div className="space-y-3 rounded-lg border border-border/70 p-3">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">USCS</dt>
                <dd className="text-sm font-medium" data-testid="uscs-result">
                  {result.uscs ? `${result.uscs.symbol} · ${result.uscs.name}` : "Not enough data"}
                </dd>
              </div>
              {result.aashto && (
                <div>
                  <dt className="text-xs text-muted-foreground">AASHTO</dt>
                  <dd className="text-sm font-medium">
                    {result.aashto.group}
                    {result.aashto.group_index != null ? ` (GI ${result.aashto.group_index})` : ""}
                  </dd>
                </div>
              )}
              {result.plasticity_index != null && (
                <div>
                  <dt className="text-xs text-muted-foreground">Plasticity index</dt>
                  <dd className="text-sm font-medium">{result.plasticity_index}</dd>
                </div>
              )}
              {(result.density_state || result.consistency) && (
                <div>
                  <dt className="text-xs text-muted-foreground">Condition</dt>
                  <dd className="text-sm font-medium" data-testid="condition-result">
                    {result.density_state ?? result.consistency}
                  </dd>
                </div>
              )}
              {result.swell_potential && (
                <div>
                  <dt className="text-xs text-muted-foreground">Swell potential</dt>
                  <dd className="text-sm font-medium">{result.swell_potential}</dd>
                </div>
              )}
              {result.n60 != null && (
                <div>
                  <dt className="text-xs text-muted-foreground">N60{result.n1_60 != null ? " / (N1)60" : ""}</dt>
                  <dd className="text-sm font-medium">
                    {result.n60}
                    {result.n1_60 != null ? ` / ${result.n1_60}` : ""}
                  </dd>
                </div>
              )}
              <Valued label="Friction angle φ" v={result.strength.phi_deg} unit="°" />
              <Valued label="Undrained shear strength" v={result.strength.undrained_shear_kpa} unit="kPa" />
              <Valued label="Unit weight" v={result.strength.unit_weight_kn_m3} unit="kN/m³" />
            </dl>
            {result.foundation_soil_type && (
              <p className="text-sm">
                Foundation soil family: <strong>{SOIL_DESCRIPTIONS[result.foundation_soil_type]}</strong>
              </p>
            )}
            {result.missing.length > 0 && (
              <div className="text-sm">
                <p className="font-medium">To sharpen this result</p>
                <ul className="list-disc pl-5 text-muted-foreground">
                  {result.missing.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
            {result.notes.length > 0 && (
              <ul className="list-disc pl-5 text-sm text-muted-foreground">
                {result.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            )}
            {onApplyClass && result.classification_slug && result.classification_slug !== userSelectionSlug && (
              <Button type="button" variant="outline" size="sm" onClick={() => onApplyClass(result.classification_slug!)}>
                Use this class for the site
              </Button>
            )}
          </div>
        )}

        <div className="space-y-2 rounded-lg border border-border/70 p-3" data-testid="foundation-screening">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">Foundation screening</p>
            <span className="rounded-full border border-border px-2 py-0.5 text-xs">
              Investigation: {screening.investigation_priority}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{basis.explanation}</p>
          <ul className="space-y-1 text-sm">
            {screening.flags.map((f, i) => (
              <li
                key={`${f.key}-${i}`}
                className={
                  f.severity === "critical"
                    ? "text-destructive"
                    : f.severity === "caution"
                      ? "text-amber-700 dark:text-amber-400"
                      : "text-muted-foreground"
                }
              >
                {f.message}
              </li>
            ))}
          </ul>
          <p className="text-sm">
            Options worth comparing:{" "}
            {screening.candidate_foundations.map((c) => c.replace("_", " ")).join(", ")}
          </p>
          {screening.preliminary_bearing && (
            <div className="space-y-1 rounded-md bg-muted/40 p-2 text-sm">
              <p>
                Preliminary allowable bearing: <strong>{screening.preliminary_bearing.allowable_kpa} kPa</strong> (
                {screening.preliminary_bearing.width_m} m wide strip at {screening.preliminary_bearing.depth_m} m)
              </p>
              <p className="text-xs text-muted-foreground">{screening.preliminary_bearing.basis}</p>
              {onApplyBearing && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onApplyBearing(screening.preliminary_bearing!.allowable_kpa)}
                >
                  Try this figure in the scenarios
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default SoilTestClassifier;
