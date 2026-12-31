/**
 * What leaves the Quote Checker: a report the owner can keep or forward, and
 * the quote's budget by stage for Track My Build. Pure: the caller formats money.
 */
import { BUILD_STAGE_LABELS, type BuildStage } from "./build-stages";
import type { QuoteAudit } from "./quote-audit";

export interface ReportMeta {
  money: (value: number) => string;
  projectName?: string;
  contractorName?: string;
  /** Where the quote came from: a file name, "pasted text", "typed in". */
  sourceLabel?: string;
  /** The estimate it was compared with, in words. */
  baselineLabel?: string | null;
  date?: Date;
}

const STATUS_WORDS: Record<string, string> = {
  fair: "in line",
  high: "high",
  very_high: "far too high",
  low: "low",
  missing: "missing from the quote",
  not_estimated: "not in the estimate",
};

export function auditReportText(audit: QuoteAudit, meta: ReportMeta): string {
  const { money } = meta;
  const out: string[] = [];
  out.push("FRELUX QUOTE CHECK");
  out.push(`Date: ${(meta.date ?? new Date()).toISOString().slice(0, 10)}`);
  if (meta.projectName) out.push(`Project: ${meta.projectName}`);
  if (meta.contractorName) out.push(`Contractor: ${meta.contractorName}`);
  if (meta.sourceLabel) out.push(`Quote: ${meta.sourceLabel}`);
  out.push(
    `Compared with: ${meta.baselineLabel || "the market price book only (no estimate attached)"}`,
  );
  out.push("");
  out.push(audit.verdict.headline.toUpperCase());
  out.push(audit.verdict.summary);
  out.push("");
  out.push(`Items add up to: ${money(audit.totals.charged)}`);
  if (audit.totals.statedTotal !== null)
    out.push(`Quote's own total: ${money(audit.totals.statedTotal)}`);
  out.push(
    `Materials ${money(audit.totals.byKind.material)} · Labour ${money(audit.totals.byKind.labour)} · Plant ${money(audit.totals.byKind.plant)} · Fees ${money(audit.totals.byKind.fees)}`,
  );
  if (audit.overall)
    out.push(
      `Against the estimate (${audit.overall.basis}): ${money(audit.overall.quoted)} quoted vs ${money(audit.overall.estimated)} estimated (${signedPercent(audit.overall.deltaFraction)}).`,
    );
  if (audit.stages.length) {
    out.push("");
    out.push("BY STAGE");
    for (const stage of audit.stages)
      out.push(
        `- ${stage.label}: quoted ${money(stage.quoted)}${stage.estimated !== null ? `, estimate ${money(stage.estimated)}` : ""}${stage.deltaFraction !== null ? ` (${signedPercent(stage.deltaFraction)})` : ""}: ${STATUS_WORDS[stage.status] ?? stage.status}`,
      );
  }
  if (audit.flags.length) {
    out.push("");
    out.push("FINDINGS");
    audit.flags.forEach((flag, index) => {
      out.push(
        `${index + 1}. [${flag.severity.toUpperCase()}] ${flag.title}${flag.amount ? ` (${money(flag.amount)})` : ""}`,
      );
      out.push(`   ${flag.detail}`);
    });
  }
  if (audit.questions.length) {
    out.push("");
    out.push("QUESTIONS FOR THE CONTRACTOR");
    audit.questions.forEach((question, index) =>
      out.push(`${index + 1}. ${question}`),
    );
  }
  out.push("");
  out.push("LINES");
  for (const line of audit.lines) {
    const qty =
      line.quantity !== null
        ? `${line.quantity} ${line.unit}`.trim()
        : "lump sum";
    const rate = line.rate !== null ? ` @ ${money(line.rate)}` : "";
    const ref = line.reference
      ? `; reference ${money(line.reference.rate)} per ${line.reference.unit} (${line.reference.label})`
      : "";
    out.push(
      `- ${line.description}: ${qty}${rate} = ${money(line.charged)}${ref}`,
    );
  }
  out.push("");
  out.push(
    "This check compares the quote with your Frelux estimate and the market price book. It is a guide to what to ask, not a valuation; prices vary by site, access and specification.",
  );
  return out.join("\n");
}

const signedPercent = (fraction: number) =>
  `${fraction >= 0 ? "+" : "−"}${Math.round(Math.abs(fraction) * 100)}%`;

/** The quote's money by stage, for Track My Build. */
export function quoteBudgetFromAudit(audit: QuoteAudit): {
  budgets: Partial<Record<BuildStage, number>>;
  unassigned: number;
} {
  const budgets: Partial<Record<BuildStage, number>> = {};
  let unassigned = 0;
  for (const line of audit.lines) {
    if (!(line.charged > 0)) continue;
    if (line.stage && line.stage in BUILD_STAGE_LABELS)
      budgets[line.stage] = (budgets[line.stage] ?? 0) + line.charged;
    else unassigned += line.charged;
  }
  // A quote whose own total is higher than its items still asks for that much:
  // the difference is budgeted, unassigned, so the tracker never starts short.
  const charged = audit.totals.charged;
  if (audit.totals.statedTotal !== null && audit.totals.statedTotal > charged)
    unassigned += audit.totals.statedTotal - charged;
  return { budgets, unassigned: Math.round(unassigned * 100) / 100 };
}

/** A WhatsApp link that opens a chat with the message typed in, the owner choosing who to send it to. */
export const whatsappLink = (message: string) =>
  `https://wa.me/?text=${encodeURIComponent(message)}`;
