/**
 * Bring a contractor's quote in: upload the file they sent (PDF, scan, photo,
 * Excel, CSV) or paste the text of their message. Read in the browser; the
 * quote is never sent anywhere to be read.
 */
import { useRef, useState } from "react";
import { FileUp, Loader2, ClipboardPaste, AlertTriangle } from "lucide-react";
import {
  QUOTE_FILE_ACCEPT,
  browserQuoteFileDeps,
  readQuoteFile,
  type QuoteFileDeps,
  type QuoteSource,
} from "@/lib/quote-audit/quote-document";
import { readQuoteText, type ReadQuote } from "@/lib/quote-audit/quote-reader";

export interface QuoteReadResult extends ReadQuote {
  sourceLabel: string;
  source: QuoteSource;
  confidence: number | null;
}

interface Props {
  onRead: (read: QuoteReadResult) => void;
  /** Swappable for tests; the browser's own readers by default. */
  deps?: (onProgress: (message: string) => void) => QuoteFileDeps;
}

const SOURCE_WORDS: Record<QuoteSource, string> = {
  text: "text file",
  spreadsheet: "spreadsheet",
  pdf: "PDF",
  "scanned-pdf": "scanned PDF",
  photo: "photo",
};

export default function QuoteFileImport({
  onRead,
  deps = browserQuoteFileDeps,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusy("Reading the quote");
    try {
      const read = await readQuoteFile(
        file,
        deps((message) => setBusy(message)),
      );
      if (read.lines.length === 0 && read.statedTotals.length === 0) {
        setError(
          `No prices could be read from ${file.name}. If it is a photo, take it straight on in good light, or type the lines in below.`,
        );
        return;
      }
      onRead({
        ...read,
        sourceLabel: `${file.name} (${SOURCE_WORDS[read.source]})`,
      });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The quote could not be read.",
      );
    } finally {
      setBusy(null);
      if (input.current) input.current.value = "";
    }
  };

  const handlePaste = () => {
    setError(null);
    const read = readQuoteText(pasted);
    if (read.lines.length === 0 && read.statedTotals.length === 0) {
      setError(
        "No prices could be read from that text. Each item needs a price, like “50 bags cement @ 9,500”.",
      );
      return;
    }
    onRead({
      ...read,
      source: "text",
      sourceLabel: "pasted text",
      confidence: null,
    });
    setPasted("");
    setPasting(false);
  };

  return (
    <section
      aria-labelledby="bring-quote"
      className="rounded-xl border border-border bg-card p-4"
    >
      <h2 id="bring-quote" className="text-sm font-semibold text-foreground">
        Bring in the contractor's quote
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Upload the PDF, photo or spreadsheet they sent, or paste their message.
        It is read on this device and is not uploaded.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!!busy}
          onClick={() => input.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FileUp className="h-3.5 w-3.5" />
          )}
          Upload quote file
        </button>
        <button
          type="button"
          disabled={!!busy}
          onClick={() => setPasting((open) => !open)}
          aria-expanded={pasting}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-muted disabled:opacity-60"
        >
          <ClipboardPaste className="h-3.5 w-3.5" />
          Paste quote text
        </button>
        <input
          ref={input}
          type="file"
          accept={QUOTE_FILE_ACCEPT}
          className="sr-only"
          aria-label="Quote file"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
      </div>
      {busy && (
        <p role="status" className="mt-3 text-xs text-muted-foreground">
          {busy}…
        </p>
      )}
      {pasting && (
        <div className="mt-3 space-y-2">
          <label className="block text-xs font-medium text-muted-foreground">
            Quote text
            <textarea
              className="input-field mt-1 min-h-[140px] w-full font-mono text-xs"
              placeholder={
                "500 bags cement @ 9,500\nSharp sand 3 tippers at 85k\nLabour for blockwork: 650,000\nTotal: 5,640,000\n70% upfront, balance on completion"
              }
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
            />
          </label>
          <button
            type="button"
            onClick={handlePaste}
            disabled={!pasted.trim()}
            className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60"
          >
            Read these lines
          </button>
        </div>
      )}
      {error && (
        <p
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
    </section>
  );
}
