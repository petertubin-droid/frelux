/**
 * Diaspora Escrow Budget Tracker & Cross-Border Inflation Engine
 *
 * Models foreign currency sponsorship, parallel vs. official FX spread,
 * time-weighted compounding inflation buffer, and on-site material deviations.
 */

import TrackMyBuildLink from "@/components/build-tracker/TrackMyBuildLink";
import { useState, useMemo } from "react";
import Container from "@/components/ui/Container";
import { Button } from "@/components/ui/shadcn/button";
import { Badge } from "@/components/ui/shadcn/badge";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Plus,
  Trash2,
  Layers,
} from "lucide-react";
import {
  calculateDiasporaBudgetTracker,
  type DiasporaMilestone,
} from "@/lib/payments/diaspora-budget-tracker-engine";
import {} from "@/lib/seo";
import { Link } from "react-router-dom";
import ToolShell from "@/components/tools/ToolShell";
import BuildExpenseTrackerComponent from "@/components/diaspora/BuildExpenseTrackerComponent";
import { Receipt, TrendingUp } from "lucide-react";
import AdSlot from "@/components/ui/AdSlot";

type AmountParse =
  | { ok: true; value: number }
  | { ok: false; reason: "blank" | "nan" | "negative" };

/** Reads a typed amount. A blank box is not 0: it is named, never priced as nothing. */
function parseAmount(text: string): AmountParse {
  const trimmed = text.trim().replace(/,/g, "");
  if (trimmed === "") return { ok: false, reason: "blank" };
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return { ok: false, reason: "nan" };
  if (value < 0) return { ok: false, reason: "negative" };
  return { ok: true, value };
}

interface PhaseRow {
  name: string;
  allocatedText: string;
  spentText: string;
  completed: boolean;
}

const fmt = (n: number) =>
  n.toLocaleString(undefined, { maximumFractionDigits: 2 });

export default function DiasporaBudgetTracker() {
  const [activeView, setActiveView] = useState<"expense_tracker" | "fx_model">(
    "expense_tracker",
  );
  const [budgetText, setBudgetText] = useState("25000");
  const [sponsorCurrency, setSponsorCurrency] = useState("USD");
  const [localCurrency, setLocalCurrency] = useState("NGN");
  const [parallelText, setParallelText] = useState("1620");
  const [officialText, setOfficialText] = useState("1480");
  // The currency pair each rate box was typed for. Switching currency does not
  // change the numbers in the boxes, so the page asks for new rates instead of
  // reading 1,620 NGN per USD as 1,620 NGN per GBP.
  const [parallelFor, setParallelFor] = useState("USD/NGN");
  const [officialFor, setOfficialFor] = useState("USD/NGN");
  const [annualInflation, setAnnualInflation] = useState(28);
  const [timelineMonths, setTimelineMonths] = useState(8);

  const [rows, setRows] = useState<PhaseRow[]>([
    {
      name: "Land Acquisition & Survey",
      allocatedText: "6000",
      spentText: "9720000",
      completed: true,
    },
    {
      name: "Foundation & Substructure",
      allocatedText: "8000",
      spentText: "12960000",
      completed: true,
    },
    {
      name: "Superstructure & Blockwork",
      allocatedText: "6000",
      spentText: "0",
      completed: false,
    },
    {
      name: "Roofing, Windows & Plaster",
      allocatedText: "5000",
      spentText: "0",
      completed: false,
    },
  ]);

  const pair = `${sponsorCurrency}/${localCurrency}`;
  const budget = parseAmount(budgetText);
  const parallel = parseAmount(parallelText);
  const official = parseAmount(officialText);
  const parallelRate =
    parallel.ok && parallel.value > 0 ? parallel.value : null;

  const { issues, milestones } = useMemo(() => {
    const found: string[] = [];
    if (!budget.ok) {
      found.push(
        budget.reason === "blank"
          ? "Enter the sponsor budget."
          : budget.reason === "nan"
            ? "Sponsor budget is not a number."
            : "Sponsor budget cannot be negative.",
      );
    }
    if (!parallel.ok && parallel.reason === "blank") {
      found.push("Enter the parallel (street) FX rate.");
    } else if (!parallelRate) {
      found.push("The parallel (street) FX rate must be a number above 0.");
    }
    if (
      !(official.ok || official.reason === "blank") ||
      (official.ok && official.value <= 0)
    ) {
      found.push(
        "The official FX rate must be a number above 0, or left blank.",
      );
    }
    const stale = [
      parallelFor !== pair ? "parallel" : null,
      officialText.trim() !== "" && officialFor !== pair ? "official" : null,
    ].filter(Boolean);
    if (stale.length > 0) {
      found.push(
        `The ${stale.join(" and ")} FX ${stale.length > 1 ? "rates were" : "rate was"} entered for ${(stale[0] === "parallel" ? parallelFor : officialFor).replace("/", " to ")}. Enter today's ${sponsorCurrency} to ${localCurrency} ${stale.length > 1 ? "rates" : "rate"}${stale.includes("official") ? " (or clear the official rate)" : ""}.`,
      );
    }
    const parsed: DiasporaMilestone[] = [];
    rows.forEach((r, i) => {
      const label = `Phase ${i + 1} (${r.name.trim() || "unnamed"})`;
      const a = parseAmount(r.allocatedText);
      const sp = parseAmount(r.spentText);
      if (!a.ok) {
        found.push(
          a.reason === "blank"
            ? `${label}: enter the allocated amount.`
            : `${label}: the allocated amount must be a number of 0 or more.`,
        );
      }
      if (!sp.ok) {
        found.push(
          sp.reason === "blank"
            ? `${label}: enter the on-site spend (0 if nothing is spent yet).`
            : `${label}: the on-site spend must be a number of 0 or more.`,
        );
      }
      if (a.ok && sp.ok) {
        parsed.push({
          name: r.name,
          allocatedForeign: a.value,
          spentLocal: sp.value,
          completed: r.completed,
        });
      }
    });
    return { issues: found, milestones: parsed };
  }, [
    budget,
    parallel,
    official,
    parallelRate,
    parallelFor,
    officialFor,
    officialText,
    pair,
    sponsorCurrency,
    localCurrency,
    rows,
  ]);

  const result = useMemo(() => {
    if (issues.length > 0 || !budget.ok || !parallelRate) return null;
    try {
      return calculateDiasporaBudgetTracker({
        sponsorBaseBudgetForeign: budget.value,
        sponsorCurrency,
        localCurrency,
        parallelExchangeRate: parallelRate,
        officialExchangeRate: official.ok ? official.value : undefined,
        annualInflationRatePercent: annualInflation,
        timelineMonths,
        milestones,
      });
    } catch {
      return null;
    }
  }, [
    issues,
    budget,
    parallelRate,
    official,
    sponsorCurrency,
    localCurrency,
    annualInflation,
    timelineMonths,
    milestones,
  ]);

  const setRate = (which: "parallel" | "official", text: string) => {
    if (which === "parallel") {
      setParallelText(text);
      setParallelFor(pair);
    } else {
      setOfficialText(text);
      setOfficialFor(pair);
    }
  };

  const addMilestone = () => {
    setRows((prev) => [
      ...prev,
      {
        name: `Milestone Phase #${prev.length + 1}`,
        allocatedText: "2500",
        spentText: "0",
        completed: false,
      },
    ]);
  };

  const removeMilestone = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const updateRow = (index: number, patch: Partial<PhaseRow>) => {
    setRows((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], ...patch };
      return copy;
    });
  };

  const exportAuditCSV = () => {
    if (!result) return;
    const csvRows = [
      ["FRELUX Diaspora Escrow Forensic Audit & Inflation Schedule", ""],
      [
        "Sponsor Budget",
        `${result.sponsorBudgetForeign.toLocaleString()} ${sponsorCurrency}`,
      ],
      [
        "Parallel FX Rate",
        `1 ${sponsorCurrency} = ${result.parallelExchangeRate} ${localCurrency}`,
      ],
      [
        "Official FX Rate",
        result.officialExchangeRate === undefined
          ? "Not entered"
          : `1 ${sponsorCurrency} = ${result.officialExchangeRate} ${localCurrency}`,
      ],
      [
        "Exchange Rate Spread (Gap)",
        result.exchangeRateGapPercent === undefined
          ? "No official rate entered"
          : `${result.exchangeRateGapPercent}%`,
      ],
      ["Project Timeline", `${timelineMonths} Months`],
      ["Annual Construction Inflation", `${annualInflation}%`],
      ["Inflation Compounding Multiplier", `${result.inflationMultiplier}x`],
      [
        "Inflation-Adjusted Target Cost",
        `${result.inflationAdjustedProjectedForeign.toLocaleString()} ${sponsorCurrency}`,
      ],
      [
        "Funds Disbursed Overseas",
        `${result.totalSentForeign.toLocaleString()} ${sponsorCurrency}`,
      ],
      [
        "On-Site Spend In Local Currency",
        `${result.totalSpentLocal.toLocaleString()} ${localCurrency}`,
      ],
      [
        "On-Site Spend Converted to Sponsor Currency",
        `${result.equivalentSpentForeign.toLocaleString()} ${sponsorCurrency}`,
      ],
      ["Material Variance / Deviation", `${result.materialDeviationPercent}%`],
      ["--- MILESTONES BREAKDOWN ---", ""],
      ["Milestone Name", "Allocated (Foreign)", "Spent (Local)", "Status"],
      ...milestones.map((m) => [
        m.name,
        String(m.allocatedForeign),
        String(m.spentLocal),
        m.completed ? "Completed & Disbursed" : "In Progress",
      ]),
    ];

    const csvContent = csvRows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `diaspora-budget-audit-${sponsorCurrency}-${localCurrency}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <ToolShell route="/diaspora-budget-tracker" hideDisclaimer>
      <div className="min-h-screen bg-background py-8">
        <Container>
          {/* View Switcher Tabs */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
            <div className="inline-flex rounded-lg border border-border bg-muted/40 p-1 text-xs">
              <button
                type="button"
                onClick={() => setActiveView("expense_tracker")}
                className={`inline-flex items-center gap-2 rounded-md px-4 py-2 font-semibold transition ${
                  activeView === "expense_tracker"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Receipt className="h-4 w-4" />
                Live Build Expense &amp; Receipt Tracker
              </button>
              <button
                type="button"
                onClick={() => setActiveView("fx_model")}
                className={`inline-flex items-center gap-2 rounded-md px-4 py-2 font-semibold transition ${
                  activeView === "fx_model"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <TrendingUp className="h-4 w-4" />
                Cross-Border Inflation &amp; FX Forecaster
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Diaspora building protection: forensic receipts + macroeconomic
              hedging.
            </p>
          </div>

          {activeView === "expense_tracker" ? (
            <div className="mb-10">
              <BuildExpenseTrackerComponent />
            </div>
          ) : (
            <>
              {/* Top Currency & FX Rate Bar */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 my-8">
                <div className="p-4 rounded-xl border border-border bg-card">
                  <span className="text-xs text-muted-foreground block mb-1">
                    Sponsor Budget ({sponsorCurrency})
                  </span>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Sponsor currency"
                      value={sponsorCurrency}
                      onChange={(e) => setSponsorCurrency(e.target.value)}
                      className="rounded border border-input bg-background text-xs font-semibold px-1 py-0.5"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="GBP">GBP (£)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="CAD">CAD ($)</option>
                    </select>
                    <input
                      aria-label="Sponsor budget"
                      type="text"
                      inputMode="decimal"
                      value={budgetText}
                      onChange={(e) => setBudgetText(e.target.value)}
                      className="w-full text-xl font-bold font-mono bg-transparent border-none focus:outline-hidden"
                    />
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Original foreign allocation
                  </span>
                </div>

                <div className="p-4 rounded-xl border border-border bg-card">
                  <span className="text-xs text-muted-foreground block mb-1">
                    Parallel (Street) FX Rate
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold">
                      {sponsorCurrency}/
                    </span>
                    <select
                      aria-label="Local currency"
                      value={localCurrency}
                      onChange={(e) => setLocalCurrency(e.target.value)}
                      className="rounded border border-input bg-background text-xs font-semibold px-1 py-0.5"
                    >
                      <option value="NGN">NGN (₦)</option>
                      <option value="GHS">GHS (₵)</option>
                      <option value="KES">KES (KSh)</option>
                      <option value="ZAR">ZAR (R)</option>
                    </select>
                    <input
                      aria-label="Parallel FX rate"
                      type="text"
                      inputMode="decimal"
                      value={parallelText}
                      onChange={(e) => setRate("parallel", e.target.value)}
                      className="w-full text-xl font-bold font-mono bg-transparent border-none focus:outline-hidden"
                    />
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Actual contractor liquidity rate
                  </span>
                </div>

                <div className="p-4 rounded-xl border border-border bg-card">
                  <span className="text-xs text-muted-foreground block mb-1">
                    Official Bank FX Rate
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">
                      {sponsorCurrency}/{localCurrency}
                    </span>
                    <input
                      aria-label="Official FX rate"
                      type="text"
                      inputMode="decimal"
                      placeholder="Optional"
                      value={officialText}
                      onChange={(e) => setRate("official", e.target.value)}
                      className="w-full text-xl font-bold font-mono bg-transparent border-none focus:outline-hidden"
                    />
                  </div>
                  <span className="text-xs text-amber-500 font-medium">
                    {result?.exchangeRateGapPercent === undefined
                      ? "Enter the official rate to see the spread"
                      : `${result.exchangeRateGapPercent > 0 ? "+" : ""}${result.exchangeRateGapPercent}% Parallel Spread`}
                  </span>
                </div>

                <div className="p-4 rounded-xl border border-primary/20 bg-primary/5">
                  <span className="text-xs text-primary font-semibold block mb-1">
                    Inflation-Adjusted Target
                  </span>
                  <div
                    data-testid="inflation-target"
                    className="text-2xl font-bold font-mono text-foreground"
                  >
                    {result
                      ? `${fmt(result.inflationAdjustedProjectedForeign)} ${sponsorCurrency}`
                      : "—"}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {result
                      ? `+${Math.round((result.inflationMultiplier - 1) * 100)}% buffer over ${timelineMonths}mo`
                      : "Fix the boxes below to see the target"}
                  </span>
                </div>
              </div>

              {issues.length > 0 && (
                <div
                  role="alert"
                  className="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm"
                >
                  <p className="font-semibold">
                    No figures are shown until these are fixed:
                  </p>
                  <ul className="mt-1 list-disc pl-5">
                    {issues.map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result &&
                result.allocatedTotalForeign !==
                  result.sponsorBudgetForeign && (
                  <p
                    role="status"
                    className="mb-6 rounded-xl border border-border bg-muted/40 p-3 text-sm"
                  >
                    {result.allocatedTotalForeign > result.sponsorBudgetForeign
                      ? `The phases allocate ${fmt(result.allocatedTotalForeign)} ${sponsorCurrency}, ${fmt(result.allocatedTotalForeign - result.sponsorBudgetForeign)} ${sponsorCurrency} more than the sponsor budget of ${fmt(result.sponsorBudgetForeign)} ${sponsorCurrency}.`
                      : `The phases allocate ${fmt(result.allocatedTotalForeign)} ${sponsorCurrency}; ${fmt(result.sponsorBudgetForeign - result.allocatedTotalForeign)} ${sponsorCurrency} of the sponsor budget is not yet given to a phase.`}
                  </p>
                )}

              {/* Inflation & Risk Config Panel */}
              <div className="rounded-xl border border-border bg-card p-6 mb-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-semibold text-foreground">
                      Annual Construction Inflation
                    </label>
                    <Badge variant="outline" className="text-xs font-mono">
                      {annualInflation}% / yr
                    </Badge>
                  </div>
                  <input
                    aria-label="Annual Construction Inflation"
                    type="range"
                    min="0"
                    max="60"
                    value={annualInflation}
                    onChange={(e) => setAnnualInflation(Number(e.target.value))}
                    className="w-full accent-primary"
                  />
                  <span className="text-xs text-muted-foreground block mt-1">
                    Cement, steel, transport & regional supply chain inflation.
                  </span>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-semibold text-foreground">
                      Project Build Duration
                    </label>
                    <Badge variant="outline" className="text-xs font-mono">
                      {timelineMonths} Months
                    </Badge>
                  </div>
                  <input
                    aria-label="Project Build Duration"
                    type="range"
                    min="1"
                    max="24"
                    value={timelineMonths}
                    onChange={(e) => setTimelineMonths(Number(e.target.value))}
                    className="w-full accent-primary"
                  />
                  <span className="text-xs text-muted-foreground block mt-1">
                    Compounding interval: (1 + r)^(t/12).
                  </span>
                </div>

                <div className="flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-semibold text-foreground block mb-1">
                      Budget Variance Health
                    </span>
                    <div
                      className="flex items-center gap-2"
                      data-testid="budget-health"
                    >
                      {!result ? (
                        <span className="text-xs text-muted-foreground">—</span>
                      ) : result.isOverBudget ? (
                        <Badge variant="destructive" className="gap-1 text-xs">
                          <AlertTriangle className="h-3.5 w-3.5" /> High Risk
                          Over-Budget
                        </Badge>
                      ) : (
                        <Badge
                          variant="default"
                          className="gap-1 text-xs bg-emerald-600 hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Budget
                          On-Track
                        </Badge>
                      )}
                      {result && (
                        <span className="text-xs font-mono font-bold">
                          {result.materialDeviationPercent > 0
                            ? `+${result.materialDeviationPercent}%`
                            : `${result.materialDeviationPercent}%`}
                        </span>
                      )}
                    </div>
                    {result && (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        Spent {fmt(result.equivalentSpentForeign)}{" "}
                        {sponsorCurrency} against{" "}
                        {fmt(result.startedAllocatedForeign)} {sponsorCurrency}{" "}
                        allocated to the phases started.
                      </span>
                    )}
                  </div>
                  <Button
                    onClick={exportAuditCSV}
                    disabled={!result}
                    variant="outline"
                    size="sm"
                    className="gap-2 text-xs mt-3 w-full"
                  >
                    <Download className="h-3.5 w-3.5" /> Export Forensic Audit
                    CSV
                  </Button>
                </div>
              </div>

              {/* Milestones Breakdown */}
              <div className="rounded-xl border border-border bg-card p-6 mb-8 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                    <Layers className="h-5 w-5 text-primary" /> Phase Milestones
                    & Local Spend Verification
                  </h3>
                  <Button
                    size="sm"
                    onClick={addMilestone}
                    className="gap-1.5 text-xs"
                  >
                    <Plus className="h-4 w-4" /> Add Phase
                  </Button>
                </div>

                <div className="space-y-3">
                  {rows.map((m, idx) => {
                    const n = idx + 1;
                    const a = parseAmount(m.allocatedText);
                    const sp = parseAmount(m.spentText);
                    const spentLocal = sp.ok ? sp.value : 0;
                    const rateOk =
                      parallelRate !== null && parallelFor === pair;
                    const equivalent =
                      rateOk && sp.ok
                        ? spentLocal / (parallelRate as number)
                        : null;
                    const variance =
                      equivalent !== null &&
                      a.ok &&
                      a.value > 0 &&
                      spentLocal > 0
                        ? Math.round(((equivalent - a.value) / a.value) * 100)
                        : 0;

                    return (
                      <div
                        key={idx}
                        className={`p-4 rounded-xl border transition-all ${
                          m.completed
                            ? "border-emerald-500/30 bg-emerald-500/5"
                            : "border-border bg-muted/20"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              aria-label={`Phase ${n} completed`}
                              checked={m.completed}
                              onChange={(e) =>
                                updateRow(idx, { completed: e.target.checked })
                              }
                              className="h-4 w-4 rounded accent-primary"
                            />
                            <input
                              type="text"
                              aria-label={`Phase ${n} name`}
                              value={m.name}
                              onChange={(e) =>
                                updateRow(idx, { name: e.target.value })
                              }
                              className="text-sm font-semibold bg-transparent border-none text-foreground focus:outline-hidden"
                            />
                          </div>
                          <div className="flex items-center gap-3">
                            <Badge
                              variant={m.completed ? "default" : "outline"}
                              className={`text-xs ${m.completed ? "bg-emerald-600" : ""}`}
                            >
                              {m.completed
                                ? "Disbursed / Cleared"
                                : "Pending Inspection"}
                            </Badge>
                            <button
                              type="button"
                              aria-label={`Remove phase ${n}`}
                              onClick={() => removeMilestone(idx)}
                              className="text-muted-foreground hover:text-red-500 p-1"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <span className="text-muted-foreground block mb-1">
                              Allocated ({sponsorCurrency})
                            </span>
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`Phase ${n} allocated (${sponsorCurrency})`}
                              value={m.allocatedText}
                              onChange={(e) =>
                                updateRow(idx, {
                                  allocatedText: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 font-mono"
                            />
                          </div>

                          <div>
                            <span className="text-muted-foreground block mb-1">
                              Actual On-Site ({localCurrency})
                            </span>
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`Phase ${n} on-site spend (${localCurrency})`}
                              value={m.spentText}
                              onChange={(e) =>
                                updateRow(idx, { spentText: e.target.value })
                              }
                              className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 font-mono"
                            />
                          </div>

                          <div className="flex flex-col justify-center">
                            <span className="text-muted-foreground block mb-1">
                              Forensic Equiv. ({sponsorCurrency})
                            </span>
                            <div
                              data-testid={`phase-${n}-equivalent`}
                              className="font-mono font-semibold text-foreground"
                            >
                              {equivalent === null
                                ? "—"
                                : `${Math.round(equivalent).toLocaleString()} ${sponsorCurrency}`}
                              {equivalent !== null && spentLocal > 0 && (
                                <span
                                  className={`ml-2 text-xs ${
                                    variance > 0
                                      ? "text-red-500"
                                      : "text-emerald-500"
                                  }`}
                                >
                                  (
                                  {variance > 0
                                    ? `+${variance}%`
                                    : `${variance}%`}
                                  )
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Cross Navigation */}
              <div className="flex flex-wrap gap-4 pt-4 border-t border-border">
                <Link
                  to="/escrow"
                  className="text-xs text-primary hover:underline font-semibold flex items-center gap-1"
                >
                  ← View Milestone Escrow Vault
                </Link>
                <Link
                  to="/water-tower-staging-estimator"
                  className="text-xs text-primary hover:underline font-semibold flex items-center gap-1"
                >
                  Water Tower Staging Estimator →
                </Link>
                <Link
                  to="/electrical-conduit-wiring-estimator"
                  className="text-xs text-primary hover:underline font-semibold flex items-center gap-1"
                >
                  Electrical Conduit Router →
                </Link>
              </div>
            </>
          )}
          <TrackMyBuildLink
            className="mt-8"
            path="/diaspora-budget-tracker"
          />
        </Container>
      </div>
      {/* One in-content ad after the tool (hidden for paid subscribers). */}
      <AdSlot
        slotKey="calculator_native"
        className="mx-auto mt-8 w-full max-w-5xl px-4 sm:px-6"
      />
    </ToolShell>
  );
}
