import { useEffect, useState, useCallback, useRef } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Save,
  Loader2,
  Megaphone,
  Layers,
  BarChart3,
  Download,
  Upload,
  ArrowUp,
  ArrowDown,
  Check,
  Copy,
  Map as MapIcon,
  AlertTriangle,
  Radio,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  AdminHeader,
  AdminCard,
  AdminButton,
  AdminField,
  StateMessage,
  Toggle,
  AdminInput,
  AdminIconButton,
  AdminSelect,
  AdminTextarea,
} from "@/components/admin/AdminUi";
import { AdminModal } from "@/components/admin/AdminModal";
import { classNames } from "@/lib/utils";
import {
  clearAdConfigCache,
  fetchAdConfig,
  type AdProviderMode,
} from "@/lib/ad-config";
import {
  BUILTIN_PROVIDERS,
  CUSTOM_PROVIDER_SCHEMA,
  PLACEMENT_TYPE_LABELS,
  PAGE_TARGET_LABELS,
  PAGE_MAP,
} from "@/lib/ad-providers";
import type {
  DbAdProvider,
  DbAdPlacement,
  AdProviderType,
} from "@/types/database";
import NetworkHub from "@/pages/admin/NetworkHub";
import { useLanguage } from "@/lib/i18n";

type Tab = "providers" | "placements" | "analytics" | "network";

const PROVIDER_MODE_OPTIONS: {
  value: AdProviderMode;
  label: string;
  hint: string;
}[] = [
  {
    value: "auto",
    label: "Any active provider",
    hint: "Waterfall in priority order. AdSense leads once its row carries the primary flag.",
  },
  {
    value: "adsense_only",
    label: "AdSense only",
    hint: "Google fills every slot. Any other active network stays idle.",
  },
  {
    value: "single",
    label: "One provider only",
    hint: "The provider you name below, everywhere, with no fallback.",
  },
  {
    value: "off",
    label: "No ads",
    hint: "Every slot resolves to nothing. Layout collapses the space.",
  },
];

/**
 * One switch for every slot.
 *
 * Placements still own their position and density, but which network may fill
 * them is decided once, here, and read by the resolver before any placement is
 * considered. Everything below this card is per-placement detail; none of it has
 * to be touched to change networks.
 */
function ProviderControlCard() {
  const [mode, setMode] = useState<AdProviderMode>("auto");
  const [slug, setSlug] = useState<string>("");
  const [providers, setProviders] = useState<DbAdProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Without the stored mode the form would show "auto" and Apply would
  // overwrite whatever is really set, so a failed read hides the form.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    (async () => {
      try {
        const [settingsRes, providersRes] = await Promise.all([
          supabase
            .from("site_settings")
            .select("id, ad_provider_mode, ad_provider_slug")
            .limit(1)
            .maybeSingle(),
          supabase
            .from("ad_providers")
            .select("*")
            .eq("is_active", true)
            .order("priority"),
        ]);
        if (cancelled) return;
        const readError = settingsRes.error ?? providersRes.error;
        if (readError) {
          setLoadError(readError.message);
          return;
        }
        const row = settingsRes.data as {
          ad_provider_mode?: string | null;
          ad_provider_slug?: string | null;
        } | null;
        const nextMode = row?.ad_provider_mode;
        setMode(
          nextMode === "adsense_only" ||
            nextMode === "single" ||
            nextMode === "off"
            ? nextMode
            : "auto",
        );
        setSlug(row?.ad_provider_slug ?? "");
        setProviders((providersRes.data as DbAdProvider[]) ?? []);
      } catch (e) {
        if (!cancelled)
          setLoadError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  async function save() {
    if (mode === "single" && !slug) {
      setError("Choose the provider that should fill every slot.");
      return;
    }
    setSaving(true);
    setError(null);
    setSaved(false);
    let written: unknown = null;
    let writeError: { message: string } | null = null;
    try {
      const res = await supabase
        .from("site_settings")
        .update({
          ad_provider_mode: mode,
          ad_provider_slug: mode === "single" ? slug : null,
        })
        .not("id", "is", null)
        .select("id");
      written = res.data;
      writeError = res.error;
    } catch (e) {
      writeError = { message: e instanceof Error ? e.message : String(e) };
    } finally {
      setSaving(false);
    }
    if (writeError) {
      setError(`Not saved: ${writeError.message}`);
      return;
    }
    if (!wroteRows(written)) {
      setError(
        "Not saved: the site settings row was not changed. Check that you are signed in as an admin.",
      );
      return;
    }
    // The resolver caches config for a minute; force it so the switch is
    // visibly in force on the next page rather than a minute later.
    clearAdConfigCache();
    fetchAdConfig(true).catch(() => {});
    setSaved(true);
  }

  const selected = PROVIDER_MODE_OPTIONS.find((o) => o.value === mode);

  return (
    <AdminCard className="mb-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Radio className="h-4 w-4 text-primary" />
            Provider control, all slots
          </h3>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            One decision for the whole site. Placements below keep their
            position and density; this governs who may fill them. Rewarded
            offerwalls keep their own providers.
          </p>
        </div>
        {saved && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
            <Check className="h-3.5 w-3.5" /> Saved
          </span>
        )}
      </div>

      {loading ? (
        <p className="mt-4 text-xs text-muted-foreground">Reading settings…</p>
      ) : loadError ? (
        <div role="alert" className="mt-4 text-xs font-medium text-destructive">
          <p>
            The current provider setting could not be read: {loadError}. Nothing
            can be applied until it is.
          </p>
          <AdminButton
            variant="secondary"
            className="mt-2"
            onClick={() => setReloadKey((k) => k + 1)}
          >
            Try again
          </AdminButton>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <AdminField label="Which network may serve">
            <AdminSelect
              value={mode}
              onChange={(e) => setMode(e.target.value as AdProviderMode)}
            >
              {PROVIDER_MODE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </AdminSelect>
            {selected && (
              <p className="mt-1 text-xs text-muted-foreground">
                {selected.hint}
              </p>
            )}
          </AdminField>

          <AdminField label="Provider">
            <AdminSelect
              value={slug}
              disabled={mode !== "single"}
              onChange={(e) => setSlug(e.target.value)}
            >
              <option value="">Choose a provider…</option>
              {providers.map((prov) => (
                <option key={prov.id} value={prov.slug}>
                  {prov.name} ({prov.slug})
                </option>
              ))}
            </AdminSelect>
            {mode !== "single" && (
              <p className="mt-1 text-xs text-muted-foreground">
                Only used when one provider is chosen above.
              </p>
            )}
          </AdminField>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-xs font-medium text-destructive">
          {error}
        </p>
      )}

      <div className="mt-4">
        <AdminButton
          onClick={save}
          disabled={saving || loading || loadError !== null}
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Apply to all slots
        </AdminButton>
      </div>
    </AdminCard>
  );
}

export default function AdminAds() {
  const { t } = useLanguage();
  const [tab, setTab] = useState<Tab>("providers");
  return (
    <>
      <AdminHeader
        title={t("Ad Management Center")}
        subtitle="Manage ad providers, placements, and analytics across the entire site. Add unlimited providers without code changes. This page owns the slots themselves: which placement exists, where it renders and which provider fills it. Campaign scheduling lives under First-party Campaigns, and third-party network keys under Ad Networks."
      />
      <ProviderControlCard />
      <div className="mb-5 inline-flex flex-wrap rounded-lg border border-border bg-card dark:bg-background p-1 dark:border-border border-border">
        {(
          [
            { key: "providers", label: "Providers", icon: Megaphone },
            { key: "placements", label: "Placements", icon: Layers },
            { key: "analytics", label: "Analytics", icon: BarChart3 },
            { key: "network", label: "Network Hub", icon: Radio },
          ] as { key: Tab; label: string; icon: typeof Megaphone }[]
        ).map((t) => (
          <AdminButton
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={classNames(
              "inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-semibold capitalize transition-all",
              tab === t.key
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-brand-purple dark:text-muted-foreground/80",
            )}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
          </AdminButton>
        ))}
      </div>
      {tab === "providers" && <ProvidersTab />}
      {tab === "placements" && <PlacementsTab />}
      {tab === "analytics" && <AnalyticsTab />}
      {tab === "network" && <NetworkHub />}
    </>
  );
}

// =========================================================
// Write helpers
// =========================================================

/**
 * Row security refuses a write by changing nothing: no error, no rows. Writes
 * ask for the changed rows back so a refused change is not reported as saved.
 */
function wroteRows(data: unknown): boolean {
  return Array.isArray(data) ? data.length > 0 : data != null;
}

/**
 * Priority writes that move one provider one place up or down the ordered
 * list. Distinct priorities are swapped; when the two share a value (every
 * provider added without one gets 99) swapping would change nothing, so the
 * whole list is renumbered 1..n in its new order. Only changed rows are
 * written.
 */
function reorderPriorities(
  providers: Pick<DbAdProvider, "id" | "priority">[],
  id: string,
  dir: -1 | 1,
): { id: string; priority: number }[] {
  const sorted = [...providers].sort((a, b) => a.priority - b.priority);
  const idx = sorted.findIndex((p) => p.id === id);
  const swapIdx = idx + dir;
  if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return [];
  const a = sorted[idx];
  const b = sorted[swapIdx];
  if (a.priority !== b.priority) {
    return [
      { id: a.id, priority: b.priority },
      { id: b.id, priority: a.priority },
    ];
  }
  const order = [...sorted];
  order[idx] = b;
  order[swapIdx] = a;
  return order
    .map((p, i) => ({ id: p.id, priority: i + 1, was: p.priority }))
    .filter((p) => p.priority !== p.was)
    .map(({ id: rowId, priority }) => ({ id: rowId, priority }));
}

// =========================================================
// Providers Tab
// =========================================================
function ProvidersTab() {
  const { t } = useLanguage();
  const [providers, setProviders] = useState<DbAdProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<DbAdProvider | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);

  // A load failure replaces the list (there is nothing safe to show); a
  // failed action keeps the list and says what did not happen.
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const busyRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error } = await supabase
        .from("ad_providers")
        .select("*")
        .order("priority");
      if (error) {
        setError(error.message);
        setProviders([]);
      } else {
        setProviders((data as DbAdProvider[]) ?? []);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load ad providers.");
      setProviders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /**
   * Run one write for one provider at a time. A second tap while a write is
   * in flight is ignored, so a quick double tap cannot flip a switch twice.
   */
  async function runAction(
    id: string,
    action: () => Promise<string | null>,
  ): Promise<void> {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyId(id);
    setActionError(null);
    try {
      const problem = await action();
      if (problem) setActionError(problem);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  }

  function toggleActive(prov: DbAdProvider) {
    return runAction(prov.id, async () => {
      const next = !prov.is_active;
      const { data, error } = await supabase
        .from("ad_providers")
        .update({ is_active: next })
        .eq("id", prov.id)
        .select("id");
      if (error)
        return `${prov.name} was not ${next ? "switched on" : "switched off"}: ${error.message}`;
      if (!wroteRows(data))
        return `${prov.name} was not ${next ? "switched on" : "switched off"}: the change was not saved. Check that you are signed in as an admin.`;
      setProviders((prev) =>
        prev.map((p) => (p.id === prov.id ? { ...p, is_active: next } : p)),
      );
      clearAdConfigCache();
      return null;
    });
  }

  // Toggle a provider's VISUAL display ads without disabling the provider.
  // Impressions keep being logged and rewarded flows keep working, only
  // the visible ad rendering is suppressed (e.g. while awaiting AdSense
  // approval, intrusive display networks can be hidden).
  function toggleDisplayAds(prov: DbAdProvider) {
    if (prov.provider_type === "rewarded") return; // rewarded flows are never gated by this toggle
    return runAction(prov.id, async () => {
      const nextEnabled = prov.settings?.display_ads_enabled === false;
      const nextSettings = {
        ...(prov.settings ?? {}),
        display_ads_enabled: nextEnabled,
      };
      const { data, error } = await supabase
        .from("ad_providers")
        .update({ settings: nextSettings })
        .eq("id", prov.id)
        .select("id");
      const what = nextEnabled ? "shown" : "hidden";
      if (error)
        return `Display ads for ${prov.name} were not ${what}: ${error.message}`;
      if (!wroteRows(data))
        return `Display ads for ${prov.name} were not ${what}: the change was not saved.`;
      setProviders((prev) =>
        prev.map((p) =>
          p.id === prov.id ? { ...p, settings: nextSettings } : p,
        ),
      );
      clearAdConfigCache();
      return null;
    });
  }

  function movePriority(prov: DbAdProvider, dir: -1 | 1) {
    const writes = reorderPriorities(providers, prov.id, dir);
    if (writes.length === 0) return;
    return runAction(prov.id, async () => {
      const results = await Promise.all(
        writes.map((w) =>
          supabase
            .from("ad_providers")
            .update({ priority: w.priority })
            .eq("id", w.id)
            .select("id"),
        ),
      );
      const failed = results.find((r) => r.error || !wroteRows(r.data));
      // Re-read either way: after a half-done swap the list must show what
      // is really stored, not what was intended.
      await load();
      clearAdConfigCache();
      if (failed)
        return `${prov.name} was not moved: ${failed.error?.message ?? "the change was not saved."}`;
      return null;
    });
  }

  function remove(prov: DbAdProvider) {
    if (prov.is_system) {
      setActionError(
        "Built in providers cannot be deleted. Disable them instead.",
      );
      return;
    }
    if (!confirm(`Delete provider "${prov.name}"?`)) return;
    return runAction(prov.id, async () => {
      const { data, error } = await supabase
        .from("ad_providers")
        .delete()
        .eq("id", prov.id)
        .select("id");
      if (error) return `${prov.name} was not deleted: ${error.message}`;
      if (!wroteRows(data)) return `${prov.name} was not deleted.`;
      setProviders((prev) => prev.filter((p) => p.id !== prov.id));
      clearAdConfigCache();
      return null;
    });
  }

  async function exportConfig() {
    const blob = new Blob([JSON.stringify(providers, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ad_providers_export.json";
    a.click();
    // Revoking straight away can cancel the download in some browsers.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (loading)
    return (
      <StateMessage
        type="loading"
        title={t("Loading…")}
        message="Fetching ad providers."
      />
    );
  if (error)
    return (
      <div role="alert">
        <StateMessage
          type="error"
          title={t("Error")}
          message={`Ad providers could not be loaded: ${error}`}
          action={
            <AdminButton variant="secondary" onClick={() => load()}>
              {t("Try again")}
            </AdminButton>
          }
        />
      </div>
    );

  return (
    <>
      {actionError && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
        >
          {actionError}
        </div>
      )}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground dark:text-muted-foreground">
          {providers.length} providers configured ·{" "}
          {providers.filter((p) => p.is_active).length} active
        </p>
        <div className="flex flex-wrap gap-2">
          <AdminButton variant="secondary" onClick={exportConfig}>
            <Download className="h-4 w-4" /> {t("Export")}
          </AdminButton>
          <AdminButton variant="secondary" onClick={() => setShowImport(true)}>
            <Upload className="h-4 w-4" /> {t("Import")}
          </AdminButton>
          <AdminButton
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
          >
            <Plus className="h-4 w-4" /> {t("Add Provider")}
          </AdminButton>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {[...providers]
          .sort((a, b) => a.priority - b.priority)
          .map((prov, idx, arr) => (
            <div key={prov.id} className="card p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-brand-purple">
                    <Megaphone className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="truncate text-xs font-bold text-foreground dark:text-primary-foreground">
                        {prov.name}
                      </h3>
                    </div>
                    <p className="text-xs text-muted-foreground capitalize">
                      {prov.provider_type} · /{prov.slug}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span
                    className={classNames(
                      "rounded-full px-1.5 py-0.5 text-xs font-semibold",
                      prov.is_active
                        ? "bg-accent-green/15 text-accent-green"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {prov.is_active ? "On" : "Off"}
                  </span>
                  {prov.is_active &&
                    prov.settings?.display_ads_enabled === false && (
                      <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                        {t("Ads hidden")}
                      </span>
                    )}
                </div>
              </div>
              {prov.is_active && prov.provider_type !== "rewarded" && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-md bg-muted/50 px-2 py-1.5 dark:bg-white/5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground dark:text-primary-foreground">
                      {t("Display ads")}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {prov.settings?.display_ads_enabled === false
                        ? "Hidden, impressions still logged, no visual ads served"
                        : "Visual ads served on placements"}
                    </p>
                  </div>
                  <Toggle
                    srLabel={`Display ads: ${prov.name}`}
                    checked={prov.settings?.display_ads_enabled !== false}
                    onChange={() => toggleDisplayAds(prov)}
                    disabled={busyId === prov.id}
                  />
                </div>
              )}
              <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-2 dark:border-white/5">
                <div className="flex items-center gap-0.5">
                  <AdminIconButton
                    variant="ghost"
                    type="button"
                    onClick={() => movePriority(prov, -1)}
                    disabled={idx === 0 || busyId !== null}
                    aria-label={`${t("Move up")}: ${prov.name}`}
                  >
                    <ArrowUp className="h-3 w-3" />
                  </AdminIconButton>
                  <AdminIconButton
                    variant="ghost"
                    type="button"
                    onClick={() => movePriority(prov, 1)}
                    disabled={idx === arr.length - 1 || busyId !== null}
                    aria-label={`${t("Move down")}: ${prov.name}`}
                  >
                    <ArrowDown className="h-3 w-3" />
                  </AdminIconButton>
                  <Toggle
                    srLabel={`Active: ${prov.name}`}
                    checked={prov.is_active}
                    onChange={() => toggleActive(prov)}
                    disabled={busyId === prov.id}
                  />
                </div>
                <div className="flex items-center gap-0.5">
                  <AdminIconButton
                    aria-label={`Edit ${prov.name}`}
                    variant="ghost"
                    type="button"
                    onClick={() => {
                      setEditing(prov);
                      setShowForm(true);
                    }}
                  >
                    <Pencil className="h-3 w-3" />
                  </AdminIconButton>
                  {!prov.is_system && (
                    <AdminIconButton
                      aria-label={`Delete ${prov.name}`}
                      variant="danger"
                      type="button"
                      onClick={() => remove(prov)}
                      disabled={busyId === prov.id}
                    >
                      <Trash2 className="h-3 w-3" />
                    </AdminIconButton>
                  )}
                </div>
              </div>
            </div>
          ))}
      </div>

      {showForm && (
        <ProviderForm
          initial={editing}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            load();
          }}
        />
      )}
      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onChanged={() => load()}
        />
      )}
    </>
  );
}

function finalSlugForSetup(slug: string, name: string): string {
  return (
    slug ||
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
  );
}

function ProviderForm({
  initial,
  onClose,
  onSaved,
}: {
  initial: DbAdProvider | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [providerType, setProviderType] = useState<AdProviderType>(
    initial?.provider_type ?? "display",
  );
  // Kept as typed so a cleared box is not silently saved as priority 0
  // (which would put the provider first everywhere).
  const [priority, setPriority] = useState(String(initial?.priority ?? 99));
  // Owner directive 2026-10-08: activation is AUTOMATIC. A newly created
  // provider starts on; the toggle stays only as an emergency kill switch.
  const [isActive, setIsActive] = useState(initial?.is_active ?? true);
  const [credentials, setCredentials] = useState<Record<string, string>>(
    initial?.credentials ?? {},
  );
  const [settings, setSettings] = useState<Record<string, unknown>>(
    initial?.settings ?? {},
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [useCustomSchema, setUseCustomSchema] = useState(
    !initial && !BUILTIN_PROVIDERS.find((p) => p.slug === slug),
  );

  const schema = useCustomSchema
    ? CUSTOM_PROVIDER_SCHEMA
    : (BUILTIN_PROVIDERS.find((p) => p.slug === slug) ??
      CUSTOM_PROVIDER_SCHEMA);

  function slugify(s: string) {
    return s
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
  }

  const savingRef = useRef(false);

  async function onSave() {
    if (savingRef.current) return;
    if (!name.trim()) {
      setFormError("Name is required");
      return;
    }
    // The slug of a saved provider cannot be changed here, so only a new
    // one is checked.
    const finalSlug = initial
      ? initial.slug
      : (slug.trim() || slugify(name)).trim();
    if (!initial && (!finalSlug || !/^[a-z0-9_-]+$/.test(finalSlug))) {
      setFormError("Slug must use lower-case letters, numbers, - or _ only.");
      return;
    }
    const priorityText = priority.trim();
    const priorityNumber = Number(priorityText);
    if (
      priorityText === "" ||
      !Number.isInteger(priorityNumber) ||
      priorityNumber < 0 ||
      priorityNumber > 9999
    ) {
      setFormError("Priority must be a whole number from 0 to 9999.");
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setFormError(null);
    const payload = {
      name: name.trim(),
      slug: finalSlug,
      provider_type: providerType,
      priority: priorityNumber,
      is_active: isActive,
      credentials,
      settings,
    };
    try {
      const { data, error } = initial
        ? await supabase
            .from("ad_providers")
            .update(payload)
            .eq("id", initial.id)
            .select("id")
        : await supabase
            .from("ad_providers")
            .insert({ ...payload, is_system: false })
            .select("id");
      if (error) {
        setFormError(
          (error as { code?: string }).code === "23505"
            ? `A provider with the slug "${finalSlug}" already exists. Edit that one instead.`
            : `Not saved: ${error.message}`,
        );
        return;
      }
      if (!wroteRows(data)) {
        setFormError(
          "Not saved: the change was refused. Check that you are signed in as an admin.",
        );
        return;
      }
    } catch (e) {
      setFormError(`Not saved: ${e instanceof Error ? e.message : String(e)}`);
      return;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
    clearAdConfigCache();
    onSaved();
  }

  return (
    <AdminModal
      open
      onClose={onClose}
      title={initial ? "Edit Provider" : "Add Provider"}
      maxWidth="max-w-2xl"
    >
      {!initial && (
        <AdminField label="Provider Type">
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-sm">
              <AdminInput
                type="radio"
                checked={!useCustomSchema}
                onChange={() => setUseCustomSchema(false)}
                className="text-brand-purple"
              />
              {t("Built in")}
            </label>
            <label className="flex items-center gap-1.5 text-sm">
              <AdminInput
                type="radio"
                checked={useCustomSchema}
                onChange={() => setUseCustomSchema(true)}
                className="text-brand-purple"
              />
              {t("Custom")}
            </label>
          </div>
        </AdminField>
      )}
      {!initial && !useCustomSchema && (
        <AdminField label="Select Built in Provider">
          <AdminSelect
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              const s = BUILTIN_PROVIDERS.find(
                (p) => p.slug === e.target.value,
              );
              if (s) {
                setName(s.name);
                setProviderType(s.provider_type as AdProviderType);
              }
            }}
          >
            <option value="">{t("Choose a provider")}</option>
            {BUILTIN_PROVIDERS.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
          </AdminSelect>
        </AdminField>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField label="Provider Name">
          <AdminInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!!initial && initial.is_system}
          />
        </AdminField>
        <AdminField label="Slug" hint="Machine identifier">
          <AdminInput
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="auto from name"
            disabled={!!initial}
          />
        </AdminField>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <AdminField label="Type">
          <AdminSelect
            value={providerType}
            onChange={(e) => setProviderType(e.target.value as AdProviderType)}
          >
            <option value="display">{t("Display")}</option>
            <option value="rewarded">{t("Rewarded")}</option>
            <option value="interstitial">{t("Interstitial")}</option>
            <option value="native">{t("Native")}</option>
            <option value="mixed">{t("Mixed")}</option>
          </AdminSelect>
        </AdminField>
        <AdminField label="Priority" hint="Lower = higher priority">
          <AdminInput
            type="number"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          />
        </AdminField>
        <AdminField label="Active">
          <div className="pt-2">
            <Toggle
              srLabel="Active"
              checked={isActive}
              onChange={setIsActive}
            />
          </div>
        </AdminField>
      </div>

      {/* Credential fields */}
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
          {t("Credentials")}
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {schema.credential_fields.map((field) => (
            <AdminField key={field.key} label={field.label} hint={field.help}>
              <AdminInput
                type={field.type}

                value={credentials[field.key] ?? ""}
                onChange={(e) =>
                  setCredentials({
                    ...credentials,
                    [field.key]: e.target.value,
                  })
                }
                placeholder={field.placeholder}
              />
            </AdminField>
          ))}
        </div>
      </div>

      {finalSlugForSetup(slug, name) === "ayet_studios" && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm leading-relaxed">
          <h3 className="font-semibold text-foreground">
            ayeT Rewarded Video for Web
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            In ayeT, create a Website placement and Rewarded Video AdSlot.
            Enable “Send S2S Callbacks” for that AdSlot, add all required
            ads.txt entries, then set this exact callback URL on the website
            placement:
          </p>
          <code className="mt-2 block break-all rounded bg-background p-2 text-xs">{`${import.meta.env.VITE_SUPABASE_URL ?? "<your-supabase-project-url>"}/functions/v1/ayet-rewarded-callback?transaction_id={transaction_id}&external_identifier={external_identifier}&adslot_id={adslot_id}`}</code>
          <p className="mt-2 text-xs text-muted-foreground">
            The callback must include ayeT’s{" "}
            <code>{t("X-Ayetstudios-Security-Hash")}</code> header. The
            publisher API key stays in the private Credentials field and is
            never put in this URL. Keep rewarded video off until functions and
            migrations are deployed.
          </p>
        </div>
      )}

      {/* Setting fields */}
      {schema.setting_fields.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
            {t("Settings")}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {schema.setting_fields.map((field) => (
              <AdminField key={field.key} label={field.label} hint={field.help}>
                {field.type === "boolean" ? (
                  <div className="pt-2">
                    <Toggle
                      srLabel={field.label}
                      checked={
                        (settings[field.key] as boolean) ??
                        (field.default as boolean)
                      }
                      onChange={(v) =>
                        setSettings({ ...settings, [field.key]: v })
                      }
                    />
                  </div>
                ) : (
                  <AdminInput
                    type={field.type}

                    value={String(settings[field.key] ?? field.default)}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        [field.key]:
                          field.type === "number"
                            ? Number(e.target.value)
                            : e.target.value,
                      })
                    }
                  />
                )}
              </AdminField>
            ))}
          </div>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {formError}
        </div>
      )}
      <div className="flex justify-end gap-3 pt-2">
        <AdminButton variant="secondary" onClick={onClose}>
          {t("Cancel")}
        </AdminButton>
        <AdminButton onClick={onSave} disabled={saving}>
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}{" "}
          {saving ? "Saving…" : "Save"}
        </AdminButton>
      </div>
    </AdminModal>
  );
}

const PROVIDER_TYPES: AdProviderType[] = [
  "display",
  "rewarded",
  "interstitial",
  "native",
  "mixed",
];

type ImportRow = {
  name: string;
  slug: string;
  provider_type: AdProviderType;
  priority: number;
  is_active: boolean;
  credentials: Record<string, unknown>;
  settings: Record<string, unknown>;
};

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Check one pasted item; `n` is its 1-based position for messages. */
function checkImportItem(
  item: unknown,
  n: number,
): { row: ImportRow } | { problem: string } {
  if (!isPlainObject(item)) return { problem: `Item ${n}: not an object` };
  const name = typeof item.name === "string" ? item.name.trim() : "";
  const slug = typeof item.slug === "string" ? item.slug.trim() : "";
  if (!name || !slug) return { problem: `Item ${n}: missing name or slug` };
  if (!/^[a-z0-9_-]+$/.test(slug))
    return {
      problem: `Item ${n} (${name}): slug "${slug}" must use a-z, 0-9, - or _`,
    };
  const type = item.provider_type ?? "display";
  if (!PROVIDER_TYPES.includes(type as AdProviderType))
    return { problem: `Item ${n} (${name}): unknown type "${String(type)}"` };
  const priority = item.priority ?? 99;
  if (
    typeof priority !== "number" ||
    !Number.isInteger(priority) ||
    priority < 0 ||
    priority > 9999
  )
    return {
      problem: `Item ${n} (${name}): priority must be a whole number from 0 to 9999`,
    };
  if (item.credentials != null && !isPlainObject(item.credentials))
    return { problem: `Item ${n} (${name}): credentials must be an object` };
  if (item.settings != null && !isPlainObject(item.settings))
    return { problem: `Item ${n} (${name}): settings must be an object` };
  return {
    row: {
      name,
      slug,
      provider_type: type as AdProviderType,
      priority,
      is_active: item.is_active === true,
      credentials: (item.credentials as Record<string, unknown>) ?? {},
      settings: (item.settings as Record<string, unknown>) ?? {},
    },
  };
}

function ImportModal({
  onClose,
  onChanged,
}: {
  onClose: () => void;
  /** Called after any row was written, so the list behind can re-read. */
  onChanged: () => void;
}) {
  const { t } = useLanguage();
  const [text, setText] = useState("");
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{
    added: number;
    updated: number;
    errors: string[];
  } | null>(null);
  const importingRef = useRef(false);

  async function doImport() {
    if (importingRef.current) return;
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      setResult({ added: 0, updated: 0, errors: ["Invalid JSON"] });
      return;
    }
    if (!Array.isArray(data)) {
      setResult({ added: 0, updated: 0, errors: ["JSON must be an array"] });
      return;
    }
    const checked = data.map((item, i) => checkImportItem(item, i + 1));
    importingRef.current = true;
    setImporting(true);
    let added = 0;
    let updated = 0;
    const errors: string[] = [];
    try {
      // Existing rows are updated in place and keep their built-in flag, so an
      // import can never turn a built-in provider into a deletable one.
      const { data: existing, error: readError } = await supabase
        .from("ad_providers")
        .select("id, slug");
      if (readError) {
        setResult({
          added: 0,
          updated: 0,
          errors: [
            `Nothing imported: providers could not be read (${readError.message}).`,
          ],
        });
        return;
      }
      const idBySlug = new Map(
        ((existing as { id: string; slug: string }[]) ?? []).map((r) => [
          r.slug,
          r.id,
        ]),
      );
      for (const item of checked) {
        if ("problem" in item) {
          errors.push(item.problem);
          continue;
        }
        const row = item.row;
        const existingId = idBySlug.get(row.slug);
        const res = existingId
          ? await supabase
              .from("ad_providers")
              .update(row)
              .eq("id", existingId)
              .select("id")
          : await supabase
              .from("ad_providers")
              .insert({ ...row, is_system: false })
              .select("id");
        if (res.error) errors.push(`${row.name}: ${res.error.message}`);
        else if (!wroteRows(res.data)) errors.push(`${row.name}: not saved`);
        else if (existingId) updated++;
        else {
          added++;
          const newId = (res.data as { id?: string }[] | null)?.[0]?.id;
          if (newId) idBySlug.set(row.slug, newId);
        }
      }
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    } finally {
      importingRef.current = false;
      setImporting(false);
    }
    setResult({ added, updated, errors });
    if (added + updated > 0) {
      clearAdConfigCache();
      onChanged();
      // Close only when everything went in; otherwise keep the list of what
      // did not, so it is not lost behind a closed dialog.
      if (errors.length === 0) onClose();
    }
  }

  return (
    <AdminModal
      open
      onClose={onClose}
      title={t("Import Providers")}
      maxWidth="max-w-xl"
    >
      <p className="mt-2 text-sm text-muted-foreground dark:text-muted-foreground">
        Paste exported JSON. Existing providers with matching slugs will be
        updated.
      </p>
      <AdminTextarea
        className="mt-3 font-mono text-sm"
        rows={10}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder='[{"name":"...","slug":"..."}]'
      />
      {result && (
        <div className="mt-3 rounded-lg border border-border bg-muted/50 dark:bg-card-foreground/90 p-3 text-sm dark:border-border border-border">
          <p
            role="status"
            className="font-semibold text-foreground dark:text-primary-foreground"
          >
            Added: {result.added} · Updated: {result.updated}
          </p>
          {result.errors.length > 0 && (
            <ul role="alert" className="mt-1 list-disc pl-5 text-red-600">
              {result.errors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="mt-4 flex justify-end gap-3">
        <AdminButton variant="secondary" onClick={onClose}>
          {t("Close")}
        </AdminButton>
        <AdminButton onClick={doImport} disabled={importing || !text.trim()}>
          {importing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}{" "}
          Import
        </AdminButton>
      </div>
    </AdminModal>
  );
}

// =========================================================
// =========================================================
// Placement fill validation
// =========================================================
// Mirrors the AdSlot resolution rules so the admin can see, at a
// glance, which active placements would render nothing.
const GLOBAL_CREDENTIAL_PROVIDERS = [
  "monetag",
  "adsterra",
  "ezoic",
  "snigel",
  "monumetric",
  "carbon_ads",
  "ethical_ads",
  "amazon_publisher",
  "yllix",
  "revcontent",
] as const;

function getPlacementUnit(pl: DbAdPlacement, providerId: string): string {
  const units = (pl.ad_unit_ids ?? {}) as Record<string, unknown>;
  const unit = units[providerId];
  return typeof unit === "string" ? unit.trim() : "";
}

/** Whether this provider, as currently configured, could visually fill this placement. */
function providerCanFill(pl: DbAdPlacement, prov: DbAdProvider): boolean {
  if (!prov.is_active) return false;
  const settings = (prov.settings ?? {}) as Record<string, unknown>;
  if (settings.display_ads_enabled === false) return false;
  // Per-slot unit configured for this provider, always fillable.
  if (getPlacementUnit(pl, prov.id)) return true;
  // Per-unit providers (AdSense, Media.net, ...) also fill automatically
  // from the provider's default display unit (owner directive
  // 2026-10-08: per-slot mapping is optional, one unit fills every slot).
  if (!(GLOBAL_CREDENTIAL_PROVIDERS as readonly string[]).includes(prov.slug)) {
    if (
      pl.placement_type === "rewarded" ||
      pl.placement_type === "interstitial"
    )
      return false;
    const creds = (prov.credentials ?? {}) as Record<string, unknown>;
    const def = creds.default_display_unit_id;
    if (typeof def === "string" && def.trim().length > 0) return true;
    if (prov.slug === "google_adsense") {
      const pubId = creds.publisher_id;
      return typeof pubId === "string" && pubId.trim().length > 0;
    }
    return false;
  }
  const creds = (prov.credentials ?? {}) as Record<string, unknown>;
  // Monetag in-slot display works through the Native Banner zone or in-page push.
  if (prov.slug === "monetag")
    return (
      (typeof creds.native_banner_zone_id === "string" &&
        creds.native_banner_zone_id.trim().length > 0) ||
      (typeof creds.inpage_push_zone_id === "string" &&
        creds.inpage_push_zone_id.trim().length > 0)
    );
  // Adsterra banners render from the zone key; native needs the native key.
  if (prov.slug === "adsterra") {
    const key = typeof creds.key === "string" ? creds.key : "";
    const nativeKey =
      typeof creds.native_banner_key === "string"
        ? creds.native_banner_key
        : "";
    return key.trim().length > 0 || nativeKey.trim().length > 0;
  }
  // ayeT-Studios fills rewarded and offerwall placements
  if (prov.slug === "ayet_studios") {
    const appId = typeof creds.app_id === "string" ? creds.app_id.trim() : "";
    const placementId =
      typeof creds.placement_id === "string" ? creds.placement_id.trim() : "";
    return appId.length > 0 || placementId.length > 0;
  }
  return Object.values(creds).some(
    (v) => typeof v === "string" && v.trim().length > 0,
  );
}

/** Active providers in the chain that need a per-slot unit but have none. */
function providersMissingUnit(
  pl: DbAdPlacement,
  providers: DbAdProvider[],
): DbAdProvider[] {
  return (pl.provider_ids as string[])
    .map((pid) => providers.find((p) => p.id === pid))
    .filter((p): p is DbAdProvider => Boolean(p))
    .filter(
      (p) =>
        p.is_active &&
        ((p.settings ?? {}) as Record<string, unknown>).display_ads_enabled !==
          false &&
        !(GLOBAL_CREDENTIAL_PROVIDERS as readonly string[]).includes(p.slug) &&
        !getPlacementUnit(pl, p.id),
    );
}

/** True when no provider in the placement's chain could render an ad. */
function isDeadSlot(pl: DbAdPlacement, providers: DbAdProvider[]): boolean {
  if (!pl.is_active) return false;
  const chain = (pl.provider_ids as string[])
    .map((pid) => providers.find((p) => p.id === pid))
    .filter((p): p is DbAdProvider => Boolean(p));
  if (chain.length === 0) return true;
  return !chain.some((p) => providerCanFill(pl, p));
}

// Placements Tab
// =========================================================
/**
 * sort_order writes that move one placement one place in the displayed list.
 * Distinct values are swapped; equal ones (new placements often share 0) are
 * renumbered 1..n in the new order, since swapping them would change nothing.
 */
function reorderPlacements(
  ordered: Pick<DbAdPlacement, "id" | "sort_order">[],
  id: string,
  dir: -1 | 1,
): { id: string; sort_order: number }[] {
  const idx = ordered.findIndex((p) => p.id === id);
  const swapIdx = idx + dir;
  if (idx < 0 || swapIdx < 0 || swapIdx >= ordered.length) return [];
  const a = ordered[idx];
  const b = ordered[swapIdx];
  if (a.sort_order !== b.sort_order) {
    return [
      { id: a.id, sort_order: b.sort_order },
      { id: b.id, sort_order: a.sort_order },
    ];
  }
  const next = [...ordered];
  next[idx] = b;
  next[swapIdx] = a;
  return next
    .map((p, i) => ({ id: p.id, sort_order: i + 1, was: p.sort_order }))
    .filter((p) => p.sort_order !== p.was)
    .map(({ id: rowId, sort_order }) => ({ id: rowId, sort_order }));
}

function PlacementsTab() {
  const { t } = useLanguage();
  const [placements, setPlacements] = useState<DbAdPlacement[]>([]);
  const [providers, setProviders] = useState<DbAdProvider[]>([]);
  const [loading, setLoading] = useState(true);
  // A failed read: the list is unknown, so it is not shown as empty.
  const [loadError, setLoadError] = useState<string | null>(null);
  // A failed or refused change: the list stays, a banner says what did not happen.
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [editing, setEditing] = useState<DbAdPlacement | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showMap, setShowMap] = useState(false);

  // Validation: active placements no linked provider could fill
  const deadSlots = placements.filter((pl) => isDeadSlot(pl, providers));

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [pRes, provRes] = await Promise.all([
        supabase
          .from("ad_placements")
          .select("*")
          .order("sort_order")
          .order("placement_key"),
        supabase.from("ad_providers").select("*").order("priority"),
      ]);
      const err = pRes.error ?? provRes.error;
      if (err) {
        setLoadError(
          `${pRes.error ? "Ad placements" : "Ad providers"} could not be loaded: ${err.message}`,
        );
        return;
      }
      setPlacements((pRes.data as DbAdPlacement[]) ?? []);
      setProviders((provRes.data as DbAdProvider[]) ?? []);
    } catch (e) {
      setLoadError(
        e instanceof Error ? e.message : "Failed to load ad placements.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** One change at a time: a double tap must not write twice. */
  async function run(action: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setActionError(null);
    try {
      await action();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function toggleActive(pl: DbAdPlacement) {
    return run(async () => {
      const next = !pl.is_active;
      const { data, error } = await supabase
        .from("ad_placements")
        .update({ is_active: next })
        .eq("id", pl.id)
        .select("id");
      const what = `"${pl.placement_name}" was not switched ${next ? "on" : "off"}`;
      if (error) {
        setActionError(`${what}: ${error.message}`);
        return;
      }
      if (!wroteRows(data)) {
        setActionError(
          `${what}: the change was refused (no permission or the placement no longer exists).`,
        );
        return;
      }
      setPlacements((prev) =>
        prev.map((p) => (p.id === pl.id ? { ...p, is_active: next } : p)),
      );
      clearAdConfigCache();
    });
  }

  function move(pl: DbAdPlacement, dir: -1 | 1) {
    return run(async () => {
      const writes = reorderPlacements(placements, pl.id, dir);
      if (writes.length === 0) return;
      const results = await Promise.all(
        writes.map((w) =>
          supabase
            .from("ad_placements")
            .update({ sort_order: w.sort_order })
            .eq("id", w.id)
            .select("id"),
        ),
      );
      const failed = results.find((r) => r.error || !wroteRows(r.data));
      if (failed) {
        setActionError(
          `"${pl.placement_name}" was not moved: ${
            failed.error?.message ??
            "the change was refused (no permission or the placement no longer exists)."
          }`,
        );
        // Some rows may have been written: reread the true order.
        if (results.some((r) => !r.error && wroteRows(r.data))) {
          const { data, error } = await supabase
            .from("ad_placements")
            .select("*")
            .order("sort_order")
            .order("placement_key");
          if (!error && data) setPlacements(data as DbAdPlacement[]);
        }
        return;
      }
      const byId = new Map(writes.map((w) => [w.id, w.sort_order]));
      setPlacements((prev) =>
        prev
          .map((p) =>
            byId.has(p.id) ? { ...p, sort_order: byId.get(p.id)! } : p,
          )
          .sort(
            (x, y) =>
              x.sort_order - y.sort_order ||
              x.placement_key.localeCompare(y.placement_key),
          ),
      );
      clearAdConfigCache();
    });
  }

  function remove(pl: DbAdPlacement) {
    if (!confirm(`Delete placement "${pl.placement_name}"?`)) return;
    return run(async () => {
      const { data, error } = await supabase
        .from("ad_placements")
        .delete()
        .eq("id", pl.id)
        .select("id");
      const what = `"${pl.placement_name}" was not deleted`;
      if (error) {
        setActionError(`${what}: ${error.message}`);
        return;
      }
      if (!wroteRows(data)) {
        setActionError(
          `${what}: the change was refused (no permission or the placement no longer exists).`,
        );
        return;
      }
      setPlacements((prev) => prev.filter((p) => p.id !== pl.id));
      clearAdConfigCache();
    });
  }

  if (loading)
    return (
      <StateMessage
        type="loading"
        title={t("Loading…")}
        message="Fetching ad placements."
      />
    );

  if (loadError)
    return (
      <div className="space-y-3">
        <StateMessage
          type="error"
          title="Ad placements could not be loaded"
          message={loadError}
        />
        <AdminButton variant="secondary" onClick={() => load()}>
          {t("Try again")}
        </AdminButton>
      </div>
    );

  return (
    <>
      {actionError && (
        <div
          role="alert"
          className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <span>{actionError}</span>
          <button
            type="button"
            className="text-xs font-semibold underline"
            onClick={() => setActionError(null)}
          >
            Dismiss
          </button>
        </div>
      )}
      {deadSlots.length > 0 && (
        <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">
                {deadSlots.length} active{" "}
                {deadSlots.length === 1 ? "placement" : "placements"}{" "}
                {deadSlots.length === 1 ? "has" : "have"} no fillable ad unit,
                nothing renders there.
              </p>
              <p className="mt-0.5 text-xs opacity-80">
                {deadSlots.map((p) => p.placement_key).join(", ")}, add a
                per-slot ad unit for a linked provider, or configure the
                provider's global credentials (Adsterra key / Monetag native
                banner zone).
              </p>
            </div>
          </div>
        </div>
      )}
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground dark:text-muted-foreground">
          {placements.length} placements ·{" "}
          {placements.filter((p) => p.is_active).length} active
        </p>
        <div className="flex items-center gap-2">
          <AdminButton
            variant="secondary"
            onClick={() => setShowMap((s) => !s)}
          >
            <MapIcon className="h-4 w-4" /> {showMap ? "Hide" : "Page Map"}
          </AdminButton>
          <AdminButton
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
          >
            <Plus className="h-4 w-4" /> {t("Add Placement")}
          </AdminButton>
        </div>
      </div>
      {showMap && (
        <PageMapPanel placements={placements} providers={providers} />
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {placements.map((pl) => {
          const assignedProviders = (pl.provider_ids as string[])
            .map((pid) => providers.find((p) => p.id === pid))
            .filter(Boolean) as DbAdProvider[];
          return (
            <div key={pl.id} className="card p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-brand-purple">
                    <Layers className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-xs font-bold text-foreground dark:text-primary-foreground">
                      {pl.placement_name}
                    </h3>
                    <p className="text-xs text-muted-foreground dark:text-muted-foreground">
                      {PLACEMENT_TYPE_LABELS[pl.placement_type] ??
                        pl.placement_type}{" "}
                      · /{pl.placement_key}
                    </p>
                  </div>
                </div>
                <span
                  className={classNames(
                    "rounded-full px-1.5 py-0.5 text-xs font-semibold",
                    pl.is_active
                      ? "bg-accent-green/15 text-accent-green"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {pl.is_active ? "On" : "Off"}
                </span>
              </div>
              {assignedProviders.length > 0 && (
                <p className="mt-1.5 text-xs text-brand-purple">
                  {assignedProviders.map((p) => p.name).join(" → ")}
                </p>
              )}
              {pl.is_active && isDeadSlot(pl, providers) && (
                <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  {t("No fillable ad unit, slot renders nothing")}
                </p>
              )}
              {pl.is_active &&
                !isDeadSlot(pl, providers) &&
                providersMissingUnit(pl, providers).length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground dark:text-muted-foreground">
                    {providersMissingUnit(pl, providers)
                      .map((p) => `${p.name} unit not set, falls back`)
                      .join(" · ")}
                  </p>
                )}
              <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-2 dark:border-white/5">
                <Toggle
                  srLabel={`Active: ${pl.placement_name}`}
                  checked={pl.is_active}
                  disabled={busy}
                  onChange={() => toggleActive(pl)}
                />
                <div className="flex items-center gap-0.5">
                  <AdminIconButton
                    aria-label={`Move up: ${pl.placement_name}`}
                    disabled={busy}
                    variant="ghost"
                    type="button"
                    title={t("Move up")}
                    onClick={() => move(pl, -1)}
                  >
                    <ArrowUp className="h-3 w-3" />
                  </AdminIconButton>
                  <AdminIconButton
                    aria-label={`Move down: ${pl.placement_name}`}
                    disabled={busy}
                    variant="ghost"
                    type="button"
                    title={t("Move down")}
                    onClick={() => move(pl, 1)}
                  >
                    <ArrowDown className="h-3 w-3" />
                  </AdminIconButton>
                  <AdminIconButton
                    aria-label={`Edit ${pl.placement_name}`}
                    variant="ghost"
                    type="button"
                    onClick={() => {
                      setEditing(pl);
                      setShowForm(true);
                    }}
                  >
                    <Pencil className="h-3 w-3" />
                  </AdminIconButton>
                  <AdminIconButton
                    aria-label={`Delete ${pl.placement_name}`}
                    disabled={busy}
                    variant="danger"
                    type="button"
                    onClick={() => remove(pl)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </AdminIconButton>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {showForm && (
        <PlacementForm
          initial={editing}
          providers={providers}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            load();
          }}
        />
      )}
    </>
  );
}

/**
 * PageMapPanel, the visual "markdown" display of every ad slot across the
 * site. For each page template it shows a wireframe (content sections with
 * the ad slots in their on-page order) plus the generated markdown source,
 * which can be copied for documentation.
 */
function PageMapPanel({
  placements,
  providers,
}: {
  placements: DbAdPlacement[];
  providers: DbAdProvider[];
}) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const byKey = new Map(placements.map((p) => [p.placement_key, p]));

  function chainLabel(pl: DbAdPlacement | undefined): string {
    if (!pl) return "not registered";
    const names = (pl.provider_ids as string[])
      .map((pid) => providers.find((p) => p.id === pid)?.name)
      .filter(Boolean);
    return names.length > 0 ? names.join(" → ") : "no provider";
  }

  // Build the markdown document for the whole site
  const md = Object.entries(PAGE_MAP)
    .map(([, page]) => {
      const lines = [`## ${page.title}`, ""];
      for (const s of page.sections) {
        if (!s.slot) {
          lines.push(`- ${s.label}`);
          continue;
        }
        const pl = byKey.get(s.slot);
        const status = !pl
          ? "⚠ not registered"
          : pl.is_active
            ? "✅ on"
            : "⛔ off";
        lines.push(
          `- **${s.slot}** (${s.native ? "native banner" : "banner"}), ${status}, ${chainLabel(pl)}`,
        );
      }
      return lines.join("\n");
    })
    .join("\n\n");

  async function copyMarkdown() {
    try {
      await navigator.clipboard.writeText(`# FRELUX Ad Slot Map\n\n${md}\n`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable, ignore
    }
  }

  return (
    <div className="mb-6 rounded-xl border border-border/70 bg-card p-4 dark:border-white/10">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground">
          {t("Ad Slot Page Map, where every slot sits")}
        </h3>
        <AdminButton variant="secondary" onClick={copyMarkdown}>
          {copied ? (
            <>
              <Check className="h-4 w-4" /> {t("Copied")}
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" /> {t("Copy markdown")}
            </>
          )}
        </AdminButton>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Object.entries(PAGE_MAP).map(([mapKey, page]) => (
          <div
            key={mapKey}
            className="rounded-lg border border-border/50 bg-background/60 p-3 dark:border-white/5"
          >
            <p className="mb-2 text-xs font-semibold text-card-foreground dark:text-muted-foreground">
              {page.title}
            </p>
            <div className="flex flex-col gap-1">
              {page.sections.map((s, i) => {
                if (!s.slot) {
                  return (
                    <div
                      key={i}
                      className="rounded-md bg-muted/70 px-2 py-1.5 text-xs text-muted-foreground dark:bg-white/5"
                    >
                      {s.label}
                    </div>
                  );
                }
                const pl = byKey.get(s.slot);
                const on = pl?.is_active ?? false;
                return (
                  <div
                    key={i}
                    className={classNames(
                      "flex items-center justify-between gap-2 rounded-md border px-2 py-1.5",
                      on
                        ? "border-brand-purple/40 bg-primary/10"
                        : "border-border/60 bg-muted/40 dark:border-white/10 dark:bg-white/5",
                    )}
                  >
                    <span className="min-w-0 truncate text-xs font-semibold text-brand-purple">
                      {s.slot}
                      <span className="ml-1 font-normal text-muted-foreground">
                        ({s.native ? "native" : "banner"})
                      </span>
                    </span>
                    <span
                      className={classNames(
                        "shrink-0 text-xs font-semibold",
                        !pl
                          ? "text-red-500"
                          : on
                            ? "text-accent-green"
                            : "text-muted-foreground",
                      )}
                    >
                      {!pl
                        ? "not registered"
                        : on
                          ? `on · ${pl.page_target}`
                          : "off"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function getProviderCredential(prov: DbAdProvider, key: string): string {
  const creds = prov.credentials as Record<string, unknown> | null;
  return typeof creds?.[key] === "string" ? (creds[key] as string) : "";
}

function PlacementForm({
  initial,
  providers,
  onClose,
  onSaved,
}: {
  initial: DbAdPlacement | null;
  providers: DbAdProvider[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  const [placementKey, setPlacementKey] = useState(
    initial?.placement_key ?? "",
  );
  const [placementName, setPlacementName] = useState(
    initial?.placement_name ?? "",
  );
  const [placementType, setPlacementType] = useState(
    initial?.placement_type ?? "banner",
  );
  const [pageTarget, setPageTarget] = useState(
    initial?.page_target ?? "global",
  );
  const [isActive, setIsActive] = useState(initial?.is_active ?? true);
  const [providerIds, setProviderIds] = useState<string[]>(
    initial?.provider_ids ?? [],
  );
  const [adUnitIds, setAdUnitIds] = useState<Record<string, string>>(
    initial?.ad_unit_ids ?? {},
  );
  const [displayRules, setDisplayRules] = useState(
    initial?.display_rules ?? {
      mobile: true,
      desktop: true,
      refresh_seconds: 0,
      min_height: 100,
    },
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function slugify(s: string) {
    return s
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
  }

  function toggleProvider(id: string) {
    setProviderIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  }

  function moveProvider(id: string, dir: -1 | 1) {
    const idx = providerIds.indexOf(id);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= providerIds.length) return;
    const newArr = [...providerIds];
    [newArr[idx], newArr[swapIdx]] = [newArr[swapIdx], newArr[idx]];
    setProviderIds(newArr);
  }

  async function onSave() {
    if (!placementName.trim()) {
      setFormError("Placement name is required");
      return;
    }
    const finalKey = placementKey || slugify(placementName);
    if (!finalKey) {
      setFormError("Invalid placement key");
      return;
    }
    setSaving(true);
    setFormError(null);
    const payload = {
      placement_key: finalKey,
      placement_name: placementName.trim(),
      placement_type: placementType,
      page_target: pageTarget,
      is_active: isActive,
      provider_ids: providerIds,
      ad_unit_ids: adUnitIds,
      display_rules: displayRules,
    };
    let data: unknown = null;
    let error: { message: string; code?: string } | null = null;
    try {
      ({ data, error } = initial
        ? await supabase
            .from("ad_placements")
            .update(payload)
            .eq("id", initial.id)
            .select("id")
        : await supabase.from("ad_placements").insert(payload).select("id"));
    } catch (e) {
      error = { message: e instanceof Error ? e.message : String(e) };
    }
    setSaving(false);
    if (error) {
      setFormError(
        error.code === "23505" || /duplicate key/i.test(error.message)
          ? `Not saved: another placement already uses the key "${finalKey}". Choose a different key.`
          : `Not saved: ${error.message}`,
      );
      return;
    }
    // Row security can refuse a write without an error: nothing comes back.
    if (!wroteRows(data)) {
      setFormError(
        "Not saved: the change was refused (no permission or the placement no longer exists).",
      );
      return;
    }
    clearAdConfigCache();
    onSaved();
  }

  const activeProviders = providers.filter(
    (p) => p.is_active || providerIds.includes(p.id),
  );

  return (
    <AdminModal
      open
      onClose={onClose}
      title={initial ? "Edit Placement" : "Add Placement"}
      maxWidth="max-w-2xl"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField label="Placement Name">
          <AdminInput
            value={placementName}
            onChange={(e) => setPlacementName(e.target.value)}
          />
        </AdminField>
        <AdminField label="Placement Key" hint="URL friendly identifier">
          <AdminInput
            value={placementKey}
            onChange={(e) => setPlacementKey(e.target.value)}
            placeholder="auto from name"
            disabled={!!initial}
          />
        </AdminField>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <AdminField label="Type">
          <AdminSelect
            value={placementType}
            onChange={(e) =>
              setPlacementType(e.target.value as typeof placementType)
            }
          >
            {Object.entries(PLACEMENT_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </AdminSelect>
        </AdminField>
        <AdminField label="Page Target">
          <AdminSelect
            value={pageTarget}
            onChange={(e) => setPageTarget(e.target.value as typeof pageTarget)}
          >
            {Object.entries(PAGE_TARGET_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </AdminSelect>
        </AdminField>
        <AdminField label="Active">
          <div className="pt-2">
            <Toggle
              srLabel="Active"
              checked={isActive}
              onChange={setIsActive}
            />
          </div>
        </AdminField>
      </div>

      {/* Display rules */}
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
          {t("Display Rules")}
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField label="Show on Mobile">
            <div className="pt-2">
              <Toggle
                srLabel="Show on mobile"
                checked={displayRules.mobile}
                onChange={(v) =>
                  setDisplayRules({ ...displayRules, mobile: v })
                }
              />
            </div>
          </AdminField>
          <AdminField label="Show on Desktop">
            <div className="pt-2">
              <Toggle
                srLabel="Show on desktop"
                checked={displayRules.desktop}
                onChange={(v) =>
                  setDisplayRules({ ...displayRules, desktop: v })
                }
              />
            </div>
          </AdminField>
          <AdminField label="Refresh (seconds)" hint="0 = no refresh">
            <AdminInput
              type="number"
              value={displayRules.refresh_seconds}
              onChange={(e) =>
                setDisplayRules({
                  ...displayRules,
                  refresh_seconds: Number(e.target.value),
                })
              }
            />
          </AdminField>
          <AdminField label="Min Height (px)">
            <AdminInput
              type="number"
              value={displayRules.min_height}
              onChange={(e) =>
                setDisplayRules({
                  ...displayRules,
                  min_height: Number(e.target.value),
                })
              }
            />
          </AdminField>
        </div>
      </div>

      {/* Provider assignment + ad unit IDs */}
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
          {t("Provider Fallback Chain")}
        </h3>
        <p className="mb-2 text-xs text-muted-foreground dark:text-muted-foreground">
          Select providers in order of priority. The first provider with a
          configured ad unit ID will be used; if it fails, the next provider is
          tried.
        </p>
        {activeProviders.length === 0 && (
          <p className="text-sm text-muted-foreground dark:text-muted-foreground">
            {t(
              "No active providers. Enable providers in the Providers tab first.",
            )}
          </p>
        )}
        <div className="space-y-2">
          {activeProviders.map((prov) => {
            const isSelected = providerIds.includes(prov.id);
            const order = providerIds.indexOf(prov.id);
            return (
              <div
                key={prov.id}
                className={classNames(
                  "flex items-center gap-3 rounded-lg border p-3",
                  isSelected
                    ? "border-brand-purple bg-primary/5"
                    : "border-border dark:border-border border-border",
                )}
              >
                <AdminButton
                  type="button"
                  onClick={() => toggleProvider(prov.id)}
                  className={classNames(
                    "flex h-5 w-5 items-center justify-center rounded border",
                    isSelected
                      ? "border-brand-purple bg-primary text-primary-foreground"
                      : "border-border",
                  )}
                >
                  {isSelected && <Check className="h-3 w-3" />}
                </AdminButton>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground dark:text-primary-foreground">
                    {prov.name}
                  </p>
                  {isSelected && (
                    <>
                      {/* Format chooser, providers with multiple in-slot
                          formats let the admin pick which one this placement
                          renders. Config-driven: driven by the provider's
                          credentials, never hardcoded per-slug logic beyond
                          the format catalog. */}
                      {prov.slug === "adsterra" && (
                        <AdminSelect
                          aria-label="Ad network unit format"
                          className="mt-1.5 text-xs"
                          value={
                            adUnitIds[prov.id] &&
                            adUnitIds[prov.id] ===
                              getProviderCredential(prov, "native_banner_key")
                              ? "native_banner"
                              : "banner"
                          }
                          onChange={(e) => {
                            const creds = prov.credentials as Record<
                              string,
                              unknown
                            > | null;
                            const banner =
                              typeof creds?.key === "string" ? creds.key : "";
                            const native =
                              typeof creds?.native_banner_key === "string"
                                ? (creds.native_banner_key as string)
                                : "";
                            const chosen =
                              e.target.value === "native_banner"
                                ? native
                                : banner;
                            setAdUnitIds({
                              ...adUnitIds,
                              [prov.id]: chosen,
                            });
                          }}
                        >
                          <option value="banner">
                            {t("Banner (atOptions)")}
                          </option>
                          <option value="native_banner">
                            {t("Native Banner (in-place)")}
                          </option>
                        </AdminSelect>
                      )}
                      {prov.slug === "monetag" && (
                        <AdminSelect
                          aria-label="Monetag unit format"
                          className="mt-1.5 text-xs"
                          value={
                            adUnitIds[prov.id] &&
                            adUnitIds[prov.id] ===
                              getProviderCredential(
                                prov,
                                "native_banner_zone_id",
                              )
                              ? "native_banner"
                              : adUnitIds[prov.id] &&
                                  adUnitIds[prov.id] ===
                                    getProviderCredential(
                                      prov,
                                      "inpage_push_zone_id",
                                    )
                                ? "inpage_push"
                                : "display"
                          }
                          onChange={(e) => {
                            const creds = prov.credentials as Record<
                              string,
                              unknown
                            > | null;
                            const zone =
                              typeof creds?.zone_id === "string"
                                ? creds.zone_id
                                : "";
                            const native =
                              typeof creds?.native_banner_zone_id === "string"
                                ? (creds.native_banner_zone_id as string)
                                : "";
                            const push =
                              typeof creds?.inpage_push_zone_id === "string"
                                ? (creds.inpage_push_zone_id as string)
                                : "";
                            const chosen =
                              e.target.value === "native_banner"
                                ? native
                                : e.target.value === "inpage_push"
                                  ? push
                                  : zone;
                            setAdUnitIds({
                              ...adUnitIds,
                              [prov.id]: chosen,
                            });
                          }}
                        >
                          <option value="display">
                            {t("Standard Display Zone")}
                          </option>
                          <option value="native_banner">
                            {t("Native Banner Zone")}
                          </option>
                          <option value="inpage_push">
                            {t("In-Page Push Zone")}
                          </option>
                        </AdminSelect>
                      )}
                      <AdminInput
                        type="text"
                        className="mt-1.5 text-xs"
                        value={adUnitIds[prov.id] ?? ""}
                        onChange={(e) =>
                          setAdUnitIds({
                            ...adUnitIds,
                            [prov.id]: e.target.value,
                          })
                        }
                        placeholder={
                          prov.slug === "google_adsense"
                            ? "AdSense slot ID (banner / in-article / multiplex unit)"
                            : `Ad unit ID for ${prov.name}`
                        }
                      />
                    </>
                  )}
                </div>
                {isSelected && order >= 0 && (
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold text-brand-purple">
                      #{order + 1}
                    </span>
                    <AdminIconButton
                      aria-label="Move up"
                      variant="ghost"
                      type="button"
                      onClick={() => moveProvider(prov.id, -1)}
                      disabled={order === 0}
                    >
                      <ArrowUp className="h-3 w-3" />
                    </AdminIconButton>
                    <AdminIconButton
                      aria-label="Move down"
                      variant="ghost"
                      type="button"
                      onClick={() => moveProvider(prov.id, 1)}
                      disabled={order === providerIds.length - 1}
                    >
                      <ArrowDown className="h-3 w-3" />
                    </AdminIconButton>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {formError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {formError}
        </div>
      )}
      <div className="flex justify-end gap-3 pt-2">
        <AdminButton variant="secondary" onClick={onClose}>
          {t("Cancel")}
        </AdminButton>
        <AdminButton onClick={onSave} disabled={saving}>
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}{" "}
          {saving ? "Saving…" : "Save"}
        </AdminButton>
      </div>
    </AdminModal>
  );
}

// =========================================================
// Analytics Tab
// =========================================================
function AnalyticsTab() {
  const { t } = useLanguage();
  const [events, setEvents] = useState<
    { event_type: string; count: number; revenue: number }[]
  >([]);
  const [providerStats, setProviderStats] = useState<
    {
      provider_name: string;
      event_type: string;
      count: number;
      revenue: number;
    }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState(30);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const since = new Date(Date.now() - days * 86_400_000).toISOString();
        const { data, error } = await supabase
          .from("ad_analytics_events")
          .select(
            "event_type, provider_id, revenue_estimated, created_at, ad_providers(name)",
          )
          .gte("created_at", since);
        if (cancelled) return;
        if (error) {
          setError(error.message);
          return;
        }

        // Aggregate by event type
        const byType: Record<string, { count: number; revenue: number }> = {};
        const byProvider: Record<
          string,
          {
            provider_name: string;
            event_type: string;
            count: number;
            revenue: number;
          }
        > = {};
        for (const ev of (data ?? []) as Array<Record<string, unknown>>) {
          const et = ev.event_type as string;
          const rev = Number(ev.revenue_estimated ?? 0);
          const provName =
            (ev.ad_providers as { name: string } | null)?.name ?? "Unknown";
          if (!byType[et]) byType[et] = { count: 0, revenue: 0 };
          byType[et].count++;
          byType[et].revenue += rev;
          const pk = `${provName}_${et}`;
          if (!byProvider[pk])
            byProvider[pk] = {
              provider_name: provName,
              event_type: et,
              count: 0,
              revenue: 0,
            };
          byProvider[pk].count++;
          byProvider[pk].revenue += rev;
        }
        setEvents(
          Object.entries(byType).map(([event_type, v]) => ({
            event_type,
            count: v.count,
            revenue: v.revenue,
          })),
        );
        setProviderStats(Object.values(byProvider));
      } catch (e) {
        if (!cancelled) {
          setError(
            e instanceof Error ? e.message : "Failed to load ad analytics.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [days]);

  const totalImpressions =
    events.find((e) => e.event_type === "impression")?.count ?? 0;
  const totalClicks = events.find((e) => e.event_type === "click")?.count ?? 0;
  const totalRewards =
    events.find((e) => e.event_type === "reward")?.count ?? 0;
  const totalRevenue = events.reduce((sum, e) => sum + e.revenue, 0);
  const ctr =
    totalImpressions > 0
      ? ((totalClicks / totalImpressions) * 100).toFixed(2)
      : "0";
  const completionRate =
    totalImpressions > 0
      ? ((totalRewards / totalImpressions) * 100).toFixed(1)
      : "0";

  const rangeControls = (
    <div className="mb-4 flex items-center gap-3">
      <span className="text-sm text-muted-foreground dark:text-muted-foreground">
        Time range:
      </span>
      {[7, 30, 90].map((d) => (
        <AdminButton
          key={d}
          type="button"
          onClick={() => setDays(d)}
          className={classNames(
            "rounded-md px-3 py-1 text-sm font-semibold",
            days === d
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted dark:text-muted-foreground/80 dark:hover:bg-card-foreground/90",
          )}
        >
          {d} days
        </AdminButton>
      ))}
    </div>
  );

  if (loading)
    return (
      <>
        {rangeControls}
        <StateMessage
          type="loading"
          title={t("Loading…")}
          message="Fetching ad analytics."
        />
      </>
    );
  if (error)
    return (
      <>
        {rangeControls}
        <StateMessage
          type="error"
          title={t("Analytics Error")}
          message={error}
        />
      </>
    );

  return (
    <>
      {rangeControls}

      {/* Summary cards */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Impressions", value: totalImpressions.toLocaleString() },
          { label: "Clicks", value: totalClicks.toLocaleString() },
          { label: "CTR", value: `${ctr}%` },
          { label: "Rewarded Views", value: totalRewards.toLocaleString() },
          { label: "Completion Rate", value: `${completionRate}%` },
          { label: "Est. Revenue", value: `$${totalRevenue.toFixed(2)}` },
        ].map((stat) => (
          <AdminCard key={stat.label} className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground dark:text-muted-foreground">
              {stat.label}
            </p>
            <p className="mt-1 text-xl font-bold text-foreground dark:text-primary-foreground">
              {stat.value}
            </p>
          </AdminCard>
        ))}
      </div>

      {/* Event breakdown */}
      <AdminCard className="mb-4 p-5">
        <h2 className="text-sm font-bold text-foreground dark:text-primary-foreground">
          {t("Event Breakdown")}
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {events.map((ev) => (
            <div
              key={ev.event_type}
              className="rounded-lg border border-border p-3 dark:border-border border-border"
            >
              <p className="text-xs font-semibold capitalize text-muted-foreground dark:text-muted-foreground">
                {ev.event_type}
              </p>
              <p className="mt-1 text-lg font-bold text-foreground dark:text-primary-foreground">
                {ev.count.toLocaleString()}
              </p>
              {ev.revenue > 0 && (
                <p className="text-xs text-accent-green">
                  ${ev.revenue.toFixed(2)}
                </p>
              )}
            </div>
          ))}
          {events.length === 0 && (
            <p className="text-sm text-muted-foreground dark:text-muted-foreground">
              {t("No events recorded yet.")}
            </p>
          )}
        </div>
      </AdminCard>

      {/* Provider performance */}
      <AdminCard className="p-5">
        <h2 className="text-sm font-bold text-foreground dark:text-primary-foreground">
          {t("Provider Performance")}
        </h2>
        {providerStats.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground dark:text-muted-foreground">
            No provider analytics yet. Events will appear here once ads start
            serving.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground dark:border-border border-border">
                  <th className="pb-2 pr-4">{t("Provider")}</th>
                  <th className="pb-2 pr-4">{t("Event Type")}</th>
                  <th className="pb-2 pr-4 text-right">{t("Count")}</th>
                  <th className="pb-2 text-right">{t("Revenue")}</th>
                </tr>
              </thead>
              <tbody>
                {providerStats.map((stat, i) => (
                  <tr
                    key={i}
                    className="border-b border-border/50 dark:border-border"
                  >
                    <td className="py-2 pr-4 font-medium text-foreground dark:text-primary-foreground">
                      {stat.provider_name}
                    </td>
                    <td className="py-2 pr-4 capitalize text-muted-foreground dark:text-muted-foreground">
                      {stat.event_type}
                    </td>
                    <td className="py-2 pr-4 text-right font-semibold">
                      {stat.count.toLocaleString()}
                    </td>
                    <td className="py-2 text-right text-accent-green">
                      ${stat.revenue.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>
    </>
  );
}

// =========================================================
// House Promos Tab: cross-site house ads (Heartsyncx on Frelux)
