/**
 * Read a drawing from a photograph, on any page that offers it.
 *
 * One component, two doors: the Plan Studio opens the result straight onto the
 * board, and the OCR page hands it to the studio. The recogniser is built when
 * the reader presses the button, never on mount, so a visitor who does not read
 * a drawing never downloads the OCR worker or its language model.
 *
 * The review is deliberately before the commit: a photograph of a drawing is not
 * a drawing, and the reader is shown every room, its size and the confidence
 * behind it, plus the labels and dimensions the engine could not pair, so a
 * half-read plan cannot be mistaken for a whole one.
 */
import { useState } from "react";

import {
  createTesseractRecognizer,
  describeDrafts,
  readDrawing,
  type ReadDrawingResult,
} from "@/lib/plans/ocr";
import { getStoredUnitSystem } from "@/lib/international/units-display";
import type { PresetDocument } from "@/lib/plans/preset-document";

export interface OcrDrawingReaderProps {
  /** What to do with the board once the reader accepts it. */
  onUse: (document: PresetDocument, result: ReadDrawingResult) => void;
  /** Label on the accept button, so each surface can say what happens next. */
  useLabel?: string;
  /** The market the plan belongs to, for the studio's own records. */
  marketCode?: string;
  className?: string;
}

export default function OcrDrawingReader({
  onUse,
  useLabel = "Use this plan",
  marketCode,
  className,
}: OcrDrawingReaderProps) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ReadDrawingResult | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const system = getStoredUnitSystem();

  const run = async () => {
    if (!file || busy) return;
    setBusy(true);
    setResult(null);
    setStatus("Reading the drawing. A photograph of a plan takes a few seconds.");
    try {
      const read = await readDrawing(file, {
        recogniser: createTesseractRecognizer(),
        system,
        name: file.name.replace(/\.[a-z0-9]+$/i, "") || undefined,
        marketCode,
      });
      setResult(read);
      setStatus(
        read.review.roomsFound === 0
          ? "No room sizes were read from that image. A straighter, closer photograph of the drawing usually fixes it."
          : null,
      );
    } catch (error) {
      setStatus(
        error instanceof Error
          ? `Could not read the drawing: ${error.message}`
          : "Could not read the drawing.",
      );
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setFile(null);
    setResult(null);
    setStatus(null);
  };

  return (
    <div className={className}>
      <label className="mt-3 block text-sm">
        <span className="text-xs text-muted-foreground">
          Drawing image (PNG or JPG)
        </span>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-label="Choose a photograph of a drawing"
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            setResult(null);
            setStatus(null);
          }}
          className="mt-1 w-full rounded border border-border bg-background px-2 py-1 text-sm"
        />
      </label>
      <button
        type="button"
        onClick={run}
        disabled={!file || busy}
        className="mt-2 rounded border border-border px-3 py-1.5 text-sm font-semibold disabled:opacity-50"
      >
        {busy ? "Reading…" : "Read the drawing"}
      </button>
      {status ? (
        <p className="mt-2 text-xs text-muted-foreground" role="status">
          {status}
        </p>
      ) : null}
      {result ? (
        <div className="mt-3 rounded border border-border bg-background p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Read {result.review.roomsFound} room
            {result.review.roomsFound === 1 ? "" : "s"} ·{" "}
            {result.review.confidence}% confidence
          </p>
          <ul className="mt-2 space-y-1 text-xs">
            {describeDrafts(result.interpretation.rooms).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {result.review.unresolvedLabels.length > 0 ? (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
              Named but not sized, so not added:{" "}
              {result.review.unresolvedLabels.join(", ")}
            </p>
          ) : null}
          {result.review.unnamedDimensions.length > 0 ? (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
              Sized but not named, so added as unnamed spaces:{" "}
              {result.review.unnamedDimensions.join(", ")}
            </p>
          ) : null}
          {result.interpretation.unsizedOpenings.length > 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">
              Opening sizes the drawing did not state, taken from the market
              standard: {result.interpretation.unsizedOpenings.join(", ")}
            </p>
          ) : null}
          {result.review.enlarged.length > 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">
              Raised to the smallest buildable size:{" "}
              {result.review.enlarged.join(", ")}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onUse(result.build.document, result)}
              disabled={result.review.roomsFound === 0}
              className="rounded bg-brand-purple px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {useLabel}
            </button>
            <button
              type="button"
              onClick={reset}
              className="rounded border border-border px-3 py-1.5 text-sm"
            >
              Discard
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
