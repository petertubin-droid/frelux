import React, { useState } from "react";
import {
  FileText,
  Plus,
  CheckCircle2,
  Briefcase,
  Trash2,
  Lock,
  ShieldCheck,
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
import { useToast } from "@/components/ui/Toast";
import { useLanguage } from "@/lib/i18n";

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
  retentionPct: number; // e.g. 5 or 10
  status: "draft" | "submitted" | "certified" | "paid";
  periodEnding: string;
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
  projectId: _projectId,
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

  // Form State
  const nextClaimNumber = `PC-${String(claims.length + 1).padStart(3, "0")}`;
  const [claimNumber, setClaimNumber] = useState(nextClaimNumber);
  const [subcontractorName, setSubcontractorName] = useState("");
  const [tradePackage, setTradePackage] = useState(
    "Structural Concrete & Rebar",
  );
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
      message: `${newClaim.claimNumber} logged for certification under AIA G702/G703 format`,
      variant: "success",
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

  // Aggregated Totals
  const totalSubcontractValue = claims.reduce(
    (s, c) => s + c.adjustedContractSum,
    0,
  );

  const calculateClaimAmounts = (claim: SubcontractorProgressClaim) => {
    const workCompletedVal =
      claim.adjustedContractSum * (claim.currentWorkCompletedPct / 100);
    const grossCompletedAndStored =
      workCompletedVal + claim.materialsStoredOnSite;
    const retentionHeld = grossCompletedAndStored * (claim.retentionPct / 100);
    const netPayableToDate = grossCompletedAndStored - retentionHeld;
    const previousNetPaid =
      claim.adjustedContractSum *
      (claim.previousWorkCompletedPct / 100) *
      (1 - claim.retentionPct / 100);
    const currentCertifiedPayable = Math.max(
      0,
      netPayableToDate - previousNetPaid,
    );

    return {
      grossCompletedAndStored,
      retentionHeld,
      netPayableToDate,
      previousNetPaid,
      currentCertifiedPayable,
    };
  };

  const totalCertifiedPayable = claims
    .filter((c) => c.status === "certified" || c.status === "paid")
    .reduce((s, c) => s + calculateClaimAmounts(c).currentCertifiedPayable, 0);

  const totalRetentionHeld = claims
    .filter((c) => c.status === "certified" || c.status === "paid")
    .reduce((s, c) => s + calculateClaimAmounts(c).retentionHeld, 0);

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
            Certified payable under AIA G702 / G703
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
            Automated percentage-of-completion billing, stored materials
            valuation, and statutory retention deductions (AIA G702 / G703).
          </p>
        </div>
        <div className="flex items-center gap-2">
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

      {/* Create Progress Claim Form */}
      {showCreate && canEdit && (
        <form
          onSubmit={handleCreateSubmit}
          className="p-5 rounded-xl border bg-card space-y-4"
        >
          <div className="flex items-center justify-between border-b pb-3">
            <h4 className="font-semibold text-sm flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" /> Record Subcontractor
              Payment Application (AIA G702)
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
              <Label htmlFor="claim-original-sum" className="text-xs">
                {t("Original Subcontract Sum")} ({currency}) *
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
                {t("Current Completed to Date %")} *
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

            <div className="sm:col-span-4">
              <Label htmlFor="claim-materials-stored" className="text-xs">
                {t("Materials Stored on Site (Uninstalled)")} ({currency})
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

            <div className="sm:col-span-4">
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

            <div className="sm:col-span-4">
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
              const amounts = calculateClaimAmounts(claim);

              return (
                <div
                  key={claim.id}
                  className="p-4 space-y-3 hover:bg-muted/10 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="px-2 py-0.5 rounded font-mono text-xs font-bold bg-muted text-foreground border">
                        {claim.claimNumber}
                      </span>
                      <span className="font-semibold text-sm text-foreground">
                        {claim.subcontractorName}
                      </span>
                      <span className="text-xs text-muted-foreground font-normal">
                        ({claim.tradePackage})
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

                    <div className="flex items-center gap-2">
                      {canEdit && claim.status === "submitted" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleUpdateStatus(claim.id, "certified")
                          }
                          className="h-7 text-xs text-blue-600 border-blue-500/30 hover:bg-blue-50"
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
                          className="h-7 text-xs text-emerald-600 border-emerald-500/30 hover:bg-emerald-50"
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

                  {/* AIA G702 / G703 Mathematical Calculation Breakdown Grid */}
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
                        Retention Held ({claim.retentionPct}%)
                      </span>
                      <span className="font-mono font-medium text-amber-600">
                        -{formatMoney(amounts.retentionHeld)}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-muted-foreground block">
                        Less Previous Net Paid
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
