/**
 * Carrying a plan read from a photograph into the studio.
 *
 * The OCR page and the studio are different routes, so the board travels in
 * session storage: it is written when the reader accepts a plan and read once by
 * the studio, which clears it. Session storage rather than local storage so the
 * handoff does not outlive the tab, and a plain JSON document so nothing but the
 * plan itself travels.
 */
import type { PresetDocument } from "./preset-document";

export const OCR_HANDOFF_KEY = "frelux.plan-studio.ocr";

/** Store a board for the studio to pick up. Returns false when storage is full. */
export function stageOcrDocument(document: PresetDocument): boolean {
  try {
    window.sessionStorage.setItem(OCR_HANDOFF_KEY, JSON.stringify(document));
    return true;
  } catch {
    return false;
  }
}

/** Read and clear the staged board. Null when nothing is waiting. */
export function takeOcrDocument(): PresetDocument | null {
  try {
    const raw = window.sessionStorage.getItem(OCR_HANDOFF_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(OCR_HANDOFF_KEY);
    const parsed = JSON.parse(raw) as PresetDocument;
    if (!parsed || !Array.isArray(parsed.rooms) || parsed.rooms.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}
