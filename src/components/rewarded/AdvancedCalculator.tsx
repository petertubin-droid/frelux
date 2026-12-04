import { currencySymbolOrCode } from "@/lib/international/currency-format";
import { escapeHtml } from "@/lib/sanitization";
import {
  buildReceiptDocument,
  printWhenImagesReady,
  receiptKeyValues,
  receiptSection,
} from "@/lib/estimation/receipt-document";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import { useState, useEffect, useCallback, useRef, useId } from "react";
import {
  Bot,
  Save,
  Copy,
  Download,
  Trash2,
  Loader2,
  Layers,
  DollarSign,
  Brain,
} from "lucide-react";
import { formatCurrency, formatNumber } from "@/lib/utils";
import {
  saveAdvancedEstimate,
  fetchAdvancedEstimates,
  deleteAdvancedEstimate,
} from "@/lib/queries";
import { supabase } from "@/lib/supabase";
import type { AdvancedEstimateData } from "@/types";
import { PremiumFeatureGate } from "@/components/premium/PremiumFeatureGate";
import { useAuth } from "@/lib/auth";
import {
  useMarket,
  useQuoteCurrencyCode,
} from "@/lib/international/market-context";
import { Button } from "@/components/ui/shadcn/button";
import { tx } from "@/lib/i18n";
import { NumericInput } from "@/components/ui/NumericInput";

interface Props {
  /** Identifies which calculator this is attached to, e.g. "paint", "tile", "pop", "screeding" */
  toolKey?: string;
  /** Human-readable label for the calculator type, shown in the header */
  toolLabel?: string;
  /** A text summary of the current calculator's results that the AI can analyze */
  contextSummary: string;
  /** Anonymous client hash from rewarded access */
  clientHash: string;
}

type Tab = "breakdown" | "costs" | "ai" | "saved";

/** Ask the assistant and read the answer, or the reason there is none. */
async function askStudio(prompt: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{
    response?: string;
    error?: string;
  }>("ai-studio", { body: { tool: "chat", prompt } });

  if (error) {
    // FunctionsHttpError keeps the function JSON body on context, and that body
    // says why: no key, rate limited, forbidden. Showing it beats a blank box
    // that reads like the assistant is broken.
    let detail: string | null = null;
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (body && typeof body.error === "string") detail = body.error;
    } catch {
      detail = null;
    }
    return (
      detail ||
      data?.error ||
      "The AI assistant could not be reached. Please try again."
    );
  }

  return (
    data?.response ||
    data?.error ||
    "The AI assistant returned an empty answer. Please try again."
  );
}

export function AdvancedCalculator({
  toolKey = "advanced_calculator",
  toolLabel = "Advanced Calculator",
  contextSummary,
  clientHash,
}: Props) {
  const { market } = useMarket();
  const quoteCurrencyCode = useQuoteCurrencyCode();
  const currencySymbol =
    market.currencySymbol || currencySymbolOrCode(market?.currencyCode ?? "");
  const currencyCode = quoteCurrencyCode;
  const [tab, setTab] = useState<Tab>("ai");
  const [savedEstimates, setSavedEstimates] = useState<
    {
      id: string;
      title: string;
      totalCost: number;
      currency: string;
      estimateData: AdvancedEstimateData;
      createdAt: string;
    }[]
  >([]);
  const [saveTitle, setSaveTitle] = useState("");
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [aiBreakdown, setAiBreakdown] = useState<string | null>(null);
  const [aiBreakdownLoading, setAiBreakdownLoading] = useState(false);
  const [aiQuestion, setAiQuestion] = useState("");
  const [pdfGateOpen, setPdfGateOpen] = useState(false);
  const [pdfUnlocked, setPdfUnlocked] = useState(false);
  const { isPaid } = useAuth();

  // Stability: the AI breakdown is a PAID ai-studio call. It is
  // fetched lazily — when the AI Analysis tab is first opened —
  // and only once per unique contextSummary, never on mount and
  // never once per re-render (the inline template-literal prop
  // changes identity every render, which used to retrigger the
  // effect on every keystroke upstream). The Refresh button
  // remains the explicit way to refetch.
  const fetchedSignatureRef = useRef<string | null>(null);
  const wasBreakdownTabRef = useRef(false);

  // Universal cost adjustment inputs (work for any calculator type)
  const [costAdjust, setCostAdjust] = useState({
    labourCost: 0,
    transportCost: 0,
    wastePercentage: 10,
    markupPercentage: 0,
    profitPercentage: 0,
    taxPercentage: 0, // never assume a jurisdiction rate; user enters theirs
  });

  // A breakdown is a paid call and it is only meaningful when there is a real
  // project to analyse. The Smart Calculator used to mount this panel with a
  // placeholder summary, so the model was asked to analyse nothing.
  const hasProjectToAnalyse = contextSummary.trim().length >= 12;

  // Fetch AI breakdown for non-screeding calculators on mount
  const fetchAiBreakdown = useCallback(async () => {
    if (!hasProjectToAnalyse) {
      setAiBreakdown(
        "Describe the project first. There is nothing to analyse yet, and a breakdown written without a project would be guesswork.",
      );
      setAiBreakdownLoading(false);
      return;
    }
    setAiBreakdownLoading(true);
    try {
      const prompt = `You are an expert construction cost analyst AI. Analyze the following calculator results and provide a detailed advanced breakdown.

${contextSummary}

Provide your analysis in this exact format:

## Advanced Breakdown
A detailed itemized breakdown of all materials, quantities, and costs.

## Cost Analysis
Analysis of the cost structure, highlighting where money is being spent.

## Smart Recommendations
3-5 specific, actionable recommendations to optimize costs, reduce waste, and improve project quality.

## Risk Assessment
Flag any unrealistic values, potential issues, or things to verify on site.

Use ${currencySymbol} (${currencyCode}) for all currency. Be specific with numbers. Keep it practical and concise.`;
      setAiBreakdown(await askStudio(prompt));
    } catch {
      setAiBreakdown("Unable to reach the AI assistant. Please try again.");
    }
    setAiBreakdownLoading(false);
  }, [contextSummary, currencySymbol, currencyCode, hasProjectToAnalyse]);

  useEffect(() => {
    const onTab = tab === "breakdown";
    if (
      onTab &&
      hasProjectToAnalyse &&
      !wasBreakdownTabRef.current &&
      fetchedSignatureRef.current !== contextSummary &&
      !aiBreakdownLoading
    ) {
      fetchedSignatureRef.current = contextSummary;
      fetchAiBreakdown();
    }
    wasBreakdownTabRef.current = onTab;
  }, [
    tab,
    contextSummary,
    aiBreakdownLoading,
    fetchAiBreakdown,
    hasProjectToAnalyse,
  ]);

  useEffect(() => {
    fetchAdvancedEstimates(clientHash).then(({ data }) => {
      setSavedEstimates(
        data.map((d) => ({
          id: d.id,
          title: d.title,
          totalCost: d.total_cost ?? 0,
          currency: d.currency,
          estimateData: d.estimate_data as unknown as AdvancedEstimateData,
          createdAt: d.created_at,
        })),
      );
    });
  }, [clientHash]);

  function updateCost<K extends keyof typeof costAdjust>(
    key: K,
    value: number,
  ) {
    // Stability: NaN and negative/nonsense inputs must never reach
    // the cost math, the AI context, or the PDF export. Costs are
    // floored at 0; percentages are clamped to [0, 100].
    let safe = Number.isFinite(value) ? value : 0;
    if (
      key === "wastePercentage" ||
      key === "markupPercentage" ||
      key === "profitPercentage" ||
      key === "taxPercentage"
    ) {
      safe = Math.min(100, Math.max(0, safe));
    } else {
      safe = Math.max(0, safe);
    }
    setCostAdjust((prev) => ({ ...prev, [key]: safe }));
  }

  async function handleSave() {
    setSaveStatus("saving");
    const title =
      saveTitle || `${toolLabel} estimate ${new Date().toLocaleDateString()}`;
    const { id, error, limited, nextStep } = await saveAdvancedEstimate({
      clientHash,
      toolKey,
      title,
      projectType: toolKey,
      estimateData: {
        contextSummary,
        aiBreakdown,
        costAdjust,
      } as unknown as Record<string, unknown>,
      totalCost: 0,
      currency: currencyCode,
    });
    if (error) {
      // A spent allowance is not an error the visitor caused by doing something
      // wrong, so it reads as a state with a way forward, not as a failure.
      setSaveStatus(
        limited
          ? [error, nextStep].filter(Boolean).join(" ")
          : `Error: ${error}`,
      );
      return;
    }
    setSaveStatus("saved");
    setSaveTitle("");
    const { data } = await fetchAdvancedEstimates(clientHash);
    setSavedEstimates(
      data.map((d) => ({
        id: d.id,
        title: d.title,
        totalCost: d.total_cost ?? 0,
        currency: d.currency,
        estimateData: d.estimate_data as unknown as AdvancedEstimateData,
        createdAt: d.created_at,
      })),
    );
    if (id) setSaveStatus(null);
  }

  async function handleDelete(id: string) {
    // Stability: a failed delete (offline, RLS) must NOT silently
    // remove the row from the list — the estimate still exists
    // server-side. Surface the error and keep the row.
    const { error } = await deleteAdvancedEstimate(id, clientHash);
    if (error) {
      setSaveStatus(`Error deleting estimate: ${error}`);
      window.setTimeout(() => setSaveStatus(null), 5000);
      return;
    }
    setSavedEstimates((prev) => prev.filter((e) => e.id !== id));
  }

  function handleDuplicate() {
    setSaveTitle(`${toolLabel} copy`);
    setSaveStatus(null);
  }

  function handleExportPDF() {
    // Paid subscribers bypass the gate
    if (!isPaid && !pdfUnlocked) {
      setPdfGateOpen(true);
      return;
    }
    const win = window.open("", "_blank");
    if (!win) {
      setSaveStatus(
        "Popup blocked. Please allow popups for this site to export PDF.",
      );
      window.setTimeout(() => setSaveStatus(null), 5000);
      return;
    }
    const html = generateAiQuotationHTML(
      toolLabel,
      contextSummary,
      aiBreakdown,
      costAdjust,
      currencySymbol,
    );
    win.document.write(html);
    win.document.close();
    printWhenImagesReady(win);
    // Session-scoped: reset unlock after use
    setPdfUnlocked(false);
  }

  // Stability: exporting from the SAVED tab must print the row
  // the user clicked — previously it silently printed whatever
  // was currently loaded in the calculator, a wrong-document bug.
  function handleExportSavedPDF(e: (typeof savedEstimates)[number]) {
    if (!isPaid && !pdfUnlocked) {
      setPdfGateOpen(true);
      return;
    }
    const win = window.open("", "_blank");
    if (!win) {
      setSaveStatus(
        "Popup blocked. Please allow popups for this site to export PDF.",
      );
      window.setTimeout(() => setSaveStatus(null), 5000);
      return;
    }
    const data = e.estimateData as unknown as {
      contextSummary?: string;
      aiBreakdown?: string | null;
      costAdjust?: typeof costAdjust;
    };
    const html = generateAiQuotationHTML(
      e.title,
      data.contextSummary ?? "Saved estimate",
      data.aiBreakdown ?? null,
      data.costAdjust ?? costAdjust,
      currencySymbol,
    );
    win.document.write(html);
    win.document.close();
    printWhenImagesReady(win);
    // Session-scoped: reset unlock after use
    setPdfUnlocked(false);
  }

  async function handleAiAsk() {
    if (!aiQuestion.trim()) return;
    setAiLoading(true);
    setAiResponse(null);
    try {
      const prompt = `You are an expert construction cost analyst AI. The user is working with a ${toolLabel}.

Here are the current calculator results:
${contextSummary}

Cost adjustments applied:
- Labour: ${currencySymbol}${formatNumber(costAdjust.labourCost)}
- Transport: ${currencySymbol}${formatNumber(costAdjust.transportCost)}
- Waste: ${costAdjust.wastePercentage}%
- Markup: ${costAdjust.markupPercentage}%
- Profit: ${costAdjust.profitPercentage}%
- Tax/VAT: ${costAdjust.taxPercentage}%

Question: ${aiQuestion}

Give a concise, practical answer with specific numbers and recommendations. Use ${currencySymbol} for currency.`;
      setAiResponse(await askStudio(prompt));
    } catch {
      setAiResponse(
        "Unable to reach the AI assistant right now. Please try again.",
      );
    }
    setAiLoading(false);
  }

  async function handleAiRecommendations() {
    setAiLoading(true);
    setAiResponse(null);
    try {
      const prompt = `You are an expert construction cost analyst AI. Analyze this ${toolLabel} project and provide 5 specific recommendations to reduce waste and lower costs.

Current results:
${contextSummary}

Cost adjustments: Labour ${currencySymbol}${formatNumber(costAdjust.labourCost)}, Transport ${currencySymbol}${formatNumber(costAdjust.transportCost)}, Waste ${costAdjust.wastePercentage}%, Markup ${costAdjust.markupPercentage}%, Tax ${costAdjust.taxPercentage}%

Also flag any unrealistic values or potential issues. Use ${currencySymbol} for currency. Be specific and practical.`;
      setAiResponse(await askStudio(prompt));
    } catch {
      setAiResponse("Unable to reach the AI assistant right now.");
    }
    setAiLoading(false);
  }

  const uniqueTabs: { key: Tab; label: string; icon: typeof Layers }[] = [
    { key: "breakdown", label: "AI Analysis", icon: Brain },
    { key: "costs", label: "Cost Adjuster", icon: DollarSign },
    { key: "ai", label: "AI Assistant", icon: Bot },
    { key: "saved", label: "Saved", icon: Save },
  ];

  return (
    <div className="mt-6 rounded-2xl border border-brand-purple/20 bg-gradient-to-br from-card to-primary/[0.02] p-1">
      <div className="rounded-xl bg-card p-4 sm:p-6 dark:bg-card">
        {/* Header */}
        <div className="flex items-center gap-2 border-b border-border/50 pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
            <Bot aria-hidden="true" className="h-5 w-5 text-brand-purple" />
          </div>
          <div className="flex-1">
            <h3 className="text-base font-bold text-foreground dark:text-primary-foreground">
              {toolLabel}: AI Advanced Mode
            </h3>
            <p className="text-xs text-muted-foreground">
              AI-powered breakdown, smart recommendations, cost optimization &
              PDF export
            </p>
          </div>
          <span className="flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-brand-purple">
            <Brain className="h-3 w-3" /> {tx("AI")}
          </span>
        </div>

        {/* Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {uniqueTabs.map((t) => {
            const Icon = t.icon;
            return (
              <Button
                variant="ghost"
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all " +
                  (tab === t.key
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-muted dark:bg-white/5 dark:text-muted-foreground dark:hover:bg-white/10")
                }
              >
                <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                {t.label}
              </Button>
            );
          })}
        </div>

        {/* Tab content */}
        <div className="mt-5">
          {tab === "breakdown" && (
            <AiBreakdownTab
              contextSummary={contextSummary}
              aiBreakdown={aiBreakdown}
              loading={aiBreakdownLoading}
              onRefresh={fetchAiBreakdown}
              onSave={handleSave}
              onExport={handleExportPDF}
              saveTitle={saveTitle}
              setSaveTitle={setSaveTitle}
              saveStatus={saveStatus}
              onDuplicate={handleDuplicate}
            />
          )}
          {tab === "costs" && (
            <CostsTab
              costAdjust={costAdjust}
              update={updateCost}
              pdfGateOpen={pdfGateOpen}
              setPdfGateOpen={setPdfGateOpen}
              setPdfUnlocked={setPdfUnlocked}
              onExportPDF={handleExportPDF}
              currencySymbol={currencySymbol}
            />
          )}
          {tab === "ai" && (
            <AiTab
              question={aiQuestion}
              setQuestion={setAiQuestion}
              onAsk={handleAiAsk}
              onRecommend={handleAiRecommendations}
              loading={aiLoading}
              response={aiResponse}
              toolLabel={toolLabel}
            />
          )}
          {tab === "saved" && (
            <SavedTab
              estimates={savedEstimates}
              onDelete={handleDelete}
              onExport={handleExportSavedPDF}
              status={saveStatus}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ─── AI Breakdown Tab (for non-screeding calculators) ───
function AiBreakdownTab({
  contextSummary,
  aiBreakdown,
  loading,
  onRefresh,
  onSave,
  onExport,
  saveTitle,
  setSaveTitle,
  saveStatus,
  onDuplicate,
}: {
  contextSummary: string;
  aiBreakdown: string | null;
  loading: boolean;
  onRefresh: () => void;
  onSave: () => void;
  onExport: () => void;
  saveTitle: string;
  setSaveTitle: (v: string) => void;
  saveStatus: string | null;
  onDuplicate: () => void;
}) {
  return (
    <div className="space-y-5">
      {/* Source data */}
      <div className="rounded-lg border border-border bg-muted/50 p-4 dark:border-white/5 dark:bg-white/5">
        <div className="flex items-center gap-2">
          <Layers aria-hidden="true" className="h-4 w-4 text-brand-purple" />
          <h4 className="text-sm font-bold text-foreground dark:text-primary-foreground">
            {tx("Calculator Input Summary")}
          </h4>
        </div>
        <pre className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground dark:text-muted-foreground/80">
          {contextSummary}
        </pre>
      </div>

      {/* AI Analysis */}
      <div className="rounded-lg border border-brand-purple/20 bg-primary/[0.02] p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Brain aria-hidden="true" className="h-4 w-4 text-brand-purple" />
            <h4 className="text-sm font-bold text-foreground dark:text-primary-foreground">
              {tx("AI-Powered Analysis")}
            </h4>
          </div>
          <Button
            variant="ghost"
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="text-xs font-semibold text-brand-purple hover:underline disabled:opacity-50"
          >
            {loading ? "Analyzing…" : "Refresh"}
          </Button>
        </div>

        {loading && (
          <div className="mt-4 flex items-center gap-2 py-8 justify-center">
            <Loader2
              aria-hidden="true"
              className="h-6 w-6 animate-spin text-brand-purple"
            />
            <p className="text-sm text-muted-foreground">
              AI is analyzing your project…
            </p>
          </div>
        )}

        {!loading && aiBreakdown && (
          <div className="mt-3 prose prose-sm max-w-none text-card-foreground dark:text-muted-foreground/60">
            <FormattedAiResponse content={aiBreakdown} />
          </div>
        )}

        {!loading && !aiBreakdown && (
          <p className="mt-3 text-sm text-muted-foreground">
            {tx("No analysis yet. Click refresh to generate.")}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2">
        <div className="flex flex-1 gap-2">
          <input
            aria-label={tx("Saved calculation title")}
            type="text"
            value={saveTitle}
            onChange={(e) => setSaveTitle(e.target.value)}
            placeholder={tx("Estimate name…")}
            className="input-field flex-1"
          />
          <Button
            variant="default"
            type="button"
            onClick={onSave}
            className="flex items-center gap-1.5 whitespace-nowrap"
          >
            <Save aria-hidden="true" className="h-4 w-4" /> {tx("Save")}
          </Button>
        </div>
        <Button
          variant="secondary"
          type="button"
          onClick={onDuplicate}
          className="flex items-center gap-1.5"
        >
          <Copy aria-hidden="true" className="h-4 w-4" /> {tx("Duplicate")}
        </Button>
        <Button
          variant="secondary"
          type="button"
          onClick={onExport}
          className="flex items-center gap-1.5"
        >
          <Download aria-hidden="true" className="h-4 w-4" /> {tx("PDF")}
        </Button>
      </div>
      {saveStatus === "saving" && (
        <p className="text-xs text-muted-foreground">Saving…</p>
      )}
      {saveStatus === "saved" && (
        <p className="text-xs text-accent-green">{tx("Saved successfully.")}</p>
      )}
      {saveStatus?.startsWith("Error") && (
        <p className="text-xs text-red-600">{saveStatus}</p>
      )}
    </div>
  );
}

// ─── Universal Costs Tab ───
function CostsTab({
  costAdjust,
  update,
  pdfGateOpen,
  setPdfGateOpen,
  setPdfUnlocked,
  onExportPDF,
  currencySymbol = "₦",
}: {
  costAdjust: {
    labourCost: number;
    transportCost: number;
    wastePercentage: number;
    markupPercentage: number;
    profitPercentage: number;
    taxPercentage: number;
  };
  update: <K extends keyof typeof costAdjust>(key: K, value: number) => void;
  pdfGateOpen: boolean;
  setPdfGateOpen: (open: boolean) => void;
  setPdfUnlocked: (unlocked: boolean) => void;
  onExportPDF: () => void;
  currencySymbol?: string;
}) {
  const transport = costAdjust.transportCost;
  const subtotal = transport + costAdjust.labourCost;
  const markupAmount = subtotal * (costAdjust.markupPercentage / 100);
  const profitAmount =
    (subtotal + markupAmount) * (costAdjust.profitPercentage / 100);
  const preTax = subtotal + markupAmount + profitAmount;
  const taxAmount = preTax * (costAdjust.taxPercentage / 100);
  const grandTotal = preTax + taxAmount;

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-brand-purple/20 bg-primary/5 p-3">
        <div className="flex items-center gap-2">
          <Bot aria-hidden="true" className="h-4 w-4 text-brand-purple" />
          <p className="text-xs text-muted-foreground dark:text-muted-foreground/80">
            These adjustments apply on top of your calculator's base results.
            Use the AI Analysis tab for a full breakdown.
          </p>
        </div>
      </div>

      <div className="grid gap-4 grid-cols-2">
        <NumField
          label={`Labour cost (${currencySymbol})`}
          value={costAdjust.labourCost}
          onChange={(v) => update("labourCost", v)}
        />
        <NumField
          label={`Transport cost (${currencySymbol})`}
          value={costAdjust.transportCost}
          onChange={(v) => update("transportCost", v)}
        />
      </div>

      <div>
        <h4 className="text-sm font-bold text-foreground dark:text-primary-foreground">
          {tx("Waste Percentage Scenarios")}
        </h4>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {tx("Compare different waste allowances.")}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {[0, 5, 10, 15, 20, 25].map((w) => (
            <Button
              variant="ghost"
              key={w}
              type="button"
              onClick={() => update("wastePercentage", w)}
              className={
                "rounded-lg border px-4 py-2 text-sm font-semibold transition-all " +
                (costAdjust.wastePercentage === w
                  ? "border-brand-purple bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground dark:border-white/10 dark:text-muted-foreground/80 hover:border-border")
              }
            >
              {w}%
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 grid-cols-2">
        <NumField
          label="Markup (%)"
          value={costAdjust.markupPercentage}
          onChange={(v) => update("markupPercentage", v)}
        />
        <NumField
          label="Profit (%)"
          value={costAdjust.profitPercentage}
          onChange={(v) => update("profitPercentage", v)}
        />
        <NumField
          label="Tax/VAT (%)"
          value={costAdjust.taxPercentage}
          onChange={(v) => update("taxPercentage", v)}
        />
        <p className="col-span-full -mt-2 text-xs leading-snug text-muted-foreground">
          Enter your applicable local rate. FRELUX does not assume a
          jurisdiction tax rate; 0% keeps the estimate pre-tax.
        </p>
      </div>

      <div className="rounded-lg border border-border p-4 dark:border-white/5">
        <h4 className="text-sm font-bold text-foreground dark:text-primary-foreground">
          {tx("Cost Summary")}
        </h4>
        <div className="mt-3 space-y-2 text-sm">
          <>
            <SummaryRow
              label="Labour"
              value={formatCurrency(costAdjust.labourCost, currencySymbol)}
            />
            <SummaryRow
              label="Transport"
              value={formatCurrency(costAdjust.transportCost, currencySymbol)}
            />
            <SummaryRow
              label={`Markup (${costAdjust.markupPercentage}%)`}
              value={formatCurrency(markupAmount, currencySymbol)}
            />
            <SummaryRow
              label={`Profit (${costAdjust.profitPercentage}%)`}
              value={formatCurrency(profitAmount, currencySymbol)}
            />
            <SummaryRow
              label={`Tax/VAT (${costAdjust.taxPercentage}%)`}
              value={formatCurrency(taxAmount, currencySymbol)}
            />
            <div className="flex items-center justify-between border-t border-border pt-2">
              <span className="font-bold text-foreground dark:text-primary-foreground">
                {tx("Additional Costs")}
              </span>
              <span className="text-lg font-bold text-foreground dark:text-primary-foreground">
                {formatCurrency(grandTotal, currencySymbol)}
              </span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Add this to your calculator's base material cost for the full
              project total.
            </p>
          </>
          {pdfGateOpen && (
            <PremiumFeatureGate
              featureKey="pdf_export"
              featureName="PDF Export"
              description="Export professional PDF quotations. One-time use. Unlock each export."
              onUnlock={() => {
                setPdfUnlocked(true);
                setPdfGateOpen(false);
                onExportPDF();
              }}
              onClose={() => setPdfGateOpen(false)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ─── AI Assistant Tab ───
function AiTab({
  question,
  setQuestion,
  onAsk,
  onRecommend,
  loading,
  response,
  toolLabel,
}: {
  question: string;
  setQuestion: (v: string) => void;
  onAsk: () => void;
  onRecommend: () => void;
  loading: boolean;
  response: string | null;
  toolLabel: string;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-brand-purple/20 bg-primary/5 p-4">
        <div className="flex items-center gap-2">
          <Bot aria-hidden="true" className="h-4 w-4 text-brand-purple" />
          <h4 className="text-sm font-bold text-foreground dark:text-primary-foreground">
            {tx("AI Powered Recommendations")}
          </h4>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Get smart suggestions to reduce waste and lower costs for your{" "}
          {toolLabel.toLowerCase()} project.
        </p>
        <Button
          variant="default"
          type="button"
          onClick={onRecommend}
          disabled={loading}
          className="mt-3 flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold hover:bg-primary/90 disabled:opacity-50"
        >
          {loading ? (
            <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Brain aria-hidden="true" className="h-3.5 w-3.5" />
          )}
          Analyze Project & Recommend
        </Button>
      </div>

      <div>
        <h4 className="text-sm font-bold text-foreground dark:text-primary-foreground">
          {tx("Ask the AI Assistant")}
        </h4>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Ask about calculations, materials, cost saving tips, or construction
          best practices.
        </p>
        <div className="mt-3 flex gap-2">
          <input
            aria-label={tx("Ask a question about this result")}
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !loading) onAsk();
            }}
            placeholder="e.g. How can I reduce material waste?"
            className="input-field flex-1"
          />
          <Button
            variant="default"
            type="button"
            onClick={onAsk}
            disabled={loading || !question.trim()}
            className="flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
          >
            {loading ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <Bot aria-hidden="true" className="h-4 w-4" />
            )}
            Ask
          </Button>
        </div>
      </div>

      {loading && !response && (
        <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />{" "}
          Analyzing your project…
        </div>
      )}

      {response && (
        <div className="rounded-lg border border-border bg-muted/50 dark:border-white/5 dark:bg-white/5 p-4">
          <div className="flex items-start gap-2">
            <Bot
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-brand-purple mt-0.5"
            />
            <div className="flex-1 text-sm text-card-foreground dark:text-muted-foreground/60">
              <FormattedAiResponse content={response} />
            </div>
          </div>
        </div>
      )}

      <p className="text-center text-xs text-muted-foreground">
        Powered by FRELUX AI · Responses are estimates, verify with your
        supplier
      </p>
    </div>
  );
}

// ─── Saved Tab ───
function SavedTab({
  estimates,
  onDelete,
  onExport,
  status,
}: {
  estimates: {
    id: string;
    title: string;
    totalCost: number;
    currency: string;
    estimateData: AdvancedEstimateData;
    createdAt: string;
  }[];
  onDelete: (id: string) => void;
  onExport: (e: {
    id: string;
    title: string;
    totalCost: number;
    currency: string;
    estimateData: AdvancedEstimateData;
    createdAt: string;
  }) => void;
  status: string | null;
}) {
  if (estimates.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-muted/50 p-6 text-center">
        <p className="text-sm text-muted-foreground">
          {tx("No saved estimates yet. Save an estimate to access it later.")}
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {status && (
        <p className="text-xs font-medium text-destructive" role="alert">
          {status}
        </p>
      )}
      {estimates.map((e) => (
        <div
          key={e.id}
          className="flex items-center justify-between rounded-lg border border-border bg-card p-3 dark:border-white/5 dark:bg-white/5"
        >
          <div>
            <p className="text-sm font-semibold text-foreground dark:text-primary-foreground">
              {e.title}
            </p>
            <p className="text-xs text-muted-foreground">
              {new Date(e.createdAt).toLocaleDateString()} ·{" "}
              {/* AI estimates store the analysis text, not a
                  computed numeric total — never display a fake
                  "0" as if it were a real cost. */}
              {e.totalCost > 0
                ? `${e.currency} ${formatNumber(e.totalCost)}`
                : "AI text estimate"}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <ShareEstimateButton
              showPdf
              estimate={{
                kind: "Saved Estimate",
                title: e.title,
                summaryLines: [
                  {
                    label: "Saved",
                    value: new Date(e.createdAt).toLocaleDateString(),
                  },
                  {
                    label: "Currency",
                    value: e.currency,
                  },
                ],
                lineItems: [],
                totals: [
                  {
                    label: "Total",
                    // An AI text estimate carries no computed figure. Saying
                    // "0" here would invent a number the customer never saw.
                    value:
                      e.totalCost > 0
                        ? `${e.currency} ${formatNumber(e.totalCost)}`
                        : "AI text estimate",
                    emphasized: true,
                  },
                ],
                notes: ["Saved estimate from the FRELUX advanced calculator."],
                link: "/smart-calculator",
              }}
              compact
            />
            <Button
              variant="ghost"
              type="button"
              onClick={() => onExport(e)}
              className="rounded p-1.5 text-muted-foreground hover:text-brand-purple"
              aria-label={tx("Export")}
            >
              <Download className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              type="button"
              onClick={() => onDelete(e.id)}
              className="rounded p-1.5 text-muted-foreground hover:text-red-500"
              aria-label={tx("Delete")}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Helper Components ───
function NumField({
  label,
  value,
  onChange,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
}) {
  const fieldId = useId();
  return (
    <div>
      <label
        htmlFor={fieldId}
        className="text-xs font-semibold text-muted-foreground"
      >
        {label}
      </label>
      <NumericInput
        id={fieldId}
        value={value}
        step={step}
        onValueChange={onChange}
        className="input-field mt-1 w-full"
      />
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-2.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold text-foreground dark:text-primary-foreground">
        {value}
      </span>
    </div>
  );
}

// ─── Formatted AI Response (renders markdown-ish content) ───
function FormattedAiResponse({ content }: { content: string }) {
  const sections = content.split(/^## /m);
  return (
    <div className="space-y-3">
      {sections
        .filter((s) => s.trim())
        .map((section, i) => {
          const lines = section.split("\n");
          const heading = lines[0].trim();
          const body = lines.slice(1).join("\n").trim();
          // One line of prose has no heading above it: printing the line as a
          // heading and again as its body said everything twice, which is how
          // "No response received." arrived duplicated on the page.
          const hasHeading = Boolean(body) && !heading.startsWith("•");
          return (
            <div key={i}>
              {hasHeading && (
                <h4 className="text-sm font-bold text-foreground dark:text-primary-foreground mb-1">
                  {heading}
                </h4>
              )}
              <div className="text-sm text-muted-foreground dark:text-muted-foreground/80 whitespace-pre-wrap leading-relaxed">
                {body || heading}
              </div>
            </div>
          );
        })}
    </div>
  );
}

function generateAiQuotationHTML(
  toolLabel: string,
  contextSummary: string,
  aiBreakdown: string | null,
  costAdjust: {
    labourCost: number;
    transportCost: number;
    wastePercentage: number;
    markupPercentage: number;
    profitPercentage: number;
    taxPercentage: number;
  },
  currencySymbol = "₦",
): string {
  const money = (n: number) => `${currencySymbol}${formatNumber(n)}`;
  const body = [
    receiptSection(
      tx("Calculator Results"),
      `<p class="prose">${escapeHtml(contextSummary)}</p>`,
    ),
    aiBreakdown
      ? receiptSection(
          tx("AI Analysis"),
          `<p class="prose">${escapeHtml(aiBreakdown)}</p>`,
        )
      : "",
    receiptSection(
      tx("Cost Adjustments"),
      receiptKeyValues([
        ["Labour", money(costAdjust.labourCost)],
        ["Transport", money(costAdjust.transportCost)],
        ["Waste", `${costAdjust.wastePercentage}%`],
        ["Markup", `${costAdjust.markupPercentage}%`],
        ["Profit", `${costAdjust.profitPercentage}%`],
        ["Tax/VAT", `${costAdjust.taxPercentage}%`],
      ]),
    ),
  ].join("");

  return buildReceiptDocument({
    title: `${toolLabel} AI Analysis`,
    subtitle: tx("AI-Powered Advanced Analysis"),
    bodyHtml: body,
    extraCss: ".prose{white-space:pre-wrap;line-height:1.6;font-size:13px}",
    footer: tx(
      "This analysis is AI-generated. Actual costs may vary based on site conditions and market prices.",
    ),
  });
}
