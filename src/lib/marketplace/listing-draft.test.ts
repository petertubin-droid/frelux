import { beforeEach, describe, expect, it } from "vitest";
import {
  LISTING_DRAFT_KEY,
  LISTING_DRAFT_TTL_MS,
  clearListingDraft,
  loadListingDraft,
  saveListingDraft,
  type ListingDraft,
} from "./listing-draft";

const draft: ListingDraft = {
  title: "Tile a bathroom",
  description: "",
  projectType: "tiling",
  urgency: "standard",
  budgetMin: "100",
  budgetMax: "",
  country: "KE",
  countryChosen: true,
  state: "",
  city: "Nairobi",
  area: "",
};

beforeEach(() => sessionStorage.clear());

describe("Post a Job sign-in draft", () => {
  it("comes back for the same link within the time limit", () => {
    saveListingDraft(draft, "title=x", 1_000);
    expect(loadListingDraft("title=x", 1_000 + LISTING_DRAFT_TTL_MS)).toEqual(
      draft,
    );
  });

  it("is dropped once it is too old", () => {
    saveListingDraft(draft, "", 1_000);
    expect(loadListingDraft("", 1_001 + LISTING_DRAFT_TTL_MS)).toBeNull();
    expect(sessionStorage.getItem(LISTING_DRAFT_KEY)).toBeNull();
  });

  it("is not given to a different link", () => {
    saveListingDraft(draft, "title=a", 1_000);
    expect(loadListingDraft("title=b", 1_000)).toBeNull();
  });

  it("ignores damaged or tampered storage", () => {
    sessionStorage.setItem(LISTING_DRAFT_KEY, "{not json");
    expect(loadListingDraft("", 1)).toBeNull();
    sessionStorage.setItem(
      LISTING_DRAFT_KEY,
      JSON.stringify({
        v: 1,
        savedAt: 1,
        search: "",
        draft: { ...draft, title: 5 },
      }),
    );
    expect(loadListingDraft("", 1)).toBeNull();
  });

  it("can be cleared", () => {
    saveListingDraft(draft, "", 1);
    clearListingDraft();
    expect(loadListingDraft("", 1)).toBeNull();
  });
});
