/**
 * The sample bill of quantities shown on the homepage.
 *
 * Mirrors scripts/lib/sample-boq.mjs, which also generates the downloadable PDF.
 * src/lib/__tests__/home-seo-parity.test.ts fails if the two ever disagree, so
 * the table on the page and the document cannot describe different numbers.
 *
 * The figures are illustrative and the section says so. What the section teaches
 * is the behaviour, not the amounts: an unpriced line stays unpriced and is kept
 * out of the subtotal, and tax is not applied until the person exporting sets a
 * rate.
 */

export interface SampleBoqLine {
  material: string;
  qty: number;
  unit: string;
  /** null means the market had no verified price, so the line is unpriced. */
  rate: number | null;
}

export const SAMPLE_BOQ_LINES: SampleBoqLine[] = [
  { material: "FRELUX Matt paint, 20 L pail", qty: 4, unit: "pail", rate: 50000 },
  { material: "Wall filler, 25 kg bag", qty: 6, unit: "bag", rate: 12500 },
  { material: "Sandpaper and abrasives", qty: 1, unit: "set", rate: null },
  { material: "Roller and paint tray", qty: 3, unit: "set", rate: 6000 },
  { material: "Painter labour", qty: 62, unit: "m2", rate: 1200 },
];

export const SAMPLE_BOQ_SUBTOTAL = SAMPLE_BOQ_LINES.reduce(
  (sum, line) => (line.rate === null ? sum : sum + line.qty * line.rate),
  0,
);

export const SAMPLE_BOQ_UNPRICED_COUNT = SAMPLE_BOQ_LINES.filter(
  (line) => line.rate === null,
).length;

/** The sample is quoted in one currency, written as a code for consistency. */
export const formatSampleMoney = (value: number) =>
  "NGN " + value.toLocaleString("en-NG", { maximumFractionDigits: 0 });

export const SAMPLE_BOQ_PDF_PATH = "/samples/frelux-sample-boq.pdf";

/**
 * Payment rails the platform actually has an edge function for. Naming a rail
 * here that has no checkout function would be a promise the site cannot keep,
 * so the parity test checks each of these against supabase/functions.
 */
export const PAYMENT_RAILS = [
  "Paystack",
  "Flutterwave",
  "NOWPayments",
  "BTCPay Server",
] as const;
