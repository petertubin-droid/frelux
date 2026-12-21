import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  DEFAULT_WIDGET_SETTINGS,
  WIDGET_SETTINGS_STORAGE_KEY,
  getWidgetSettings,
  loadWidgetSettings,
  normalizeWidgetSettings,
  resetWidgetSettingsStore,
  saveWidgetSettings,
  setWidgetSettingsClientForTests,
} from "./widget-settings";
import { createFakeSiteSettings } from "./__tests__/fake-site-settings-client";

function useFake(init: Parameters<typeof createFakeSiteSettings>[0] = {}) {
  const fake = createFakeSiteSettings(init);
  setWidgetSettingsClientForTests(async () => fake.client as never);
  return fake.db;
}

describe("widget-settings: site-wide switches", () => {
  beforeEach(() => {
    localStorage.clear();
    resetWidgetSettingsStore();
  });
  afterEach(() => setWidgetSettingsClientForTests(null));

  it("defaults to both widgets off before anything is read", () => {
    expect(getWidgetSettings()).toEqual({ bottomNavEnabled: false, liveChatEnabled: false });
    expect(DEFAULT_WIDGET_SETTINGS).toEqual({ bottomNavEnabled: false, liveChatEnabled: false });
  });

  it("a visitor's device with nothing stored reads the site value", async () => {
    useFake({ row: { id: "row-1", widget_settings: { bottomNavEnabled: true, liveChatEnabled: false } } });
    await loadWidgetSettings();
    expect(getWidgetSettings().bottomNavEnabled).toBe(true);
    // and remembers it for the next visit's first paint
    expect(JSON.parse(localStorage.getItem(WIDGET_SETTINGS_STORAGE_KEY)!)).toEqual({
      bottomNavEnabled: true,
      liveChatEnabled: false,
    });
  });

  it("the site value overrides an old device-only switch (regression: admin's browser only)", async () => {
    localStorage.setItem(WIDGET_SETTINGS_STORAGE_KEY, JSON.stringify({ bottomNavEnabled: true, liveChatEnabled: true }));
    resetWidgetSettingsStore();
    expect(getWidgetSettings().bottomNavEnabled).toBe(true); // cached first paint
    useFake({ row: { id: "row-1", widget_settings: null } });
    await loadWidgetSettings();
    expect(getWidgetSettings()).toEqual({ bottomNavEnabled: false, liveChatEnabled: false });
  });

  it("an admin save writes the site row, keeps the other switch as the site has it, and updates this device", async () => {
    const db = useFake({ row: { id: "row-1", widget_settings: { bottomNavEnabled: false, liveChatEnabled: true } } });
    // This device's stale cache says chat is off; the site says on.
    localStorage.setItem(WIDGET_SETTINGS_STORAGE_KEY, JSON.stringify({ bottomNavEnabled: false, liveChatEnabled: false }));
    resetWidgetSettingsStore();
    const result = await saveWidgetSettings({ bottomNavEnabled: true });
    expect(result.ok).toBe(true);
    expect(db.updates).toEqual([{ bottomNavEnabled: true, liveChatEnabled: true }]);
    expect(getWidgetSettings()).toEqual({ bottomNavEnabled: true, liveChatEnabled: true });
  });

  it("a non-admin save is refused by RLS and nothing changes on screen", async () => {
    const db = useFake({ isAdmin: false });
    const result = await saveWidgetSettings({ bottomNavEnabled: true });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("only an admin");
    expect(db.updates).toEqual([]);
    expect(getWidgetSettings().bottomNavEnabled).toBe(false);
  });

  it("names a database without the migration and keeps the cached value", async () => {
    localStorage.setItem(WIDGET_SETTINGS_STORAGE_KEY, JSON.stringify({ bottomNavEnabled: true }));
    resetWidgetSettingsStore();
    useFake({ columnMissing: true });
    await loadWidgetSettings();
    expect(getWidgetSettings().bottomNavEnabled).toBe(true);
    const result = await saveWidgetSettings({ bottomNavEnabled: false });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.columnMissing).toBe(true);
      expect(result.error).toContain("Apply the latest migrations");
    }
    expect(getWidgetSettings().bottomNavEnabled).toBe(true);
  });

  it("an outage keeps the last value this device read", async () => {
    localStorage.setItem(WIDGET_SETTINGS_STORAGE_KEY, JSON.stringify({ bottomNavEnabled: true }));
    resetWidgetSettingsStore();
    useFake({ readFails: true });
    await loadWidgetSettings();
    expect(getWidgetSettings().bottomNavEnabled).toBe(true);
  });

  it("a save that lands while the first read is in flight is not overwritten by that older read", async () => {
    let releaseRead!: () => void;
    const fake = createFakeSiteSettings({ row: { id: "row-1", widget_settings: { bottomNavEnabled: false } } });
    let first = true;
    setWidgetSettingsClientForTests(async () => {
      if (first) {
        first = false;
        await new Promise<void>((r) => (releaseRead = r));
      }
      return fake.client as never;
    });
    const loading = loadWidgetSettings();
    await saveWidgetSettings({ bottomNavEnabled: true });
    releaseRead();
    await loading;
    expect(getWidgetSettings().bottomNavEnabled).toBe(true);
  });

  it("reads damaged values as off", () => {
    expect(normalizeWidgetSettings(null)).toEqual(DEFAULT_WIDGET_SETTINGS);
    expect(normalizeWidgetSettings([true])).toEqual(DEFAULT_WIDGET_SETTINGS);
    expect(normalizeWidgetSettings({ bottomNavEnabled: "yes" })).toEqual(DEFAULT_WIDGET_SETTINGS);
    localStorage.setItem(WIDGET_SETTINGS_STORAGE_KEY, "invalid-json{");
    resetWidgetSettingsStore();
    expect(getWidgetSettings()).toEqual(DEFAULT_WIDGET_SETTINGS);
  });
});
