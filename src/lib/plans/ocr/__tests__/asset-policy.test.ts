/**
 * The text reader has to be allowed to run on the deployed site (2026-12-12).
 *
 * Reported from use: "Read a floor plan from a photo" failed with "could not
 * read the drawing". The reader is not one file. It is a worker script and a
 * wasm core from cdn.jsdelivr.net, and a language model from
 * tessdata.projectnaptha.com, plus WebAssembly to run the core. The site serves
 * a Content-Security-Policy that named none of those hosts and did not allow
 * wasm, so in production the reader was blocked before it saw the photograph,
 * while the same file read fine in development, where no policy is served.
 *
 * These tests hold the three parts together: the hosts the code asks for, the
 * policy that has to allow them, and the message a person gets when something
 * upstream still blocks it.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

import {
  OCR_ASSET_HOSTS,
  OCR_CORE_PATH,
  OCR_LANG_PATH,
  OCR_WORKER_PATH,
  createTesseractRecognizer,
} from "../recognizer";
import { explainReadFailure } from "@/components/plans/OcrDrawingReader";

const root = process.cwd();

/** One directive out of a policy string, without its trailing semicolon. */
const directive = (policy: string, name: string): string =>
  policy
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `)) ?? "";

const policies = [
  {
    file: "netlify.toml",
    policy: (() => {
      const toml = readFileSync(join(root, "netlify.toml"), "utf8");
      const match = toml.match(/Content-Security-Policy\s*=\s*"([^"]+)"/);
      return match?.[1] ?? "";
    })(),
  },
  {
    file: "public/_headers",
    policy: (() => {
      const headers = readFileSync(join(root, "public/_headers"), "utf8");
      const match = headers.match(/Content-Security-Policy:\s*(.+)/);
      return match?.[1]?.trim() ?? "";
    })(),
  },
];

describe("the policy allows the text reader", () => {
  it("is served from both places, so a preview and production agree", () => {
    for (const { file, policy } of policies) {
      expect(policy, `${file} has no policy`).toMatch(/default-src/);
    }
  });

  it("allows the worker script, the wasm core and the language data", () => {
    for (const { file, policy } of policies) {
      const connect = directive(policy, "connect-src");
      const script = directive(policy, "script-src");
      const worker = directive(policy, "worker-src");
      for (const host of OCR_ASSET_HOSTS) {
        // Everything the reader downloads is a fetch, so every host belongs in
        // connect-src. The CDN also carries the worker script and the wasm glue,
        // which the worker imports, so it needs script-src too; the language
        // data is only ever fetched.
        expect(connect, `${file} connect-src must allow ${host}`).toContain(
          host,
        );
      }
      expect(script, `${file} script-src must allow the CDN`).toContain(
        "https://cdn.jsdelivr.net",
      );
      expect(worker, `${file} worker-src must allow the CDN`).toContain(
        "https://cdn.jsdelivr.net",
      );
      // Without this the wasm core cannot compile and every read fails.
      expect(script, `${file} script-src must allow wasm`).toContain(
        "'wasm-unsafe-eval'",
      );
      // A blob worker is how the reader is started.
      expect(worker, `${file} worker-src must allow blob`).toContain("blob:");
    }
  });

  it("names the same hosts the code asks for, and no stale version", () => {
    expect(OCR_WORKER_PATH.startsWith("https://cdn.jsdelivr.net/")).toBe(true);
    expect(OCR_CORE_PATH.startsWith("https://cdn.jsdelivr.net/")).toBe(true);
    expect(
      OCR_LANG_PATH.startsWith("https://tessdata.projectnaptha.com/"),
    ).toBe(true);
    const pkg = JSON.parse(
      readFileSync(join(root, "package.json"), "utf8"),
    ) as { dependencies: Record<string, string> };
    const installed = pkg.dependencies["tesseract.js"].replace(/^[^\d]*/, "");
    expect(OCR_WORKER_PATH).toContain(`tesseract.js@${installed}`);
    expect(OCR_CORE_PATH).toContain(`tesseract.js-core@${installed}`);
  });
});

describe("the reader is started with those files", () => {
  it("hands the worker the pinned paths rather than the package defaults", async () => {
    const recognize = vi.fn(async () => ({
      data: {
        blocks: [
          {
            words: [
              {
                text: "3600",
                confidence: 90,
                bbox: { x0: 1, y0: 1, x1: 40, y1: 20 },
              },
            ],
          },
        ],
      },
    }));
    const terminate = vi.fn(async () => undefined);
    const createWorker = vi.fn(async () => ({ recognize, terminate }));
    vi.doMock("tesseract.js", () => ({ createWorker }));

    await createTesseractRecognizer({ lang: "eng" }).recognise(new Blob(["x"]));

    expect(createWorker).toHaveBeenCalledWith(
      "eng",
      undefined,
      expect.objectContaining({
        workerPath: OCR_WORKER_PATH,
        corePath: OCR_CORE_PATH,
        langPath: OCR_LANG_PATH,
      }),
    );
    vi.doUnmock("tesseract.js");
  });

  it("lets a self-hosted copy win when one is given", async () => {
    const createWorker = vi.fn(async () => ({
      recognize: vi.fn(async () => ({ data: { words: [] } })),
      terminate: vi.fn(async () => undefined),
    }));
    vi.doMock("tesseract.js", () => ({ createWorker }));

    await createTesseractRecognizer({
      langPath: "/ocr-lang",
      workerPath: "/ocr/worker.min.js",
      corePath: "/ocr/core",
    }).recognise(new Blob(["x"]));

    expect(createWorker).toHaveBeenCalledWith(
      "eng",
      undefined,
      expect.objectContaining({
        langPath: "/ocr-lang",
        workerPath: "/ocr/worker.min.js",
        corePath: "/ocr/core",
      }),
    );
    vi.doUnmock("tesseract.js");
  });
});

describe("a read that fails says what to do", () => {
  it("names a blocker rather than blaming the photograph", () => {
    expect(
      explainReadFailure(
        new Error(
          "Refused to create a worker from 'https://cdn.jsdelivr.net/x' because it violates the policy",
        ),
      ),
    ).toMatch(/blocked before it could start/i);
  });

  it("sends a browser without wasm to a real browser", () => {
    expect(
      explainReadFailure(
        new Error("WebAssembly.instantiate(): Compiling failed"),
      ),
    ).toMatch(/WebAssembly/i);
  });

  it("turns a timeout into smaller, sharper advice", () => {
    expect(explainReadFailure(new Error("OCR timed out"))).toMatch(
      /took too long/i,
    );
  });

  it("keeps an unknown failure's own words", () => {
    expect(explainReadFailure(new Error("image could not be decoded"))).toBe(
      "Could not read the drawing: image could not be decoded",
    );
  });
});
