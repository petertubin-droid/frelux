/**
 * The OCR dependency must never reach the first visit.
 *
 * Tesseract ships a worker, a wasm build and a language model. Imported
 * statically it lands in the main bundle, in the service worker precache and on
 * a phone that will never read a drawing. This test is the guard: the only
 * import of tesseract.js is a dynamic one, inside the recogniser module, and no
 * page imports the recogniser eagerly.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

const walk = (dir: string, into: string[] = []): string[] => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, into);
    else if (/\.(ts|tsx)$/.test(entry)) into.push(full);
  }
  return into;
};

const sources = walk(join(root, "src"));

describe("the OCR dependency stays off the critical path", () => {
  it("is imported dynamically, and only in the recogniser", () => {
    const staticImports = sources.filter((file) => {
      const text = readFileSync(file, "utf8");
      return (
        /from\s+["']tesseract\.js["']/.test(text) ||
        /require\(["']tesseract\.js["']\)/.test(text)
      );
    });
    expect(staticImports).toEqual([]);
  });

  it("loads it with a dynamic import, from the recogniser module", () => {
    const recogniser = readFileSync(
      join(root, "src/lib/plans/ocr/recognizer.ts"),
      "utf8",
    );
    expect(recogniser).toMatch(/await import\(\s*["']tesseract\.js["']\s*\)/);
  });

  it("is a declared dependency, so a deploy cannot silently lose it", () => {
    const pkg = JSON.parse(
      readFileSync(join(root, "package.json"), "utf8"),
    ) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const declared = { ...pkg.dependencies, ...pkg.devDependencies };
    expect(declared["tesseract.js"]).toBeTruthy();
  });

  it("is reached only through the shared reader, which builds it on demand", () => {
    const reader = readFileSync(
      join(root, "src/components/plans/OcrDrawingReader.tsx"),
      "utf8",
    );
    expect(reader).not.toMatch(/tesseract/);
    expect(reader).toMatch(/createTesseractRecognizer\(/);
    expect(reader).toMatch(/readDrawing\(/);

    for (const page of [
      // Plan Studio's photo panel lives in its own part of the page.
      "src/components/plans/studio/OcrReaderSection.tsx",
      "src/pages/FloorPlanOcr.tsx",
    ]) {
      const source = readFileSync(join(root, page), "utf8");
      expect(source, page).not.toMatch(/tesseract/);
      expect(source, page).toMatch(/OcrDrawingReader/);
    }
    expect(
      readFileSync(join(root, "src/pages/PlanStudio.tsx"), "utf8"),
    ).not.toMatch(/tesseract/);
  });
});
