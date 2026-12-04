/**
 * Emits the crawlable body for /planning-approvals from the same jurisdiction
 * data the React page reads (src/lib/codes/planning-approvals.ts), so the
 * static page lists every authority, approval stage and setback status the
 * interactive guide shows. Nothing here is written by hand: if the data says
 * a setback figure is unpublished, the page says so too.
 *
 * Run: npm run planning:prerender
 */

import { mkdirSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import {
  NG_APPROVAL_CHAIN,
  NG_JURISDICTIONS,
  INTERNATIONAL_JURISDICTIONS,
  SETBACK_STATUS_LABEL,
  type PlanningJurisdiction,
} from "../src/lib/codes/planning-approvals";

const esc = (s: string) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const officeLabel = (j: PlanningJurisdiction) =>
  j.authorityStatus === "verified"
    ? `confirmed on its own portal${j.verifiedOn ? ` (${esc(j.verifiedOn)})` : ""}`
    : "confirm the office name before submitting";

const row = (place: string, j: PlanningJurisdiction) =>
  `<tr><td>${esc(place)}</td><td>${esc(j.authority)}</td><td>${officeLabel(j)}</td><td>${esc(
    SETBACK_STATUS_LABEL[j.setbackStatus],
  )}</td></tr>`;

const ng = [...NG_JURISDICTIONS].sort((a, b) =>
  (a.region ?? "").localeCompare(b.region ?? ""),
);
const intl = [...INTERNATIONAL_JURISDICTIONS].sort((a, b) =>
  a.country.localeCompare(b.country),
);
const statusCounts = (Object.keys(SETBACK_STATUS_LABEL) as Array<
  keyof typeof SETBACK_STATUS_LABEL
>)
  .map((k) => ({
    label: SETBACK_STATUS_LABEL[k],
    n: [...ng, ...intl].filter((j) => j.setbackStatus === k).length,
  }))
  .filter((c) => c.n > 0);

const table = (caption: string, firstCol: string, rows: string) =>
  `<table><caption>${esc(caption)}</caption><thead><tr><th scope="col">${firstCol}</th><th scope="col">Issuing authority</th><th scope="col">Office status</th><th scope="col">Setback figures</th></tr></thead><tbody>${rows}</tbody></table>`;

const html =
  `<main><h1>Building permit and setback guide</h1>` +
  `<nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; Planning approvals</nav>` +
  `<p>Who issues the building permit, the law they work under and every stage from plot check to certificate of fitness, for ${ng.length} Nigerian jurisdictions (every state and the FCT) and ${intl.length} other markets. Setback figures are given only where an authority publishes them; everywhere else the guide says where the figure comes from and that it must be confirmed in writing, rather than guessing it.</p>` +
  `<h2>The approval stages in Nigeria</h2>` +
  `<p>The certificate wording changes from state to state; the sequence does not.</p><ol>` +
  NG_APPROVAL_CHAIN.map(
    (s) => `<li><strong>${esc(s.step)}.</strong> ${esc(s.detail)}</li>`,
  ).join("") +
  `</ol>` +
  `<h2>Nigerian states and the FCT</h2>` +
  table(
    "Permit authority and setback status by Nigerian state",
    "State",
    ng.map((j) => row(j.region ?? j.country, j)).join(""),
  ) +
  `<h2>Other markets</h2>` +
  table(
    "Permit authority and setback status by country",
    "Country",
    intl.map((j) => row(j.country, j)).join(""),
  ) +
  `<h2>How to read the setback column</h2><ul>` +
  statusCounts
    .map((c) => `<li><strong>${esc(c.label)}</strong>: ${c.n} jurisdictions</li>`)
    .join("") +
  `</ul><p>Inspectors check the setbacks you were granted, not the ones you drew. Ask the authority in writing for the setback, plot coverage, height and parking rules for your specific plot and keep the reply.</p>` +
  `<h2>Related tools</h2><ul><li><a href="/code-reference/">Building code reference by country</a></li><li><a href="/site-intelligence/">Site and soil intelligence</a></li><li><a href="/build-to-roof-estimator/">Build-to-roof estimator</a></li><li><a href="/construction-tools/">All construction tools</a></li></ul></main>`;

const outPath = join("scripts", "generated", "planning-approvals.mjs");
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(
  outPath,
  `// GENERATED FILE - do not edit. Regenerate with: npm run planning:prerender\n` +
    `export const planningApprovalsHtml = ${JSON.stringify(html)};\n`,
);
console.log(
  `planning approvals prerender: ${ng.length + intl.length} jurisdictions -> ${outPath}`,
);
