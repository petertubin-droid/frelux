import { describe, expect, it } from "vitest";
import {
  badgeLabel,
  boardPath,
  boardToolLink,
  countryPath,
  discussionExcerpt,
  extractLinks,
  isSafeExternalUrl,
  locationName,
  relativeTime,
  slugifyTitle,
  threadIsIndexable,
  threadPath,
  threadRobotsMeta,
  titleQualityHints,
  validateReplyInput,
  validateThreadInput,
  USER_LINK_REL,
} from "@/lib/discussions-content";

describe("discussion URLs", () => {
  it("keeps the words a person searched for in the slug", () => {
    expect(
      slugifyTitle("How much is a trip of sharp sand in Owerri right now?"),
    ).toBe("how-much-is-a-trip-of-sharp-sand-in-owerri-right-now");
  });

  it("strips accents and punctuation without inventing words", () => {
    expect(slugifyTitle("Cement price in Lagos — 2027 update!")).toBe(
      "cement-price-in-lagos-2027-update",
    );
    expect(slugifyTitle("   ")).toBe("thread");
  });

  it("cuts on a word boundary so the address stays readable", () => {
    const slug = slugifyTitle(
      "Roof leaks after two rainy seasons in Port Harcourt and what the builder said",
      40,
    );
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug.endsWith("-")).toBe(false);
    expect(slug).toBe("roof-leaks-after-two-rainy-seasons-in");
  });

  it("builds the three-level path", () => {
    expect(countryPath("nigeria")).toBe("/discussions/nigeria");
    expect(boardPath("nigeria", "material-prices")).toBe(
      "/discussions/nigeria/material-prices",
    );
    expect(threadPath("nigeria", "material-prices", "cement-price-lagos")).toBe(
      "/discussions/nigeria/material-prices/cement-price-lagos",
    );
  });
});

describe("an unanswered thread stays out of Google", () => {
  const base = { reply_count: 0, is_deleted: false, is_locked: false };

  it("is not indexable with zero replies", () => {
    expect(threadIsIndexable(base)).toBe(false);
    expect(threadRobotsMeta(base)).toBe("noindex, follow");
  });

  it("becomes indexable with one genuine reply", () => {
    expect(threadIsIndexable({ ...base, reply_count: 1 })).toBe(true);
    expect(threadRobotsMeta({ ...base, reply_count: 1 })).toBe("index, follow");
  });

  it("leaves the index again when deleted or locked", () => {
    expect(
      threadIsIndexable({ ...base, reply_count: 4, is_deleted: true }),
    ).toBe(false);
    expect(
      threadIsIndexable({ ...base, reply_count: 4, is_locked: true }),
    ).toBe(false);
    expect(threadRobotsMeta({ ...base, reply_count: 4, is_locked: true })).toBe(
      "noindex, follow",
    );
  });

  it("treats a missing thread as not indexable", () => {
    // @ts-expect-error the page may render before the row resolves
    expect(threadIsIndexable(null)).toBe(false);
  });
});

describe("user links are untrusted", () => {
  it("refuses javascript: and data: outright", () => {
    expect(isSafeExternalUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalUrl("data:text/html;base64,PHNjcmlwdD4=")).toBe(false);
    expect(isSafeExternalUrl("vbscript:msgbox(1)")).toBe(false);
  });

  it("accepts http, https, www and mailto", () => {
    expect(isSafeExternalUrl("https://example.com/price")).toBe(true);
    expect(isSafeExternalUrl("http://example.com")).toBe(true);
    expect(isSafeExternalUrl("www.example.com")).toBe(true);
    expect(isSafeExternalUrl("mailto:surveyor@example.com")).toBe(true);
  });

  it("finds links and normalises the scheme-less ones", () => {
    const links = extractLinks(
      "I paid 95,000. See www.example.com/prices and https://x.co/abc for the receipt.",
    );
    expect(links).toHaveLength(2);
    expect(links[0].href).toBe("https://www.example.com/prices");
    expect(links.every((l) => l.external)).toBe(true);
  });

  it("drops a dangerous link from the extracted set", () => {
    const links = extractLinks("click javascript:alert(1) now");
    expect(links).toHaveLength(0);
  });

  it("carries nofollow, ugc and noopener on every user link", () => {
    expect(USER_LINK_REL).toBe("nofollow ugc noopener noreferrer");
  });
});

describe("composer guidance", () => {
  it("accepts a real question", () => {
    expect(
      validateThreadInput({
        title: "How much is a trip of sharp sand in Owerri right now?",
        body: "I need about four trips for a slab in Owerri and want to know this week's price.",
      }),
    ).toEqual([]);
  });

  it("rejects a title too short to be a question", () => {
    const errors = validateThreadInput({ title: "sand", body: "x".repeat(30) });
    expect(errors[0]).toMatch(/at least 8 characters/);
  });

  it("rejects a body too short to answer", () => {
    const errors = validateThreadInput({
      title: "Cement price in Lagos today",
      body: "how much",
    });
    expect(errors[0]).toMatch(/at least 20 characters/);
  });

  it("rejects an empty reply", () => {
    expect(validateReplyInput({ body: " " })).toHaveLength(1);
    expect(validateReplyInput({ body: "Paid 95,000 last week." })).toHaveLength(
      0,
    );
  });

  it("hints at a place when a price is asked without one", () => {
    expect(titleQualityHints("How much is cement per bag now")).toContain(
      "Name the state or city: a price means little without it.",
    );
  });

  it("does not nag when the title already names the place", () => {
    expect(
      titleQualityHints("How much is cement per bag in Owerri today"),
    ).toEqual([]);
  });

  it("hints at a vague one-word subject", () => {
    expect(titleQualityHints("Help")).toContain(
      "A full question reads better and is what people search for.",
    );
  });
});

describe("presentation helpers", () => {
  it("names a location from its slug", () => {
    const locations = [{ slug: "imo", name: "Imo" }];
    expect(locationName("imo", locations)).toBe("Imo");
    expect(locationName("kano", locations)).toBeNull();
    expect(locationName(null, locations)).toBeNull();
  });

  it("links a board to a calculator only when the route is in-app", () => {
    expect(
      boardToolLink({
        tool_slug: "/masonry-calculator",
        tool_label: "Work out blocks",
      }),
    ).toEqual({ href: "/masonry-calculator", label: "Work out blocks" });
    expect(
      boardToolLink({
        tool_slug: "https://elsewhere.com",
        tool_label: "Somewhere else",
      }),
    ).toBeNull();
    expect(boardToolLink(null)).toBeNull();
  });

  it("writes time the way a forum list does", () => {
    const now = new Date("2027-01-02T12:00:00Z");
    expect(relativeTime("2027-01-02T11:59:30Z", now)).toBe("just now");
    expect(relativeTime("2027-01-02T11:30:00Z", now)).toBe("30 minutes ago");
    expect(relativeTime("2027-01-02T09:00:00Z", now)).toBe("3 hours ago");
    expect(relativeTime("2027-01-01T09:00:00Z", now)).toBe("yesterday");
    expect(relativeTime("2026-12-30T09:00:00Z", now)).toBe("3 days ago");
    expect(relativeTime("not a date", now)).toBe("");
  });

  it("shortens a long body without cutting a word", () => {
    const excerpt = discussionExcerpt("word ".repeat(60), 40);
    expect(excerpt.length).toBeLessThanOrEqual(41);
    expect(excerpt.endsWith("…")).toBe(true);
  });

  it("labels a badge and stays quiet for an ordinary member", () => {
    expect(badgeLabel("verified_engineer")).toBe("Verified engineer");
    expect(badgeLabel("verified_supplier")).toBe("Verified supplier");
    expect(badgeLabel("moderator")).toBe("Moderator");
    expect(badgeLabel(null)).toBeNull();
  });
});
