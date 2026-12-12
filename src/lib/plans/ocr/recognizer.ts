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

/**
 * Where the text reader's own files live.
 *
 * Tesseract is three downloads: the worker script, the wasm core, and the
 * language data. They come from the project's CDN by default, and the site's
 * Content-Security-Policy blocked every one of them, which is why a photograph
 * on the live site failed with a bare "could not read the drawing" while the
 * same file worked in development, where no policy is served. The hosts are
 * named here and allowed in netlify.toml and public/_headers, so the policy and
 * the code cannot drift apart without the test in recognizer.test.ts failing.
 */
export const OCR_ASSET_HOSTS = [
  "https://cdn.jsdelivr.net",
  "https://tessdata.projectnaptha.com",
] as const;

/** The worker script and the wasm core both come from the same CDN package. */
export const OCR_WORKER_PATH =
  "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/worker.min.js";
export const OCR_CORE_PATH =
  "https://cdn.jsdelivr.net/npm/tesseract.js-core@7.0.0";
/** Language data. `langPath` is a folder; Tesseract appends `<lang>.traineddata.gz`. */
export const OCR_LANG_PATH = "https://tessdata.projectnaptha.com/4.0.0";

/**
 * The drawing languages a visitor can choose, each read together with English
 * because dimension text, codes and many labels are English on drawings in
 * every market. The code is the trained-data name the recogniser loads.
 */
export const DRAWING_LANGUAGES = [
  { code: "eng", label: "English" },
  { code: "eng+spa", label: "Español + English" },
  { code: "eng+fra", label: "Français + English" },
  { code: "eng+deu", label: "Deutsch + English" },
  { code: "eng+nld", label: "Nederlands + English" },
  { code: "eng+por", label: "Português + English" },
  { code: "eng+ita", label: "Italiano + English" },
  { code: "eng+ara", label: "العربية + English" },
  { code: "eng+chi_sim", label: "简体中文 + English" },
  { code: "eng+chi_tra", label: "繁體中文 + English" },
  { code: "eng+jpn", label: "日本語 + English" },
] as const;

export type DrawingLanguage = (typeof DRAWING_LANGUAGES)[number]["code"];

const MARKET_LANGUAGE: Record<string, DrawingLanguage> = {
  MX: "eng+spa",
  ES: "eng+spa",
  AR: "eng+spa",
  CO: "eng+spa",
  CL: "eng+spa",
  PE: "eng+spa",
  FR: "eng+fra",
  BE: "eng+fra",
  SN: "eng+fra",
  CI: "eng+fra",
  MA: "eng+fra",
  DE: "eng+deu",
  AT: "eng+deu",
  CH: "eng+deu",
  NL: "eng+nld",
  BR: "eng+por",
  PT: "eng+por",
  AO: "eng+por",
  MZ: "eng+por",
  IT: "eng+ita",
  SA: "eng+ara",
  AE: "eng+ara",
  QA: "eng+ara",
  KW: "eng+ara",
  EG: "eng+ara",
  OM: "eng+ara",
  BH: "eng+ara",
  JO: "eng+ara",
  CN: "eng+chi_sim",
  SG: "eng",
  TW: "eng+chi_tra",
  HK: "eng+chi_tra",
  JP: "eng+jpn",
};

/** The drawing language a market's plans are usually lettered in. */
export function drawingLanguageForMarket(
  marketCode?: string | null,
): DrawingLanguage {
  return MARKET_LANGUAGE[String(marketCode ?? "").toUpperCase()] ?? "eng";
}

/** True when the code is one the reader offers. */
export function isDrawingLanguage(value: unknown): value is DrawingLanguage {
  return DRAWING_LANGUAGES.some((entry) => entry.code === value);
}

export interface TesseractOptions {
  lang?: string;
  /** Where the trained data lives. Defaults to the Tesseract CDN. */
  langPath?: string;
  /** Where the worker script lives. Defaults to the Tesseract CDN. */
  workerPath?: string;
  /** Where the wasm core lives. Defaults to the Tesseract CDN. */
  corePath?: string;
  /** Hard stop, so a huge photograph cannot hang a phone. */
  timeoutMs?: number;
  /** Progress from 0 to 1 with a short stage name, for the reader's progress bar. */
  onProgress?: (progress: number, stage: string) => void;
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
export function collectWords(node: unknown, into: OcrWord[]): void {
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
    if (Array.isArray(children))
      for (const child of children) collectWords(child, into);
  }
}

/** Build a recogniser that runs Tesseract in a worker, on demand. */
export function createTesseractRecognizer(
  options: TesseractOptions = {},
): TextRecognizer {
  return {
    async recognise(image: Blob): Promise<OcrPage> {
      const timeoutMs = options.timeoutMs ?? 120_000;
      const report = options.onProgress;
      report?.(0, "Loading the text reader");
      const tesseract = (await import("tesseract.js")) as unknown as {
        createWorker: (
          lang?: string,
          oem?: number,
          config?: Record<string, unknown>,
        ) => Promise<{
          recognize: (
            input: Blob | string,
            opts?: Record<string, unknown>,
            output?: Record<string, boolean>,
          ) => Promise<{ data: unknown }>;
          terminate: () => Promise<unknown>;
        }>;
      };
      const worker = await tesseract.createWorker(
        options.lang ?? OCR_LANGUAGES[0],
        undefined,
        {
          // Pinned rather than left to the package's own defaults: the policy
          // allows these two hosts, and a version bump must not quietly point
          // the reader at a third one.
          workerPath: options.workerPath ?? OCR_WORKER_PATH,
          corePath: options.corePath ?? OCR_CORE_PATH,
          langPath: options.langPath ?? OCR_LANG_PATH,
          // Nothing is logged to the page console: this runs on a visitor's phone.
          logger: (message: { status?: string; progress?: number }) => {
            if (!report) return;
            const stage = String(message?.status ?? "");
            const value = Number(message?.progress ?? 0);
            // Loading the model is the first half of the bar, reading the second.
            const scaled = /recogniz/i.test(stage)
              ? 0.5 + value / 2
              : value / 2;
            report(Math.max(0, Math.min(1, scaled)), stage);
          },
        } as Record<string, unknown>,
      );

      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const recognition = await Promise.race([
          // The recogniser returns plain text unless the word boxes are asked
          // for, and the boxes are what pair a size with its room. Without
          // `blocks` every drawing would read as an empty page.
          worker.recognize(image, {}, { blocks: true, text: true }),
          new Promise<never>((_, reject) => {
            timer = setTimeout(
              () => reject(new Error("OCR timed out")),
              timeoutMs,
            );
          }),
        ]);
        const words: OcrWord[] = [];
        collectWords(recognition.data, words);
        const boxes = words.map((word) => word.bbox);
        const measured = await imageSize(image);
        const widthPx =
          measured?.width ??
          boxes.reduce((max, box) => Math.max(max, box.x + box.w), 1);
        const heightPx =
          measured?.height ??
          boxes.reduce((max, box) => Math.max(max, box.y + box.h), 1);
        const confidence =
          words.length === 0
            ? 0
            : words.reduce((sum, word) => sum + word.confidence, 0) /
              words.length;
        report?.(1, "Done");
        return { words, widthPx, heightPx, confidence };
      } finally {
        if (timer) clearTimeout(timer);
        await worker.terminate().catch(() => undefined);
      }
    },
  };
}

/**
 * The real pixel size of the image, so the match radius is a fraction of the
 * page rather than of the area the text happened to cover. Null where the
 * browser cannot decode it here; the word extents are the fallback.
 */
async function imageSize(
  image: Blob,
): Promise<{ width: number; height: number } | null> {
  try {
    if (typeof createImageBitmap !== "function") return null;
    const bitmap = await createImageBitmap(image);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close?.();
    return size.width > 0 && size.height > 0 ? size : null;
  } catch {
    return null;
  }
}

/** A recogniser that refuses, so a caller can report "OCR is not available here". */
export const unavailableRecognizer: TextRecognizer = {
  async recognise() {
    throw new Error("OCR is not available in this environment");
  },
};
