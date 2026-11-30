import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Calendar,
  Clock,
  Users,
  Sun,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Plus,
  Package,
  Wrench,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  FileCheck,
  TrendingUp,
  AlertCircle,
  Check,
  RotateCcw,
  Download,
  Search,
  DollarSign,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import type { DbContractorProject } from "@/types/database";
import type { ProjectSiteLog, MaterialUsageRecord } from "@/types/workspace";
import type { ShoppingItemWithActual } from "@/lib/project-intelligence";
import {
  fetchProjectSiteLogs,
  createProjectSiteLog,
  updateProjectSiteLogStatus,
} from "@/lib/workspace/workspace-service";
import { Button } from "@/components/ui/shadcn/button";
import { Input } from "@/components/ui/shadcn/input";
import { Label } from "@/components/ui/shadcn/label";
import { Textarea } from "@/components/ui/shadcn/textarea";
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
import { findCountryDefaults } from "@/lib/settings/countries";
import { track } from "@/lib/analytics";

interface Props {
  project: DbContractorProject;
  shoppingItems?: ShoppingItemWithActual[];
  formatMoney?: (value: number) => string;
}

export const ProjectSiteLogsTab: React.FC<Props> = ({
  project,
  shoppingItems = [],
  formatMoney: passedFormatMoney,
}) => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { can, currentRole, activeWorkspace } = useWorkspace();
  const { toast } = useToast();

  const projectCountryCode =
    typeof project.location === "object" && project.location?.country_code
      ? String(project.location.country_code).trim().toUpperCase()
      : undefined;

  const currencySymbol =
    project.currency ||
    (projectCountryCode
      ? findCountryDefaults(projectCountryCode)?.currencyCode
      : undefined) ||
    "USD";
  const formatMoney = useMemo(() => {
    if (passedFormatMoney) return passedFormatMoney;
    return (val: number) =>
      `${currencySymbol} ${val.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  }, [passedFormatMoney, currencySymbol]);

  const [logs, setLogs] = useState<ProjectSiteLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeSubView, setActiveSubView] = useState<"logs" | "reconciliation">(
    "logs",
  );

  // Filtering & search states for logs
  const [searchQuery, setSearchQuery] = useState("");
  const [filterShift, setFilterShift] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  // Temperature unit selector (°C vs °F)
  const [tempUnit, setTempUnit] = useState<"C" | "F">(() => {
    const code = String(project.location?.country_code || "").toUpperCase();
    return ["US", "BS", "KY", "LR"].includes(code) ? "F" : "C";
  });

  // Local storage draft key for field resilience
  const draftKey = `frelux_sitelog_draft_${project.id}`;

  // New log form state
  const [logDate, setLogDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [shift, setShift] = useState<"day" | "night" | "weekend">("day");
  const [weatherCondition, setWeatherCondition] = useState("Clear / Sunny");
  const [tempInput, setTempInput] = useState<string>(
    tempUnit === "F" ? "82" : "28",
  );
  const [workersCount, setWorkersCount] = useState<number>(6);
  const [workPerformed, setWorkPerformed] = useState("");
  const [equipmentOnSite, setEquipmentOnSite] = useState("");
  const [safetyIncidents, setSafetyIncidents] = useState("");
  const [delaysIssues, setDelaysIssues] = useState("");
  const [materials, setMaterials] = useState<MaterialUsageRecord[]>([]);

  // Restores local draft on mount if available
  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.workPerformed || parsed.materials?.length) {
          if (parsed.logDate) setLogDate(parsed.logDate);
          if (parsed.shift) setShift(parsed.shift);
          if (parsed.weatherCondition)
            setWeatherCondition(parsed.weatherCondition);
          if (parsed.tempInput) setTempInput(parsed.tempInput);
          if (parsed.workersCount) setWorkersCount(parsed.workersCount);
          if (parsed.workPerformed) setWorkPerformed(parsed.workPerformed);
          if (parsed.equipmentOnSite)
            setEquipmentOnSite(parsed.equipmentOnSite);
          if (parsed.safetyIncidents)
            setSafetyIncidents(parsed.safetyIncidents);
          if (parsed.delaysIssues) setDelaysIssues(parsed.delaysIssues);
          if (Array.isArray(parsed.materials)) setMaterials(parsed.materials);
          setHasRestoredDraft(true);
        }
      }
    } catch {
      // ignore draft parse error
    }
  }, [draftKey]);

  // Persists local draft when user edits form
  useEffect(() => {
    if (!showCreate) return;
    try {
      const payload = {
        logDate,
        shift,
        weatherCondition,
        tempInput,
        workersCount,
        workPerformed,
        equipmentOnSite,
        safetyIncidents,
        delaysIssues,
        materials,
      };
      localStorage.setItem(draftKey, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }, [
    showCreate,
    draftKey,
    logDate,
    shift,
    weatherCondition,
    tempInput,
    workersCount,
    workPerformed,
    equipmentOnSite,
    safetyIncidents,
    delaysIssues,
    materials,
  ]);

  const clearDraft = useCallback(() => {
    try {
      localStorage.removeItem(draftKey);
      setHasRestoredDraft(false);
    } catch {
      // ignore
    }
  }, [draftKey]);

  // Temporary row for adding materials
  const [tempMatName, setTempMatName] = useState("");
  const [tempMatQty, setTempMatQty] = useState<number>(0);
  const [tempMatUnit, setTempMatUnit] = useState("bags");
  const [tempMatPurpose, setTempMatNotes] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    const { data, error } = await fetchProjectSiteLogs(project.id);
    if (error) {
      toast({
        title: "Could not load site logs",
        message: error,
        variant: "error",
      });
    } else {
      setLogs(data);
    }
    setLoading(false);
  }, [project.id, toast]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleAddMaterialRow = () => {
    if (!tempMatName.trim() || tempMatQty <= 0) {
      toast({
        title: "Material name and quantity required",
        variant: "error",
      });
      return;
    }
    setMaterials((prev) => [
      ...prev,
      {
        material_name: tempMatName.trim(),
        quantity: tempMatQty,
        unit: tempMatUnit.trim(),
        purpose: tempMatPurpose.trim() || undefined,
      },
    ]);
    setTempMatName("");
    setTempMatQty(0);
    setTempMatNotes("");
  };

  const handleRemoveMaterialRow = (idx: number) => {
    setMaterials((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSelectBoqMaterial = (item: ShoppingItemWithActual) => {
    setTempMatName(item.name);
    setTempMatUnit(item.unit || "units");
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workPerformed.trim()) {
      toast({
        title: "Work performed description is required",
        variant: "error",
      });
      return;
    }

    setSubmitting(true);
    try {
      let tempCelsius: number | null = null;
      if (tempInput) {
        const num = parseFloat(tempInput);
        if (!isNaN(num)) {
          tempCelsius =
            tempUnit === "F"
              ? Math.round((((num - 32) * 5) / 9) * 10) / 10
              : num;
        }
      }

      const payload: Parameters<typeof createProjectSiteLog>[0] = {
        project_id: project.id,
        workspace_id: activeWorkspace?.id || null,
        created_by: user?.id || "",
        log_date: logDate,
        shift,
        weather_condition: weatherCondition,
        temperature_celsius: tempCelsius,
        workers_count: workersCount,
        work_performed: workPerformed.trim(),
        equipment_on_site: equipmentOnSite.trim() || null,
        material_usage: materials.length > 0 ? materials : [],
        safety_incidents: safetyIncidents.trim() || null,
        delays_issues: delaysIssues.trim() || null,
        attachments: [],
        status: "submitted",
      };

      const { data, error } = await createProjectSiteLog(payload);

      if (error) {
        toast({
          title: "Failed to record site log",
          message: error,
          variant: "error",
        });
      } else {
        toast({
          title: "Daily Site Log Recorded",
          message: `Logged ${logDate} (${shift} shift) with ${materials.length} material lines`,
          variant: "success",
        });
        track("jobsite_log_created", {
          projectId: project.id,
          shift,
          workersCount,
          materialsCount: materials.length,
        });
        clearDraft();
        setShowCreate(false);
        setWorkPerformed("");
        setEquipmentOnSite("");
        setSafetyIncidents("");
        setDelaysIssues("");
        setMaterials([]);
        if (data) {
          setLogs((prev) => [data, ...prev]);
        } else {
          loadLogs();
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (
    logId: string,
    status: "approved" | "rejected",
  ) => {
    const { error } = await updateProjectSiteLogStatus(logId, status);
    if (error) {
      toast({
        title: "Status update failed",
        message: error,
        variant: "error",
      });
    } else {
      toast({
        title: `Site log ${status}`,
        variant: "success",
      });
      setLogs((prev) =>
        prev.map((l) => (l.id === logId ? { ...l, status } : l)),
      );
    }
  };

  const formatTemperature = (celsius: number | null | undefined) => {
    if (celsius === null || celsius === undefined) return null;
    if (tempUnit === "F") {
      const f = Math.round((celsius * 1.8 + 32) * 10) / 10;
      return `${f}°F`;
    }
    return `${celsius}°C`;
  };

  // Material consumption reconciliation vs BOQ estimated quantities + Financial Impact
  const materialReconciliation = useMemo(() => {
    const consumedMap = new Map<
      string,
      { totalQty: number; unit: string; logsCount: number }
    >();

    logs.forEach((log) => {
      if (Array.isArray(log.material_usage)) {
        log.material_usage.forEach((mat) => {
          if (!mat || !mat.material_name) return;
          const key = mat.material_name.toLowerCase().trim();
          const existing = consumedMap.get(key) || {
            totalQty: 0,
            unit: mat.unit || "",
            logsCount: 0,
          };
          existing.totalQty += Number(mat.quantity) || 0;
          existing.logsCount += 1;
          consumedMap.set(key, existing);
        });
      }
    });

    let totalEstimatedFinancial = 0;
    let totalConsumedFinancial = 0;

    const rows = shoppingItems.map((item) => {
      const itemKey = item.name.toLowerCase().trim();

      let matchedQty = 0;
      let matchedLogsCount = 0;

      consumedMap.forEach((val, logKey) => {
        if (
          logKey === itemKey ||
          itemKey.includes(logKey) ||
          logKey.includes(itemKey)
        ) {
          matchedQty += val.totalQty;
          matchedLogsCount += val.logsCount;
        }
      });

      const estimatedQty = Number(item.quantity) || 0;
      const varianceQty = matchedQty - estimatedQty;
      const utilizationPct =
        estimatedQty > 0 ? (matchedQty / estimatedQty) * 100 : 0;

      let status: "normal" | "near_limit" | "over_budget" = "normal";
      if (matchedQty > estimatedQty && estimatedQty > 0) {
        status = "over_budget";
      } else if (utilizationPct >= 90) {
        status = "near_limit";
      }

      const unitRate =
        Number(item.actual_price) || Number(item.estimated_price) || 0;
      const estimatedCost = estimatedQty * unitRate;
      const consumedCost = matchedQty * unitRate;
      const costVariance = consumedCost - estimatedCost;

      totalEstimatedFinancial += estimatedCost;
      totalConsumedFinancial += consumedCost;

      return {
        id: item.id,
        name: item.name,
        category: item.category,
        unit: item.unit || "unit",
        estimatedQty,
        consumedQty: matchedQty,
        varianceQty,
        utilizationPct,
        status,
        logsCount: matchedLogsCount,
        unitRate,
        estimatedCost,
        consumedCost,
        costVariance,
      };
    });

    const overBudgetCount = rows.filter(
      (r) => r.status === "over_budget",
    ).length;
    const nearLimitCount = rows.filter((r) => r.status === "near_limit").length;
    const netFinancialVariance =
      totalConsumedFinancial - totalEstimatedFinancial;

    return {
      rows,
      overBudgetCount,
      nearLimitCount,
      totalTrackedItems: rows.length,
      totalEstimatedFinancial,
      totalConsumedFinancial,
      netFinancialVariance,
    };
  }, [logs, shoppingItems]);

  // Filtered logs
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (filterShift !== "all" && log.shift !== filterShift) return false;
      if (filterStatus !== "all" && log.status !== filterStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matMatch =
          Array.isArray(log.material_usage) &&
          log.material_usage.some((m) =>
            m.material_name.toLowerCase().includes(q),
          );
        return (
          log.work_performed.toLowerCase().includes(q) ||
          (log.equipment_on_site || "").toLowerCase().includes(q) ||
          (log.safety_incidents || "").toLowerCase().includes(q) ||
          (log.delays_issues || "").toLowerCase().includes(q) ||
          (log.weather_condition || "").toLowerCase().includes(q) ||
          matMatch
        );
      }
      return true;
    });
  }, [logs, filterShift, filterStatus, searchQuery]);

  // Export site logs to CSV
  const handleExportLogsCsv = () => {
    const headers = [
      "Log Date",
      "Shift",
      "Status",
      "Workers Count",
      "Weather",
      "Temperature (°C)",
      "Work Performed",
      "Materials Consumed",
      "Equipment On Site",
      "Safety Incidents",
      "Delays Issues",
    ];

    const rows = logs.map((l) => {
      const mats = Array.isArray(l.material_usage)
        ? l.material_usage
            .map((m) => `${m.quantity} ${m.unit} ${m.material_name}`)
            .join("; ")
        : "";
      return [
        `"${l.log_date}"`,
        `"${l.shift}"`,
        `"${l.status.toUpperCase()}"`,
        l.workers_count,
        `"${(l.weather_condition || "").replace(/"/g, '""')}"`,
        l.temperature_celsius ?? "",
        `"${l.work_performed.replace(/"/g, '""')}"`,
        `"${mats.replace(/"/g, '""')}"`,
        `"${(l.equipment_on_site || "").replace(/"/g, '""')}"`,
        `"${(l.safety_incidents || "").replace(/"/g, '""')}"`,
        `"${(l.delays_issues || "").replace(/"/g, '""')}"`,
      ].join(",");
    });

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `site_logs_${project.id}_${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: "Site logs exported to CSV", variant: "success" });
  };

  // Export reconciliation to CSV
  const handleExportReconciliationCsv = () => {
    const headers = [
      "Material Name",
      "Category",
      "Unit",
      "BOQ Estimated Qty",
      "Site Consumed Qty",
      "Variance Qty",
      "Utilization (%)",
      `Unit Rate (${currencySymbol})`,
      `Estimated Cost (${currencySymbol})`,
      `Consumed Cost (${currencySymbol})`,
      `Cost Variance (${currencySymbol})`,
      "Status",
    ];

    const rows = materialReconciliation.rows.map((r) =>
      [
        `"${r.name.replace(/"/g, '""')}"`,
        `"${r.category.replace(/"/g, '""')}"`,
        `"${r.unit}"`,
        r.estimatedQty,
        r.consumedQty,
        r.varianceQty,
        r.utilizationPct.toFixed(1) + "%",
        r.unitRate.toFixed(2),
        r.estimatedCost.toFixed(2),
        r.consumedCost.toFixed(2),
        r.costVariance.toFixed(2),
        `"${r.status.toUpperCase()}"`,
      ].join(","),
    );

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `material_reconciliation_${project.id}_${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: "Reconciliation exported to CSV", variant: "success" });
    track("jobsite_reconciliation_exported", {
      projectId: project.id,
      currency: currencySymbol,
      rowsCount: materialReconciliation.rows.length,
    });
  };

  const canCreate =
    can("canSubmitSiteLogs") ||
    ["owner", "project_manager", "contractor", "foreman"].includes(
      currentRole || "",
    );
  const canApprove =
    can("canManageMembers") ||
    ["owner", "project_manager"].includes(currentRole || "");

  return (
    <div className="space-y-6">
      {/* Overview & Sub-Navigation */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border bg-card/60">
        <div>
          <h3 className="text-lg font-bold flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" /> Daily Jobsite Logs &
            Material Reconciliation
          </h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            Shift-by-shift field progress, workforce attendance, and real-time
            material usage tracking against estimated BOQ quantities.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Temperature unit toggle */}
          <div className="flex items-center rounded-lg border bg-muted/40 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTempUnit("C")}
              className={`px-2 py-1 rounded font-medium transition-colors ${
                tempUnit === "C"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              °C
            </button>
            <button
              type="button"
              onClick={() => setTempUnit("F")}
              className={`px-2 py-1 rounded font-medium transition-colors ${
                tempUnit === "F"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              °F
            </button>
          </div>

          {activeSubView === "logs" && logs.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportLogsCsv}
              className="flex items-center gap-1.5 text-xs"
              title="Export all shift logs to CSV"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
          )}

          {activeSubView === "reconciliation" && shoppingItems.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportReconciliationCsv}
              className="flex items-center gap-1.5 text-xs"
              title="Export reconciliation to CSV"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
          )}

          {canCreate && !showCreate && (
            <Button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" /> {t("New Shift Log")}
            </Button>
          )}
        </div>
      </div>

      {/* Sub-view Navigation Tabs */}
      <div className="flex border-b border-border/80 gap-2 pb-px overflow-x-auto text-sm">
        <button
          onClick={() => setActiveSubView("logs")}
          className={`px-4 py-2 font-medium border-b-2 whitespace-nowrap transition-colors flex items-center gap-2 ${
            activeSubView === "logs"
              ? "border-primary text-primary font-semibold"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Clock className="h-4 w-4" />
          <span>{t("Shift Site Logs")}</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-muted font-mono">
            {logs.length}
          </span>
        </button>
        <button
          onClick={() => setActiveSubView("reconciliation")}
          className={`px-4 py-2 font-medium border-b-2 whitespace-nowrap transition-colors flex items-center gap-2 ${
            activeSubView === "reconciliation"
              ? "border-primary text-primary font-semibold"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <TrendingUp className="h-4 w-4" />
          <span>{t("Material Consumption vs BOQ")}</span>
          {materialReconciliation.overBudgetCount > 0 ? (
            <span className="text-xs px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 font-bold border border-rose-500/20">
              {materialReconciliation.overBudgetCount} Overrun
            </span>
          ) : (
            <span className="text-xs px-2 py-0.5 rounded-full bg-muted font-mono">
              {shoppingItems.length} Items
            </span>
          )}
        </button>
      </div>

      {/* MATERIAL RECONCILIATION SUBVIEW */}
      {activeSubView === "reconciliation" && (
        <div className="space-y-6">
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border bg-card space-y-1">
              <span className="text-xs text-muted-foreground block">
                BOQ Materials Tracked
              </span>
              <span className="text-2xl font-bold text-foreground">
                {materialReconciliation.totalTrackedItems}
              </span>
              <span className="text-xs text-muted-foreground block">
                Quantities derived from project Bill of Quantities
              </span>
            </div>

            <div className="p-4 rounded-xl border bg-card space-y-1">
              <span className="text-xs text-muted-foreground block">
                Consumption Overruns
              </span>
              <div className="flex items-center gap-2">
                <span
                  className={`text-2xl font-bold ${materialReconciliation.overBudgetCount > 0 ? "text-rose-600" : "text-emerald-600"}`}
                >
                  {materialReconciliation.overBudgetCount}
                </span>
                <span className="text-xs text-muted-foreground">
                  items exceeding estimate
                </span>
              </div>
              <span className="text-xs text-muted-foreground block">
                Flagged for quantity surveyor audit
              </span>
            </div>

            <div className="p-4 rounded-xl border bg-card space-y-1">
              <span className="text-xs text-muted-foreground block">
                Nearing Threshold (90-100%)
              </span>
              <span className="text-2xl font-bold text-amber-600">
                {materialReconciliation.nearLimitCount}
              </span>
              <span className="text-xs text-muted-foreground block">
                Close to exhausting allocated BOQ quota
              </span>
            </div>

            <div className="p-4 rounded-xl border bg-card space-y-1">
              <span className="text-xs text-muted-foreground block">
                Financial Variance Impact
              </span>
              <div className="flex items-center gap-1.5">
                <DollarSign
                  className={`h-4 w-4 ${materialReconciliation.netFinancialVariance > 0 ? "text-rose-600" : "text-emerald-600"}`}
                />
                <span
                  className={`text-xl font-bold font-mono ${materialReconciliation.netFinancialVariance > 0 ? "text-rose-600" : "text-foreground"}`}
                >
                  {materialReconciliation.netFinancialVariance > 0 ? "+" : ""}
                  {formatMoney(materialReconciliation.netFinancialVariance)}
                </span>
              </div>
              <span className="text-xs text-muted-foreground block">
                {materialReconciliation.netFinancialVariance > 0
                  ? "Estimated cost overrun to date"
                  : "Within planned BOQ material budget"}
              </span>
            </div>
          </div>

          {/* Reconciliation Table */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="p-4 border-b bg-muted/30 flex items-center justify-between">
              <div>
                <h4 className="font-semibold text-sm">
                  Material Consumption Ledger & Cost Impact
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Comparison between estimated BOQ bill quantities and actual
                  site log consumption.
                </p>
              </div>
              <span className="text-xs text-muted-foreground font-mono">
                {logs.length} Site Logs Processed
              </span>
            </div>

            {materialReconciliation.rows.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm">
                No BOQ items found for this project. Add materials in the
                Shopping/Takeoff tab to reconcile against site logs.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b bg-muted/20 text-muted-foreground text-left">
                      <th className="p-3">Material & Category</th>
                      <th className="p-3 text-right">BOQ Estimate</th>
                      <th className="p-3 text-right">Site Consumed</th>
                      <th className="p-3 text-right">Variance</th>
                      <th className="p-3 text-center">Utilization</th>
                      <th className="p-3 text-right">Financial Impact</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {materialReconciliation.rows.map((row) => (
                      <tr
                        key={row.id}
                        className="hover:bg-muted/10 transition-colors"
                      >
                        <td className="p-3">
                          <span className="font-medium text-foreground block">
                            {row.name}
                          </span>
                          <span className="text-[11px] text-muted-foreground capitalize">
                            {row.category}{" "}
                            {row.logsCount > 0 &&
                              `· ${row.logsCount} shift logs`}
                          </span>
                        </td>
                        <td className="p-3 text-right font-medium">
                          {row.estimatedQty.toLocaleString()} {row.unit}
                        </td>
                        <td className="p-3 text-right font-bold text-foreground">
                          {row.consumedQty.toLocaleString()} {row.unit}
                        </td>
                        <td
                          className={`p-3 text-right font-semibold ${row.varianceQty > 0 ? "text-rose-600" : "text-emerald-600"}`}
                        >
                          {row.varianceQty > 0
                            ? `+${row.varianceQty.toLocaleString()}`
                            : row.varianceQty.toLocaleString()}{" "}
                          {row.unit}
                        </td>
                        <td className="p-3 text-center">
                          <div className="w-24 mx-auto space-y-1">
                            <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                              <div
                                className={`h-full ${
                                  row.status === "over_budget"
                                    ? "bg-rose-500"
                                    : row.status === "near_limit"
                                      ? "bg-amber-500"
                                      : "bg-emerald-500"
                                }`}
                                style={{
                                  width: `${Math.min(100, row.utilizationPct)}%`,
                                }}
                              />
                            </div>
                            <span className="text-[10px] text-muted-foreground font-mono">
                              {row.utilizationPct.toFixed(1)}%
                            </span>
                          </div>
                        </td>
                        <td className="p-3 text-right font-mono">
                          {row.unitRate > 0 ? (
                            <span
                              className={
                                row.costVariance > 0
                                  ? "text-rose-600 font-semibold"
                                  : "text-muted-foreground"
                              }
                            >
                              {row.costVariance > 0 ? "+" : ""}
                              {formatMoney(row.costVariance)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="p-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                              row.status === "over_budget"
                                ? "bg-rose-500/10 text-rose-600 border-rose-500/20"
                                : row.status === "near_limit"
                                  ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                                  : "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                            }`}
                          >
                            {row.status === "over_budget" && (
                              <AlertTriangle className="h-3 w-3" />
                            )}
                            {row.status === "near_limit" && (
                              <AlertCircle className="h-3 w-3" />
                            )}
                            {row.status === "normal" && (
                              <Check className="h-3 w-3" />
                            )}
                            {row.status === "over_budget"
                              ? "Over Estimate"
                              : row.status === "near_limit"
                                ? "Near Quota"
                                : "Within Budget"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SHIFT SITE LOGS SUBVIEW */}
      {activeSubView === "logs" && (
        <div className="space-y-6">
          {/* Create Log Form */}
          {showCreate && (
            <form
              onSubmit={handleCreateSubmit}
              className="p-6 rounded-xl border bg-card space-y-5"
            >
              <div className="flex items-center justify-between border-b pb-3">
                <div className="flex items-center gap-2">
                  <h4 className="font-semibold text-base flex items-center gap-2">
                    <FileCheck className="h-5 w-5 text-primary" />{" "}
                    {t("Record Daily Site Shift Log")}
                  </h4>
                  {hasRestoredDraft && (
                    <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full border border-primary/20">
                      Draft Restored
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={clearDraft}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw className="h-3 w-3 mr-1" /> Reset Form
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowCreate(false)}
                  >
                    {t("Cancel")}
                  </Button>
                </div>
              </div>

              {/* Form Row 1: Date, Shift, Weather, Workers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <Label className="text-xs">{t("Date")}</Label>
                  <Input
                    type="date"
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    required
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">{t("Shift")}</Label>
                  <Select
                    value={shift}
                    onValueChange={(val: "day" | "night" | "weekend") =>
                      setShift(val)
                    }
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="day">{t("Day Shift")}</SelectItem>
                      <SelectItem value="night">{t("Night Shift")}</SelectItem>
                      <SelectItem value="weekend">
                        {t("Weekend Shift")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs flex items-center justify-between">
                    <span>{t("Weather Condition")}</span>
                    <span className="text-muted-foreground text-[10px]">
                      ({tempUnit === "F" ? "°F" : "°C"})
                    </span>
                  </Label>
                  <div className="flex gap-2 mt-1">
                    <Input
                      value={weatherCondition}
                      onChange={(e) => setWeatherCondition(e.target.value)}
                      placeholder="e.g. Sunny"
                      className="flex-1"
                    />
                    <Input
                      value={tempInput}
                      onChange={(e) => setTempInput(e.target.value)}
                      placeholder={tempUnit === "F" ? "82°F" : "28°C"}
                      className="w-16 font-mono text-center"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs">{t("Site Workers Count")}</Label>
                  <NumericInput
                    value={workersCount}
                    onValueChange={(val: number) => setWorkersCount(val || 0)}
                    min={0}
                    className="mt-1"
                  />
                </div>
              </div>

              {/* Work Performed */}
              <div>
                <Label className="text-xs">{t("Work Performed Today")} *</Label>
                <Textarea
                  value={workPerformed}
                  onChange={(e) => setWorkPerformed(e.target.value)}
                  placeholder="e.g. Completed second floor slab rebar placement, cast concrete beams 1-6, installed electrical PVC conduits in blockwork..."
                  rows={3}
                  className="mt-1"
                  required
                />
              </div>

              {/* Materials Consumed on Site */}
              <div className="space-y-3 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-xs font-semibold flex items-center gap-1.5">
                      <Package className="h-4 w-4 text-primary" />{" "}
                      {t("Material Consumption (Reconciled with BOQ)")}
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Track bags, rods, and litres consumed today.
                    </p>
                  </div>
                </div>

                {/* Quick-pick from BOQ */}
                {shoppingItems.length > 0 && (
                  <div className="space-y-1.5 bg-muted/30 p-2.5 rounded-lg border">
                    <span className="text-[11px] text-muted-foreground block font-medium">
                      Quick-Pick from Project BOQ Items:
                    </span>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {shoppingItems.slice(0, 12).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectBoqMaterial(item)}
                          className="text-[11px] px-2 py-0.5 rounded-md border bg-card hover:bg-primary/10 hover:border-primary/40 transition-colors text-left"
                        >
                          {item.name}{" "}
                          <span className="text-muted-foreground font-mono">
                            ({item.unit})
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Material Input Row */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-muted/20 p-3 rounded-lg border">
                  <div className="sm:col-span-5">
                    <Input
                      placeholder={t(
                        "Material name (e.g. Dangote Cement 50kg)",
                      )}
                      value={tempMatName}
                      onChange={(e) => setTempMatName(e.target.value)}
                      className="text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <NumericInput
                      placeholder={t("Qty")}
                      value={tempMatQty}
                      onValueChange={(val: number) => setTempMatQty(val || 0)}
                      min={0}
                      className="text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      placeholder={t("Unit (bags/tons)")}
                      value={tempMatUnit}
                      onChange={(e) => setTempMatUnit(e.target.value)}
                      className="text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      placeholder={t("Notes / Supplier")}
                      value={tempMatPurpose}
                      onChange={(e) => setTempMatNotes(e.target.value)}
                      className="text-xs"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleAddMaterialRow}
                      className="w-full text-xs h-9 px-2"
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>
                </div>

                {/* Added Materials List */}
                {materials.length > 0 && (
                  <div className="divide-y rounded-lg border bg-card/60 overflow-hidden text-xs">
                    {materials.map((m, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2.5 hover:bg-muted/30"
                      >
                        <div className="flex items-center gap-2">
                          <Package className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="font-semibold text-foreground">
                            {m.material_name}
                          </span>
                          <span className="text-muted-foreground">
                            — {m.quantity} {m.unit}
                          </span>
                          {m.purpose && (
                            <span className="text-muted-foreground italic">
                              ({m.purpose})
                            </span>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveMaterialRow(idx)}
                          className="h-6 w-6 p-0 text-muted-foreground hover:text-rose-500"
                        >
                          ✕
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Equipment, Safety & Delays */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t">
                <div>
                  <Label className="text-xs flex items-center gap-1">
                    <Wrench className="h-3.5 w-3.5 text-muted-foreground" />{" "}
                    {t("Equipment on Site")}
                  </Label>
                  <Input
                    value={equipmentOnSite}
                    onChange={(e) => setEquipmentOnSite(e.target.value)}
                    placeholder="e.g. 1 Concrete mixer, 2 vibrators"
                    className="mt-1 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs flex items-center gap-1">
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />{" "}
                    {t("Safety Incidents / Toolbox Talk")}
                  </Label>
                  <Input
                    value={safetyIncidents}
                    onChange={(e) => setSafetyIncidents(e.target.value)}
                    placeholder="e.g. Zero incidents, PPE check passed"
                    className="mt-1 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />{" "}
                    {t("Delays / Blocking Issues")}
                  </Label>
                  <Input
                    value={delaysIssues}
                    onChange={(e) => setDelaysIssues(e.target.value)}
                    placeholder="e.g. Rain halted exterior screeding for 2 hrs"
                    className="mt-1 text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowCreate(false)}
                >
                  {t("Cancel")}
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting
                    ? t("Submitting...")
                    : t("Save & Submit Daily Log")}
                </Button>
              </div>
            </form>
          )}

          {/* Filtering and search bar */}
          <div className="p-4 rounded-xl border bg-card/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-foreground">Shift:</span>
              {["all", "day", "night", "weekend"].map((s) => (
                <button
                  key={s}
                  onClick={() => setFilterShift(s)}
                  className={`px-2.5 py-1 rounded-md transition-colors capitalize ${
                    filterShift === s
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {s}
                </button>
              ))}

              <span className="font-semibold text-foreground ml-2">
                Status:
              </span>
              {["all", "submitted", "approved", "rejected"].map((st) => (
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

            <div className="relative w-full sm:w-60">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search logs & materials..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>

          {/* Logs List */}
          {loading ? (
            <div className="p-8 text-center text-muted-foreground text-sm">
              Loading site logs...
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="p-12 text-center rounded-xl border border-dashed bg-card/40 space-y-3">
              <Calendar className="h-10 w-10 text-muted-foreground/40 mx-auto" />
              <h4 className="font-semibold text-base">
                {logs.length === 0
                  ? "No Daily Site Logs Yet"
                  : "No Matching Shift Logs"}
              </h4>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                {logs.length === 0
                  ? "Record daily shifts, worker headcounts, and material deliveries to keep an auditable ledger and stop jobsite leakage."
                  : "Try clearing search filters or logging a new shift report."}
              </p>
              {canCreate && !showCreate && (
                <Button onClick={() => setShowCreate(true)} size="sm">
                  <Plus className="h-4 w-4 mr-1.5" /> Record Shift Log
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredLogs.map((log) => {
                const isExpanded = expandedId === log.id;
                const materialsCount = Array.isArray(log.material_usage)
                  ? log.material_usage.length
                  : 0;

                return (
                  <div
                    key={log.id}
                    className="rounded-xl border bg-card overflow-hidden hover:shadow-sm transition-shadow"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setExpandedId(isExpanded ? null : log.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setExpandedId(isExpanded ? null : log.id);
                        }
                      }}
                      className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 cursor-pointer select-none bg-card hover:bg-muted/20"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-xs uppercase shrink-0">
                          {log.shift}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-foreground">
                              {new Date(log.log_date).toLocaleDateString(
                                undefined,
                                {
                                  weekday: "short",
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                },
                              )}
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                                log.status === "approved"
                                  ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                  : log.status === "rejected"
                                    ? "bg-rose-500/10 text-rose-600 border-rose-500/20"
                                    : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                              }`}
                            >
                              {log.status.toUpperCase()}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3" /> {log.workers_count}{" "}
                              workers
                            </span>
                            {(log.weather_condition ||
                              log.temperature_celsius !== null) && (
                              <span className="flex items-center gap-1">
                                <Sun className="h-3 w-3" />{" "}
                                {log.weather_condition}
                                {log.temperature_celsius !== null &&
                                  ` (${formatTemperature(log.temperature_celsius)})`}
                              </span>
                            )}
                            {materialsCount > 0 && (
                              <span className="flex items-center gap-1">
                                <Package className="h-3 w-3" /> {materialsCount}{" "}
                                materials
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                        {canApprove && log.status === "submitted" && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-1"
                          >
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs text-emerald-600 border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                              onClick={() =>
                                handleStatusChange(log.id, "approved")
                              }
                            >
                              <CheckCircle className="h-3.5 w-3.5 mr-1" />{" "}
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs text-rose-600 border-rose-500/30 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                              onClick={() =>
                                handleStatusChange(log.id, "rejected")
                              }
                            >
                              <XCircle className="h-3.5 w-3.5 mr-1" /> Reject
                            </Button>
                          </div>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-muted-foreground"
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>

                    {/* Expanded details */}
                    {isExpanded && (
                      <div className="p-4 border-t bg-muted/10 space-y-4 text-xs">
                        <div>
                          <span className="font-semibold text-foreground block mb-1">
                            {t("Work Performed")}:
                          </span>
                          <p className="text-muted-foreground whitespace-pre-wrap leading-relaxed">
                            {log.work_performed}
                          </p>
                        </div>

                        {materialsCount > 0 && (
                          <div>
                            <span className="font-semibold text-foreground block mb-1">
                              {t("Material Consumed")}:
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                              {log.material_usage?.map((m, idx) => (
                                <div
                                  key={idx}
                                  className="p-2.5 rounded-lg border bg-card flex flex-col justify-between"
                                >
                                  <div className="font-semibold text-foreground">
                                    {m.material_name}
                                  </div>
                                  <div className="text-primary font-mono text-[11px] mt-1">
                                    {m.quantity} {m.unit}
                                  </div>
                                  {m.purpose && (
                                    <div className="text-muted-foreground text-[10px] mt-0.5 italic">
                                      {m.purpose}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t">
                          {log.equipment_on_site && (
                            <div>
                              <span className="font-semibold text-muted-foreground block">
                                {t("Equipment")}:
                              </span>
                              <span className="text-foreground">
                                {log.equipment_on_site}
                              </span>
                            </div>
                          )}
                          {log.safety_incidents && (
                            <div>
                              <span className="font-semibold text-muted-foreground block">
                                {t("Safety / Toolbox")}:
                              </span>
                              <span className="text-foreground">
                                {log.safety_incidents}
                              </span>
                            </div>
                          )}
                          {log.delays_issues && (
                            <div>
                              <span className="font-semibold text-muted-foreground block">
                                {t("Delays / Incidents")}:
                              </span>
                              <span className="text-foreground">
                                {log.delays_issues}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
