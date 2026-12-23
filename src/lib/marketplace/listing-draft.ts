/**
 * What a signed-out client typed into the Post a Job form, kept for the trip
 * through sign-in.
 *
 * The draft lives in sessionStorage, so it stays in the tab that wrote it and
 * goes when the tab closes. It is only handed back to the same form link it was
 * written on (a different estimator hand-off is a different job) and only for a
 * short while, so an old half-typed job never reappears days later.
 */

export interface ListingDraft {
  title: string;
  description: string;
  projectType: string;
  urgency: string;
  budgetMin: string;
  budgetMax: string;
  country: string;
  countryChosen: boolean;
  state: string;
  city: string;
  area: string;
}

export const LISTING_DRAFT_KEY = "frelux:marketplace:post-job-draft:v1";
export const LISTING_DRAFT_TTL_MS = 2 * 60 * 60 * 1000;

const TEXT_FIELDS = [
  "title",
  "description",
  "projectType",
  "urgency",
  "budgetMin",
  "budgetMax",
  "country",
  "state",
  "city",
  "area",
] as const;

const MAX_FIELD_LENGTH = 5000;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function saveListingDraft(
  draft: ListingDraft,
  search: string,
  now = Date.now(),
): void {
  try {
    storage()?.setItem(
      LISTING_DRAFT_KEY,
      JSON.stringify({ v: 1, savedAt: now, search, draft }),
    );
  } catch {
    // Storage full or blocked: sign-in still works, only the typing is lost.
  }
}

export function loadListingDraft(
  search: string,
  now = Date.now(),
): ListingDraft | null {
  const store = storage();
  let raw: string | null = null;
  try {
    raw = store?.getItem(LISTING_DRAFT_KEY) ?? null;
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as {
      v?: unknown;
      savedAt?: unknown;
      search?: unknown;
      draft?: Record<string, unknown>;
    };
    if (
      parsed.v !== 1 ||
      typeof parsed.savedAt !== "number" ||
      now - parsed.savedAt > LISTING_DRAFT_TTL_MS ||
      now < parsed.savedAt ||
      parsed.search !== search ||
      !parsed.draft ||
      typeof parsed.draft !== "object"
    ) {
      if (
        typeof parsed.savedAt !== "number" ||
        now - (parsed.savedAt as number) > LISTING_DRAFT_TTL_MS
      ) {
        clearListingDraft();
      }
      return null;
    }
    const d = parsed.draft;
    const out: Partial<ListingDraft> = {};
    for (const f of TEXT_FIELDS) {
      const value = d[f];
      if (typeof value !== "string" || value.length > MAX_FIELD_LENGTH) {
        clearListingDraft();
        return null;
      }
      out[f] = value;
    }
    out.countryChosen = d.countryChosen === true;
    return out as ListingDraft;
  } catch {
    clearListingDraft();
    return null;
  }
}

export function clearListingDraft(): void {
  try {
    storage()?.removeItem(LISTING_DRAFT_KEY);
  } catch {
    // Nothing to clear.
  }
}
