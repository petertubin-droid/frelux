import { describe, expect, it } from "vitest";
import {
  ALL_NOTICES_ON,
  allowedByPreferences,
  noticeToBellItem,
  showsInBanner,
  toNoticePreferences,
  type PublishedNotice,
} from "../delivery";

const notice: PublishedNotice = {
  id: "n1",
  notice_key: "price:r1:2026-12-24",
  title: "3 prices changed today",
  body: "Largest: cement +6%",
  category: "price",
  href: "/material-prices",
  show_banner: true,
  show_in_bell: true,
  published_at: "2026-12-24T09:00:00Z",
};

describe("delivery", () => {
  it("puts a notice in the bell under one stable key, keeping its link", () => {
    expect(noticeToBellItem(notice)).toMatchObject({
      id: "release:price:r1:2026-12-24",
      key: "release:price:r1:2026-12-24",
      category: "system",
      href: "/material-prices",
      owner: null,
    });
  });
  it("honours the admin's banner and bell switches", () => {
    expect(noticeToBellItem({ ...notice, show_in_bell: false })).toBeNull();
    expect(showsInBanner({ ...notice, show_banner: false })).toBe(false);
  });
  it("shows rows from before the migration in both, as before", () => {
    const legacy = { ...notice, show_banner: undefined, show_in_bell: undefined, href: undefined };
    expect(showsInBanner(legacy)).toBe(true);
    expect(noticeToBellItem(legacy)?.href).toBeUndefined();
  });
  it("drops links that leave the site", () => {
    expect(noticeToBellItem({ ...notice, href: "https://evil.example" })?.href).toBeUndefined();
    expect(noticeToBellItem({ ...notice, href: "//evil.example" })?.href).toBeUndefined();
  });
  it("respects the visitor's price and feature switches", () => {
    const prefs = toNoticePreferences({ price_update_notify: false, feature_release_notify: true });
    expect(noticeToBellItem(notice, prefs)).toBeNull();
    expect(showsInBanner(notice, prefs)).toBe(false);
    expect(allowedByPreferences("feature", prefs)).toBe(true);
    expect(allowedByPreferences("announcement", { price_update_notify: false, feature_release_notify: false })).toBe(true);
  });
  it("treats missing preferences as on", () => {
    expect(toNoticePreferences(null)).toEqual(ALL_NOTICES_ON);
    expect(toNoticePreferences({ price_update_notify: null })).toEqual(ALL_NOTICES_ON);
  });
  it("ignores rows without a title", () => {
    expect(noticeToBellItem({ ...notice, title: "  " })).toBeNull();
  });
});
