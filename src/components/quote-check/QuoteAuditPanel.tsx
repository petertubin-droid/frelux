/**
 * The Quote Checker's findings: a verdict in plain words, what to look at, the
 * quote against the estimate by stage, and the questions to send the
 * contractor. Then the next step: keep the report, ask the questions, or start
 * tracking the build with this quote as its budget.
 */
import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  MessageCircle,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import type { QuoteAudit, Severity } from "@/lib/quote-audit/quote-audit";
import { contractorMessage } from "@/lib/quote-audit/quote-audit";
import { auditReportText, whatsappLink } from "@/lib/quote-audit/audit-report";

interface Props {
  audit: QuoteAudit;
  money: (value: number) => string;
  projectName: string;
  contractorName: string;
  sourceLabel: string;
  baselineLabel: string | null;
  onTrack: () => void;
}

const VERDICT_STYLE: Record<string, string> = {
  fair: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  questions:
    "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
  overpriced:
    "border-red-300 bg-red-50 text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200",
  too_low:
    "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
  unclear: "border-border bg-muted/40 text-foreground",
};

const SEVERITY: Record<Severity, { label: string; className: string }> = {
  high: {
    label: "Act on this",
    className: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
  },
  medium: {
    label: "Ask about this",
    className:
      "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300",
  },
  low: { label: "Worth checking", className: "bg-muted text-muted-foreground" },
};

const STAGE_STATUS: Record<string, { label: string; className: string }> = {
  fair: {
    label: "In line",
    className: "text-emerald-700 dark:text-emerald-300",
  },
  high: { label: "High", className: "text-amber-700 dark:text-amber-300" },
  very_high: {
    label: "Far too high",
    className: "text-red-700 dark:text-red-300",
  },
  low: { label: "Low", className: "text-amber-700 dark:text-amber-300" },
  missing: { label: "Missing", className: "text-red-700 dark:text-red-300" },
  not_estimated: { label: "Not estimated", className: "text-muted-foreground" },
};

const percent = (fraction: number | null) =>
  fraction === null
    ? ""
    : `${fraction >= 0 ? "+" : "−"}${Math.round(Math.abs(fraction) * 100)}%`;

export default function QuoteAuditPanel({
  audit,
  money,
  projectName,
  contractorName,
  sourceLabel,
  baselineLabel,
  onTrack,
}: Props) {
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const message = contractorMessage(audit, { contractorName, projectName });
  const Icon =
    audit.verdict.level === "fair"
      ? CheckCircle2
      : audit.verdict.level === "overpriced"
        ? ShieldAlert
        : AlertTriangle;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
  };

  const download = () => {
    const text = auditReportText(audit, {
      money,
      projectName,
      contractorName,
      sourceLabel,
      baselineLabel,
    });
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `quote-check-${(projectName || "build").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section aria-labelledby="quote-audit" className="space-y-4">
      <div
        className={`rounded-xl border p-5 ${VERDICT_STYLE[audit.verdict.level]}`}
      >
        <h2
          id="quote-audit"
          className="flex items-center gap-2 text-base font-semibold"
        >
          <Icon className="h-5 w-5 shrink-0" />
          {audit.verdict.headline}
        </h2>
        <p className="mt-2 text-sm leading-relaxed">{audit.verdict.summary}</p>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs opacity-80">Items add up to</dt>
            <dd className="font-semibold">{money(audit.totals.charged)}</dd>
          </div>
          {audit.totals.statedTotal !== null && (
            <div>
              <dt className="text-xs opacity-80">Quote's own total</dt>
              <dd className="font-semibold">
                {money(audit.totals.statedTotal)}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-xs opacity-80">Labour</dt>
            <dd className="font-semibold">
              {money(audit.totals.byKind.labour)}
            </dd>
          </div>
          {audit.overall && (
            <div>
              <dt className="text-xs opacity-80">Against your estimate</dt>
              <dd className="font-semibold">
                {percent(audit.overall.deltaFraction)}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {audit.flags.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-5">
          <h3 className="text-sm font-semibold text-foreground">
            What to look at ({audit.flags.length})
          </h3>
          <ul className="mt-3 space-y-3">
            {audit.flags.map((flag) => (
              <li
                key={flag.id}
                className="rounded-lg border border-border p-3"
                data-severity={flag.severity}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${SEVERITY[flag.severity].className}`}
                  >
                    {SEVERITY[flag.severity].label}
                  </span>
                  <p className="text-sm font-semibold text-foreground">
                    {flag.title}
                  </p>
                  {flag.amount ? (
                    <span className="ml-auto text-xs font-semibold text-foreground">
                      {money(flag.amount)}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {flag.detail}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {audit.stages.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border bg-card p-5">
          <h3 className="text-sm font-semibold text-foreground">
            The quote by stage
          </h3>
          <table className="mt-3 w-full min-w-[420px] text-left text-sm">
            <caption className="sr-only">
              Quoted and estimated cost of each stage
            </caption>
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="py-1.5 font-medium">
                  Stage
                </th>
                <th scope="col" className="py-1.5 text-right font-medium">
                  Quoted
                </th>
                <th scope="col" className="py-1.5 text-right font-medium">
                  Estimate
                </th>
                <th scope="col" className="py-1.5 text-right font-medium">
                  Check
                </th>
              </tr>
            </thead>
            <tbody>
              {audit.stages.map((stage) => (
                <tr key={stage.stage} className="border-t border-border">
                  <th scope="row" className="py-2 font-medium text-foreground">
                    {stage.label}
                  </th>
                  <td className="py-2 text-right">
                    {stage.quoted > 0 ? money(stage.quoted) : "—"}
                  </td>
                  <td className="py-2 text-right">
                    {stage.estimated !== null ? money(stage.estimated) : "—"}
                  </td>
                  <td
                    className={`py-2 text-right text-xs font-semibold ${STAGE_STATUS[stage.status]?.className ?? ""}`}
                  >
                    {STAGE_STATUS[stage.status]?.label ?? stage.status}{" "}
                    {percent(stage.deltaFraction)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {audit.totals.unassigned > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              {money(audit.totals.unassigned)} of the quote is for items with no
              stage (cement, sand, rods…). Pick a stage on those lines to
              compare them too.
            </p>
          )}
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-5">
        <h3 className="text-sm font-semibold text-foreground">
          Ask the contractor
        </h3>
        {audit.questions.length > 0 ? (
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-foreground">
            {audit.questions.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ol>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            Nothing stands out. Still agree in writing that the price is fixed
            and that payment follows finished work.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            href={whatsappLink(message)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            <MessageCircle className="h-3.5 w-3.5" /> Send questions on WhatsApp
          </a>
          <button
            type="button"
            onClick={copy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
          >
            <Copy className="h-3.5 w-3.5" />{" "}
            {copied === "done" ? "Message copied" : "Copy message"}
          </button>
          <button
            type="button"
            onClick={download}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
          >
            <Download className="h-3.5 w-3.5" /> Download report
          </button>
        </div>
        {copied === "failed" && (
          <p
            role="alert"
            className="mt-2 text-xs text-red-700 dark:text-red-300"
          >
            This browser would not copy. Use “Download report” instead, or
            select the questions above.
          </p>
        )}
      </div>

      <div className="rounded-xl border border-primary/30 bg-primary/5 p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Wallet className="h-4 w-4" /> Agreed a price?
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Track every payment against this quote, stage by stage, so you see
          early if money runs ahead of the work.
        </p>
        <button
          type="button"
          onClick={onTrack}
          className="mt-3 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          Track this build with this quote
        </button>
      </div>
    </section>
  );
}
