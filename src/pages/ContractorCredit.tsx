/**
 * FRELUX Contractor Credit Score (Future Engine 13)
 *
 * A deterministic trust signal from verified job history - for
 * clients and lenders checking a contractor.
 *
 * - The score is produced ONLY by calculateCreditScore. This page
 *   renders; it never scores a contractor itself.
 * - A contractor with zero verified jobs is refused with
 *   "insufficient verified history" - never a zero score.
 * - Every profile shown is admin-verified with a source reference.
 */

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { track } from "@/lib/analytics";
import { getSafeError } from "@/lib/safeError";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import {
  fetchContractorCreditProfiles,
  fetchCalcRules,
} from "@/lib/estimation/queries";
import {
  calculateCreditScore,
  type CreditScoreResult,
} from "@/lib/estimation/contractor-credit-engine";
import type {
  ContractorCreditProfile,
  EstimationCalcRule,
} from "@/types/estimation";
import AdSlot from "@/components/ui/AdSlot";
import { useLanguage } from "@/lib/i18n";

export default function ContractorCredit() {
  const { t } = useLanguage();

  const [profiles, setProfiles] = useState<ContractorCreditProfile[]>([]);
  const [rules, setRules] = useState<EstimationCalcRule[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [contractorId, setContractorId] = useState("");

  const load = useCallback(async () => {
    const [p, rl] = await Promise.all([
      fetchContractorCreditProfiles(true),
      fetchCalcRules("credit_score"),
    ]);
    if (p.error)
      setLoadError(
        getSafeError(p.error, "Failed to load contractor credit profiles."),
      );
    else setProfiles(p.data);
    // Without the scoring rules every check would be refused as "no valid
    // rule configured", which reads as a broken profile, not an outage.
    if (rl.error)
      setLoadError(
        getSafeError(rl.error, "Failed to load the credit scoring rules."),
      );
    else setRules(rl.data);
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const selected = useMemo(
    () => profiles.find((p) => p.id === contractorId) ?? null,
    [profiles, contractorId],
  );

  // Scored from the current profile and rules, so a pick made while the
  // rules are still loading is scored once they arrive instead of being
  // refused for "missing" rules.
  const result: CreditScoreResult | null = useMemo(() => {
    if (!selected || !loaded || rules.length === 0) return null;
    return calculateCreditScore({
      stats: {
        verified_jobs: selected.verified_jobs,
        on_time_jobs: selected.on_time_jobs,
        dispute_count: selected.dispute_count,
        avg_estimate_error_pct: selected.avg_estimate_error_pct,
      },
      rules: rules.map((r) => ({
        rule_key: r.rule_key,
        rule_value: r.rule_value as Record<string, unknown>,
      })),
    });
  }, [selected, loaded, rules]);

  const trackedFor = useRef<string | null>(null);
  useEffect(() => {
    if (result?.ok && selected && trackedFor.current !== selected.id) {
      trackedFor.current = selected.id;
      track("credit_score_checked");
    }
  }, [result, selected]);

  const run = (id: string) => setContractorId(id);

  return (
    <ToolShell route="/contractor-credit" hideDisclaimer>
      <Container>
        <div className="space-y-6">


          {loadError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
              {loadError}
            </div>
          )}

          <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
            <label className="grid gap-1 text-sm font-medium">
              {t("Contractor")}
              <select
                className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                value={contractorId}
                disabled={!loaded}
                onChange={(e) => run(e.target.value)}
              >
                <option value="">{t("Select a contractor to check")}</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.contractor_name}
                    {p.registration_number ? ` (${p.registration_number})` : ""}
                  </option>
                ))}
              </select>
            </label>
            {loaded && !loadError && profiles.length === 0 && (
              <p className="mt-2 text-sm text-muted-foreground">
                {t(
                  "No verified contractor profiles are published yet. A profile appears here once FRELUX has verified its job records.",
                )}
              </p>
            )}
            {selected && (
              <p className="mt-2 text-xs text-muted-foreground">
                Verified from: {selected.verification_reference}
                {selected.effective_date
                  ? ` · effective ${selected.effective_date}`
                  : ""}
              </p>
            )}
          </div>

          {result && !result.ok && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
              {result.warnings.map((w, i) => (
                <p key={i} className="text-sm text-muted-foreground">
                  {w}
                </p>
              ))}
            </div>
          )}

          {result?.ok && selected && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {t("Credit score")}
                  </p>
                  <p className="mt-1 text-3xl font-semibold">{result.score}</p>
                  <p className="text-xs text-muted-foreground">out of 100</p>
                </div>
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {t("Band")}
                  </p>
                  <p className="mt-1 text-3xl font-semibold">{result.band}</p>
                  <p className="text-xs text-muted-foreground">
                    from admin-configured thresholds
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {t("Reliability")}
                  </p>
                  <p className="mt-1 text-xl font-semibold">
                    {result.reliability_pct}%
                  </p>
                  <p className="text-xs text-muted-foreground">jobs on time</p>
                </div>
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {t("Estimate accuracy")}
                  </p>
                  <p className="mt-1 text-xl font-semibold">
                    {result.accuracy_pct}%
                  </p>
                  <p className="text-xs text-muted-foreground">
                    100 minus average estimate error
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {t("Verified volume")}
                  </p>
                  <p className="mt-1 text-xl font-semibold">
                    {result.volume_pct}%
                  </p>
                  <p className="text-xs text-muted-foreground">
                    of the configured reference history
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {t("Dispute penalty")}
                  </p>
                  <p className="mt-1 text-xl font-semibold text-destructive">
                    −{result.penalty}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    capped at the base score: the score never goes below zero
                  </p>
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

              <details className="rounded-lg border border-border bg-card p-4 text-sm dark:border-white/5">
                <summary className="cursor-pointer font-medium">
                  {t("How this was determined")}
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
        </div>
        <AdSlot slotKey="calculator_mid" className="mt-8" />
        <AdSlot slotKey="calculator_native" className="mt-8" />
      </Container>
    </ToolShell>
  );
}
