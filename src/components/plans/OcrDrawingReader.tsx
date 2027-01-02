/**
 * Read a drawing from a photograph, on any page that offers it.
 *
 * One component, two doors: the Plan Studio opens the result straight onto the
 * board, and the OCR page hands it to the studio. The recogniser is built when
 * the reader presses the button, never on mount, so a visitor who does not read
 * a drawing never downloads the OCR worker or its language model.
 *
 * The review is deliberately before the commit: a photograph of a drawing is not
 * a drawing, and the reader is shown every room, its size in their own units,
 * the confidence behind it and how a figure with no unit was read, plus the
 * labels and dimensions the engine could not pair, so a half-read plan cannot
 * be mistaken for a whole one.
 */
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileImage,
  Loader2,
  ScanText,
  Upload,
  X,
} from "lucide-react";

import {
  createTesseractRecognizer,
  describeDrafts,
  drawingLanguageForMarket,
  DRAWING_LANGUAGES,
  formatAreaFor,
  readDrawing,
  type DrawingLanguage,
  type ReadDrawingResult,
  type UnitSystem,
} from "@/lib/plans/ocr";
import { getStoredUnitSystem } from "@/lib/international/units-display";
import type { PresetDocument } from "@/lib/plans/preset-document";
import { Button } from "@/components/ui/shadcn/button";
import { Badge } from "@/components/ui/shadcn/badge";
import { cn } from "@/lib/cn";
import { fileProblem, OCR_ACCEPTED_TYPES } from "@/lib/plans/ocr/file-check";

export interface OcrDrawingReaderProps {
  /** What to do with the board once the reader accepts it. */
  onUse: (document: PresetDocument, result: ReadDrawingResult) => void;
  /** Label on the accept button, so each surface can say what happens next. */
  useLabel?: string;
  /** The market the plan belongs to: picks the drawing language and is kept on the board. */
  marketCode?: string;
  className?: string;
}

const confidenceTone = (value: number) =>
  value >= 75
    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
    : value >= 55
      ? "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
      : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300";

const fieldClass =
  "mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * What to tell a person whose photograph did not read.
 *
 * The reader is three downloads and a wasm build, so it can fail before it ever
 * looks at the paper: a content blocker, a strict browser policy, or a phone
 * that cannot compile WebAssembly all stop it the same way, with an error that
 * says nothing useful. Those cases are named, because "could not read the
 * drawing" sends someone off to retake a photograph that was never the problem.
 */
export function explainReadFailure(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  const detail = message.trim();
  if (
    /content security|refused to|violates the policy|not allowed by|importScripts|cross-origin|blocked by/i.test(
      detail,
    )
  ) {
    return "The text reader was blocked before it could start, usually by a content blocker or a strict browser setting. Turn the blocker off for this site and try again, or place the doors and windows by hand in Plan Studio.";
  }
  if (/wasm|webassembly|compile/i.test(detail)) {
    return "This browser could not start the text reader's WebAssembly. A current Chrome, Safari, Edge or Firefox reads drawings; in-app browsers often do not, so open the page in the browser itself.";
  }
  if (/timed out|timeout/i.test(detail)) {
    return "The read took too long to finish. A smaller, sharper photograph, cropped to the drawing, usually reads in a few seconds.";
  }
  return detail
    ? `Could not read the drawing: ${detail}`
    : "Could not read the drawing.";
}

export default function OcrDrawingReader({
  onUse,
  useLabel = "Use this plan",
  marketCode,
  className,
}: OcrDrawingReaderProps) {
  const ids = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{
    value: number;
    stage: string;
  } | null>(null);
  const [result, setResult] = useState<ReadDrawingResult | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [system, setSystem] = useState<UnitSystem>(() => getStoredUnitSystem());
  const [language, setLanguage] = useState<DrawingLanguage>(() =>
    drawingLanguageForMarket(marketCode),
  );
  const [readWith, setReadWith] = useState<UnitSystem>(system);

  // The market may resolve after mount; follow it until the visitor picks a language.
  const languageTouched = useRef(false);
  useEffect(() => {
    if (!languageTouched.current)
      setLanguage(drawingLanguageForMarket(marketCode));
  }, [marketCode]);

  useEffect(() => {
    if (
      !file ||
      typeof URL === "undefined" ||
      typeof URL.createObjectURL !== "function"
    ) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL?.(url);
  }, [file]);

  const choose = (next: File | null) => {
    setResult(null);
    setStatus(null);
    if (!next) {
      setFile(null);
      setProblem(null);
      return;
    }
    const issue = fileProblem(next);
    setProblem(issue);
    setFile(issue ? null : next);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    choose(event.dataTransfer?.files?.[0] ?? null);
  };

  const run = async () => {
    if (!file || busy) return;
    setBusy(true);
    setResult(null);
    setProgress({ value: 0, stage: "Starting" });
    setStatus(
      "Reading the drawing. The first read downloads the language model, which takes a few seconds.",
    );
    try {
      const read = await readDrawing(file, {
        recogniser: createTesseractRecognizer({
          lang: language,
          onProgress: (value: number, stage: string) =>
            setProgress({ value, stage }),
        }),
        system,
        name: file.name.replace(/\.[a-z0-9]+$/i, "") || undefined,
        marketCode,
      });
      setReadWith(system);
      setResult(read);
      setStatus(
        read.review.roomsFound === 0
          ? "No room sizes were read from that image. A straighter, closer photograph of the drawing usually fixes it, and so does choosing the drawing's language and units above."
          : null,
      );
    } catch (error) {
      setStatus(explainReadFailure(error));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const reset = () => {
    choose(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const lines = useMemo(
    () => (result ? describeDrafts(result.interpretation.rooms, readWith) : []),
    [result, readWith],
  );

  const warnings = result
    ? [
        (result.review.faintDimensions?.length ?? 0) > 0 && {
          tone: "warn",
          text: `Read too faintly to trust, so not added: ${result.review.faintDimensions.join(", ")}. A sharper photo, or the drawing's language chosen above, usually reads them.`,
        },
        result.review.unresolvedLabels.length > 0 && {
          tone: "warn",
          text: `Named but not sized, so not added: ${result.review.unresolvedLabels.join(", ")}`,
        },
        result.review.unnamedDimensions.length > 0 && {
          tone: "warn",
          text: `Sized but not named, so added as unnamed spaces: ${result.review.unnamedDimensions.join(", ")}`,
        },
        (result.review.areaOnlyRooms?.length ?? 0) > 0 && {
          tone: "warn",
          text: `Sized by area only, so drawn square for you to reshape: ${result.review.areaOnlyRooms.join(", ")}`,
        },
        result.interpretation.unsizedOpenings.length > 0 && {
          tone: "info",
          text: `Opening sizes the drawing did not state, taken from the market standard: ${result.interpretation.unsizedOpenings.join(", ")}`,
        },
        (result.review.duplicateDimensions?.length ?? 0) > 0 && {
          tone: "info",
          text: `Second readings of a size already read, not added again: ${result.review.duplicateDimensions.join(", ")}`,
        },
        result.review.enlarged.length > 0 && {
          tone: "info",
          text: `Raised to the smallest buildable size: ${result.review.enlarged.join(", ")}`,
        },
        result.review.capped.length > 0 && {
          tone: "warn",
          text: `Capped at the largest room the board accepts: ${result.review.capped.join(", ")}`,
        },
        (result.review.suspectDecimal?.length ?? 0) > 0 && {
          tone: "warn",
          text: `Far too long for this kind of room, probably a lost decimal point. Check and correct: ${result.review.suspectDecimal.join(", ")}`,
        },
        (result.review.longSpan?.length ?? 0) > 0 && {
          tone: "warn",
          text: `Longer than 30 m, check against the drawing: ${result.review.longSpan.join(", ")}`,
        },
        result.review.rejectedText.length > 0 && {
          tone: "info",
          text: `Looked like a size but could not be read: ${result.review.rejectedText.join(", ")}`,
        },
      ].filter((entry): entry is { tone: string; text: string } =>
        Boolean(entry),
      )
    : [];

  return (
    <div className={cn("space-y-4", className)}>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "relative mt-3 rounded-xl border-2 border-dashed p-5 text-center transition-colors",
          dragging
            ? "border-primary bg-primary/5"
            : "border-border bg-muted/30",
        )}
      >
        {preview && file ? (
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:text-left">
            <img
              src={preview}
              alt="The drawing you chose"
              className="h-28 w-28 rounded-lg border border-border bg-background object-contain" decoding="async" loading="lazy" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center justify-center gap-1.5 truncate text-sm font-semibold sm:justify-start">
                <FileImage
                  className="h-4 w-4 shrink-0 text-primary"
                  aria-hidden
                />
                <span className="truncate">{file.name}</span>
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {(file.size / (1024 * 1024)).toFixed(1)} MB · ready to read
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={reset}
              aria-label="Remove this image"
            >
              <X className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Upload className="h-5 w-5" aria-hidden />
            </span>
            <p className="text-sm font-semibold">
              Drop a photo or scan of the plan here
            </p>
            <p className="text-xs text-muted-foreground">
              PNG, JPG, WebP or BMP, up to 20 MB
            </p>
          </div>
        )}
        <label className={cn("mt-3 block text-sm", file && "sr-only")}>
          <span className="sr-only">Drawing image (PNG or JPG)</span>
          <input
            ref={inputRef}
            type="file"
            accept={OCR_ACCEPTED_TYPES.join(",")}
            aria-label="Choose a photograph of a drawing"
            onChange={(event) => choose(event.target.files?.[0] ?? null)}
            className="mx-auto block w-full max-w-xs cursor-pointer text-xs file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary-foreground"
          />
        </label>
      </div>

      {problem ? (
        <p
          className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-xs text-red-700 dark:text-red-300"
          role="alert"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {problem}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <label
          className="block text-xs font-medium text-muted-foreground"
          htmlFor={`${ids}-units`}
        >
          Dimensions on the drawing
          <select
            id={`${ids}-units`}
            value={system}
            onChange={(event) =>
              setSystem(
                event.target.value === "imperial" ? "imperial" : "metric",
              )
            }
            className={fieldClass}
          >
            <option value="metric">Metric (mm, cm, m)</option>
            <option value="imperial">Imperial (feet and inches)</option>
          </select>
        </label>
        <label
          className="block text-xs font-medium text-muted-foreground"
          htmlFor={`${ids}-lang`}
        >
          Drawing language
          <select
            id={`${ids}-lang`}
            value={language}
            onChange={(event) => {
              languageTouched.current = true;
              setLanguage(event.target.value as DrawingLanguage);
            }}
            className={fieldClass}
          >
            {DRAWING_LANGUAGES.map((entry) => (
              <option key={entry.code} value={entry.code}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <Button
        type="button"
        onClick={run}
        disabled={!file || busy}
        className="w-full sm:w-auto"
      >
        {busy ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <ScanText className="mr-2 h-4 w-4" aria-hidden />
        )}
        {busy ? "Reading…" : "Read the drawing"}
      </Button>

      {progress ? (
        <div>
          <div
            role="progressbar"
            aria-label="Reading progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress.value * 100)}
            className="h-2 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{
                width: `${Math.max(4, Math.round(progress.value * 100))}%`,
              }}
            />
          </div>
        </div>
      ) : null}

      {status ? (
        <p className="text-xs text-muted-foreground" role="status">
          {status}
        </p>
      ) : null}

      {result ? (
        <div className="rounded-xl border border-border bg-background p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden />
              Read {result.review.roomsFound} room
              {result.review.roomsFound === 1 ? "" : "s"} ·{" "}
              {result.review.confidence}% confidence
            </p>
            {typeof result.review.floorAreaM2 === "number" ? (
              <Badge variant="glass-primary">
                Floor area {formatAreaFor(readWith, result.review.floorAreaM2)}
              </Badge>
            ) : null}
          </div>

          <ul className="mt-3 divide-y divide-border rounded-lg border border-border">
            {result.interpretation.rooms.map((room, index) => (
              <li
                key={`${room.name}-${index}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{lines[index]}</p>
                  <p className="mt-0.5 text-muted-foreground">
                    {[
                      room.unitNote,
                      room.openings?.length
                        ? `${room.openings.length} opening${room.openings.length === 1 ? "" : "s"} read`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Units as written on the drawing"}
                  </p>
                </div>
                <span
                  className={cn(
                    "rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                    confidenceTone(room.confidence),
                  )}
                >
                  {Math.round(room.confidence)}%
                </span>
              </li>
            ))}
          </ul>

          {warnings.length > 0 ? (
            <ul className="mt-3 space-y-1.5">
              {warnings.map((entry) => (
                <li
                  key={entry.text}
                  className={cn(
                    "rounded-md px-3 py-2 text-xs",
                    entry.tone === "warn"
                      ? "bg-amber-500/10 text-amber-800 dark:text-amber-300"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {entry.text}
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => onUse(result.build.document, result)}
              disabled={result.review.roomsFound === 0}
            >
              {useLabel}
            </Button>
            <Button type="button" variant="outline" onClick={reset}>
              Discard
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
