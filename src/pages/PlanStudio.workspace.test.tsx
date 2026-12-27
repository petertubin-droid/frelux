/**
 * The redesigned Plan Studio window and its landscape workspace (2026-12-21).
 *
 * Behaviour, not looks: the window has a title bar with the plan's name and
 * file actions, a tool palette, the board and a grouped drawer; the workspace
 * takes the screen with all of them; the drawer's groups collapse without
 * losing anything, and open themselves when the board or the tutorial needs
 * them.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";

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

const setViewport = (width: number, height: number) => {
  Object.defineProperty(window, "innerWidth", {
    value: width,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(window, "innerHeight", {
    value: height,
    configurable: true,
    writable: true,
  });
};

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const studioWindow = () =>
  document.querySelector("[data-studio-window]") as HTMLElement;
const group = (id: string) =>
  document.querySelector(`[data-inspector-group="${id}"]`) as HTMLElement;
const groupBody = (id: string) =>
  document.getElementById(`inspector-${id}`) as HTMLElement;

beforeEach(() => {
  window.localStorage.clear();
  setViewport(1440, 900);
  document.body.style.overflow = "";
  document.documentElement.style.overflow = "";
});

describe("Plan Studio window", () => {
  it("draws a title bar, a tool palette, the board and a grouped inspector", () => {
    renderStudio();
    const win = studioWindow();
    expect(win).not.toBeNull();
    expect(
      within(win).getByRole("textbox", { name: "Plan name" }),
    ).toBeTruthy();
    expect(
      within(win).getByRole("toolbar", { name: "Plan Studio actions" }),
    ).toBeTruthy();
    const palette = within(win).getByRole("navigation", {
      name: "Drafting tools",
    });
    expect(
      within(palette).getByRole("button", { name: /^Add room$/ }),
    ).toBeTruthy();
    expect(
      within(palette).getByRole("group", { name: "Outdoor spaces" }),
    ).toBeTruthy();
    expect(
      within(win).getByRole("region", { name: "Drafting board" }),
    ).toBeTruthy();
    const inspector = within(win).getByRole("complementary", {
      name: "Inspector",
    });
    for (const id of ["walls", "plot", "rooms", "checks", "library"]) {
      expect(
        inspector.querySelector(`[data-inspector-group="${id}"]`),
      ).not.toBeNull();
    }
    expect(document.querySelectorAll("[data-board-ruler]").length).toBe(2);
  });

  it("renames the plan from the title bar", () => {
    renderStudio();
    const name = screen.getByRole("textbox", { name: "Plan name" });
    fireEvent.change(name, { target: { value: "Duplex A" } });
    expect((name as HTMLInputElement).value).toBe("Duplex A");
  });

  it("keeps the tutorial's targets in the new window", () => {
    renderStudio();
    for (const target of [
      "toolbar",
      "add-room",
      "handoff",
      "board",
      "plot",
      "checks",
    ]) {
      expect(
        document.querySelector(`[data-tutorial="${target}"]`),
      ).not.toBeNull();
    }
  });
});

describe("inspector groups", () => {
  it("collapse and expand one at a time, hiding but keeping their content", () => {
    renderStudio();
    const plot = within(group("plot")).getByRole("button", {
      name: /Plot & setbacks/,
    });
    expect(plot.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(plot);
    expect(plot.getAttribute("aria-expanded")).toBe("false");
    expect(groupBody("plot").hidden).toBe(true);
    // Hidden, not unmounted: the section's controls are still there.
    expect(groupBody("plot").querySelector("select")).not.toBeNull();
    expect(groupBody("walls").hidden).toBe(false);
    fireEvent.click(plot);
    expect(groupBody("plot").hidden).toBe(false);
  });

  it("collapse all and expand all", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: "Collapse all" }));
    for (const id of ["walls", "plot", "rooms", "checks", "library"]) {
      expect(groupBody(id).hidden).toBe(true);
    }
    fireEvent.click(screen.getByRole("button", { name: "Expand all" }));
    for (const id of ["walls", "plot", "rooms", "checks", "library"]) {
      expect(groupBody(id).hidden).toBe(false);
    }
  });

  // Regression guard: a collapsed drawer must never hide the panel for the
  // room the visitor just added or chose.
  it("opens Rooms & openings when a room is chosen", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: "Collapse all" }));
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    expect(groupBody("rooms").hidden).toBe(false);
  });

  it("opens every group while the tutorial runs", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: "Collapse all" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "Tutorial: open the step-by-step guide",
      }),
    );
    for (const id of ["walls", "plot", "rooms", "checks", "library"]) {
      expect(groupBody(id).hidden).toBe(false);
    }
  });
});

describe("landscape workspace", () => {
  const open = () =>
    fireEvent.click(screen.getByRole("button", { name: /CAD workspace/ }));

  it("takes the screen with the palette, board and drawer side by side", () => {
    renderStudio();
    open();
    const win = studioWindow();
    expect(win.dataset.workspace).toBe("true");
    expect(win.dataset.workspaceLayout).toBe("columns");
    expect(win.getAttribute("role")).toBe("dialog");
    expect(win.className).toContain("fixed inset-0");
    const body = win.querySelector("[data-studio-body]") as HTMLElement;
    expect(body.style.gridTemplateColumns).toBe("200px minmax(0, 1fr) 360px");
    expect(document.body.style.overflow).toBe("hidden");
    // Every drawer group is in the workspace, beside the board.
    for (const id of ["walls", "plot", "rooms", "checks", "library"]) {
      expect(
        win.querySelector(`[data-inspector-group="${id}"]`),
      ).not.toBeNull();
    }
    const board = win.querySelector('[data-tutorial="board"]') as HTMLElement;
    expect(board.className).toContain("--studio-board-h");
  });

  it("leaves from its button and from Escape", () => {
    renderStudio();
    open();
    fireEvent.click(screen.getByRole("button", { name: /Leave workspace/ }));
    expect(studioWindow().dataset.workspace).toBeUndefined();
    expect(document.body.style.overflow).toBe("");
    open();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(studioWindow().dataset.workspace).toBeUndefined();
  });

  it("stacks the board over the drawer on an upright phone", () => {
    setViewport(390, 844);
    renderStudio();
    open();
    const win = studioWindow();
    expect(win.dataset.workspaceLayout).toBe("stacked");
    const body = win.querySelector("[data-studio-body]") as HTMLElement;
    expect(body.style.gridTemplateRows).toBe(
      "auto fit-content(58%) minmax(0, 1fr)",
    );
  });

  it("keeps editing working inside the workspace", () => {
    renderStudio();
    open();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    expect(
      document.querySelectorAll("[data-room-id]").length,
    ).toBeGreaterThanOrEqual(2);
    fireEvent.click(screen.getByRole("button", { name: /^Undo$/ }));
    expect(studioWindow().dataset.workspace).toBe("true");
  });
});

describe("CAD workspace (2026-12-26)", () => {
  const open = () =>
    fireEvent.click(screen.getByRole("button", { name: /CAD workspace/ }));
  const saveState = () =>
    screen.getByTestId("studio-save-state").getAttribute("data-save-state");

  it("titles the window with the brand, the plan name and its save state", () => {
    renderStudio();
    open();
    const bar = studioWindow().querySelector(
      "[data-studio-titlebar]",
    ) as HTMLElement;
    expect(bar.querySelector("[data-studio-brand]")?.textContent).toContain(
      "Plan Studio",
    );
    expect(within(bar).getByLabelText("Plan name")).toBeInTheDocument();
    expect(within(bar).getByTestId("studio-save-state")).toHaveTextContent(
      "Not saved yet",
    );
    // One row: the title bar never wraps its tools under the name.
    expect(bar.className).toContain("flex-nowrap");
  });

  it("says Saved after a save and Unsaved changes after the next edit", async () => {
    renderStudio();
    open();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    expect(saveState()).toBe("new");
    fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));
    await screen.findByText("Saved");
    expect(saveState()).toBe("saved");
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    await screen.findByText("Unsaved changes");
    // Undo back to the saved plan reads as saved again.
    fireEvent.click(screen.getByRole("button", { name: /^Undo$/ }));
    await screen.findByText("Saved");
  });

  it("hides and shows the inspector, giving the canvas its column", () => {
    renderStudio();
    open();
    const body = studioWindow().querySelector(
      "[data-studio-body]",
    ) as HTMLElement;
    const inspector = studioWindow().querySelector(
      "[data-studio-inspector]",
    ) as HTMLElement;
    const toggle = screen.getByRole("button", { name: /^Inspector$/ });
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(toggle).toHaveAttribute("aria-controls", "studio-inspector");
    fireEvent.click(toggle);
    expect(inspector.hidden).toBe(true);
    expect(body.style.gridTemplateColumns).toBe("200px minmax(0, 1fr)");
    fireEvent.click(toggle);
    expect(inspector.hidden).toBe(false);
    expect(body.style.gridTemplateColumns).toBe("200px minmax(0, 1fr) 360px");
  });

  it("opens a rotated phone on the canvas, with the inspector a tap away", () => {
    setViewport(844, 390);
    renderStudio();
    open();
    const win = studioWindow();
    const body = win.querySelector("[data-studio-body]") as HTMLElement;
    expect(body.style.gridTemplateColumns).toBe("56px minmax(0, 1fr)");
    expect(
      (win.querySelector("[data-studio-inspector]") as HTMLElement).hidden,
    ).toBe(true);
    expect(win.querySelector("[data-canvas-first]")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Inspector$/ }));
    expect(
      (win.querySelector("[data-studio-inspector]") as HTMLElement).hidden,
    ).toBe(false);
    // Every drawer group is still there to edit.
    for (const id of ["walls", "plot", "rooms", "checks", "library"]) {
      expect(
        win.querySelector(`[data-inspector-group="${id}"]`),
      ).not.toBeNull();
    }
  });

  it("draws the board on the light CAD sheet inside the dark studio chrome", () => {
    renderStudio();
    const win = document.querySelector("[data-studio-window]") as HTMLElement;
    expect(win.dataset.studioTheme).toBe("dark");
    const sheet = document.querySelector(".plan-studio-sheet") as HTMLElement;
    expect(sheet.classList.contains("dark")).toBe(false);
    expect(sheet.dataset.sheetTheme).toBe("cad-light");
  });
});
