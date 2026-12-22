/**
 * Staff triage of Pro Connect match requests and artisan nominations
 * (Admin > Marketplace Requests). The rows are written by the public form on
 * /pro-connect/liquidity; staff may only change the status and a private
 * note (see 20261222150000_marketplace_request_triage.sql).
 */

export type TriageKind = "requests" | "nominations";

export interface TriageStatus {
  value: string;
  label: string;
  /** Plain description shown under the status buttons. */
  hint: string;
}

export const REQUEST_STATUSES: TriageStatus[] = [
  {
    value: "received",
    label: "New",
    hint: "Saved from the form; nobody has acted on it yet.",
  },
  {
    value: "guild_dispatched",
    label: "Sent to trades",
    hint: "Passed to tradespeople or a trade body to find a match.",
  },
  {
    value: "matched",
    label: "Matched",
    hint: "The client has been put in touch with a tradesperson.",
  },
  {
    value: "closed",
    label: "Closed",
    hint: "Finished, withdrawn, or not something we can match.",
  },
];

export const NOMINATION_STATUSES: TriageStatus[] = [
  {
    value: "pending_kyc",
    label: "New",
    hint: "Saved from the form; identity not checked yet.",
  },
  {
    value: "guild_vetting",
    label: "Being checked",
    hint: "Identity, trade and references are being checked.",
  },
  {
    value: "cleared_for_escrow",
    label: "Cleared",
    hint: "Checks passed. Escrow payments are not live yet, so this clears the person only.",
  },
  {
    value: "rejected",
    label: "Rejected",
    hint: "Checks failed or the person could not be reached.",
  },
];

export const TRIAGE_TABLE: Record<TriageKind, string> = {
  requests: "marketplace_concierge_requests",
  nominations: "marketplace_artisan_nominations",
};

export const TRIAGE_STATUS_COLUMN: Record<TriageKind, string> = {
  requests: "status",
  nominations: "verification_status",
};

export const TRIAGE_NEW_STATUS: Record<TriageKind, string> = {
  requests: "received",
  nominations: "pending_kyc",
};

export const STAFF_NOTE_MAX = 4000;

export function statusesFor(kind: TriageKind): TriageStatus[] {
  return kind === "requests" ? REQUEST_STATUSES : NOMINATION_STATUSES;
}

export function statusLabel(kind: TriageKind, value: string): string {
  return statusesFor(kind).find((s) => s.value === value)?.label ?? value;
}

/**
 * The search box goes into a PostgREST `or=(...)` filter, where commas,
 * brackets and the wildcard characters have meaning. Strip them so a typed
 * "Smith, J" or "50%" searches for text instead of breaking the query.
 */
export function cleanSearch(raw: string): string {
  return raw
    .replace(/[,()%*\\:"]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export const SEARCH_COLUMNS: Record<TriageKind, string[]> = {
  requests: ["client_name", "client_email", "territory_name", "trade_needed"],
  nominations: [
    "artisan_name",
    "artisan_phone",
    "client_email",
    "location_city",
    "artisan_trade",
  ],
};

export function searchFilter(kind: TriageKind, raw: string): string | null {
  const q = cleanSearch(raw);
  if (!q) return null;
  return SEARCH_COLUMNS[kind].map((col) => `${col}.ilike.%${q}%`).join(",");
}

/** Digits and a leading + only, for a tel: link. */
export function telHref(phone: string): string | null {
  const cleaned = phone.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
  return cleaned.replace(/\D/g, "").length >= 7 ? `tel:${cleaned}` : null;
}

/** True when an error means the triage columns are not in the database yet. */
export function isMissingTriageColumns(error: {
  code?: string;
  message?: string;
}): boolean {
  return (
    error.code === "PGRST204" ||
    error.code === "42703" ||
    /staff_note|reviewed_at|reviewed_by/.test(error.message ?? "")
  );
}
