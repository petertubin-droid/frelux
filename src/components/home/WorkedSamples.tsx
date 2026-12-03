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
            {/* ── Sample 1: priced-stage estimate ─────────── */}
            <div className="mx-auto mt-12 max-w-5xl overflow-hidden rounded-2xl border border-border bg-card shadow-sm dark:border-white/10 dark:bg-background">
              <div className="border-b border-border px-5 py-4 dark:border-white/10">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  {t("Sample 1 · Build-to-roof reference estimate")}
                </p>
                <h3 className="mt-1 font-display text-xl font-bold text-foreground dark:text-primary-foreground">
                  {full.building.label}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {full.building.rooms} {t("rooms")} ·{" "}
                  {length(full.building.lengthM).value} ×{" "}
                  {length(full.building.widthM).value} {length(1).unit} ·{" "}
                  {area(full.building.floorAreaM2).value} {area(1).unit}{" "}
                  {t("floor")} · {area(full.building.wallAreaM2).value}{" "}
                  {area(1).unit} {t("walls")} · {full.openings.doors}{" "}
                  {t("doors")} · {full.openings.windows} {t("windows")}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {t(
                    "The whole building, not just the shell: site and foundation, ground floor, walls and roof, then plastering, ceiling, floor tiling, plumbing, electrical and paint. Every one of those stages is sized by the same FRELUX calculator the tools run. Stages this market has no verified rate for are counted, shown with their quantities, and kept out of the priced total rather than guessed. Room sizes drive the tiling and ceiling takeoffs, lintels are cast over every counted opening, and roof timber is priced from the engine's schedule. Structural frame design, reinforcement, formwork and opening schedules still need project documents.",
                  )}
                </p>
              </div>

              <div className="space-y-5 px-5 py-6">
                {full.tiers.map((tier) => {
                  const maxTotal = Math.max(
                    ...full.tiers.map((entry) => entry.pricedTotal),
                  );
                  return (
                    <div key={tier.key}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold text-foreground dark:text-primary-foreground">
                          {t(tier.label)}
                        </p>
                        <p className="text-sm font-bold text-brand-purple">
                          {money(tier.pricedTotal)}
                        </p>
                      </div>
                      <div
                        className="mt-2 flex h-6 w-full overflow-hidden rounded-md bg-muted"
                        role="img"
                        aria-label={t(
                          `${tier.label} priced-stage estimate ${money(tier.pricedTotal)}`,
                        )}
                      >
                        <div
                          className="bg-brand-purple"
                          style={{
                            width: `${(tier.pricedTotal / maxTotal) * 100}%`,
                          }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {tier.stages
                          .filter((stage) => stage.priced)
                          .map(
                            (stage) =>
                              `${t(stage.label)} ${money(stage.total ?? 0)}`,
                          )
                          .join(" · ")}
                      </p>
                      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
                        {[
                          {
                            label: t("Cement"),
                            value: `${tier.totals.cementBags} ${t("bags")}`,
                          },
                          {
                            label: t("Sharp sand"),
                            value: `${volume(tier.totals.sandM3).value} ${volume(1).unit}`,
                          },
                          {
                            label: t("Granite"),
                            value: `${volume(tier.totals.graniteM3).value} ${volume(1).unit}`,
                          },
                          {
                            label: t("Blocks"),
                            value: `${tier.totals.blocks} ${t("pcs")}`,
                          },
                          {
                            label: t("Roofing sheets"),
                            value: `${tier.totals.roofingSheets} ${t("pcs")}`,
                          },
                          {
                            label: t("Floor tiles"),
                            value: `${tier.totals.tileBoxes} ${t("boxes")}`,
                          },
                          {
                            label: t("Materials"),
                            value: money(tier.totals.materialsCost),
                          },
                          {
                            label: t("Labour"),
                            value: money(tier.totals.labourCost),
                          },
                        ].map((item) => (
                          <div
                            key={item.label}
                            className="flex justify-between gap-2 border-b border-border/50 pb-0.5"
                          >
                            <dt className="text-muted-foreground">
                              {item.label}
                            </dt>
                            <dd className="font-semibold text-foreground">
                              {item.value}
                            </dd>
                          </div>
                        ))}
                      </dl>
                      <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                        {t("Not in the total")}:{" "}
                        {tier.unpriced
                          .map((item) => `${item.label} (${item.detail})`)
                          .join("; ")}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t(tier.note)}
                      </p>
                    </div>
                  );
                })}

                <table className="w-full text-sm">
                  <caption className="sr-only">
                    {t(
                      "Bill of quantities by stage for the 2 bedroom bungalow, in the three finish tiers",
                    )}
                  </caption>
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th scope="col" className="py-1">
                        {t("Stage")}
                      </th>
                      {full.tiers.map((tier) => (
                        <th
                          scope="col"
                          key={tier.key}
                          className="py-1 text-right"
                        >
                          {t(tier.label)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {full.tiers[0].stages.map((stage, index) => (
                      <tr
                        key={stage.key}
                        className="border-t border-border/60 dark:border-white/10"
                      >
                        <th
                          scope="row"
                          className="py-1.5 text-left font-medium"
                        >
                          {t(stage.label)}
                        </th>
                        {full.tiers.map((tier) => {
                          const row = tier.stages[index];
                          return (
                            <td key={tier.key} className="py-1.5 text-right">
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
                    <tr className="border-t border-border font-semibold dark:border-white/10">
                      <th scope="row" className="py-2 text-left">
                        {t("Total, priced stages only")}
                      </th>
                      {full.tiers.map((tier) => (
                        <td
                          key={tier.key}
                          className="py-2 text-right text-brand-purple"
                        >
                          {money(tier.pricedTotal)}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                </table>

                <p className="text-xs text-muted-foreground">
                  {t("Structure to roof")}: {money(full.structure.grandTotal)}{" "}
                  {t("from the Build-to-Roof engine")} · {t("plastering")}{" "}
                  {money(full.plastering.cost)} (
                  {area(full.plastering.areaM2).value} {area(1).unit},{" "}
                  {full.plastering.cementBags} {t("bags")},{" "}
                  {volume(full.plastering.sandM3).value} {volume(1).unit}{" "}
                  {t("sand")}) · {t("structure rates")}:{" "}
                  {full.structure.priceSource} · {full.structure.priceDate}
                </p>
                <details className="rounded-lg border border-border/70 px-3 py-2 text-xs dark:border-white/10">
                  <summary className="cursor-pointer font-medium text-foreground">
                    {t("Paint quantities, unit prices and sources")}
                  </summary>
                  <div className="mt-3 space-y-3">
                    {full.tiers.map((tier) => {
                      const stage = tier.stages.find(
                        (entry) => entry.key === "walls",
                      );
                      return (
                        <div key={tier.key}>
                          <p className="font-semibold">{t(tier.label)}</p>
                          {stage?.lines.map((line) => (
                            <p
                              key={`${tier.key}-${line.label}`}
                              className="mt-1 text-muted-foreground"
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
                  <dt className="text-muted-foreground">{t("Sheathing and board")}</dt>
                  <dd className="font-bold">
                    {sample.walls.lines
                      .filter(
                        (line) =>
                          line.unit === "sheets",
                      )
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
              {t("Sample 3 · POP ceiling")}
            </p>
            <h3 className="mt-1 font-display text-lg font-bold text-foreground dark:text-primary-foreground">
              {t("Standard ceiling over")} {area(sample.ceiling.areaM2).value}{" "}
              {area(1).unit}
            </h3>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">{t("Gypsum boards")}</dt>
                <dd className="font-bold">{sample.ceiling.boards}</dd>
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
            "This worked example is priced in NGN only. Rate provenance is shown per line; FRELUX Matt and Satin prices were owner-provided and are not independently verified. Frame design, roof carpentry, and openings remain excluded where no approved schedule or quote is available. Engine quantities and assumed paint coverage must be verified before use.",
          )}
        </p>
      </Container>
    </section>
  );
}
