import { describe, expect, it } from "vitest";
import {
  isSeasonalNoticeInSeason,
  NOTICE_CHAR_LIMIT,
  NOTICE_KINDS,
  NOTICE_WORD_LIMIT,
  countWords,
  isNoticeKind,
  isOverNoticeLimit,
  noticeKindConfig,
  selectNotice,
} from "@/config/site-notices";
import {
  HOLIDAY_PRESETS,
  UPDATE_PRESETS,
  buildPriceNotice,
} from "@/config/notice-presets";
import { MAINTENANCE_PRESETS } from "@/config/maintenance-presets";

/**
 * The notice strip has six voices and one rule: the operator's own notice wins,
 * and a price scan speaks for itself only when nobody has published anything.
 * These tests hold that rule, the tone map, and the 5000 word ceiling.
 */
describe("notice kinds", () => {
  it("covers the six voices the owner asked for, in priority order", () => {
    expect(NOTICE_KINDS.map((kind) => kind.id)).toEqual([
      "maintenance",
      "update",
      "price",
      "info",
      "holiday",
      "christmas",
    ]);
    // Christmas outranks a plain holiday greeting: the owner's own seasonal
    // message should win over a generic one if both are ever live.
    const byPriority = [...NOTICE_KINDS].sort(
      (a, b) => b.priority - a.priority,
    );
    expect(byPriority.map((kind) => kind.id)).toEqual([
      "maintenance",
      "update",
      "price",
      "christmas",
      "holiday",
      "info",
    ]);
  });

  it("gives each voice its own tone, and only maintenance is red", () => {
    const maintenance = noticeKindConfig("maintenance");
    expect(maintenance.strip).toContain("orange");

    const update = noticeKindConfig("update");
    expect(update.strip).toContain("emerald");

    const price = noticeKindConfig("price");
    expect(price.strip).toContain("blue");

    const info = noticeKindConfig("info");
    expect(info.strip).toContain("bg-muted");

    // No other voice may borrow the alarm colour. Christmas is the one
    // exception: red belongs to the greeting as much as green does.
    for (const kind of NOTICE_KINDS) {
      if (kind.id === "maintenance" || kind.id === "christmas") continue;
      expect(kind.strip, kind.id).not.toContain("orange");
      expect(kind.strip, kind.id).not.toContain("red-");
    }
  });

  it("dresses Christmas as Christmas", () => {
    const christmas = noticeKindConfig("christmas");
    expect(christmas.emoji).toBe("🎄");
    expect(christmas.strip).toContain("emerald");
    expect(christmas.strip).toContain("red");
    expect(christmas.tabLabel).toBe("Merry Christmas");
  });

  it("falls back to maintenance for an unknown or missing kind", () => {
    expect(noticeKindConfig(null).id).toBe("maintenance");
    expect(noticeKindConfig("nonsense").id).toBe("maintenance");
    expect(isNoticeKind("christmas")).toBe(true);
    expect(isNoticeKind("nonsense")).toBe(false);
  });
});

describe("notice length", () => {
  it("allows five thousand words and refuses the five thousand and first", () => {
    const words = (count: number) =>
      Array.from({ length: count }, () => "word").join(" ");
    expect(countWords(words(NOTICE_WORD_LIMIT))).toBe(NOTICE_WORD_LIMIT);
    expect(isOverNoticeLimit(words(NOTICE_WORD_LIMIT))).toBe(false);
    expect(isOverNoticeLimit(words(NOTICE_WORD_LIMIT + 1))).toBe(true);
  });

  it("keeps the storage guard large enough for the word ceiling", () => {
    // Six characters a word plus a space is a generous average; the character
    // cap must not stop a notice that is still inside the word limit.
    expect(NOTICE_CHAR_LIMIT).toBeGreaterThanOrEqual(NOTICE_WORD_LIMIT * 5);
  });

  it("counts words the way a reader does, ignoring extra whitespace", () => {
    expect(countWords("  two   words \n\n here ")).toBe(3);
    expect(countWords("")).toBe(0);
  });

  it("ships presets that fit comfortably inside the limit", () => {
    for (const preset of [
      ...MAINTENANCE_PRESETS,
      ...UPDATE_PRESETS,
      ...HOLIDAY_PRESETS,
    ]) {
      expect(preset.message.trim().length, preset.id).toBeGreaterThan(20);
      expect(isOverNoticeLimit(preset.message), preset.id).toBe(false);
    }
  });
});

describe("selectNotice", () => {
  const nothing = { enabled: false, message: null };

  it("shows the operator's notice with its own voice", () => {
    const notice = selectNotice(
      {
        enabled: true,
        kind: "christmas",
        title: "Merry Christmas",
        message: "Thank you for building with us this year.",
      },
      nothing,
      new Date(2026, 11, 20, 9),
    );
    expect(notice).toEqual({
      kind: "christmas",
      title: "Merry Christmas",
      message: "Thank you for building with us this year.",
      automatic: false,
    });
  });

  it("shows nothing when no notice is published and no scan has spoken", () => {
    expect(
      selectNotice(
        { enabled: false, kind: null, title: null, message: "" },
        nothing,
      ),
    ).toBeNull();
  });

  it("shows a price scan's own line in blue when nothing is published", () => {
    const notice = selectNotice(
      { enabled: false, kind: "maintenance", title: null, message: "" },
      {
        enabled: true,
        message:
          "Material price update (4 December 2026): 12 prices refreshed.",
      },
    );
    expect(notice).toEqual({
      kind: "price",
      title: null,
      message: "Material price update (4 December 2026): 12 prices refreshed.",
      automatic: true,
    });
  });

  it("never lets a price line replace a published notice", () => {
    const notice = selectNotice(
      {
        enabled: true,
        kind: "maintenance",
        title: null,
        message: "Scheduled maintenance tonight.",
      },
      { enabled: true, message: "Material price update: 12 prices refreshed." },
    );
    expect(notice?.kind).toBe("maintenance");
    expect(notice?.automatic).toBe(false);
  });

  it("drops an expired notice and falls back to the price line", () => {
    const notice = selectNotice(
      {
        enabled: true,
        kind: "christmas",
        title: "Merry Christmas",
        message: "Season's greetings.",
        expiresAt: "2026-12-26T00:00:00.000Z",
      },
      { enabled: true, message: "Material price update: 3 prices refreshed." },
      new Date("2026-12-27T09:00:00.000Z"),
    );
    expect(notice?.kind).toBe("price");
  });

  it("keeps a notice that has not expired yet", () => {
    const notice = selectNotice(
      {
        enabled: true,
        kind: "christmas",
        title: null,
        message: "Season's greetings.",
        expiresAt: "2026-12-26T00:00:00.000Z",
      },
      nothing,
      new Date("2026-12-24T09:00:00.000Z"),
    );
    expect(notice?.kind).toBe("christmas");
  });

  it("honours the operator switching automatic price notices off", () => {
    const notice = selectNotice(
      { enabled: false, kind: null, title: null, message: "" },
      {
        enabled: false,
        message: "Material price update: 12 prices refreshed.",
      },
    );
    expect(notice).toBeNull();
  });
});

describe("buildPriceNotice", () => {
  it("names the count, the markets and the day the index moved", () => {
    const text = buildPriceNotice({
      pricesUpdated: 12,
      markets: 3,
      when: new Date("2026-12-04T10:00:00.000Z"),
    });
    expect(text).toContain("12 prices");
    expect(text).toContain("3 markets");
    expect(text).toContain("4 December 2026");
    expect(text).toContain("Estimates recalculate on the new index.");
  });

  it("says price and market in the singular for one", () => {
    const text = buildPriceNotice({
      pricesUpdated: 1,
      markets: 1,
      when: new Date("2026-12-04T10:00:00.000Z"),
    });
    expect(text).toContain("1 price ");
    expect(text).toContain("1 market");
  });

  it("still reads as a sentence with no market count", () => {
    const text = buildPriceNotice({
      pricesUpdated: 4,
      markets: 0,
      when: new Date("2026-12-04T10:00:00.000Z"),
    });
    expect(text).toContain("4 prices refreshed.");
    expect(text).not.toContain("across");
  });
});

describe("the price announcement window", () => {
  const base = {
    enabled: true,
    message: "Prices updated: cement moved.",
  };
  const now = new Date("2026-12-04T10:00:00Z");

  it("shows a scan's announcement for 48 hours and then clears the strip", () => {
    const fresh = selectNotice(
      { enabled: false, kind: null, title: null, message: null },
      { ...base, at: new Date(now.getTime() - 47 * 3600_000).toISOString() },
      now,
    );
    expect(fresh?.kind).toBe("price");
    expect(fresh?.automatic).toBe(true);

    const stale = selectNotice(
      { enabled: false, kind: null, title: null, message: null },
      { ...base, at: new Date(now.getTime() - 49 * 3600_000).toISOString() },
      now,
    );
    expect(stale).toBeNull();
  });

  it("still lets an operator notice win over a fresh price line", () => {
    const notice = selectNotice(
      {
        enabled: true,
        kind: "maintenance",
        title: null,
        message: "Down for an hour.",
      },
      { ...base, at: now.toISOString() },
      now,
    );
    expect(notice?.kind).toBe("maintenance");
    expect(notice?.automatic).toBe(false);
  });
});

describe("a Christmas greeting left on without an end date", () => {
  const nothing = { enabled: false, message: null };
  const greeting = {
    enabled: true,
    kind: "christmas",
    title: "Merry Christmas",
    message: "Thank you for building with us this year.",
  };

  it("shows through December and up to 6 January", () => {
    for (const day of [
      new Date(2026, 11, 1, 0, 1),
      new Date(2026, 11, 25, 12),
      new Date(2026, 11, 31, 23, 59),
      new Date(2027, 0, 6, 23, 59),
    ]) {
      expect(selectNotice(greeting, nothing, day)?.kind, day.toString()).toBe(
        "christmas",
      );
    }
  });

  it("takes itself down after 6 January so crawlers stop reading it", () => {
    for (const day of [
      new Date(2027, 0, 7, 0, 1),
      new Date(2027, 2, 15, 9),
      new Date(2027, 10, 30, 23, 59),
    ]) {
      expect(selectNotice(greeting, nothing, day), day.toString()).toBeNull();
    }
  });

  it("hands the strip to a fresh price line once the season is over", () => {
    const now = new Date(2027, 0, 10, 9);
    const notice = selectNotice(
      greeting,
      {
        enabled: true,
        message: "Material price update: 3 prices refreshed.",
        at: new Date(2027, 0, 10, 8).toISOString(),
      },
      now,
    );
    expect(notice?.kind).toBe("price");
  });

  it("still obeys an explicit end date the operator chose, even out of season", () => {
    const now = new Date(2027, 1, 1, 9);
    const notice = selectNotice(
      { ...greeting, expiresAt: new Date(2027, 1, 2).toISOString() },
      nothing,
      now,
    );
    expect(notice?.kind).toBe("christmas");
  });

  it("never hides other notices for being out of season", () => {
    const now = new Date(2027, 5, 1, 9);
    for (const kind of ["maintenance", "update", "info", "holiday"]) {
      expect(
        selectNotice({ ...greeting, kind }, nothing, now)?.kind,
        kind,
      ).toBe(kind);
    }
  });

  it("answers the season check directly", () => {
    expect(isSeasonalNoticeInSeason("christmas", new Date(2026, 11, 28))).toBe(true);
    expect(isSeasonalNoticeInSeason("christmas", new Date(2027, 0, 7))).toBe(false);
    expect(isSeasonalNoticeInSeason("maintenance", new Date(2027, 6, 1))).toBe(true);
  });
});
