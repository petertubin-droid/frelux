/**
 * Admin > Plan Studio, end to end against a fake site_settings row.
 *
 * The page is the subject, not the settings module: it has to show what the
 * site is really using, write the whole row to site_settings when saved, refuse
 * a height that cannot be drawn on before anything is sent, and say plainly when
 * the save did not happen (RLS, or a database without the migration).
 */
import { beforeEach, afterEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import AdminPlanStudio from "@/pages/admin/AdminPlanStudio";
import {
  BOARD_HEIGHTS,
  type BoardHeights,
} from "@/lib/plans/board-view";
import {
  BOARD_HEIGHT_LIMITS,
  DEFAULT_PLAN_STUDIO_SETTINGS,
  resetPlanStudioSettingsStore,
  setPlanStudioSettingsClientForTests,
  validateBoardHeights,
} from "@/lib/plans/plan-studio-settings";
import { createFakeSiteSettings } from "@/lib/__tests__/fake-site-settings-client";

function useFake(
  init: Parameters<typeof createFakeSiteSettings>[0] = {},
) {
  const fake = createFakeSiteSettings(init, {
    column: "plan_studio_settings",
  });
  setPlanStudioSettingsClientForTests(async () => fake.client as never);
  return fake.db;
}

const CUSTOM: BoardHeights = {
  compact: { phone: 210, desktop: 390 },
  standard: { phone: 340, desktop: 540 },
  tall: { phone: 480, desktop: 780 },
};

const ROW = {
  boardHeights: CUSTOM,
  defaultBoardSize: "tall" as const,
  autosaveEnabled: false,
  tutorialEnabled: true,
};

describe("Admin Plan Studio: reading the site row", () => {
  beforeEach(() => {
    localStorage.clear();
    resetPlanStudioSettingsStore();
  });
  afterEach(() => setPlanStudioSettingsClientForTests(null));

  it("shows the heights and switches the site is using", async () => {
    useFake({ row: { id: "row-1", plan_studio_settings: ROW } });
    render(<AdminPlanStudio />);
    const standardPhone = await screen.findByRole("spinbutton", {
      name: /standard board height on a phone, in pixels/i,
    });
    expect((standardPhone as HTMLInputElement).value).toBe("340");
    expect(
      (
        screen.getByRole("spinbutton", {
          name: /tall board height on a laptop and desktop, in pixels/i,
        }) as HTMLInputElement
      ).value,
    ).toBe("780");
    expect(
      (screen.getByTestId("default-board-size") as HTMLSelectElement).value,
    ).toBe("tall");
    expect(
      screen.getByRole("switch", { name: /autosave drafts/i }).getAttribute(
        "aria-checked",
      ),
    ).toBe("false");
  });

  it("shows the shipped board when the row says nothing", async () => {
    useFake({ row: { id: "row-1", plan_studio_settings: null } });
    render(<AdminPlanStudio />);
    const compactPhone = await screen.findByRole("spinbutton", {
      name: /compact board height on a phone, in pixels/i,
    });
    expect((compactPhone as HTMLInputElement).value).toBe(
      String(BOARD_HEIGHTS.compact.phone),
    );
  });
});

describe("Admin Plan Studio: saving for every visitor", () => {
  beforeEach(() => {
    localStorage.clear();
    resetPlanStudioSettingsStore();
  });
  afterEach(() => setPlanStudioSettingsClientForTests(null));

  it("writes the whole row to site_settings and confirms it", async () => {
    const db = useFake({ row: { id: "row-1", plan_studio_settings: ROW } });
    render(<AdminPlanStudio />);
    const field = await screen.findByRole("spinbutton", {
      name: /standard board height on a phone, in pixels/i,
    });
    fireEvent.change(field, { target: { value: "360" } });
    fireEvent.click(screen.getByRole("switch", { name: /autosave drafts/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /save plan studio settings/i }),
    );

    await waitFor(() => expect(db.updates).toHaveLength(1));
    expect(db.updates[0]).toEqual({
      boardHeights: {
        compact: CUSTOM.compact,
        standard: { phone: 360, desktop: 540 },
        tall: CUSTOM.tall,
      },
      defaultBoardSize: "tall",
      autosaveEnabled: true,
      tutorialEnabled: true,
    });
    expect(await screen.findByTestId("plan-studio-saved")).toBeDefined();
  });

  it("saves the default board size the admin picks", async () => {
    const db = useFake({ row: { id: "row-1", plan_studio_settings: ROW } });
    render(<AdminPlanStudio />);
    const select = await screen.findByTestId("default-board-size");
    fireEvent.change(select, { target: { value: "compact" } });
    fireEvent.click(
      screen.getByRole("button", { name: /save plan studio settings/i }),
    );
    await waitFor(() => expect(db.updates).toHaveLength(1));
    expect(db.updates[0]).toMatchObject({ defaultBoardSize: "compact" });
  });

  it("refuses a height that cannot be drawn on and sends nothing", async () => {
    const db = useFake({ row: { id: "row-1", plan_studio_settings: ROW } });
    render(<AdminPlanStudio />);
    const field = await screen.findByRole("spinbutton", {
      name: /compact board height on a phone, in pixels/i,
    });
    fireEvent.change(field, { target: { value: "5000" } });
    fireEvent.click(
      screen.getByRole("button", { name: /save plan studio settings/i }),
    );
    const error = await screen.findByTestId("plan-studio-save-error");
    expect(error.textContent).toContain(
      `${BOARD_HEIGHT_LIMITS.phone.min} and ${BOARD_HEIGHT_LIMITS.phone.max}`,
    );
    expect(db.updates).toHaveLength(0);
  });

  it("says so when the database refused the write", async () => {
    const db = useFake({
      isAdmin: false,
      row: { id: "row-1", plan_studio_settings: ROW },
    });
    render(<AdminPlanStudio />);
    await screen.findByRole("spinbutton", {
      name: /compact board height on a phone, in pixels/i,
    });
    fireEvent.click(
      screen.getByRole("button", { name: /save plan studio settings/i }),
    );
    const error = await screen.findByTestId("plan-studio-save-error");
    expect(error.textContent).toMatch(/only an admin/i);
    expect(db.updates).toHaveLength(0);
  });

  it("warns and blocks saving when the migration has not been applied", async () => {
    useFake({ columnMissing: true });
    render(<AdminPlanStudio />);
    expect(
      await screen.findByTestId("plan-studio-column-missing"),
    ).toBeDefined();
    expect(
      screen
        .getByRole("button", { name: /save plan studio settings/i })
        .hasAttribute("disabled"),
    ).toBe(true);
  });

  it("reset fills the shipped board without writing anything", async () => {
    const db = useFake({ row: { id: "row-1", plan_studio_settings: ROW } });
    render(<AdminPlanStudio />);
    await screen.findByRole("spinbutton", {
      name: /compact board height on a phone, in pixels/i,
    });
    fireEvent.click(
      screen.getByRole("button", { name: /reset to shipped defaults/i }),
    );
    expect(
      (
        screen.getByRole("spinbutton", {
          name: /compact board height on a phone, in pixels/i,
        }) as HTMLInputElement
      ).value,
    ).toBe(String(DEFAULT_PLAN_STUDIO_SETTINGS.boardHeights.compact.phone));
    expect(db.updates).toHaveLength(0);
  });
});

describe("validateBoardHeights", () => {
  it("accepts the shipped board", () => {
    expect(validateBoardHeights(BOARD_HEIGHTS)).toBeNull();
  });

  it("names the size and screen it refuses", () => {
    expect(
      validateBoardHeights({
        ...BOARD_HEIGHTS,
        tall: { phone: 100, desktop: 780 },
      }),
    ).toMatch(/tall board on a phone/i);
  });

  it("refuses a height that is not a number", () => {
    expect(
      validateBoardHeights({
        ...BOARD_HEIGHTS,
        compact: { phone: Number.NaN, desktop: 380 },
      }),
    ).toMatch(/compact board on a phone/i);
  });
});

describe("Admin Plan Studio: what the page says and when", () => {
  beforeEach(() => {
    localStorage.clear();
    resetPlanStudioSettingsStore();
  });
  afterEach(() => setPlanStudioSettingsClientForTests(null));

  it("never shows the shipped numbers before the site's own values arrive", async () => {
    useFake({ row: { id: "row-1", plan_studio_settings: ROW } });
    const seen: string[] = [];
    const observer = new MutationObserver(() => {
      const input = document.querySelector<HTMLInputElement>(
        'input[aria-label*="Standard board height on a phone" i]',
      );
      if (input) seen.push(input.value);
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    render(<AdminPlanStudio />);
    await screen.findByRole("spinbutton", {
      name: /standard board height on a phone, in pixels/i,
    });
    observer.disconnect();
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((value) => value === "340")).toBe(true);
  });

  it("states the 600 px cap the studio really applies", async () => {
    useFake({ row: { id: "row-1", plan_studio_settings: ROW } });
    render(<AdminPlanStudio />);
    await screen.findByRole("spinbutton", {
      name: /standard board height on a phone, in pixels/i,
    });
    expect(screen.getByText(/caps the laptop board at 600 px/)).toBeDefined();
    expect(screen.queryByText(/at 520 px/)).toBeNull();
  });

  it("refuses a Compact board taller than Standard and sends nothing", async () => {
    const db = useFake({ row: { id: "row-1", plan_studio_settings: ROW } });
    render(<AdminPlanStudio />);
    const field = await screen.findByRole("spinbutton", {
      name: /compact board height on a laptop and desktop, in pixels/i,
    });
    fireEvent.change(field, { target: { value: "600" } });
    fireEvent.click(
      screen.getByRole("button", { name: /save plan studio settings/i }),
    );
    const error = await screen.findByTestId("plan-studio-save-error");
    expect(error.textContent).toMatch(/laptop or desktop/);
    expect(error.textContent).toMatch(/Compact board \(600 px\).*Standard board \(540 px\)/);
    expect(db.updates).toHaveLength(0);
  });

  it("reset then save writes the shipped heights", async () => {
    const db = useFake({ row: { id: "row-1", plan_studio_settings: ROW } });
    render(<AdminPlanStudio />);
    await screen.findByRole("spinbutton", {
      name: /compact board height on a phone, in pixels/i,
    });
    fireEvent.click(
      screen.getByRole("button", { name: /reset to shipped defaults/i }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /save plan studio settings/i }),
    );
    await waitFor(() => expect(db.updates).toHaveLength(1));
    expect(
      (db.updates[0] as { boardHeights: BoardHeights }).boardHeights,
    ).toEqual(BOARD_HEIGHTS);
  });
});

describe("validateBoardHeights: sizes in order", () => {
  it("refuses Standard taller than Tall on a phone, naming both", () => {
    expect(
      validateBoardHeights({
        ...BOARD_HEIGHTS,
        standard: { phone: 500, desktop: 520 },
      }),
    ).toMatch(/On a phone, the Standard board \(500 px\) must not be taller than the Tall board \(480 px\)/);
  });

  it("accepts equal neighbouring sizes", () => {
    expect(
      validateBoardHeights({
        ...BOARD_HEIGHTS,
        compact: { phone: 370, desktop: 520 },
      }),
    ).toBeNull();
  });
});
