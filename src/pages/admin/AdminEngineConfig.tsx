import { AdminEngineMatrix } from "@/components/admin/AdminEngineMatrix";
import { AdminCapabilityAvailability } from "@/components/admin/AdminCapabilityAvailability";
import { AdminEngineReconciliation } from "@/components/admin/AdminEngineReconciliation";
/**
 * FRELUX Admin, Engine Configuration Dashboard
 *
 * Central control layer for the measurement engine.
 * Admins can manage:
 * 1. Material profiles (coverage, package, waste)
 * 2. Roof material specifications
 * 3. Roof section/pitch configurations
 * 4. Waste rules (global, country, market, category)
 * 5. AI measurement verification states
 * 6. Market price data and approval status
 * 7. Rule/source/reference metadata
 * 8. Engine global settings
 * 9. Market activation status
 *
 * This is purely additive, does not modify existing admin pages.
 * Uses the existing Supabase structure and auth.
 */

import { useEffect, useState, useCallback, useRef } from "react";
import {
  Loader2,
  Plus,
  Trash2,
  Edit2,
  X,
  Check,
  Ban,
  Save,
  Settings,
  Package,
  Layers,
  TrendingUp,
  ShieldCheck,
  Globe,
  FileText,
  Cpu,
  AlertTriangle,
  Power,
} from "lucide-react";
import { classNames } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import {
  COVERAGE_TYPE_LABELS,
  SCOPE_LEVEL_LABELS,
  AI_VERIFICATION_STATE_LABELS,
  RULE_SOURCE_TYPE_LABELS,
  SETTING_CATEGORY_LABELS,
} from "@/types/engine-integration";
import type {
  EmMaterialProfile,
  EmRoofMaterial,
  EmRoofSection,
  EmWasteConfig,
  EmAiVerificationState,
  EmRuleMetadata,
  EmEngineSetting,
  AiVerificationState,
} from "@/types/engine-integration";
import {
  fetchMaterialProfiles,
  upsertMaterialProfile,
  deleteMaterialProfile,
  approveMaterialProfile,
  toggleMaterialProfileActive,
  fetchRoofMaterials,
  fetchRoofSections,
  fetchWasteConfigs,
  fetchAiVerifications,
  updateAiVerificationState,
  fetchRuleMetadata,
  deleteRuleMetadata,
  verifyRuleMetadata,
  fetchEngineSettings,
  updateEngineSetting,
  fetchMarketActivationStatus,
  toggleMarketActivation,
} from "@/lib/engine-integration";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";
import { useToast } from "@/components/ui/Toast";
import AdminPageHeader from "@/components/admin/AdminPageHeader";

type Tab =
  | "materials"
  | "roof"
  | "waste"
  | "ai"
  | "rules"
  | "settings"
  | "markets"
  | "matrix"
  | "availability"
  | "reconciliation";

const TABS: { key: Tab; label: string; icon: typeof Package }[] = [
  { key: "materials", label: "Material Profiles", icon: Package },
  { key: "roof", label: "Roof Specs", icon: Layers },
  { key: "waste", label: "Waste Rules", icon: TrendingUp },
  { key: "ai", label: "AI Verification", icon: ShieldCheck },
  { key: "rules", label: "Rule Metadata", icon: FileText },
  { key: "settings", label: "Engine Settings", icon: Settings },
  { key: "markets", label: "Market Activation", icon: Globe },
  { key: "matrix", label: "Engine Matrix (54)", icon: Cpu },
  { key: "availability", label: "Availability", icon: Globe },
  { key: "reconciliation", label: "Reconciliation", icon: Cpu },
];

export default function AdminEngineConfig() {
  const { t } = useLanguage();
  const [tab, setTab] = useState<Tab>("materials");

  return (
    <div>
      <AdminPageHeader
        eyebrow={t("Construction engines")}
        title={t("Engine Configuration")}
        actions={
          <span className="rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("CONTROL LAYER")}
          </span>
        }
      />

      <div className="mb-4 rounded-md bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
        ⚠️ Nigeria (NG) is the only active market. Ghana (GH) and Kenya (KE)
        remain inactive until their rules and market data are configured and
        approved.
      </div>

      {/* Tab bar */}
      <div className="mb-6 flex flex-wrap gap-1 border-b border-border dark:border-white/10">
        {TABS.map(({ key, label, icon: Icon }) => (
          <Button
            variant="ghost"
            key={key}
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
            className={classNames(
              "flex items-center gap-2 px-3 py-2.5 text-sm font-medium transition-colors",
              tab === key
                ? "border-b-2 border-brand-purple text-brand-purple dark:text-brand-purple-lighter"
                : "text-muted-foreground hover:text-card-foreground dark:text-muted-foreground",
            )}
          >
            <Icon className="h-4 w-4" /> {label}
          </Button>
        ))}
      </div>

      {tab === "materials" && <MaterialsTab />}
      {tab === "roof" && <RoofTab />}
      {tab === "waste" && <WasteTab />}
      {tab === "ai" && <AiTab />}
      {tab === "rules" && <RulesTab />}
      {tab === "settings" && <SettingsTab />}
      {tab === "markets" && <MarketsTab />}
      {tab === "matrix" && <AdminEngineMatrix />}
      {tab === "availability" && <AdminCapabilityAvailability />}
      {tab === "reconciliation" && <AdminEngineReconciliation />}
    </div>
  );
}

// ============================================================
// MATERIALS TAB
// ============================================================

function MaterialsTab() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { error: notifyError } = useToast();
  const [items, setItems] = useState<EmMaterialProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<EmMaterialProfile | null>(null);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setItems(await fetchMaterialProfiles());
    } catch (e) {
      console.error(e);
      setLoadError(errorMessage(e, "Failed to load material profiles."));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleApprove(id: string) {
    try {
      await approveMaterialProfile(id, user?.id ?? "");
      await load();
    } catch (e) {
      console.error(e);
      notifyError(errorMessage(e, "Failed to approve material profile."));
    }
  }

  async function handleToggle(id: string, active: boolean) {
    try {
      await toggleMaterialProfileActive(id, active);
      await load();
    } catch (e) {
      console.error(e);
      notifyError(errorMessage(e, "Failed to update material profile status."));
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this material profile?")) return;
    try {
      await deleteMaterialProfile(id);
      await load();
    } catch (e) {
      console.error(e);
      notifyError(errorMessage(e, "Failed to delete material profile."));
    }
  }

  if (loading)
    return <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />;

  return (
    <div>
      {loadError && <TabErrorBanner message={loadError} onRetry={load} />}
      <div className="mb-4 flex justify-end">
        <Button
          variant="ghost"
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
          className="flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground"
        >
          <Plus aria-hidden="true" className="h-4 w-4" /> {t("Add Profile")}
        </Button>
      </div>

      {showForm && (
        <MaterialProfileForm
          key={editing?.id ?? "new"}
          existing={editing}
          onClose={() => {
            setShowForm(false);
            setEditing(null);
          }}
          onSaved={() => {
            setShowForm(false);
            setEditing(null);
            load();
          }}
        />
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border dark:border-white/10 text-left">
              <th className="px-3 py-2">{t("Product")}</th>
              <th className="px-3 py-2">{t("Brand")}</th>
              <th className="px-3 py-2">{t("Category")}</th>
              <th className="px-3 py-2">{t("Coverage")}</th>
              <th className="px-3 py-2">{t("Package")}</th>
              <th className="px-3 py-2">Waste %</th>
              <th className="px-3 py-2">{t("Approved")}</th>
              <th className="px-3 py-2">{t("Actions")}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={item.id}
                className="border-b border-border/50 dark:border-white/5"
              >
                <td className="px-3 py-2 font-medium">{item.product_name}</td>
                <td className="px-3 py-2">{item.brand || ""}</td>
                <td className="px-3 py-2">{item.category}</td>
                <td className="px-3 py-2">
                  {item.coverage_value} {item.coverage_unit}/
                  {COVERAGE_TYPE_LABELS[item.coverage_type]}
                </td>
                <td className="px-3 py-2">
                  {item.package_size} {item.package_unit}
                </td>
                <td className="px-3 py-2">{item.default_waste_percent}%</td>
                <td className="px-3 py-2">
                  {item.is_approved ? (
                    <Check
                      aria-hidden="true"
                      className="h-4 w-4 text-green-600"
                    />
                  ) : (
                    <Ban className="h-4 w-4 text-muted-foreground" />
                  )}
                </td>
                <td className="px-3 py-2">
                  <div className="flex gap-1">
                    {!item.is_approved && (
                      <Button
                        variant="ghost"
                        onClick={() => handleApprove(item.id)}
                        title={t("Approve")}
                        className="rounded p-1 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20"
                      >
                        <Check aria-hidden="true" className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      onClick={() => handleToggle(item.id, !item.is_active)}
                      title={item.is_active ? "Deactivate" : "Activate"}
                      className="rounded p-1 text-muted-foreground hover:bg-muted dark:hover:bg-card-foreground/90"
                    >
                      <Power className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setEditing(item);
                        setShowForm(true);
                      }}
                      title={t("Edit")}
                      className="rounded p-1 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => handleDelete(item.id)}
                      title={t("Delete")}
                      className="rounded p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                    >
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {!loadError && items.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="px-3 py-8 text-center text-muted-foreground"
                >
                  {t("No material profiles yet")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MaterialProfileForm({
  existing,
  onClose,
  onSaved,
}: {
  existing: EmMaterialProfile | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { error: notifyError } = useToast();
  const { t } = useLanguage();
  const [form, setForm] = useState({
    material_key: existing?.material_key ?? "",
    product_name: existing?.product_name ?? "",
    brand: existing?.brand ?? "",
    category: existing?.category ?? "paint",
    coverage_type: existing?.coverage_type ?? "area",
    coverage_value: existing?.coverage_value ?? 0,
    coverage_unit: existing?.coverage_unit ?? "m2",
    coverage_coats: existing?.coverage_coats ?? 1,
    package_size: existing?.package_size ?? 1,
    package_unit: existing?.package_unit ?? "litres",
    quantity_unit: existing?.quantity_unit ?? "buckets",
    default_waste_percent: existing?.default_waste_percent ?? 10,
    market_code: existing?.market_code ?? "NG",
    notes: existing?.notes ?? "",
  });
  const [saving, setSaving] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);

  async function handleSave() {
    const materialKey = form.material_key.trim();
    const productName = form.product_name.trim();
    const marketCode = form.market_code.trim().toUpperCase();
    const coverageValue = Number(form.coverage_value);
    const coverageCoats = Number(form.coverage_coats);
    const packageSize = Number(form.package_size);
    const wastePercent = Number(form.default_waste_percent);

    if (!materialKey || !productName) {
      setFormError("Material Key and Product Name are required.");
      return;
    }
    if (!Number.isFinite(coverageValue) || coverageValue <= 0) {
      setFormError("Coverage Value must be greater than 0.");
      return;
    }
    if (!Number.isInteger(coverageCoats) || coverageCoats < 1) {
      setFormError("Coats must be a whole number of at least 1.");
      return;
    }
    if (!Number.isFinite(packageSize) || packageSize <= 0) {
      setFormError("Package Size must be greater than 0.");
      return;
    }
    if (!Number.isFinite(wastePercent) || wastePercent < 0 || wastePercent > 100) {
      setFormError("Waste % must be between 0 and 100.");
      return;
    }
    if (!marketCode) {
      setFormError("Market is required.");
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      await upsertMaterialProfile({
        ...(existing?.id ? { id: existing.id } : {}),
        ...form,
        material_key: materialKey,
        product_name: productName,
        market_code: marketCode,
        brand: form.brand.trim() || null,
        coverage_value: coverageValue,
        coverage_coats: coverageCoats,
        package_size: packageSize,
        default_waste_percent: wastePercent,
        notes: form.notes.trim() || null,
      });
      onSaved();
    } catch (e) {
      console.error(e);
      setFormError(errorMessage(e, "Failed to save"));
      notifyError("Failed to save");
    }
    setSaving(false);
  }

  return (
    <div className="mb-4 rounded-lg border border-border bg-card p-4 dark:border-white/10 dark:bg-background">
      <div className="mb-3 flex justify-between">
        <h3 className="font-semibold">
          {existing ? "Edit" : "Add"} Material Profile
        </h3>
        <Button onClick={onClose} aria-label="Close">
          <X aria-hidden="true" className="h-4 w-4" />
        </Button>
      </div>
      {formError && (
        <div
          role="alert"
          className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-900/20 dark:text-red-300"
        >
          {formError}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Input
          label="Material Key"
          value={form.material_key}
          onChange={(v) => setForm({ ...form, material_key: v })}
        />
        <Input
          label="Product Name"
          value={form.product_name}
          onChange={(v) => setForm({ ...form, product_name: v })}
        />
        <Input
          label="Brand"
          value={form.brand}
          onChange={(v) => setForm({ ...form, brand: v })}
        />
        <Input
          label="Category"
          value={form.category}
          onChange={(v) => setForm({ ...form, category: v })}
        />
        <Select
          label="Coverage Type"
          value={form.coverage_type}
          onChange={(v) =>
            setForm({
              ...form,
              coverage_type: v as
                "count" | "linear" | "area" | "volume" | "weight",
            })
          }
          options={Object.entries(COVERAGE_TYPE_LABELS)}
        />
        <Input
          label="Coverage Value"
          type="number"
          value={String(form.coverage_value)}
          onChange={(v) => setForm({ ...form, coverage_value: Number(v) })}
        />
        <Input
          label="Coverage Unit"
          value={form.coverage_unit}
          onChange={(v) => setForm({ ...form, coverage_unit: v })}
        />
        <Input
          label="Coats"
          type="number"
          value={String(form.coverage_coats)}
          onChange={(v) => setForm({ ...form, coverage_coats: Number(v) })}
        />
        <Input
          label="Package Size"
          type="number"
          value={String(form.package_size)}
          onChange={(v) => setForm({ ...form, package_size: Number(v) })}
        />
        <Input
          label="Package Unit"
          value={form.package_unit}
          onChange={(v) => setForm({ ...form, package_unit: v })}
        />
        <Input
          label="Quantity Unit"
          value={form.quantity_unit}
          onChange={(v) => setForm({ ...form, quantity_unit: v })}
        />
        <Input
          label="Waste %"
          type="number"
          value={String(form.default_waste_percent)}
          onChange={(v) =>
            setForm({ ...form, default_waste_percent: Number(v) })
          }
        />
        <Input
          label="Market"
          value={form.market_code}
          onChange={(v) => setForm({ ...form, market_code: v })}
        />
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button
          variant="ghost"
          onClick={onClose}
          className="rounded-md px-3 py-1.5 text-sm text-muted-foreground"
        >
          {t("Cancel")}
        </Button>
        <Button
          variant="default"
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-1 rounded-md px-3 py-1.5 text-sm"
        >
          {saving ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : (
            <Save aria-hidden="true" className="h-4 w-4" />
          )}{" "}
          Save
        </Button>
      </div>
    </div>
  );
}

// ============================================================
// ROOF TAB
// ============================================================

function RoofTab() {
  const { t } = useLanguage();
  const [materials, setMaterials] = useState<EmRoofMaterial[]>([]);
  const [sections, setSections] = useState<EmRoofSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<"materials" | "sections">("materials");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [m, s] = await Promise.all([
        fetchRoofMaterials(),
        fetchRoofSections(),
      ]);
      setMaterials(m);
      setSections(s);
    } catch (e) {
      console.error(e);
      setLoadError(errorMessage(e, "Failed to load roof specifications."));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading)
    return <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />;

  return (
    <div>
      {loadError && <TabErrorBanner message={loadError} onRetry={load} />}
      <div className="mb-4 flex gap-1">
        <Button
          variant="ghost"
          onClick={() => setSubTab("materials")}
          className={classNames(
            "rounded-md px-3 py-1.5 text-sm",
            subTab === "materials"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground",
          )}
        >
          {t("Materials")}
        </Button>
        <Button
          variant="ghost"
          onClick={() => setSubTab("sections")}
          className={classNames(
            "rounded-md px-3 py-1.5 text-sm",
            subTab === "sections"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground",
          )}
        >
          {t("Sections & Pitch")}
        </Button>
      </div>

      {subTab === "materials" && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border dark:border-white/10 text-left">
                <th className="px-3 py-2">{t("Material")}</th>
                <th className="px-3 py-2">{t("Brand")}</th>
                <th className="px-3 py-2">{t("Category")}</th>
                <th className="px-3 py-2">{t("Coverage")}</th>
                <th className="px-3 py-2">{t("Package")}</th>
                <th className="px-3 py-2">Waste %</th>
                <th className="px-3 py-2">{t("Approved")}</th>
              </tr>
            </thead>
            <tbody>
              {materials.map((m) => (
                <tr
                  key={m.id}
                  className="border-b border-border/50 dark:border-white/5"
                >
                  <td className="px-3 py-2 font-medium">{m.material_name}</td>
                  <td className="px-3 py-2">{m.brand || ""}</td>
                  <td className="px-3 py-2">{m.category}</td>
                  <td className="px-3 py-2">
                    {m.coverage_value} {m.coverage_unit}
                  </td>
                  <td className="px-3 py-2">
                    {m.package_size} {m.package_unit}
                  </td>
                  <td className="px-3 py-2">{m.default_waste_percent}%</td>
                  <td className="px-3 py-2">
                    {m.is_approved ? (
                      <Check
                        aria-hidden="true"
                        className="h-4 w-4 text-green-600"
                      />
                    ) : (
                      <Ban className="h-4 w-4 text-muted-foreground" />
                    )}
                  </td>
                </tr>
              ))}
              {!loadError && materials.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-3 py-8 text-center text-muted-foreground"
                  >
                    {t("No roof materials configured")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {subTab === "sections" && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border dark:border-white/10 text-left">
                <th className="px-3 py-2">{t("Section")}</th>
                <th className="px-3 py-2">{t("Type")}</th>
                <th className="px-3 py-2">{t("Pitch")}</th>
                <th className="px-3 py-2">Flat?</th>
                <th className="px-3 py-2">Default L×W</th>
                <th className="px-3 py-2">{t("Overhang")}</th>
                <th className="px-3 py-2">{t("Area Factor")}</th>
              </tr>
            </thead>
            <tbody>
              {sections.map((s) => (
                <tr
                  key={s.id}
                  className="border-b border-border/50 dark:border-white/5"
                >
                  <td className="px-3 py-2 font-medium">{s.section_name}</td>
                  <td className="px-3 py-2">{s.roof_type}</td>
                  <td className="px-3 py-2">
                    {s.is_flat
                      ? "Flat"
                      : `${s.pitch_value}:${s.pitch_ratio_run} (${s.pitch_type})`}
                  </td>
                  <td className="px-3 py-2">{s.is_flat ? "Yes" : "No"}</td>
                  <td className="px-3 py-2">
                    {s.default_length ?? ""} × {s.default_width ?? ""}
                  </td>
                  <td className="px-3 py-2">{s.default_overhang}m</td>
                  <td className="px-3 py-2">{s.area_factor}</td>
                </tr>
              ))}
              {!loadError && sections.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-3 py-8 text-center text-muted-foreground"
                  >
                    {t("No roof sections configured")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ============================================================
// WASTE TAB
// ============================================================

function WasteTab() {
  const { t } = useLanguage();
  const [configs, setConfigs] = useState<EmWasteConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setConfigs(await fetchWasteConfigs());
    } catch (e) {
      console.error(e);
      setLoadError(errorMessage(e, "Failed to load waste configurations."));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading)
    return <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />;

  return (
    <div>
      {loadError && <TabErrorBanner message={loadError} onRetry={load} />}
      <div className="mb-4 rounded-md bg-blue-50 px-4 py-2 text-sm text-blue-800 dark:bg-blue-900/20 dark:text-blue-300">
        Waste is resolved by hierarchy: Global → Country → Market → Category →
        Rule. More specific scopes override less specific ones.
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border dark:border-white/10 text-left">
              <th className="px-3 py-2">{t("Scope")}</th>
              <th className="px-3 py-2">{t("Country")}</th>
              <th className="px-3 py-2">{t("Market")}</th>
              <th className="px-3 py-2">{t("Category")}</th>
              <th className="px-3 py-2">Waste %</th>
              <th className="px-3 py-2">{t("Override")}</th>
              <th className="px-3 py-2">{t("Source")}</th>
              <th className="px-3 py-2">{t("Description")}</th>
            </tr>
          </thead>
          <tbody>
            {configs.map((c) => (
              <tr
                key={c.id}
                className="border-b border-border/50 dark:border-white/5"
              >
                <td className="px-3 py-2">
                  {SCOPE_LEVEL_LABELS[c.scope_level]}
                </td>
                <td className="px-3 py-2">{c.country_code || ""}</td>
                <td className="px-3 py-2">{c.market_code || ""}</td>
                <td className="px-3 py-2">{c.material_category || ""}</td>
                <td className="px-3 py-2 font-semibold">{c.waste_percent}%</td>
                <td className="px-3 py-2">
                  {c.is_override ? (
                    <Check
                      aria-hidden="true"
                      className="h-4 w-4 text-amber-600"
                    />
                  ) : (
                    ""
                  )}
                </td>
                <td className="px-3 py-2">{c.source || ""}</td>
                <td className="px-3 py-2">{c.description || ""}</td>
              </tr>
            ))}
            {!loadError && configs.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="px-3 py-8 text-center text-muted-foreground"
                >
                  {t("No waste configurations")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================
// AI VERIFICATION TAB
// ============================================================

function AiTab() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { error: notifyError } = useToast();
  const [items, setItems] = useState<EmAiVerificationState[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<AiVerificationState | "">("");
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    setLoadError(null);
    try {
      const next = await fetchAiVerifications(filter || undefined);
      if (seq !== loadSeq.current) return;
      setItems(next);
    } catch (e) {
      if (seq !== loadSeq.current) return;
      console.error(e);
      setLoadError(errorMessage(e, "Failed to load AI verifications."));
    }
    if (seq === loadSeq.current) setLoading(false);
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleStateChange(id: string, newState: AiVerificationState) {
    try {
      await updateAiVerificationState(id, newState, user?.id ?? "");
      await load();
    } catch (e) {
      console.error(e);
      notifyError(errorMessage(e, "Failed to update AI verification state."));
    }
  }

  if (loading)
    return <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />;

  return (
    <div>
      {loadError && <TabErrorBanner message={loadError} onRetry={load} />}
      <div className="mb-4 flex gap-2">
        <select
          aria-label="Filter AI verification state"
          value={filter}
          onChange={(e) =>
            setFilter(e.target.value as AiVerificationState | "")
          }
          className="rounded-md border border-border px-3 py-1.5 text-sm dark:border-white/10 dark:bg-background"
        >
          <option value="">{t("All States")}</option>
          {Object.entries(AI_VERIFICATION_STATE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border dark:border-white/10 text-left">
              <th className="px-3 py-2">{t("Type")}</th>
              <th className="px-3 py-2">{t("State")}</th>
              <th className="px-3 py-2">{t("AI Confidence")}</th>
              <th className="px-3 py-2">{t("Flags")}</th>
              <th className="px-3 py-2">{t("Reviewed")}</th>
              <th className="px-3 py-2">{t("Created")}</th>
              <th className="px-3 py-2">{t("Actions")}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={item.id}
                className="border-b border-border/50 dark:border-white/5"
              >
                <td className="px-3 py-2">{item.measurement_type}</td>
                <td className="px-3 py-2">
                  <span
                    className={classNames(
                      "rounded px-2 py-0.5 text-xs font-medium",
                      item.state === "verified" ||
                        item.state === "auto_verified"
                        ? "bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400"
                        : item.state === "flagged"
                          ? "bg-amber-100 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400"
                          : item.state === "rejected"
                            ? "bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-400"
                            : "bg-muted text-muted-foreground dark:bg-card-foreground/90 dark:text-muted-foreground",
                    )}
                  >
                    {AI_VERIFICATION_STATE_LABELS[item.state]}
                  </span>
                </td>
                <td className="px-3 py-2">
                  {item.ai_confidence !== null && item.ai_confidence !== undefined
                    ? `${item.ai_confidence}%`
                    : ""}
                </td>
                <td className="px-3 py-2">{item.ai_flags?.join(", ") || ""}</td>
                <td className="px-3 py-2">
                  {item.reviewed_at
                    ? new Date(item.reviewed_at).toLocaleDateString()
                    : ""}
                </td>
                <td className="px-3 py-2">
                  {new Date(item.created_at).toLocaleDateString()}
                </td>
                <td className="px-3 py-2">
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      onClick={() => handleStateChange(item.id, "verified")}
                      title={t("Verify")}
                      className="rounded p-1 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20"
                    >
                      <Check aria-hidden="true" className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => handleStateChange(item.id, "flagged")}
                      title={t("Flag")}
                      className="rounded p-1 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20"
                    >
                      <AlertTriangle className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => handleStateChange(item.id, "rejected")}
                      title={t("Reject")}
                      className="rounded p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                    >
                      <Ban className="h-4 w-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {!loadError && items.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="px-3 py-8 text-center text-muted-foreground"
                >
                  {t("No AI verifications")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================
// RULE METADATA TAB
// ============================================================

function RulesTab() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { error: notifyError } = useToast();
  const [items, setItems] = useState<EmRuleMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setItems(await fetchRuleMetadata());
    } catch (e) {
      console.error(e);
      setLoadError(errorMessage(e, "Failed to load rule metadata."));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleVerify(id: string) {
    try {
      await verifyRuleMetadata(id, user?.id ?? "");
      await load();
    } catch (e) {
      console.error(e);
      notifyError(errorMessage(e, "Failed to verify rule metadata."));
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this rule metadata?")) return;
    try {
      await deleteRuleMetadata(id);
      await load();
    } catch (e) {
      console.error(e);
      notifyError(errorMessage(e, "Failed to delete rule metadata."));
    }
  }

  if (loading)
    return <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />;

  return (
    <div>
      {loadError && <TabErrorBanner message={loadError} onRetry={load} />}
      <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border dark:border-white/10 text-left">
            <th className="px-3 py-2">{t("Rule ID")}</th>
            <th className="px-3 py-2">{t("Name")}</th>
            <th className="px-3 py-2">{t("Version")}</th>
            <th className="px-3 py-2">{t("Source")}</th>
            <th className="px-3 py-2">{t("Reference")}</th>
            <th className="px-3 py-2">{t("Verified")}</th>
            <th className="px-3 py-2">{t("Actions")}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr
              key={item.id}
              className="border-b border-border/50 dark:border-white/5"
            >
              <td className="px-3 py-2 font-mono text-xs">{item.rule_id}</td>
              <td className="px-3 py-2">{item.rule_name}</td>
              <td className="px-3 py-2">{item.rule_version}</td>
              <td className="px-3 py-2">
                {RULE_SOURCE_TYPE_LABELS[item.source_type]}
                {item.source_name ? ` (${item.source_name})` : ""}
              </td>
              <td className="px-3 py-2">
                {item.reference_doc
                  ? `${item.reference_doc}${item.reference_page ? ` p.${item.reference_page}` : ""}`
                  : ""}
              </td>
              <td className="px-3 py-2">
                {item.is_verified ? (
                  <Check
                    aria-hidden="true"
                    className="h-4 w-4 text-green-600"
                  />
                ) : (
                  <Ban className="h-4 w-4 text-muted-foreground" />
                )}
              </td>
              <td className="px-3 py-2">
                <div className="flex gap-1">
                  {!item.is_verified && (
                    <Button
                      variant="ghost"
                      onClick={() => handleVerify(item.id)}
                      title={t("Verify")}
                      className="rounded p-1 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20"
                    >
                      <Check aria-hidden="true" className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    onClick={() => handleDelete(item.id)}
                    title={t("Delete")}
                    className="rounded p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </Button>
                </div>
              </td>
            </tr>
          ))}
          {!loadError && items.length === 0 && (
            <tr>
              <td
                colSpan={7}
                className="px-3 py-8 text-center text-muted-foreground"
              >
                {t("No rule metadata")}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      </div>
    </div>
  );
}

// ============================================================
// ENGINE SETTINGS TAB
// ============================================================

function SettingsTab() {
  const { error: notifyError } = useToast();
  const { t } = useLanguage();
  const [items, setItems] = useState<EmEngineSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setItems(await fetchEngineSettings());
    } catch (e) {
      console.error(e);
      setLoadError(errorMessage(e, "Failed to load engine settings."));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSave(key: string) {
    try {
      const value = editing[key];
      let parsed: unknown = value;
      try {
        parsed = JSON.parse(value);
      } catch {
        /* keep as string */
      }
      await updateEngineSetting(key, parsed);
      setEditing((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      await load();
    } catch (e) {
      console.error(e);
      notifyError("Failed to save");
    }
  }

  function handleCancel(key: string) {
    setEditing((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  if (loading)
    return <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />;

  return (
    <div>
      {loadError && <TabErrorBanner message={loadError} onRetry={load} />}
      <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border dark:border-white/10 text-left">
            <th className="px-3 py-2">{t("Key")}</th>
            <th className="px-3 py-2">{t("Category")}</th>
            <th className="px-3 py-2">{t("Value")}</th>
            <th className="px-3 py-2">{t("Type")}</th>
            <th className="px-3 py-2">{t("Editable")}</th>
            <th className="px-3 py-2">{t("Actions")}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr
              key={item.id}
              className="border-b border-border/50 dark:border-white/5"
            >
              <td className="px-3 py-2 font-mono text-xs">
                {item.setting_key}
              </td>
              <td className="px-3 py-2">
                {SETTING_CATEGORY_LABELS[item.category] || item.category}
              </td>
              <td className="px-3 py-2">
                {editing[item.setting_key] !== undefined ? (
                  <input
                    aria-label={`Value for ${item.setting_key}`}
                    type="text"
                    value={editing[item.setting_key]}
                    onChange={(e) =>
                      setEditing((prev) => ({
                        ...prev,
                        [item.setting_key]: e.target.value,
                      }))
                    }
                    className="w-full rounded border border-border px-2 py-0.5 text-sm dark:border-white/10 dark:bg-background"
                  />
                ) : (
                  JSON.stringify(item.setting_value)
                )}
              </td>
              <td className="px-3 py-2">{item.setting_type}</td>
              <td className="px-3 py-2">
                {item.is_editable ? (
                  <Check
                    aria-hidden="true"
                    className="h-4 w-4 text-green-600"
                  />
                ) : (
                  <Ban className="h-4 w-4 text-muted-foreground" />
                )}
              </td>
              <td className="px-3 py-2">
                {item.is_editable &&
                  (editing[item.setting_key] !== undefined ? (
                    <div className="flex gap-1">
                      <Button
                        aria-label={`Save ${item.setting_key}`}
                        variant="ghost"
                        onClick={() => handleSave(item.setting_key)}
                        className="rounded p-1 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20"
                      >
                        <Save aria-hidden="true" className="h-4 w-4" />
                      </Button>
                      <Button
                        aria-label={`Cancel ${item.setting_key}`}
                        variant="ghost"
                        onClick={() => handleCancel(item.setting_key)}
                        className="rounded p-1 text-muted-foreground hover:bg-muted dark:hover:bg-card-foreground/90"
                      >
                        <X aria-hidden="true" className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      aria-label={`Edit ${item.setting_key}`}
                      variant="ghost"
                      onClick={() =>
                        setEditing((prev) => ({
                          ...prev,
                          [item.setting_key]: JSON.stringify(
                            item.setting_value,
                          ),
                        }))
                      }
                      className="rounded p-1 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                  ))}
              </td>
            </tr>
          ))}
          {!loadError && items.length === 0 && (
            <tr>
              <td
                colSpan={6}
                className="px-3 py-8 text-center text-muted-foreground"
              >
                {t("No engine settings configured")}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      </div>
    </div>
  );
}

// ============================================================
// MARKET ACTIVATION TAB
// ============================================================

function MarketsTab() {
  const { t } = useLanguage();
  const { error: notifyError } = useToast();
  const [markets, setMarkets] = useState<
    { country_code: string; country_name: string; status: string }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setMarkets(await fetchMarketActivationStatus());
    } catch (e) {
      console.error(e);
      setLoadError(errorMessage(e, "Failed to load market status."));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleToggle(code: string, currentStatus: string) {
    const newStatus = currentStatus === "active" ? "coming_soon" : "active";
    if (code !== "NG" && newStatus === "active") {
      if (
        !confirm(
          `Activate ${code}? Ensure all rules and market data are configured and approved first.`,
        )
      )
        return;
    }
    try {
      await toggleMarketActivation(
        code,
        newStatus as "active" | "coming_soon" | "unsupported" | "test_only",
      );
      await load();
    } catch (e) {
      console.error(e);
      notifyError(errorMessage(e, `Failed to update market ${code}.`));
    }
  }

  if (loading)
    return <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />;

  return (
    <div>
      {loadError && <TabErrorBanner message={loadError} onRetry={load} />}
      <div className="mb-4 rounded-md bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
        ⚠️ Activating a market requires fully configured and approved rules,
        material profiles, and pricing data. Do NOT activate international
        markets prematurely.
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border dark:border-white/10 text-left">
              <th className="px-3 py-2">{t("Code")}</th>
              <th className="px-3 py-2">{t("Country")}</th>
              <th className="px-3 py-2">{t("Status")}</th>
              <th className="px-3 py-2">{t("Actions")}</th>
            </tr>
          </thead>
          <tbody>
            {markets.map((m) => (
              <tr
                key={m.country_code}
                className="border-b border-border/50 dark:border-white/5"
              >
                <td className="px-3 py-2 font-mono">{m.country_code}</td>
                <td className="px-3 py-2 font-medium">{m.country_name}</td>
                <td className="px-3 py-2">
                  <span
                    className={classNames(
                      "rounded px-2 py-0.5 text-xs font-medium",
                      m.status === "active"
                        ? "bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400"
                        : m.status === "coming_soon"
                          ? "bg-blue-100 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400"
                          : "bg-muted text-muted-foreground dark:bg-card-foreground/90 dark:text-muted-foreground",
                    )}
                  >
                    {m.status}
                  </span>
                </td>
                <td className="px-3 py-2">
                  {m.country_code === "NG" ? (
                    <span className="text-xs text-muted-foreground">
                      {t("Default market")}
                    </span>
                  ) : (
                    <Button
                      variant="ghost"
                      onClick={() => handleToggle(m.country_code, m.status)}
                      className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-brand-purple hover:bg-primary/10"
                    >
                      <Power className="h-3 w-3" />
                      {m.status === "active" ? "Deactivate" : "Activate"}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
            {!loadError && markets.length === 0 && (
              <tr>
                <td
                  colSpan={4}
                  className="px-3 py-8 text-center text-muted-foreground"
                >
                  {t("No market profiles")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================
// SHARED UI HELPERS
// ============================================================

function Input({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-muted-foreground dark:text-muted-foreground">
        {label}
      </label>
      <input
        aria-label={label}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-border px-2 py-1 text-sm dark:border-white/10 dark:bg-background"
      />
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-muted-foreground dark:text-muted-foreground">
        {label}
      </label>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-border px-2 py-1 text-sm dark:border-white/10 dark:bg-background"
      >
        {options.map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </div>
  );
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

function TabErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-900 dark:bg-red-900/20 dark:text-red-300"
    >
      <span>{message}</span>
      <Button
        variant="ghost"
        onClick={onRetry}
        className="rounded-md px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 dark:text-red-200 dark:hover:bg-red-900/40"
      >
        Try again
      </Button>
    </div>
  );
}
