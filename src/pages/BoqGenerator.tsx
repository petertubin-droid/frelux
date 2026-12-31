import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import TrackMyBuildLink from "@/components/build-tracker/TrackMyBuildLink";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import { QuoteShareButton } from "@/components/calculators/QuoteShareButton";
import { methodologyText } from "@/lib/calculatorMethodology";
import {} from "@/components/seo/SeoSections";
import { useNavigate } from "react-router-dom";
import { stageStudioImport } from "@/lib/document-studio";
/**
 * FRELUX BOQ / Quote Generator (Future Engine 2)
 *
 * Assembles saved FRELUX estimates into a professional,
 * client-ready Bill of Quantities with VAT and contingency
 * from database-configured rates.
 *
 * - Every line item is traceable to its source estimate ref
 *   (or an explicit manual entry) - quotes are replayable.
 * - Totals are produced ONLY by generateBoq. This page renders,
 *   saves and exports; it never computes amounts itself.
 * - Missing configured rates produce warnings, never guesses.
 * - Wave 1.2: revision history + version stamping, per-market
 *   tax naming, and the paid-tier bank-submittable BOQ export.
 */

import ScreenProtection from "@/components/documents/ScreenProtection";
import PrintPaywallModal from "@/components/documents/PrintPaywallModal";
import { canPrintDocument } from "@/lib/documents/document-access";
import {
  convertFromNGN,
  getActiveDisplayCurrency,
  isConverting,
} from "@/lib/international/fx-display";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import {} from "@/lib/seo";
import { track } from "@/lib/analytics";
import { getSafeError } from "@/lib/safeError";
import Container from "@/components/ui/Container";
import BoqTranslationCard from "@/components/dictionary/BoqTranslationCard";
import { InvoicesCard } from "@/components/finance/InvoicesCard";
import { useLanguage } from "@/lib/i18n";
import {
  fetchEstimates,
  fetchCalcRules,
  saveBoqQuote,
  updateBoqQuote,
  saveBoqRevision,
  fetchBoqRevisions,
} from "@/lib/estimation/queries";
import {
  generateBoq,
  boqToHtml,
  type BoqLineItem,
  type BoqResult,
} from "@/lib/estimation/boq-engine";
import { boqToBankHtml } from "@/lib/estimation/boq-bank-export";
import {
  type BoqStandard,
  resolveMarketBoqStandard,
  assembleStandardBoq,
  exportBoqToPrintHtml,
  mapItemToStandardDivision,
} from "@/lib/finance/boq-standard";
import { boqTaxLabel } from "@/lib/estimation/boq-tax-label";
import { standardCommercialsFromQuote } from "@/lib/estimation/boq-standard-commercials";
import {
  BESMM4_QS_NOTE,
  formatAsBesmm4Qs,
  readBesmm4Preference,
  writeBesmm4Preference,
} from "@/lib/boq/besmm4-format";
import { ALL_20_MARKETS } from "@/lib/international/engine-inventory-types";
import type {
  BoqRevision,
  EstimationEstimate,
  EstimationCalcRule,
} from "@/types/estimation";
import AdSlot from "@/components/ui/AdSlot";
import TaxAndFxCard from "@/components/tax/TaxAndFxCard";
import StandardsCitationsCard from "@/components/regulatory/StandardsCitationsCard";
import { useDisplayCurrency } from "@/lib/international/currency-context";
import {
  totalWithTransportation,
  transportationRow,
} from "@/lib/estimation/transportation";
import { useTransportation } from "@/hooks/useTransportation";
import TransportationField from "@/components/calculators/TransportationField";
import type { InvoiceSnapshotTotals } from "@/lib/finance/invoice-engine";
import ToolShell from "@/components/tools/ToolShell";

/** Display names for the 20 Frelux markets. */
const MARKET_NAMES: Record<string, string> = {
  NG: "Nigeria",
  US: "United States",
  GB: "United Kingdom",
  CA: "Canada",
  AU: "Australia",
  DE: "Germany",
  IN: "India",
  GH: "Ghana",
  KE: "Kenya",
  ZA: "South Africa",
  JP: "Japan",
  FR: "France",
  BR: "Brazil",
  SA: "Saudi Arabia",
  AE: "UAE",
  CN: "China",
  ID: "Indonesia",
  MX: "Mexico",
  KR: "South Korea",
  IT: "Italy",
};

/** Currency-code → likely market (editable default for the
 *  tax-scheme select; the user can always change it). */
const CURRENCY_MARKET: Record<string, string> = {
  NGN: "NG",
  USD: "US",
  GBP: "GB",
  CAD: "CA",
  AUD: "AU",
  EUR: "DE",
  INR: "IN",
  GHS: "GH",
  KES: "KE",
  ZAR: "ZA",
  JPY: "JP",
  BRL: "BR",
  SAR: "SA",
  AED: "AE",
  CNY: "CN",
  IDR: "ID",
  MXN: "MX",
  KRW: "KR",
};

function defaultMarketCode(): string {
  return CURRENCY_MARKET[getActiveDisplayCurrency()] ?? "NG";
}

export default function BoqGenerator() {
  const navigate = useNavigate();
  const { symbol: currencySymbol } = useDisplayCurrency();
  const transportation = useTransportation("boq");
  const money = (v: number) =>
    `${currencySymbol}${v.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  const { user, isPaid, isAdmin } = useAuth();
  const { language } = useLanguage();

  const [estimates, setEstimates] = useState<EstimationEstimate[]>([]);
  const [rules, setRules] = useState<EstimationCalcRule[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientContact, setClientContact] = useState("");
  const [projectLocation, setProjectLocation] = useState("");
  const [marketCode, setMarketCode] = useState<string>(defaultMarketCode);
  const marketNativeStandard = useMemo(
    () => resolveMarketBoqStandard(marketCode),
    [marketCode],
  );
  const previousStandardRef = useRef<BoqStandard>(marketNativeStandard);
  const [selectedStandard, setSelectedStandard] = useState<BoqStandard>(() =>
    readBesmm4Preference() ? "BESMM4" : resolveMarketBoqStandard(defaultMarketCode()),
  );

  // Synchronize dialect standard when the market changes unless BESMM4 QS mode is explicitly pinned.
  useEffect(() => {
    previousStandardRef.current = marketNativeStandard;
    if (!readBesmm4Preference()) {
      setSelectedStandard(marketNativeStandard);
    }
  }, [marketNativeStandard]);

  const toggleBesmm4Format = () => {
    if (selectedStandard === "BESMM4") {
      writeBesmm4Preference(false);
      const restore =
        previousStandardRef.current && previousStandardRef.current !== "BESMM4"
          ? previousStandardRef.current
          : marketNativeStandard !== "BESMM4"
            ? marketNativeStandard
            : "NRM2";
      setSelectedStandard(restore);
    } else {
      previousStandardRef.current = selectedStandard;
      writeBesmm4Preference(true);
      setSelectedStandard("BESMM4");
    }
  };

  const [items, setItems] = useState<BoqLineItem[]>([]);
  const [result, setResult] = useState<BoqResult | null>(null);
  // F10: market volatility buffer (0-25%) for FX-sensitive materials
  const [volatilityPct, setVolatilityPct] = useState(0);
  const [quoteRef, setQuoteRef] = useState<string | null>(null);
  const [savedRef, setSavedRef] = useState<string | null>(null);
  /** Row id (uuid) of the saved quote, revisions reference this, not the ref string. */
  const [savedId, setSavedId] = useState<string | null>(null);
  /** Fingerprint of the bill as last saved. Editing a saved quote keeps
   *  its identity (reference, row id, revision trail); the next save
   *  becomes the next revision instead of an unrelated new quote. */
  const [savedSignature, setSavedSignature] = useState<string | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  /** Start over returns the page to an empty bill. The generated document,
   *  revision trail and saved reference go with it, because a half-cleared
   *  revision history would read as a real record of a quote that no longer
   *  exists. Estimates loaded from the library are left untouched. */
  const resetInputs = () => {
    setTitle("");
    setClientName("");
    setClientContact("");
    setProjectLocation("");
    setItems([]);
    setResult(null);
    setQuoteRef(null);
    setSavedRef(null);
    setSavedId(null);
    setSavedSignature(null);
    setImportMsg(null);
    setSaveMsg(null);
    setRevision(1);
    setRevisions([]);
    setRestoredFrom(null);
    setVolatilityPct(0);
  };

  const buildShareQuote = () => {
    if (!result?.ok || !result.totals) return null;
    const t = result.totals;
    return {
      title: title.trim() || "FRELUX Bill of Quantities",
      metaRows: [
        ["Client", clientName],
        ["Project location", projectLocation],
        ["Reference", quoteRef ?? ""],
        ["Revision", `v${revision}`],
      ] as Array<[string, string]>,
      lines: items.map((item) => ({
        label: item.description,
        quantity: `${item.quantity} ${item.unit}`,
        amount: money(item.quantity * item.unit_cost),
      })),
      totals: [
        { label: "Subtotal", value: money(t.subtotal) },
        {
          label: "Contingency",
          value:
            t.contingency_amount === null ? "" : money(t.contingency_amount),
        },
        ...(t.volatility_amount
          ? [
              {
                label: `Market volatility buffer (${t.volatility_buffer_pct}%)`,
                value: money(t.volatility_amount),
              },
            ]
          : []),
        {
          label: tax.short,
          value: t.vat_amount === null ? "" : money(t.vat_amount),
        },
        { label: "Grand total", value: money(t.grand_total), strong: true },
      ],
    };
  };
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  // ── Wave 1.2: revision state ──
  const [revision, setRevision] = useState(1);
  const [revisions, setRevisions] = useState<BoqRevision[]>([]);
  const [restoredFrom, setRestoredFrom] = useState<number | null>(null);

  // ── Wave 1.2: company block for the bank BOQ ──
  const [company, setCompany] = useState({
    name: "",
    address: "",
    registration: "",
    phone: "",
    email: "",
  });
  const [bankGateMsg, setBankGateMsg] = useState<string | null>(null);
  const [printPaywall, setPrintPaywall] = useState(false);
  const [printDocumentId, setPrintDocumentId] = useState("boq-generator");
  const [pendingPrintKind, setPendingPrintKind] = useState<"quote" | "standard" | "bank">("quote");

  const tax = useMemo(() => boqTaxLabel(marketCode), [marketCode]);
  /** Engine ids used by the quote's line items, drives the standards card. */
  const quoteEngines = useMemo(
    () =>
      Array.from(
        new Set(
          items
            .map((i) => i.source_calculator_type)
            .filter((t): t is string => !!t),
        ),
      ).sort(),
    [items],
  );

  const load = useCallback(async () => {
    if (!user) return;
    const est = await fetchEstimates(user.id);
    if (est.error)
      setLoadError(getSafeError(est.error, "Failed to load your estimates."));
    else {
      setEstimates(
        (est.data ?? []).filter((e) => e.status === "completed").slice(-50),
      );
    }
    const rl = await fetchCalcRules("boq");
    if (rl.error) setRules([]);
    else setRules(rl.data);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const addItem = (it: BoqLineItem) => {
    setItems((prev) => [...prev, it]);
    setResult(null);
  };

  /** An estimate's total is stored in the currency it was priced in.
   *  The quote is written in the active display currency, so a Naira
   *  estimate is converted at the owner-configured rate; an estimate in
   *  any other currency is refused rather than relabelled (100,000 NGN
   *  must never become 100,000 USD). */
  const importEstimate = (est: EstimationEstimate) => {
    const quoteCurrency = getActiveDisplayCurrency();
    const estCurrency = (est.currency || "NGN").toUpperCase();
    const raw = Number(est.total_material_cost) || 0;
    let unitCost = raw;
    if (estCurrency !== quoteCurrency) {
      if (estCurrency === "NGN" && isConverting()) {
        unitCost = Math.round(convertFromNGN(raw) * 100) / 100;
        setImportMsg(
          `${est.estimate_ref} was priced in NGN; converted to ${quoteCurrency} at your configured exchange rate.`,
        );
      } else {
        setImportMsg(
          `${est.estimate_ref} is priced in ${estCurrency} but this quote is in ${quoteCurrency}. Switch the display currency to ${estCurrency} (or set an exchange rate) before importing it.`,
        );
        return;
      }
    } else {
      setImportMsg(null);
    }
    addItem({
      description:
        est.project_description ||
        `${est.calculator_type} estimate ${est.estimate_ref}`,
      quantity: 1,
      unit: "job",
      unit_cost: unitCost,
      source_estimate_ref: est.estimate_ref,
      source_calculator_type: est.calculator_type,
    });
  };

  const generate = () => {
    // F10: the price snapshot date = the OLDEST imported estimate's
    // created_at (when its prices were captured). Manual items carry no
    // date; if nothing is imported, no staleness claim is made.
    const importedDates = estimates
      .filter((e) =>
        items.some((i) => i.source_estimate_ref === e.estimate_ref),
      )
      .map((e) => e.created_at)
      .filter(Boolean);
    const priceDate =
      importedDates.length > 0
        ? importedDates.reduce((a, b) => (a < b ? a : b))
        : null;
    const r = generateBoq({
      title,
      client_name: clientName,
      client_contact: clientContact || null,
      project_location: projectLocation || null,
      currency: getActiveDisplayCurrency(),
      items,
      rules,
      volatility_buffer_pct: volatilityPct > 0 ? volatilityPct : null,
      price_date: priceDate,
    });
    setResult(r);
    // A saved quote keeps its reference across edits; only an unsaved
    // draft gets a fresh one each time it is generated.
    if (!savedRef) setQuoteRef(`BOQ-${Date.now().toString(36).toUpperCase()}`);
    if (r.ok) track("boq_generated");
  };

  const snapshotRevision = async (quoteId: string, ver: number) => {
    if (!result?.ok || !quoteRef) return;
    // revision rows are append-only snapshots; failures are non-fatal
    // (the quote itself is already saved).
    await saveBoqRevision({
      quote_id: quoteId,
      user_id: user?.id ?? null,
      version: ver,
      quote_ref: quoteRef,
      items: items as unknown as Record<string, unknown>[],
      totals: result.totals as unknown as Record<string, unknown>,
      rates_snapshot: (result.rates_snapshot ?? {}) as Record<string, unknown>,
      note:
        restoredFrom !== null
          ? `Restored from revision v${restoredFrom}, then edited`
          : null,
    });
  };

  const refreshRevisions = async (quoteId: string) => {
    const { data } = await fetchBoqRevisions(quoteId);
    setRevisions(data ?? []);
  };

  const save = async () => {
    if (!result?.ok || !quoteRef) return;
    if (isSavedCurrent) return;
    const signature = billSignature;
    setSaving(true);
    const payload = {
      quote_ref: quoteRef,
      title,
      client_name: clientName,
      client_contact: clientContact || null,
      project_location: projectLocation || null,
      currency: getActiveDisplayCurrency(),
      status: "draft" as const,
      revision,
      items: items as unknown as Record<string, unknown>[],
      totals: result.totals as unknown as Record<string, unknown>,
      rates_snapshot: (result.rates_snapshot ?? {}) as Record<string, unknown>,
    };
    if (savedRef) {
      const nextRev = revision + 1;
      const { error } = await updateBoqQuote(savedRef, {
        title,
        client_name: clientName,
        client_contact: clientContact || null,
        project_location: projectLocation || null,
        revision: nextRev,
        items: items as unknown as Record<string, unknown>[],
        totals: result.totals as unknown as Record<string, unknown>,
        rates_snapshot: (result.rates_snapshot ?? {}) as Record<
          string,
          unknown
        >,
      });
      setSaving(false);
      if (error) {
        setSaveMsg(getSafeError(error, "Failed to save the quote."));
        return;
      }
      setRevision(nextRev);
      setSavedSignature(signature);
      setRestoredFrom(null);
      if (savedId) {
        await snapshotRevision(savedId, nextRev);
        await refreshRevisions(savedId);
      }
      setSaveMsg(
        `Quote updated: revision v${nextRev} saved to your BOQ history.`,
      );
      return;
    }
    const { data: record, error } = await saveBoqQuote(payload);
    setSaving(false);
    if (error) setSaveMsg(getSafeError(error, "Failed to save the quote."));
    else {
      setSavedRef(quoteRef);
      setSavedId(record?.id ?? null);
      setSavedSignature(signature);
      setRestoredFrom(null);
      setSaveMsg(`Quote saved to your BOQ history as revision v${revision}.`);
      if (record?.id) {
        await snapshotRevision(record.id, revision);
        await refreshRevisions(record.id);
      }
    }
  };

  const restoreRevision = (rev: BoqRevision) => {
    setItems(rev.items as unknown as BoqLineItem[]);
    setResult(null);
    setRestoredFrom(rev.version);
    setSaveMsg(
      `Restored revision v${rev.version}. Regenerate the quote, then save to create a new revision.`,
    );
    track("boq_revision_restored");
  };

  const exportToDocumentStudio = () => {
    if (!result?.ok) return;
    const materials = items.map((item) => ({
      label: String(item.description ?? "BOQ item"),
      quantity: Number(item.quantity ?? 0),
      unit: String(item.unit ?? ""),
      unitPrice: Number(item.unit_cost ?? 0),
    }));
    const payload = {
      title,
      materials,
      notes: `Client: ${clientName || "not provided"}. Project location: ${projectLocation || "not provided"}.`,
      document_type: "bill_of_quantities",
      currency: getActiveDisplayCurrency(),
    };
    stageStudioImport(payload);
    navigate("/document-studio?calculatorImport=1");
  };

  const exportPdf = () => {
    if (!result?.ok || !quoteRef) return;
    if (!canPrintDocument({ isPaid, isAdmin }, quoteRef)) {
      setPrintDocumentId(quoteRef);
      setPendingPrintKind("quote");
      setPrintPaywall(true);
      return;
    }
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(
      boqToHtml(
        {
          title,
          client_name: clientName,
          client_contact: clientContact || null,
          project_location: projectLocation || null,
          currency: getActiveDisplayCurrency(),
          items,
          rules,
        },
        result,
        quoteRef,
        transportation.choice,
      ),
    );
    w.document.close();
    w.print();
  };

  const exportStandardBoq = () => {
    if (!result?.ok || !quoteRef) return;
    if (!canPrintDocument({ isPaid, isAdmin }, `${quoteRef}-standard`)) {
      setPrintDocumentId(`${quoteRef}-standard`);
      setPendingPrintKind("standard");
      setPrintPaywall(true);
      return;
    }

    // Group line items into the target professional body standard divisions
    const divisionsMap = new Map<
      string,
      {
        code: string;
        title: string;
        items: Array<{
          itemNumber: string;
          description: string;
          quantity: number;
          unit: string;
          materialRate: number;
          laborRate: number;
          plantRate: number;
          standardCode: string;
        }>;
      }
    >();

    items.forEach((item, idx) => {
      const div = mapItemToStandardDivision(item.description, selectedStandard);
      if (!divisionsMap.has(div.code)) {
        divisionsMap.set(div.code, {
          code: div.code,
          title: div.title,
          items: [],
        });
      }
      divisionsMap.get(div.code)!.items.push({
        itemNumber: `${div.code}.${idx + 1}`,
        description: item.description,
        quantity: item.quantity,
        unit: item.unit,
        materialRate: item.unit_cost,
        laborRate: 0,
        plantRate: 0,
        standardCode: `${selectedStandard}-${div.code}`,
      });
    });

    const sections = Array.from(divisionsMap.values()).map((div) => ({
      code: div.code,
      title: div.title,
      subSections: [
        {
          code: "01",
          title: "Measured Works & Schedules",
          items: div.items,
        },
      ],
    }));

    const standardDoc = assembleStandardBoq({
      metadata: {
        title,
        projectRef: quoteRef || `BOQ-${Date.now()}`,
        clientName,
        contractorName: company.name || "Not specified",
        location: projectLocation || "Global Project",
        marketCode,
        currency: getActiveDisplayCurrency(),
        preparedBy: company.name || "FRELUX User",
        date: new Date().toISOString().split("T")[0],
        revision: `Rev ${revision}`,
        standard: selectedStandard,
      },
      commercials: standardCommercialsFromQuote(result.totals!, marketCode),
      sections,
    });

    const formattedDoc =
      selectedStandard === "BESMM4" ? formatAsBesmm4Qs(standardDoc) : standardDoc;
    const printHtml = exportBoqToPrintHtml(formattedDoc);
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(printHtml);
    w.document.close();
    w.print();
    track("boq_bank_export", {
      standard: selectedStandard,
      market: marketCode,
    });
  };

  const exportBankBoq = () => {
    if (!result?.ok || !quoteRef) return;
    if (!isPaid) {
      setBankGateMsg(
        "The bank-submittable BOQ is a Frelux Pro feature. Upgrade to export the formal loan-application document.",
      );
      return;
    }
    setBankGateMsg(null);
    if (!canPrintDocument({ isPaid, isAdmin }, `${quoteRef}-bank`)) {
      setPrintDocumentId(`${quoteRef}-bank`);
      setPendingPrintKind("bank");
      setPrintPaywall(true);
      return;
    }
    setBankGateMsg(null);
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(
      boqToBankHtml(
        {
          title,
          client_name: clientName,
          client_contact: clientContact || null,
          project_location: projectLocation || null,
          currency: getActiveDisplayCurrency(),
          items,
          rules,
        },
        result,
        quoteRef,
        {
          countryCode: marketCode,
          revision,
          companyName: company.name,
          companyAddress: company.address,
          companyRegistration: company.registration,
          companyPhone: company.phone,
          companyEmail: company.email,
          preparedBy: company.name || user?.email || null,
        },
      ),
    );
    w.document.close();
    w.print();
    track("boq_bank_export");
  };

  const updateItem = (i: number, patch: Partial<BoqLineItem>) => {
    setItems((prev) =>
      prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)),
    );
    setResult(null);
  };

  const removeItem = (i: number) => {
    setItems((prev) => prev.filter((it, idx) => idx !== i));
    setResult(null);
  };

  const canGenerate = title.trim() && clientName.trim() && items.length > 0;
  const billSignature = JSON.stringify({
    title,
    clientName,
    clientContact,
    projectLocation,
    items,
    totals: result?.totals ?? null,
  });
  const isSavedCurrent =
    !!savedRef && !!result?.ok && savedSignature === billSignature;

  const ruleRate = (key: string): number | null => {
    const r = rules.find((x) => x.rule_key === key && x.is_active !== false);
    const rate = Number(
      (r?.rule_value as Record<string, unknown> | null)?.rate,
    );
    return Number.isFinite(rate) ? rate : null;
  };

  const t = result?.totals ?? null;

  return (
    <ToolShell
      route="/boq-generator"
      image="https://images.pexels.com/photos/8470842/pexels-photo-8470842.jpeg?auto=compress&cs=tinysrgb&w=1600"
    >
      <Container>
        <div className="space-y-6">
          {!user && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
              Sign in to import your saved estimates. You can still build a
              quote from manual line items.
            </div>
          )}
          {loadError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
              {loadError}
            </div>
          )}

          {/* ── Project & client details ── */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm dark:border-white/5">
            <div className="mb-4 flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
                A
              </span>
              <h2 className="text-base font-semibold">Project &amp; client</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <label className="grid gap-1 text-sm font-medium">
                Quote title *
                <input
                  className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. 3-bedroom repaint"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Client name *
                <input
                  className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g. Mrs Ada Obi"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Client contact
                <input
                  className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                  value={clientContact}
                  onChange={(e) => setClientContact(e.target.value)}
                  placeholder="phone / email (optional)"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Project location
                <input
                  className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                  value={projectLocation}
                  onChange={(e) => setProjectLocation(e.target.value)}
                  placeholder="e.g. City, Area (optional)"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Draft WBS / measurement framework
                <select
                  aria-label="Draft WBS / measurement framework"
                  className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                  value={selectedStandard}
                  onChange={(e) => {
                    const next = e.target.value as BoqStandard;
                    if (next !== "BESMM4") previousStandardRef.current = next;
                    writeBesmm4Preference(next === "BESMM4");
                    setSelectedStandard(next);
                  }}
                >
                  <option value="BESMM4">
                    BESMM4 QS Format (NIQS Nigeria)
                  </option>
                  <option value="SMM7">
                    SMM7 classification aid (Commonwealth legacy)
                  </option>
                  <option value="NRM2">NRM2 classification aid</option>
                  <option value="CSI_MASTERFORMAT">
                    CSI MasterFormat classification aid
                  </option>
                  <option value="CESMM4">CESMM4 classification aid</option>
                  <option value="ICMS">ICMS classification aid</option>
                  <option value="Commercial">Commercial WBS</option>
                </select>
              </label>
              {selectedStandard === "BESMM4" && (
                <p
                  role="status"
                  data-testid="boq-besmm4-note"
                  className="text-xs font-normal text-emerald-700 dark:text-emerald-300 sm:col-span-2"
                >
                  {BESMM4_QS_NOTE}
                </p>
              )}
              <label className="grid gap-1 text-sm font-medium">
                Tax scheme ({tax.short})
                <select
                  className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                  value={marketCode}
                  onChange={(e) => setMarketCode(e.target.value)}
                >
                  {ALL_20_MARKETS.map((cc) => (
                    <option key={cc} value={cc}>
                      {MARKET_NAMES[cc] ?? cc} ({boqTaxLabel(cc).short})
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              The market selects the document's tax naming only ({tax.long},{" "}
              {tax.short}). Rates always come from your configured rules, never
              from the market.
            </p>
          </div>

          {/* ── Import saved estimates ── */}
          {user && estimates.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-5 shadow-sm dark:border-white/5">
              <div className="mb-4 flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
                  B
                </span>
                <h2 className="text-base font-semibold">
                  Import a saved estimate
                </h2>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {estimates
                  .slice()
                  .reverse()
                  .map((est) => (
                    <button
                      key={est.id}
                      type="button"
                      onClick={() => importEstimate(est)}
                      className="rounded-lg border border-border p-3 text-left text-sm transition-colors hover:border-primary/40 hover:bg-muted/50"
                    >
                      <span className="block font-medium">
                        {est.estimate_ref}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {est.calculator_type} ·{" "}
                        {money(Number(est.total_material_cost) || 0)}
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          )}

          {importMsg && (
            <p
              role="status"
              className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
            >
              {importMsg}
            </p>
          )}

          {/* ── Line items ── */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm dark:border-white/5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
                  C
                </span>
                <h2 className="text-base font-semibold">Line items</h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  addItem({
                    description: "",
                    quantity: 1,
                    unit: "job",
                    unit_cost: 0,
                    source_estimate_ref: "manual entry",
                  })
                }
                className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted/50"
              >
                + Add manual line
              </button>
            </div>

            {items.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No lines yet: import a saved estimate above or add a manual
                line.
              </p>
            ) : (
              <div className="space-y-3">
                {items.map((it, i) => (
                  <div
                    key={i}
                    className="grid items-end gap-2 rounded-lg border border-border bg-background/50 p-3 sm:grid-cols-[2fr_80px_80px_120px_1fr_auto] dark:border-white/5"
                  >
                    <label className="grid gap-1 text-xs font-medium">
                      Description
                      <input
                        className="rounded border border-border bg-background px-2 py-1.5 text-sm font-normal"
                        value={it.description}
                        onChange={(e) =>
                          updateItem(i, { description: e.target.value })
                        }
                      />
                    </label>
                    <label className="grid gap-1 text-xs font-medium">
                      Qty
                      <input
                        type="number"
                        min="0"
                        step="any"
                        className="rounded border border-border bg-background px-2 py-1.5 text-sm font-normal"
                        value={it.quantity}
                        onChange={(e) =>
                          updateItem(i, { quantity: Number(e.target.value) })
                        }
                      />
                    </label>
                    <label className="grid gap-1 text-xs font-medium">
                      Unit
                      <input
                        className="rounded border border-border bg-background px-2 py-1.5 text-sm font-normal"
                        value={it.unit}
                        onChange={(e) =>
                          updateItem(i, { unit: e.target.value })
                        }
                      />
                    </label>
                    <label className="grid gap-1 text-xs font-medium">
                      Unit cost ({currencySymbol})
                      <input
                        type="number"
                        min="0"
                        step="any"
                        className="rounded border border-border bg-background px-2 py-1.5 text-sm font-normal"
                        value={it.unit_cost}
                        onChange={(e) =>
                          updateItem(i, { unit_cost: Number(e.target.value) })
                        }
                      />
                    </label>
                    <label className="grid gap-1 text-xs font-medium">
                      Source ref
                      <input
                        className="rounded border border-border bg-background px-2 py-1.5 text-sm font-normal"
                        value={it.source_estimate_ref}
                        onChange={(e) =>
                          updateItem(i, { source_estimate_ref: e.target.value })
                        }
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => removeItem(i)}
                      className="rounded border border-border px-2 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
                      aria-label={`Remove line ${i + 1}`}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            <BoqTranslationCard items={items} language={language} />

            <div className="mt-4 rounded-lg border border-border p-3 text-sm">
              <label htmlFor="volatility-buffer" className="font-medium">
                Market volatility buffer: {volatilityPct}%
              </label>
              <input
                id="volatility-buffer"
                type="range"
                min={0}
                max={25}
                step={1}
                value={volatilityPct}
                onChange={(e) => {
                  setVolatilityPct(Number(e.target.value));
                  setResult(null);
                }}
                className="mt-2 w-full"
                aria-describedby="volatility-buffer-help"
              />
              <p
                id="volatility-buffer-help"
                className="text-xs text-muted-foreground"
              >
                Contingency for FX-sensitive materials (cement, rebar, copper)
                in volatile markets. Applied as its own transparent line, never
                hidden inside the contingency rate.
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={generate}
                disabled={!canGenerate}
                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity disabled:opacity-50"
              >
                Generate Quote
              </button>
              {result?.ok && (
                <>
                  <button
                    type="button"
                    onClick={exportPdf}
                    className="rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted/50"
                  >
                    Export PDF
                  </button>
                  <button
                    type="button"
                    onClick={exportToDocumentStudio}
                    className="rounded-lg border border-primary/40 px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/5"
                  >
                    Customize in Studio
                  </button>
                  <button
                    type="button"
                    onClick={exportBankBoq}
                    className="relative rounded-lg border border-primary/40 bg-primary/5 px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/10"
                  >
                    Export Bank BOQ
                    <span className="ml-2 rounded bg-primary px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-primary-foreground">
                      Pro
                    </span>
                  </button>
                  <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/5 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <button
                      id="boq-generator-besmm4-toggle"
                      type="button"
                      role="switch"
                      aria-checked={selectedStandard === "BESMM4"}
                      aria-label="BESMM4 QS Format"
                      data-testid="boq-besmm4-toggle"
                      onClick={toggleBesmm4Format}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 ${selectedStandard === "BESMM4" ? "bg-emerald-600" : "bg-muted-foreground/40"}`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${selectedStandard === "BESMM4" ? "translate-x-[18px]" : "translate-x-1"}`}
                      />
                    </button>
                    <label
                      htmlFor="boq-generator-besmm4-toggle"
                      className="cursor-pointer select-none"
                    >
                      BESMM4 QS Format
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={exportStandardBoq}
                    className="relative rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400 transition-colors hover:bg-emerald-500/20"
                  >
                    Export{" "}
                    {selectedStandard === "CSI_MASTERFORMAT"
                      ? "CSI MasterFormat"
                      : selectedStandard}{" "}
                    BOQ
                  </button>
                  <button
                    type="button"
                    onClick={save}
                    disabled={saving || isSavedCurrent}
                    className="rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted/50 disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : isSavedCurrent
                        ? `Saved (${savedRef}) · v${revision}`
                        : savedRef
                          ? `Save as revision v${revision + 1}`
                          : "Save Quote"}
                  </button>
                </>
              )}
              {ruleRate("vat_rate") !== null &&
              ruleRate("contingency_rate") !== null ? (
                <span className="text-xs text-muted-foreground">
                  Rates from config: contingency {ruleRate("contingency_rate")}%
                  · {tax.short} {ruleRate("vat_rate")}%
                </span>
              ) : (
                <span className="text-xs text-amber-600 dark:text-amber-400">
                  VAT/contingency rates not configured: the quote will be
                  produced without them (set them under Admin → Estimation
                  Config & Rules).
                </span>
              )}
            </div>
            {bankGateMsg && (
              <p className="mt-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm text-primary">
                {bankGateMsg}
              </p>
            )}
            {saveMsg && (
              <p className="mt-2 text-sm text-muted-foreground">{saveMsg}</p>
            )}
          </div>

          {/* ── Result ── */}
          {result && !result.ok && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
              <p className="font-medium text-amber-600 dark:text-amber-400">
                Quote incomplete
              </p>
              {result.warnings.map((w, i) => (
                <p key={i} className="mt-1 text-sm text-muted-foreground">
                  {w}
                </p>
              ))}
            </div>
          )}

          {result?.ok && t && (
            <div className="space-y-4">
              {result.warnings.length > 0 && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
                  {result.warnings.map((w, i) => (
                    <p key={i} className="text-sm text-muted-foreground">
                      {w}
                    </p>
                  ))}
                </div>
              )}

              {/* Premium totals tiles */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-border bg-card p-4 shadow-sm dark:border-white/5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Subtotal
                  </p>
                  <p className="mt-1.5 text-xl font-semibold">
                    {money(t.subtotal)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {result.line_totals.length} line
                    {result.line_totals.length === 1 ? "" : "s"}
                  </p>
                </div>
                {result.price_staleness && (
                  <div
                    className={`rounded-xl border p-4 shadow-sm dark:border-white/5 ${
                      result.price_staleness.status === "fresh"
                        ? "border-emerald-500/40 bg-emerald-500/10"
                        : result.price_staleness.status === "aging"
                          ? "border-amber-500/40 bg-amber-500/10"
                          : "border-red-500/40 bg-red-500/10"
                    }`}
                  >
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Price snapshot
                    </p>
                    <p className="mt-1.5 text-xl font-semibold capitalize">
                      {result.price_staleness.status}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {result.price_staleness.label}
                      {result.price_staleness.advisory
                        ? `: ${result.price_staleness.advisory}`
                        : ""}
                    </p>
                  </div>
                )}
                <div className="rounded-xl border border-border bg-card p-4 shadow-sm dark:border-white/5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Contingency
                  </p>
                  <p className="mt-1.5 text-xl font-semibold">
                    {t.contingency_amount !== null
                      ? money(t.contingency_amount)
                      : "—"}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {t.contingency_rate !== null
                      ? `${t.contingency_rate}% allowance`
                      : "not configured"}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-card p-4 shadow-sm dark:border-white/5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {tax.long} ({tax.short})
                  </p>
                  <p className="mt-1.5 text-xl font-semibold">
                    {t.vat_amount !== null ? money(t.vat_amount) : "—"}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {t.vat_rate !== null
                      ? `${t.vat_rate}% per configured rate`
                      : "not configured"}
                  </p>
                </div>
                <div className="rounded-xl border border-primary/30 bg-gradient-to-br from-primary/10 to-primary/5 p-4 shadow-sm">
                  <p className="text-xs font-medium uppercase tracking-wide text-primary">
                    Grand Total
                  </p>
                  <p className="mt-1.5 text-xl font-bold text-foreground">
                    {money(t.grand_total)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {getActiveDisplayCurrency()}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-border shadow-sm dark:border-white/5">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left">
                    <tr>
                      <th className="p-3">#</th>
                      <th className="p-3">Description</th>
                      <th className="p-3">Qty</th>
                      <th className="p-3">Unit cost</th>
                      <th className="p-3">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="bg-card">
                    {result.line_totals.map((l, i) => (
                      <tr
                        key={i}
                        className="border-t border-border dark:border-white/5"
                      >
                        <td className="p-3">{i + 1}</td>
                        <td className="p-3">
                          {l.item.description}
                          <span className="block text-xs text-muted-foreground">
                            Source: {l.item.source_estimate_ref}
                          </span>
                        </td>
                        <td className="p-3">
                          {l.item.quantity} {l.item.unit}
                        </td>
                        <td className="p-3">{money(l.item.unit_cost)}</td>
                        <td className="p-3 font-medium">
                          {money(l.line_total)}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t border-border bg-muted/30 dark:border-white/5">
                      <td colSpan={4} className="p-3 font-medium">
                        Subtotal
                      </td>
                      <td className="p-3 font-medium">
                        {money(result.totals!.subtotal)}
                      </td>
                    </tr>
                    {result.totals!.contingency_amount !== null && (
                      <tr className="border-t border-border dark:border-white/5">
                        <td colSpan={4} className="p-3">
                          Contingency ({result.totals!.contingency_rate}%)
                        </td>
                        <td className="p-3">
                          {money(result.totals!.contingency_amount)}
                        </td>
                      </tr>
                    )}
                    {result.totals!.volatility_amount !== null && (
                      <tr className="border-t border-border dark:border-white/5">
                        <td colSpan={4} className="p-3">
                          Market volatility buffer (
                          {result.totals!.volatility_buffer_pct}%)
                        </td>
                        <td className="p-3">
                          {money(result.totals!.volatility_amount)}
                        </td>
                      </tr>
                    )}
                    {result.totals!.vat_amount !== null && (
                      <tr className="border-t border-border dark:border-white/5">
                        <td colSpan={4} className="p-3">
                          {tax.short} ({result.totals!.vat_rate}%)
                        </td>
                        <td className="p-3">
                          {money(result.totals!.vat_amount)}
                        </td>
                      </tr>
                    )}
                    {transportationRow(transportation.choice, money) && (
                      <tr className="border-t border-border dark:border-white/5">
                        <td colSpan={4} className="p-3">
                          Transportation
                        </td>
                        <td className="p-3">
                          {
                            transportationRow(transportation.choice, money)!
                              .value
                          }
                        </td>
                      </tr>
                    )}
                    <tr className="border-t border-border bg-primary text-primary-foreground">
                      <td colSpan={4} className="p-3 font-bold">
                        GRAND TOTAL
                      </td>
                      <td className="p-3 font-bold">
                        {money(
                          totalWithTransportation(
                            result.totals!.grand_total,
                            transportation.choice,
                          ),
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <TransportationField
                  controls={transportation}
                  currencySymbol={currencySymbol}
                  className="mt-4"
                />
              </div>

              {/* ── Engine #5: cite-and-flag the standards behind each engine ── */}
              <div
                role="note"
                className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-amber-950 dark:text-amber-100"
              >
                <p className="font-semibold">
                  Draft quantity and cost schedule · not an official
                  standards-compliant BOQ
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {selectedStandard} is used here as a market-context WBS
                  classification aid. The automatic description-to-division
                  mapping is heuristic, not a standards measurement audit,
                  takeoff verification, procurement order, structural design or
                  professional certification. Have a qualified local quantity
                  surveyor review measurements, scope, rates, tax and contract
                  terms before issue.
                </p>
              </div>
              <StandardsCitationsCard
                marketCode={marketCode}
                engines={quoteEngines}
              />

              {/* ── Wave 1.3: click-to-invoice from the saved quotation ── */}
              <InvoicesCard
                quote={
                  savedId && result?.ok && result?.totals
                    ? {
                        id: savedId,
                        user_id: user?.id ?? null,
                        quote_ref: savedRef ?? quoteRef ?? "",
                        title: title || "Untitled BOQ",
                        client_name: clientName || "Client",
                        client_contact: null,
                        project_location: projectLocation || null,
                        currency: getActiveDisplayCurrency(),
                        items: (result.line_totals ?? []).map((lt) => ({
                          description: lt.item.description,
                          quantity: lt.item.quantity,
                          unit: lt.item.unit,
                          unit_cost: lt.item.unit_cost,
                          total: lt.line_total,
                        })),
                        totals:
                          result.totals as unknown as InvoiceSnapshotTotals,
                      }
                    : null
                }
                marketCode={marketCode}
                userId={user?.id ?? null}
              />

              {/* ── Engine #4: verified tax + FX provenance + gated withholding ── */}
              <TaxAndFxCard
                marketCode={marketCode}
                quoteCurrency={getActiveDisplayCurrency()}
                grandTotal={
                  result?.totals?.grand_total != null
                    ? Number(result.totals.grand_total)
                    : null
                }
              />

              <details className="rounded-xl border border-border bg-card p-4 text-sm shadow-sm dark:border-white/5">
                <summary className="cursor-pointer font-medium">
                  Calculation breakdown
                </summary>
                <ul className="mt-3 space-y-2">
                  {result.steps.map((s, i) => (
                    <li key={i}>
                      <span className="font-medium">{s.label}:</span>{" "}
                      <span className="text-muted-foreground">{s.detail}</span>
                    </li>
                  ))}
                </ul>
              </details>

              {/* ── Company details (for the bank BOQ) ── */}
              <details className="rounded-xl border border-border bg-card p-4 text-sm shadow-sm dark:border-white/5">
                <summary className="cursor-pointer font-medium">
                  Company details (used by the Bank BOQ export)
                </summary>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(
                    [
                      ["name", "Company name"],
                      ["address", "Registered address"],
                      ["registration", "Registration no."],
                      ["phone", "Phone"],
                      ["email", "Email"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="grid gap-1 text-xs font-medium">
                      {label}
                      <input
                        className="rounded-lg border border-border bg-background px-2 py-1.5 text-sm font-normal"
                        value={company[key]}
                        onChange={(e) =>
                          setCompany((c) => ({ ...c, [key]: e.target.value }))
                        }
                        placeholder="blank fields export as fill-in lines"
                      />
                    </label>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Nothing here is required: the bank BOQ prints blank fill-in
                  lines for empty fields rather than placeholder text.
                </p>
              </details>
            </div>
          )}

          {/* ── Revision history ── */}
          {savedRef && (
            <div className="rounded-xl border border-border bg-card p-5 shadow-sm dark:border-white/5">
              <div className="mb-4 flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
                  D
                </span>
                <h2 className="text-base font-semibold">
                  Revision history{" "}
                  <span className="font-normal text-muted-foreground">
                    ({savedRef})
                  </span>
                </h2>
              </div>
              {revisions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  The revision snapshot for v{revision} was recorded. Older
                  revisions will appear here after your next update.
                </p>
              ) : (
                <div className="space-y-2">
                  {revisions.map((rev) => (
                    <div
                      key={rev.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/50 p-3 text-sm dark:border-white/5"
                    >
                      <div>
                        <span className="font-semibold">
                          Revision v{rev.version}
                        </span>
                        {rev.version === revision && (
                          <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-primary">
                            Current
                          </span>
                        )}
                        <span className="block text-xs text-muted-foreground">
                          {new Date(rev.created_at).toLocaleString()} ·{" "}
                          {(rev.items ?? []).length} line
                          {(rev.items ?? []).length === 1 ? "" : "s"}
                          {rev.note ? ` · ${rev.note}` : ""}
                        </span>
                      </div>
                      {rev.version !== revision && (
                        <button
                          type="button"
                          onClick={() => restoreRevision(rev)}
                          className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted/50"
                        >
                          Restore
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        <div className="mt-6 space-y-3">
          <QuoteShareButton
            build={buildShareQuote}
            kind="Bill of Quantities"
            link="/boq-generator"
          />
          <CalculatorResetButton onReset={resetInputs} />
          <HowCalculatedSection methodologyText={methodologyText("boq")} />
          <TrackMyBuildLink path="/boq-generator" />
        </div>
        {printPaywall && (
          <PrintPaywallModal
            isOpen={printPaywall}
            onClose={() => setPrintPaywall(false)}
            documentId={printDocumentId}
            documentTitle={title || "Bill of Quantities"}
            userCurrency={getActiveDisplayCurrency()}
            onPrintUnlocked={() => {
              setPrintPaywall(false);
              if (pendingPrintKind === "standard") exportStandardBoq();
              else if (pendingPrintKind === "bank") exportBankBoq();
              else exportPdf();
            }}
          />
        )}
        <AdSlot slotKey="calculator_mid" className="mt-8" />
        <AdSlot slotKey="calculator_native" className="mt-8" />
      </Container>
    </ToolShell>
  );
}
