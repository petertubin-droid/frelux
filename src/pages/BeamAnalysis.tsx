import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdSlot from "@/components/ui/AdSlot";
import Container from "@/components/ui/Container";
import PageHeader from "@/components/ui/PageHeader";
import { EstimateDisclaimer } from "@/components/calculators";
import { useBreadcrumbJsonLd, useSeo } from "@/lib/seo";
import { useLanguage } from "@/lib/i18n";
import {
  analyseBeam,
  rectangleInertia,
  type BeamAnalysis as BeamResult,
  type BeamSample,
  type BeamSupport,
} from "@/lib/engineering/beam-analysis";

/**
 * Beam analysis: reactions, shear, moment and deflection for a single span.
 *
 * The diagrams are drawn from the same samples the numbers come from, so a
 * reader can check a value on the chart against the figure printed beside it.
 */

const DEFAULTS = {
  span: 6,
  support: "simply_supported" as BeamSupport,
  udl: 12,
  point: 20,
  pointAt: 3,
  e_gpa: 200,
  width_mm: 150,
  depth_mm: 300,
};

function Chart({
  title,
  unit,
  samples,
  pick,
  peak,
}: {
  title: string;
  unit: string;
  samples: BeamSample[];
  pick: (sample: BeamSample) => number;
  peak: number;
}) {
  const width = 640;
  const height = 180;
  const padX = 34;
  const padY = 20;
  const values = samples.map(pick);
  const maxAbs = Math.max(peak, ...values.map((v) => Math.abs(v)), 1e-9);
  const xMax = samples.length > 0 ? samples[samples.length - 1].x : 1;
  const px = (x: number) => padX + (x / (xMax || 1)) * (width - padX * 2);
  const py = (v: number) =>
    padY + (1 - (v / maxAbs + 1) / 2) * (height - padY * 2);
  const points = samples
    .map(
      (sample) => `${px(sample.x).toFixed(1)},${py(pick(sample)).toFixed(1)}`,
    )
    .join(" ");
  const zeroY = py(0);

  return (
    <figure className="rounded-xl border border-border/60 bg-card p-4 dark:border-white/10">
      <figcaption className="mb-2 flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-foreground dark:text-primary-foreground">
          {title}
        </span>
        <span className="text-xs text-muted-foreground">
          peak {Math.abs(peak).toFixed(2)} {unit}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-40 w-full"
        role="img"
        aria-label={`${title} along the span, peak ${Math.abs(peak).toFixed(2)} ${unit}`}
      >
        <line
          x1={padX}
          y1={zeroY}
          x2={width - padX}
          y2={zeroY}
          className="stroke-border"
          strokeWidth="1"
        />
        <polyline
          points={points}
          fill="none"
          strokeWidth="2.5"
          className="stroke-brand-purple"
        />
        <text
          x={padX}
          y={height - 4}
          className="fill-muted-foreground text-[10px]"
        >
          0 m
        </text>
        <text
          x={width - padX}
          y={height - 4}
          textAnchor="end"
          className="fill-muted-foreground text-[10px]"
        >
          {xMax.toFixed(1)} m
        </text>
      </svg>
    </figure>
  );
}

function ResultRow({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border/50 py-2 last:border-0 dark:border-white/10">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold text-foreground dark:text-primary-foreground">
        {value}{" "}
        <span className="font-normal text-muted-foreground">{unit}</span>
      </span>
    </div>
  );
}

export default function BeamAnalysis() {
  const { t } = useLanguage();
  const [span, setSpan] = useState(String(DEFAULTS.span));
  const [support, setSupport] = useState<BeamSupport>(DEFAULTS.support);
  const [udl, setUdl] = useState(String(DEFAULTS.udl));
  const [point, setPoint] = useState(String(DEFAULTS.point));
  const [pointAt, setPointAt] = useState(String(DEFAULTS.pointAt));
  const [eGpa, setEGpa] = useState(String(DEFAULTS.e_gpa));
  const [width, setWidth] = useState(String(DEFAULTS.width_mm));
  const [depth, setDepth] = useState(String(DEFAULTS.depth_mm));

  useSeo({
    title: "Beam Analysis: Shear, Moment and Deflection | FRELUX",
    description:
      "Free beam analysis for a simply supported or cantilever span: reactions, shear force, bending moment and deflection, with the closed-form formula behind every figure and diagrams drawn from the same numbers.",
    canonicalPath: "/beam-analysis",
  });
  useBreadcrumbJsonLd([
    { name: "Construction Tools", path: "/construction-tools" },
    { name: "Beam Analysis", path: "/beam-analysis" },
  ]);

  const inertia = useMemo(
    () => rectangleInertia(Number(width) || 0, Number(depth) || 0),
    [width, depth],
  );

  const result: BeamResult = useMemo(
    () =>
      analyseBeam({
        span: Number(span),
        support,
        udl: Number(udl) || 0,
        pointLoads:
          Number(point) > 0 ? [{ p: Number(point), a: Number(pointAt) }] : [],
        e_gpa: Number(eGpa),
        i_mm4: inertia,
      }),
    [span, support, udl, point, pointAt, eGpa, inertia],
  );

  const inputClass =
    "mt-1 h-11 w-full rounded-lg border border-border/60 bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";
  const labelClass =
    "text-xs font-semibold uppercase tracking-wide text-muted-foreground";

  return (
    <>
      <PageHeader
        eyebrow={t("Structural analysis")}
        title={t("Beam Analysis")}
        subtitle="Reactions, shear, bending moment and deflection for one span, with the formula behind each figure and diagrams drawn from the same samples."
      />

      <Container className="pb-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
          <section className="rounded-xl border border-border/60 bg-card p-5 dark:border-white/10">
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              Inputs
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className={labelClass}>Span (m)</span>
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={span}
                  onChange={(event) => setSpan(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Support</span>
                <select
                  value={support}
                  onChange={(event) =>
                    setSupport(event.target.value as BeamSupport)
                  }
                  className={inputClass}
                >
                  <option value="simply_supported">Simply supported</option>
                  <option value="cantilever">Cantilever (fixed left)</option>
                </select>
              </label>
              <label className="block">
                <span className={labelClass}>Uniform load (kN/m)</span>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={udl}
                  onChange={(event) => setUdl(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Point load (kN)</span>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={point}
                  onChange={(event) => setPoint(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Point load at (m)</span>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={pointAt}
                  onChange={(event) => setPointAt(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className={labelClass}>E (GPa)</span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={eGpa}
                  onChange={(event) => setEGpa(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Width (mm)</span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={width}
                  onChange={(event) => setWidth(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Depth (mm)</span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={depth}
                  onChange={(event) => setDepth(event.target.value)}
                  className={inputClass}
                />
              </label>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              I = {inertia.toLocaleString()} mm⁴ from the rectangle above. Enter
              a section you intend to use; this tool analyses, it does not size
              the beam.
            </p>
          </section>

          <div>
            {!result.ok ? (
              <div
                className="rounded-xl border border-destructive/40 bg-destructive/5 p-5"
                role="alert"
              >
                <h2 className="text-sm font-bold text-destructive">
                  These inputs cannot be analysed
                </h2>
                <ul className="mt-2 list-disc pl-5 text-sm text-muted-foreground">
                  {result.errors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <>
                <section className="rounded-xl border border-border/60 bg-card p-5 dark:border-white/10">
                  <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
                    Results
                  </h2>
                  <div className="mt-3">
                    <ResultRow
                      label="Left reaction"
                      value={result.reactions.left.toFixed(2)}
                      unit="kN"
                    />
                    {support === "cantilever" ? (
                      <ResultRow
                        label="Fixed-end moment"
                        value={(result.fixity_moment ?? 0).toFixed(2)}
                        unit="kN·m"
                      />
                    ) : (
                      <ResultRow
                        label="Right reaction"
                        value={result.reactions.right.toFixed(2)}
                        unit="kN"
                      />
                    )}
                    <ResultRow
                      label="Largest shear"
                      value={result.max_shear.value.toFixed(2)}
                      unit={`kN at ${result.max_shear.at.toFixed(2)} m`}
                    />
                    <ResultRow
                      label="Largest moment"
                      value={result.max_moment.value.toFixed(2)}
                      unit={`kN·m at ${result.max_moment.at.toFixed(2)} m`}
                    />
                    <ResultRow
                      label="Largest deflection"
                      value={result.max_deflection.value.toFixed(2)}
                      unit={`mm at ${result.max_deflection.at.toFixed(2)} m`}
                    />
                    <ResultRow
                      label={`Span/${result.deflection_limit.ratio} guide`}
                      value={result.deflection_limit.value.toFixed(1)}
                      unit={
                        result.deflection_limit.pass
                          ? "mm, passed"
                          : "mm, exceeded"
                      }
                    />
                  </div>
                </section>

                <div className="mt-4 grid gap-4">
                  <Chart
                    title="Shear force"
                    unit="kN"
                    samples={result.samples}
                    pick={(sample) => sample.v}
                    peak={result.max_shear.value}
                  />
                  <Chart
                    title="Bending moment"
                    unit="kN·m"
                    samples={result.samples}
                    pick={(sample) => sample.m}
                    peak={result.max_moment.value}
                  />
                  <Chart
                    title="Deflection"
                    unit="mm"
                    samples={result.samples}
                    pick={(sample) => sample.d}
                    peak={result.max_deflection.value}
                  />
                </div>

                <section className="mt-4 rounded-xl border border-border/60 bg-card p-5 dark:border-white/10">
                  <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
                    How each figure was reached
                  </h2>
                  <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                    {result.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Closed-form linear elastic analysis. The deflection guide is
                    a serviceability check, not a code design check: a licensed
                    structural engineer must verify anything that gets built.{" "}
                    <Link
                      to="/structural-calculator"
                      className="font-semibold text-brand-purple underline-offset-2 hover:underline"
                    >
                      Size the section instead
                    </Link>
                    .
                  </p>
                </section>
              </>
            )}
          </div>
        </div>

        <AdSlot slotKey="calculator_native" className="mt-8" />
        <div className="mt-8">
          <EstimateDisclaimer />
        </div>
      </Container>
    </>
  );
}
