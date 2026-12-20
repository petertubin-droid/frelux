/**
 * Commercial terms for the professional-standard BOQ export, taken from
 * the quote the visitor just generated.
 *
 * The standard export used to add 5% preliminaries, 10% overheads &
 * profit, a 5% contingency fallback and 5% retention that the generated
 * quote never contained, and it left out the quote's VAT and volatility
 * buffer. The same bill then printed two different grand totals. The
 * standard document now carries exactly the quote's own lines:
 *
 * - preliminaries, overheads & profit and retention are 0: they are
 *   contract terms the visitor has not entered, so none is invented;
 * - contingency is the quote's contingency plus its market volatility
 *   buffer (both are charged on the subtotal);
 * - tax is the quote's own tax amount, named for the selected market.
 */
import type { BoqCommercials } from "@/lib/finance/boq-standard";
import type { BoqTotals } from "@/lib/estimation/boq-engine";
import { boqTaxLabel } from "@/lib/estimation/boq-tax-label";

export function standardCommercialsFromQuote(
  totals: BoqTotals,
  marketCode: string,
): BoqCommercials {
  const allowances =
    (totals.contingency_amount ?? 0) + (totals.volatility_amount ?? 0);
  const contingencyPercent =
    totals.subtotal > 0
      ? Math.round((allowances / totals.subtotal) * 100 * 1e6) / 1e6
      : 0;
  const net = totals.subtotal + allowances;
  const taxCode = boqTaxLabel(marketCode).short;
  return {
    preliminariesPercent: 0,
    overheadProfitPercent: 0,
    contingencyPercent,
    retentionPercent: 0,
    taxResult:
      totals.vat_amount === null
        ? null
        : {
            status: "calculated",
            lineResults: [],
            totals: {
              net,
              tax: totals.vat_amount,
              gross: net + totals.vat_amount,
            },
            provenance: [
              {
                rateId: "boq-quote",
                taxCode,
                marketCode,
                jurisdictionCode: null,
                rate: totals.vat_rate ?? 0,
                effectiveFrom: "",
                effectiveTo: null,
                sourceUrl: "",
                reviewedAt: "",
                reviewerId: "",
              },
            ],
            warnings: [],
          },
  };
}
