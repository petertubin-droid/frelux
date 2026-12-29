/**
 * Plan Studio on a laptop: the CAD status bar and the shortcuts sheet
 * (2026-12-28). The bar says where the pointer is on the plan and what is
 * chosen; ? opens every shortcut on one sheet, and Escape closes the sheet
 * without leaving the full-screen workspace.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "../PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import { createCursorStore } from "@/components/plans/studio/studio-helpers";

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

const DESKTOP = "(min-width: 1024px) and (min-height: 600px)";
let matching: string[] = [];
const originalMedia = window.matchMedia;

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const addRoomButton = () => screen.getByRole("button", { name: /^Add room$/ });
const field = (label: RegExp | string) =>
  screen.getByLabelText(label) as HTMLInputElement;
const left = () => Number(field(/^Left \(/).value);
const top = () => Number(field(/^Top \(/).value);
const width = () => Number(field(/^Width \(/).value);
const roomOnDrawing = (name: string) =>
  screen.getByRole("button", { name: `Select ${name}` });
const rotation = (name: string) =>
  roomOnDrawing(name).closest("[data-room-id]")?.getAttribute("transform") ??
  "";
const studioWindow = () =>
  document.querySelector("[data-studio-window]") as HTMLElement;
const roomCount = () =>
  document.querySelectorAll('[aria-label^="Select "]').length;

/** A key pressed on whatever holds focus, the way a laptop sends it. */
function press(
  target: Element,
  key: string,
  modifiers: { shift?: boolean; alt?: boolean; ctrl?: boolean } = {},
) {
  fireEvent.keyDown(target, {
    key,
    shiftKey: modifiers.shift,
    altKey: modifiers.alt,
    ctrlKey: modifiers.ctrl,
  });
}

beforeEach(() => {
  window.localStorage.clear();
  matching = [];
  window.matchMedia = vi.fn((query: string) => ({
    matches: matching.includes(query),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  window.matchMedia = originalMedia;
  document.body.style.overflow = "";
  document.documentElement.style.overflow = "";
});

const statusBar = () =>
  document.querySelector("[data-studio-statusbar]") as HTMLElement | null;
const sheet = () =>
  screen.queryByRole("dialog", { name: "Keyboard shortcuts" });

describe("the status bar in the laptop workspace", () => {
  it("is drawn only in the workspace", () => {
    renderStudio();
    expect(statusBar()).toBeNull();
  });

  it("names the chosen room with its size and place, and follows it as it moves", () => {
    matching = [DESKTOP];
    renderStudio();
    expect(within(statusBar()!).getByTestId("status-chosen").textContent).toBe(
      "Nothing chosen",
    );
    const button = within(studioWindow()).getByRole("button", {
      name: /^Add room$/,
    });
    fireEvent.click(button);
    const chosen = () =>
      within(statusBar()!).getByTestId("status-chosen").textContent ?? "";
    expect(chosen()).toMatch(/^Room 1 · .+ × .+ · at /);
    const before = chosen();
    fireEvent.keyDown(button, { key: "ArrowRight", shiftKey: true });
    expect(chosen()).not.toBe(before);
    expect(chosen()).toContain(`at ${field(/^Left \(/).value}`);
  });

  it("shows the pointer's place on the plan, and dashes when it leaves the board", () => {
    matching = [DESKTOP];
    renderStudio();
    const svg = document.querySelector('svg[role="group"]') as SVGSVGElement;
    svg.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 600,
        height: 600,
        right: 600,
        bottom: 600,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    const cursor = () =>
      within(statusBar()!).getByTestId("status-cursor").textContent ?? "";
    expect(cursor()).toMatch(/X --/);
    fireEvent.pointerMove(svg, {
      pointerId: 1,
      pointerType: "mouse",
      clientX: 300,
      clientY: 300,
    });
    expect(cursor()).toMatch(/^X \S.*Y \S/);
    expect(cursor()).not.toMatch(/--/);
    fireEvent.pointerLeave(svg, { pointerId: 1, pointerType: "mouse" });
    expect(cursor()).toMatch(/X --/);
  });
});

describe("the keyboard shortcuts sheet", () => {
  it("opens with ? from the studio, lists the shortcuts, and Escape closes it, not the workspace", () => {
    matching = [DESKTOP];
    renderStudio();
    const button = within(studioWindow()).getByRole("button", {
      name: /^Add room$/,
    });
    fireEvent.keyDown(button, { key: "?", shiftKey: true });
    const open = sheet();
    expect(open).not.toBeNull();
    expect(
      within(open!).getByText("Pick it up: it follows the pointer"),
    ).toBeTruthy();
    expect(within(open!).getByText("Duplicate it")).toBeTruthy();
    // Focus goes to the sheet so the keyboard is there.
    expect(open!.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(sheet()).toBeNull();
    expect(studioWindow().getAttribute("data-workspace")).toBe("true");
  });

  it("opens from the status bar button and closes with its close button", () => {
    matching = [DESKTOP];
    renderStudio();
    fireEvent.click(
      within(statusBar()!).getByRole("button", { name: /Shortcuts/ }),
    );
    expect(sheet()).not.toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Close keyboard shortcuts" }),
    );
    expect(sheet()).toBeNull();
  });

  it("leaves ? alone in a text box", () => {
    matching = [DESKTOP];
    renderStudio();
    const name = screen.getByLabelText("Plan name");
    fireEvent.keyDown(name, { key: "?", shiftKey: true });
    expect(sheet()).toBeNull();
  });
});

describe("the pointer store", () => {
  it("tells listeners only when the place changes", () => {
    const store = createCursorStore();
    const heard = vi.fn();
    const stop = store.subscribe(heard);
    store.set({ x: 1, y: 2 });
    store.set({ x: 1, y: 2 });
    store.set(null);
    store.set(null);
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
    store.set({ x: 3, y: 3 });
    expect(heard).toHaveBeenCalledTimes(2);
    expect(store.get()).toEqual({ x: 3, y: 3 });
  });
});
