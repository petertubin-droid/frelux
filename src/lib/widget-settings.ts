/**
 * Global UI widget visibility toggles.
 *
 * Controls whether high-profile floating/sticky UI widgets (the mobile bottom
 * navigation bar and the floating AI live chat assistant) are shown on the
 * public site.
 *
 * The switches are SITE-WIDE: they live in `site_settings.widget_settings`
 * (jsonb), read publicly through `site_settings_public_read` and written by
 * admins through `site_settings_admin_write`. Every visitor's device reads the
 * site value. localStorage only keeps the last value this device read, so a
 * returning visitor sees the right bar before the network answers; it is a
 * cache, never the source of truth, and a save is only reported once the
 * database accepted it.
 *
 * Both default to off. A database that has not run the migration yet keeps
 * the old behaviour (this device's cached value) and the admin is told the
 * switch cannot be saved for everyone until the migration is applied.
 */

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

export interface WidgetSettings {
  bottomNavEnabled: boolean;
  liveChatEnabled: boolean;
}

/** Cache of the last site value this device read. */
export const WIDGET_SETTINGS_STORAGE_KEY = "frelux_widget_settings_v1";
/** Kept for listeners elsewhere; fired whenever the shared value changes. */
export const WIDGET_SETTINGS_EVENT = "frelux_widget_settings_change";

export const DEFAULT_WIDGET_SETTINGS: WidgetSettings = {
  bottomNavEnabled: false,
  liveChatEnabled: false,
};

/** Where the value on screen came from. */
export type WidgetSettingsSource = "default" | "cache" | "site";

export type WidgetSaveResult =
  | { ok: true; settings: WidgetSettings }
  | { ok: false; error: string; columnMissing: boolean };

/** Read any stored/remote shape into two booleans; anything else is "off". */
export function normalizeWidgetSettings(raw: unknown): WidgetSettings {
  const o =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    bottomNavEnabled:
      typeof o.bottomNavEnabled === "boolean"
        ? o.bottomNavEnabled
        : DEFAULT_WIDGET_SETTINGS.bottomNavEnabled,
    liveChatEnabled:
      typeof o.liveChatEnabled === "boolean"
        ? o.liveChatEnabled
        : DEFAULT_WIDGET_SETTINGS.liveChatEnabled,
  };
}

export function isMissingWidgetColumn(message: string | undefined): boolean {
  return /widget_settings|PGRST204|42703|column .* does not exist/i.test(
    message ?? "",
  );
}

function readCache(): { settings: WidgetSettings; found: boolean } {
  if (typeof window === "undefined")
    return { settings: DEFAULT_WIDGET_SETTINGS, found: false };
  try {
    const raw = window.localStorage.getItem(WIDGET_SETTINGS_STORAGE_KEY);
    if (!raw) return { settings: DEFAULT_WIDGET_SETTINGS, found: false };
    return { settings: normalizeWidgetSettings(JSON.parse(raw)), found: true };
  } catch {
    return { settings: DEFAULT_WIDGET_SETTINGS, found: false };
  }
}

function writeCache(next: WidgetSettings) {
  try {
    window.localStorage.setItem(
      WIDGET_SETTINGS_STORAGE_KEY,
      JSON.stringify(next),
    );
  } catch {
    /* private mode or quota: the in-memory value still applies */
  }
}

// ─────────────────────────────────────────────
// Shared store: one fetch, every mounted component switches together
// ─────────────────────────────────────────────

interface StoreState {
  settings: WidgetSettings;
  source: WidgetSettingsSource;
  /** True once the site value was read, or the read finished without one. */
  loaded: boolean;
  /** The site has no widget_settings column yet (migration not applied). */
  columnMissing: boolean;
}

type Listener = () => void;
const listeners = new Set<Listener>();
let loadState: "idle" | "loading" | "done" = "idle";
let state: StoreState = initialState();

function initialState(): StoreState {
  const cache = readCache();
  return {
    settings: cache.settings,
    source: cache.found ? "cache" : "default",
    loaded: false,
    columnMissing: false,
  };
}

function emit(next: Partial<StoreState>) {
  state = { ...state, ...next };
  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(
        new CustomEvent(WIDGET_SETTINGS_EVENT, { detail: state.settings }),
      );
    } catch {
      /* CustomEvent unavailable: React listeners still update */
    }
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The value currently in force on this device. */
export function getWidgetSettings(): WidgetSettings {
  return state.settings;
}

/** Test helper: forget the loaded value and re-read the cache. */
export function resetWidgetSettingsStore() {
  loadState = "idle";
  state = initialState();
  listeners.forEach((l) => l());
}

type SiteSettingsClient = { from: (table: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any
let clientOverride: (() => Promise<SiteSettingsClient | null>) | null = null;

/** Test seam: route site_settings reads/writes through a fake client. */
export function setWidgetSettingsClientForTests(
  factory: (() => Promise<SiteSettingsClient | null>) | null,
) {
  clientOverride = factory;
}

async function client(): Promise<SiteSettingsClient | null> {
  if (clientOverride) return clientOverride();
  const { getSupabase, isSupabaseConfigured } = await import(
    "@/lib/supabase-lazy"
  );
  if (!isSupabaseConfigured) return null;
  return getSupabase();
}

/** Read the site value once per page load. Safe to call repeatedly. */
export async function loadWidgetSettings(): Promise<void> {
  if (loadState !== "idle") return;
  loadState = "loading";
  try {
    const supabase = await client();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("site_settings")
      .select("widget_settings")
      .limit(1)
      .maybeSingle();
    // An admin save that finished meanwhile wins over this older read.
    if (loadState !== "loading") return;
    if (error) {
      if (isMissingWidgetColumn(error.message)) emit({ columnMissing: true });
      return; // offline or not deployed: keep the cached value
    }
    const raw = (data as { widget_settings?: unknown } | null)?.widget_settings;
    const settings = normalizeWidgetSettings(raw);
    writeCache(settings);
    emit({ settings, source: "site" });
  } catch {
    /* network failure: keep the cached value */
  } finally {
    if (loadState === "loading") loadState = "done";
    if (!state.loaded) emit({ loaded: true });
  }
}

/**
 * Save switches for EVERY visitor (admins only; RLS refuses anyone else).
 * The value on screen changes only after the database accepted it.
 */
export async function saveWidgetSettings(
  patch: Partial<WidgetSettings>,
): Promise<WidgetSaveResult> {
  try {
    const supabase = await client();
    if (!supabase) {
      return {
        ok: false,
        columnMissing: false,
        error: "The site database is not configured, so the switch could not be saved for visitors.",
      };
    }
    // Read the current row so the other switch is kept as the site has it,
    // not as this device last cached it.
    const { data: row, error: readError } = await supabase
      .from("site_settings")
      .select("id, widget_settings")
      .limit(1)
      .maybeSingle();
    if (readError) {
      const missing = isMissingWidgetColumn(readError.message);
      if (missing) emit({ columnMissing: true });
      return {
        ok: false,
        columnMissing: missing,
        error: missing
          ? "The database has not been updated for site-wide widget switches yet. Apply the latest migrations, then switch again."
          : `Could not read the site settings: ${readError.message}`,
      };
    }
    const current = row as { id?: string; widget_settings?: unknown } | null;
    if (!current?.id) {
      return {
        ok: false,
        columnMissing: false,
        error: "No site settings row was found, so the switch could not be saved.",
      };
    }
    const next: WidgetSettings = {
      ...normalizeWidgetSettings(current.widget_settings),
      ...patch,
    };
    const { data: saved, error } = await supabase
      .from("site_settings")
      .update({ widget_settings: next })
      .eq("id", current.id)
      .select("widget_settings")
      .maybeSingle();
    if (error) {
      const missing = isMissingWidgetColumn(error.message);
      if (missing) emit({ columnMissing: true });
      return {
        ok: false,
        columnMissing: missing,
        error: missing
          ? "The database has not been updated for site-wide widget switches yet. Apply the latest migrations, then switch again."
          : `The switch was not saved: ${error.message}`,
      };
    }
    // Under RLS a non-admin update matches no row and returns nothing.
    if (!saved) {
      return {
        ok: false,
        columnMissing: false,
        error: "The switch was not saved: only an admin can change it for the whole site.",
      };
    }
    const confirmed = normalizeWidgetSettings(
      (saved as { widget_settings?: unknown }).widget_settings,
    );
    loadState = "done"; // a pending older read must not overwrite this
    writeCache(confirmed);
    emit({ settings: confirmed, source: "site", loaded: true, columnMissing: false });
    return { ok: true, settings: confirmed };
  } catch (e) {
    return {
      ok: false,
      columnMissing: false,
      error: `The switch was not saved: ${e instanceof Error ? e.message : "network error"}.`,
    };
  }
}

/** Hook: the site-wide switches, reactive, plus an admin save. */
export function useWidgetSettings() {
  const snap = useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    void loadWidgetSettings();
  }, []);

  const updateWidgetSettings = useCallback(
    async (patch: Partial<WidgetSettings>): Promise<WidgetSaveResult> => {
      setSaving(true);
      setSaveError(null);
      const result = await saveWidgetSettings(patch);
      setSaving(false);
      if (!result.ok) setSaveError(result.error);
      return result;
    },
    [],
  );

  return {
    ...snap.settings,
    source: snap.source,
    loaded: snap.loaded,
    columnMissing: snap.columnMissing,
    saving,
    saveError,
    updateWidgetSettings,
  };
}
