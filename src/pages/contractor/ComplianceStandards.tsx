/**
 * Regulatory compliance & standards — FRELUX engine #5 UI.
 * Contractor workspace page at /contractor/compliance.
 *
 * From the LIVE construction_standards registry (every row
 * web-verified with citation):
 *  - M1: deterministic checklist per market + selected engines,
 *    citing exact refs/titles/authorities/verified dates.
 *  - M2: engines in scope are cite-and-flag; the page NEVER
 *    certifies compliance — the disclaimer is always visible.
 *  - M3: expert-review gate status per item (approved items show
 *    the reviewer; pending/unreviewed items are disclosed as such,
 *    never as expert-confirmed). Engines with no standard on file
 *    are disclosed as honest unknowns — nothing is invented.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, ScrollText, ShieldCheck } from "lucide-react";
import {
  generateComplianceChecklist,
  type ComplianceChecklist,
} from "@/lib/regulatory/compliance-checklist";
import { ALL_20_MARKETS } from "@/lib/international/engine-inventory-types";
import { useLanguage } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { useMarket } from "@/lib/international/market-context";

/** "Nigeria (NG)" where the browser knows the name, the code otherwise. */
function marketLabel(code: string): string {
  try {
    const name = new Intl.DisplayNames(["en"], { type: "region" }).of(code);
    return name && name !== code && !/^unknown/i.test(name)
      ? `${name} (${code})`
      : code;
  } catch {
    return code;
  }
}

/** Engine scopes the registry tracks (applies_to->engines union, stable order). */
const ENGINE_SCOPES = [
  "structural",
  "block",
  "plumbing",
  "electrical",
  "screeding",
  "painting",
  "wall_finishing",
  "tile",
  "flooring",
  "pop_ceiling",
  "build_to_roof",
] as const;

const CONFIDENCE_BADGE: Record<string, string> = {
  high: "bg-emerald-500/10 text-emerald-600",
  medium: "bg-amber-500/10 text-amber-600",
  low: "bg-amber-500/10 text-amber-600",
};

export default function ComplianceStandards() {
  const { t } = useLanguage();
  // Start on the visitor's market when the registry tracks it; once the
  // contractor picks a market, that pick wins over a late-resolving market.
  const { marketCode: visitorMarket } = useMarket();
  const visitorCode = (visitorMarket ?? "").toUpperCase();
  const defaultMarket = (ALL_20_MARKETS as readonly string[]).includes(
    visitorCode,
  )
    ? visitorCode
    : "NG";
  const [pickedMarket, setPickedMarket] = useState<string | null>(null);
  const marketCode = pickedMarket ?? defaultMarket;
  const setMarketCode = (code: string) => setPickedMarket(code);
  const [engines, setEngines] = useState<string[]>([
    "structural",
    "plumbing",
    "electrical",
  ]);
  const [checklist, setChecklist] = useState<ComplianceChecklist | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Only the newest request may update the page: a slow answer for the
  // market or scope the contractor just left must not replace the current one.
  const requestId = useRef(0);
  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoadError(null);
    if (engines.length === 0) {
      // The registry treats an empty scope as "everything"; showing every
      // standard under "no scope selected" would mislead, so ask instead.
      setChecklist(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const cl = await generateComplianceChecklist(marketCode, engines);
      if (id !== requestId.current) return;
      setChecklist(cl);
    } catch {
      if (id !== requestId.current) return;
      setLoadError(
        "The standards registry could not be reached. No checklist is shown rather than a guessed one.",
      );
      setChecklist(null);
    }
    setLoading(false);
  }, [marketCode, engines]);

  useEffect(() => {
    void load();
  }, [load]);

  // Marketplace worker-safety thresholds an admin sets live. The table is
  // publicly readable, so the page can state the protections a worker
  // actually gets instead of describing them in prose.
  const [safety, setSafety] = useState<{
    hide_phone_until_escrow: boolean;
    require_client_identity: boolean;
    auto_release_hours: number;
    min_work_proof_photos: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    supabase
      .from("worker_safety_settings")
      .select(
        "hide_phone_until_escrow,require_client_identity,auto_release_hours,min_work_proof_photos",
      )
      .eq("id", 1)
      .maybeSingle()
      .then(({ data }) => {
        if (active && data) setSafety(data);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleEngine = (e: string) =>
    setEngines((prev) =>
      prev.includes(e) ? prev.filter((x) => x !== e) : [...prev, e],
    );

  const domains = useMemo(() => {
    if (!checklist) return [];
    const groups = new Map<string, ComplianceChecklist["items"]>();
    for (const item of checklist.items) {
      const list = groups.get(item.domain) ?? [];
      list.push(item);
      groups.set(item.domain, list);
    }
    return Array.from(groups.entries()).sort((a, b) =>
      a[0].localeCompare(b[0]),
    );
  }, [checklist]);

  return (
    <div className="space-y-5">
      {/* ── Premium hero ── */}
      <div className="relative overflow-hidden rounded-xl border border-border dark:border-white/5">
        <img
          src="https://images.pexels.com/photos/1216589/pexels-photo-1216589.jpeg?auto=compress&cs=tinysrgb&w=1600"
          alt="Contractor reviewing compliance documents on site"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy" decoding="async" />
        <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/70 to-background/40" />
        <div className="relative p-5">
          <div className="flex items-center gap-2">
            <ScrollText aria-hidden="true" className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">
              Regulatory compliance &amp; standards
            </h2>
          </div>
          <p className="mt-1 max-w-2xl text-xs leading-snug text-muted-foreground">
            A cited checklist from the live standards registry: every entry
            names its exact reference, authority and verified date. The
            checklist cites — it never certifies; expert review gates pending
            items, and engines with no standard on file are disclosed as
            unknowns.
          </p>
          {checklist && (
            <div className="mt-3 flex flex-wrap gap-3 text-xs">
              <span className="rounded-full bg-secondary px-2.5 py-0.5 font-medium text-secondary-foreground">
                {checklist.items.length} cited standard
                {checklist.items.length === 1 ? "" : "s"}
              </span>
              <span className="rounded-full bg-secondary px-2.5 py-0.5 font-medium text-secondary-foreground">
                {checklist.unknowns.length} unknown scope
                {checklist.unknowns.length === 1 ? "" : "s"} disclosed
              </span>
            </div>
          )}
        </div>
      </div>

      {safety && (
        <section
          aria-label={t("Marketplace protections")}
          className="rounded-xl border border-border bg-card p-4 dark:border-white/5"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck aria-hidden="true" className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold">
              {t("Marketplace protections")}
            </h3>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {t(
              "These rules are set by the platform and apply to every job, whatever the market.",
            )}
          </p>
          <ul className="mt-2 space-y-1 text-xs text-foreground/80">
            {safety.hide_phone_until_escrow && (
              <li>
                {t(
                  "Phone numbers stay hidden until payment is held in escrow.",
                )}
              </li>
            )}
            {safety.require_client_identity && (
              <li>{t("Clients must verify their identity before hiring.")}</li>
            )}
            <li>
              {t("Work proof: at least")} {safety.min_work_proof_photos}{" "}
              {t("photos before a job can close.")}
            </li>
            <li>
              {t("Funds auto-release after")} {safety.auto_release_hours}{" "}
              {t("hours.")}
            </li>
          </ul>
        </section>
      )}

      {/* ── Scope controls ── */}
      <div className="rounded-xl border border-border bg-card p-4 dark:border-white/5">
        <div className="flex flex-wrap items-center gap-2">
          <label
            className="text-xs font-medium text-muted-foreground"
            htmlFor="cl-market"
          >
            {t("Market")}
          </label>
          <select
            id="cl-market"
            value={marketCode}
            onChange={(e) => setMarketCode(e.target.value)}
            className="rounded border border-input bg-background px-2 py-1 text-xs"
          >
            {ALL_20_MARKETS.map((m) => (
              <option key={m} value={m}>
                {marketLabel(m)}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-3">
          <p className="text-xs font-medium text-muted-foreground">
            {t("Project scope")}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {ENGINE_SCOPES.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => toggleEngine(e)}
                aria-pressed={engines.includes(e)}
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${
                  engines.includes(e)
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                }`}
              >
                {e.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        </div>
      </div>

      {engines.length === 0 && (
        <p
          className="rounded-md border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground"
          role="status"
        >
          {t("Pick at least one project scope to see the standards that apply.")}
        </p>
      )}
      {loading && (
        <div className="flex justify-center py-8" role="status">
          <Loader2
            aria-hidden="true"
            className="h-6 w-6 animate-spin text-primary"
          />
          <span className="sr-only">{t("Loading standards")}</span>
        </div>
      )}
      {loadError && (
        <div
          className="flex flex-wrap items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          role="alert"
        >
          <p>{loadError}</p>
          <button
            className="rounded border border-destructive/40 px-2 py-0.5 font-medium hover:bg-destructive/10"
            onClick={() => void load()}
            type="button"
          >
            {t("Try again")}
          </button>
        </div>
      )}

      {checklist && !loading && (
        <>
          {checklist.noStandardsOnFile && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-xs text-amber-700 dark:text-amber-400">
              No standard is on file in the registry for{" "}
              {marketLabel(checklist.marketCode)}.
              Nothing is invented: confirm the governing requirements with the
              relevant authority before construction.
            </div>
          )}

          {/* ── Checklist, grouped by domain ── */}
          {domains.map(([domain, items]) => (
            <div
              key={domain}
              className="rounded-xl border border-border bg-card p-4 dark:border-white/5"
            >
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {domain.replace(/_/g, " ")}
              </h3>
              <ul className="mt-2 space-y-3">
                {items.map((item) => (
                  <li key={item.key} data-testid="cl-item">
                    <p className="text-sm font-medium">{item.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.citation}
                    </p>
                    {item.coverageSpec ? (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Coverage: {item.coverageSpec}
                      </p>
                    ) : null}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                      <span
                        className={`rounded px-1.5 py-0.5 font-medium ${
                          CONFIDENCE_BADGE[item.confidence ?? "low"] ??
                          "bg-secondary text-secondary-foreground"
                        }`}
                      >
                        {item.confidence === "high"
                          ? "verified"
                          : "pending verification"}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-medium ${
                          item.review.status === "approved"
                            ? "bg-emerald-500/10 text-emerald-600"
                            : "bg-secondary text-secondary-foreground"
                        }`}
                        data-testid="cl-review"
                      >
                        {item.review.status === "approved"
                          ? `expert-reviewed by ${item.review.reviewerName}`
                          : item.review.status === "pending"
                            ? "expert review pending"
                            : "not yet submitted for expert review"}
                      </span>
                      {item.appliesToEngines.map((e) => (
                        <span
                          key={e}
                          className="rounded bg-primary/10 px-1.5 py-0.5 text-primary"
                        >
                          {e}
                        </span>
                      ))}
                      {item.evidenceUrl ? (
                        <a
                          href={item.evidenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary underline underline-offset-2"
                        >
                          evidence
                        </a>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* ── Unknowns disclosure (M3) ── */}
          {checklist.unknowns.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-4 text-xs dark:border-white/5">
              <h3 className="flex items-center gap-1.5 font-semibold text-foreground">
                <ShieldCheck
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-primary"
                />
                {t("Disclosed unknowns")}
              </h3>
              <p className="mt-1 text-muted-foreground">
                No standard is on file for: {checklist.unknowns.join(", ")}.{" "}
                These scopes are disclosed rather than guessed — confirm
                requirements with the relevant authority.
              </p>
            </div>
          )}

          {/* ── Never-certify disclaimer ── */}
          <p className="text-xs text-muted-foreground">
            {checklist.disclaimer}
          </p>
        </>
      )}
    </div>
  );
}
