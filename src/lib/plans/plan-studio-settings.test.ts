/**
 * Plan Studio settings: what an admin saves, and what a visitor's studio reads.
 *
 * The gates that matter: a missing or damaged row still gives a usable board,
 * a height outside the drawable range is clamped rather than accepted, a save
 * only reports success once the database returned the row, and an admin's save
 * reaches every visitor instead of the admin's own browser.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";

import { createFakeSiteSettings } from "@/lib/__tests__/fake-site-settings-client";
import { BOARD_HEIGHTS, boardHeightClass, boardHeightStyle } from "./board-view";
import {
  BOARD_HEIGHT_LIMITS,
  DEFAULT_PLAN_STUDIO_SETTINGS,
  PLAN_STUDIO_SETTINGS_STORAGE_KEY,
  getPlanStudioSettings,
  loadPlanStudioSettings,
  normalizePlanStudioSettings,
  resetPlanStudioSettingsStore,
  savePlanStudioSettings,
  setPlanStudioSettingsClientForTests,
} from "./plan-studio-settings";

function useFake(
  init: Parameters<typeof createFakeSiteSettings>[0] = {},
) {
  const fake = createFakeSiteSettings(init, {
    column: "plan_studio_settings",
  });
  setPlanStudioSettingsClientForTests(async () => fake.client as never);
  return fake.db;
}

const PHONE: { width: number; height: number } = { width: 390, height: 844 };
const DESKTOP: { width: number; height: number } = { width: 1440, height: 900 };

describe("plan studio settings: defaults and normalisation", () => {
  beforeEach(() => {
    localStorage.clear();
    resetPlanStudioSettingsStore();
  });
  afterEach(() => setPlanStudioSettingsClientForTests(null));

  it("ships the board the studio draws today", () => {
    expect(DEFAULT_PLAN_STUDIO_SETTINGS).toEqual({
      boardHeights: BOARD_HEIGHTS,
      defaultBoardSize: "standard",
      autosaveEnabled: true,
      tutorialEnabled: true,
    });
    expect(getPlanStudioSettings()).toEqual(DEFAULT_PLAN_STUDIO_SETTINGS);
  });

  it("turns NULL and junk into the defaults", () => {
    expect(normalizePlanStudioSettings(null)).toEqual(
      DEFAULT_PLAN_STUDIO_SETTINGS,
    );
    expect(normalizePlanStudioSettings("nope")).toEqual(
      DEFAULT_PLAN_STUDIO_SETTINGS,
    );
    expect(normalizePlanStudioSettings([1, 2, 3])).toEqual(
      DEFAULT_PLAN_STUDIO_SETTINGS,
    );
    expect(
      normalizePlanStudioSettings({
        boardHeights: "tall",
        defaultBoardSize: "enormous",
        autosaveEnabled: "yes",
        tutorialEnabled: 1,
      }),
    ).toEqual(DEFAULT_PLAN_STUDIO_SETTINGS);
  });

  it("keeps the fields a partial row does set", () => {
    const settings = normalizePlanStudioSettings({
      defaultBoardSize: "tall",
      autosaveEnabled: false,
      boardHeights: { compact: { phone: 260 } },
    });
    expect(settings.defaultBoardSize).toBe("tall");
    expect(settings.autosaveEnabled).toBe(false);
    expect(settings.tutorialEnabled).toBe(true);
    expect(settings.boardHeights.compact.phone).toBe(260);
    // The desktop height of that size, and every other size, stay shipped.
    expect(settings.boardHeights.compact.desktop).toBe(380);
    expect(settings.boardHeights.tall).toEqual(BOARD_HEIGHTS.tall);
  });

  it("clamps a height to a board that can still be drawn on", () => {
    const settings = normalizePlanStudioSettings({
      boardHeights: {
        compact: { phone: 20, desktop: 9000 },
        standard: { phone: "300", desktop: 640.4 },
        tall: { phone: null, desktop: -50 },
      },
    });
    expect(settings.boardHeights.compact.phone).toBe(
      BOARD_HEIGHT_LIMITS.phone.min,
    );
    expect(settings.boardHeights.compact.desktop).toBe(
      BOARD_HEIGHT_LIMITS.desktop.max,
    );
    // A numeric string (a text field posting a number) is read, and rounded.
    expect(settings.boardHeights.standard.phone).toBe(300);
    expect(settings.boardHeights.standard.desktop).toBe(640);
    // Unusable values fall back to the shipped height for that size.
    expect(settings.boardHeights.tall.phone).toBe(BOARD_HEIGHTS.tall.phone);
    expect(settings.boardHeights.tall.desktop).toBe(
      BOARD_HEIGHT_LIMITS.desktop.min,
    );
  });

  it("the saved heights are what the board is drawn at", () => {
    const settings = normalizePlanStudioSettings({
      boardHeights: {
        compact: { phone: 200, desktop: 300 },
        standard: { phone: 340, desktop: 480 },
        tall: { phone: 500, desktop: 800 },
      },
    });
    // Custom heights are an inline style; a runtime-built class would not exist.
    expect(boardHeightClass("standard", PHONE, settings.boardHeights)).toBe("");
    expect(boardHeightStyle("standard", PHONE, settings.boardHeights)?.height).toBe(
      "340px",
    );
    expect(boardHeightStyle("standard", DESKTOP, settings.boardHeights)).toEqual({
      height: "480px",
    });
    // A tall portrait phone still caps the desktop board at 600 px.
    expect(
      boardHeightStyle("tall", { width: 980, height: 1900 }, settings.boardHeights),
    ).toEqual({ height: "800px", maxHeight: "600px" });
  });

  it("a row reset to the shipped heights draws the shipped board", () => {
    const settings = normalizePlanStudioSettings({ boardHeights: BOARD_HEIGHTS });
    expect(boardHeightClass("standard", PHONE, settings.boardHeights)).toBe(
      boardHeightClass("standard", PHONE),
    );
    expect(boardHeightStyle("standard", PHONE, settings.boardHeights)).toBeUndefined();
  });
});

describe("plan studio settings: reading the site value", () => {
  beforeEach(() => {
    localStorage.clear();
    resetPlanStudioSettingsStore();
  });
  afterEach(() => setPlanStudioSettingsClientForTests(null));

  it("a visitor reads the site value and keeps it for the next first paint", async () => {
    useFake({
      row: {
        id: "row-1",
        plan_studio_settings: {
          boardHeights: { tall: { phone: 460, desktop: 760 } },
          defaultBoardSize: "compact",
          autosaveEnabled: false,
        },
      },
    });
    await loadPlanStudioSettings();
    const settings = getPlanStudioSettings();
    expect(settings.defaultBoardSize).toBe("compact");
    expect(settings.autosaveEnabled).toBe(false);
    expect(settings.boardHeights.tall).toEqual({ phone: 460, desktop: 760 });
    expect(
      JSON.parse(localStorage.getItem(PLAN_STUDIO_SETTINGS_STORAGE_KEY)!),
    ).toEqual(settings);
  });

  it("the site value overrides a stale device cache", async () => {
    localStorage.setItem(
      PLAN_STUDIO_SETTINGS_STORAGE_KEY,
      JSON.stringify({ defaultBoardSize: "tall" }),
    );
    resetPlanStudioSettingsStore();
    expect(getPlanStudioSettings().defaultBoardSize).toBe("tall"); // cached paint
    useFake({ row: { id: "row-1", plan_studio_settings: null } });
    await loadPlanStudioSettings();
    expect(getPlanStudioSettings()).toEqual(DEFAULT_PLAN_STUDIO_SETTINGS);
  });

  it("an unreadable row keeps the studio on its defaults instead of breaking", async () => {
    useFake({ readFails: true });
    await loadPlanStudioSettings();
    expect(getPlanStudioSettings()).toEqual(DEFAULT_PLAN_STUDIO_SETTINGS);
  });
});

describe("plan studio settings: saving for the whole site", () => {
  beforeEach(() => {
    localStorage.clear();
    resetPlanStudioSettingsStore();
  });
  afterEach(() => setPlanStudioSettingsClientForTests(null));

  it("writes the site row and adopts what the database confirmed", async () => {
    const db = useFake({
      row: {
        id: "row-1",
        plan_studio_settings: {
          boardHeights: BOARD_HEIGHTS,
          defaultBoardSize: "standard",
          autosaveEnabled: true,
          tutorialEnabled: true,
        },
      },
    });
    const result = await savePlanStudioSettings({ defaultBoardSize: "tall" });
    expect(result.ok).toBe(true);
    expect(db.updates).toHaveLength(1);
    expect(db.updates[0]).toMatchObject({
      defaultBoardSize: "tall",
      autosaveEnabled: true,
      tutorialEnabled: true,
      boardHeights: BOARD_HEIGHTS,
    });
    expect(getPlanStudioSettings().defaultBoardSize).toBe("tall");
  });

  it("merges a height change without losing the other sizes", async () => {
    const db = useFake({
      row: {
        id: "row-1",
        plan_studio_settings: {
          boardHeights: {
            compact: { phone: 200, desktop: 300 },
            standard: { phone: 320, desktop: 520 },
            tall: { phone: 420, desktop: 720 },
          },
          defaultBoardSize: "tall",
        },
      },
    });
    const result = await savePlanStudioSettings({
      boardHeights: {
        compact: { phone: 260, desktop: 300 },
        standard: { phone: 320, desktop: 520 },
        tall: { phone: 420, desktop: 720 },
      },
    });
    expect(result.ok).toBe(true);
    expect(db.updates[0]).toMatchObject({
      defaultBoardSize: "tall",
      boardHeights: {
        compact: { phone: 260, desktop: 300 },
        standard: { phone: 320, desktop: 520 },
        tall: { phone: 420, desktop: 720 },
      },
    });
  });

  it("clamps what it writes, so a typed 5000 never reaches the site", async () => {
    const db = useFake({ row: { id: "row-1", plan_studio_settings: null } });
    const result = await savePlanStudioSettings({
      boardHeights: {
        compact: { phone: 5000, desktop: 10 },
        standard: BOARD_HEIGHTS.standard,
        tall: BOARD_HEIGHTS.tall,
      },
    });
    expect(result.ok).toBe(true);
    expect(db.updates[0]).toMatchObject({
      boardHeights: {
        compact: {
          phone: BOARD_HEIGHT_LIMITS.phone.max,
          desktop: BOARD_HEIGHT_LIMITS.desktop.min,
        },
      },
    });
  });

  it("refuses to claim success when RLS matched no row", async () => {
    useFake({ isAdmin: false, row: { id: "row-1", plan_studio_settings: null } });
    const result = await savePlanStudioSettings({ autosaveEnabled: false });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/only an admin/i);
      expect(result.columnMissing).toBe(false);
    }
    expect(getPlanStudioSettings().autosaveEnabled).toBe(true);
  });

  it("says what to do when the migration has not been applied", async () => {
    useFake({ columnMissing: true });
    const result = await savePlanStudioSettings({ tutorialEnabled: false });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.columnMissing).toBe(true);
      expect(result.error).toMatch(/apply the latest migrations/i);
    }
  });

  it("reports a missing site row instead of silently dropping the change", async () => {
    useFake({ row: null });
    const result = await savePlanStudioSettings({ tutorialEnabled: false });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/no site settings row/i);
  });

  it("keeps the previous value when the write fails", async () => {
    useFake({ readFails: true });
    const result = await savePlanStudioSettings({ autosaveEnabled: false });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/could not read the site settings/i);
    expect(getPlanStudioSettings().autosaveEnabled).toBe(true);
  });
});
