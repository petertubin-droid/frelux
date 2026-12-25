import { describe, expect, it } from "vitest";
import {
  composeToRow,
  describeRule,
  draftToRow,
  isSitePath,
  nextReminderAt,
  noticeStatus,
  parseMarkets,
  presetRule,
  renderTemplate,
  testNoticeRow,
  unknownPlaceholders,
  validateCompose,
  validateRule,
  type ComposeDraft,
  type RuleDraft,
} from "../rules";

const NOW = new Date("2026-12-24T10:00:00Z");
const DAY = 86_400_000;

describe("templates", () => {
  it("fills placeholders and tidies spaces, like the database renderer", () => {
    expect(
      renderTemplate("{prices}  changed {in_market}", { prices: "2 prices", in_market: "" }),
    ).toBe("2 prices changed");
    expect(renderTemplate("New: {title}", { title: "Fence" })).toBe("New: Fence");
  });
  it("reports placeholders a kind cannot fill", () => {
    expect(unknownPlaceholders("{title} {prices}", "feature_release")).toEqual(["prices"]);
    expect(unknownPlaceholders("{prices} {material}", "price_change")).toEqual([]);
  });
});

describe("links", () => {
  it.each(["/", "/pricing", "/a/b?x=1", null, ""])("accepts %s", (href) => {
    expect(isSitePath(href)).toBe(true);
  });
  it.each(["//evil.example", "https://evil.example", "javascript:alert(1)", "/\\evil", "pricing"])(
    "refuses %s",
    (href) => expect(isSitePath(href)).toBe(false),
  );
});

describe("parseMarkets", () => {
  it("splits, trims and de-duplicates; empty means every market", () => {
    expect(parseMarkets(" Nigeria, ghana ,nigeria\nKenya")).toEqual(["Nigeria", "ghana", "Kenya"]);
    expect(parseMarkets("  , ")).toBeNull();
  });
});

describe("validateRule", () => {
  it("accepts every preset", () => {
    for (const kind of ["price_change", "feature_release", "reminder"] as const) {
      expect(validateRule(presetRule(kind, NOW))).toEqual({});
    }
  });
  it("presets start switched off", () => {
    for (const kind of ["price_change", "feature_release", "reminder"] as const) {
      expect(presetRule(kind, NOW).enabled).toBe(false);
    }
  });
  it("names each problem the database would refuse", () => {
    const bad: RuleDraft = {
      ...presetRule("price_change", NOW),
      name: " ",
      title_template: "",
      href: "https://x.example",
      show_banner: false,
      show_in_bell: false,
      lifetime_hours: 0,
      threshold_pct: null,
      ends_at: new Date(NOW.getTime() - DAY).toISOString(),
    };
    const errors = validateRule(bad);
    expect(Object.keys(errors).sort()).toEqual(
      ["channels", "ends_at", "href", "lifetime_hours", "name", "threshold_pct", "title_template"].sort(),
    );
  });
  it("catches a typo in a placeholder", () => {
    const errors = validateRule({ ...presetRule("feature_release", NOW), body_template: "{sumary}" });
    expect(errors.body_template).toBe("Unknown placeholder: {sumary}.");
  });
  it("needs a whole-day cadence for reminders", () => {
    expect(validateRule({ ...presetRule("reminder", NOW), cadence_days: 0 }).cadence_days).toBeDefined();
    expect(validateRule({ ...presetRule("reminder", NOW), cadence_days: 1.5 }).cadence_days).toBeDefined();
  });
});

describe("draftToRow", () => {
  it("writes only the settings the kind uses", () => {
    const row = draftToRow({
      ...presetRule("reminder", NOW),
      threshold_pct: 5,
      markets: ["Nigeria"],
      update_categories: ["fix"],
      href: "  ",
    });
    expect(row.threshold_pct).toBeNull();
    expect(row.markets).toBeNull();
    expect(row.update_categories).toBeNull();
    expect(row.cadence_days).toBe(7);
    expect(row.href).toBeNull();
  });
});

describe("nextReminderAt", () => {
  const base = {
    kind: "reminder" as const,
    enabled: true,
    cadence_days: 7,
    starts_at: new Date(NOW.getTime() - 15 * DAY).toISOString(),
    ends_at: null,
    last_occurrence: null as number | null,
  };
  it("is the current occurrence when it has not gone out yet", () => {
    expect(nextReminderAt(base, NOW)?.getTime()).toBe(NOW.getTime() - DAY);
  });
  it("moves to the next one once sent", () => {
    expect(nextReminderAt({ ...base, last_occurrence: 2 }, NOW)?.getTime()).toBe(NOW.getTime() + 6 * DAY);
  });
  it("is the start for a rule that has not started", () => {
    const start = new Date(NOW.getTime() + DAY).toISOString();
    expect(nextReminderAt({ ...base, starts_at: start }, NOW)?.toISOString()).toBe(start);
  });
  it("is null when paused, past its end, or not a reminder", () => {
    expect(nextReminderAt({ ...base, enabled: false }, NOW)).toBeNull();
    expect(nextReminderAt({ ...base, last_occurrence: 2, ends_at: NOW.toISOString() }, NOW)).toBeNull();
    expect(nextReminderAt({ ...base, kind: "price_change" }, NOW)).toBeNull();
  });
});

describe("notices", () => {
  const draft: ComposeDraft = {
    category: "announcement",
    title: "  Maintenance tonight ",
    body: "Back by 2am.",
    href: "/status",
    audience: "everyone",
    show_banner: true,
    show_in_bell: false,
    publish_at: null,
    duration_hours: 6,
  };
  it("publishes now for the chosen hours", () => {
    expect(validateCompose(draft, NOW)).toEqual({});
    const row = composeToRow(draft, NOW, "admin-1");
    expect(row).toMatchObject({
      title: "Maintenance tonight",
      source: "manual",
      created_by: "admin-1",
      published_at: NOW.toISOString(),
      expires_at: new Date(NOW.getTime() + 6 * 3_600_000).toISOString(),
      show_in_bell: false,
    });
  });
  it("schedules from a future time and refuses a past one", () => {
    const later = new Date(NOW.getTime() + DAY).toISOString();
    expect(composeToRow({ ...draft, publish_at: later }, NOW, null).published_at).toBe(later);
    expect(validateCompose({ ...draft, publish_at: new Date(NOW.getTime() - DAY).toISOString() }, NOW).publish_at).toBeDefined();
  });
  it("refuses empty titles, off-site links and no channel", () => {
    const errors = validateCompose(
      { ...draft, title: " ", href: "//x", show_banner: false, show_in_bell: false },
      NOW,
    );
    expect(Object.keys(errors).sort()).toEqual(["channels", "href", "title"]);
  });
  it("knows live, scheduled, ended and expired", () => {
    const at = (h: number) => new Date(NOW.getTime() + h * 3_600_000).toISOString();
    expect(noticeStatus({ is_active: true, published_at: at(-1), expires_at: at(1) }, NOW)).toBe("live");
    expect(noticeStatus({ is_active: true, published_at: at(1), expires_at: at(2) }, NOW)).toBe("scheduled");
    expect(noticeStatus({ is_active: false, published_at: at(-1), expires_at: at(1) }, NOW)).toBe("ended");
    expect(noticeStatus({ is_active: true, published_at: at(-2), expires_at: at(-1) }, NOW)).toBe("expired");
  });
  it("a test notice is admins-only, short-lived and filled with sample values", () => {
    const row = testNoticeRow(presetRule("feature_release", NOW), NOW, "admin-1");
    expect(row.audience).toBe("admins");
    expect(row.source).toBe("test");
    expect(row.title).toBe("[Test] New: Fence calculator");
    expect(Date.parse(row.expires_at) - NOW.getTime()).toBe(30 * 60_000);
  });
  it("describes a rule in words", () => {
    expect(describeRule({ ...presetRule("price_change", NOW), markets: ["Nigeria"] })).toBe(
      "When a price moves 5% or more in Nigeria, tells everyone in the bell. One notice a day.",
    );
  });
});
