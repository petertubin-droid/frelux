import React, { useState, useRef } from "react";
import {
  MessageSquare,
  Upload,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  X,
  ArrowRight,
  FileText,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import {
  parseWhatsAppQuoteText,
  transcribeQuoteImage,
  type ParsedQuoteItem,
} from "@/lib/estimation/whatsapp-quote-parser";
import type {
  MarketRoleMapping,
  MaterialRole,
} from "@/lib/estimation/market-materials";
import { formatByCode } from "@/lib/international/currency-format";

interface WhatsAppQuoteImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportItems: (items: ParsedQuoteItem[]) => void;
  mappings: MarketRoleMapping[];
  currencyCode?: string;
}

const SAMPLE_WHATSAPP_QUOTE = `[14:22, 10/12/2026] Engr Musa: Hello Sir, here is the updated material estimate for the site:
1. Dangote 3X cement 500 bags @ 9,500 = 4,750,000
2. 16mm TMT high yield iron rods 3 tons @ 1,420,000 = 4,260,000
3. 20-ton tipper sharp sand 4 trips @ 85,000 = 340,000
4. 9 inch vibrated hollow blocks 1,500 pcs @ 520 = 780,000
5. 30 tons granite (1/2 inch) 1 trip @ 680,000 = 680,000
6. Dulux emulsion paint 8 drums @ 45,000 = 360,000`;

export default function WhatsAppQuoteImportModal({
  isOpen,
  onClose,
  onImportItems,
  mappings,
  currencyCode = "NGN",
}: WhatsAppQuoteImportModalProps) {
  const [activeTab, setActiveTab] = useState<"text" | "photo">("text");
  const [rawText, setRawText] = useState("");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string>("");
  const [parsedItems, setParsedItems] = useState<ParsedQuoteItem[]>([]);
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(
    new Set(),
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [detectedCurrency, setDetectedCurrency] = useState(currencyCode);
  const [currencyMismatch, setCurrencyMismatch] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleParseText = (text: string) => {
    setRawText(text);
    if (!text.trim()) {
      setParsedItems([]);
      setDetectedCurrency(currencyCode);
      setCurrencyMismatch(false);
      setSelectedItemIds(new Set());
      return;
    }
    const result = parseWhatsAppQuoteText(text, currencyCode);
    setDetectedCurrency(result.detectedCurrency);
    setCurrencyMismatch(
      result.currencyExplicit && result.detectedCurrency !== currencyCode,
    );
    setParsedItems(result.items);
    setSelectedItemIds(new Set(result.items.map((i) => i.id)));
  };

  const handleLoadSample = () => {
    handleParseText(SAMPLE_WHATSAPP_QUOTE);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setPhotoError("Choose an image file.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setPhotoError(
        "This image is over the 8 MB limit. Choose a smaller image or crop it first.",
      );
      return;
    }
    setPhotoError(null);
    setPhotoName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setPhotoPreview(dataUrl);

      setIsProcessing(true);
      setPhotoError(null);
      void transcribeQuoteImage(dataUrl)
        .then((transcription) => {
          if (!transcription.trim()) {
            setPhotoError(
              "No readable quote text was detected. Try a clearer crop or paste the text manually.",
            );
            return;
          }
          handleParseText(transcription);
        })
        .catch((error: unknown) => {
          setPhotoError(
            error instanceof Error
              ? error.message
              : "Image transcription failed.",
          );
        })
        .finally(() => setIsProcessing(false));
    };
    reader.readAsDataURL(file);
  };

  const toggleItemSelection = (id: string) => {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleRoleChange = (id: string, newRole: string) => {
    // An empty choice clears the suggestion rather than storing a blank role.
    const role = (newRole || null) as MaterialRole | null;
    setParsedItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, suggestedRole: role } : item,
      ),
    );
  };

  const handleApplyImport = () => {
    const selected = parsedItems.filter((item) => selectedItemIds.has(item.id));
    if (selected.length === 0 || currencyMismatch) return;
    onImportItems(selected);
    onClose();
  };

  const totalSelectedAmount = parsedItems
    .filter((item) => selectedItemIds.has(item.id))
    .reduce((sum, item) => sum + item.lineTotal, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="relative w-full max-w-3xl rounded-xl border border-border bg-card shadow-2xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/70 p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">
                WhatsApp & Screenshot Quote Auditor
              </h3>
              <p className="text-xs text-muted-foreground">
                Parse contractor WhatsApp chats or paper invoice photos directly
                into Quote Check.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close the quote importer"
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="border-b border-border/60 bg-muted/20 px-5 pt-3">
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab("text")}
              className={`flex items-center gap-2 border-b-2 px-3 py-2 text-xs font-semibold transition ${
                activeTab === "text"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <FileText className="h-4 w-4" />
              Paste WhatsApp Text
            </button>
            <button
              onClick={() => setActiveTab("photo")}
              className={`flex items-center gap-2 border-b-2 px-3 py-2 text-xs font-semibold transition ${
                activeTab === "photo"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <ImageIcon className="h-4 w-4" />
              Upload Quote Screenshot / Photo
            </button>
          </div>
        </div>

        {/* Body content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === "text" ? (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="whatsapp-quote-text"
                  className="text-xs font-semibold text-foreground"
                >
                  Paste WhatsApp message or contractor email text:
                </label>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                >
                  <Sparkles className="h-3 w-3" />
                  Load Sample Quote
                </button>
              </div>
              <textarea
                id="whatsapp-quote-text"
                rows={5}
                value={rawText}
                onChange={(e) => handleParseText(e.target.value)}
                placeholder="e.g. Dangote 3X cement 500 bags @ 9,500 = 4,750,000&#10;16mm iron rod 3 tons @ 1,420,000&#10;20 ton sharp sand 4 trips @ 85k"
                className="w-full rounded-lg border border-border bg-background p-3 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          ) : (
            <div>
              <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                onChange={handlePhotoUpload}
                className="hidden"
              />
              {!photoPreview ? (
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="Upload a contractor quote photo"
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className="cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary border-2 border-dashed border-border p-8 text-center hover:bg-muted/30 transition"
                >
                  <Upload className="mx-auto h-8 w-8 text-primary/70" />
                  <p className="mt-2 text-sm font-semibold text-foreground">
                    Drop contractor quote photo or click to browse
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Upload handwritten waybill slips, WhatsApp screenshots, or
                    typed bills
                  </p>
                  <Button variant="outline" size="sm" className="mt-3 text-xs">
                    Choose Photo
                  </Button>
                </div>
              ) : (
                <div className="rounded-xl border border-border bg-muted/20 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-foreground truncate max-w-sm">
                      {photoName}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setPhotoPreview(null);
                        setPhotoName("");
                        setPhotoError(null);
                        setParsedItems([]);
                        setSelectedItemIds(new Set());
                      }}
                      className="text-xs h-7 text-muted-foreground hover:text-red-600"
                    >
                      Remove
                    </Button>
                  </div>
                  <div className="max-h-48 overflow-hidden rounded border bg-black/40 flex items-center justify-center">
                    <img
                      src={photoPreview}
                      alt="Quote Preview"
                      className="max-h-48 w-auto object-contain" decoding="async" loading="lazy" />
                  </div>
                  {isProcessing && (
                    <p className="mt-2 text-xs font-medium text-primary animate-pulse text-center">
                      Transcribing quote text securely for review…
                    </p>
                  )}
                  {photoError && (
                    <p
                      role="alert"
                      className="mt-2 flex items-center gap-1.5 text-xs text-destructive"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {photoError}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Parsed Line Items Table */}
          {currencyMismatch && (
            <div
              role="alert"
              className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200"
            >
              This quote appears to use {detectedCurrency}, while this market
              price book uses {currencyCode}. Convert the quoted rates yourself
              using a trusted rate before importing; FRELUX will not silently
              convert currencies.
            </div>
          )}

          {parsedItems.length > 0 && (
            <div className="rounded-xl border border-border overflow-hidden">
              <div className="flex items-center justify-between bg-muted/50 px-4 py-2.5 border-b border-border">
                <span className="text-xs font-bold text-foreground">
                  Extracted Items ({parsedItems.length})
                </span>
                <span className="text-xs text-muted-foreground">
                  Total Quoted ({detectedCurrency}):{" "}
                  <strong className="text-foreground">
                    {formatByCode(totalSelectedAmount, detectedCurrency)}
                  </strong>
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/30 border-b border-border/60 text-muted-foreground font-semibold">
                    <tr>
                      <th className="px-3 py-2 w-8">
                        <input
                          type="checkbox"
                          checked={selectedItemIds.size === parsedItems.length}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedItemIds(
                                new Set(parsedItems.map((i) => i.id)),
                              );
                            } else {
                              setSelectedItemIds(new Set());
                            }
                          }}
                        />
                      </th>
                      <th className="px-3 py-2">Item Description</th>
                      <th className="px-3 py-2 text-right">Qty & Unit</th>
                      <th className="px-3 py-2 text-right">Quoted Rate</th>
                      <th className="px-3 py-2 text-right">Line Total</th>
                      <th className="px-3 py-2">FRELUX Market Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {parsedItems.map((item) => {
                      const isSelected = selectedItemIds.has(item.id);
                      return (
                        <tr
                          key={item.id}
                          className={`hover:bg-muted/20 ${isSelected ? "" : "opacity-50"}`}
                        >
                          <td className="px-3 py-2 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleItemSelection(item.id)}
                            />
                          </td>
                          <td className="px-3 py-2 font-medium text-foreground">
                            {item.description}
                          </td>
                          <td className="px-3 py-2 text-right text-muted-foreground whitespace-nowrap">
                            {item.quantity} {item.unit}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-foreground whitespace-nowrap">
                            {formatByCode(item.quotedRate, detectedCurrency)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold text-foreground whitespace-nowrap">
                            {formatByCode(item.lineTotal, detectedCurrency)}
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={item.suggestedRole || ""}
                              onChange={(e) =>
                                handleRoleChange(item.id, e.target.value)
                              }
                              className="h-7 rounded border border-border bg-background px-1.5 text-[11px] text-foreground focus:outline-none"
                            >
                              <option value="">(Select Role)</option>
                              {mappings.map((m) => (
                                <option key={m.role} value={m.role}>
                                  {m.display_name}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border/70 bg-card p-4">
          <span className="text-xs text-muted-foreground">
            {selectedItemIds.size} of {parsedItems.length} items ready for
            market audit
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={
                selectedItemIds.size === 0 || currencyMismatch || isProcessing
              }
              onClick={handleApplyImport}
              className="gap-1.5 bg-primary text-primary-foreground font-semibold"
            >
              <CheckCircle2 className="h-4 w-4" />
              Import to Quote Check
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
