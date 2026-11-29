import {
  formatByCode,
  currencySymbolOrCode,
} from "@/lib/international/currency-format";
import { useState, useEffect, useCallback, useMemo } from "react";
import {
  useParams,
  Link,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import {
  TrendingUp,
  ClipboardList,
  FileText,
  Brain,
  CheckCircle2,
  Images,
  Circle,
  Loader2,
  Plus,
  Trash2,
  DollarSign,
  Calculator,
  Crown,
  ClipboardCheck,
  AlertTriangle,
  ExternalLink,
  Globe,
  ShieldCheck,
  FileCheck,
} from "lucide-react";
import { ProjectSiteLogsTab } from "@/components/workspace/ProjectSiteLogsTab";
import { ProjectTeamTab } from "@/components/workspace/ProjectTeamTab";
import { ProjectFinanceTab } from "@/components/workspace/ProjectFinanceTab";
import { ProjectProcurementTab } from "@/components/workspace/ProjectProcurementTab";
import { PackageCheck } from "lucide-react";
import { Calendar, Users } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { useSeo } from "@/lib/seo";
import Container from "@/components/ui/Container";
import PageHeader from "@/components/ui/PageHeader";
import { supabase } from "@/lib/supabase";
import {
  ShoppingItemWithActual,
  fetchProjectCalculations,
  readMarketPin,
  fetchShoppingListWithActual,
  calculateShoppingTotals,
  fetchClientEstimates,
  shareClientEstimate,
  fetchProjectProgressStages,
  fetchStageTemplates,
  initProjectProgress,
  updateProgressStage,
  calculateProgressPercentage,
} from "@/lib/project-intelligence";
import {
  fetchAttachments,
  deleteAttachment,
  uploadProjectAttachment,
  fetchProjectRooms,
} from "@/lib/contractor";
import type { DbProjectAttachment } from "@/types/database";
import type {
  DbContractorProject,
  DbProjectCalculation,
  DbProjectProgressStage,
  DbProjectStageTemplate,
  DbClientEstimate,
  DbProjectRoom,
} from "@/types/database";
import { Button } from "@/components/ui/shadcn/button";
import LocationCard from "@/components/location/LocationCard";
import ProjectAgentPanel from "@/components/project-agent/ProjectAgentPanel";
import {
  locationFromProjectRow,
  saveContractorProjectLocation,
  syncProjectCurrencyFromRegional,
  resolveRegionalContext,
  type FreluxLocation,
} from "@/lib/location-intelligence";
import { dbProjectToConstructionProject } from "@/lib/construction-intelligence/project-adapter";
import {
  buildQuantityTakeoff,
  DISCIPLINE_LABELS,
  type TakeoffDiscipline,
} from "@/lib/construction-intelligence/takeoff";
import {
  evaluateRiskFlags,
  RISK_CODE_LABELS,
  type RiskFlag,
} from "@/lib/construction-intelligence/risk-flags";
import { calculateConstructionProject } from "@/lib/measurement/project-engine";
import { useLanguage } from "@/lib/i18n";
import { formatNumber } from "@/lib/utils";
import { useAreaUnit, useMarketAreaUnit } from "@/lib/use-length-unit";

type Tab =
  | "overview"
  | "calculations"
  | "takeoff"
  | "shopping"
  | "procurement"
  | "progress"
  | "finance"
  | "sitelogs"
  | "team"
  | "client"
  | "gallery"
  | "ai";
const TABS: { key: Tab; label: string; icon: typeof TrendingUp }[] = [
  { key: "overview", label: "Overview", icon: TrendingUp },
  { key: "calculations", label: "Calculations", icon: Calculator },
  { key: "takeoff", label: "Takeoff & Risk", icon: ClipboardCheck },
  { key: "shopping", label: "Shopping", icon: ClipboardList },
  { key: "procurement", label: "Procurement", icon: PackageCheck },
  { key: "progress", label: "Progress", icon: CheckCircle2 },
  { key: "finance", label: "Finance & BOQ", icon: DollarSign },
  { key: "sitelogs", label: "Site Logs", icon: Calendar },
  { key: "team", label: "Team & Roles", icon: Users },
  { key: "client", label: "Client", icon: FileText },
  { key: "gallery", label: "Gallery", icon: Images },
  { key: "ai", label: "AI Assistant", icon: Brain },
];

export default function ProjectDetail() {
  const { t } = useLanguage();
  // Areas read in the market's unit; the engine stays in square metres.
  const areaUnit = useAreaUnit(useMarketAreaUnit());
  const formatArea = (m2: number) =>
    `${formatNumber(areaUnit.fromSqm(m2))} ${areaUnit.label}`;

  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const navigate = useNavigate();
  useSeo({
    title: "Project Details",
    description: "Manage your project details.",
    noIndex: true,
  });

  const [project, setProject] = useState<DbContractorProject | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = useMemo(() => {
    const raw = searchParams.get("view") || searchParams.get("tab");
    if (raw && TABS.some((item) => item.key === raw)) {
      return raw as Tab;
    }
    return "overview";
  }, [searchParams]);
  const [tab, setTab] = useState<Tab>(initialTab);

  useEffect(() => {
    const raw = searchParams.get("view") || searchParams.get("tab");
    if (raw && TABS.some((item) => item.key === raw) && raw !== tab) {
      setTab(raw as Tab);
    }
  }, [searchParams, tab]);
  const [loading, setLoading] = useState(true);
  const [calculations, setCalculations] = useState<DbProjectCalculation[]>([]);
  const [shoppingItems, setShoppingItems] = useState<ShoppingItemWithActual[]>(
    [],
  );
  const [stages, setStages] = useState<DbProjectProgressStage[]>([]);
  const [stageTemplates, setStageTemplates] = useState<
    DbProjectStageTemplate[]
  >([]);
  const [attachments, setAttachments] = useState<DbProjectAttachment[]>([]);
  const [rooms, setRooms] = useState<DbProjectRoom[]>([]);
  const [estimates, setEstimates] = useState<DbClientEstimate[]>([]);
  const [uploading, setUploading] = useState(false);
  const [projectLocation, setProjectLocation] = useState<FreluxLocation | null>(
    null,
  );
  // Project currency follows the project's active regional market profile
  // (synced whenever a location is saved). Existing rows keep their currency.
  const currencySymbol =
    project?.currency_symbol || currencySymbolOrCode(project?.currency || "");
  const fmt = (v: number) => currencySymbol + (v || 0).toLocaleString();
  // Estimates carry their own stored currency, always display in it,
  // never the project's (a saved estimate is a historical document).
  const formatEstimateAmount = (v: number, currency: string) =>
    formatByCode(v || 0, currency, { decimals: 0 });

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const { data: proj } = await supabase
        .from("contractor_projects")
        .select("*")
        .eq("id", id)
        .single();
      if (proj) {
        setProject(proj as DbContractorProject);
        setProjectLocation(
          locationFromProjectRow(proj as { location?: unknown }),
        );
      } else {
        navigate("/project-workspace");
        return;
      }

      const [calcs, shopping, progress, templates, attach, ests, rms] =
        await Promise.all([
          fetchProjectCalculations(id),
          fetchShoppingListWithActual(id),
          fetchProjectProgressStages(id),
          fetchStageTemplates(),
          fetchAttachments(id),
          fetchClientEstimates(id),
          fetchProjectRooms(id),
        ]);
      setCalculations(calcs);
      setShoppingItems(shopping);
      setStages(progress);
      setStageTemplates(templates);
      setAttachments(attach);
      setEstimates(ests);
      setRooms(rms);
    } catch (e) {
      toast({ title: (e as Error).message, variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [id, navigate, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  /**
   * Deterministic takeoff and risk evaluation (Construction Intelligence).
   * AI never computes quantities here: the Project Engine produces the
   * measurements, saved engine calculations produce the material quantities,
   * and the risk layer reports evidence-based flags only.
   */
  const takeoffAnalysis = useMemo(() => {
    if (!project || rooms.length === 0) return null;
    const { constructionProject, unmeasuredRooms } =
      dbProjectToConstructionProject(project, rooms);
    if (constructionProject.elements.length === 0) {
      return { takeoff: null, unmeasuredRooms, riskFlags: [] as RiskFlag[] };
    }
    const engineResult = calculateConstructionProject(constructionProject);
    const takeoff = buildQuantityTakeoff({
      project: engineResult,
      calculations,
    });
    const riskFlags = evaluateRiskFlags({ takeoff });
    return { takeoff, unmeasuredRooms, riskFlags };
  }, [project, rooms, calculations]);

  async function handleInitProgress() {
    if (!id || !stageTemplates.length) return;
    try {
      const init = await initProjectProgress(id, stageTemplates);
      setStages(init);
      toast({ title: "Progress tracking enabled", variant: "success" });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "error" });
    }
  }

  async function handleToggleStage(stageId: string, completed: boolean) {
    await updateProgressStage(stageId, { is_completed: !completed });
    setStages((prev) =>
      prev.map((s) =>
        s.id === stageId
          ? {
              ...s,
              is_completed: !completed,
              completed_at: !completed ? new Date().toISOString() : null,
            }
          : s,
      ),
    );
  }

  const shoppingTotals = calculateShoppingTotals(shoppingItems);
  const progressPercent = calculateProgressPercentage(stages);

  const _inputCls =
    "w-full rounded-lg border bg-background px-3 py-2 text-sm transition-all duration-200 focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none";

  if (loading)
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  if (!project) return null;

  const projectMeta = [
    project.project_type.replace("_", " "),
    project.client_address ?? undefined,
    `Created ${new Date(project.created_at).toLocaleDateString()}`,
  ].filter((part): part is string => Boolean(part));

  return (
    <div className="min-h-screen bg-background">
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: t("Project Workspace"), path: "/project-workspace/" },
          { label: project.name },
        ]}
        eyebrow={projectMeta[0]}
        title={project.name}
        subtitle={projectMeta.slice(1).join(" · ")}
        actions={
          <div className="text-right">
            <p className="text-xs text-muted-foreground">
              {t("Project Value")}
            </p>
            <p className="text-lg font-bold">
              {fmt(project.total_project_cost)}
            </p>
          </div>
        }
      />

      {/* Tab strip stays pinned under the site header so switching tabs
          never costs a scroll back to the top. */}
      <div className="sticky top-16 z-10 border-b border-border/80 bg-card/95 backdrop-blur-sm dark:border-white/5">
        <Container className="max-w-7xl">
          <div
            role="tablist"
            aria-label={t("Project sections")}
            className="flex gap-1 overflow-x-auto"
          >
            {TABS.map((t) => (
              <Button
                variant="ghost"
                key={t.key}
                onClick={() => {
                  setTab(t.key);
                  setSearchParams(
                    (prev) => {
                      const next = new URLSearchParams(prev);
                      next.set("tab", t.key);
                      next.delete("view");
                      return next;
                    },
                    { replace: true },
                  );
                }}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-all duration-200 ${
                  tab === t.key
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-muted-foreground/30"
                }`}
              >
                <t.icon className="h-4 w-4" /> {t.label}
              </Button>
            ))}
          </div>
        </Container>
      </div>

      <Container className="max-w-7xl py-8">
        {/* Overview tab */}
        {tab === "overview" && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: Calculator,
                  label: "Calculations",
                  value: calculations.length,
                  color: "text-blue-500",
                },
                {
                  icon: ClipboardList,
                  label: "Shopping Items",
                  value: shoppingItems.length,
                  color: "text-amber-500",
                },
                {
                  icon: CheckCircle2,
                  label: "Progress",
                  value: progressPercent + "%",
                  color: "text-emerald-500",
                },
                {
                  icon: DollarSign,
                  label: "Est. Total",
                  value: fmt(shoppingTotals.estimatedTotal),
                  color: "text-primary",
                },
              ].map((s, i) => (
                <div
                  key={i}
                  className="group rounded-xl border bg-card p-5 shadow-sm hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5"
                >
                  <s.icon
                    className={`h-5 w-5 mb-2 ${s.color} group-hover:scale-110 transition-transform`}
                  />
                  <p className="text-2xl font-bold">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              ))}
            </div>
            <LocationCard
              initialLocation={projectLocation}
              onSave={async (location) => {
                const res = await saveContractorProjectLocation(id!, location);
                if (res.ok) {
                  setProjectLocation(location);
                  toast({ title: "Location saved", variant: "success" });
                  // Regional data flow: location -> market profile -> project currency
                  if (location) {
                    const regional = await resolveRegionalContext(location);
                    if (regional.status === "available") {
                      const sync = await syncProjectCurrencyFromRegional(
                        id!,
                        regional,
                      );
                      if (sync.ok && sync.currency) {
                        setProject((prev) =>
                          prev
                            ? {
                                ...prev,
                                currency: sync.currency!.code,
                                currency_symbol: sync.currency!.symbol,
                              }
                            : prev,
                        );
                      }
                    }
                  }
                } else {
                  toast({
                    title: "Could not save location",
                    message: res.error ?? undefined,
                    variant: "error",
                  });
                }
              }}
            />
            {project.description && (
              <div className="rounded-xl border bg-card p-5">
                <h3 className="font-semibold mb-2">{t("Description")}</h3>
                <p className="text-sm text-muted-foreground">
                  {project.description}
                </p>
              </div>
            )}
            <div className="rounded-xl border bg-card p-5">
              <h3 className="font-semibold mb-3">{t("Quick Actions")}</h3>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/calculators/"
                  className="group inline-flex items-center gap-2 rounded-lg bg-primary/10 px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary/20 transition-all hover:scale-105"
                >
                  <Calculator className="h-4 w-4 group-hover:scale-110 transition-transform" />{" "}
                  Add Calculation
                </Link>
                <Button
                  variant="ghost"
                  onClick={() => setTab("shopping")}
                  className="group inline-flex items-center gap-2 rounded-lg bg-amber-500/10 px-4 py-2.5 text-sm font-medium text-amber-600 hover:bg-amber-500/20 transition-all hover:scale-105"
                >
                  <ClipboardList className="h-4 w-4 group-hover:scale-110 transition-transform" />{" "}
                  View Shopping List
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setTab("progress")}
                  className="group inline-flex items-center gap-2 rounded-lg bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-600 hover:bg-emerald-500/20 transition-all hover:scale-105"
                >
                  <CheckCircle2 className="h-4 w-4 group-hover:scale-110 transition-transform" />{" "}
                  Track Progress
                </Button>
                <Link
                  to="/paint-comparison/"
                  className="group inline-flex items-center gap-2 rounded-lg bg-primary/10 px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary/20 transition-all hover:scale-105"
                >
                  <Crown className="h-4 w-4 group-hover:rotate-12 transition-transform" />{" "}
                  Compare Paints
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Calculations tab */}
        {tab === "calculations" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-lg">
                {t("Saved Calculations")}
              </h3>
              <Link
                to="/calculators/"
                className="group inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-primary to-primary/80 px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 transition-all duration-300"
              >
                <Plus className="h-4 w-4 group-hover:rotate-90 transition-transform" />{" "}
                Add Calculation
              </Link>
            </div>
            {calculations.length === 0 ? (
              <div className="text-center py-16 border-2 border-dashed rounded-xl">
                <Calculator className="mx-auto h-12 w-12 text-muted-foreground mb-3" />
                <p className="text-muted-foreground mb-4">
                  No calculations saved yet. Run a calculator and save the
                  result to this project.
                </p>
                <Link
                  to="/calculators/"
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-all hover:scale-105"
                >
                  {t("Browse Calculators")}
                </Link>
              </div>
            ) : (
              <div className="grid gap-3">
                {calculations.map((calc) => (
                  <div
                    key={calc.id}
                    className="group rounded-xl border bg-card p-5 shadow-sm hover:shadow-lg transition-all duration-300"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-semibold">{calc.calc_title}</h4>
                        <p className="text-xs text-muted-foreground mt-1 capitalize">
                          {calc.calculator_type.replace("_", " ")} •{" "}
                          {new Date(calc.created_at).toLocaleDateString()}
                          {readMarketPin(calc.calc_data) &&
                            ` • ${readMarketPin(calc.calc_data)!.market_code} (${readMarketPin(calc.calc_data)!.currency_code})`}
                        </p>
                      </div>
                      <Button
                        onClick={async () => {
                          await supabase
                            .from("project_calculations")
                            .delete()
                            .eq("id", calc.id);
                          setCalculations((prev) =>
                            prev.filter((c) => c.id !== calc.id),
                          );
                          toast({
                            title: "Calculation removed",
                            variant: "success",
                          });
                        }}
                        className="rounded-lg p-1.5 hover:bg-destructive/10 transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                    {calc.materials?.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {calc.materials.map((m, i) => (
                          <span
                            key={i}
                            className="rounded-full bg-muted px-2.5 py-1 text-xs"
                          >
                            {m.name}: {m.quantity} {m.unit}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Takeoff & Risk tab (Construction Intelligence) */}
        {tab === "takeoff" && (
          <div className="space-y-6">
            <div>
              <h3 className="font-semibold text-lg">
                {t("Unified Quantity Takeoff")}
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                One traceable takeoff for this project. Measurements come from
                the deterministic Project Engine, material quantities reference
                your saved calculator results, and nothing is estimated where an
                engine has not run.
              </p>
            </div>

            {rooms.length === 0 ? (
              <div className="text-center py-16 border-2 border-dashed rounded-xl">
                <ClipboardCheck className="mx-auto h-12 w-12 text-muted-foreground mb-3" />
                <p className="text-muted-foreground mb-4">
                  No rooms recorded yet. Add rooms with dimensions to generate a
                  traceable takeoff.
                </p>
                <Link
                  to={`/contractor/projects/${id}/`}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                >
                  {t("Open Room Builder")}
                </Link>
              </div>
            ) : (
              <>
                {/* Risk flags */}
                <section className="rounded-xl border bg-card p-5">
                  <h4 className="font-semibold flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" /> {t("Risk Flags")}
                  </h4>
                  <p className="text-xs text-muted-foreground mt-1">
                    Evidence-based warnings with traceable reasons. Each flag
                    references the project data it was derived from.
                  </p>
                  <div className="mt-4 space-y-2">
                    {(takeoffAnalysis?.riskFlags ?? []).length === 0 &&
                      (takeoffAnalysis?.unmeasuredRooms ?? []).length === 0 && (
                        <p className="text-sm text-muted-foreground">
                          No risk flags. All measured surfaces have saved engine
                          calculations.
                        </p>
                      )}
                    {(takeoffAnalysis?.riskFlags ?? []).map((flag) => (
                      <div
                        key={flag.code + flag.title}
                        className={`flex items-start gap-3 rounded-lg border p-3 ${
                          flag.severity === "critical"
                            ? "border-destructive/40 bg-destructive/5"
                            : flag.severity === "warning"
                              ? "border-amber-500/40 bg-amber-500/5"
                              : "border-border bg-muted/30"
                        }`}
                      >
                        <AlertTriangle
                          className={`h-4 w-4 mt-0.5 shrink-0 ${
                            flag.severity === "critical"
                              ? "text-destructive"
                              : flag.severity === "warning"
                                ? "text-amber-600"
                                : "text-muted-foreground"
                          }`}
                        />
                        <div>
                          <p className="text-sm font-medium">
                            {flag.title}
                            <span className="ml-2 text-xs font-normal text-muted-foreground">
                              {RISK_CODE_LABELS[flag.code]}
                            </span>
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {flag.reason}
                          </p>
                        </div>
                      </div>
                    ))}
                    {(takeoffAnalysis?.unmeasuredRooms ?? []).map((room) => (
                      <div
                        key={room.id}
                        className="flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3"
                      >
                        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
                        <div>
                          <p className="text-sm font-medium">
                            Missing dimensions: {room.name || "Room"}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            This room has no recorded length and width, so no
                            quantity was measured or estimated for it.
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {takeoffAnalysis?.takeoff ? (
                  <>
                    {/* Measurements by discipline */}
                    <section className="rounded-xl border bg-card p-5">
                      <h4 className="font-semibold">
                        {t("Measured Surfaces")}
                      </h4>
                      <p className="text-xs text-muted-foreground mt-1">
                        Areas produced by the FRELUX Project Engine from your
                        recorded room dimensions.
                      </p>
                      <div className="mt-4 space-y-4">
                        {Object.entries(
                          takeoffAnalysis.takeoff.areaByDiscipline,
                        ).map(([discipline, area]) => {
                          const items =
                            takeoffAnalysis.takeoff!.measurementItems.filter(
                              (m) => m.discipline === discipline,
                            );
                          return (
                            <div key={discipline}>
                              <div className="flex items-center justify-between">
                                <p className="text-sm font-medium capitalize">
                                  {DISCIPLINE_LABELS[
                                    discipline as TakeoffDiscipline
                                  ] ?? discipline}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                  {formatArea(area)} total
                                </p>
                              </div>
                              <div className="mt-2 divide-y rounded-lg border">
                                {items.map((item) => (
                                  <div
                                    key={item.id}
                                    className="flex items-center justify-between gap-3 px-3 py-2"
                                  >
                                    <p className="text-sm">{item.label}</p>
                                    <p className="text-sm text-muted-foreground whitespace-nowrap">
                                      {item.baseQuantity.toLocaleString(
                                        undefined,
                                        { maximumFractionDigits: 2 },
                                      )}{" "}
                                      {item.unit}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>

                    {/* Material quantities from saved calculations */}
                    <section className="rounded-xl border bg-card p-5">
                      <h4 className="font-semibold">
                        {t("Material Quantities")}
                      </h4>
                      <p className="text-xs text-muted-foreground mt-1">
                        Each material references the saved deterministic
                        calculator run that produced it.
                      </p>
                      {takeoffAnalysis.takeoff.materialItems.length === 0 ? (
                        <p className="text-sm text-muted-foreground mt-4">
                          No material quantities yet. Run a calculator and save
                          the result to this project, and its materials will
                          appear here with full traceability.
                        </p>
                      ) : (
                        <div className="mt-4 divide-y rounded-lg border">
                          {takeoffAnalysis.takeoff.materialItems.map((item) => (
                            <div key={item.id} className="px-3 py-3">
                              <div className="flex items-center justify-between gap-3">
                                <p className="text-sm font-medium">
                                  {item.material.name}
                                </p>
                                <p className="text-sm text-muted-foreground whitespace-nowrap">
                                  {item.material.purchaseQuantity.toLocaleString(
                                    undefined,
                                    { maximumFractionDigits: 2 },
                                  )}{" "}
                                  {item.material.unit}
                                  {item.material.waste &&
                                    item.material.waste.percent > 0 && (
                                      <span className="ml-1 text-xs">
                                        (incl. {item.material.waste.percent}%
                                        waste)
                                      </span>
                                    )}
                                </p>
                              </div>
                              <p className="text-xs text-muted-foreground mt-1">
                                {DISCIPLINE_LABELS[item.discipline]} • from “
                                {item.calculation.title}” •{" "}
                                {new Date(
                                  item.calculation.createdAt,
                                ).toLocaleDateString()}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </>
                ) : (
                  <div className="text-center py-12 border-2 border-dashed rounded-xl">
                    <p className="text-muted-foreground">
                      No measured surfaces yet. Every room still lacks recorded
                      dimensions, so no quantity was measured or estimated.
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Shopping tab */}
        {tab === "shopping" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-primary/20 bg-primary/5">
              <div>
                <p className="font-semibold text-sm">
                  Need commercial package rounding or purchase requisitions?
                </p>
                <p className="text-xs text-muted-foreground">
                  {t(
                    "Apply whole-pack rules and export a purchase requisition CSV.",
                  )}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTab("procurement")}
                className="shrink-0"
              >
                <PackageCheck className="h-4 w-4 mr-2 text-primary" /> Open
                Procurement Tab
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border bg-card p-5">
                <p className="text-xs text-muted-foreground mb-1">
                  {t("Estimated Total")}
                </p>
                <p className="text-xl font-bold">
                  {fmt(shoppingTotals.estimatedTotal)}
                </p>
              </div>
              <div className="rounded-xl border bg-card p-5">
                <p className="text-xs text-muted-foreground mb-1">
                  {t("Actual Total")}
                </p>
                <p className="text-xl font-bold">
                  {fmt(shoppingTotals.actualTotal)}
                </p>
              </div>
              <div
                className={`rounded-xl border bg-card p-5 ${shoppingTotals.difference > 0 ? "border-red-500/30" : "border-emerald-500/30"}`}
              >
                <p className="text-xs text-muted-foreground mb-1">
                  {t("Difference")}
                </p>
                <p
                  className={`text-xl font-bold ${shoppingTotals.difference > 0 ? "text-red-500" : "text-emerald-500"}`}
                >
                  {shoppingTotals.difference > 0 ? "+" : ""}
                  {fmt(shoppingTotals.difference)}
                </p>
              </div>
            </div>
            {shoppingItems.length === 0 ? (
              <div className="text-center py-16 border-2 border-dashed rounded-xl">
                <ClipboardList className="mx-auto h-12 w-12 text-muted-foreground mb-3" />
                <p className="text-muted-foreground">
                  {t(
                    "No shopping items yet. Generate a list from your calculations.",
                  )}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted">
                      {[
                        "Item",
                        "Category",
                        "Qty",
                        "Unit",
                        "Est. Price",
                        "Actual Price",
                        "Status",
                      ].map((h) => (
                        <th
                          key={h}
                          className="p-3 text-left font-medium text-muted-foreground"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shoppingItems.map((item) => (
                      <tr
                        key={item.id}
                        className="border-b hover:bg-muted/30 transition-colors"
                      >
                        <td className="p-3 font-medium">{item.name}</td>
                        <td className="p-3 text-muted-foreground capitalize">
                          {item.category}
                        </td>
                        <td className="p-3">{item.quantity}</td>
                        <td className="p-3 text-muted-foreground">
                          {item.unit}
                        </td>
                        <td className="p-3">
                          {fmt(item.estimated_price * item.quantity)}
                        </td>
                        <td className="p-3">
                          <input
                            aria-label={`Actual price for ${item.name}`}
                            type="number"
                            className="w-24 rounded border bg-background px-2 py-1 text-sm transition-all focus:ring-2 focus:ring-primary/50 outline-none"
                            placeholder=""
                            defaultValue={item.actual_price || ""}
                            onBlur={async (e) => {
                              const val = parseFloat(e.target.value);
                              if (!isNaN(val)) {
                                await supabase
                                  .from("project_shopping_list")
                                  .update({ actual_price: val })
                                  .eq("id", item.id);
                                setShoppingItems((prev) =>
                                  prev.map((s) =>
                                    s.id === item.id
                                      ? { ...s, actual_price: val }
                                      : s,
                                  ),
                                );
                                toast({
                                  title: "Price updated",
                                  variant: "success",
                                });
                              }
                            }}
                          />
                        </td>
                        <td className="p-3">
                          <Button
                            variant="ghost"
                            onClick={async () => {
                              const newVal = !item.is_purchased;
                              await supabase
                                .from("project_shopping_list")
                                .update({ is_purchased: newVal })
                                .eq("id", item.id);
                              setShoppingItems((prev) =>
                                prev.map((s) =>
                                  s.id === item.id
                                    ? { ...s, is_purchased: newVal }
                                    : s,
                                ),
                              );
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all hover:scale-105 ${item.is_purchased ? "bg-emerald-500/10 text-emerald-600" : "bg-amber-500/10 text-amber-600"}`}
                          >
                            {item.is_purchased ? (
                              <>
                                <CheckCircle2 className="h-3 w-3" />{" "}
                                {t("Purchased")}
                              </>
                            ) : (
                              <>
                                <Circle className="h-3 w-3" /> {t("Pending")}
                              </>
                            )}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Progress tab */}
        {tab === "progress" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-lg">
                  {t("Project Progress")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("Track your project through each stage.")}
                </p>
              </div>
              {stages.length === 0 && stageTemplates.length > 0 && (
                <Button
                  variant="ghost"
                  onClick={handleInitProgress}
                  className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 transition-all duration-300"
                >
                  <Plus className="h-4 w-4 group-hover:rotate-90 transition-transform" />{" "}
                  Enable Tracking
                </Button>
              )}
            </div>
            {stages.length > 0 && (
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">
                    {t("Overall Progress")}
                  </span>
                  <span className="text-sm font-bold text-primary">
                    {progressPercent}%
                  </span>
                </div>
                <div className="h-3 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-primary/80 transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}
            {stages.length > 0 ? (
              <div className="space-y-3">
                {stages.map((stage, i) => (
                  <div
                    key={stage.id}
                    className={`group flex items-start gap-4 rounded-xl border bg-card p-5 transition-all duration-300 hover:shadow-md ${stage.is_completed ? "border-emerald-500/30 bg-emerald-500/5" : ""}`}
                    style={{ opacity: stage.is_completed ? 0.8 : 1 }}
                  >
                    <Button
                      variant="ghost"
                      onClick={() =>
                        handleToggleStage(stage.id, stage.is_completed)
                      }
                      className={`mt-0.5 flex-shrink-0 rounded-full border-2 transition-all duration-300 hover:scale-110 ${stage.is_completed ? "border-emerald-500 bg-emerald-500" : "border-muted-foreground/30 hover:border-primary"}`}
                    >
                      <CheckCircle2
                        className={`h-6 w-6 transition-all ${stage.is_completed ? "text-primary-foreground scale-100" : "text-transparent scale-0"}`}
                      />
                    </Button>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-muted-foreground">
                          Stage {i + 1}
                        </span>
                        {stage.is_completed && (
                          <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-600">
                            {t("Completed")}
                          </span>
                        )}
                      </div>
                      <h4 className="font-semibold">{stage.stage_name}</h4>
                      {stage.description && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {stage.description}
                        </p>
                      )}
                      {stage.completed_at && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Completed on{" "}
                          {new Date(stage.completed_at).toLocaleDateString()}
                        </p>
                      )}
                      <input
                        aria-label={`Notes for stage ${stage.stage_name}`}
                        className="mt-3 w-full rounded-lg border bg-background px-3 py-2 text-sm transition-all focus:ring-2 focus:ring-primary/50 outline-none"
                        placeholder={t("Add notes for this stage...")}
                        defaultValue={stage.notes || ""}
                        onBlur={async (e) => {
                          if (e.target.value !== (stage.notes || "")) {
                            await updateProgressStage(stage.id, {
                              notes: e.target.value,
                            });
                          }
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-16 border-2 border-dashed rounded-xl">
                <CheckCircle2 className="mx-auto h-12 w-12 text-muted-foreground mb-3" />
                <p className="text-muted-foreground mb-4">
                  {t("Progress tracking not enabled for this project.")}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Client tab */}
        {tab === "client" && (
          <div className="space-y-4">
            {/* Remote Sponsor & Diaspora Visibility Card */}
            <div className="p-5 rounded-xl border border-primary/20 bg-gradient-to-br from-card via-card to-primary/5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary">
                    <Globe className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-foreground">
                      Remote Client & Diaspora Sponsor Portal
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Real-time visibility for overseas property owners,
                      diaspora sponsors, and commercial investors.
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    try {
                      const url = `${window.location.origin}/project-workspace/${id}?view=client`;
                      await navigator.clipboard.writeText(url);
                      toast({
                        title: "Client Portal Link Copied",
                        message:
                          "Share this link with your diaspora client for live read-only visibility.",
                        variant: "success",
                      });
                    } catch {
                      toast({
                        title: "Failed to copy client portal link",
                        variant: "error",
                      });
                    }
                  }}
                  className="text-xs shrink-0 flex items-center gap-1.5"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Copy Client View Link
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <Link
                  to="/escrow"
                  className="p-3 rounded-lg border bg-card/60 hover:bg-card hover:border-primary/30 transition-all flex flex-col justify-between"
                >
                  <div>
                    <span className="font-semibold text-foreground flex items-center gap-1">
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />{" "}
                      Milestone Escrow Protection
                    </span>
                    <p className="text-muted-foreground text-[11px] mt-1">
                      Fund construction milestones safely. Disbursements release
                      only when verified by site logs.
                    </p>
                  </div>
                  <span className="text-primary font-medium text-[11px] mt-2 inline-flex items-center gap-1">
                    Inspect Escrow Flow &rarr;
                  </span>
                </Link>

                <Link
                  to="/diaspora-tracker"
                  className="p-3 rounded-lg border bg-card/60 hover:bg-card hover:border-primary/30 transition-all flex flex-col justify-between"
                >
                  <div>
                    <span className="font-semibold text-foreground flex items-center gap-1">
                      <TrendingUp className="h-4 w-4 text-primary" /> Remittance
                      & FX Inflation Hedge
                    </span>
                    <p className="text-muted-foreground text-[11px] mt-1">
                      Track USD/GBP/EUR funding tranches against local
                      construction material inflation rates.
                    </p>
                  </div>
                  <span className="text-primary font-medium text-[11px] mt-2 inline-flex items-center gap-1">
                    Open FX Tracker &rarr;
                  </span>
                </Link>

                <Link
                  to="/verify"
                  className="p-3 rounded-lg border bg-card/60 hover:bg-card hover:border-primary/30 transition-all flex flex-col justify-between"
                >
                  <div>
                    <span className="font-semibold text-foreground flex items-center gap-1">
                      <FileCheck className="h-4 w-4 text-blue-600" />{" "}
                      Tamper-Proof Cryptographic Receipts
                    </span>
                    <p className="text-muted-foreground text-[11px] mt-1">
                      Verify on-chain OpenTimestamps and cryptographic hashes
                      for all client estimates and BOQs.
                    </p>
                  </div>
                  <span className="text-primary font-medium text-[11px] mt-2 inline-flex items-center gap-1">
                    Receipt Verifier &rarr;
                  </span>
                </Link>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-lg">{t("Client Estimates")}</h3>
              <Link
                to={`/project-workspace/${id}/client-estimate/new/`}
                className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-primary to-primary/80 px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 transition-all duration-300"
              >
                <Plus className="h-4 w-4 group-hover:rotate-90 transition-transform" />{" "}
                Create Estimate
              </Link>
            </div>

            {estimates.length === 0 ? (
              <div className="rounded-xl border border-dashed bg-card p-8 text-center">
                <FileText className="h-10 w-10 text-muted-foreground/50 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  No estimates yet. Create your first estimate to share with
                  your client.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {estimates.map((est) => (
                  <div
                    key={est.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border bg-card p-4 hover:shadow-md transition-shadow"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{est.title}</p>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full border ${
                            est.status === "approved"
                              ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                              : est.status === "sent" || est.status === "viewed"
                                ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
                                : est.status === "changes_requested"
                                  ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                                  : "bg-muted text-muted-foreground border-muted"
                          }`}
                        >
                          {est.status.replace("_", " ")}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {est.estimate_number} ·{" "}
                        {formatEstimateAmount(est.grand_total, est.currency)}
                        {est.client_name && " · " + est.client_name}
                        {est.shared_at &&
                          " · Sent " +
                            new Date(est.shared_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {est.share_token ? (
                        <>
                          <Link
                            to={`/estimate/${est.share_token}/`}
                            className="text-xs text-primary hover:underline"
                          >
                            {t("View")}
                          </Link>
                          <Button
                            onClick={async () => {
                              try {
                                const url = `${window.location.origin}/estimate/${est.share_token}`;
                                await navigator.clipboard.writeText(url);
                                toast({
                                  title: "Share link copied!",
                                  variant: "success",
                                });
                              } catch {
                                toast({
                                  title: "Failed to copy link",
                                  variant: "error",
                                });
                              }
                            }}
                            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                          >
                            {t("Copy Link")}
                          </Button>
                        </>
                      ) : (
                        <Button
                          onClick={async () => {
                            try {
                              const token = await shareClientEstimate(est.id);
                              const url = `${window.location.origin}/estimate/${token}`;
                              await navigator.clipboard.writeText(url);
                              toast({
                                title: "Share link copied!",
                                variant: "success",
                              });
                              loadData();
                            } catch (e) {
                              toast({
                                title: (e as Error).message,
                                variant: "error",
                              });
                            }
                          }}
                          className="text-xs text-primary hover:underline"
                        >
                          {t("Share")}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* AI Assistant tab */}
        {tab === "gallery" && (
          <div className="space-y-4">
            <div className="rounded-xl border bg-card p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Images className="h-5 w-5 text-primary" />
                  <h3 className="font-semibold text-lg">
                    {t("Project Gallery")}
                  </h3>
                </div>
                <label className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 cursor-pointer transition-all">
                  <Plus className="h-4 w-4" />
                  {uploading ? "Uploading..." : "Upload Photo"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploading}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file || !id) return;
                      setUploading(true);
                      try {
                        const {
                          data: { user },
                        } = await supabase.auth.getUser();
                        if (!user) {
                          toast({
                            title: "Please sign in to upload",
                            variant: "error",
                          });
                          return;
                        }
                        const { data, error } = await uploadProjectAttachment(
                          id,
                          file,
                          user.id,
                        );
                        if (error) throw new Error(error);
                        if (data) setAttachments((prev) => [data, ...prev]);
                        toast({ title: "Photo uploaded", variant: "success" });
                      } catch (e) {
                        toast({
                          title: (e as Error).message,
                          variant: "error",
                        });
                      } finally {
                        setUploading(false);
                        e.target.value = "";
                      }
                    }}
                  />
                </label>
              </div>

              {attachments.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                  <Images className="h-12 w-12 mb-3 opacity-40" />
                  <p className="text-sm">
                    No photos yet. Upload progress photos, before/after shots,
                    or project documents.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {attachments
                    .filter((a) => a.mime_type.startsWith("image/"))
                    .map((att) => (
                      <div
                        key={att.id}
                        className="group relative overflow-hidden rounded-lg border bg-muted"
                      >
                        <img
                          src={att.public_url}
                          alt={att.description || att.file_name}
                          className="aspect-square w-full object-cover transition-transform group-hover:scale-105"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-between p-2">
                          <span className="text-xs text-primary-foreground truncate max-w-[70%]">
                            {att.file_name}
                          </span>
                          <Button
                            onClick={async () => {
                              try {
                                await deleteAttachment(att.id);
                                setAttachments((prev) =>
                                  prev.filter((a) => a.id !== att.id),
                                );
                                toast({
                                  title: "Photo deleted",
                                  variant: "success",
                                });
                              } catch (e) {
                                toast({
                                  title: (e as Error).message,
                                  variant: "error",
                                });
                              }
                            }}
                            className="rounded-md bg-destructive/80 p-1.5 text-primary-foreground hover:bg-destructive transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {/* Non-image attachments */}
              {attachments.some((a) => !a.mime_type.startsWith("image/")) && (
                <div className="mt-4 space-y-2">
                  <h4 className="text-sm font-medium text-muted-foreground">
                    {t("Other Files")}
                  </h4>
                  {attachments
                    .filter((a) => !a.mime_type.startsWith("image/"))
                    .map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between rounded-lg border px-4 py-3"
                      >
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm">{att.file_name}</span>
                          <span className="text-xs text-muted-foreground">
                            {(att.file_size / 1024).toFixed(0)} KB
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <a
                            href={att.public_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary hover:underline"
                          >
                            {t("View")}
                          </a>
                          <Button
                            onClick={async () => {
                              try {
                                await deleteAttachment(att.id);
                                setAttachments((prev) =>
                                  prev.filter((a) => a.id !== att.id),
                                );
                                toast({
                                  title: "File deleted",
                                  variant: "success",
                                });
                              } catch (e) {
                                toast({
                                  title: (e as Error).message,
                                  variant: "error",
                                });
                              }
                            }}
                            className="rounded-md p-1 text-destructive hover:bg-destructive/10 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
        {tab === "ai" && (
          <div className="space-y-4">
            {id && <ProjectAgentPanel projectId={id} />}
            <div className="rounded-xl border bg-card p-6">
              <div className="flex items-center gap-2 mb-4">
                <Brain className="h-5 w-5 text-primary" />
                <h3 className="font-semibold text-lg">
                  {t("AI Project Assistant")}
                </h3>
              </div>
              <p className="text-sm text-muted-foreground mb-4">
                Describe your project goals and the AI will help you identify
                what you need, recommend calculators, and guide you through the
                workflow.
              </p>
              <Link
                to="/ai-color-assistant/"
                className="group inline-flex items-center gap-2 rounded-lg bg-primary/10 px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary/20 transition-all hover:scale-105"
              >
                <Crown className="h-4 w-4 group-hover:rotate-12 transition-transform" />{" "}
                Open AI Assistant
              </Link>
            </div>
          </div>
        )}
        {tab === "procurement" && project && (
          <ProjectProcurementTab
            projectName={project.name || "Project"}
            items={shoppingItems}
            formatMoney={fmt}
          />
        )}
        {tab === "finance" && project && (
          <ProjectFinanceTab project={project} />
        )}
        {tab === "sitelogs" && project && (
          <ProjectSiteLogsTab
            project={project}
            shoppingItems={shoppingItems}
            formatMoney={fmt}
          />
        )}
        {tab === "team" && project && <ProjectTeamTab project={project} />}
      </Container>
    </div>
  );
}
