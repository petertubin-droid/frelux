import { Download, FileText, QrCode, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { useLanguage } from "@/lib/i18n";
import {
  PAYMENT_RAILS,
  SAMPLE_BOQ_LINES,
  SAMPLE_BOQ_PDF_PATH,
  SAMPLE_BOQ_SUBTOTAL,
  SAMPLE_BOQ_UNPRICED_COUNT,
  formatSampleMoney,
} from "@/lib/sample-boq";

/**
 * A worked example of the document the site sells, not a screenshot of one.
 *
 * The two behaviours a buyer needs to trust before uploading measurements are
 * visible in the table itself: a line with no verified price is shown as
 * unpriced and left out of the subtotal, and the tax line says it has not been
 * determined rather than inventing a rate. The same numbers appear in the
 * downloadable PDF, which scripts/generate-sample-boq.mjs writes from the same
 * data.
 */
export default function SampleBoq() {
  const { t } = useLanguage();
  const { ref, isVisible } = useScrollReveal<HTMLDivElement>();

  return (
    <section
      aria-labelledby="sample-boq-heading"
      className="bg-muted/40 py-20 dark:bg-card/40 sm:py-24"
    >
      <div
        ref={ref}
        className={`transition-opacity duration-500 ${
          isVisible ? "opacity-100" : "opacity-0"
        }`}
      >
        <SectionHeading
          align="center"
          label={t("Sample output")}
          title={
            <span id="sample-boq-heading">
              {t("What a bill of quantities looks like")}
            </span>
          }
          subtitle={t(
            "Every line shows the material, the quantity, the unit and the rate, with the working beside it. This example is illustrative: the rates show the layout, not current market prices.",
          )}
        />

        <Container className="mt-10">
          <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-border bg-card shadow-sm dark:border-white/10 dark:bg-background">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 dark:border-white/10">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground dark:text-primary-foreground">
                <FileText
                  aria-hidden="true"
                  className="h-4 w-4 text-brand-purple"
                />
                {t("Sample bill of quantities")}
              </div>
              <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                {t("Illustrative example")}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-sm">
                <caption className="sr-only">
                  {t(
                    "Sample bill of quantities showing four priced lines and one unpriced line, with a subtotal that excludes the unpriced line and tax that has not been determined",
                  )}
                </caption>
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground dark:border-white/10">
                    <th scope="col" className="px-5 py-3 font-medium">
                      {t("Material")}
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-3 text-right font-medium"
                    >
                      {t("Qty")}
                    </th>
                    <th scope="col" className="px-3 py-3 font-medium">
                      {t("Unit")}
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-3 text-right font-medium"
                    >
                      {t("Rate")}
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3 text-right font-medium"
                    >
                      {t("Line total")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {SAMPLE_BOQ_LINES.map((line) => {
                    const priced = line.rate !== null;
                    return (
                      <tr
                        key={line.material}
                        className="border-b border-border/60 last:border-0 dark:border-white/5"
                      >
                        <th
                          scope="row"
                          className={`px-5 py-3 text-left font-normal ${
                            priced
                              ? "text-foreground dark:text-primary-foreground"
                              : "text-muted-foreground"
                          }`}
                        >
                          {line.material}
                        </th>
                        <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">
                          {line.qty}
                        </td>
                        <td className="px-3 py-3 text-muted-foreground">
                          {line.unit}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">
                          {priced
                            ? formatSampleMoney(line.rate as number)
                            : t("unpriced")}
                        </td>
                        <td className="px-5 py-3 text-right tabular-nums text-foreground dark:text-primary-foreground">
                          {priced
                            ? formatSampleMoney(
                                line.qty * (line.rate as number),
                              )
                            : t("not in subtotal")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border bg-muted/50 dark:border-white/10 dark:bg-card/60">
                    <th
                      scope="row"
                      colSpan={4}
                      className="px-5 py-3 text-left font-semibold text-foreground dark:text-primary-foreground"
                    >
                      {t("Subtotal, priced lines only")}
                    </th>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums text-foreground dark:text-primary-foreground">
                      {formatSampleMoney(SAMPLE_BOQ_SUBTOTAL)}
                    </td>
                  </tr>
                  <tr>
                    <th
                      scope="row"
                      colSpan={4}
                      className="px-5 py-3 text-left font-normal text-muted-foreground"
                    >
                      {t("Tax")}
                    </th>
                    <td className="px-5 py-3 text-right font-mono text-xs text-muted-foreground">
                      tax_not_determined
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="grid gap-4 border-t border-border px-5 py-5 dark:border-white/10 sm:grid-cols-3">
              <div className="flex items-start gap-2 text-xs text-muted-foreground">
                <ShieldCheck
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand-purple"
                />
                <span>
                  {t(
                    `${SAMPLE_BOQ_UNPRICED_COUNT} line has no verified price, so it is shown as unpriced and kept out of the subtotal instead of being guessed.`,
                  )}
                </span>
              </div>
              <div className="flex items-start gap-2 text-xs text-muted-foreground">
                <FileText
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand-purple"
                />
                <span>
                  {t(
                    "Tax is never assumed. The total is stated before tax until you apply the rate that applies to your project.",
                  )}
                </span>
              </div>
              <div className="flex items-start gap-2 text-xs text-muted-foreground">
                <QrCode
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand-purple"
                />
                <span>
                  {t(
                    "Turn on verification before exporting and the PDF carries a QR code and a Bitcoin anchored fingerprint of the document.",
                  )}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-4 border-t border-border px-5 py-5 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {t("Pay in local currency or Bitcoin")}
                </p>
                <ul className="mt-2 flex flex-wrap items-center gap-2">
                  {PAYMENT_RAILS.map((rail) => (
                    <li
                      key={rail}
                      className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground dark:border-white/10 dark:bg-card"
                    >
                      {rail}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <a
                  href={SAMPLE_BOQ_PDF_PATH}
                  download
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-border px-5 py-2.5 text-sm font-semibold text-card-foreground transition-colors hover:border-brand-purple hover:text-brand-purple dark:border-white/10 dark:text-muted-foreground/70 dark:hover:border-brand-purple-lighter dark:hover:text-brand-purple-lighter"
                >
                  <Download aria-hidden="true" className="h-4 w-4" />
                  {t("Download the sample PDF")}
                </a>
                <Link
                  to="/boq-generator/"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  <FileText aria-hidden="true" className="h-4 w-4" />
                  {t("Build your own BOQ")}
                </Link>
              </div>
            </div>
          </div>
        </Container>
      </div>
    </section>
  );
}
