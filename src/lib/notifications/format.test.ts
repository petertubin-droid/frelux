/**
 * How an age reads. The rules are about which unit to choose and when to say
 * nothing at all, because a number that ticks every second is noise.
 */
import { describe, expect, it } from "vitest";
import { absoluteTime, relativeParts, relativeTime } from "./format";

const NOW = new Date("2026-12-17T10:00:00.000Z");
const at = (secondsAgo: number) =>
  new Date(NOW.getTime() - secondsAgo * 1000).toISOString();

describe("relativeParts", () => {
  it("says nothing at all under a minute", () => {
    expect(relativeParts(at(0), NOW)).toBeNull();
    expect(relativeParts(at(59), NOW)).toBeNull();
  });

  it("counts minutes, hours, days and months backwards", () => {
    expect(relativeParts(at(60), NOW)).toEqual({ value: -1, unit: "minute" });
    expect(relativeParts(at(59 * 60), NOW)).toEqual({ value: -59, unit: "minute" });
    expect(relativeParts(at(3600), NOW)).toEqual({ value: -1, unit: "hour" });
    expect(relativeParts(at(86400), NOW)).toEqual({ value: -1, unit: "day" });
    expect(relativeParts(at(30 * 86400), NOW)).toEqual({ value: -1, unit: "month" });
  });

  it("treats a timestamp from a fast clock as just now, not the future", () => {
    const future = new Date(NOW.getTime() + 60000).toISOString();
    expect(relativeParts(future, NOW)).toBeNull();
  });

  it("returns null for something that is not a date", () => {
    expect(relativeParts("not a date", NOW)).toBeNull();
    expect(relativeParts("", NOW)).toBeNull();
  });
});

describe("relativeTime", () => {
  it("writes the age in the visitor's language", () => {
    expect(relativeTime(at(120), "en", NOW)).toBe("2 minutes ago");
    expect(relativeTime(at(120), "es", NOW)).toBe("hace 2 minutos");
    expect(relativeTime(at(86400), "de", NOW)).toBe("gestern");
  });

  it("is empty rather than wrong when there is no age to give", () => {
    expect(relativeTime(at(10), "en", NOW)).toBe("");
    expect(relativeTime("nonsense", "en", NOW)).toBe("");
  });

  it("falls back to a date when the browser has no RelativeTimeFormat", () => {
    // A browser without the constructor, modelled by making it throw on use,
    // which is the same path the catch block takes.
    const descriptor = Object.getOwnPropertyDescriptor(Intl, "RelativeTimeFormat");
    Object.defineProperty(Intl, "RelativeTimeFormat", {
      configurable: true,
      writable: true,
      value: function Broken() {
        throw new RangeError("unsupported");
      },
    });
    try {
      expect(relativeTime(at(7200), "en", NOW)).toBe("2026-12-17");
    } finally {
      if (descriptor) Object.defineProperty(Intl, "RelativeTimeFormat", descriptor);
    }
  });
});

describe("absoluteTime", () => {
  it("gives a readable date and time, and nothing for a bad value", () => {
    expect(absoluteTime(at(0), "en")).toMatch(/2026/);
    expect(absoluteTime("nonsense", "en")).toBe("");
  });
});
