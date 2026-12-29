/**
 * Automatic browser draft persistence for Plan Studio.
 *
 * Keeps the active drawing continuously saved in localStorage under its own
 * versioned key (separate from the explicit "Saved in this browser" library)
 * so refreshing the page or accidentally closing the tab never loses work.
 * Corrupt or outdated payloads are validated through `parsePreset` and fail
 * safely to `null` rather than crashing the editor.
 */

import { marketRoofFor } from "./market-drawing-defaults";
import {
  emptyPreset,
  parsePreset,
  serializePreset,
  type PresetDocument,
} from "@/lib/plans/preset-document";

export const AUTOSAVE_STORAGE_KEY = "frelux.preset-studio.autosave.v1";

export interface AutosaveDraft {
  version: 1;
  savedAt: string;
  floor: number;
  document: PresetDocument;
  /** True when an empty board was explicitly auto-saved (e.g. after deleting all items). */
  allowEmpty?: boolean;
}

/**
 * True when the drawing holds user work worth saving and restoring across a
 * refresh. An untouched blank board stays empty so opening a fresh studio
 * never announces a bogus recovered draft.
 */
function isMarketDefaultRoof(doc: PresetDocument): boolean {
  const roof = doc.roof as Record<string, unknown> | undefined;
  if (!roof) return true;
  const expected = marketRoofFor(doc.marketCode) as unknown as Record<
    string,
    unknown
  >;
  const keys = new Set([...Object.keys(roof), ...Object.keys(expected)]);
  for (const key of keys) {
    if (roof[key] !== undefined && roof[key] !== expected[key]) return false;
  }
  return true;
}

export function isMeaningfulDraft(doc: PresetDocument): boolean {
  if ((doc.rooms?.length ?? 0) > 0) return true;
  if ((doc.partitions?.length ?? 0) > 0) return true;
  if ((doc.furniture?.length ?? 0) > 0) return true;
  if (doc.plot != null) return true;
  // A blank board starts with its market's usual roof; only a roof the
  // visitor changed from that default is work worth keeping.
  if (doc.roof != null && !isMarketDefaultRoof(doc)) return true;
  const blankName = emptyPreset().name;
  const name = (doc.name ?? "").trim();
  if (name && name !== blankName && name !== "Untitled plan") return true;
  if ((doc.description ?? "").trim().length > 0) return true;
  return false;
}

/**
 * Reads and validates the autosaved draft from localStorage. Returns `null`
 * if none exists, storage is blocked, or the stored payload is damaged.
 */
export function readAutosaveDraft(): AutosaveDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    if (!raw) return null;
    const envelope = JSON.parse(raw) as Partial<AutosaveDraft> | null;
    if (!envelope || typeof envelope !== "object" || envelope.version !== 1) {
      return null;
    }
    const document = parsePreset(JSON.stringify(envelope.document));
    if (!document) return null;
    const allowEmpty = envelope.allowEmpty === true;
    if (!isMeaningfulDraft(document) && !allowEmpty) return null;
    const maxFloor = Math.max(
      0,
      ...(document.rooms ?? []).map((r) =>
        Math.max(0, Math.trunc(r.floor ?? 0)),
      ),
      ...(document.partitions ?? []).map((w) =>
        Math.max(0, Math.trunc(w.floor ?? 0)),
      ),
    );
    const floorRaw =
      typeof envelope.floor === "number" && Number.isFinite(envelope.floor)
        ? Math.trunc(envelope.floor)
        : 0;
    const floor = Math.max(0, Math.min(floorRaw, maxFloor));
    const savedAt =
      typeof envelope.savedAt === "string" && envelope.savedAt
        ? envelope.savedAt
        : "";
    return {
      version: 1,
      savedAt,
      floor,
      document,
      ...(allowEmpty ? { allowEmpty: true } : {}),
    };
  } catch {
    return null;
  }
}

export interface AutosaveWriteResult {
  ok: boolean;
  savedAt: string;
}

/**
 * Saves the active drawing draft into localStorage. Never throws when storage
 * is blocked or full; reports `ok: false` so the title bar can surface it.
 */
export function writeAutosaveDraft(
  document: PresetDocument,
  floor: number,
  now: Date = new Date(),
  options: { allowEmpty?: boolean } = {},
): AutosaveWriteResult {
  const savedAt = now.toISOString();
  if (typeof window === "undefined") return { ok: false, savedAt };
  const allowEmpty =
    options.allowEmpty === true || !isMeaningfulDraft(document);
  try {
    const payload = JSON.stringify({
      version: 1,
      savedAt,
      floor: Math.max(0, Math.trunc(floor || 0)),
      ...(allowEmpty ? { allowEmpty: true } : {}),
      // Go through serializePreset so stripped/normalized fields match imports.
      document: JSON.parse(serializePreset(document)),
    });
    window.localStorage.setItem(AUTOSAVE_STORAGE_KEY, payload);
    return { ok: true, savedAt };
  } catch {
    return { ok: false, savedAt };
  }
}

/** Removes any autosaved draft cleanly (safe when storage is blocked). */
export function clearAutosaveDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(AUTOSAVE_STORAGE_KEY);
  } catch {
    // Ignore storage denial when clearing.
  }
}

/** Formats an ISO timestamp as a compact local clock readout (e.g. 14:22). */
export function formatAutosaveTime(iso: string): string {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  try {
    return parsed.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}
