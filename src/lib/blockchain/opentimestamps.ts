// =========================================================
// FRELUX VERIFY — Blockchain Document Verification Client
// Integrates OpenTimestamps Bitcoin Blockchain Attestation
// =========================================================

import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase, getFunctionErrorMessage } from "@/lib/supabase";

export interface DocumentVerificationRecord {
  id: string;
  verification_id: string;
  document_type:
    "boq" | "quotation" | "material_schedule" | "bank_estimate" | "cost_plan";
  document_title: string;
  document_reference?: string;
  document_hash: string;
  byte_size?: number;
  user_id?: string;
  status:
    | "Awaiting Timestamp"
    | "Timestamp Submitted"
    | "Bitcoin Confirmation Pending"
    | "Blockchain Verified"
    | "Verification Failed";
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface VerificationLookupResult {
  success: boolean;
  verified: boolean;
  result:
    | "verified_confirmed"
    | "verified_pending_block"
    | "hash_match_proof_pending"
    | "record_found"
    | "tampered_mismatch"
    | "not_found";
  message?: string;
  /** True when the lookup itself failed (network, outage, rate limit). The
   * document was not checked, so it must not be reported as unregistered. */
  service_error?: boolean;
  record_found?: boolean;
  fingerprint_matches?: boolean | null;
  document?: {
    verification_id: string;
    document_title: string;
    document_reference?: string;
    document_type: string;
    document_hash: string;
    byte_size?: number;
    created_at: string;
    status: string;
  };
  proof?: {
    bitcoin_block_height?: number | null;
    bitcoin_block_hash?: string | null;
    bitcoin_block_time?: string | null;
    calendar_urls: string[];
    ots_proof_base64: string | null;
    status?: string;
    is_blockchain_confirmed: boolean;
  };
}

/** Compute SHA-256 hash of a File or Blob in-browser */
export async function calculateFileSha256(
  file: File | Blob,
): Promise<{ hash: string; size: number }> {
  const arrayBuffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return {
    hash: hashHex,
    size: file.size,
  };
}

/** Compute SHA-256 hash of a raw byte buffer (e.g. sealed PDF Uint8Array) */
export async function calculateBytesSha256(bytes: Uint8Array): Promise<string> {
  const hashBuffer = await crypto.subtle.digest(
    "SHA-256",
    bytes.buffer as ArrayBuffer,
  );
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Register and timestamp a document on the Bitcoin blockchain via OpenTimestamps */
export async function stampDocumentOnBlockchain(params: {
  documentHash: string;
  documentTitle: string;
  documentReference?: string;
  documentType?:
    "boq" | "quotation" | "material_schedule" | "bank_estimate" | "cost_plan";
  byteSize?: number;
  metadata?: Record<string, unknown>;
  /** Ties the record to the hosted copy the QR opens. */
  shareToken?: string;
}): Promise<{
  verification_id: string;
  document_hash: string;
  status: string;
  calendars_submitted: string[];
  created_at: string;
}> {
  const { data, error } = await supabase.functions.invoke(
    "opentimestamps-stamp",
    {
      body: {
        document_hash: params.documentHash,
        document_title: params.documentTitle,
        document_reference: params.documentReference,
        document_type: params.documentType || "boq",
        byte_size: params.byteSize,
        metadata: params.metadata || {},
        share_token: params.shareToken,
      },
    },
  );

  if (error) {
    const msg = await getFunctionErrorMessage(error);
    throw new Error(msg || "Failed to stamp document on blockchain");
  }

  return data;
}

/**
 * Upload the sealed document as the hosted copy the QR opens.
 *
 * The copy lives in FRELUX storage for HOSTED_COPY_DAYS and is then deleted;
 * the fingerprint stays anchored on Bitcoin, so the document remains
 * verifiable after the copy expires. Failure here never blocks the export —
 * the fingerprint registration is the authoritative record.
 */
export async function uploadHostedCopy(params: {
  token: string;
  bytes: Uint8Array;
}): Promise<{ expiresAt: string } | null> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData?.session?.access_token;
    const baseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as
      string | undefined;
    if (!accessToken || !baseUrl || !anonKey) return null;

    const response = await fetch(
      `${baseUrl.replace(/\/+$/, "")}/functions/v1/verify-copy?token=${encodeURIComponent(params.token)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          apikey: anonKey,
          "Content-Type": "application/pdf",
        },
        body: params.bytes as unknown as BodyInit,
      },
    );
    if (!response.ok) return null;
    const body = (await response.json()) as { expires_at?: string };
    return body.expires_at ? { expiresAt: body.expires_at } : null;
  } catch {
    return null;
  }
}

export interface HostedCopyResult {
  success: boolean;
  available: boolean;
  /** "unavailable": the copy service could not be reached, so nothing is
   * known about the copy; the page must not say none is registered. */
  reason?: "expired" | "not_found" | "unavailable";
  url?: string;
  url_expires_in_seconds?: number;
  expires_at?: string | null;
  expired_at?: string | null;
  message?: string;
  document?: {
    verification_id: string;
    document_title: string;
    document_reference?: string | null;
    document_type: string;
    document_hash: string;
    byte_size?: number | null;
    status: string;
    created_at: string;
  };
  proof?: {
    bitcoin_block_height?: number | null;
    bitcoin_block_hash?: string | null;
    status?: string | null;
  } | null;
}

/** Open the hosted copy a document QR points at (token from ?c=).
 *
 * An unknown token comes back as HTTP 404 with a not_found body, a malformed
 * one as HTTP 400: both mean no copy is registered for this QR. Anything else
 * (outage, rate limit, network) is reported as "unavailable" so the page does
 * not tell a client their QR has no copy when the service was simply down. */
export async function fetchHostedCopy(
  token: string,
): Promise<HostedCopyResult> {
  const unavailable: HostedCopyResult = {
    success: false,
    available: false,
    reason: "unavailable",
  };
  try {
    const { data, error } = await supabase.functions.invoke("verify-copy-get", {
      body: { token },
    });
    if (error) {
      if (error instanceof FunctionsHttpError) {
        const response = error.context as Response;
        if (response?.status === 400) {
          return { success: false, available: false, reason: "not_found" };
        }
        try {
          const body = await response.clone().json();
          if (body && typeof body === "object" && body.reason === "not_found") {
            return body as HostedCopyResult;
          }
        } catch {
          // Not JSON: an outage.
        }
      }
      return unavailable;
    }
    if (!data || typeof data !== "object") return unavailable;
    return data as HostedCopyResult;
  } catch {
    return unavailable;
  }
}

/** The Verification ID format the verifier accepts (FRX-VER-YYYY-XXXXXX). */
export const VERIFICATION_ID_PATTERN = /^FRX-VER-\d{4}-[A-HJ-NP-Z2-9]{6,16}$/i;

function serviceFailure(message: string): VerificationLookupResult {
  return {
    success: false,
    verified: false,
    service_error: true,
    result: "not_found",
    message,
  };
}

/** Verify document by hash or verification ID.
 *
 * Never throws: a network failure, an outage or an empty answer comes back
 * with service_error so the page says the check could not run, rather than
 * leaving the client with nothing on screen. */
export async function verifyDocumentOnBlockchain(params: {
  documentHash?: string;
  verificationId?: string;
}): Promise<VerificationLookupResult> {
  let data: unknown;
  let error: unknown;
  try {
    ({ data, error } = await supabase.functions.invoke(
      "opentimestamps-verify",
      {
        body: {
          document_hash: params.documentHash,
          verification_id: params.verificationId,
        },
      },
    ));
  } catch (err) {
    return serviceFailure(
      err instanceof Error && err.message
        ? err.message
        : "Verification query failed",
    );
  }

  if (error) {
    // The verifier answers an unregistered fingerprint with HTTP 404 and a
    // not_found body. That is an answer, not a failure: pass it through.
    if (error instanceof FunctionsHttpError) {
      const response = error.context as Response;
      try {
        const body = await response.clone().json();
        if (body && typeof body === "object" && body.result === "not_found") {
          return body as VerificationLookupResult;
        }
        // A malformed ID or hash (HTTP 400) is the identifier's fault, not
        // the service's: say so instead of "try again later".
        if (
          response.status === 400 &&
          body &&
          typeof body === "object" &&
          typeof body.error === "string" &&
          body.error.startsWith("INVALID_")
        ) {
          return {
            success: false,
            verified: false,
            record_found: false,
            fingerprint_matches: false,
            result: "not_found",
            message:
              body.error === "INVALID_VERIFICATION_ID"
                ? "That is not a valid FRELUX Verification ID. It looks like FRX-VER-2026-X8K2M9; check the characters printed on the document."
                : "That is not a valid SHA-256 fingerprint. A fingerprint is exactly 64 characters, 0-9 and a-f.",
          };
        }
      } catch {
        // Not JSON: treat as a service failure below.
      }
    }
    const msg = await getFunctionErrorMessage(error);
    return serviceFailure(msg || "Verification query failed");
  }

  if (!data || typeof data !== "object") {
    return serviceFailure("The verification service returned no answer.");
  }
  return data as VerificationLookupResult;
}

/** Fetch user's timestamped documents for Dashboard */
export async function fetchUserVerifiedDocuments(
  userId: string,
): Promise<DocumentVerificationRecord[]> {
  try {
    if (!supabase || typeof supabase.from !== "function") return [];
    const query = supabase
      .from("blockchain_document_records")
      .select("*") as unknown as {
      eq: (
        column: string,
        value: string,
      ) => {
        order: (
          column: string,
          options: { ascending: boolean },
        ) => PromiseLike<{
          data: DocumentVerificationRecord[] | null;
          error: unknown | null;
        }>;
      };
    };
    const { data, error } = await query
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error || !data) return [];
    return data as DocumentVerificationRecord[];
  } catch {
    return [];
  }
}

/** Generate a downloadable verification certificate */
export function generateVerificationCertificateJson(
  result: VerificationLookupResult,
): string {
  const certificate = {
    certificate_issuer: "FRELUXTOOLS OpenTimestamps Verification Engine",
    certificate_standard: "OpenTimestamps Bitcoin Attestation v1.0",
    verified_at: new Date().toISOString(),
    document: result.document,
    blockchain_proof: {
      is_confirmed: result.proof?.is_blockchain_confirmed ?? false,
      bitcoin_block_height: result.proof?.bitcoin_block_height ?? null,
      bitcoin_block_hash: result.proof?.bitcoin_block_hash ?? null,
      bitcoin_block_time: result.proof?.bitcoin_block_time ?? null,
      timestamp_status: result.proof?.status ?? null,
      calendar_servers: result.proof?.calendar_urls ?? [],
    },
    verification_status: result.result,
    record_found: result.record_found ?? Boolean(result.document),
    fingerprint_matches:
      result.fingerprint_matches === undefined
        ? result.verified
        : result.fingerprint_matches,
    authenticity_statement:
      result.result === "verified_confirmed"
        ? "The supplied document SHA-256 fingerprint matches the original creation record and its OpenTimestamps proof was independently verified against Bitcoin block data."
        : result.result === "verified_pending_block"
          ? "The supplied document SHA-256 fingerprint matches the original creation record. Its timestamp proof is awaiting Bitcoin block confirmation."
          : result.result === "hash_match_proof_pending"
            ? "The supplied document SHA-256 fingerprint matches the registration record, but a valid timestamp proof is not currently available. Bitcoin anchoring is not confirmed."
            : result.result === "record_found"
              ? "A FRELUX verification record was found by its identifier. No file fingerprint was supplied, so this certificate does not verify a document against the record."
              : "Document verification could not be confirmed. The fingerprint did not match a registered record or the record was not found.",
  };

  return JSON.stringify(certificate, null, 2);
}
