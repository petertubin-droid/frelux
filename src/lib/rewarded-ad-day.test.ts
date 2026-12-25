import { describe, expect, it } from "vitest";
import {
  countAdsToday,
  formatResetTime,
  nextServerDayReset,
  serverDayStartMs,
} from "./rewarded-ad-day";

const ev = (created_at: string, status = "completed") => ({ created_at, status });

describe("rewarded-ad day follows the server's UTC day", () => {
  it("day starts at 00:00 UTC and resets 24 h later", () => {
    const now = new Date("2026-12-25T23:30:00Z");
    expect(new Date(serverDayStartMs(now)).toISOString()).toBe("2026-12-25T00:00:00.000Z");
    expect(nextServerDayReset(now).toISOString()).toBe("2026-12-26T00:00:00.000Z");
  });

  it("counts completed events of the UTC day only, whatever the offset they are written with", () => {
    const now = new Date("2026-12-25T10:00:00Z");
    const events = [
      ev("2026-12-25T00:00:00Z"),
      ev("2026-12-25T09:59:00.123+00:00"),
      ev("2026-12-25T06:30:00+05:30"), // 01:00 UTC
      ev("2026-12-24T23:59:59Z"), // yesterday on the server
      ev("2026-12-25T01:00:00+05:30"), // 2026-12-24T19:30 UTC
      ev("2026-12-25T08:00:00Z", "pending"),
      ev("not a date"),
    ];
    expect(countAdsToday(events, now)).toBe(3);
  });

  it("names the reset in the visitor's clock: Lagos 1:00 tomorrow, New York 7:00 PM today", () => {
    const now = new Date("2026-12-25T10:00:00Z");
    expect(formatResetTime(now, "en-GB", "Africa/Lagos")).toEqual({ time: "1:00", tomorrow: true });
    const ny = formatResetTime(now, "en-US", "America/New_York");
    expect(ny.time.replace(/\s/g, " ")).toBe("7:00 PM");
    expect(ny.tomorrow).toBe(false);
  });

  it("just after local midnight in Lagos the server's day has not ended: the count still holds", () => {
    // 00:30 in Lagos on 26 Dec is 23:30 UTC on 25 Dec.
    const now = new Date("2026-12-25T23:30:00Z");
    const events = [ev("2026-12-25T09:00:00Z"), ev("2026-12-25T12:00:00Z")];
    expect(countAdsToday(events, now)).toBe(2);
    expect(formatResetTime(now, "en-GB", "Africa/Lagos")).toEqual({ time: "1:00", tomorrow: false });
  });
});
