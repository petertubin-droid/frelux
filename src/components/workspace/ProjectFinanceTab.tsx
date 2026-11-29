import {
  ChangeOrdersSection,
  type ProjectChangeOrder,
} from "@/components/workspace/finance/ChangeOrdersSection";
import {
  SubcontractorClaimsSection,
  type SubcontractorProgressClaim,
} from "@/components/workspace/finance/SubcontractorClaimsSection";
import { FileSignature, Briefcase } from "lucide-react";
import React, { useState, useMemo } from "react";
import {
  DollarSign,
  FileSpreadsheet,
  Download,
  Printer,
  ShieldCheck,
  Layers,
  ArrowRightLeft,
  Building2,
} from "lucide-react";
import type { DbContractorProject } from "@/types/database";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { formatByCode } from "@/lib/international/currency-format";
import {
  buildProjectCurrencySummary,
  ProjectCurrencyConfig,
} from "@/lib/finance/multi-currency";
import {
  calculateJurisdictionalTax,
  VerifiedTaxRate,
} from "@/lib/finance/tax-engine";
import {
  resolveBranding,
  useBrandStudioAccess,
  type ResolvedBranding,
} from "@/lib/brand-studio";
import {
  assembleStandardBoq,
  exportBoqToCsv,
  exportBoqToPrintHtml,
  BoqStandard,
  STANDARD_SECTION_TEMPLATES,
  resolveMarketBoqStandard,
} from "@/lib/finance/boq-standard";
import { Button } from "@/components/ui/shadcn/button";
import { Label } from "@/components/ui/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/shadcn/select";
import { useToast } from "@/components/ui/Toast";
import { useLanguage } from "@/lib/i18n";
import { NumericInput } from "@/components/ui/NumericInput";

interface Props {
  project: DbContractorProject;
}

const WORLD_CURRENCIES = [
  { code: "USD", name: "US Dollar ($)" },
  { code: "EUR", name: "Euro (€)" },
  { code: "GBP", name: "British Pound (£)" },
  { code: "NGN", name: "Nigerian Naira (₦)" },
  { code: "CAD", name: "Canadian Dollar (C$)" },
  { code: "AUD", name: "Australian Dollar (A$)" },
  { code: "INR", name: "Indian Rupee (₹)" },
  { code: "JPY", name: "Japanese Yen (¥)" },
  { code: "KRW", name: "South Korean Won (₩)" },
  { code: "CNY", name: "Chinese Yuan (¥)" },
  { code: "IDR", name: "Indonesian Rupiah (Rp)" },
  { code: "BRL", name: "Brazilian Real (R$)" },
  { code: "MXN", name: "Mexican Peso ($)" },
  { code: "ZAR", name: "South African Rand (R)" },
  { code: "GHS", name: "Ghanaian Cedi (GH₵)" },
  { code: "KES", name: "Kenyan Shilling (KSh)" },
  { code: "SAR", name: "Saudi Riyal (SAR)" },
  { code: "AED", name: "UAE Dirham (AED)" },
];

export const ProjectFinanceTab: React.FC<Props> = ({ project }) => {
  const { t } = useLanguage();
  const { can, currentRole } = useWorkspace();
  const { toast } = useToast();

  const baseProjectAmount =
    project.total_project_cost && project.total_project_cost > 0
      ? project.total_project_cost
      : 250000;
  const projectLocationStr =
    typeof project.location === "string"
      ? project.location
      : project.location?.country
        ? String(project.location.country)
        : "Site Location";
  const projectMarket =
    typeof project.location === "object" && project.location?.country_code
      ? String(project.location.country_code).toUpperCase()
      : "US";

  // Multi-Currency Accounting Configuration
  const [baseCurrency, setBaseCurrency] = useState(project.currency || "USD");
  const [settlementCurrency, setSettlementCurrency] = useState(
    project.currency || "USD",
  );
  const [quoteCurrency, setQuoteCurrency] = useState(project.currency || "USD");
  const [riskMarginBps, setRiskMarginBps] = useState(150); // 1.5%

  // BOQ Standard & Commercials
  // Default to the measurement method the project's own market uses, so a
  // Nigerian job opens on BESMM4 and a US job on MasterFormat instead of every
  // project in the world opening on the UK method.
  const [boqStandard, setBoqStandard] = useState<BoqStandard>(() =>
    resolveMarketBoqStandard(projectMarket),
  );
  const brandAccess = useBrandStudioAccess();
  const [prelimsPercent, setPrelimsPercent] = useState(5);
  const [ohpPercent, setOhpPercent] = useState(10);
  const [contingencyPercent, setContingencyPercent] = useState(5);
  const [retentionPercent, setRetentionPercent] = useState(5);

  const [verifiedRates] = useState<VerifiedTaxRate[]>([]);

  // Compute 3-layer currency summary
  const currencySummary = useMemo(() => {
    const config: ProjectCurrencyConfig = {
      baseCurrency,
      settlementCurrency,
      clientQuoteCurrency: quoteCurrency,
      fxRiskMarginBps: riskMarginBps,
    };

    return buildProjectCurrencySummary({
      baseAmount: baseProjectAmount,
      config,
    });
  }, [
    baseProjectAmount,
    baseCurrency,
    settlementCurrency,
    quoteCurrency,
    riskMarginBps,
  ]);

  // Compute tax
  const taxCalculation = useMemo(() => {
    return calculateJurisdictionalTax({
      marketCode: projectMarket,
      valuationDate: new Date().toISOString(),
      lines: [
        {
          id: "project-base-sum",
          description: "Project Construction Works",
          netAmount: baseProjectAmount,
          taxCategory: "vat",
        },
      ],
      rates: verifiedRates,
    });
  }, [projectMarket, baseProjectAmount, verifiedRates]);

  // Build standard BOQ document
  const boqDocument = useMemo(() => {
    const defaultTemplates = STANDARD_SECTION_TEMPLATES[boqStandard] || [];

    return assembleStandardBoq({
      metadata: {
        title: project.name || "Commercial Project",
        projectRef: `PRJ-${project.id.slice(0, 8).toUpperCase()}`,
        clientName: project.client_name || "Client Representative",
        contractorName: "Main Contractor",
        location: projectLocationStr,
        marketCode: projectMarket,
        currency: quoteCurrency,
        preparedBy: "Senior Quantity Surveyor",
        date: new Date().toISOString().slice(0, 10),
        revision: "Rev 01",
        standard: boqStandard,
      },
      commercials: {
        preliminariesPercent: prelimsPercent,
        overheadProfitPercent: ohpPercent,
        contingencyPercent: contingencyPercent,
        retentionPercent: retentionPercent,
        taxResult: taxCalculation,
      },
      sections: defaultTemplates.slice(0, 4).map((tpl) => ({
        code: tpl.code,
        title: tpl.title,
        subSections: [
          {
            code: `${tpl.code}.1`,
            title: "Standard Scope Items",
            items: [
              {
                itemNumber: `${tpl.code}.1.01`,
                description: `${tpl.title} — Primary civil & architectural execution`,
                quantity: 1,
                unit: "item",
                materialRate: Math.round((baseProjectAmount / 4) * 0.6),
                laborRate: Math.round((baseProjectAmount / 4) * 0.3),
                plantRate: Math.round((baseProjectAmount / 4) * 0.1),
              },
            ],
          },
        ],
      })),
    });
  }, [
    project,
    projectLocationStr,
    projectMarket,
    quoteCurrency,
    boqStandard,
    baseProjectAmount,
    prelimsPercent,
    ohpPercent,
    contingencyPercent,
    retentionPercent,
    taxCalculation,
  ]);

  const handleDownloadCsv = () => {
    const csvContent = exportBoqToCsv(boqDocument);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `BOQ_${project.name || "Project"}_${boqStandard}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: "BOQ CSV Exported", variant: "success" });
  };

  const handlePrintHtml = async () => {
    // The contractor's own letterhead when they have one; FRELUX otherwise.
    let brand: ResolvedBranding | null = null;
    try {
      brand = await resolveBranding(null, brandAccess);
    } catch {
      brand = null;
    }
    const brandArg =
      brand && brand.source !== "frelux_default" && brand.brandName
        ? {
            name: brand.brandName,
            logoUrl: brand.logoUrl,
            tagline: brand.tagline,
            contactLines: [
              brand.address,
              brand.phone,
              brand.email,
              brand.website,
            ].filter((line): line is string => Boolean(line && line.trim())),
          }
        : undefined;
    const htmlContent = exportBoqToPrintHtml(boqDocument, brandArg);
    const win = window.open("", "_blank");
    if (win) {
      win.document.write(htmlContent);
      win.document.close();
      win.focus();
    } else {
      toast({
        title: "Pop-up blocked. Please allow pop-ups to print BOQ.",
        variant: "error",
      });
    }
  };

  const canEditFinancials =
    can("canEditFinancials") ||
    [
      "owner",
      "project_manager",
      "quantity_surveyor",
      "finance_officer",
    ].includes(currentRole || "");

  // Sub-navigation section
  const [activeFinanceSection, setActiveFinanceSection] = useState<
    "boq" | "change_orders" | "subcontractor_claims"
  >("boq");

  const changeOrdersKey = `frelux_change_orders_${project.id}`;
  const claimsKey = `frelux_subcontractor_claims_${project.id}`;

  const [changeOrders, setChangeOrders] = useState<ProjectChangeOrder[]>(() => {
    try {
      const saved = localStorage.getItem(changeOrdersKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [claims, setClaims] = useState<SubcontractorProgressClaim[]>(() => {
    try {
      const saved = localStorage.getItem(claimsKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleChangeOrdersChange = (newOrders: ProjectChangeOrder[]) => {
    setChangeOrders(newOrders);
    try {
      localStorage.setItem(changeOrdersKey, JSON.stringify(newOrders));
    } catch {
      // ignore
    }
  };

  const handleClaimsChange = (newClaims: SubcontractorProgressClaim[]) => {
    setClaims(newClaims);
    try {
      localStorage.setItem(claimsKey, JSON.stringify(newClaims));
    } catch {
      // ignore
    }
  };

  const netApprovedChangeOrders = useMemo(() => {
    return changeOrders
      .filter((co) => co.status === "approved")
      .reduce((sum, co) => sum + co.costImpact, 0);
  }, [changeOrders]);

  const originalContractSum = boqDocument.summary.grossTotal;
  const revisedContractSum = originalContractSum + netApprovedChangeOrders;

  const totalCertifiedClaims = useMemo(() => {
    return claims
      .filter((c) => c.status === "certified" || c.status === "paid")
      .reduce((sum, c) => {
        const gross =
          c.adjustedContractSum * (c.currentWorkCompletedPct / 100) +
          c.materialsStoredOnSite;
        const retention = gross * (c.retentionPct / 100);
        const net = gross - retention;
        const prev =
          c.adjustedContractSum *
          (c.previousWorkCompletedPct / 100) *
          (1 - c.retentionPct / 100);
        return sum + Math.max(0, net - prev);
      }, 0);
  }, [claims]);

  const totalRetentionHeld = useMemo(() => {
    return claims
      .filter((c) => c.status === "certified" || c.status === "paid")
      .reduce((sum, c) => {
        const gross =
          c.adjustedContractSum * (c.currentWorkCompletedPct / 100) +
          c.materialsStoredOnSite;
        return sum + gross * (c.retentionPct / 100);
      }, 0);
  }, [claims]);

  return (
    <div className="space-y-6">
      {/* Overview Header */}
      <div className="p-4 rounded-xl border bg-card/60 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-primary" /> International
            Finance, Tax & BOQ
          </h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            Multi-currency project accounting, verified jurisdictional taxes,
            and standardized BOQ generation (NRM2, CESMM4, ICMS).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadCsv}
            className="flex items-center gap-1.5"
          >
            <Download className="h-4 w-4" /> {t("Download CSV")}
          </Button>
          <Button
            size="sm"
            onClick={handlePrintHtml}
            className="flex items-center gap-1.5"
          >
            <Printer className="h-4 w-4" /> {t("Print / PDF BOQ")}
          </Button>
        </div>
      </div>

      {/* Commercial Contract Financial Position Summary Card */}
      <div className="p-5 rounded-xl border border-primary/20 bg-gradient-to-br from-card via-card to-primary/5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3">
          <div>
            <h4 className="font-semibold text-sm flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" /> Commercial
              Contract Financial Position
            </h4>
            <p className="text-xs text-muted-foreground mt-0.5">
              Original contract sum adjusted for approved variations (AIA G701)
              and certified progress billings (AIA G702).
            </p>
          </div>
          <span className="text-xs font-mono px-2 py-0.5 rounded bg-muted text-foreground border">
            Standard: {boqStandard} · {quoteCurrency}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
          <div className="p-3 rounded-lg border bg-card/60">
            <span className="text-[10px] text-muted-foreground block">
              Original BOQ Total
            </span>
            <span className="font-mono font-bold text-sm text-foreground">
              {formatByCode(originalContractSum, quoteCurrency)}
            </span>
          </div>

          <div className="p-3 rounded-lg border bg-card/60">
            <span className="text-[10px] text-muted-foreground block">
              Net Approved Variations
            </span>
            <span
              className={`font-mono font-bold text-sm ${netApprovedChangeOrders >= 0 ? "text-foreground" : "text-rose-600"}`}
            >
              {netApprovedChangeOrders >= 0 ? "+" : ""}
              {formatByCode(netApprovedChangeOrders, quoteCurrency)}
            </span>
          </div>

          <div className="p-3 rounded-lg border bg-primary/10 border-primary/30">
            <span className="text-[10px] text-primary font-semibold block">
              Revised Contract Sum
            </span>
            <span className="font-mono font-bold text-sm text-primary">
              {formatByCode(revisedContractSum, quoteCurrency)}
            </span>
          </div>

          <div className="p-3 rounded-lg border bg-card/60">
            <span className="text-[10px] text-muted-foreground block">
              Subcontract Work Certified
            </span>
            <span className="font-mono font-bold text-sm text-emerald-600">
              {formatByCode(totalCertifiedClaims, quoteCurrency)}
            </span>
          </div>

          <div className="p-3 rounded-lg border bg-card/60">
            <span className="text-[10px] text-muted-foreground block">
              Statutory Retention Held
            </span>
            <span className="font-mono font-bold text-sm text-amber-600">
              {formatByCode(totalRetentionHeld, quoteCurrency)}
            </span>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex border-b border-border/80 gap-2 pb-px overflow-x-auto text-sm">
        <button
          onClick={() => setActiveFinanceSection("boq")}
          className={`px-4 py-2 font-medium border-b-2 whitespace-nowrap transition-colors flex items-center gap-2 ${
            activeFinanceSection === "boq"
              ? "border-primary text-primary font-semibold"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <FileSpreadsheet className="h-4 w-4" />
          <span>{t("Standard BOQ & Multi-Currency")}</span>
        </button>

        <button
          onClick={() => setActiveFinanceSection("change_orders")}
          className={`px-4 py-2 font-medium border-b-2 whitespace-nowrap transition-colors flex items-center gap-2 ${
            activeFinanceSection === "change_orders"
              ? "border-primary text-primary font-semibold"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <FileSignature className="h-4 w-4" />
          <span>{t("Change Orders (AIA G701)")}</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-muted font-mono">
            {changeOrders.length}
          </span>
        </button>

        <button
          onClick={() => setActiveFinanceSection("subcontractor_claims")}
          className={`px-4 py-2 font-medium border-b-2 whitespace-nowrap transition-colors flex items-center gap-2 ${
            activeFinanceSection === "subcontractor_claims"
              ? "border-primary text-primary font-semibold"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Briefcase className="h-4 w-4" />
          <span>{t("Subcontractor Progress Claims")}</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-muted font-mono">
            {claims.length}
          </span>
        </button>
      </div>

      {/* Active Section Views */}
      {activeFinanceSection === "change_orders" && (
        <ChangeOrdersSection
          projectId={project.id}
          currency={quoteCurrency}
          canEdit={canEditFinancials}
          changeOrders={changeOrders}
          onChangeOrdersChange={handleChangeOrdersChange}
          formatMoney={(val) => formatByCode(val, quoteCurrency)}
        />
      )}

      {activeFinanceSection === "subcontractor_claims" && (
        <SubcontractorClaimsSection
          projectId={project.id}
          currency={quoteCurrency}
          canEdit={canEditFinancials}
          claims={claims}
          onClaimsChange={handleClaimsChange}
          formatMoney={(val) => formatByCode(val, quoteCurrency)}
        />
      )}

      {activeFinanceSection === "boq" && (
        <div className="space-y-6">
          {/* 3-Tier Multi-Currency Accounting */}
          <div className="p-6 rounded-xl border bg-card space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-semibold text-base flex items-center gap-2">
                <ArrowRightLeft className="h-5 w-5 text-primary" /> 3-Layer
                Project Currency Accounting
              </h4>
              <span className="text-xs bg-muted px-2.5 py-1 rounded-full text-muted-foreground font-mono">
                FX Risk Buffer: {(riskMarginBps / 100).toFixed(2)}%
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              {/* Base Budget */}
              <div className="p-4 rounded-lg border bg-muted/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    1. Project Base Budget
                  </span>
                  <Building2 className="h-4 w-4 text-primary" />
                </div>
                <div className="text-2xl font-bold">
                  {currencySummary.base.formatted}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("Internal accounting & material takeoff baseline.")}
                </p>
                {canEditFinancials && (
                  <div className="pt-2">
                    <Label className="text-xs">{t("Base Currency")}</Label>
                    <Select
                      value={baseCurrency}
                      onValueChange={setBaseCurrency}
                    >
                      <SelectTrigger className="h-8 text-xs mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {WORLD_CURRENCIES.map((c) => (
                          <SelectItem
                            key={c.code}
                            value={c.code}
                            className="text-xs"
                          >
                            {c.code} — {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              {/* Contractor Settlement */}
              <div className="p-4 rounded-lg border bg-muted/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    2. Contractor Settlement
                  </span>
                  <Layers className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="text-2xl font-bold text-emerald-600">
                  {currencySummary.settlement.formatted}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("Trade labor and local subcontractor payout currency.")}
                </p>
                {canEditFinancials && (
                  <div className="pt-2">
                    <Label className="text-xs">
                      {t("Settlement Currency")}
                    </Label>
                    <Select
                      value={settlementCurrency}
                      onValueChange={setSettlementCurrency}
                    >
                      <SelectTrigger className="h-8 text-xs mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {WORLD_CURRENCIES.map((c) => (
                          <SelectItem
                            key={c.code}
                            value={c.code}
                            className="text-xs"
                          >
                            {c.code} — {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              {/* Client Quote */}
              <div className="p-4 rounded-lg border bg-muted/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    3. Client Quote / Financing
                  </span>
                  <ShieldCheck className="h-4 w-4 text-blue-600" />
                </div>
                <div className="text-2xl font-bold text-blue-600">
                  {currencySummary.clientQuote.formatted}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t(
                    "Contract sum & commercial bank loan underwriting currency.",
                  )}
                </p>
                {canEditFinancials && (
                  <div className="pt-2">
                    <Label className="text-xs">
                      {t("Client Quote Currency")}
                    </Label>
                    <Select
                      value={quoteCurrency}
                      onValueChange={setQuoteCurrency}
                    >
                      <SelectTrigger className="h-8 text-xs mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {WORLD_CURRENCIES.map((c) => (
                          <SelectItem
                            key={c.code}
                            value={c.code}
                            className="text-xs"
                          >
                            {c.code} — {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </div>

            {canEditFinancials && (
              <div className="flex items-center gap-4 pt-2">
                <Label className="text-xs text-muted-foreground whitespace-nowrap">
                  FX Volatility Contingency Margin:
                </Label>
                <NumericInput
                  value={riskMarginBps}
                  min={0}
                  max={1000}
                  step={25}
                  onValueChange={setRiskMarginBps}
                  className="w-24 h-8 text-xs font-mono"
                />
                <span className="text-xs text-muted-foreground">
                  basis points ({(riskMarginBps / 100).toFixed(2)}%) buffer
                  against exchange rate drift.
                </span>
              </div>
            )}
          </div>

          {/* Standard BOQ Assembly & Summary */}
          <div className="p-6 rounded-xl border bg-card space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-semibold text-base flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-primary" />{" "}
                Standardized Bill of Quantities (BOQ)
              </h4>
              <div className="flex items-center gap-2">
                <Label className="text-xs font-medium">Standard:</Label>
                <Select
                  value={boqStandard}
                  onValueChange={(val: BoqStandard) => setBoqStandard(val)}
                >
                  <SelectTrigger className="w-36 h-8 text-xs font-semibold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BESMM4">
                      {t("BESMM4 (NIQS Nigeria)")}
                    </SelectItem>
                    <SelectItem value="NRM2">{t("NRM2 (RICS)")}</SelectItem>
                    <SelectItem value="SMM7">
                      {t("SMM7 (Commonwealth)")}
                    </SelectItem>
                    <SelectItem value="CESMM4">
                      {t("CESMM4 (Civil)")}
                    </SelectItem>
                    <SelectItem value="CSI_MASTERFORMAT">
                      {t("CSI MasterFormat")}
                    </SelectItem>
                    <SelectItem value="ICMS">{t("ICMS (Global)")}</SelectItem>
                    <SelectItem value="Commercial">
                      {t("Commercial")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Commercial Markups Row */}
            {canEditFinancials && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3 rounded-lg bg-muted/20 border text-xs">
                <div>
                  <Label className="text-xs text-muted-foreground">
                    Preliminaries (%)
                  </Label>
                  <NumericInput
                    value={prelimsPercent}
                    min={0}
                    max={30}
                    onValueChange={setPrelimsPercent}
                    className="h-7 text-xs mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">
                    Overhead & Profit (%)
                  </Label>
                  <NumericInput
                    value={ohpPercent}
                    min={0}
                    max={40}
                    onValueChange={setOhpPercent}
                    className="h-7 text-xs mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">
                    Contingency (%)
                  </Label>
                  <NumericInput
                    value={contingencyPercent}
                    min={0}
                    max={25}
                    onValueChange={setContingencyPercent}
                    className="h-7 text-xs mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">
                    Retention / Holdback (%)
                  </Label>
                  <NumericInput
                    value={retentionPercent}
                    min={0}
                    max={20}
                    onValueChange={setRetentionPercent}
                    className="h-7 text-xs mt-1"
                  />
                </div>
              </div>
            )}

            {/* Collection Summary Card */}
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-muted/40 border-b text-left">
                    <th className="p-2.5 font-semibold">
                      {t("Cost Component")}
                    </th>
                    <th className="p-2.5 font-semibold">
                      {t("Standard Basis")}
                    </th>
                    <th className="p-2.5 font-semibold text-right">
                      Amount ({quoteCurrency})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  <tr>
                    <td className="p-2.5 font-medium">
                      {t("Measured Building Works")}
                    </td>
                    <td className="p-2.5 text-muted-foreground">
                      {t("Takeoff calculations & quantities")}
                    </td>
                    <td className="p-2.5 text-right font-semibold">
                      {formatByCode(
                        boqDocument.summary.measuredWorksTotal,
                        quoteCurrency,
                      )}
                    </td>
                  </tr>
                  {boqDocument.summary.preliminariesAmount > 0 && (
                    <tr>
                      <td className="p-2.5">
                        {t("Preliminaries & General Requirements")}
                      </td>
                      <td className="p-2.5 text-muted-foreground">
                        {prelimsPercent}% of measured works
                      </td>
                      <td className="p-2.5 text-right">
                        {formatByCode(
                          boqDocument.summary.preliminariesAmount,
                          quoteCurrency,
                        )}
                      </td>
                    </tr>
                  )}
                  {boqDocument.summary.overheadProfitAmount > 0 && (
                    <tr>
                      <td className="p-2.5">
                        {t("Contractor Overhead & Profit (OH&P)")}
                      </td>
                      <td className="p-2.5 text-muted-foreground">
                        {ohpPercent}% markup
                      </td>
                      <td className="p-2.5 text-right">
                        {formatByCode(
                          boqDocument.summary.overheadProfitAmount,
                          quoteCurrency,
                        )}
                      </td>
                    </tr>
                  )}
                  {boqDocument.summary.contingencyAmount > 0 && (
                    <tr>
                      <td className="p-2.5">{t("Construction Contingency")}</td>
                      <td className="p-2.5 text-muted-foreground">
                        {contingencyPercent}% unforeseen reserve
                      </td>
                      <td className="p-2.5 text-right">
                        {formatByCode(
                          boqDocument.summary.contingencyAmount,
                          quoteCurrency,
                        )}
                      </td>
                    </tr>
                  )}
                  <tr className="bg-muted/20">
                    <td className="p-2.5 font-semibold">
                      {t("Net Contract Sum (Excl. Tax)")}
                    </td>
                    <td className="p-2.5 text-muted-foreground">
                      {t("Commercial subtotal")}
                    </td>
                    <td className="p-2.5 text-right font-semibold">
                      {formatByCode(
                        boqDocument.summary.subtotalBeforeTax,
                        quoteCurrency,
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="p-2.5 text-muted-foreground">
                      Statutory Tax (
                      {taxCalculation.provenance[0]?.taxCode || "Tax"})
                    </td>
                    <td className="p-2.5 text-muted-foreground">
                      {taxCalculation.status === "calculated"
                        ? `${((taxCalculation.provenance[0]?.rate ?? 0) * 100).toFixed(1)}%`
                        : "Reviewer-approved rate required"}
                    </td>
                    <td className="p-2.5 text-right font-medium">
                      {taxCalculation.status === "calculated"
                        ? formatByCode(
                            boqDocument.summary.taxAmount,
                            quoteCurrency,
                          )
                        : "—"}
                    </td>
                  </tr>
                  <tr className="bg-primary/5 font-bold text-sm">
                    <td className="p-3 text-primary">
                      {t("GROSS BILL OF QUANTITIES TOTAL")}
                    </td>
                    <td className="p-3 text-xs text-muted-foreground font-normal">
                      Standard {boqStandard} schedule
                    </td>
                    <td className="p-3 text-right text-primary">
                      {formatByCode(
                        boqDocument.summary.grossTotal,
                        quoteCurrency,
                      )}
                    </td>
                  </tr>
                  {boqDocument.summary.retentionAmount > 0 && (
                    <tr className="text-muted-foreground">
                      <td className="p-2.5">
                        {t("Less Statutory Holdback / Retention")}
                      </td>
                      <td className="p-2.5">
                        {retentionPercent}% held during defects liability period
                      </td>
                      <td className="p-2.5 text-right text-rose-600">
                        -
                        {formatByCode(
                          boqDocument.summary.retentionAmount,
                          quoteCurrency,
                        )}
                      </td>
                    </tr>
                  )}
                  {boqDocument.summary.retentionAmount > 0 && (
                    <tr className="font-bold text-xs bg-muted/30">
                      <td className="p-2.5">
                        {t("Net Initial Contract Draw Baseline")}
                      </td>
                      <td className="p-2.5 text-muted-foreground">
                        {t("Payable during construction phases")}
                      </td>
                      <td className="p-2.5 text-right">
                        {formatByCode(
                          boqDocument.summary.netPayableTotal,
                          quoteCurrency,
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Measured Work Sections & Granular Rate Breakdown */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-foreground">
                  {t("Measured Work Sections & Granular Rate Build-Up")}
                </h4>
                <span className="text-xs text-muted-foreground">
                  Standard {boqStandard} Method of Measurement
                </span>
              </div>

              <div className="space-y-3">
                {boqDocument.sections.map((sec) => {
                  const allItems = sec.subSections.flatMap((sub) => sub.items);
                  return (
                    <div
                      key={sec.id || sec.code}
                      className="rounded-lg border bg-card/60 overflow-hidden"
                    >
                      <div className="flex items-center justify-between bg-muted/40 px-3 py-2 text-xs font-semibold border-b">
                        <span>
                          Section {sec.code}: {sec.title}
                        </span>
                        <span>
                          {formatByCode(sec.sectionTotal, quoteCurrency)}
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-[11px]">
                          <thead>
                            <tr className="border-b bg-muted/20 text-muted-foreground text-left">
                              <th className="p-2 w-12">{t("Item")}</th>
                              <th className="p-2">{t("Description")}</th>
                              <th className="p-2 w-14">{t("Unit")}</th>
                              <th className="p-2 w-14 text-right">
                                {t("Qty")}
                              </th>
                              <th className="p-2 text-right">{t("Mat.")}</th>
                              <th className="p-2 text-right">{t("Labor")}</th>
                              <th className="p-2 text-right">{t("Plant")}</th>
                              <th className="p-2 text-right">{t("Haulage")}</th>
                              <th className="p-2 text-right">{t("OH&P")}</th>
                              <th className="p-2 text-right">
                                {t("Unit Rate")}
                              </th>
                              <th className="p-2 text-right">{t("Total")}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/40">
                            {allItems.map((item) => (
                              <tr
                                key={item.itemNumber}
                                className="hover:bg-muted/10"
                              >
                                <td className="p-2 font-mono text-muted-foreground">
                                  {item.itemNumber}
                                </td>
                                <td className="p-2 font-medium">
                                  {item.description}
                                </td>
                                <td className="p-2 text-muted-foreground">
                                  {item.unit}
                                </td>
                                <td className="p-2 text-right">
                                  {item.quantity}
                                </td>
                                <td className="p-2 text-right text-muted-foreground">
                                  {formatByCode(
                                    item.materialRate,
                                    quoteCurrency,
                                  )}
                                </td>
                                <td className="p-2 text-right text-muted-foreground">
                                  {formatByCode(item.laborRate, quoteCurrency)}
                                </td>
                                <td className="p-2 text-right text-muted-foreground">
                                  {formatByCode(item.plantRate, quoteCurrency)}
                                </td>
                                <td className="p-2 text-right text-muted-foreground">
                                  {formatByCode(
                                    item.transportRate || 0,
                                    quoteCurrency,
                                  )}
                                </td>
                                <td className="p-2 text-right text-muted-foreground">
                                  {formatByCode(
                                    (item.overheadRate || 0) +
                                      (item.profitRate || 0),
                                    quoteCurrency,
                                  )}
                                </td>
                                <td className="p-2 text-right font-semibold">
                                  {formatByCode(item.unitRate, quoteCurrency)}
                                </td>
                                <td className="p-2 text-right font-semibold text-primary">
                                  {formatByCode(item.totalCost, quoteCurrency)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Commercial Tender Governance & Sign-Off */}
            <div className="rounded-lg border border-border/80 bg-muted/20 p-4 text-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-foreground">
                  {t(
                    "Commercial Tender Governance & Quantity Surveyor Verification",
                  )}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {boqStandard === "BESMM4"
                    ? "NIQS / QSRBN Standard"
                    : "RICS / Commonwealth Standard"}
                </span>
              </div>
              <p className="text-muted-foreground mb-3 text-[11px]">
                {t(
                  "Binding tenders and commercial bank facilities require valuation by a licensed Quantity Surveyor. Generated schedules reflect standard method measurement rules.",
                )}
              </p>
              <div className="grid sm:grid-cols-3 gap-3 border-t border-border/60 pt-3 text-[11px]">
                <div>
                  <span className="text-muted-foreground block">
                    {t("Measurement Basis")}
                  </span>
                  <span className="font-medium text-foreground">
                    {boqStandard}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">
                    {t("Rate Build-Up Model")}
                  </span>
                  <span className="font-medium text-foreground">
                    {t("Granular (Mat + Lab + Plt + Log + OH&P)")}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">
                    {t("Audit Trail")}
                  </span>
                  <span className="font-medium text-foreground">
                    {t("Deterministic Formula Verification")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
