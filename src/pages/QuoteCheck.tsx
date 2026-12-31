/**
 * FRELUX Quote Check
 *
 * Compares a contractor or supplier quote against the market price book line by
 * line, and says plainly which lines it can judge and which it cannot.
 *
 * - The verdict is produced ONLY by checkQuote.
 *   This page collects inputs, resolves reference prices and renders.
 * - A line without a price book rate is never given a verdict.
 * - The rate, unit and market that supplied each reference are shown on the
 *   row, so a comparison traces back to a real row in the price book.
 */

import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Trash2, AlertTriangle, MessageSquare } from "lucide-react";
import Container from "@/components/ui/Container";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import { useMarket } from "@/lib/international/market-context";
import {
  currencySymbolOrCode,
  formatWithSymbol,
} from "@/lib/international/currency-format";
import { getSafeError } from "@/lib/safeError";
import {
  fetchMarketRoleMappings,
  resolveMaterialPriceByRole,
  evidenceSentence,
  type MarketRoleMapping,
  type ResolvedMaterialPrice,
} from "@/lib/estimation/market-materials";
import {
  checkQuote,
  type QuoteLineInput,
  type QuoteReference,
} from "@/lib/estimation/quote-check-engine";
import AdSlot from "@/components/ui/AdSlot";
import ToolShell from "@/components/tools/ToolShell";
import WhatsAppQuoteImportModal from "@/components/quote-check/WhatsAppQuoteImportModal";
import {
  inferMaterialRole,
  type ParsedQuoteItem,
} from "@/lib/estimation/whatsapp-quote-parser";
import QuoteFileImport, {
  type QuoteReadResult,
} from "@/components/quote-check/QuoteFileImport";
import QuoteAuditPanel from "@/components/quote-check/QuoteAuditPanel";
import EstimateBaselineCard, {
  baselineLabel,
} from "@/components/audit-track/EstimateBaselineCard";
import {
  auditQuote,
  sameUnit,
  type AuditLineInput,
} from "@/lib/quote-audit/quote-audit";
import { quoteBudgetFromAudit } from "@/lib/quote-audit/audit-report";
import {
  clearBaseline,
  loadBaseline,
  type EstimateBaseline,
} from "@/lib/quote-audit/estimate-baseline";
import {
  BUILD_STAGES,
  BUILD_STAGE_LABELS,
  isBuildStage,
  stageOfText,
} from "@/lib/quote-audit/build-stages";
import { readNumber, type StatedTotal } from "@/lib/quote-audit/quote-reader";
import { saveQuoteBudget } from "@/lib/build-tracker/tracker-store";

interface QuoteRow {
  key: string;
  role: string;
  description: string;
  quantity: string;
  unit: string;
  quotedRate: string;
  /** Build stage the line is for; "" reads it from the words. */
  stage: string;
  /** The line's stated amount, for a lump sum or to check the sum. */
  amount: string;
}

const newRow = (): QuoteRow => ({
  key: `row-${Math.random().toString(36).slice(2, 9)}`,
  role: "",
  description: "",
  quantity: "",
  unit: "",
  quotedRate: "",
  stage: "",
  amount: "",
});

const numberOrNull = (value: string) => {
  if (value.trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
};

const statusStyles: Record<string, string> = {
  fair: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30",
  over: "bg-red-50 text-red-700 border-red-200 dark:bg-red-500/10 dark:text-red-300 dark:border-red-500/30",
  under:
    "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30",
  no_reference:
    "bg-muted text-muted-foreground border-border dark:bg-white/5 dark:border-white/10",
  unit_mismatch:
    "bg-muted text-muted-foreground border-border dark:bg-white/5 dark:border-white/10",
  invalid:
    "bg-muted text-muted-foreground border-border dark:bg-white/5 dark:border-white/10",
};

const statusLabels: Record<string, string> = {
  fair: "Fair",
  over: "Above market",
  under: "Below market",
  no_reference: "No reference",
  unit_mismatch: "Unit differs",
  invalid: "Incomplete",
};

export default function QuoteCheck() {
  const { marketCode, market } = useMarket();
  // Quotes and the price book are both in this market's currency, and the
  // page promises not to convert them. formatCurrency() printed every amount
  // with the naira sign, and with a display FX rate set it converted the
  // figures a second time, so a $9,000 US quote read as ₦9,000.
  const currencySymbol = currencySymbolOrCode(market.currencyCode) || "";
  const money = (value: number) =>
    formatWithSymbol(value, currencySymbol, { decimals: "auto" });

  const [mappings, setMappings] = useState<MarketRoleMapping[]>([]);
  const [resolved, setResolved] = useState<
    Record<string, ResolvedMaterialPrice | null>
  >({});
  const [rows, setRows] = useState<QuoteRow[]>([newRow()]);
  const [isWhatsAppImportOpen, setIsWhatsAppImportOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [baseline, setBaseline] = useState<EstimateBaseline | null>(() =>
    loadBaseline(),
  );
  const [statedTotal, setStatedTotal] = useState("");
  const [subtotals, setSubtotals] = useState<StatedTotal[]>([]);
  const [paymentTerms, setPaymentTerms] = useState("");
  const [contractorName, setContractorName] = useState("");
  const [projectName, setProjectName] = useState(
    () => loadBaseline()?.projectName ?? "",
  );
  const [sourceLabel, setSourceLabel] = useState("typed in");
  const [readNotice, setReadNotice] = useState<string | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const cameFromEstimate = searchParams.get("from") === "estimate";

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setLoadError(null);
    setResolved({});
    fetchMarketRoleMappings(marketCode)
      .then((list) => {
        if (!active) return;
        setMappings(list);
        setIsLoading(false);
      })
      .catch((error) => {
        if (!active) return;
        setLoadError(
          getSafeError(error, "The price book could not be loaded."),
        );
        setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [marketCode]);

  // Resolve one price per role the quote actually uses. Nothing resolves for
  // rows the user left blank, so an empty page costs no queries.
  const rolesInUse = useMemo(() => {
    const roles = new Set<string>();
    for (const row of rows) {
      if (row.role && !(row.role in resolved)) roles.add(row.role);
    }
    return [...roles];
  }, [rows, resolved]);

  useEffect(() => {
    let active = true;
    for (const role of rolesInUse) {
      resolveMaterialPriceByRole(role as MarketRoleMapping["role"], marketCode)
        .then((value) => {
          if (!active) return;
          setResolved((current) =>
            role in current ? current : { ...current, [role]: value },
          );
        })
        .catch(() => {
          if (!active) return;
          setResolved((current) =>
            role in current ? current : { ...current, [role]: null },
          );
        });
    }
    return () => {
      active = false;
    };
  }, [rolesInUse, marketCode]);

  const toReference = (role: string): QuoteReference | null => {
    const value = resolved[role];
    if (!value) return null;
    const unit =
      mappings.find((mapping) => mapping.role === role)?.unit_label ?? "";
    return {
      rate: value.price.price,
      unit,
      market: value.resolved_market,
      name: value.material.name,
      evidence: value.evidence,
    };
  };

  const engineLines: QuoteLineInput[] = rows.map((row) => ({
    key: row.key,
    description:
      row.description ||
      mappings.find((mapping) => mapping.role === row.role)?.display_name ||
      "Custom line",
    quantity: Number(row.quantity),
    unit: row.unit,
    quotedRate: Number(row.quotedRate),
    reference: row.role ? toReference(row.role) : null,
  }));

  const result = checkQuote(engineLines);

  const updateRow = (key: string, patch: Partial<QuoteRow>) => {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  };

  const removeRow = (key: string) => {
    setRows((current) =>
      current.length === 1 ? [newRow()] : current.filter((r) => r.key !== key),
    );
  };

  const importWhatsAppQuoteItems = (items: ParsedQuoteItem[]) => {
    const importedRows: QuoteRow[] = items.map((item) => ({
      key: `import-${Math.random().toString(36).slice(2, 9)}`,
      role: item.suggestedRole ?? "",
      description: item.description,
      quantity: String(item.quantity),
      unit: item.unit,
      quotedRate: String(item.quotedRate),
      stage: "",
      amount: "",
    }));
    setSourceLabel("WhatsApp message");
    setRows((current) => {
      const hasOnlyEmptyRow =
        current.length === 1 &&
        !current[0].description &&
        !current[0].quotedRate;
      return hasOnlyEmptyRow ? importedRows : [...current, ...importedRows];
    });
  };

  const hasOnlyEmptyRows = (current: QuoteRow[]) =>
    current.every(
      (row) => !row.description && !row.quotedRate && !row.amount && !row.role,
    );

  const importReadQuote = (read: QuoteReadResult) => {
    // The WhatsApp matcher knows the common brand and trade names; past that,
    // a line names a price book item when it says the item's own name.
    const roleOf = (text: string) => {
      const role = inferMaterialRole(text).role;
      if (role && mappings.some((item) => item.role === role)) return role;
      const words = text.toLowerCase();
      const named = mappings.find((item) =>
        [item.role.replace(/-/g, " "), item.display_name.toLowerCase()]
          .map((name) => name.split(/\s+/).filter((w) => w.length >= 4))
          .some(
            (parts) =>
              parts.length > 0 &&
              parts.every((part) =>
                new RegExp(`\\b${part.replace(/[^a-z0-9]/g, "")}`).test(words),
              ),
          ),
      );
      return named?.role ?? "";
    };
    const importedRows: QuoteRow[] = read.lines.map((line) => {
      const role = roleOf(line.description);
      // "bags" on the quote is the price book's "bag": written the price
      // book's way so the line is compared. A different unit stays as quoted.
      const bookUnit = role
        ? (mappings.find((item) => item.role === role)?.unit_label ?? "")
        : "";
      const unit =
        !line.unit || (bookUnit && sameUnit(line.unit, bookUnit))
          ? bookUnit || line.unit
          : line.unit;
      return {
        key: `read-${Math.random().toString(36).slice(2, 9)}`,
        role,
        description: line.description,
        quantity: line.quantity !== null ? String(line.quantity) : "",
        unit,
        quotedRate: line.rate !== null ? String(line.rate) : "",
        stage: "",
        amount: line.amount !== null ? String(line.amount) : "",
      };
    });
    setRows((current) =>
      hasOnlyEmptyRows(current) ? importedRows : [...current, ...importedRows],
    );
    const grand = read.statedTotals.filter((total) => total.kind === "total");
    if (grand.length) setStatedTotal(String(grand[grand.length - 1].amount));
    setSubtotals(
      read.statedTotals.filter((total) => total.kind === "subtotal"),
    );
    if (read.paymentTerms.length)
      setPaymentTerms((current) =>
        [current, ...read.paymentTerms].filter(Boolean).join("\n"),
      );
    setSourceLabel(read.sourceLabel);
    const notes: string[] = [
      `Read ${read.lines.length} ${read.lines.length === 1 ? "line" : "lines"} from ${read.sourceLabel}. Check them against the quote before relying on the result.`,
    ];
    if (read.confidence !== null && read.confidence < 70)
      notes.push(
        "The picture was hard to read, so some figures may be wrong. Compare each line with the paper quote.",
      );
    if (read.unread.length)
      notes.push(
        `${read.unread.length} ${read.unread.length === 1 ? "line has" : "lines have"} no price and ${read.unread.length === 1 ? "was" : "were"} left out: ${read.unread.slice(0, 3).join("; ")}${read.unread.length > 3 ? "…" : ""}`,
      );
    if (
      read.currency &&
      read.currency.toUpperCase() !== market.currencyCode.toUpperCase()
    )
      notes.push(
        `The quote shows ${read.currency}, but this page is set to ${market.currencyCode}. Switch market so the prices compare.`,
      );
    setReadNotice(notes.join(" "));
  };

  const auditLines: AuditLineInput[] = rows
    .filter(
      (row) =>
        row.description.trim() ||
        row.role ||
        row.quotedRate !== "" ||
        row.amount !== "",
    )
    .map((row) => {
      const reference = row.role ? toReference(row.role) : null;
      const description =
        row.description ||
        mappings.find((mapping) => mapping.role === row.role)?.display_name ||
        "Custom line";
      return {
        key: row.key,
        description,
        quantity: numberOrNull(row.quantity),
        unit: row.unit,
        rate: numberOrNull(row.quotedRate),
        amount: numberOrNull(row.amount),
        raw: description,
        stage: isBuildStage(row.stage) ? row.stage : undefined,
        priceBook: reference
          ? { rate: reference.rate, unit: reference.unit, name: reference.name }
          : null,
      };
    });

  const statedTotalValue = readNumber(statedTotal);
  const audit = auditLines.length
    ? auditQuote({
        lines: auditLines,
        statedTotals: [
          ...subtotals,
          ...(statedTotalValue && statedTotalValue > 0
            ? [
                {
                  label: "Total",
                  amount: statedTotalValue,
                  kind: "total" as const,
                },
              ]
            : []),
        ],
        paymentTerms: paymentTerms
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        baseline:
          baseline &&
          baseline.currencyCode.toUpperCase() ===
            market.currencyCode.toUpperCase()
            ? baseline
            : null,
        fairBand: 0.1,
        money,
      })
    : null;

  const trackWithQuote = () => {
    if (!audit) return;
    const { budgets, unassigned } = quoteBudgetFromAudit(audit);
    const saved = saveQuoteBudget({
      label: `${contractorName.trim() ? `${contractorName.trim()}'s quote` : "Contractor's quote"} (${sourceLabel})`,
      currencyCode: market.currencyCode,
      marketCode,
      budgets,
      unassigned,
      projectName: projectName.trim(),
    });
    if (!saved) {
      setTrackError(
        "This browser would not pass the quote on. Open Track My Build and enter the budget there.",
      );
      return;
    }
    navigate("/track-my-build?from=quote");
  };

  const resultFor = (key: string) =>
    result.lines.find((line) => line.key === key) ?? null;

  return (
    <ToolShell route="/quote-check" hideDisclaimer>
      <Container className="py-10">
        <div className="mt-8 grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section aria-labelledby="quote-lines" className="space-y-4">
            <QuoteFileImport onRead={importReadQuote} />
            {cameFromEstimate && baseline && (
              <p
                role="status"
                className="rounded-lg bg-primary/5 p-3 text-xs text-foreground"
              >
                Your estimate is attached. Bring in the contractor's quote and
                it is checked against it, stage by stage.
              </p>
            )}
            <EstimateBaselineCard
              baseline={baseline}
              money={money}
              marketCode={marketCode}
              onClear={() => {
                clearBaseline();
                setBaseline(null);
              }}
              emptyText="Without an estimate, each line is still checked against market prices and the quote's own sums. Attach an estimate to see whether each stage, and the whole quote, is priced fairly."
            />
            {readNotice && (
              <p
                role="status"
                className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground"
              >
                {readNotice}
              </p>
            )}
            <div className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-muted-foreground">
                Contractor's name
                <input
                  type="text"
                  className="input-field mt-1 w-full"
                  placeholder="Who sent the quote"
                  value={contractorName}
                  onChange={(event) => setContractorName(event.target.value)}
                />
              </label>
              <label className="block text-xs font-medium text-muted-foreground">
                Project name
                <input
                  type="text"
                  className="input-field mt-1 w-full"
                  placeholder="My 3-bedroom bungalow"
                  value={projectName}
                  onChange={(event) => setProjectName(event.target.value)}
                />
              </label>
              <label className="block text-xs font-medium text-muted-foreground">
                Quote's own total{currencySymbol ? ` (${currencySymbol})` : ""}
                <input
                  type="text"
                  inputMode="decimal"
                  className="input-field mt-1 w-full"
                  placeholder="The grand total written on the quote"
                  value={statedTotal}
                  onChange={(event) => setStatedTotal(event.target.value)}
                />
              </label>
              <label className="block text-xs font-medium text-muted-foreground">
                Payment terms
                <textarea
                  className="input-field mt-1 min-h-[42px] w-full"
                  placeholder="e.g. 60% deposit, balance on completion"
                  value={paymentTerms}
                  onChange={(event) => setPaymentTerms(event.target.value)}
                />
              </label>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <h2
                id="quote-lines"
                className="text-lg font-semibold text-foreground"
              >
                Quote lines
              </h2>
              <div className="flex items-center gap-2">
                <p className="text-xs text-muted-foreground">
                  {market.countryName} price book
                </p>
                <button
                  type="button"
                  onClick={() => setIsWhatsAppImportOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/15 dark:text-emerald-300"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Import WhatsApp Quote
                </button>
              </div>
            </div>

            {loadError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{loadError}</p>
              </div>
            )}

            {rows.map((row, index) => {
              const line = resultFor(row.key);
              // A picked item whose price book rate has not come back yet is
              // still being looked up. It used to show "No reference" and
              // "No price book rate" until the answer arrived.
              const pending = Boolean(row.role) && !(row.role in resolved);
              const touched = row.quantity !== "" || row.quotedRate !== "";
              const reference = row.role ? resolved[row.role] : null;
              const evidence = row.role ? toReference(row.role) : null;
              const mapping = mappings.find((item) => item.role === row.role);
              return (
                <article
                  key={row.key}
                  className="rounded-xl border border-border bg-card p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-foreground">
                      Line {index + 1}
                    </p>
                    <div className="flex items-center gap-2">
                      {pending && touched && (
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusStyles.no_reference}`}
                        >
                          Checking price book
                        </span>
                      )}
                      {!pending && line && line.status !== "invalid" && (
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusStyles[line.status]}`}
                        >
                          {statusLabels[line.status]}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeRow(row.key)}
                        className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        aria-label={`Remove line ${index + 1}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-muted-foreground">
                      Item from the price book
                      <select
                        className="input-field mt-1 w-full"
                        value={row.role}
                        onChange={(event) => {
                          const role = event.target.value;
                          const picked = mappings.find(
                            (item) => item.role === role,
                          );
                          updateRow(row.key, {
                            role,
                            unit: picked?.unit_label ?? row.unit,
                            description:
                              picked?.display_name ?? row.description,
                          });
                        }}
                      >
                        <option value="">Custom line, no reference</option>
                        {mappings.map((item) => (
                          <option key={item.role} value={item.role}>
                            {item.display_name}
                          </option>
                        ))}
                      </select>
                    </label>

                    {!row.role && (
                      <label className="block text-xs font-medium text-muted-foreground">
                        Description
                        <input
                          type="text"
                          className="input-field mt-1 w-full"
                          placeholder="What the supplier quoted"
                          value={row.description}
                          onChange={(event) =>
                            updateRow(row.key, {
                              description: event.target.value,
                            })
                          }
                        />
                      </label>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-xs font-medium text-muted-foreground">
                        Quantity
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          className="input-field mt-1 w-full"
                          value={row.quantity}
                          onChange={(event) =>
                            updateRow(row.key, { quantity: event.target.value })
                          }
                        />
                      </label>
                      <label className="block text-xs font-medium text-muted-foreground">
                        Unit
                        <input
                          type="text"
                          className="input-field mt-1 w-full"
                          placeholder={mapping?.unit_label ?? "bag, m2, piece"}
                          value={row.unit}
                          onChange={(event) =>
                            updateRow(row.key, { unit: event.target.value })
                          }
                        />
                      </label>
                    </div>

                    <label className="block text-xs font-medium text-muted-foreground">
                      Quoted rate per unit
                      {currencySymbol ? ` (${currencySymbol})` : ""}
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        className="input-field mt-1 w-full"
                        value={row.quotedRate}
                        onChange={(event) =>
                          updateRow(row.key, { quotedRate: event.target.value })
                        }
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3 sm:col-span-2">
                      <label className="block text-xs font-medium text-muted-foreground">
                        Line amount
                        {currencySymbol ? ` (${currencySymbol})` : ""}
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          className="input-field mt-1 w-full"
                          placeholder="For a lump sum"
                          value={row.amount}
                          onChange={(event) =>
                            updateRow(row.key, { amount: event.target.value })
                          }
                        />
                      </label>
                      <label className="block text-xs font-medium text-muted-foreground">
                        Stage of the build
                        <select
                          className="input-field mt-1 w-full"
                          value={row.stage}
                          onChange={(event) =>
                            updateRow(row.key, { stage: event.target.value })
                          }
                        >
                          <option value="">
                            {(() => {
                              const read = stageOfText(
                                row.description || mapping?.display_name || "",
                              );
                              return read
                                ? `${BUILD_STAGE_LABELS[read]} (from the words)`
                                : "No stage";
                            })()}
                          </option>
                          {BUILD_STAGES.map((stage) => (
                            <option key={stage} value={stage}>
                              {BUILD_STAGE_LABELS[stage]}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>

                  {pending && touched && (
                    <p
                      role="status"
                      className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground"
                    >
                      Looking up the {market.countryName} price book rate for
                      this item.
                    </p>
                  )}
                  {/* A half-filled line is not counted; say so instead of
                      leaving the row silent. */}
                  {line && line.status === "invalid" && touched && (
                    <p
                      role="status"
                      className="mt-3 border-t border-border pt-3 text-xs text-amber-700 dark:text-amber-300"
                    >
                      {line.note}
                    </p>
                  )}
                  {!pending && line && line.status !== "invalid" && (
                    <div className="mt-3 space-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
                      <p>{line.note}</p>
                      {line.referenceRate !== null && (
                        <p className="text-foreground">
                          Market rate {money(line.referenceRate)} per{" "}
                          {line.unit}. Line total {money(line.quotedAmount)}{" "}
                          against {money(line.referenceAmount ?? 0)} at market.
                        </p>
                      )}
                      {reference && evidence && (
                        <p>
                          {reference.material.name} in{" "}
                          {reference.resolved_market} price book.{" "}
                          {evidenceSentence(reference.evidence)}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}

            <button
              type="button"
              onClick={() => setRows((current) => [...current, newRow()])}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Plus className="h-4 w-4" /> Add another line
            </button>

            {!isLoading && !loadError && mappings.length === 0 && (
              <p className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                This market has no price book items yet, so quotes can be
                recorded but not judged. Add material prices for{" "}
                {market.countryName} in the price book, or switch market, and
                the comparison becomes available.
              </p>
            )}

            {audit ? (
              <QuoteAuditPanel
                audit={audit}
                money={money}
                projectName={projectName}
                contractorName={contractorName}
                sourceLabel={sourceLabel}
                baselineLabel={baseline ? baselineLabel(baseline) : null}
                onTrack={trackWithQuote}
              />
            ) : null}
            {trackError && (
              <p
                role="alert"
                className="text-xs text-red-700 dark:text-red-300"
              >
                {trackError}
              </p>
            )}
          </section>

          <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="text-sm font-semibold text-foreground">Verdict</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {result.verdict}
              </p>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">Quoted total</dt>
                  <dd className="font-semibold text-foreground">
                    {money(result.quotedTotal)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">
                    Comparable at market
                  </dt>
                  <dd className="font-semibold text-foreground">
                    {money(result.comparableReferenceTotal)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">Difference</dt>
                  <dd
                    className={`font-semibold ${
                      result.comparableDelta > 0
                        ? "text-red-600 dark:text-red-400"
                        : result.comparableDelta < 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-foreground"
                    }`}
                  >
                    {money(result.comparableDelta)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">Above market</dt>
                  <dd className="font-semibold text-foreground">
                    {money(result.overpricedAmount)}
                  </dd>
                </div>
              </dl>
            </div>

            <HowCalculatedSection
              methodologyText="The quote audit reads every line, checks that quantity times rate gives each line's amount and that the lines add up to the quote's own total, and looks for repeated items, lump sums, lines with no unit or no clear item, contingency above 10%, and money asked before the work starts. With a Frelux estimate attached, each stage and the whole quote are compared with it over the same scope, and labour's share of the quote with the estimate's; a quote far below the estimate is flagged too, because it often means extras later. Each line is quantity multiplied by the quoted rate. The reference amount is the same quantity at the price book rate for this market, compared only when the units match exactly. A line within 10% either side of the market rate is fair, above the band is marked above market, below the band is marked below market. Lines with no price book rate, or quoted in a different unit, are reported but never included in the comparison totals or the amount above market."
              assumptions={[
                {
                  label: "Fair band",
                  value: "10% either side of the market rate",
                },
                {
                  label: "Reference source",
                  value: `${market.countryName} price book, with the evidence class shown on each line`,
                },
                {
                  label: "Estimate comparison",
                  value:
                    "Up to 15% above the estimate is in line, more than 15% above is high, more than 30% above is far too high, more than 25% below is low",
                },
                {
                  label: "Currency",
                  value:
                    "Amounts stay in the quote currency and are not converted",
                },
              ]}
            />
          </aside>
        </div>
        <AdSlot slotKey="tools_mid" className="mt-8" />
        <WhatsAppQuoteImportModal
          isOpen={isWhatsAppImportOpen}
          onClose={() => setIsWhatsAppImportOpen(false)}
          onImportItems={importWhatsAppQuoteItems}
          mappings={mappings}
          currencyCode={market.currencyCode}
        />
      </Container>
    </ToolShell>
  );
}
