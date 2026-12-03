/**
 * Warranty certificate document.
 *
 * The certificate page could issue a certificate but not produce a file, which
 * makes the record unusable off-screen: a homeowner who cannot save or print the
 * certificate has nothing to show at handover. This module renders the same
 * certificate as a self-contained printable page, so the browser's print dialog
 * produces the PDF.
 *
 * It invents nothing: every value comes from the issued certificate. Lines the
 * certificate could not replay are printed as not replayable rather than as a
 * number.
 */

import type { WarrantyResult } from "@/lib/estimation/warranty-dispute-engine";

export interface WarrantyCertificateDocument {
  result: WarrantyResult;
  /** Project or estimate label shown on the certificate, when known. */
  estimateRef?: string | null;
  projectName?: string | null;
  contractorName?: string | null;
  currency?: string | null;
  /** The client the certificate is issued to, when entered. */
  clientName?: string | null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const money = (value: number, currency: string): string => {
  if (!Number.isFinite(value)) return "Not replayable";
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: currency || "NGX",
      maximumFractionDigits: 2,
    })
      .format(value)
      .replace("NGX", currency || "");
  } catch {
    return `${currency || ""} ${value.toFixed(2)}`.trim();
  }
};

const dateLabel = (value: string | null): string => {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

/** The certificate as a complete HTML page, ready to print or save as PDF. */
export function warrantyCertificateHtml(
  input: WarrantyCertificateDocument,
): string {
  const { result } = input;
  const currency = input.currency || "NGN";
  const ref = result.certificate_ref || "Unissued";
  const status = result.status;
  const replayed = result.replay_checks.filter((check) => check.matches).length;
  const total = result.replay_checks.length;

  const rows = result.replay_checks
    .map((check) => {
      const replayed = Number.isFinite(check.replayed_total)
        ? money(check.replayed_total, currency)
        : "Not replayable";
      const stored = Number.isFinite(check.stored_total)
        ? money(check.stored_total, currency)
        : "Not replayable";
      return `<tr>
        <td>${escapeHtml(check.item_name)}</td>
        <td class="num">${escapeHtml(String(check.quantity))} × ${escapeHtml(String(check.unit_price))}</td>
        <td class="num">${escapeHtml(replayed)}</td>
        <td class="num">${escapeHtml(stored)}</td>
        <td>${check.matches ? "Replays exactly" : "Mismatch flagged"}</td>
      </tr>`;
    })
    .join("");

  const disputes =
    result.dispute_flags.length > 0
      ? `<section>
          <h2>Dispute flags</h2>
          <ul>${result.dispute_flags.map((flag) => `<li>${escapeHtml(flag)}</li>`).join("")}</ul>
        </section>`
      : "";

  const warnings =
    result.warnings.length > 0
      ? `<section>
          <h2>Warnings</h2>
          <ul>${result.warnings.map((warning) => `<li>${escapeHtml(warning)}</li>`).join("")}</ul>
        </section>`
      : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Warranty certificate ${escapeHtml(ref)}</title>
<style>
  @page { margin: 16mm; }
  * { box-sizing: border-box; }
  body { font-family: "Helvetica Neue", Arial, sans-serif; color: #0f172a; margin: 0; font-size: 11px; line-height: 1.45; }
  header { border-bottom: 2px solid #2563eb; padding-bottom: 10px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; }
  .brand { font-size: 20px; font-weight: 700; letter-spacing: .04em; color: #2563eb; margin: 0; }
  .brand small { display: block; font-size: 9px; letter-spacing: .12em; text-transform: uppercase; color: #64748b; font-weight: 600; margin-top: 3px; }
  .ref { text-align: right; }
  .ref strong { display: block; font-family: ui-monospace, Menlo, monospace; font-size: 13px; }
  .ref span { font-size: 9px; color: #64748b; text-transform: uppercase; letter-spacing: .08em; }
  h1 { font-size: 15px; margin: 0 0 4px; }
  h2 { font-size: 10px; text-transform: uppercase; letter-spacing: .09em; color: #64748b; margin: 18px 0 6px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px 18px; margin: 12px 0 4px; }
  .field span { display: block; font-size: 8.5px; text-transform: uppercase; letter-spacing: .08em; color: #64748b; margin-bottom: 2px; }
  .field strong { font-size: 11.5px; font-weight: 600; }
  .status { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; }
  .status.active { background: #dcfce7; color: #166534; }
  .status.expired { background: #fee2e2; color: #991b1b; }
  .status.disputed { background: #fef3c7; color: #92400e; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 10px; }
  th { text-align: left; font-size: 8.5px; text-transform: uppercase; letter-spacing: .07em; color: #64748b; border-bottom: 1px solid #cbd5e1; padding: 5px 4px; }
  td { padding: 5px 4px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  ul { margin: 0; padding-left: 16px; }
  li { margin: 2px 0; }
  footer { margin-top: 20px; border-top: 1px solid #e2e8f0; padding-top: 8px; font-size: 8.5px; color: #64748b; }
  .signatures { display: flex; gap: 40px; margin-top: 26px; }
  .sign { flex: 1; border-top: 1px solid #94a3b8; padding-top: 5px; font-size: 9px; color: #475569; }
</style>
</head>
<body>
<header>
  <div>
    <p class="brand">FRELUX<small>Warranty certificate</small></p>
  </div>
  <div class="ref">
    <strong>${escapeHtml(ref)}</strong>
    <span>Certificate reference</span>
  </div>
</header>

<h1>Certificate of workmanship warranty</h1>
<p style="margin:0 0 10px;color:#475569">
  Issued against a priced estimate whose figures were replayed line by line.
  ${total > 0 ? `${replayed} of ${total} lines replay exactly.` : "No lines were available to replay."}
</p>

<div class="grid">
  <div class="field"><span>Status</span><strong><span class="status ${escapeHtml(status)}">${escapeHtml(status)}</span></strong></div>
  <div class="field"><span>Issued</span><strong>${escapeHtml(dateLabel(result.issued_at))}</strong></div>
  <div class="field"><span>Expires</span><strong>${escapeHtml(dateLabel(result.expires_at))}</strong></div>
  <div class="field"><span>Warranty period</span><strong>${result.warranty_months !== null ? `${escapeHtml(String(result.warranty_months))} months` : "—"}</strong></div>
  <div class="field"><span>Estimate</span><strong>${escapeHtml(input.estimateRef || "—")}</strong></div>
  <div class="field"><span>Project</span><strong>${escapeHtml(input.projectName || "—")}</strong></div>
  <div class="field"><span>Contractor</span><strong>${escapeHtml(input.contractorName || "—")}</strong></div>
  <div class="field"><span>Client</span><strong>${escapeHtml(input.clientName || "—")}</strong></div>
  <div class="field"><span>Configuration fingerprint</span><strong>${escapeHtml(result.config_hash || "—")}</strong></div>
</div>

<section>
  <h2>Replay check</h2>
  <table>
    <thead>
      <tr><th>Item</th><th class="num">Qty × price</th><th class="num">Replayed</th><th class="num">Stored</th><th>Result</th></tr>
    </thead>
    <tbody>${rows || `<tr><td colspan="5">No lines recorded on this certificate.</td></tr>`}</tbody>
  </table>
</section>

${disputes}
${warnings}

<div class="signatures">
  <div class="sign">Contractor signature and date</div>
  <div class="sign">Client signature and date</div>
</div>

<footer>
  This certificate records the estimate as priced and the warranty period stated above.
  It is not a building guarantee, a compliance certificate or an insurance document, and it
  does not replace inspection by a qualified professional. Figures marked "Not replayable"
  could not be recomputed from the stored estimate and are not certified.
</footer>
</body>
</html>`;
}

/** Opens the certificate in a new tab, ready for the browser's print dialog. */
export function openWarrantyCertificatePrint(
  input: WarrantyCertificateDocument,
): void {
  const win = window.open("", "_blank", "noopener,noreferrer");
  if (!win) return;
  win.document.write(warrantyCertificateHtml(input));
  win.document.close();
  win.focus();
}
