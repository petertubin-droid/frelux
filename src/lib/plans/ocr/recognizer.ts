/**
 * The one part of the OCR engine that needs a browser.
 *
 * Tesseract reads the pixels; this file is the only place it is imported, and
 * the import is dynamic, so the 15 MB of wasm and language data never lands on
 * the critical path or in the first-visit precache. A visitor who never reads a
 * drawing never downloads it.
 *
 * The language model is fetched from the Tesseract CDN by default because a
 * self-hosted model would add megabytes to every deploy for a feature most
 * visitors never open. `langPath` is a parameter so a self-hosted copy is a
 * one-line change if that ever becomes the better trade.
 */

import type { OcrPage, OcrWord, TextRecognizer } from "./types";

/** The languages the engine can read. English covers the drawing vocabulary. */
export const OCR_LANGUAGES = ["eng"] as const;

export interface TesseractOptions {
  lang?: string;
  /** Where the trained data lives. Defaults to the Tesseract CDN. */
  langPath?: string;
  /** Hard stop, so a huge photograph cannot hang a phone. */
  timeoutMs?: number;
}

interface RawWord {
  text?: string;
  confidence?: number;
  bbox?: { x0?: number; y0?: number; x1?: number; y1?: number };
}

/**
 * Tesseract reports a nested block/paragraph/line/word tree in some versions and
 * a flat word list in others. Both are walked here, so a version bump cannot
 * silently return zero words.
 */
function collectWords(node: unknown, into: OcrWord[]): void {
  if (!node || typeof node !== "object") return;
  const candidate = node as RawWord & {
    words?: unknown;
    lines?: unknown;
    paragraphs?: unknown;
    blocks?: unknown;
  };
  if (Array.isArray(candidate.words)) {
    for (const word of candidate.words) {
      const entry = word as RawWord;
      const text = String(entry.text ?? "").trim();
      const box = entry.bbox;
      if (!text || !box) continue;
      const x = Number(box.x0 ?? 0);
      const y = Number(box.y0 ?? 0);
      const x1 = Number(box.x1 ?? x);
      const y1 = Number(box.y1 ?? y);
      into.push({
        text,
        confidence: Number(entry.confidence ?? 0),
        bbox: { x, y, w: Math.max(1, x1 - x), h: Math.max(1, y1 - y) },
      });
    }
  }
  for (const key of ["blocks", "paragraphs", "lines"] as const) {
    const children = candidate[key];
    if (Array.isArray(children)) for (const child of children) collectWords(child, into);
  }
}

/** Build a recogniser that runs Tesseract in a worker, on demand. */
export function createTesseractRecognizer(
  options: TesseractOptions = {},
): TextRecognizer {
  return {
    async recognise(image: Blob): Promise<OcrPage> {
      const timeoutMs = options.timeoutMs ?? 120_000;
      const tesseract = (await import("tesseract.js")) as unknown as {
        createWorker: (
          lang?: string,
          oem?: number,
          config?: Record<string, unknown>,
        ) => Promise<{
          recognize: (input: Blob | string) => Promise<{ data: unknown }>;
          terminate: () => Promise<unknown>;
        }>;
      };
      const worker = await tesseract.createWorker(options.lang ?? OCR_LANGUAGES[0], undefined, {
        ...(options.langPath ? { langPath: options.langPath } : {}),
        // Nothing is logged to the page console: this runs on a visitor's phone.
        logger: () => undefined,
      } as Record<string, unknown>);

      try {
        const recognition = await Promise.race([
          worker.recognize(image),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("OCR timed out")), timeoutMs),
          ),
        ]);
        const words: OcrWord[] = [];
        collectWords(recognition.data, words);
        const boxes = words.map((word) => word.bbox);
        const widthPx = boxes.reduce((max, box) => Math.max(max, box.x + box.w), 1);
        const heightPx = boxes.reduce((max, box) => Math.max(max, box.y + box.h), 1);
        const confidence =
          words.length === 0
            ? 0
            : words.reduce((sum, word) => sum + word.confidence, 0) / words.length;
        return { words, widthPx, heightPx, confidence };
      } finally {
        await worker.terminate().catch(() => undefined);
      }
    },
  };
}

/** A recogniser that refuses, so a caller can report "OCR is not available here". */
export const unavailableRecognizer: TextRecognizer = {
  async recognise() {
    throw new Error("OCR is not available in this environment");
  },
};
