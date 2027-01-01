import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Download } from "lucide-react";

import { useSeo } from "@/lib/seo";
import {
  CEMENT_REPORT_PATH,
  buildCementReport,
  cementReportCitation,
  cementReportCsv,
  cementReportMeta,
  editionLabel,
  formatCheckDate,
} from "@/lib/price-report/cement-price-report";

const num = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

/**
 * The cement price report: one table other sites can cite, built from the
 * verified catalogue rows. See src/lib/price-report/cement-price-report.ts for
 * what gets in and what is left out.
 */
export default function CementPriceReport() {
  const report = useMemo(() => buildCementReport(), []);
  const meta = cementReportMeta(report);
  const citation = cementReportCitation(report);
  const [copied, setCopied] = useState(false);

  useSeo({
    title: meta.title,
    description: meta.description,
    canonicalPath: CEMENT_REPORT_PATH,
  });

  const csvHref = useMemo(
    () => `data:text/csv;charset=utf-8,${encodeURIComponent(cementReportCsv(report))}`,
    [report],
  );

  async function copyCitation() {
    try {
      await navigator.clipboard.writeText(citation);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-purple dark:text-brand-purple-lighter">
        Price report · {editionLabel(report.edition)}
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold text-foreground sm:text-4xl">
        Cement prices by country
      </h1>
      <p className="mt-3 max-w-3xl text-base text-muted-foreground">
        What one bag of cement costs in {report.rows.length} countries, in each country's own currency and per
        kilogram. Prices were checked between{" "}
        <time dateTime={report.oldestCheck}>{formatCheckDate(report.oldestCheck)}</time> and{" "}
        <time dateTime={report.newestCheck}>{formatCheckDate(report.newestCheck)}</time>, and each row names its
        retailer or survey.
      </p>

      <div className="mt-5 flex flex-wrap gap-3">
        <a
          href={csvHref}
          download={`frelux-cement-prices-${report.edition}.csv`}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Download aria-hidden="true" className="h-4 w-4" />
          Download CSV
        </a>
        <Link
          to="/material-price-index"
          className="inline-flex min-h-10 items-center rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted"
        >
          Full material price index
        </Link>
      </div>

      <div className="mt-8 overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[760px] text-left text-sm">
          <caption className="sr-only">Retail price of a bag of cement by country</caption>
          <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2">Country</th>
              <th scope="col" className="px-3 py-2">Product</th>
              <th scope="col" className="px-3 py-2 text-right">Bag</th>
              <th scope="col" className="px-3 py-2 text-right">Price per bag</th>
              <th scope="col" className="px-3 py-2 text-right">Price per kg</th>
              <th scope="col" className="px-3 py-2">Checked</th>
              <th scope="col" className="px-3 py-2">Source</th>
            </tr>
          </thead>
          <tbody>
            {report.rows.map((r) => (
              <tr key={r.market} data-testid={`cement-row-${r.market}`} className="border-t border-border align-top">
                <th scope="row" className="px-3 py-2 font-semibold text-foreground">{r.country}</th>
                <td className="px-3 py-2 text-foreground">{r.product}</td>
                <td className="px-3 py-2 text-right tabular-nums" title={`Bag size from the ${r.bagBasis}`}>
                  {num(r.bagKg)} kg
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{r.currency} {num(r.price)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.currency} {num(r.pricePerKg)}</td>
                <td className="px-3 py-2 whitespace-nowrap">
                  <time dateTime={r.verifiedAt}>{formatCheckDate(r.verifiedAt)}</time>
                </td>
                <td className="px-3 py-2 text-xs text-muted-foreground">
                  {r.sourceUrl ? (
                    <a href={r.sourceUrl} rel="nofollow noopener noreferrer" target="_blank" className="underline">
                      {r.source}
                    </a>
                  ) : (
                    r.source
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section aria-labelledby="cement-method" className="mt-10 max-w-3xl">
        <h2 id="cement-method" className="font-display text-xl font-bold text-foreground">How these prices were gathered</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>Every figure is a retail price from the FRELUX production catalogue, with the retailer or survey it was read from and the day it was checked.</li>
          <li>Rows the catalogue marks as an indicative band or unverified are left out.</li>
          <li>Prices are not converted between currencies, because no dated exchange rate is recorded with them.</li>
          <li>The bag size comes from the source note, then the product name, then the country's standard bag. The price per kilogram is the bag price divided by that size.</li>
          <li>Prices differ by city, retailer and week. Check with a local supplier before you buy.</li>
        </ul>
        {report.excluded.length > 0 && (
          <p className="mt-4 text-sm text-muted-foreground" data-testid="cement-excluded">
            Not in this edition:{" "}
            {report.excluded.map((e, i) => (
              <span key={e.market}>
                {e.country} ({e.reason}){i < report.excluded.length - 1 ? ", " : "."}
              </span>
            ))}
          </p>
        )}
      </section>

      <section aria-labelledby="cement-cite" className="mt-10 max-w-3xl rounded-xl border border-border bg-card p-5">
        <h2 id="cement-cite" className="font-display text-xl font-bold text-foreground">Cite this report</h2>
        <p className="mt-2 text-sm text-muted-foreground">Free to quote and republish with a credit to FRELUX.</p>
        <p className="mt-3 rounded-md bg-muted/60 p-3 font-mono text-xs text-foreground" data-testid="cement-citation">
          {citation}
        </p>
        <button
          type="button"
          onClick={copyCitation}
          className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted"
        >
          {copied ? <Check aria-hidden="true" className="h-4 w-4" /> : <Copy aria-hidden="true" className="h-4 w-4" />}
          {copied ? "Copied" : "Copy citation"}
        </button>
        <span role="status" aria-live="polite" className="sr-only">
          {copied ? "Citation copied" : ""}
        </span>
      </section>

      <p className="mt-8 text-sm text-muted-foreground">
        Working out how much cement a wall needs? Use the{" "}
        <Link to="/masonry-calculator" className="font-semibold text-primary underline">block and cement calculator</Link>.
      </p>
    </div>
  );
}
