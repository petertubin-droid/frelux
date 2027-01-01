/**
 * The static pages and the live strip must agree on when the Christmas
 * greeting shows. Live audit, 1 January 2027: the build (scripts/lib/
 * notice-strip.mjs) baked any enabled notice with no season check, so the
 * HTML kept opening with "MERRY CHRISTMAS" after the live strip had stopped.
 * This runs in CI (the node:test file beside the script does not).
 */
import { describe, expect, it } from "vitest";
import { noticeFromSettings, isSeasonalNoticeInSeason as buildInSeason } from "../../../scripts/lib/notice-strip.mjs";
import { isSeasonalNoticeInSeason, selectNotice } from "@/config/site-notices";

const row = {
  maintenance_banner_enabled: true,
  maintenance_banner_kind: "christmas",
  maintenance_banner_title: null,
  maintenance_banner_message: "MERRY CHRISTMAS FROM ALL OF US AT FRELUX.",
  maintenance_banner_expires_at: null as string | null,
};

const days: string[] = [];
for (let d = new Date(2026, 10, 25); d <= new Date(2027, 0, 12); d = new Date(d.getTime() + 86_400_000)) {
  days.push(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).toISOString());
}

describe("Christmas greeting season", () => {
  it.each(days)("build and live strip agree on %s", (iso) => {
    const now = new Date(iso);
    const live = selectNotice(
      { enabled: true, kind: "christmas", title: null, message: row.maintenance_banner_message, expiresAt: null },
      { enabled: false, message: null },
      now,
    );
    const baked = noticeFromSettings(row, now);
    expect(Boolean(baked)).toBe(Boolean(live));
    expect(buildInSeason("christmas", now)).toBe(isSeasonalNoticeInSeason("christmas", now));
  });

  it("runs 1 December to 6 January and not a day after", () => {
    expect(noticeFromSettings(row, new Date(2026, 11, 1, 9))).not.toBeNull();
    expect(noticeFromSettings(row, new Date(2027, 0, 6, 23))).not.toBeNull();
    expect(noticeFromSettings(row, new Date(2027, 0, 7, 0, 30))).toBeNull();
    expect(noticeFromSettings(row, new Date(2027, 2, 15, 12))).toBeNull();
  });

  it("an operator end date overrides the season in the build too", () => {
    const dated = { ...row, maintenance_banner_expires_at: new Date(2027, 1, 1).toISOString() };
    expect(noticeFromSettings(dated, new Date(2027, 0, 20, 12))).not.toBeNull();
  });
});
