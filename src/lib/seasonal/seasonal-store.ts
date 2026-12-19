import { useEffect, useSyncExternalStore } from "react";
import {
  DEFAULT_SEASONAL_DECOR,
  normalizeSeasonalDecor,
  resolveSeasonalDecor,
  type ResolvedSeasonalDecor,
  type SeasonalDecorConfig,
  type VisitorEnvironment,
} from "./seasonal-decor";

/**
 * One shared copy of the admin's seasonal settings plus the visitor's own
 * preferences, so the header logo, the rail logo and the particle layer all
 * read a single fetch and switch together.
 */

export const DISMISS_STORAGE_KEY = "frelux:seasonal-decor-dismissed";

type Listener = () => void;
const listeners = new Set<Listener>();
let config: SeasonalDecorConfig = normalizeSeasonalDecor(
  DEFAULT_SEASONAL_DECOR,
);
let loadState: "idle" | "loading" | "done" = "idle";
let dismissed = readDismissed();
let snapshot = { config, dismissed };

function emit() {
  snapshot = { config, dismissed };
  listeners.forEach((l) => l());
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readDismissed(): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      window.localStorage.getItem(DISMISS_STORAGE_KEY) === "1"
    );
  } catch {
    return false;
  }
}

/** Replace the shared config (admin save, preview, tests). */
export function setSeasonalDecorConfig(next: unknown) {
  config = normalizeSeasonalDecor(next);
  loadState = "done";
  emit();
}

/** The visitor's own switch. Persists on this device only. */
export function setSeasonalDismissed(value: boolean) {
  dismissed = value;
  try {
    if (value) window.localStorage.setItem(DISMISS_STORAGE_KEY, "1");
    else window.localStorage.removeItem(DISMISS_STORAGE_KEY);
  } catch {
    /* private mode: keep the in-memory choice for this visit */
  }
  emit();
}

/** Test helper: forget everything loaded. */
export function resetSeasonalStore() {
  config = normalizeSeasonalDecor(DEFAULT_SEASONAL_DECOR);
  loadState = "idle";
  dismissed = readDismissed();
  emit();
}

async function loadOnce() {
  if (loadState !== "idle") return;
  loadState = "loading";
  try {
    const { getSupabase, isSupabaseConfigured } =
      await import("@/lib/supabase-lazy");
    if (!isSupabaseConfigured) {
      loadState = "done";
      return;
    }
    const supabase = await getSupabase();
    const { data, error } = await supabase
      .from("site_settings")
      .select("seasonal_decor")
      .limit(1)
      .maybeSingle();
    // Admin may have saved meanwhile; that value wins.
    if (loadState !== "loading") return;
    if (!error && data) {
      config = normalizeSeasonalDecor(
        (data as { seasonal_decor?: unknown }).seasonal_decor,
      );
      emit();
    }
  } catch {
    /* column not deployed yet or offline: decorations stay off */
  } finally {
    if (loadState === "loading") loadState = "done";
  }
}

export function useSeasonalState() {
  const state = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot,
  );
  useEffect(() => {
    void loadOnce();
  }, []);
  return state;
}

function media(query: string): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia(query).matches
    );
  } catch {
    return false;
  }
}

export function readVisitorEnvironment(
  isDismissed: boolean,
): VisitorEnvironment {
  const nav =
    typeof navigator !== "undefined"
      ? (navigator as Navigator & { connection?: { saveData?: boolean } })
      : undefined;
  return {
    reducedMotion: media("(prefers-reduced-motion: reduce)"),
    smallScreen: media("(max-width: 640px)"),
    saveData: nav?.connection?.saveData === true,
    dismissed: isDismissed,
  };
}

function subscribeMotion(listener: Listener) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function")
    return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener?.("change", listener);
  return () => mq.removeEventListener?.("change", listener);
}

/** What the current visitor should see right now. */
export function useSeasonalDecor(
  override?: SeasonalDecorConfig,
): ResolvedSeasonalDecor & { config: SeasonalDecorConfig; dismissed: boolean } {
  const state = useSeasonalState();
  const reduced = useSyncExternalStore(
    subscribeMotion,
    () => media("(prefers-reduced-motion: reduce)"),
    () => false,
  );
  const cfg = override ?? state.config;
  const env = {
    ...readVisitorEnvironment(override ? false : state.dismissed),
    reducedMotion: reduced,
  };
  return {
    ...resolveSeasonalDecor(
      cfg,
      env,
      override ? undefinedDateForPreview(cfg) : new Date(),
    ),
    config: cfg,
    dismissed: state.dismissed,
  };
}

/** A preview shows the decoration even outside its date window. */
function undefinedDateForPreview(cfg: SeasonalDecorConfig): Date {
  if (cfg.schedule.mode === "always") return new Date();
  const [m, d] = cfg.schedule.start.split("-").map(Number);
  return new Date(2026, m - 1, d, 12);
}
