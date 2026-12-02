import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { formatByCode } from "@/lib/international/currency-format";
import { useLanguage } from "@/lib/i18n";
import { buildHomeSamples } from "@/lib/home/bungalow-sample";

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

        {/* ── Sample 1: the cost breakdown chart ───────────────────────── */}
        <div className="mx-auto mt-12 max-w-5xl overflow-hidden rounded-2xl border border-border bg-card shadow-sm dark:border-white/10 dark:bg-background">
          <div className="border-b border-border px-5 py-4 dark:border-white/10">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {t("Sample 1 · Full building cost breakdown")}
            </p>
            <h3 className="mt-1 font-display text-xl font-bold text-foreground dark:text-primary-foreground">
              {sample.building.label}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("Rooms")}: {sample.building.rooms} · {t("Walls")}:{" "}
              {sample.building.wallAreaM2.toLocaleString()} m² · {t("Floor")}:{" "}
              {sample.building.floorAreaM2.toLocaleString()} m² ·{" "}
              {t("Wall height")}: {sample.building.wallHeightM} m ·{" "}
              {t("Measured by the building preset")}
            </p>
          </div>

          <div className="space-y-5 px-5 py-6">
            {sample.tiers.map((tier) => (
              <div key={tier.key}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground dark:text-primary-foreground">
                    {t(tier.label)}
                  </p>
                  <p className="text-sm font-bold text-brand-purple">
                    {money(tier.total)}
                  </p>
                </div>
                <div
                  className="mt-2 flex h-7 w-full overflow-hidden rounded-md bg-muted"
                  role="img"
                  aria-label={t(
                    `${tier.label} tier total ${money(tier.total)}, split across blockwork, ceiling and wall paint`,
                  )}
                >
                  {tier.packages.map((pkg) => (
                    <div
                      key={pkg.key}
                      className={
                        packageColours[pkg.key] ?? "bg-muted-foreground"
                      }
                      style={{ width: `${(pkg.total / maxTotal) * 100}%` }}
                      title={`${packageLabels[pkg.key] ?? pkg.label}: ${money(pkg.total)}`}
                    />
                  ))}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {tier.packages
                    .map(
                      (pkg) =>
                        `${packageLabels[pkg.key] ?? pkg.label} ${money(pkg.total)}`,
                    )
                    .join(" · ")}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t(tier.note)}
                </p>
              </div>
            ))}

            <div className="flex flex-wrap items-center gap-4 border-t border-border pt-4 text-xs text-muted-foreground dark:border-white/10">
              {sample.tiers[0].packages.map((pkg) => (
                <span
                  key={pkg.key}
                  className="inline-flex items-center gap-1.5"
                >
                  <span
                    className={`inline-block h-2.5 w-2.5 rounded-sm ${packageColours[pkg.key] ?? "bg-muted-foreground"}`}
                    aria-hidden="true"
                  />
                  {packageLabels[pkg.key] ?? pkg.label}
                </span>
              ))}
              <span className="ml-auto">
                {t("Priced in")} {sample.currency} · {sample.priceBookVersion}
              </span>
            </div>

            <table className="w-full text-sm">
              <caption className="sr-only">
                {t(
                  "Cost by package and finish tier for the 2 bedroom bungalow",
                )}
              </caption>
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="py-1">
                    {t("Package")}
                  </th>
                  {sample.tiers.map((tier) => (
                    <th scope="col" key={tier.key} className="py-1 text-right">
                      {t(tier.label)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {["structure", "ceiling", "walls"].map((key) => (
                  <tr
                    key={key}
                    className="border-t border-border/60 dark:border-white/10"
                  >
                    <th scope="row" className="py-1.5 text-left font-medium">
                      {packageLabels[key]}
                    </th>
                    {sample.tiers.map((tier) => {
                      const pkg = tier.packages.find((p) => p.key === key);
                      return (
                        <td key={tier.key} className="py-1.5 text-right">
                          {pkg ? money(pkg.total) : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border font-semibold dark:border-white/10">
                  <th scope="row" className="py-2 text-left">
                    {t("Total")}
                  </th>
                  {sample.tiers.map((tier) => (
                    <td
                      key={tier.key}
                      className="py-2 text-right text-brand-purple"
                    >
                      {money(tier.total)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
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
