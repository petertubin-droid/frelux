/**
 * Plan Studio settings, edited in Admin > Plan Studio.
 *
 * The drafting board's height, the size it opens at, autosave and the guided
 * tour were decided in code. They now live in `site_settings.plan_studio_settings`
 * (jsonb), read publicly through `site_settings_public_read` and written by
 * admins through `site_settings_admin_write`, so a change reaches every visitor
 * instead of the admin's own browser.
 *
 * Three rules, the same as the widget switches:
 *  - a value that is missing, NULL or the wrong shape means "the shipped
 *    default", because the studio must still draw a board;
 *  - a height outside the drawable range is clamped, not rejected, so one bad
 *    number cannot make the board unusable;
 *  - localStorage is a cache of the last site value this device read, never the
 *    source of truth, and a save is only reported once the database accepted it.
 */

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import {
  BOARD_HEIGHTS,
  type BoardHeights,
  type BoardSize,
} from "./board-view";

export interface PlanStudioSettings {
  /** The board's pixel height, per size, on a phone and on a wider screen. */
  boardHeights: BoardHeights;
  /** The size the studio opens at for a visitor who has never chosen one. */
  defaultBoardSize: BoardSize;
  /** Keep a draft in this browser while the plan is being drawn. */
  autosaveEnabled: boolean;
  /** Offer the guided tour the first time the studio is opened. */
  tutorialEnabled: boolean;
}

/** The board as it is drawn today. A row that says nothing keeps this. */
export const DEFAULT_PLAN_STUDIO_SETTINGS: PlanStudioSettings = {
  boardHeights: BOARD_HEIGHTS,
  defaultBoardSize: "standard",
  autosaveEnabled: true,
  tutorialEnabled: true,
};

/**
 * What each height may be, in pixels. The floor is a board that still shows a
 * room and its tools; the ceiling is a board a laptop screen can hold.
 */
export const BOARD_HEIGHT_LIMITS = {
  phone: { min: 160, max: 900 },
  desktop: { min: 240, max: 1400 },
} as const;

export const BOARD_SIZE_CHOICES: readonly BoardSize[] = [
  "compact",
  "standard",
  "tall",
];

export const BOARD_SIZE_NAMES: Record<BoardSize, string> = {
  compact: "Compact",
  standard: "Standard",
  tall: "Tall",
};

/** Cache of the last site value this device read. */
export const PLAN_STUDIO_SETTINGS_STORAGE_KEY = "frelux_plan_studio_settings_v1";
/** Fired whenever the shared value changes, for listeners outside React. */
export const PLAN_STUDIO_SETTINGS_EVENT = "frelux_plan_studio_settings_change";

/** Where the value on screen came from. */
export type PlanStudioSettingsSource = "default" | "cache" | "site";

export type PlanStudioSaveResult =
  | { ok: true; settings: PlanStudioSettings }
  | { ok: false; error: string; columnMissing: boolean };

function readHeight(
  value: unknown,
  fallback: number,
  limits: { min: number; max: number },
): number {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(limits.max, Math.max(limits.min, Math.round(n)));
}

/**
 * Read any stored/remote shape into settings. Anything missing or of the wrong
 * type falls back to the shipped default, and heights are clamped to
 * BOARD_HEIGHT_LIMITS.
 */
export function normalizePlanStudioSettings(raw: unknown): PlanStudioSettings {
  const o =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const heightsRaw =
    o.boardHeights && typeof o.boardHeights === "object" && !Array.isArray(o.boardHeights)
      ? (o.boardHeights as Record<string, unknown>)
      : {};
  const boardHeights = BOARD_SIZE_CHOICES.reduce((acc, size) => {
    const entryRaw =
      heightsRaw[size] && typeof heightsRaw[size] === "object" && !Array.isArray(heightsRaw[size])
        ? (heightsRaw[size] as Record<string, unknown>)
        : {};
    const fallback = DEFAULT_PLAN_STUDIO_SETTINGS.boardHeights[size];
    acc[size] = {
      phone: readHeight(entryRaw.phone, fallback.phone, BOARD_HEIGHT_LIMITS.phone),
      desktop: readHeight(
        entryRaw.desktop,
        fallback.desktop,
        BOARD_HEIGHT_LIMITS.desktop,
      ),
    };
    return acc;
  }, {} as BoardHeights);
  return {
    boardHeights,
    defaultBoardSize: BOARD_SIZE_CHOICES.includes(o.defaultBoardSize as BoardSize)
      ? (o.defaultBoardSize as BoardSize)
      : DEFAULT_PLAN_STUDIO_SETTINGS.defaultBoardSize,
    autosaveEnabled:
      typeof o.autosaveEnabled === "boolean"
        ? o.autosaveEnabled
        : DEFAULT_PLAN_STUDIO_SETTINGS.autosaveEnabled,
    tutorialEnabled:
      typeof o.tutorialEnabled === "boolean"
        ? o.tutorialEnabled
        : DEFAULT_PLAN_STUDIO_SETTINGS.tutorialEnabled,
  };
}

/** The message for a height that cannot be drawn on, or null when all are fine. */
export function validateBoardHeights(heights: BoardHeights): string | null {
  const screens = ["phone", "desktop"] as const;
  for (const size of BOARD_SIZE_CHOICES) {
    for (const screen of screens) {
      const value = heights?.[size]?.[screen];
      const limits = BOARD_HEIGHT_LIMITS[screen];
      if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        value < limits.min ||
        value > limits.max
      ) {
        return `${BOARD_SIZE_NAMES[size]} board on a ${screen === "phone" ? "phone" : "laptop or desktop"} must be between ${limits.min} and ${limits.max} px.`;
      }
    }
  }
  // Compact, Standard and Tall are a ladder: a "Compact" taller than
  // "Standard" makes the size buttons do the opposite of what they say.
  for (const screen of screens) {
    const where = screen === "phone" ? "a phone" : "a laptop or desktop";
    for (let i = 1; i < BOARD_SIZE_CHOICES.length; i++) {
      const smaller = BOARD_SIZE_CHOICES[i - 1];
      const larger = BOARD_SIZE_CHOICES[i];
      if (heights[smaller][screen] > heights[larger][screen]) {
        return `On ${where}, the ${BOARD_SIZE_NAMES[smaller]} board (${heights[smaller][screen]} px) must not be taller than the ${BOARD_SIZE_NAMES[larger]} board (${heights[larger][screen]} px).`;
      }
    }
  }
  return null;
}

export function isMissingPlanStudioColumn(message: string | undefined): boolean {
  return /plan_studio_settings|PGRST204|42703|column .* does not exist/i.test(
    message ?? "",
  );
}

function readCache(): { settings: PlanStudioSettings; found: boolean } {
  if (typeof window === "undefined")
    return { settings: DEFAULT_PLAN_STUDIO_SETTINGS, found: false };
  try {
    const raw = window.localStorage.getItem(PLAN_STUDIO_SETTINGS_STORAGE_KEY);
    if (!raw) return { settings: DEFAULT_PLAN_STUDIO_SETTINGS, found: false };
    return { settings: normalizePlanStudioSettings(JSON.parse(raw)), found: true };
  } catch {
    return { settings: DEFAULT_PLAN_STUDIO_SETTINGS, found: false };
  }
}

function writeCache(next: PlanStudioSettings) {
  try {
    window.localStorage.setItem(
      PLAN_STUDIO_SETTINGS_STORAGE_KEY,
      JSON.stringify(next),
    );
  } catch {
    /* private mode or quota: the in-memory value still applies */
  }
}

// ─────────────────────────────────────────────
// Shared store: one fetch, every mounted component reads the same value
// ─────────────────────────────────────────────

interface StoreState {
  settings: PlanStudioSettings;
  source: PlanStudioSettingsSource;
  /** True once the site value was read, or the read finished without one. */
  loaded: boolean;
  /** The site has no plan_studio_settings column yet (migration not applied). */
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
        new CustomEvent(PLAN_STUDIO_SETTINGS_EVENT, { detail: state.settings }),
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

/** The settings currently in force on this device. */
export function getPlanStudioSettings(): PlanStudioSettings {
  return state.settings;
}

/** Test helper: forget the loaded value and re-read the cache. */
export function resetPlanStudioSettingsStore() {
  loadState = "idle";
  state = initialState();
  listeners.forEach((l) => l());
}

type SiteSettingsClient = { from: (table: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any
let clientOverride: (() => Promise<SiteSettingsClient | null>) | null = null;

/** Test seam: route site_settings reads/writes through a fake client. */
export function setPlanStudioSettingsClientForTests(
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
export async function loadPlanStudioSettings(): Promise<void> {
  if (loadState !== "idle") return;
  loadState = "loading";
  try {
    const supabase = await client();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("site_settings")
      .select("plan_studio_settings")
      .limit(1)
      .maybeSingle();
    // An admin save that finished meanwhile wins over this older read.
    if (loadState !== "loading") return;
    if (error) {
      if (isMissingPlanStudioColumn(error.message)) emit({ columnMissing: true });
      return; // offline or not deployed: keep the cached value
    }
    const raw = (data as { plan_studio_settings?: unknown } | null)
      ?.plan_studio_settings;
    const settings = normalizePlanStudioSettings(raw);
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
 * Save the studio settings for EVERY visitor (admins only; RLS refuses anyone
 * else). The value on screen changes only after the database accepted it.
 */
export async function savePlanStudioSettings(
  patch: Partial<PlanStudioSettings>,
): Promise<PlanStudioSaveResult> {
  try {
    const supabase = await client();
    if (!supabase) {
      return {
        ok: false,
        columnMissing: false,
        error:
          "The site database is not configured, so the Plan Studio settings could not be saved.",
      };
    }
    // Read the current row so a field this screen did not touch keeps the value
    // the site has, not the one this device last cached.
    const { data: row, error: readError } = await supabase
      .from("site_settings")
      .select("id, plan_studio_settings")
      .limit(1)
      .maybeSingle();
    if (readError) {
      const missing = isMissingPlanStudioColumn(readError.message);
      if (missing) emit({ columnMissing: true });
      return {
        ok: false,
        columnMissing: missing,
        error: missing
          ? "The database has not been updated for Plan Studio settings yet. Apply the latest migrations, then save again."
          : `Could not read the site settings: ${readError.message}`,
      };
    }
    const current = row as { id?: string; plan_studio_settings?: unknown } | null;
    if (!current?.id) {
      return {
        ok: false,
        columnMissing: false,
        error: "No site settings row was found, so nothing could be saved.",
      };
    }
    const next = normalizePlanStudioSettings({
      ...normalizePlanStudioSettings(current.plan_studio_settings),
      ...patch,
      boardHeights: {
        ...normalizePlanStudioSettings(current.plan_studio_settings).boardHeights,
        ...(patch.boardHeights ?? {}),
      },
    });
    const { data: saved, error } = await supabase
      .from("site_settings")
      .update({ plan_studio_settings: next })
      .eq("id", current.id)
      .select("plan_studio_settings")
      .maybeSingle();
    if (error) {
      const missing = isMissingPlanStudioColumn(error.message);
      if (missing) emit({ columnMissing: true });
      return {
        ok: false,
        columnMissing: missing,
        error: missing
          ? "The database has not been updated for Plan Studio settings yet. Apply the latest migrations, then save again."
          : `The settings were not saved: ${error.message}`,
      };
    }
    // Under RLS a non-admin update matches no row and returns nothing.
    if (!saved) {
      return {
        ok: false,
        columnMissing: false,
        error:
          "The settings were not saved: only an admin can change Plan Studio for the whole site.",
      };
    }
    const confirmed = normalizePlanStudioSettings(
      (saved as { plan_studio_settings?: unknown }).plan_studio_settings,
    );
    loadState = "done"; // a pending older read must not overwrite this
    writeCache(confirmed);
    emit({
      settings: confirmed,
      source: "site",
      loaded: true,
      columnMissing: false,
    });
    return { ok: true, settings: confirmed };
  } catch (e) {
    return {
      ok: false,
      columnMissing: false,
      error: `The settings were not saved: ${e instanceof Error ? e.message : "network error"}.`,
    };
  }
}

/** Hook: the site-wide Plan Studio settings, reactive, plus an admin save. */
export function usePlanStudioSettings() {
  const snap = useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    void loadPlanStudioSettings();
  }, []);

  const updatePlanStudioSettings = useCallback(
    async (patch: Partial<PlanStudioSettings>): Promise<PlanStudioSaveResult> => {
      setSaving(true);
      setSaveError(null);
      const result = await savePlanStudioSettings(patch);
      setSaving(false);
      if (!result.ok) setSaveError(result.error);
      return result;
    },
    [],
  );

  return {
    ...snap.settings,
    source: snap.source,
    /**
     * True when these heights came from the site row (or the cache of one).
     * False means the shipped defaults, and the studio keeps its original
     * class list, so a site that never touched the setting is unchanged.
     */
    siteBoardHeights: snap.source !== "default",
    loaded: snap.loaded,
    columnMissing: snap.columnMissing,
    saving,
    saveError,
    updatePlanStudioSettings,
  };
}
