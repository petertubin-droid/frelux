import { useEffect, useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { formatByCode } from "@/lib/international/currency-format";
import { useLanguage } from "@/lib/i18n";
import { useMarket } from "@/lib/international/market-context";
import {
  buildFullBuildingSample,
  buildHomeSamples,
  type FullBuildingTier,
  type SampleRateResolver,
} from "@/lib/home/bungalow-sample";
import { marketSampleResolver } from "@/lib/home/market-sample-rates";
import {
  sampleArea,
  sampleCementBag,
  sampleLength,
  sampleUnitSystem,
  sampleVolume,
} from "@/lib/home/sample-units";

/**
 * Nigeria-reference worked examples. Quantities use the listed takeoff engines;
 * prices are not global, and design-dependent scope remains explicitly excluded.
 */
/**
 * What each stage contains, in the reader's terms. A BOQ row that says
 * "Site & Foundation" leaves a first-time builder guessing, and the caption is
 * where the sample earns its trust.
 */
const STAGE_CAPTIONS: Record<string, string> = {
  "btr-site_preparation": "Excavation, footing, hardcore and DPC",
  "btr-ground_floor": "Blinding, sand filling and the ground slab",
  "btr-walls": "Blocks, mortar, columns and beams",
  lintels: "Cast over every counted opening",
  "btr-roofing": "Timber, sheets, ridge caps and fascia",
  "btr-overhead": "Site labour, supervision and 5% contingency",
  plastering: "Both faces, 12 mm, 1:4 mix",
  ceiling: "Boards, channels, cornice and skim",
  tiling: "600 × 600 floor tiles on adhesive, graded by tier",
  plumbing: "Suites, pipe runs and drainage",
  electrical: "Points, board, sub-main and earthing",
  walls: "Primer and two coats of emulsion",
  openings: "Doors, windows and ironmongery, graded by tier",
};

export default function WorkedSamples() {
  const { t } = useLanguage();
  const { market, marketCode } = useMarket();

  // The visitor's own recorded rates, fetched once per market. Until they
  // arrive the bundled book answers, so the section never blocks the page.
  const [rates, setRates] = useState<SampleRateResolver | null>(null);
  useEffect(() => {
    let alive = true;
    setRates(null);
    marketSampleResolver(marketCode).then((resolver) => {
      if (alive) setRates(() => resolver);
    });
    return () => {
      alive = false;
    };
  }, [marketCode]);

  const sample = useMemo(
    () => buildHomeSamples(marketCode, rates),
    [marketCode, rates],
  );

  // The stage-by-stage build-to-roof view needs a full verified book for the
  // market. Where there is none it is not shown at all, rather than shown with
  // zero prices that would read as a real estimate.
  const full = useMemo(() => {
    try {
      return buildFullBuildingSample(marketCode, rates);
    } catch {
      return null;
    }
  }, [marketCode, rates]);
  // The quantity band reads the middle tier, the specification most buyers
  // actually build.
  const standard = full
    ? (full.tiers.find((tier) => tier.key === "standard") ?? full.tiers[0])
    : null;
  // The priced branch only renders when `full` exists, and every sample carries
  // an economy, standard and luxury tier, so this is never null where it is read.
  const standardTier = standard as FullBuildingTier;
  const money = (value: number) => formatByCode(value, sample.currency);
  const units = sampleUnitSystem(marketCode);
  const length = (metres: number) => sampleLength(metres, units);
  const area = (sqMetres: number) => sampleArea(sqMetres, units);
  const volume = (cubicMetres: number) => sampleVolume(cubicMetres, units);
  const bagLabel = sampleCementBag(units);

  const maxTotal = Math.max(...sample.tiers.map((tier) => tier.total));
  const packageColours: Record<string, string> = {
    structure: "bg-brand-purple",
    ceiling: "bg-accent-cyan",
    walls: "bg-amber-500",
  };
  const packageLabels: Record<string, string> = {
    structure: t("Blockwork and floor slab"),
    ceiling: t("Ceiling"),
    walls: t("Wall paint"),
  };

  return (
    <section
      aria-labelledby="worked-samples-heading"
      className="bg-background py-20 sm:py-24"
    >
      <Container>
        <SectionHeading
          align="center"
          label={t("Worked examples")}
          title={
            <span id="worked-samples-heading">
              {`${sample.building.label}, ${t("costed by the calculators")}`}
            </span>
          }
          subtitle={t(
            "Three finish tiers for this market's own two bedroom type, with separate blockwork and ceiling takeoffs. Quantities come from the listed engines, rates come from the prices recorded for this market, and stages with no recorded rate are shown with their quantities and kept out of the total. This is not a construction design or a complete priced BOQ.",
          )}
        />

        <p className="mx-auto mt-6 max-w-5xl rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm text-muted-foreground">
          {sample.tiers.some((tier) => tier.total > 0)
            ? `${market.countryName}: ${sample.currency}. ${t(
                "Every rate is the price recorded for this market, and any stage without one is shown unpriced rather than guessed. Indicative only, not a design or a complete priced BOQ.",
              )}`
            : `${market.countryName}: ${t(
                "this market has no recorded material prices yet, so the sample shows measured quantities without a priced total. The calculators still size the work.",
              )}`}
        </p>

        {full ? (
          <>
            {/* ── Sample 1: the whole building, priced ─────────── */}
            <div className="mx-auto mt-12 max-w-5xl overflow-hidden rounded-3xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(15,23,42,0.05),0_24px_60px_-24px_rgba(15,23,42,0.25)] dark:border-white/10 dark:bg-background">
              <div className="border-b border-border/70 bg-muted/30 px-6 py-6 sm:px-8 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-purple">
                      {t("Sample 1 · Full building, ground floor to roof")}
                    </p>
                    <h3 className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground dark:text-primary-foreground">
                      {full.building.label}
                    </h3>
                    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
                      <span>
                        {full.building.rooms} {t("rooms")}
                      </span>
                      <span aria-hidden className="text-border">
                        ·
                      </span>
                      <span>
                        {length(full.building.lengthM).value} ×{" "}
                        {length(full.building.widthM).value} {length(1).unit}
                      </span>
                      <span aria-hidden className="text-border">
                        ·
                      </span>
                      <span>
                        {area(full.building.floorAreaM2).value} {area(1).unit}{" "}
                        {t("floor")}
                      </span>
                      <span aria-hidden className="text-border">
                        ·
                      </span>
                      <span>
                        {area(full.building.wallAreaM2).value} {area(1).unit}{" "}
                        {t("walls")}
                      </span>
                      <span aria-hidden className="text-border">
                        ·
                      </span>
                      <span>
                        {full.openings.doors} {t("doors")} ·{" "}
                        {full.openings.windows} {t("windows")}
                      </span>
                    </p>
                  </div>
                  <span className="rounded-full border border-border/80 bg-background px-3 py-1 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                    {t("13 stages priced")}
                  </span>
                </div>
              </div>

              <div className="px-6 py-6 sm:px-8">
                {/* Tier summary */}
                <div className="grid gap-3 sm:grid-cols-3">
                  {full.tiers.map((tier) => {
                    const maxTotal = Math.max(
                      ...full.tiers.map((entry) => entry.pricedTotal),
                    );
                    const perM2 =
                      full.building.floorAreaM2 > 0
                        ? tier.pricedTotal / full.building.floorAreaM2
                        : null;
                    return (
                      <div
                        key={tier.key}
                        className="rounded-2xl border border-border/80 bg-gradient-to-b from-background to-muted/40 p-5 dark:border-white/10 dark:from-background dark:to-white/[0.04]"
                      >
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                          {t(tier.label)}
                        </p>
                        <p className="mt-3 font-display text-[22px] font-bold leading-none tracking-tight tabular-nums text-foreground sm:text-[26px] dark:text-primary-foreground">
                          {money(tier.pricedTotal)}
                        </p>
                        <p className="mt-2 text-[12px] text-muted-foreground">
                          {perM2 ? (
                            <>
                              {money(perM2)} {t("per m²")} ·{" "}
                            </>
                          ) : null}
                          {tier.stages.filter((stage) => stage.priced).length}{" "}
                          {t("stages")}
                        </p>
                        <div
                          className="mt-4 h-[3px] w-full overflow-hidden rounded-full bg-border/70"
                          role="img"
                          aria-label={t(
                            `${tier.label} full building estimate ${money(tier.pricedTotal)}`,
                          )}
                        >
                          <div
                            className="h-full rounded-full bg-brand-purple"
                            style={{
                              width: `${(tier.pricedTotal / maxTotal) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bill of quantities */}
                <div className="mt-8 overflow-hidden rounded-2xl border border-border/80 dark:border-white/10">
                  <div
                    className="overflow-x-auto"
                    role="region"
                    aria-label={t("Bill of quantities by stage, scrollable")}
                    tabIndex={0}
                  >
                    <table className="w-full min-w-[540px] border-collapse text-sm">
                      <caption className="sr-only">
                        {t(
                          "Bill of quantities by stage for the 2 bedroom bungalow, in the three finish tiers",
                        )}
                      </caption>
                      <thead>
                        <tr className="bg-foreground text-background dark:bg-white/[0.08] dark:text-primary-foreground">
                          <th
                            scope="col"
                            className="px-3 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.14em] sm:px-5"
                          >
                            {t("Stage")}
                          </th>
                          {full.tiers.map((tier) => (
                            <th
                              scope="col"
                              key={tier.key}
                              className="px-5 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.14em]"
                            >
                              {t(tier.label)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60 dark:divide-white/10">
                        {full.tiers[0].stages.map((stage, index) => (
                          <tr
                            key={stage.key}
                            className="transition-colors hover:bg-muted/40 dark:hover:bg-white/[0.03]"
                          >
                            <th scope="row" className="px-5 py-3 text-left">
                              <span className="block text-[13px] font-semibold text-foreground dark:text-primary-foreground">
                                {t(stage.label)}
                              </span>
                              {STAGE_CAPTIONS[stage.key] ? (
                                <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">
                                  {t(STAGE_CAPTIONS[stage.key])}
                                </span>
                              ) : null}
                            </th>
                            {full.tiers.map((tier) => {
                              const row = tier.stages[index];
                              return (
                                <td
                                  key={tier.key}
                                  className="px-5 py-3 text-right align-middle text-[13px] tabular-nums text-foreground dark:text-primary-foreground"
                                >
                                  {row.priced && row.total !== null
                                    ? money(row.total)
                                    : t("rate required")}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-border bg-muted/50 dark:border-white/15 dark:bg-white/[0.05]">
                          <th
                            scope="row"
                            className="px-3 py-4 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:px-5"
                          >
                            {t("Total, every stage")}
                          </th>
                          {full.tiers.map((tier) => (
                            <td
                              key={tier.key}
                              className="px-5 py-4 text-right font-display text-[15px] font-bold tabular-nums text-brand-purple"
                            >
                              {money(tier.pricedTotal)}
                            </td>
                          ))}
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                  {/* Three priced columns do not fit a phone. Rather than clip
                      the luxury column, the table scrolls and says so. */}
                  <p className="flex items-center justify-end gap-1 border-t border-border/70 px-3 py-2 text-[11px] font-medium text-muted-foreground sm:hidden dark:border-white/10">
                    {t("Swipe to compare tiers")}
                    <span aria-hidden="true">→</span>
                  </p>
                </div>

                {/* Quantities the buyer shops for */}
                <div className="mt-8">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    {t("What you buy, standard tier")}
                  </p>
                  <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border/80 bg-border/60 sm:grid-cols-3 lg:grid-cols-6 dark:border-white/10 dark:bg-white/10">
                    {[
                      {
                        label: t("Cement"),
                        value: `${standardTier.totals.cementBags}`,
                        unit: t("bags"),
                      },
                      {
                        label: t("Blocks"),
                        value: `${standardTier.totals.blocks}`,
                        unit: t("pcs"),
                      },
                      {
                        label: t("Sharp sand"),
                        value: volume(standardTier.totals.sandM3).value,
                        unit: volume(1).unit,
                      },
                      {
                        label: t("Granite"),
                        value: volume(standardTier.totals.graniteM3).value,
                        unit: volume(1).unit,
                      },
                      {
                        label: t("Roofing sheets"),
                        value: `${standardTier.totals.roofingSheets}`,
                        unit: t("pcs"),
                      },
                      {
                        label: t("Floor tiles"),
                        value: `${standardTier.totals.tileBoxes}`,
                        unit: t("boxes"),
                      },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="bg-card px-4 py-3.5 dark:bg-background"
                      >
                        <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                          {item.label}
                        </dt>
                        <dd className="mt-1.5 font-display text-lg font-bold leading-none tabular-nums text-foreground dark:text-primary-foreground">
                          {item.value}
                          <span className="ml-1 text-[11px] font-medium text-muted-foreground">
                            {item.unit}
                          </span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                {/* Provenance and the one remaining gap */}
                <div className="mt-6 flex flex-col gap-3 border-t border-border/70 pt-5 text-[12px] text-muted-foreground sm:flex-row sm:items-start sm:justify-between dark:border-white/10">
                  <p className="max-w-2xl">
                    {t("Structure to roof")}:{" "}
                    <span className="font-semibold text-foreground dark:text-primary-foreground">
                      {money(full.structure.grandTotal)}
                    </span>{" "}
                    {t("from the Build-to-Roof engine")} · {t("plastering")}{" "}
                    {money(full.plastering.cost)} · {t("rates")}:{" "}
                    {full.structure.priceSource} · {full.structure.priceDate}
                  </p>
                  <p className="max-w-sm sm:text-right">
                    {t("Not in the total")}:{" "}
                    {standardTier.unpriced.map((item) => item.label).join(", ")}{" "}
                    ({t("needs a project design schedule")})
                  </p>
                </div>

                <details className="mt-4 rounded-xl border border-border/70 px-4 py-3 text-xs dark:border-white/10">
                  <summary className="cursor-pointer text-[12px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {t("How this estimate is built")}
                  </summary>
                  <div className="mt-4 space-y-4 text-[12px] leading-relaxed text-muted-foreground">
                    <p>
                      {t(
                        "The whole building, not just the shell: site and foundation, ground floor, walls and roof, then plastering, ceiling, floor tiling, plumbing, electrical and paint. Every stage is sized by the same FRELUX calculator the tools run, and plumbing and electrical are priced from the Buildocrat Nigeria rate book, dated 25 November 2026, whose installed rates already include material, waste and the tradesman's labour. Room sizes drive the tiling and ceiling takeoffs, lintels are cast over every counted opening, and roof timber is priced from the engine's schedule. Preliminaries and contingency are applied once, above the stages, so nothing is counted twice.",
                      )}
                    </p>
                    <p>
                      {t(
                        "Structural frame design, reinforcement and formwork still need a project engineer's schedule, which is why that one package is named below the total instead of being guessed.",
                      )}
                    </p>
                    <div className="space-y-3">
                      {full.tiers.map((tier) => {
                        const stage = tier.stages.find(
                          (entry) => entry.key === "walls",
                        );
                        return (
                          <div key={tier.key}>
                            <p className="font-semibold text-foreground dark:text-primary-foreground">
                              {t(tier.label)} · {t("paint")}
                            </p>
                            {stage?.lines.map((line) => (
                              <p
                                key={`${tier.key}-${line.label}`}
                                className="mt-1"
                              >
                                {line.label}: {line.quantity} {line.unit} ×{" "}
                                {line.rate === null
                                  ? t("unpriced")
                                  : `${money(line.rate)} each`}{" "}
                                ={" "}
                                {line.cost === null
                                  ? t("unpriced")
                                  : money(line.cost)}{" "}
                                · {line.basis} · {line.source}
                              </p>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </details>
              </div>
            </div>
          </>
        ) : (
          <div className="mx-auto mt-12 max-w-5xl rounded-2xl border border-border bg-card p-6 shadow-sm dark:border-white/10 dark:bg-background">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {t("Stage-by-stage estimate")}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {t(
                "The stage-by-stage build-to-roof view needs a verified price book for this market, and none is recorded yet. The measured quantities and the three finish tiers above are still this market's own building, and every calculator will size it without prices.",
              )}
            </p>
          </div>
        )}

        {/* ── Samples 2 and 3: the two takeoffs the breakdown is built from ── */}
        <div className="mx-auto mt-6 grid max-w-5xl gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm dark:border-white/10 dark:bg-background">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {sample.walls.system === "timber_frame"
                ? t("Sample 2 · Timber frame and drywall")
                : t("Sample 2 · Masonry and blockwork")}
            </p>
            <h3 className="mt-1 font-display text-lg font-bold text-foreground dark:text-primary-foreground">
              {sample.walls.label}
            </h3>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">
                  {sample.walls.system === "timber_frame"
                    ? t("Studs")
                    : t("Blocks")}
                </dt>
                <dd className="font-bold">
                  {sample.blockwork.blocks.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">
                  {sample.walls.system === "timber_frame"
                    ? t("Studs per m²")
                    : t("Blocks per m²")}
                </dt>
                <dd className="font-bold">{sample.blockwork.blocksPerM2}</dd>
              </div>
              {sample.walls.system === "timber_frame" ? (
                <div>
                  <dt className="text-muted-foreground">
                    {t("Sheathing and board")}
                  </dt>
                  <dd className="font-bold">
                    {sample.walls.lines
                      .filter((line) => line.unit === "sheets")
                      .map((line) => `${line.quantity} × ${line.label}`)
                      .join(" · ")}
                  </dd>
                </div>
              ) : (
                <div>
                  <dt className="text-muted-foreground">
                    {t("Cement for mortar")}
                  </dt>
                  <dd className="font-bold">
                    {sample.blockwork.cementBags} × {bagLabel}
                  </dd>
                </div>
              )}
              {sample.walls.system !== "timber_frame" && (
                <div>
                  <dt className="text-muted-foreground">{t("Sharp sand")}</dt>
                  <dd className="font-bold">
                    {volume(sample.blockwork.sandM3).value} {volume(1).unit}
                  </dd>
                </div>
              )}
            </dl>
            <p className="mt-3 text-sm">
              <span className="text-muted-foreground">
                {sample.walls.system === "timber_frame"
                  ? t("Frame and lining total")
                  : t("Blockwork total")}
                :{" "}
              </span>
              <span className="font-bold text-brand-purple">
                {money(sample.blockwork.cost)}
              </span>
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {sample.walls.note}
            </p>
            <Link
              to={
                sample.walls.system === "timber_frame"
                  ? "/tools/structure/concrete"
                  : "/masonry-calculator"
              }
              className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-purple hover:underline"
            >
              {sample.walls.system === "timber_frame"
                ? t("Run your own structural takeoff")
                : t("Run your own blockwork takeoff")}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm dark:border-white/10 dark:bg-background">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {sample.ceiling.system === "pop"
                ? t("Sample 3 · POP ceiling")
                : t("Sample 3 · Ceiling")}
            </p>
            <h3 className="mt-1 font-display text-lg font-bold text-foreground dark:text-primary-foreground">
              {t("Standard ceiling over")} {area(sample.ceiling.areaM2).value}{" "}
              {area(1).unit}
            </h3>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">
                  {t(sample.ceiling.headline.label)}
                </dt>
                <dd className="font-bold">
                  {sample.ceiling.headline.quantity}{" "}
                  {t(sample.ceiling.headline.unit)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("Ceiling total")}</dt>
                <dd className="font-bold text-brand-purple">
                  {money(sample.ceiling.cost)}
                </dd>
              </div>
            </dl>
            <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
              {sample.ceiling.lines.slice(0, 5).map((line) => (
                <li key={line.label} className="flex justify-between gap-3">
                  <span className="truncate">{line.label}</span>
                  <span className="whitespace-nowrap">
                    {line.quantity} {line.unit}
                    {line.cost !== null ? ` · ${money(line.cost)}` : ""}
                  </span>
                </li>
              ))}
            </ul>
            <Link
              to="/pop-ceiling-calculator"
              className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-purple hover:underline"
            >
              {t("Run your own ceiling takeoff")}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <p className="mx-auto mt-6 max-w-5xl text-xs text-muted-foreground">
          {t(
            "Rate provenance is shown per line; FRELUX Matt and Satin prices were owner-provided and are not independently verified. The three tiers buy different floor tiles, doors, windows, ceilings and paint, so they differ by the products, not by a percentage. Structural frame design stays excluded until an engineer's schedule is available. Engine quantities and assumed paint coverage must be verified before use.",
          )}
        </p>
      </Container>
    </section>
  );
}
