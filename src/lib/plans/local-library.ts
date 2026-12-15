/**
 * The plans saved in this browser (localStorage), as the Plan Studio library
 * lists them. Moved out of src/pages/PlanStudio.tsx unchanged.
 */
import { parsePreset, type PresetDocument } from "@/lib/plans/preset-document";

export const STORAGE_KEY = "frelux.preset-studio.v1";

export interface SavedPreset {
  id: string;
  name: string;
  savedAt: string;
  document: PresetDocument;
}

export function readLibrary(): SavedPreset[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const entries: SavedPreset[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== "object" || typeof entry.id !== "string")
        continue;
      // Each saved plan goes through the same checks as an imported file. A
      // damaged entry (an edit by hand, an older shape, a half-written save)
      // used to reach the list and crash it on its room count; now it is
      // skipped and the rest of the library still opens.
      let document: PresetDocument | null = null;
      try {
        document = parsePreset(JSON.stringify(entry.document));
      } catch {
        document = null;
      }
      if (!document) continue;
      entries.push({
        id: entry.id,
        name:
          typeof entry.name === "string" && entry.name
            ? entry.name
            : document.name,
        savedAt: typeof entry.savedAt === "string" ? entry.savedAt : "",
        document,
      });
    }
    return entries;
  } catch {
    return [];
  }
}

/** False when the browser refused the write, usually because storage is full. */
export function writeLibrary(entries: SavedPreset[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}
