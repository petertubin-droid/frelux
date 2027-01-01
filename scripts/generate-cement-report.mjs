// Writes the cement price report for the build-time SEO scripts.
//
// The prerenderer cannot import TypeScript, so this writes the report the app
// builds into a plain module prerender.mjs can read. Run it after any price
// book change:
//
//   npx tsx --tsconfig tsconfig.app.json scripts/generate-cement-report.mjs
//
// src/lib/price-report/__tests__/cement-price-report.test.ts fails if this
// file and buildCementReport() disagree.
import { writeFileSync } from "node:fs";

import {
  buildCementReport,
  cementReportHtml,
  cementReportMeta,
} from "@/lib/price-report/cement-price-report";

const report = buildCementReport();
const meta = cementReportMeta(report);
const out =
  "// GENERATED FILE. Do not edit by hand.\n" +
  "// Regenerate with: npx tsx --tsconfig tsconfig.app.json scripts/generate-cement-report.mjs\n" +
  `export const CEMENT_REPORT_EDITION = ${JSON.stringify(report.edition)};\n` +
  `export const CEMENT_REPORT_TITLE = ${JSON.stringify(meta.title)};\n` +
  `export const CEMENT_REPORT_DESCRIPTION = ${JSON.stringify(meta.description)};\n` +
  `export const CEMENT_REPORT_HTML = ${JSON.stringify(cementReportHtml(report))};\n`;
writeFileSync(new URL("./lib/cement-price-report.mjs", import.meta.url), out);
console.log(`cement report ${report.edition}: ${report.rows.length} rows`);
