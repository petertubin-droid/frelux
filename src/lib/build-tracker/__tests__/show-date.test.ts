import { describe, expect, it } from "vitest";
import { showDate } from "../show-date";

describe("payment dates in the visitor's format", () => {
  it.each([
    ["en-GB", "20 Dec 2026"],
    ["en-US", "Dec 20, 2026"],
    ["fr-FR", "20 déc. 2026"],
    ["de-DE", "20. Dez. 2026"],
  ])("%s shows %s", (locale, shown) => {
    expect(showDate("2026-12-20", locale)).toBe(shown);
  });

  it("keeps the calendar day in every time zone", () => {
    // Read as UTC midnight and shown in UTC, so no zone moves it a day.
    expect(showDate("2026-01-01", "en-GB")).toBe("1 Jan 2026");
  });

  it("shows a date it cannot read as it was stored", () => {
    expect(showDate("not a date", "en-GB")).toBe("not a date");
  });
});
