/**
 * Plan Studio, as a first-time visitor meets it (UI/UX audit, 2026-12-25).
 *
 * - An empty board says how to begin, with three ways in, and shows no
 *   "0 m" dimension lines.
 * - An empty plan is a first step in the Checks panel, not a red error.
 * - A note about the last action can be dismissed and goes by itself.
 * - The window lays out by its own width, so the board stays the largest pane.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio, { STATUS_NOTE_MS } from "../PlanStudio";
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

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const startCard = () => screen.queryByRole("region", { name: "Start drawing" });
const checks = () =>
  document.querySelector('[data-tutorial="checks"]') as HTMLElement;

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the empty board", () => {
  it("invites the first room instead of showing a blank grid with zero dimensions", () => {
    renderStudio();
    const card = startCard();
    expect(card).not.toBeNull();
    expect(within(card!).getByText("Start your plan")).toBeDefined();
    expect(document.body.textContent).not.toMatch(/0\.00 m² floor/);
  });

  it("adds a room from the card, and the card makes way for the drawing", () => {
    renderStudio();
    fireEvent.click(
      screen.getByRole("button", { name: "Add your first room" }),
    );
    expect(startCard()).toBeNull();
    expect(screen.getByText(/m² floor ·/).textContent).toContain(
      "10.80 m² floor",
    );
  });

  it("takes the visitor to the published-plan picker, opened and focused", () => {
    const frames = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb) => {
        cb(0);
        return 0;
      });
    renderStudio();
    fireEvent.click(
      screen.getByRole("button", { name: "Use a published plan" }),
    );
    const picker = document.querySelector(
      '[data-tutorial="start-from"] select',
    );
    expect(picker).not.toBeNull();
    expect(document.activeElement).toBe(picker);
    frames.mockRestore();
  });

  it("starts the guided tour from the card", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: "Guided tour" }));
    expect(screen.getByRole("dialog")).toBeDefined();
  });

  it("adds a floor with nothing chosen, so Delete cannot reach the floor below", () => {
    renderStudio();
    fireEvent.click(
      screen.getByRole("button", { name: "Add your first room" }),
    );
    expect(screen.getByRole("button", { name: /Delete room/ })).toBeDefined();
    // A new floor starts as a copy of the one below. The room chosen on
    // floor 1 used to stay chosen, and Delete removed it from the hidden floor.
    fireEvent.click(screen.getByRole("button", { name: /^Add floor/ }));
    expect(screen.queryByRole("button", { name: /Delete room/ })).toBeNull();
    expect(screen.getByRole("tab", { name: /Floor 1/ }).textContent).toContain(
      "1 room",
    );
    expect(screen.getByRole("tab", { name: /Floor 2/ }).textContent).toContain(
      "1 room",
    );
  });
});

describe("the Checks panel", () => {
  it("shows an empty plan as the first step, not as an error", () => {
    renderStudio();
    const panel = checks();
    expect(panel.textContent).toContain(
      "The plan has no rooms yet. Add one to start drawing.",
    );
    expect(panel.textContent).not.toContain("Error:");
    expect(panel.querySelector('[data-check-level="error"]')).toBeNull();
    expect(panel.textContent).toContain(
      "The checks run as soon as the first room is on the board.",
    );
  });

  it("gives a summary once there is a drawing to check", () => {
    renderStudio();
    fireEvent.click(
      screen.getByRole("button", { name: "Add your first room" }),
    );
    const summary = within(checks()).getByTestId("checks-summary");
    expect(summary.textContent).toMatch(/All clear|to review|to fix/);
    expect(checks().textContent).not.toContain("The checks run as soon as");
  });
});

describe("the note about the last action", () => {
  it("can be dismissed", () => {
    renderStudio();
    fireEvent.click(
      screen.getByRole("button", { name: "Add your first room" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Add a bedroom" }));
    expect(screen.getByText(/Bedroom added/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss this note" }));
    expect(screen.queryByText(/Bedroom added/)).toBeNull();
  });

  it("goes by itself after a few seconds", () => {
    vi.useFakeTimers();
    renderStudio();
    fireEvent.click(
      screen.getByRole("button", { name: "Add your first room" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Add a bedroom" }));
    expect(screen.getByText(/Bedroom added/)).toBeDefined();
    act(() => {
      vi.advanceTimersByTime(STATUS_NOTE_MS - 100);
    });
    expect(screen.getByText(/Bedroom added/)).toBeDefined();
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByText(/Bedroom added/)).toBeNull();
  });
});

describe("the window lays out by its own width", () => {
  const windowWidth = (width: number) => {
    const real = HTMLElement.prototype.getBoundingClientRect;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        if (this.hasAttribute("data-studio-window")) {
          return {
            width,
            height: 900,
            top: 0,
            left: 0,
            right: width,
            bottom: 900,
            x: 0,
            y: 0,
            toJSON: () => ({}),
          } as DOMRect;
        }
        return real.call(this);
      },
    );
  };
  const body = () =>
    document.querySelector("[data-studio-window] > div.grid") as HTMLElement;

  it("keeps the board widest beside the site navigation (a ~1060 px window)", () => {
    windowWidth(1060);
    renderStudio();
    const win = document.querySelector("[data-studio-window]")!;
    expect(win.getAttribute("data-page-columns")).toBe("three-compact");
    expect(body().style.gridTemplateColumns).toBe("96px minmax(0, 1fr) 300px");
  });

  it("gives names beside the tools only when the window is wide", () => {
    windowWidth(1300);
    renderStudio();
    expect(
      document
        .querySelector("[data-studio-window]")!
        .getAttribute("data-page-columns"),
    ).toBe("three");
    expect(body().style.gridTemplateColumns).toBe("200px minmax(0, 1fr) 340px");
  });

  it("stacks in one column that never outgrows a narrow window", () => {
    windowWidth(480);
    renderStudio();
    expect(
      document
        .querySelector("[data-studio-window]")!
        .getAttribute("data-page-columns"),
    ).toBe("stacked");
    expect(body().style.gridTemplateColumns).toBe("minmax(0, 1fr)");
  });
});
