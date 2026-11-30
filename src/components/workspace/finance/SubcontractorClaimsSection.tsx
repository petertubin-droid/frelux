import React, { useState } from "react";
import {
  FileText,
  Plus,
  CheckCircle2,
  Briefcase,
  Trash2,
  Lock,
  ShieldCheck,
  Download,
  Printer,
  Award,
} from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { Input } from "@/components/ui/shadcn/input";
import { Label } from "@/components/ui/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/shadcn/select";
import { NumericInput } from "@/components/ui/NumericInput";
import { track } from "@/lib/analytics";
import { useToast } from "@/components/ui/Toast";
import { useLanguage } from "@/lib/i18n";
import {
  calculateClaimValuation,
  generateDigitalCertificateStamp,
  exportClaimsCsv,
  type ContractStandard,
} from "@/lib/workspace/commercial-finance";

export interface SubcontractorProgressClaim {
  id: string;
  claimNumber: string;
  subcontractorName: string;
  tradePackage: string;
  originalContractSum: number;
  approvedChangeOrdersSum: number;
  adjustedContractSum: number;
  previousWorkCompletedPct: number;
  currentWorkCompletedPct: number;
  materialsStoredOnSite: number;
  retentionPct: number; // e.g. 0, 2.5, 5, or 10
  status: "draft" | "submitted" | "certified" | "paid";
  periodEnding: string;
  contractStandard?: ContractStandard;
  certifiedBy?: string;
  signatoryRole?: string;
  registrationNumber?: string;
  certificateHash?: string;
  certifiedAt?: string;
}

interface Props {
  projectId: string;
  currency: string;
  canEdit: boolean;
  claims: SubcontractorProgressClaim[];
  onClaimsChange: (claims: SubcontractorProgressClaim[]) => void;
  formatMoney: (amount: number) => string;
}

export const SubcontractorClaimsSection: React.FC<Props> = ({
  projectId,
  currency,
  canEdit,
  claims,
  onClaimsChange,
  formatMoney,
}) => {
  const { t } = useLanguage();
  const { toast } = useToast();

  const [showCreate, setShowCreate] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>("all");

  // Certification Modal State
  const [certifyingClaim, setCertifyingClaim] =
    useState<SubcontractorProgressClaim | null>(null);
  const [certifierName, setCertifierName] = useState("Lead Quantity Surveyor");
  const [signatoryRole, setSignatoryRole] = useState("Quantity Surveyor");
  const [regNumber, setRegNumber] = useState("");

  // Form State
  const nextClaimNumber = `PC-${String(claims.length + 1).padStart(3, "0")}`;
  const [claimNumber, setClaimNumber] = useState(nextClaimNumber);
  const [subcontractorName, setSubcontractorName] = useState("");
  const [tradePackage, setTradePackage] = useState(
    "Structural Concrete & Rebar",
  );
  const [contractStandard, setContractStandard] =
    useState<ContractStandard>("FIDIC_14");
  const [originalContractSum, setOriginalContractSum] = useState<number>(0);
  const [approvedChangeOrdersSum, setApprovedChangeOrdersSum] =
    useState<number>(0);
  const [previousWorkCompletedPct, setPreviousWorkCompletedPct] =
    useState<number>(0);
  const [currentWorkCompletedPct, setCurrentWorkCompletedPct] =
    useState<number>(25);
  const [materialsStoredOnSite, setMaterialsStoredOnSite] = useState<number>(0);
  const [retentionPct, setRetentionPct] = useState<number>(5);
  const [periodEnding, setPeriodEnding] = useState(
    new Date().toISOString().slice(0, 10),
  );

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subcontractorName.trim()) {
      toast({
        title: "Subcontractor name required",
        variant: "error",
      });
      return;
    }
    if (originalContractSum <= 0) {
      toast({
        title: "Original contract sum must be greater than zero",
        variant: "error",
      });
      return;
    }

    const adjustedContractSum = originalContractSum + approvedChangeOrdersSum;

    const newClaim: SubcontractorProgressClaim = {
      id: `pc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      claimNumber: claimNumber.trim() || nextClaimNumber,
      subcontractorName: subcontractorName.trim(),
      tradePackage,
      contractStandard,
      originalContractSum,
      approvedChangeOrdersSum,
      adjustedContractSum,
      previousWorkCompletedPct,
      currentWorkCompletedPct,
      materialsStoredOnSite,
      retentionPct,
      status: "submitted",
      periodEnding,
    };

    const updated = [newClaim, ...claims];
    onClaimsChange(updated);
    toast({
      title: "Progress Claim Submitted",
      message: `${newClaim.claimNumber} logged for certification under ${contractStandard} format`,
      variant: "success",
    });
    track("subcontractor_claim_created", {
      projectId,
      claimNumber: newClaim.claimNumber,
      subcontractor: newClaim.subcontractorName,
      standard: newClaim.contractStandard || "AIA_G702",
    });

    setShowCreate(false);
    setSubcontractorName("");
    setOriginalContractSum(0);
    setApprovedChangeOrdersSum(0);
    setPreviousWorkCompletedPct(0);
    setCurrentWorkCompletedPct(0);
    setMaterialsStoredOnSite(0);
    setClaimNumber(`PC-${String(updated.length + 1).padStart(3, "0")}`);
  };

  const handleOpenCertify = (claim: SubcontractorProgressClaim) => {
    setCertifyingClaim(claim);
  };

  const handleConfirmCertify = () => {
    if (!certifyingClaim) return;
    const amounts = calculateClaimValuation(certifyingClaim);
    const stamp = generateDigitalCertificateStamp(
      certifyingClaim.claimNumber,
      certifierName,
      signatoryRole,
      amounts.currentCertifiedPayable,
      regNumber,
    );

    const updated = claims.map((c) =>
      c.id === certifyingClaim.id
        ? {
            ...c,
            status: "certified" as const,
            certifiedBy: stamp.certifierName,
            signatoryRole: stamp.signatoryRole,
            registrationNumber: stamp.registrationNumber,
            certificateHash: stamp.certificateHash,
            certifiedAt: stamp.certifiedAt,
          }
        : c,
    );

    onClaimsChange(updated);
    toast({
      title: "Interim Payment Certificate Issued",
      message: `${certifyingClaim.claimNumber} certified by ${certifierName} (${stamp.certificateHash})`,
      variant: "success",
    });
    track("subcontractor_claim_certified", {
      projectId,
      claimNumber: certifyingClaim.claimNumber,
      standard: certifyingClaim.contractStandard || "AIA_G702",
    });
    setCertifyingClaim(null);
  };

  const handleUpdateStatus = (
    claimId: string,
    status: "certified" | "paid" | "draft",
  ) => {
    const updated = claims.map((c) =>
      c.id === claimId ? { ...c, status } : c,
    );
    onClaimsChange(updated);
    toast({
      title: `Progress Claim Status: ${status.toUpperCase()}`,
      variant: "success",
    });
  };

  const handleDelete = (claimId: string) => {
    const updated = claims.filter((c) => c.id !== claimId);
    onClaimsChange(updated);
    toast({
      title: "Claim deleted",
      variant: "info",
    });
  };

  const handleExportCsv = () => {
    const csv = exportClaimsCsv(claims, currency);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `subcontractor_claims_${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({
      title: "Claims register exported to CSV",
      variant: "success",
    });
  };

  const handlePrintIpc = (claim: SubcontractorProgressClaim) => {
    const val = calculateClaimValuation(claim);
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast({
        title: "Please allow popups to print certificate",
        variant: "error",
      });
      return;
    }

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Interim Payment Certificate - ${claim.claimNumber}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #1e293b; }
          .header { border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 24px; }
          .title { font-size: 24px; font-weight: bold; margin: 0; color: #0f172a; }
          .subtitle { font-size: 14px; color: #64748b; margin-top: 4px; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; font-size: 14px; }
          .table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
          .table th, .table td { border: 1px solid #cbd5e1; padding: 10px 14px; font-size: 13px; }
          .table th { background: #f8fafc; text-align: left; }
          .table td.num { text-align: right; font-family: monospace; }
          .highlight { background: #f1f5f9; font-weight: bold; }
          .stamp { border: 2px dashed #0284c7; padding: 16px; border-radius: 8px; background: #f0f9ff; margin-top: 30px; font-size: 13px; }
          .stamp-title { font-weight: bold; color: #0369a1; text-transform: uppercase; font-size: 12px; }
          .footer { margin-top: 40px; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 12px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1 class="title">INTERIM PAYMENT CERTIFICATE (IPC)</h1>
          <div class="subtitle">Contract Standard: ${claim.contractStandard || "FIDIC Red Book Clause 14 / AIA G702"} · Certificate Ref: ${claim.claimNumber}</div>
        </div>

        <div class="grid">
          <div>
            <strong>Subcontractor:</strong> ${claim.subcontractorName}<br/>
            <strong>Trade Package:</strong> ${claim.tradePackage}<br/>
            <strong>Valuation Period Ending:</strong> ${claim.periodEnding}
          </div>
          <div>
            <strong>Certificate Status:</strong> ${claim.status.toUpperCase()}<br/>
            <strong>Currency:</strong> ${currency}<br/>
            <strong>Statutory Retention Rate:</strong> ${claim.retentionPct}%
          </div>
        </div>

        <table class="table">
          <thead>
            <tr>
              <th>Item / Commercial Valuation Component</th>
              <th style="text-align: right;">Amount (${currency})</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Original Subcontract Sum</td>
              <td class="num">${claim.originalContractSum.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td>Net Approved Variations / Change Orders</td>
              <td class="num">${claim.approvedChangeOrdersSum.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr class="highlight">
              <td>Adjusted Total Contract Sum</td>
              <td class="num">${claim.adjustedContractSum.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td>Total Work Executed to Date (${claim.currentWorkCompletedPct}%)</td>
              <td class="num">${(claim.adjustedContractSum * (claim.currentWorkCompletedPct / 100)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td>Uninstalled Materials In Safe Custody on Site</td>
              <td class="num">${claim.materialsStoredOnSite.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr class="highlight">
              <td>Gross Valuation of Work & Materials to Date</td>
              <td class="num">${val.grossCompletedAndStored.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td>Less: Statutory Defects Retention Withheld (${claim.retentionPct}%)</td>
              <td class="num">-${val.retentionHeld.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td>Net Cumulative Valuation Due to Date</td>
              <td class="num">${val.netPayableToDate.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td>Less: Cumulative Net Amount Certified in Previous Certificates</td>
              <td class="num">-${val.previousNetPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr class="highlight" style="font-size: 15px; color: #0284c7;">
              <td><strong>NET AMOUNT CERTIFIED PAYABLE THIS CERTIFICATE</strong></td>
              <td class="num"><strong>${currency} ${val.currentCertifiedPayable.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></td>
            </tr>
          </tbody>
        </table>

        ${
          claim.certificateHash
            ? `
          <div class="stamp">
            <div class="stamp-title">✓ Verified Digital Commercial Signatory Stamp</div>
            <p style="margin: 6px 0 2px 0;"><strong>Certified By:</strong> ${claim.certifiedBy || "Quantity Surveyor"} (${claim.signatoryRole || "Certifier"})</p>
            ${claim.registrationNumber ? `<p style="margin: 2px 0;"><strong>Registration / Stamp No:</strong> ${claim.registrationNumber}</p>` : ""}
            <p style="margin: 2px 0; font-family: monospace; font-size: 11px; color: #0369a1;"><strong>Audit Verification Hash:</strong> ${claim.certificateHash}</p>
            <p style="margin: 2px 0; font-size: 11px; color: #64748b;">Certified on ${new Date(claim.certifiedAt || Date.now()).toUTCString()}</p>
          </div>
        `
            : ""
        }

        <div class="footer">
          Generated via Frelux Commercial Construction Engine · Compliant with global statutory retention and progress valuation frameworks.
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 300);
  };

  // Aggregated Totals
  const totalSubcontractValue = claims.reduce(
    (s, c) => s + c.adjustedContractSum,
    0,
  );

  const totalCertifiedPayable = claims
    .filter((c) => c.status === "certified" || c.status === "paid")
    .reduce(
      (s, c) => s + calculateClaimValuation(c).currentCertifiedPayable,
      0,
    );

  const totalRetentionHeld = claims
    .filter((c) => c.status === "certified" || c.status === "paid")
    .reduce((s, c) => s + calculateClaimValuation(c).retentionHeld, 0);

  const filteredClaims = claims.filter((c) => {
    if (filterStatus === "all") return true;
    return c.status === filterStatus;
  });

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border bg-card space-y-1">
          <span className="text-xs text-muted-foreground block">
            Subcontract Value Under Management
          </span>
          <div className="flex items-center gap-1.5">
            <Briefcase className="h-4 w-4 text-primary" />
            <span className="text-xl font-bold font-mono text-foreground">
              {formatMoney(totalSubcontractValue)}
            </span>
          </div>
          <span className="text-xs text-muted-foreground block">
            Across {claims.length} registered trade packages
          </span>
        </div>

        <div className="p-4 rounded-xl border bg-card space-y-1">
          <span className="text-xs text-muted-foreground block">
            Total Certified Progress Billing
          </span>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span className="text-xl font-bold font-mono text-emerald-600">
              {formatMoney(totalCertifiedPayable)}
            </span>
          </div>
          <span className="text-xs text-muted-foreground block">
            Certified payable under international standards
          </span>
        </div>

        <div className="p-4 rounded-xl border bg-card space-y-1">
          <span className="text-xs text-muted-foreground block">
            Statutory Retention Held (Defects Liability)
          </span>
          <div className="flex items-center gap-1.5">
            <Lock className="h-4 w-4 text-amber-500" />
            <span className="text-xl font-bold font-mono text-amber-600">
              {formatMoney(totalRetentionHeld)}
            </span>
          </div>
          <span className="text-xs text-muted-foreground block">
            Withheld until practical completion & defects sign-off
          </span>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl border bg-card/60">
        <div>
          <h4 className="font-semibold text-base flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" /> Subcontractor Progress
            Applications & Retention Matrix
          </h4>
          <p className="text-xs text-muted-foreground mt-0.5">
            Multi-jurisdictional percentage-of-completion billing, stored
            materials valuation, and statutory retention deductions (FIDIC Red
            Book / AIA G702 / NEC4).
          </p>
        </div>
        <div className="flex items-center gap-2">
          {claims.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 text-xs"
              title="Export claims register to CSV"
            >
              <Download className="h-3.5 w-3.5" /> {t("Export Claims (CSV)")}
            </Button>
          )}
          {canEdit && !showCreate && (
            <Button
              onClick={() => {
                setClaimNumber(
                  `PC-${String(claims.length + 1).padStart(3, "0")}`,
                );
                setShowCreate(true);
              }}
              size="sm"
              className="flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" /> New Progress Claim
            </Button>
          )}
        </div>
      </div>

      {/* Digital Certification Dialog */}
      {certifyingClaim && (
        <div className="p-5 rounded-xl border border-blue-500/30 bg-blue-500/5 space-y-4">
          <div className="flex items-center justify-between border-b border-blue-500/20 pb-3">
            <h4 className="font-semibold text-sm flex items-center gap-2 text-blue-900 dark:text-blue-200">
              <Award className="h-4 w-4 text-blue-600" /> Issue Digital Interim
              Payment Certificate for {certifyingClaim.claimNumber}
            </h4>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setCertifyingClaim(null)}
            >
              {t("Cancel")}
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs">Certifier Full Name *</Label>
              <Input
                value={certifierName}
                onChange={(e) => setCertifierName(e.target.value)}
                placeholder="e.g. Engr. Adebayo Ogunlesi"
                className="text-xs mt-1"
                required
              />
            </div>
            <div>
              <Label className="text-xs">Signatory Role</Label>
              <Select value={signatoryRole} onValueChange={setSignatoryRole}>
                <SelectTrigger className="text-xs mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Quantity Surveyor">
                    Lead Quantity Surveyor
                  </SelectItem>
                  <SelectItem value="Project Architect">
                    Project Architect
                  </SelectItem>
                  <SelectItem value="Contract Administrator">
                    Contract Administrator
                  </SelectItem>
                  <SelectItem value="Project Manager">
                    Project Manager
                  </SelectItem>
                  <SelectItem value="Owner Representative">
                    Owner's Representative
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">
                Professional Reg / Stamp No (Optional)
              </Label>
              <Input
                value={regNumber}
                onChange={(e) => setRegNumber(e.target.value)}
                placeholder="e.g. NIQS/2018/8892"
                className="text-xs mt-1 font-mono"
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-background border text-xs space-y-1">
            <span className="font-medium text-muted-foreground block">
              Certificate Valuation Summary:
            </span>
            <div className="flex flex-wrap gap-4 font-mono">
              <span>
                Gross:{" "}
                {formatMoney(
                  calculateClaimValuation(certifyingClaim)
                    .grossCompletedAndStored,
                )}
              </span>
              <span className="text-amber-600">
                Retention: -
                {formatMoney(
                  calculateClaimValuation(certifyingClaim).retentionHeld,
                )}
              </span>
              <span className="font-bold text-primary">
                Certified Payable:{" "}
                {formatMoney(
                  calculateClaimValuation(certifyingClaim)
                    .currentCertifiedPayable,
                )}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-blue-500/20">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCertifyingClaim(null)}
            >
              {t("Cancel")}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleConfirmCertify}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              <ShieldCheck className="h-4 w-4 mr-1.5" /> Confirm & Issue Digital
              IPC
            </Button>
          </div>
        </div>
      )}

      {/* Create Progress Claim Form */}
      {showCreate && canEdit && (
        <form
          onSubmit={handleCreateSubmit}
          className="p-5 rounded-xl border bg-card space-y-4"
        >
          <div className="flex items-center justify-between border-b pb-3">
            <h4 className="font-semibold text-sm flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" /> Record Subcontractor
              Payment Application
            </h4>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowCreate(false)}
            >
              {t("Cancel")}
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-3">
              <Label htmlFor="claim-number" className="text-xs">
                {t("Claim Number")} *
              </Label>
              <Input
                id="claim-number"
                value={claimNumber}
                onChange={(e) => setClaimNumber(e.target.value)}
                required
                className="text-xs mt-1 font-mono"
              />
            </div>

            <div className="sm:col-span-5">
              <Label htmlFor="claim-subcontractor" className="text-xs">
                {t("Subcontractor / Trade Firm")} *
              </Label>
              <Input
                id="claim-subcontractor"
                placeholder="e.g. Apex Structural Steel & Fabricators Ltd"
                value={subcontractorName}
                onChange={(e) => setSubcontractorName(e.target.value)}
                required
                className="text-xs mt-1"
              />
            </div>

            <div className="sm:col-span-4">
              <Label htmlFor="claim-trade" className="text-xs">
                {t("Trade Package")}
              </Label>
              <Select value={tradePackage} onValueChange={setTradePackage}>
                <SelectTrigger id="claim-trade" className="text-xs mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Structural Concrete & Rebar">
                    Structural Concrete & Rebar
                  </SelectItem>
                  <SelectItem value="Masonry & Partitions">
                    Masonry & Partitions
                  </SelectItem>
                  <SelectItem value="Structural Steelwork">
                    Structural Steelwork
                  </SelectItem>
                  <SelectItem value="Roof Trusses & Cladding">
                    Roof Trusses & Cladding
                  </SelectItem>
                  <SelectItem value="Electrical & Power Systems">
                    Electrical & Power Systems
                  </SelectItem>
                  <SelectItem value="Plumbing & Fire Protection">
                    Plumbing & Fire Protection
                  </SelectItem>
                  <SelectItem value="HVAC & Mechanical">
                    HVAC & Mechanical
                  </SelectItem>
                  <SelectItem value="Wall & Floor Tiling">
                    Wall & Floor Tiling
                  </SelectItem>
                  <SelectItem value="Fenestration & Curtain Walls">
                    Fenestration & Curtain Walls
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-3">
              <Label htmlFor="claim-standard" className="text-xs">
                {t("Contract Standard")}
              </Label>
              <Select
                value={contractStandard}
                onValueChange={(val: ContractStandard) =>
                  setContractStandard(val)
                }
              >
                <SelectTrigger id="claim-standard" className="text-xs mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FIDIC_14">
                    FIDIC Red Book (Cl. 14)
                  </SelectItem>
                  <SelectItem value="AIA_G702">
                    AIA G702 / G703 (USA)
                  </SelectItem>
                  <SelectItem value="NEC4_ECC">
                    NEC4 ECC (UK / Commonwealth)
                  </SelectItem>
                  <SelectItem value="JCT_SBC">
                    JCT Standard Building (UK)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-3">
              <Label htmlFor="claim-original-sum" className="text-xs">
                {t("Original Contract Sum")} ({currency}) *
              </Label>
              <NumericInput
                id="claim-original-sum"
                value={originalContractSum}
                onValueChange={(val: number) =>
                  setOriginalContractSum(val || 0)
                }
                placeholder="e.g. 5,000,000"
                className="text-xs mt-1"
              />
            </div>

            <div className="sm:col-span-3">
              <Label htmlFor="claim-variations-sum" className="text-xs">
                {t("Approved Variations")} ({currency})
              </Label>
              <NumericInput
                id="claim-variations-sum"
                value={approvedChangeOrdersSum}
                onValueChange={(val: number) =>
                  setApprovedChangeOrdersSum(val || 0)
                }
                placeholder="Change order delta"
                className="text-xs mt-1"
              />
            </div>

            <div className="sm:col-span-3">
              <Label htmlFor="claim-prev-completed" className="text-xs">
                {t("Previous Completed %")}
              </Label>
              <NumericInput
                id="claim-prev-completed"
                value={previousWorkCompletedPct}
                onValueChange={(val: number) =>
                  setPreviousWorkCompletedPct(val || 0)
                }
                min={0}
                max={100}
                className="text-xs mt-1"
              />
            </div>

            <div className="sm:col-span-3">
              <Label htmlFor="claim-curr-completed" className="text-xs">
                {t("Current Completed %")} *
              </Label>
              <NumericInput
                id="claim-curr-completed"
                value={currentWorkCompletedPct}
                onValueChange={(val: number) =>
                  setCurrentWorkCompletedPct(val || 0)
                }
                min={0}
                max={100}
                className="text-xs mt-1"
              />
            </div>

            <div className="sm:col-span-3">
              <Label htmlFor="claim-materials-stored" className="text-xs">
                {t("Materials Stored on Site")} ({currency})
              </Label>
              <NumericInput
                id="claim-materials-stored"
                value={materialsStoredOnSite}
                onValueChange={(val: number) =>
                  setMaterialsStoredOnSite(val || 0)
                }
                placeholder="e.g. 400,000"
                className="text-xs mt-1"
              />
            </div>

            <div className="sm:col-span-3">
              <Label htmlFor="claim-retention-rate" className="text-xs">
                {t("Statutory Retention Rate (%)")}
              </Label>
              <Select
                value={String(retentionPct)}
                onValueChange={(val) => setRetentionPct(Number(val))}
              >
                <SelectTrigger
                  id="claim-retention-rate"
                  className="text-xs mt-1"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">0% (Zero Retention)</SelectItem>
                  <SelectItem value="2.5">
                    2.5% (Defects Liability Half-Release)
                  </SelectItem>
                  <SelectItem value="5">
                    5% (Standard UK/US/Commonwealth)
                  </SelectItem>
                  <SelectItem value="10">
                    10% (Commercial High-Risk / FIDIC)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-3">
              <Label htmlFor="claim-period-ending" className="text-xs">
                {t("Period Ending Date")}
              </Label>
              <Input
                id="claim-period-ending"
                type="date"
                value={periodEnding}
                onChange={(e) => setPeriodEnding(e.target.value)}
                className="text-xs mt-1"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowCreate(false)}
            >
              {t("Cancel")}
            </Button>
            <Button type="submit" size="sm">
              {t("Save & Calculate Application")}
            </Button>
          </div>
        </form>
      )}

      {/* Claims List */}
      <div className="rounded-xl border bg-card overflow-hidden">
        <div className="p-4 border-b bg-muted/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-foreground">
              Filter Claims:
            </span>
            <div className="flex items-center gap-1 text-xs">
              {["all", "submitted", "certified", "paid"].map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-2.5 py-1 rounded-md transition-colors capitalize ${
                    filterStatus === st
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
          <span className="text-xs text-muted-foreground font-mono">
            {filteredClaims.length} of {claims.length} claims
          </span>
        </div>

        {filteredClaims.length === 0 ? (
          <div className="p-12 text-center rounded-xl space-y-3">
            <FileText className="h-10 w-10 text-muted-foreground/40 mx-auto" />
            <h4 className="font-semibold text-sm">
              No Subcontractor Claims Found
            </h4>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              Automate progress payments, calculate statutory retention, and
              certify trade contractor applications.
            </p>
            {canEdit && !showCreate && (
              <Button
                onClick={() => setShowCreate(true)}
                size="sm"
                variant="outline"
              >
                <Plus className="h-4 w-4 mr-1.5" /> Log First Progress Claim
              </Button>
            )}
          </div>
        ) : (
          <div className="divide-y">
            {filteredClaims.map((claim) => {
              const amounts = calculateClaimValuation(claim);

              return (
                <div
                  key={claim.id}
                  className="p-4 space-y-3 hover:bg-muted/10 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded font-mono text-xs font-bold bg-muted text-foreground border">
                        {claim.claimNumber}
                      </span>
                      <span className="font-semibold text-sm text-foreground">
                        {claim.subcontractorName}
                      </span>
                      <span className="text-xs text-muted-foreground font-normal">
                        ({claim.tradePackage})
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-muted/60 text-muted-foreground font-mono border">
                        {claim.contractStandard || "FIDIC_14"}
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                          claim.status === "paid"
                            ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                            : claim.status === "certified"
                              ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
                              : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                        }`}
                      >
                        {claim.status.toUpperCase()}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handlePrintIpc(claim)}
                        className="h-7 text-xs text-muted-foreground hover:text-foreground"
                        title="Print Interim Payment Certificate (IPC)"
                      >
                        <Printer className="h-3.5 w-3.5 mr-1" /> IPC
                      </Button>

                      {canEdit && claim.status === "submitted" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenCertify(claim)}
                          className="h-7 text-xs text-blue-600 border-blue-500/30 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 mr-1" /> Certify
                          Payment
                        </Button>
                      )}
                      {canEdit && claim.status === "certified" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleUpdateStatus(claim.id, "paid")}
                          className="h-7 text-xs text-emerald-600 border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Mark
                          Paid
                        </Button>
                      )}
                      {canEdit && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDelete(claim.id)}
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Digital Certification Stamp Display */}
                  {claim.certificateHash && (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-blue-500/20 bg-blue-500/5 text-xs">
                      <div className="flex items-center gap-2">
                        <Award className="h-4 w-4 text-blue-600 shrink-0" />
                        <div>
                          <span className="font-semibold text-blue-900 dark:text-blue-200">
                            Interim Certificate Issued by{" "}
                            {claim.certifiedBy || "Quantity Surveyor"}
                          </span>
                          <span className="text-muted-foreground ml-1.5">
                            ({claim.signatoryRole}{" "}
                            {claim.registrationNumber
                              ? `· Reg: ${claim.registrationNumber}`
                              : ""}
                            )
                          </span>
                        </div>
                      </div>
                      <div className="font-mono text-[10px] text-blue-600 dark:text-blue-400 bg-background px-2 py-0.5 rounded border">
                        {claim.certificateHash}
                      </div>
                    </div>
                  )}

                  {/* Multi-standard Mathematical Calculation Breakdown Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 text-xs p-3 rounded-lg bg-muted/20 border">
                    <div>
                      <span className="text-[10px] text-muted-foreground block">
                        Adjusted Contract
                      </span>
                      <span className="font-mono font-medium text-foreground">
                        {formatMoney(claim.adjustedContractSum)}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-muted-foreground block">
                        Work Progress
                      </span>
                      <span className="font-mono font-medium text-foreground">
                        {claim.currentWorkCompletedPct}% (was{" "}
                        {claim.previousWorkCompletedPct}%)
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-muted-foreground block">
                        Gross Work & Stored
                      </span>
                      <span className="font-mono font-medium text-foreground">
                        {formatMoney(amounts.grossCompletedAndStored)}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-muted-foreground block">
                        Retention ({claim.retentionPct}%)
                      </span>
                      <span className="font-mono font-medium text-amber-600">
                        -{formatMoney(amounts.retentionHeld)}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-muted-foreground block">
                        Less Prev Net Paid
                      </span>
                      <span className="font-mono font-medium text-muted-foreground">
                        -{formatMoney(amounts.previousNetPaid)}
                      </span>
                    </div>

                    <div className="border-l pl-2">
                      <span className="text-[10px] font-semibold text-primary block">
                        Certified Payable
                      </span>
                      <span className="font-mono font-bold text-foreground">
                        {formatMoney(amounts.currentCertifiedPayable)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
