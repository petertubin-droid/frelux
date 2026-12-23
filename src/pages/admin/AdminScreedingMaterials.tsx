import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Save,
  Loader2,
  AlertCircle,
  Layers,
  Paintbrush,
  Package,
  PaintBucket,
  Droplets,
  Globe2,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  AdminHeader,
  AdminCard,
  AdminField,
  StateMessage,
  Toggle,
  AdminInput,
  AdminButton,
} from "@/components/admin/AdminUi";
import { formatCurrency } from "@/lib/utils";
import type { DbScreedingSystemConfig } from "@/types/database";
import { getSafeError } from "@/lib/safeError";
import { useLanguage } from "@/lib/i18n";

type SystemType = DbScreedingSystemConfig["system_type"];

const SYSTEM_LABEL: Record<SystemType, string> = {
  putty: "Putty",
  white_cement_paint: "White Cement + Paint",
};

/** Rows written before the market column existed are Nigerian. */
function screedRowMarket(row: Pick<DbScreedingSystemConfig, "market">) {
  return (row.market || "NG").trim().toUpperCase() || "NG";
}

/**
 * The row an admin edits for one market and system: the active row
 * (the one the calculator reads; the database allows only one), or,
 * when the system is switched off, the most recently updated inactive
 * row, so it can be found and switched back on.
 */
function pickScreedRow(
  rows: DbScreedingSystemConfig[],
  market: string,
  systemType: SystemType,
): DbScreedingSystemConfig | null {
  const matches = rows.filter(
    (r) => r.system_type === systemType && screedRowMarket(r) === market,
  );
  if (matches.length === 0) return null;
  const active = matches.find((r) => r.is_active);
  if (active) return active;
  return [...matches].sort((a, b) =>
    String(b.updated_at ?? "").localeCompare(String(a.updated_at ?? "")),
  )[0];
}

function marketList(rows: DbScreedingSystemConfig[]): string[] {
  const set = new Set(rows.map(screedRowMarket));
  return [...set].sort((a, b) =>
    a === "NG" ? -1 : b === "NG" ? 1 : a.localeCompare(b),
  );
}

export default function AdminScreedingMaterials() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<SystemType>("putty");
  const [rows, setRows] = useState<DbScreedingSystemConfig[]>([]);
  const [market, setMarket] = useState("NG");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Unsaved edits per row id. Switching markets unmounts the panels, so
  // their drafts live here and come back when the admin returns.
  const draftsRef = useRef(new Map<string, PanelDraft>());
  const [dirtyIds, setDirtyIds] = useState<string[]>([]);

  const handleDraftChange = useCallback(
    (id: string, draft: PanelDraft, dirty: boolean) => {
      if (dirty) draftsRef.current.set(id, draft);
      else draftsRef.current.delete(id);
      setDirtyIds((prev) => {
        const has = prev.includes(id);
        if (dirty === has) return prev;
        return dirty ? [...prev, id] : prev.filter((x) => x !== id);
      });
    },
    [],
  );

  // Closing or reloading the tab would lose drafts: ask the browser to warn.
  useEffect(() => {
    if (dirtyIds.length === 0) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirtyIds.length]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      // Every row, active or not: a system an admin switched off must
      // stay reachable here, or it can never be switched back on.
      const { data, error: queryError } = await supabase
        .from("screeding_system_config")
        .select("*")
        .order("sort_order", { ascending: true });
      if (queryError) throw queryError;
      const loaded = (data ?? []) as DbScreedingSystemConfig[];
      setRows(loaded);
      const markets = marketList(loaded);
      setMarket((current) =>
        markets.includes(current) ? current : (markets[0] ?? "NG"),
      );
    } catch (err) {
      setRows([]);
      setLoadError(
        getSafeError(err, "Failed to load screeding configuration."),
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markets = useMemo(() => marketList(rows), [rows]);
  const puttyConfig = pickScreedRow(rows, market, "putty");
  const mixConfig = pickScreedRow(rows, market, "white_cement_paint");
  const unsavedRows = rows.filter((r) => dirtyIds.includes(r.id));
  const unsavedMarkets = new Set(unsavedRows.map(screedRowMarket));

  async function saveConfig(
    config: DbScreedingSystemConfig,
    updates: Record<string, unknown>,
  ): Promise<DbScreedingSystemConfig | null> {
    if (savingRef.current) return null;
    savingRef.current = true;
    setSaving(true);
    setSaveMsg(null);
    setSaveError(null);
    const where = `${config.display_name} (${screedRowMarket(config)})`;
    try {
      const { data, error: updateError } = await supabase
        .from("screeding_system_config")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", config.id)
        .select("*");
      if (updateError) throw updateError;
      const fresh = (Array.isArray(data) ? data[0] : data) as
        DbScreedingSystemConfig | null | undefined;
      if (!fresh) {
        // RLS refusals come back as "no error, no row".
        setSaveError(
          `${where} was not saved: the database changed no row. Your account may not be allowed to edit this configuration.`,
        );
        return null;
      }
      setRows((prev) =>
        prev.map((r) => (r.id === fresh.id ? { ...r, ...fresh } : r)),
      );
      setSaveMsg(
        `${fresh.display_name} (${screedRowMarket(fresh)}) configuration saved.`,
      );
      return fresh;
    } catch (err) {
      setSaveError(
        `Could not save ${where}. ${getSafeError(err, "Please try again.")}`,
      );
      return null;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (loading)
    return (
      <StateMessage
        type="loading"
        title={t("Loading…")}
        message="Fetching screeding material system configurations."
      />
    );

  const header = (
    <AdminHeader
      title={t("Screeding Engine Configuration")}
      subtitle="Configure the screeding material systems that drive the Screeding Calculator and Cost Estimator. All values are database-driven and take effect immediately."
    />
  );

  if (loadError)
    return (
      <>
        {header}
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {loadError} Nothing is shown so stale or missing values are not
            mistaken for the live configuration.
          </span>
        </div>
        <AdminButton type="button" onClick={() => load()}>
          Try again
        </AdminButton>
      </>
    );

  return (
    <>
      {header}

      {saveError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          {saveError}
        </div>
      )}

      {saveMsg && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-accent-green/30 bg-accent-green/10 p-3 text-sm text-accent-green"
        >
          {saveMsg}
        </div>
      )}

      {markets.length > 0 && (
        <AdminCard className="mb-4 flex flex-wrap items-end gap-4 p-4">
          <div className="w-40">
            <AdminField label="Market">
              <select
                className="admin-input"
                value={market}
                onChange={(e) => {
                  setMarket(e.target.value);
                  setSaveMsg(null);
                  setSaveError(null);
                }}
              >
                {markets.map((m) => (
                  <option key={m} value={m}>
                    {unsavedMarkets.has(m) ? `${m} (unsaved changes)` : m}
                  </option>
                ))}
              </select>
            </AdminField>
          </div>
          <p className="flex items-center gap-1.5 pb-2 text-xs text-muted-foreground">
            <Globe2 aria-hidden="true" className="h-4 w-4" />
            Each market has its own surface-prep systems. You are editing the
            rows used for visitors in {market}.
          </p>
          {unsavedRows.length > 0 && (
            <p
              role="status"
              aria-label="Unsaved changes"
              className="basis-full text-xs text-amber-700 dark:text-amber-400"
            >
              Unsaved changes:{" "}
              {unsavedRows
                .map(
                  (r) =>
                    `${SYSTEM_LABEL[r.system_type]} (${screedRowMarket(r)})`,
                )
                .join(", ")}
              . They are kept while you switch markets, but visitors only see
              them after you save each one.
            </p>
          )}
        </AdminCard>
      )}

      {/* Tab selector */}
      <div
        role="group"
        aria-label="Screeding system"
        className="mb-6 flex gap-2 border-b border-border dark:border-white/10"
      >
        <TabButton
          active={activeTab === "putty"}
          onClick={() => setActiveTab("putty")}
          icon={<PaintBucket aria-hidden="true" className="h-4 w-4" />}
          label={SYSTEM_LABEL.putty}
          unsaved={!!puttyConfig && dirtyIds.includes(puttyConfig.id)}
        />
        <TabButton
          active={activeTab === "white_cement_paint"}
          onClick={() => setActiveTab("white_cement_paint")}
          icon={<Paintbrush aria-hidden="true" className="h-4 w-4" />}
          label={SYSTEM_LABEL.white_cement_paint}
          unsaved={!!mixConfig && dirtyIds.includes(mixConfig.id)}
        />
      </div>

      {/* Both panels stay mounted so switching tabs keeps unsaved edits. */}
      <section aria-label="Putty settings" hidden={activeTab !== "putty"}>
        {puttyConfig ? (
          <SystemConfigPanel
            key={puttyConfig.id}
            config={puttyConfig}
            initialDraft={draftsRef.current.get(puttyConfig.id)}
            onDraftChange={handleDraftChange}
            onSave={(updates) => saveConfig(puttyConfig, updates)}
            saving={saving}
          />
        ) : (
          <StateMessage
            type="error"
            title={t("No configuration found")}
            message={`No Putty configuration exists for ${market}. Please run the latest migration.`}
          />
        )}
      </section>
      <section
        aria-label="White Cement + Paint settings"
        hidden={activeTab !== "white_cement_paint"}
      >
        {mixConfig ? (
          <SystemConfigPanel
            key={mixConfig.id}
            config={mixConfig}
            initialDraft={draftsRef.current.get(mixConfig.id)}
            onDraftChange={handleDraftChange}
            onSave={(updates) => saveConfig(mixConfig, updates)}
            saving={saving}
          />
        ) : (
          <StateMessage
            type="error"
            title={t("No configuration found")}
            message={`No White Cement + Screeding Paint configuration exists for ${market}. Please run the latest migration.`}
          />
        )}
      </section>
    </>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
  unsaved = false,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  unsaved?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold transition-colors border-b-2 ${
        active
          ? "border-primary text-primary"
          : "border-transparent text-muted-foreground hover:text-foreground dark:hover:text-primary-foreground"
      }`}
    >
      {icon}
      {label}
      {unsaved && (
        <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
          · unsaved
        </span>
      )}
    </button>
  );
}

// =========================================================
// Form helpers
// =========================================================

type MaterialKey = "putty" | "paint" | "cement" | "extra";

interface MaterialSlot {
  key: MaterialKey;
  title: string;
  icon: React.ReactNode;
  defaultName: string;
  defaultQuantity: number;
  defaultUnit: string;
  quantityLabel: string;
  quantityHint: string;
  unitHint: string;
  nameHint?: string;
  optional?: boolean;
}

const icon = (C: typeof Package) => (
  <C aria-hidden="true" className="h-5 w-5 text-brand-purple" />
);

const SLOTS: Record<SystemType, MaterialSlot[]> = {
  putty: [
    {
      key: "putty",
      title: "Putty Material",
      icon: icon(Package),
      defaultName: "Putty",
      defaultQuantity: 2,
      defaultUnit: "bucket",
      quantityLabel: "Required quantity per coverage area",
      quantityHint: "Buckets needed per coverage area",
      unitHint: "e.g. bucket, bag, kg",
    },
  ],
  white_cement_paint: [
    {
      key: "paint",
      title: "Screeding Paint",
      icon: icon(Paintbrush),
      defaultName: "Screeding Paint",
      defaultQuantity: 2,
      defaultUnit: "bucket",
      quantityLabel: "Quantity per coverage area",
      quantityHint: "Buckets needed per coverage area",
      unitHint: "e.g. bucket",
    },
    {
      key: "cement",
      title: "White Cement",
      icon: icon(Package),
      defaultName: "White Cement",
      defaultQuantity: 1,
      defaultUnit: "bag",
      quantityLabel: "Quantity per coverage area",
      quantityHint: "Bags needed per coverage area",
      unitHint: "e.g. bag",
    },
    {
      key: "extra",
      title: "Extra Material (e.g. Bond)",
      icon: icon(Droplets),
      defaultName: "Bond",
      defaultQuantity: 1,
      defaultUnit: "bucket",
      quantityLabel: "Quantity per coverage area",
      quantityHint: "Units needed per coverage area",
      unitHint: "e.g. litre, bucket",
      nameHint: "e.g. Bond, Wall Primer",
      optional: true,
    },
  ],
};

interface MaterialDraft {
  name: string;
  quantity: string;
  unit: string;
  price: string;
}

const numText = (v: number | string | null | undefined, fallback = "") =>
  v == null || v === "" ? fallback : String(Number(v));

function initialMaterial(
  config: DbScreedingSystemConfig,
  slot: MaterialSlot,
): MaterialDraft {
  const c = config as unknown as Record<string, unknown>;
  return {
    name: (c[`${slot.key}_name`] as string | null) ?? slot.defaultName,
    quantity: numText(
      c[`${slot.key}_quantity`] as number | null,
      String(slot.defaultQuantity),
    ),
    unit: (c[`${slot.key}_unit`] as string | null) ?? slot.defaultUnit,
    price: numText(c[`${slot.key}_price_per_unit`] as number | null),
  };
}

/** Everything an admin can type into one system panel, as typed. */
interface PanelDraft {
  displayName: string;
  description: string;
  coverageArea: string;
  coverageUnit: string;
  defaultCoats: string;
  wastePct: string;
  materials: Record<MaterialKey, MaterialDraft>;
  extraEnabled: boolean;
  currency: string;
  currencySymbol: string;
  roundingRule: DbScreedingSystemConfig["rounding_rule"];
  isActive: boolean;
}

function draftFromConfig(config: DbScreedingSystemConfig): PanelDraft {
  return {
    displayName: config.display_name,
    description: config.description ?? "",
    coverageArea: numText(config.coverage_area_m2),
    coverageUnit: config.coverage_unit,
    defaultCoats: numText(config.default_coats),
    wastePct: numText(config.waste_percentage),
    materials: Object.fromEntries(
      SLOTS[config.system_type].map((s) => [s.key, initialMaterial(config, s)]),
    ) as Record<MaterialKey, MaterialDraft>,
    extraEnabled: config.extra_enabled === true,
    currency: config.currency,
    currencySymbol: config.currency_symbol,
    roundingRule: config.rounding_rule,
    isActive: config.is_active,
  };
}

/** Parses a typed number; blank is reported as `null`. */
function parseNumber(raw: string): number | null | typeof NaN {
  const s = raw.trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

type Errors = Record<string, string>;

// =========================================================
// System configuration panel (Putty, White Cement + Paint)
// =========================================================
function SystemConfigPanel({
  config,
  initialDraft,
  onDraftChange,
  onSave,
  saving,
}: {
  config: DbScreedingSystemConfig;
  /** Unsaved edits from an earlier visit to this market, if any. */
  initialDraft?: PanelDraft;
  onDraftChange: (id: string, draft: PanelDraft, dirty: boolean) => void;
  onSave: (
    updates: Record<string, unknown>,
  ) => Promise<DbScreedingSystemConfig | null>;
  saving: boolean;
}) {
  const { t } = useLanguage();
  const system = config.system_type;
  const slots = SLOTS[system];
  const market = screedRowMarket(config);
  const isPutty = system === "putty";

  const [start] = useState(() => initialDraft ?? draftFromConfig(config));
  const [displayName, setDisplayName] = useState(start.displayName);
  const [description, setDescription] = useState(start.description);
  const [coverageArea, setCoverageArea] = useState(start.coverageArea);
  const [coverageUnit, setCoverageUnit] = useState(start.coverageUnit);
  const [defaultCoats, setDefaultCoats] = useState(start.defaultCoats);
  const [wastePct, setWastePct] = useState(start.wastePct);
  const [materials, setMaterials] = useState(start.materials);
  const [extraEnabled, setExtraEnabled] = useState(start.extraEnabled);
  const [currency, setCurrency] = useState(start.currency);
  const [currencySymbol, setCurrencySymbol] = useState(start.currencySymbol);
  const [roundingRule, setRoundingRule] = useState(start.roundingRule);
  const [isActive, setIsActive] = useState(start.isActive);
  const [errors, setErrors] = useState<Errors>({});

  const draft: PanelDraft = {
    displayName,
    description,
    coverageArea,
    coverageUnit,
    defaultCoats,
    wastePct,
    materials,
    extraEnabled,
    currency,
    currencySymbol,
    roundingRule,
    isActive,
  };
  const draftKey = JSON.stringify(draft);
  const savedKey = JSON.stringify(draftFromConfig(config));
  const draftRef = useRef(draft);
  draftRef.current = draft;
  useEffect(() => {
    onDraftChange(config.id, draftRef.current, draftKey !== savedKey);
  }, [config.id, draftKey, savedKey, onDraftChange]);

  function applyDraft(d: PanelDraft) {
    setDisplayName(d.displayName);
    setDescription(d.description);
    setCoverageArea(d.coverageArea);
    setCoverageUnit(d.coverageUnit);
    setDefaultCoats(d.defaultCoats);
    setWastePct(d.wastePct);
    setMaterials(d.materials);
    setExtraEnabled(d.extraEnabled);
    setCurrency(d.currency);
    setCurrencySymbol(d.currencySymbol);
    setRoundingRule(d.roundingRule);
    setIsActive(d.isActive);
  }

  function setMaterial(key: MaterialKey, patch: Partial<MaterialDraft>) {
    setMaterials((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  }

  function validate(): { errors: Errors; updates: Record<string, unknown> } {
    const errs: Errors = {};
    const updates: Record<string, unknown> = {};

    if (!displayName.trim()) errs.displayName = "Enter a display name.";

    const area = parseNumber(coverageArea);
    if (area == null || Number.isNaN(area) || area <= 0)
      errs.coverageArea =
        "Coverage area must be a number above 0 m². The calculator divides by it, so 0 would be saved as 0.01 m² and multiply every quantity.";

    const coats = parseNumber(defaultCoats);
    if (
      coats == null ||
      Number.isNaN(coats) ||
      !Number.isInteger(coats) ||
      coats < 1 ||
      coats > 10
    )
      errs.defaultCoats = "Default coats must be a whole number from 1 to 10.";

    const waste = parseNumber(wastePct);
    if (waste == null || Number.isNaN(waste) || waste < 0 || waste > 100)
      errs.wastePct = "Waste must be between 0 and 100%.";

    if (!coverageUnit.trim()) errs.coverageUnit = "Enter the coverage unit.";

    for (const slot of slots) {
      const m = materials[slot.key];
      const enabled = !slot.optional || extraEnabled;
      const qty = parseNumber(m.quantity);
      const price = parseNumber(m.price);
      if (enabled) {
        if (!m.name.trim())
          errs[`${slot.key}.name`] = `Enter a name for ${slot.title}.`;
        if (!m.unit.trim())
          errs[`${slot.key}.unit`] = `Enter the unit ${slot.title} is sold in.`;
        if (qty == null || Number.isNaN(qty) || qty <= 0)
          errs[`${slot.key}.quantity`] =
            "Quantity must be a number above 0, or the material is never quoted.";
        if (price != null && (Number.isNaN(price) || price < 0))
          errs[`${slot.key}.price`] =
            "Price must be 0 or more, or blank to use the market price book.";
      }
      const fallbackQty = slot.optional ? 0 : slot.defaultQuantity;
      updates[`${slot.key}_name`] =
        m.name.trim() || (slot.optional ? null : slot.defaultName);
      updates[`${slot.key}_quantity`] =
        qty != null && !Number.isNaN(qty) && qty >= 0 ? qty : fallbackQty;
      updates[`${slot.key}_unit`] = m.unit.trim() || slot.defaultUnit;
      updates[`${slot.key}_price_per_unit`] =
        price != null && !Number.isNaN(price) && price >= 0 ? price : null;
    }

    const code = currency.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code))
      errs.currency = "Use a three-letter currency code such as NGN or USD.";
    if (!currencySymbol.trim())
      errs.currencySymbol = "Enter a currency symbol.";

    Object.assign(updates, {
      display_name: displayName.trim(),
      description: description.trim() || null,
      coverage_area_m2: area,
      coverage_unit: coverageUnit.trim(),
      default_coats: coats,
      waste_percentage: waste,
      currency: code,
      currency_symbol: currencySymbol.trim(),
      rounding_rule: roundingRule,
      is_active: isActive,
    });
    if (!isPutty) updates.extra_enabled = extraEnabled;
    return { errors: errs, updates };
  }

  async function handleSave() {
    const { errors: errs, updates } = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    const fresh = await onSave(updates);
    // Show what was stored (e.g. "ngn" saved as "NGN") so the panel is clean.
    if (fresh) applyDraft(draftFromConfig(fresh));
  }

  const errorCount = Object.keys(errors).length;
  const priceLabel = (m: MaterialDraft) => {
    const p = parseNumber(m.price);
    return p == null || Number.isNaN(p)
      ? "price book"
      : `${formatCurrency(p, currencySymbol)}/${m.unit || "unit"}`;
  };

  return (
    <>
      <AdminCard className="mb-4 p-5">
        <div className="flex items-center gap-2">
          {isPutty ? icon(PaintBucket) : icon(Paintbrush)}
          <h2 className="text-sm font-bold text-foreground dark:text-primary-foreground">
            {isPutty
              ? t("Putty Material Configuration")
              : t("White Cement + Screeding Paint Configuration")}{" "}
            · {market}
          </h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground dark:text-muted-foreground">
          {isPutty
            ? "Configure the Putty screeding system. The calculator uses these values to determine how much Putty is needed based on wall surface area."
            : "Configure the combined White Cement and Screeding Paint system. Both materials are calculated from the same coverage rule."}
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <AdminField
            label="Display name"
            hint="Shown to users in the material selector"
            error={errors.displayName}
          >
            <AdminInput
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </AdminField>
          <AdminField label="Description" hint="Short description for users">
            <AdminInput
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </AdminField>
        </div>
        <div className="mt-2">
          <AdminField label="Active">
            <div className="mt-2">
              <Toggle
                srLabel="Active"
                checked={isActive}
                onChange={setIsActive}
              />
            </div>
          </AdminField>
          {!isActive && (
            <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
              While inactive, visitors in {market} get no {SYSTEM_LABEL[system]}{" "}
              option in the calculator. This row stays here so it can be
              switched back on.
            </p>
          )}
        </div>
      </AdminCard>

      <AdminCard className="mb-4 p-5">
        <div className="flex items-center gap-2">
          {icon(Layers)}
          <h2 className="text-sm font-bold text-foreground dark:text-primary-foreground">
            {t("Coverage & Coating Rules")}
          </h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground dark:text-muted-foreground">
          {isPutty
            ? "The coverage rule defines how much area one unit group covers. Coats multiply the base requirement."
            : "For every coverage area, the configured quantities of Screeding Paint and White Cement are needed. Coats multiply the base requirement."}
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <AdminField
            label="Coverage area (m²)"
            hint="Area covered per unit group"
            error={errors.coverageArea}
          >
            <AdminInput
              type="number"
              min={0.01}
              step="0.5"
              value={coverageArea}
              onChange={(e) => setCoverageArea(e.target.value)}
            />
          </AdminField>
          <AdminField label="Coverage unit" error={errors.coverageUnit}>
            <AdminInput
              type="text"
              value={coverageUnit}
              onChange={(e) => setCoverageUnit(e.target.value)}
            />
          </AdminField>
          <AdminField
            label="Default coats"
            hint="Default number of coats"
            error={errors.defaultCoats}
          >
            <AdminInput
              type="number"
              min={1}
              max={10}
              value={defaultCoats}
              onChange={(e) => setDefaultCoats(e.target.value)}
            />
          </AdminField>
          <AdminField
            label="Waste percentage (%)"
            hint="Extra material allowance for waste"
            error={errors.wastePct}
          >
            <AdminInput
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={wastePct}
              onChange={(e) => setWastePct(e.target.value)}
            />
          </AdminField>
        </div>
      </AdminCard>

      {slots.map((slot) => {
        const m = materials[slot.key];
        const disabled = slot.optional && !extraEnabled;
        return (
          <AdminCard key={slot.key} className="mb-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {slot.icon}
                <h2 className="text-sm font-bold text-foreground dark:text-primary-foreground">
                  {t(slot.title)}
                </h2>
              </div>
              {slot.optional && (
                <Toggle
                  srLabel="Extra option"
                  checked={extraEnabled}
                  onChange={setExtraEnabled}
                />
              )}
            </div>
            {slot.optional && (
              <p className="mt-1 text-xs text-muted-foreground dark:text-muted-foreground">
                Optional third material calculated from the same coverage rule,
                e.g. Bond, glue or primer. Enable it to include it in the White
                Cement + Screeding Paint system. Nothing is shown to users while
                disabled.
              </p>
            )}
            <div
              role="group"
              aria-label={slot.title}
              className="mt-4 grid gap-4 sm:grid-cols-2"
            >
              <AdminField
                label="Material name"
                hint={slot.nameHint}
                error={errors[`${slot.key}.name`]}
              >
                <AdminInput
                  type="text"
                  value={m.name}
                  onChange={(e) =>
                    setMaterial(slot.key, { name: e.target.value })
                  }
                  disabled={disabled}
                />
              </AdminField>
              <AdminField
                label={slot.quantityLabel}
                hint={slot.quantityHint}
                error={errors[`${slot.key}.quantity`]}
              >
                <AdminInput
                  type="number"
                  min={0}
                  step="0.5"
                  value={m.quantity}
                  onChange={(e) =>
                    setMaterial(slot.key, { quantity: e.target.value })
                  }
                  disabled={disabled}
                />
              </AdminField>
              <AdminField
                label="Unit"
                hint={slot.unitHint}
                error={errors[`${slot.key}.unit`]}
              >
                <AdminInput
                  type="text"
                  value={m.unit}
                  onChange={(e) =>
                    setMaterial(slot.key, { unit: e.target.value })
                  }
                  disabled={disabled}
                />
              </AdminField>
              <AdminField
                label="Price per unit"
                hint="Leave blank to use the market price book"
                error={errors[`${slot.key}.price`]}
              >
                {/* Text, not a number box: a number box can't be emptied,
                    and blank is how a price defers to the price book. */}
                <AdminInput
                  type="text"
                  inputMode="decimal"
                  value={m.price}
                  onChange={(e) =>
                    setMaterial(slot.key, { price: e.target.value })
                  }
                  disabled={disabled}
                />
              </AdminField>
            </div>
          </AdminCard>
        );
      })}

      <AdminCard className="mb-4 p-5">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-foreground dark:text-primary-foreground">
            {t("Currency & Rounding")}
          </h2>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-4">
          <AdminField label="Currency code" error={errors.currency}>
            <AdminInput
              type="text"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            />
          </AdminField>
          <AdminField label="Currency symbol" error={errors.currencySymbol}>
            <AdminInput
              type="text"
              value={currencySymbol}
              onChange={(e) => setCurrencySymbol(e.target.value)}
            />
          </AdminField>
          <AdminField label="Rounding rule">
            <select
              className="admin-input"
              value={roundingRule}
              onChange={(e) =>
                setRoundingRule(e.target.value as "ceil" | "none")
              }
            >
              <option value="ceil">{t("Round up (ceil)")}</option>
              <option value="none">{t("No rounding")}</option>
            </select>
          </AdminField>
        </div>
      </AdminCard>

      {errorCount > 0 && (
        <p role="alert" className="mb-3 text-sm text-red-600">
          Nothing was saved. Fix {errorCount}{" "}
          {errorCount === 1 ? "field" : "fields"} marked above first.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <AdminButton
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-5 py-2.5 text-sm"
        >
          {saving ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : (
            <Save aria-hidden="true" className="h-4 w-4" />
          )}
          {saving
            ? "Saving…"
            : isPutty
              ? "Save Putty Configuration"
              : "Save Configuration"}
        </AdminButton>
        <span className="text-xs text-muted-foreground">
          {isPutty
            ? `Current price: ${priceLabel(materials.putty)}`
            : `Paint: ${priceLabel(materials.paint)} · Cement: ${priceLabel(materials.cement)}`}
        </span>
      </div>
    </>
  );
}
