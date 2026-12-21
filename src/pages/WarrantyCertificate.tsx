/**
 * FRELUX Warranty Certificate (Future Engine 14)
 *
 * Snapshots the exact configuration behind your estimate so
 * any later claim or dispute can be replayed deterministically.
 *
 * - Certificates are produced ONLY by issueWarrantyCertificate.
 *   This page renders; it never certifies anything itself.
 * - The frozen configuration is hash-verified: the same stored
 *   estimate always hashes the same, so tampering is detectable.
 * - Stored line math is replayed; a mismatch becomes a dispute
 *   flag - it is never silently repaired.
 */

import { useEffect, useState, useCallback } from "react";
import {} from "@/lib/seo";
import { track } from "@/lib/analytics";
import { getSafeError } from "@/lib/safeError";
import { useAuth } from "@/lib/auth";
import { openWarrantyCertificatePrint } from "@/lib/estimation/warranty-certificate-document";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import {
  fetchEstimates,
  fetchEstimateItems,
  fetchCalcRules,
  fetchWarrantyRecords,
  createWarrantyRecord,
} from "@/lib/estimation/queries";
import {
  issueWarrantyCertificate,
  type WarrantyResult,
} from "@/lib/estimation/warranty-dispute-engine";
import type {
  EstimationEstimate,
  EstimationEstimateItem,
  EstimationCalcRule,
} from "@/types/estimation";
import AdSlot from "@/components/ui/AdSlot";
import { useLanguage } from "@/lib/i18n";
import { ACTION_BTN_PRIMARY } from "@/components/calculators/CalculatorActions";
import { getActiveDisplayCurrency } from "@/lib/international/fx-display";

function fmtDate(iso: string | null): string {
  if (!iso) return "N/A";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** The stored status is frozen at issue; an active one past its expiry has
 *  since run out. */
function listStatus(c: {
  status: string;
  expires_at: string;
  warranty_months?: number | null;
}): string {
  if (
    c.status === "active" &&
    Number(c.warranty_months) > 0 &&
    new Date(c.expires_at).getTime() < Date.now()
  )
    return "expired";
  return c.status;
}

export default function WarrantyCertificate() {
  const { t } = useLanguage();

  const { user } = useAuth();
  const [estimates, setEstimates] = useState<EstimationEstimate[]>([]);
  const [certificates, setCertificates] = useState<
    {
      certificate_ref: string;
      estimate_id: string;
      issued_at: string;
      expires_at: string;
      status: string;
      warranty_months?: number | null;
    }[]
  >([]);
  const [selectedId, setSelectedId] = useState("");
  const [rules, setRules] = useState<EstimationCalcRule[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  // A rules read that failed is not "no warranty rule configured": issuing
  // then would freeze a certificate with no expiry, so issuing waits.
  const [rulesFailed, setRulesFailed] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WarrantyResult | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    const est = await fetchEstimates(user.id);
    if (est.error)
      setLoadError(getSafeError(est.error, "Failed to load your estimates."));
    else setEstimates((est.data ?? []).filter((e) => e.status === "completed"));
    const wr = await fetchWarrantyRecords(user.id);
    if (!wr.error) setCertificates(wr.data);
    const rl = await fetchCalcRules("warranty");
    if (rl.error) {
      setRulesFailed(true);
      setRules([]);
    } else {
      setRulesFailed(false);
      setRules(rl.data);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const selected = estimates.find((e) => e.id === selectedId) ?? null;

  const issue = async () => {
    if (!selected || rulesFailed) return;
    setBusy(true);
    setResult(null);
    setIssueError(null);
    setNotice(null);
    try {
      const items = await fetchEstimateItems(selected.id);
      if (items.error) {
        setIssueError(
          getSafeError(items.error, "Failed to load the estimate's items."),
        );
        return;
      }

      const r = issueWarrantyCertificate({
        estimate_ref: selected.estimate_ref,
        estimate_id: selected.id,
        calculator_type: selected.calculator_type,
        currency: selected.currency || getActiveDisplayCurrency(),
        quoted_at: selected.created_at,
        total_material_cost: Number(selected.total_material_cost) || 0,
        inputs: (selected.inputs ?? {}) as Record<string, unknown>,
        calculated_quantities: (selected.calculated_quantities ?? {}) as Record<
          string,
          unknown
        >,
        items: items.data.map((it: EstimationEstimateItem) => ({
          item_id: it.id,
          item_name: it.item_name,
          quantity: Number(it.quantity_required),
          unit: it.unit,
          unit_price: Number(it.unit_price),
          stored_total: Number(it.total_price),
        })),
        rules,
        now: new Date().toISOString(),
      });

      setResult(r);
      // The reference is a hash of the stored estimate and is unique in the
      // database, so the same unchanged estimate cannot be certified twice.
      // Say so instead of surfacing a duplicate-key error.
      const existing = certificates.find(
        (c) => c.certificate_ref === r.certificate_ref,
      );
      if (r.ok && existing) {
        setNotice(
          `This estimate already has certificate ${existing.certificate_ref}, issued ${fmtDate(existing.issued_at)}. The estimate is unchanged, so no second certificate was issued.`,
        );
        return;
      }
      if (r.ok && r.certificate_ref) {
        const saved = await createWarrantyRecord({
          user_id: user?.id ?? null,
          estimate_id: selected.id,
          certificate_ref: r.certificate_ref,
          currency: selected.currency || getActiveDisplayCurrency(),
          estimate_snapshot: r.estimate_snapshot ?? undefined,
          config_hash: r.config_hash ?? undefined,
          warranty_months: r.warranty_months ?? 0,
          issued_at: r.issued_at ?? undefined,
          expires_at: r.expires_at ?? r.issued_at ?? undefined,
          status: r.status as string,
          dispute_flags: r.dispute_flags,
        });
        if (saved.error) {
          setIssueError(
            (saved.error as { code?: string }).code === "23505"
              ? "This estimate already has a certificate, so no second one was issued."
              : getSafeError(
                  saved.error,
                  "The certificate was computed but not saved.",
                ),
          );
        } else {
          track("warranty_certificate_issued");
          const wr = await fetchWarrantyRecords(user?.id);
          if (!wr.error) setCertificates(wr.data);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <ToolShell route="/warranty-certificate" hideDisclaimer>
      <Container>
        <div className="space-y-6">
          {[
            loadError,
            rulesFailed
              ? "The warranty rules could not be loaded, so no certificate can be issued right now. Reload the page to try again."
              : null,
            issueError,
          ]
            .filter(Boolean)
            .map((msg) => (
              <div
                key={msg as string}
                role="alert"
                className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
              >
                {msg}
              </div>
            ))}
          {notice && (
            <div
              role="status"
              className="rounded-lg border border-border bg-muted/40 p-4 text-sm"
            >
              {notice}
            </div>
          )}

          {!user ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Sign in to issue warranty certificates for your saved estimates.
              Only your own estimates are ever listed, and the frozen record
              stores only what your estimate already stored: nothing new is
              invented.
            </div>
          ) : estimates.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              You have no completed estimates yet. Run any calculator and save
              the estimate, then come back to certify it.
            </div>
          ) : (
            <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
              <label className="grid gap-1 text-sm font-medium">
                {t("Saved estimate")}
                <select
                  className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                  value={selectedId}
                  onChange={(e) => {
                    setSelectedId(e.target.value);
                    setResult(null);
                    setIssueError(null);
                    setNotice(null);
                  }}
                >
                  <option value="">{t("Select an estimate")}</option>
                  {estimates.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.estimate_ref}: {e.calculator_type} (
                      {new Date(e.created_at).toLocaleDateString()})
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={issue}
                disabled={!selected || busy || rulesFailed}
                className={`mt-3 ${ACTION_BTN_PRIMARY}`}
              >
                {busy ? "Issuing…" : "Issue warranty certificate"}
              </button>
            </div>
          )}

          {result && !result.ok && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
              {result.warnings.map((w, i) => (
                <p key={i} className="text-sm text-muted-foreground">
                  {w}
                </p>
              ))}
            </div>
          )}

          {result?.ok && (
            <div className="space-y-4">
              {/* Certificate card */}
              <div className="rounded-lg border border-border bg-card p-6 dark:border-white/5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase text-muted-foreground">
                      {t("Certificate")}
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold">
                      {result.certificate_ref}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        openWarrantyCertificatePrint({
                          result,
                          estimateRef: selected?.estimate_ref ?? null,
                          currency: selected?.currency ?? null,
                        })
                      }
                      className="mt-2 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted/50"
                    >
                      {t("Download certificate PDF")}
                    </button>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      result.status === "active"
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : result.status === "expired"
                          ? "bg-muted text-muted-foreground"
                          : "bg-amber-500/15 text-amber-500"
                    }`}
                  >
                    {result.status === "disputed"
                      ? "Disputed: review flagged lines"
                      : result.status === "expired"
                        ? "Expired"
                        : "Active"}
                  </span>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-4">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Config hash")}
                    </p>
                    <p className="font-mono text-sm">{result.config_hash}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Issued")}
                    </p>
                    <p className="text-sm font-medium">
                      {fmtDate(result.issued_at)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Warranty period")}
                    </p>
                    <p className="text-sm font-medium">
                      {result.warranty_months !== null
                        ? `${result.warranty_months} months`
                        : "Not configured"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("Expires")}
                    </p>
                    <p className="text-sm font-medium">
                      {result.expires_at
                        ? fmtDate(result.expires_at)
                        : "No expiry (no rule configured)"}
                    </p>
                  </div>
                </div>
              </div>

              {result.warnings.length > 0 && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
                  {result.warnings.map((w, i) => (
                    <p key={i} className="text-sm text-muted-foreground">
                      {w}
                    </p>
                  ))}
                </div>
              )}

              {result.dispute_flags.length > 0 && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4">
                  <p className="mb-2 text-sm font-semibold text-destructive">
                    {t("Dispute flags")}
                  </p>
                  {result.dispute_flags.map((f, i) => (
                    <p key={i} className="text-sm text-muted-foreground">
                      {f}
                    </p>
                  ))}
                </div>
              )}

              {/* Replay table */}
              <div className="overflow-x-auto rounded-lg border border-border dark:border-white/5">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left">
                    <tr>
                      <th className="p-3">{t("Line")}</th>
                      <th className="p-3 text-right">Qty × price</th>
                      <th className="p-3 text-right">{t("Replayed total")}</th>
                      <th className="p-3 text-right">{t("Stored total")}</th>
                      <th className="p-3">{t("Replay")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.replay_checks.map((c) => (
                      <tr
                        key={c.item_id}
                        className="border-t border-border dark:border-white/5"
                      >
                        <td className="p-3 font-medium">{c.item_name}</td>
                        <td className="p-3 text-right font-mono text-xs">
                          {c.quantity} × {c.unit_price}
                        </td>
                        <td className="p-3 text-right font-mono text-xs">
                          {Number.isFinite(c.replayed_total)
                            ? c.replayed_total
                            : "N/A"}
                        </td>
                        <td className="p-3 text-right font-mono text-xs">
                          {Number.isFinite(c.stored_total)
                            ? c.stored_total
                            : "N/A"}
                        </td>
                        <td
                          className={`p-3 text-xs ${c.matches ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}
                        >
                          {c.matches
                            ? "Replays exactly"
                            : "Mismatch flagged: never repaired"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <details className="rounded-lg border border-border bg-card p-4 text-sm dark:border-white/5">
                <summary className="cursor-pointer font-medium">
                  {t("How this certificate was produced")}
                </summary>
                <ul className="mt-2 space-y-1">
                  {result.steps.map((s, i) => (
                    <li key={i}>
                      <span className="font-medium">{s.label}:</span>{" "}
                      <span className="text-muted-foreground">{s.detail}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          )}

          {certificates.length > 0 && (
            <div>
              <h2 className="mb-2 text-lg font-semibold">
                {t("Your issued certificates")}
              </h2>
              <div className="overflow-x-auto rounded-lg border border-border dark:border-white/5">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left">
                    <tr>
                      <th className="p-3">{t("Certificate")}</th>
                      <th className="p-3">{t("Issued")}</th>
                      <th className="p-3">{t("Expires")}</th>
                      <th className="p-3">{t("Status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {certificates.map((c) => (
                      <tr
                        key={c.certificate_ref}
                        className="border-t border-border dark:border-white/5"
                      >
                        <td className="p-3 font-mono text-xs">
                          {c.certificate_ref}
                        </td>
                        <td className="p-3">{fmtDate(c.issued_at)}</td>
                        <td className="p-3">
                          {/* No warranty rule: the database needs an expiry,
                              so the issue date is stored there. It is not a
                              warranty that ended on the day it began. */}
                          {Number(c.warranty_months) > 0
                            ? fmtDate(c.expires_at)
                            : "No expiry"}
                        </td>
                        <td className="p-3 text-xs text-muted-foreground">
                          {listStatus(c)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
        <AdSlot slotKey="calculator_mid" className="mt-8" />
        <AdSlot slotKey="calculator_native" className="mt-8" />
      </Container>
    </ToolShell>
  );
}
