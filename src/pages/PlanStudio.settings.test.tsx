/**
 * Plan Studio obeys the settings an admin saved (Admin > Plan Studio).
 *
 * Each test drives the page with a saved row and checks the thing the setting
 * is for: the board is drawn at that height, the studio opens at that size, a
 * visitor's own size still wins, autosave is really off (no draft is written),
 * and the tour is not offered. The settings module itself is tested in
 * src/lib/plans/plan-studio-settings.test.ts; here the page is the subject.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import {
  BOARD_SIZE_KEY,
} from "@/components/plans/studio/studio-helpers";
import { AUTOSAVE_STORAGE_KEY } from "@/lib/plans/studio-autosave";
import { writeAutosaveDraft } from "@/lib/plans/studio-autosave";
import { emptyPreset } from "@/lib/plans/preset-document";
import { BOARD_HEIGHTS } from "@/lib/plans/board-view";

/** What the settings hook answers, set per test. */
const studioState: Record<string, unknown> = {};

vi.mock("@/lib/plans/plan-studio-settings", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/plans/plan-studio-settings")>();
  return {
    ...actual,
    usePlanStudioSettings: () => studioState,
  };
});

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: { marketCode: "NG", currencyCode: "NGN" },
    marketCode: "NG",
  }),
  useSeoOfferCurrency: () => "NGN",
  useProjectLocationCurrency: () => ({
    projectCurrencyCode: "NGN",
    projectCurrencySymbol: "₦",
  }),
}));

function setSettings(overrides: Record<string, unknown> = {}) {
  Object.keys(studioState).forEach((key) => delete studioState[key]);
  Object.assign(studioState, {
    boardHeights: BOARD_HEIGHTS,
    defaultBoardSize: "standard",
    autosaveEnabled: true,
    tutorialEnabled: true,
    // The heights below came from a saved row, so the studio draws them.
    siteBoardHeights: true,
    loaded: true,
    saving: false,
    saveError: null,
    columnMissing: false,
    source: "site",
    updatePlanStudioSettings: vi.fn(),
    ...overrides,
  });
}

async function renderStudio() {
  const { default: PlanStudio } = await import("./PlanStudio");
  return render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <PlanStudio />
    </MemoryRouter>,
  );
}

const board = () =>
  document.querySelector('[data-tutorial="board"]') as HTMLElement | null;

describe("Plan Studio reads the admin settings", () => {
  beforeEach(() => {
    window.localStorage.clear();
    setSettings();
  });

  it("draws the board at the height the admin saved", async () => {
    setSettings({
      boardHeights: {
        compact: { phone: 200, desktop: 300 },
        standard: { phone: 340, desktop: 540 },
        tall: { phone: 500, desktop: 800 },
      },
    });
    await renderStudio();
    // The test viewport is 1024 wide, so this is the desktop board. The
    // height is an inline style: a class built from 540 would not exist.
    expect(board()?.style.height).toBe("540px");
    expect(board()?.className).not.toMatch(/(^|\s)h-\[/);
  });

  it("keeps the shipped board when the site never saved a height", async () => {
    // The shipped class list has the viewport-relative caps (38/48/60svh); the
    // configured one is exact pixels. A site that never touched the setting must
    // still get the shipped list, byte for byte.
    setSettings({ siteBoardHeights: false });
    await renderStudio();
    expect(board()?.className).toContain("h-[520px]");
    expect(board()?.className).not.toContain("max-h-[520px]");
    expect(board()?.style.height).toBe("");
  });

  it("opens at the board size the admin set", async () => {
    setSettings({ defaultBoardSize: "tall" });
    await renderStudio();
    await waitFor(() => expect(board()?.dataset.boardSize).toBe("tall"));
  });

  it("keeps the size a visitor already chose on this device", async () => {
    window.localStorage.setItem(BOARD_SIZE_KEY, "compact");
    setSettings({ defaultBoardSize: "tall" });
    await renderStudio();
    // Give the settings effect its turn, then confirm it did not override.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(board()?.dataset.boardSize).toBe("compact");
  });

  it("writes no draft when the site switched autosave off", async () => {
    setSettings({ autosaveEnabled: false });
    await renderStudio();
    expect(screen.getByTestId("autosave-off")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(window.localStorage.getItem(AUTOSAVE_STORAGE_KEY)).toBeNull();
  });

  it("still autosaves when the site leaves it on", async () => {
    await renderStudio();
    expect(screen.queryByTestId("autosave-off")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    await waitFor(
      () =>
        expect(
          window.localStorage.getItem(AUTOSAVE_STORAGE_KEY),
        ).not.toBeNull(),
      { timeout: 3000 },
    );
  });

  it("does not offer the guided tour when the site switched it off", async () => {
    setSettings({ tutorialEnabled: false });
    await renderStudio();
    await waitFor(() =>
      expect(screen.queryByText(/New to Plan Studio\?/)).toBeNull(),
    );
  });

  it("offers the guided tour when the site leaves it on", async () => {
    await renderStudio();
    expect(screen.getByText(/New to Plan Studio\?/)).toBeDefined();
  });

  it("draws a saved height that equals the shipped one as the shipped board", async () => {
    setSettings({ boardHeights: { ...BOARD_HEIGHTS } });
    await renderStudio();
    expect(board()?.className).toContain("h-[520px]");
    expect(board()?.style.height).toBe("");
  });

  const writeOldDraft = () =>
    writeAutosaveDraft({ ...emptyPreset(), name: "Old draft" }, 0);

  it("brings back the last draft when autosave is on", async () => {
    writeOldDraft();
    await renderStudio();
    await waitFor(() =>
      expect(screen.getAllByText(/Restored your last drawing/).length).toBeGreaterThan(0),
    );
  });

  it("does not bring back an old draft when the site switched autosave off", async () => {
    writeOldDraft();
    setSettings({ autosaveEnabled: false });
    await renderStudio();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.queryByText(/Restored your last drawing/)).toBeNull();
  });

  it("uses this device's cached autosave switch without waiting for the network", async () => {
    // The site read has not finished (loaded: false), but the cached value
    // says autosave is off: the old draft is not brought back.
    writeOldDraft();
    setSettings({ loaded: false, source: "cache", autosaveEnabled: false });
    await renderStudio();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.queryByText(/Restored your last drawing/)).toBeNull();
  });
});
