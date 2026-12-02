import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { formatByCode } from "@/lib/international/currency-format";
import { useLanguage } from "@/lib/i18n";
import {
  buildFullBuildingSample,
  buildHomeSamples,
} from "@/lib/home/bungalow-sample";

/**
 * The homepage's worked examples: a whole 2 bedroom bungalow, costed.
 *
 * Every figure is produced by the engines and the bundled price book at build
 * time (see src/lib/home/bungalow-sample.ts), so the numbers a visitor reads
 * here are the numbers the calculators return, and the same block is rendered
 * into the prerendered HTML. Nothing on this section is typed in by hand, and
 * there is no illustrative rate anywhere in it.
 *
 * The paint calculator sample that follows this section is the fourth example;
 * it stays interactive because paint is the tool most visitors arrive for.
 */
export default function WorkedSamples() {
  const { t } = useLanguage();
  const sample = buildHomeSamples();
  const full = buildFullBuildingSample();
  const money = (value: number) => formatByCode(value, sample.currency);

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
              {t("A 2 bedroom bungalow, costed by the calculators")}
            </span>
          }
          subtitle={t(
            "The same building measured three ways: a full cost breakdown in three finish tiers, the blockwork on its own, and the ceiling. Every quantity comes from the engine the calculator page runs, priced from the bundled price book for the market, with the verification date shown.",
          )}
        />

        {/* ── Sample 1: the full building, ground floor to roof ─────────── */}
        <div className="mx-auto mt-12 max-w-5xl overflow-hidden rounded-2xl border border-border bg-card shadow-sm dark:border-white/10 dark:bg-background">
          <div className="border-b border-border px-5 py-4 dark:border-white/10">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {t("Sample 1 · Build to roof, full building cost")}
            </p>
            <h3 className="mt-1 font-display text-xl font-bold text-foreground dark:text-primary-foreground">
              {full.building.label}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {full.building.rooms} {t("rooms")} · {full.building.lengthM} ×{" "}
              {full.building.widthM} m · {full.building.floorAreaM2} m²{" "}
              {t("floor")} · {full.building.wallAreaM2} m² {t("walls")} ·{" "}
              {full.openings.doors} {t("doors")} · {full.openings.windows}{" "}
              {t("windows")}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {t(
                "From site and foundation through ground floor, walls, structural frame and roof, then plastering, ceiling and paint. Structure and quantities come from the Build-to-Roof engine and the finishing engines, priced from the engine's Nigerian reference rates and the bundled price book.",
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
                      `${tier.label} full building total ${money(tier.pricedTotal)}`,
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
                    <th scope="col" key={tier.key} className="py-1 text-right">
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
                    <th scope="row" className="py-1.5 text-left font-medium">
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
                    {t("Total, priced stages")}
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
              {money(full.plastering.cost)} ({full.plastering.areaM2} m²,{" "}
              {full.plastering.cementBags} {t("bags")}, {full.plastering.sandM3}{" "}
              m³ {t("sand")}) · {t("structure rates")}:{" "}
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

        {/* ── Samples 2 and 3: the two takeoffs the breakdown is built from ── */}
        <div className="mx-auto mt-6 grid max-w-5xl gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm dark:border-white/10 dark:bg-background">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {t("Sample 2 · Masonry and blockwork")}
            </p>
            <h3 className="mt-1 font-display text-lg font-bold text-foreground dark:text-primary-foreground">
              {sample.blockwork.blockName}
            </h3>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">{t("Blocks")}</dt>
                <dd className="font-bold">
                  {sample.blockwork.blocks.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("Blocks per m²")}</dt>
                <dd className="font-bold">{sample.blockwork.blocksPerM2}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">
                  {t("Cement for mortar")}
                </dt>
                <dd className="font-bold">
                  {sample.blockwork.cementBags} × 50 kg
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("Sharp sand")}</dt>
                <dd className="font-bold">{sample.blockwork.sandM3} m³</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm">
              <span className="text-muted-foreground">
                {t("Blockwork total")}:{" "}
              </span>
              <span className="font-bold text-brand-purple">
                {money(sample.blockwork.cost)}
              </span>
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {t(
                "Blocks are counted on the jointed module at a 10 mm joint over the measured wall area, with 5% waste. Mortar is the engine's own joint volume at",
              )}{" "}
              {sample.blockwork.mortarMix}.
            </p>
            <Link
              to="/masonry-calculator"
              className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-purple hover:underline"
            >
              {t("Run your own blockwork takeoff")}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm dark:border-white/10 dark:bg-background">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {t("Sample 3 · POP ceiling")}
            </p>
            <h3 className="mt-1 font-display text-lg font-bold text-foreground dark:text-primary-foreground">
              {t("Standard ceiling over")} {sample.ceiling.areaM2} m²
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
            "Prices are the bundled book's verified retail rows for this market, with the verification date on every rate. Where a market has no verified price, the line is shown as unpriced rather than estimated. Quantities are estimates from the engines, not a fixed-price quotation: confirm sizes and rates with your supplier before ordering.",
          )}
        </p>
      </Container>
    </section>
  );
}
