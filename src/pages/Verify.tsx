// =========================================================
// FRELUX VERIFY, Blockchain Document Verification Portal
// =========================================================

import React, { useEffect, useState, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useSeo, useFaqJsonLd } from "@/lib/seo";
import { FaqSection } from "@/components/seo/SeoSections";
import PageHeader from "@/components/ui/PageHeader";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/shadcn/card";
import { Button } from "@/components/ui/shadcn/button";
import { Badge } from "@/components/ui/shadcn/badge";
import {
  calculateFileSha256,
  verifyDocumentOnBlockchain,
  generateVerificationCertificateJson,
  fetchHostedCopy,
  VERIFICATION_ID_PATTERN,
  type HostedCopyResult,
  type VerificationLookupResult,
} from "@/lib/blockchain/opentimestamps";
import {
  ShieldCheck,
  ShieldAlert,
  Clock,
  FileCheck,
  Upload,
  Search,
  Copy,
  Check,
  Download,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

const VERIFY_FAQS = [
  {
    question: "What is a FRELUX Verified Quote?",
    answer:
      "When enabled before exporting, FRELUX stamps a unique Verification ID and QR code onto your BOQ PDF and anchors its cryptographic SHA-256 fingerprint to the Bitcoin blockchain via OpenTimestamps. Any client, lender, or stakeholder can scan the QR code to confirm the quote hasn't been altered after issue.",
  },
  {
    question:
      "Are my private project details or client names published on the blockchain?",
    answer:
      "No. Only an anonymous cryptographic hash (digital fingerprint) of the document is anchored to the Bitcoin blockchain. Your project details, pricing, and client information remain private and are only viewable via your unique Verification ID.",
  },
  {
    question: 'Why does my verified quote say "Awaiting Bitcoin Confirmation"?',
    answer:
      "Your quote is immediately verifiable via its FRELUX Verification ID the moment you export it. OpenTimestamps batches proofs into Bitcoin blocks asynchronously, which typically takes a few hours to reach full on-chain confirmation.",
  },
  {
    question: "How does FRELUX PAY work for global subscriptions?",
    answer:
      "FRELUX PAY lets builders, contractors, and firms anywhere in the world pay for Pro plans and digital tools directly in Bitcoin and 200+ cryptocurrencies via NOWPayments, eliminating cross-border card declines, currency conversion hurdles, and third-party payment delays.",
  },
  {
    question:
      "How long does it take for my Pro features to activate after paying with Bitcoin?",
    answer:
      "Once your Bitcoin transaction receives the required network confirmation, your FRELUX Pro account activates automatically and your receipt appears in your dashboard transaction history.",
  },
];

export default function Verify() {
  useSeo({
    title: "FRELUX VERIFY, Blockchain Document Integrity Portal",
    description:
      "Verify the authenticity, cryptographic SHA-256 fingerprint, and Bitcoin blockchain timestamp of any FRELUX construction document or Bill of Quantities.",
  });

  useFaqJsonLd(VERIFY_FAQS);

  const [searchId, setSearchId] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [computedHash, setComputedHash] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [result, setResult] = useState<VerificationLookupResult | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Each lookup takes a ticket; only the newest one may write the result, so
  // a slow earlier upload or search cannot overwrite the answer on screen.
  const lookupSeq = useRef(0);
  const copiedTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(
    () => () => {
      copiedTimers.current.forEach(clearTimeout);
    },
    [],
  );

  // A QR on a sealed export carries ?c=<token>: open the hosted copy of the
  // document the client is holding, instead of asking them to upload it.
  const [searchParams] = useSearchParams();
  const copyToken = searchParams.get("c");
  const [copy, setCopy] = useState<HostedCopyResult | null>(null);
  const [copyLoading, setCopyLoading] = useState(false);
  const [copyAttempt, setCopyAttempt] = useState(0);

  useEffect(() => {
    if (!copyToken) return;
    let active = true;
    setCopyLoading(true);
    setCopy(null);
    fetchHostedCopy(copyToken)
      .then((result) => {
        if (active) setCopy(result);
      })
      .catch(() => {
        if (active) {
          setCopy({ success: false, available: false, reason: "unavailable" });
        }
      })
      .finally(() => {
        if (active) setCopyLoading(false);
      });
    return () => {
      active = false;
    };
  }, [copyToken, copyAttempt]);

  const handleFileUpload = async (file: File) => {
    const ticket = ++lookupSeq.current;
    setFileName(file.name);
    setLoading(true);
    setResult(null);
    setComputedHash(null);
    setInputError(null);

    try {
      const { hash } = await calculateFileSha256(file);
      if (ticket !== lookupSeq.current) return;
      setComputedHash(hash);

      const lookup = await verifyDocumentOnBlockchain({ documentHash: hash });
      if (ticket !== lookupSeq.current) return;
      setResult(lookup);

      if (lookup.service_error) {
        toast.error("Could not reach the verification service. Try again.");
      } else if (lookup.verified) {
        toast.success("Document fingerprint matched original record!");
      } else if (lookup.record_found) {
        toast.error("This file does not match its registered record.");
      } else {
        toast.error("No registered FRELUX document matches this file.");
      }
    } catch (err: unknown) {
      if (ticket !== lookupSeq.current) return;
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(`Could not read this file: ${msg}`);
    } finally {
      if (ticket === lookupSeq.current) setLoading(false);
    }
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Spaces or line breaks picked up when copying from a PDF are not part
    // of an ID or fingerprint.
    const trimmed = searchId.replace(/\s+/g, "");
    if (!trimmed) return;
    // A fingerprint pasted from a hex tool can carry a 0x prefix.
    const unprefixed = trimmed.replace(/^0x/i, "");
    const isHex = /^[a-f0-9]{64}$/i.test(unprefixed);
    if (!isHex && !VERIFICATION_ID_PATTERN.test(trimmed)) {
      // Checked here so a typo is explained at once instead of coming back
      // from the verifier as a service failure.
      setInputError(
        /^[a-f0-9]+$/i.test(unprefixed) && unprefixed.length >= 32
          ? `A SHA-256 fingerprint has exactly 64 characters; this one has ${unprefixed.length}. Check that it was copied in full.`
          : "Enter a Verification ID like FRX-VER-2026-X8K2M9, or a 64-character SHA-256 fingerprint.",
      );
      return;
    }
    const cleanInput = isHex ? unprefixed.toLowerCase() : trimmed.toUpperCase();

    const ticket = ++lookupSeq.current;
    setInputError(null);
    setLoading(true);
    setFileName(null);
    setComputedHash(null);
    setResult(null);

    try {
      const lookup = await verifyDocumentOnBlockchain({
        verificationId: isHex ? undefined : cleanInput,
        documentHash: isHex ? cleanInput : undefined,
      });
      if (ticket !== lookupSeq.current) return;

      setResult(lookup);
      if (lookup.service_error) {
        toast.error("Could not reach the verification service. Try again.");
      } else if (lookup.record_found) {
        toast.success("Verification record found!");
      } else {
        toast.error("No record found matching this identifier.");
      }
    } catch (err: unknown) {
      if (ticket !== lookupSeq.current) return;
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(`Lookup error: ${msg}`);
    } finally {
      if (ticket === lookupSeq.current) setLoading(false);
    }
  };

  const copyToClipboard = async (text: string, type: "hash" | "id") => {
    // The clipboard is missing on plain-http pages and can be refused by the
    // browser; only say "Copied" when it really was.
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(text);
    } catch {
      toast.error("Could not copy. Select the text and copy it by hand.");
      return;
    }
    const set = type === "hash" ? setCopiedHash : setCopiedId;
    set(true);
    copiedTimers.current.push(setTimeout(() => set(false), 2000));
    toast.success("Copied to clipboard");
  };

  // Revoking the link in the same tick can cancel the download in some
  // browsers; give it a moment.
  const saveBlob = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const downloadCertificate = () => {
    if (!result) return;
    const jsonStr = generateVerificationCertificateJson(result);
    saveBlob(
      new Blob([jsonStr], { type: "application/json" }),
      `certificate-${result.document?.verification_id || "frelux"}.json`,
    );
    toast.success("Certificate downloaded");
  };

  const downloadOtsProof = () => {
    if (!result?.proof?.ots_proof_base64) return;
    let bytes: Uint8Array<ArrayBuffer>;
    try {
      const binary = atob(result.proof.ots_proof_base64.replace(/\s+/g, ""));
      bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
    } catch {
      toast.error(
        "The stored proof file is damaged and could not be downloaded.",
      );
      return;
    }
    saveBlob(
      new Blob([bytes], { type: "application/octet-stream" }),
      `${result.document?.verification_id || "document"}.ots`,
    );
    toast.success("OpenTimestamps (.ots) proof downloaded");
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <PageHeader
        eyebrow="FRELUX VERIFY"
        title="Blockchain Document Verification Portal"
        subtitle="Independently verify the cryptographic integrity, creation timestamp, and Bitcoin blockchain anchoring of any FRELUX Bill of Quantities or construction document."
      />

      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        {/* Hosted copy opened from a document QR (?c=token) */}
        {copyToken && (
          <Card className="mb-6 border border-border shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileCheck className="h-5 w-5 text-brand-purple" />
                Original document copy
              </CardTitle>
              <CardDescription>
                {copyLoading
                  ? "Opening the copy registered for this QR code…"
                  : copy?.available
                    ? "This is the document FRELUX exported and registered. Compare it with the copy you are holding."
                    : copy?.reason === "unavailable"
                      ? "The copy for this QR code could not be opened right now. Try again, or upload your document below to verify it."
                      : copy?.reason === "expired"
                        ? "The hosted copy was deleted after its retention period. The fingerprint is still anchored, so upload your file below to confirm it."
                        : "No hosted copy is registered for this QR code. Upload your document below to verify it against the anchored fingerprint."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {copy?.document && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <span className="text-xs text-muted-foreground uppercase tracking-wider">
                      Document
                    </span>
                    <p className="font-medium text-foreground mt-0.5">
                      {copy.document.document_title}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground uppercase tracking-wider">
                      Reference
                    </span>
                    <p className="font-medium text-foreground mt-0.5">
                      {copy.document.document_reference || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground uppercase tracking-wider">
                      Verification ID
                    </span>
                    <p className="font-mono text-sm text-brand-purple mt-0.5">
                      {copy.document.verification_id}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground uppercase tracking-wider">
                      Bitcoin proof
                    </span>
                    <p className="font-medium text-foreground mt-0.5">
                      {copy.proof?.bitcoin_block_height
                        ? `Block #${copy.proof.bitcoin_block_height}`
                        : copy.proof?.status === "Confirmed"
                          ? "Confirmed"
                          : "Confirmation pending"}
                    </p>
                  </div>
                </div>
              )}

              {copy?.available && copy.url && (
                <div className="flex flex-wrap items-center gap-3">
                  <Button asChild size="sm">
                    <a
                      href={copy.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Download className="h-4 w-4" /> Open the original PDF
                    </a>
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {copy.expires_at
                      ? `Copy available until ${new Date(copy.expires_at).toLocaleString()}; the fingerprint stays anchored after that.`
                      : "The link expires shortly; the fingerprint stays anchored."}
                  </span>
                </div>
              )}

              {!copyLoading && copy?.reason === "unavailable" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCopyAttempt((n) => n + 1)}
                >
                  <RefreshCw className="h-4 w-4" /> Try again
                </Button>
              )}

              {copy?.reason === "expired" && copy.expired_at && (
                <p className="text-xs text-muted-foreground">
                  Copy deleted {new Date(copy.expired_at).toLocaleString()},
                  three days after export, as printed on the document.
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Input Methods Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* Method 1: Drop Document */}
          <Card
            className={`border-2 transition-all cursor-pointer ${
              dragOver
                ? "border-brand-purple bg-brand-purple/5"
                : "border-dashed border-border hover:border-foreground/30"
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleFileUpload(file);
            }}
            onClick={(e) => {
              // The hidden input sits inside the card: its own click bubbles
              // back here and would open the picker a second time.
              if (e.target === fileInputRef.current) return;
              fileInputRef.current?.click();
            }}
          >
            <CardContent className="flex flex-col items-center justify-center p-8 text-center min-h-[220px]">
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".pdf,.json,.txt"
                aria-label="Document to verify"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  // Cleared so picking the same file again checks it again.
                  e.target.value = "";
                  if (file) handleFileUpload(file);
                }}
              />
              <div className="rounded-full bg-primary/10 p-4 mb-4 text-primary">
                <Upload className="h-7 w-7" />
              </div>
              <h3 className="font-semibold text-foreground text-lg mb-1">
                Upload or Drop Document
              </h3>
              <p className="text-sm text-muted-foreground max-w-xs mb-3">
                Drop your sealed PDF export. Your file is hashed in your browser
                and never leaves your computer.
              </p>
              <Button size="sm" variant="outline" disabled={loading}>
                {loading && fileName ? "Calculating SHA-256..." : "Select File"}
              </Button>
            </CardContent>
          </Card>

          {/* Method 2: Verification ID / Hash Search */}
          <Card className="flex flex-col justify-center">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Search className="h-5 w-5 text-brand-purple" />
                Search by ID or Hash
              </CardTitle>
              <CardDescription>
                Enter the Verification ID printed on your document header or
                paste the raw 64-char SHA-256 fingerprint.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSearchSubmit} className="space-y-4">
                <div>
                  <input
                    type="text"
                    value={searchId}
                    onChange={(e) => {
                      setSearchId(e.target.value);
                      setInputError(null);
                    }}
                    aria-label="Verification ID or SHA-256 fingerprint"
                    aria-invalid={inputError ? true : undefined}
                    aria-describedby={
                      inputError ? "verify-input-error" : undefined
                    }
                    placeholder="e.g. FRX-VER-2026-X8K2M9 or 64-char hash"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  {inputError && (
                    <p
                      id="verify-input-error"
                      role="alert"
                      className="mt-2 text-xs text-destructive"
                    >
                      {inputError}
                    </p>
                  )}
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={loading || !searchId.trim()}
                >
                  {loading && !fileName ? (
                    <RefreshCw className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 mr-2" />
                  )}
                  Verify Document
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Verification Result Card */}
        {result && (
          <Card className="border border-border shadow-lg overflow-hidden animate-in fade-in-50 duration-300">
            <div
              className={`p-4 border-b flex items-center justify-between ${
                result.service_error
                  ? "bg-amber-500/10 border-amber-500/20 text-amber-800 dark:text-amber-300"
                  : result.fingerprint_matches === true
                    ? result.result === "verified_confirmed"
                      ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400"
                      : "bg-blue-500/10 border-blue-500/20 text-blue-700 dark:text-blue-400"
                    : result.fingerprint_matches === null && result.record_found
                      ? "bg-muted border-border text-foreground"
                      : "bg-destructive/10 border-destructive/20 text-destructive"
              }`}
            >
              <div className="flex items-center gap-3">
                {result.service_error ? (
                  <AlertTriangle className="h-6 w-6 text-amber-500" />
                ) : result.fingerprint_matches === true ? (
                  result.result === "verified_confirmed" ? (
                    <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                  ) : (
                    <Clock className="h-6 w-6 text-blue-500" />
                  )
                ) : result.fingerprint_matches === null &&
                  result.record_found ? (
                  <Clock className="h-6 w-6 text-muted-foreground" />
                ) : (
                  <ShieldAlert className="h-6 w-6 text-destructive" />
                )}
                <div>
                  <div className="font-semibold text-base">
                    {result.service_error
                      ? "Verification Service Unavailable"
                      : result.fingerprint_matches === true
                        ? result.result === "verified_confirmed"
                          ? "Fingerprint Matched & Bitcoin Anchored"
                          : result.result === "hash_match_proof_pending"
                            ? "Fingerprint Matched; Timestamp Proof Pending"
                            : "Fingerprint Matched; Bitcoin Confirmation Pending"
                        : result.record_found &&
                            result.fingerprint_matches === null
                          ? "Verification Record Found; File Not Compared"
                          : result.record_found
                            ? "Fingerprint Does Not Match This Record"
                            : "Verification Failed / Unregistered Document"}
                  </div>
                  <div className="text-xs opacity-90">
                    {result.service_error
                      ? "The check could not be completed, so this says nothing about the document. Try again in a moment."
                      : result.fingerprint_matches === true
                        ? "The SHA-256 fingerprint matches the registered record. Bitcoin anchoring is confirmed only when the proof status below says it is confirmed."
                        : result.record_found &&
                            result.fingerprint_matches === null
                          ? "This verification ID identifies a FRELUX record. Upload the document to compare its fingerprint; finding the record alone does not verify a file."
                          : result.record_found
                            ? result.message ||
                              "The supplied document fingerprint does not match the registered record."
                            : "The document fingerprint does not match any registered FRELUX record, or the document has been altered."}
                  </div>
                </div>
              </div>

              <Badge
                variant={
                  result.service_error
                    ? "outline"
                    : result.fingerprint_matches === true
                      ? result.result === "verified_confirmed"
                        ? "default"
                        : "secondary"
                      : result.fingerprint_matches === null &&
                          result.record_found
                        ? "outline"
                        : "destructive"
                }
                className="text-xs font-mono uppercase"
              >
                {result.service_error
                  ? "Not checked"
                  : result.document?.status ||
                    (result.verified
                      ? "Verified"
                      : result.record_found
                        ? "Mismatch"
                        : "Not found")}
              </Badge>
            </div>

            {result.verified && result.document && (
              <CardContent className="p-6 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <span className="text-xs text-muted-foreground uppercase tracking-wider">
                      Document Title
                    </span>
                    <p className="font-medium text-foreground text-sm mt-0.5">
                      {result.document.document_title}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground uppercase tracking-wider">
                      Document Type
                    </span>
                    <p className="font-medium text-foreground text-sm mt-0.5 uppercase">
                      {result.document.document_type}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground uppercase tracking-wider">
                      Verification ID
                    </span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="font-mono text-sm font-semibold text-brand-purple">
                        {result.document.verification_id}
                      </span>
                      <button
                        onClick={() =>
                          copyToClipboard(
                            result.document!.verification_id,
                            "id",
                          )
                        }
                        type="button"
                        className="text-muted-foreground hover:text-foreground"
                        title="Copy ID"
                        aria-label="Copy verification ID"
                      >
                        {copiedId ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground uppercase tracking-wider">
                      Original Creation Date
                    </span>
                    <p className="font-medium text-foreground text-sm mt-0.5">
                      {Number.isNaN(Date.parse(result.document.created_at))
                        ? "Not recorded"
                        : new Date(result.document.created_at).toUTCString()}
                    </p>
                  </div>
                </div>

                {/* Fingerprint block */}
                <div className="rounded-lg bg-muted/50 p-4 border border-border">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <FileCheck className="h-3.5 w-3.5" />
                      SHA-256 Cryptographic Fingerprint
                    </span>
                    <button
                      onClick={() =>
                        copyToClipboard(result.document!.document_hash, "hash")
                      }
                      type="button"
                      className="text-xs text-brand-purple hover:underline flex items-center gap-1"
                    >
                      {copiedHash ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-500" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy Hash
                        </>
                      )}
                    </button>
                  </div>
                  <code className="text-xs font-mono text-foreground break-all select-all block">
                    {result.document.document_hash}
                  </code>
                </div>

                {/* Blockchain Proof Details */}
                <div className="rounded-lg border border-border p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2">
                      <Clock className="h-4 w-4 text-brand-purple" />
                      Bitcoin Blockchain Attestation
                    </span>
                    <Badge
                      variant={
                        result.proof?.is_blockchain_confirmed
                          ? "default"
                          : "outline"
                      }
                      className="text-xs"
                    >
                      {result.proof?.is_blockchain_confirmed
                        ? `Block #${result.proof.bitcoin_block_height}`
                        : result.proof?.status === "Awaiting Timestamp"
                          ? "Timestamp Not Yet Submitted"
                          : result.proof?.status === "Verification Failed"
                            ? "Proof Could Not Be Validated"
                            : "Confirmation Pending"}
                    </Badge>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {result.proof?.is_blockchain_confirmed
                      ? `Anchored in Bitcoin block height ${result.proof.bitcoin_block_height}. The independently checked proof commits to this exact SHA-256 fingerprint.`
                      : result.proof?.status === "Awaiting Timestamp"
                        ? "The document fingerprint is registered, but no timestamp proof has been returned by a calendar yet. Retry verification later; Bitcoin anchoring is not confirmed."
                        : result.proof?.status === "Verification Failed"
                          ? "The stored timestamp proof could not be validated against the registered fingerprint. It is not considered Bitcoin-confirmed."
                          : "The timestamp proof is awaiting Bitcoin block confirmation. Confirmation timing depends on the Bitcoin network and calendar availability."}
                  </p>

                  {result.proof?.calendar_urls &&
                    result.proof.calendar_urls.length > 0 && (
                      <div className="text-xs text-muted-foreground">
                        <span className="font-medium">
                          Calendar Attestation Pools:{" "}
                        </span>
                        <span className="font-mono">
                          {result.proof.calendar_urls.join(", ")}
                        </span>
                      </div>
                    )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-3 pt-2">
                  <Button
                    onClick={downloadCertificate}
                    variant="default"
                    size="sm"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download Certificate (.json)
                  </Button>
                  {result.proof?.ots_proof_base64 && (
                    <Button
                      onClick={downloadOtsProof}
                      variant="outline"
                      size="sm"
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Download Proof (.ots)
                    </Button>
                  )}
                  <Button
                    onClick={() => {
                      setResult(null);
                      setComputedHash(null);
                      setFileName(null);
                      setSearchId("");
                    }}
                    variant="ghost"
                    size="sm"
                  >
                    Verify Another
                  </Button>
                </div>
              </CardContent>
            )}

            {!result.service_error &&
              (!result.record_found ||
                result.fingerprint_matches === false) && (
                <CardContent className="p-6 space-y-4">
                  <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-4 text-destructive flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-semibold mb-1">
                        {result.record_found
                          ? "Fingerprint Mismatch"
                          : "Untrusted or Modified File"}
                      </p>
                      <p className="text-xs opacity-90 leading-relaxed">
                        {result.message ||
                          "No registered document matches the provided identifier or cryptographic hash. If this document was generated by FRELUX, it may have been edited, compressed, re-saved, or the identifier was mistyped."}
                      </p>
                    </div>
                  </div>

                  {computedHash && (
                    <div className="text-xs font-mono bg-muted p-3 rounded border text-muted-foreground break-all">
                      Calculated Hash: {computedHash}
                    </div>
                  )}
                  <Button
                    onClick={() => {
                      setResult(null);
                      setComputedHash(null);
                      setFileName(null);
                      setSearchId("");
                    }}
                    variant="ghost"
                    size="sm"
                  >
                    Verify Another
                  </Button>
                </CardContent>
              )}
          </Card>
        )}

        <div className="pt-8 border-t border-border/40">
          <FaqSection
            title="FRELUX VERIFY & PAY Questions"
            faqs={VERIFY_FAQS}
          />
        </div>
      </div>
    </div>
  );
}
