/**
 * The sample bill of quantities, stated once.
 *
 * The document in public/samples/frelux-sample-boq.pdf and the table on the
 * homepage must show the same lines. src/lib/sample-boq.ts mirrors this data for
 * the app, and src/lib/__tests__/home-seo-parity.test.ts fails if the two drift.
 *
 * The figures are illustrative: they exist to show the layout, the treatment of
 * an unpriced line, and the fact that tax is not applied on its own.
 */
export const SAMPLE_LINES = [
  { material: "FRELUX Matt paint, 20 L pail", qty: 4, unit: "pail", rate: 50000 },
  { material: "Wall filler, 25 kg bag", qty: 6, unit: "bag", rate: 12500 },
  { material: "Sandpaper and abrasives", qty: 1, unit: "set", rate: null },
  { material: "Roller and paint tray", qty: 3, unit: "set", rate: 6000 },
  { material: "Painter labour", qty: 62, unit: "m2", rate: 1200 },
];

// jsPDF's built in fonts are WinAnsi and have no naira glyph, so the currency is
// written as a code rather than a symbol.
export const money = (value) =>
  "NGN " + value.toLocaleString("en-NG", { maximumFractionDigits: 0 });

export const pricedSubtotal = SAMPLE_LINES.reduce(
  (sum, line) => (line.rate === null ? sum : sum + line.qty * line.rate),
  0,
);

export const unpricedCount = SAMPLE_LINES.filter((l) => l.rate === null).length;
