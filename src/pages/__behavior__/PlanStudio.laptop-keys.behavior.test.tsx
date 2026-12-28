/**
 * Plan Studio on a laptop: the keyboard moves what is chosen on the board
 * wherever focus sits in the studio (2026-12-26).
 *
 * Before: the arrows only reached the board while it held focus, so a room
 * just added (focus still on Add room), or chosen from the room list, did not
 * move, and Escape on a chosen room both let it go and threw the architect
 * out of the full-screen workspace.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "../PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import { routesKeyToBoard } from "@/components/plans/studio/studio-helpers";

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

describe("arrow keys on a laptop, focus anywhere in the studio", () => {
  it("moves a room just added while focus is still on Add room", () => {
    renderStudio();
    const button = addRoomButton();
    button.focus();
    fireEvent.click(button);
    const startLeft = left();
    const startTop = top();
    press(button, "ArrowRight");
    press(button, "ArrowRight");
    expect(left()).toBeCloseTo(startLeft + 0.1);
    press(button, "ArrowDown", { shift: true });
    expect(top()).toBeCloseTo(startTop + 0.5);
    // Still one step back for the run of nudges.
    fireEvent.click(screen.getAllByRole("button", { name: "Undo" })[0]);
    expect(left()).toBeCloseTo(startLeft);
    expect(top()).toBeCloseTo(startTop);
  });

  it("resizes with Alt + arrows and deletes with Delete from the palette", () => {
    renderStudio();
    const button = addRoomButton();
    fireEvent.click(button);
    const startWidth = width();
    press(button, "ArrowRight", { alt: true });
    expect(width()).toBeCloseTo(startWidth + 0.05);
    expect(roomCount()).toBe(1);
    press(button, "Delete");
    expect(roomCount()).toBe(0);
  });

  it("copies the chosen room with Ctrl+D from outside the board", () => {
    renderStudio();
    const button = addRoomButton();
    fireEvent.click(button);
    press(button, "d", { ctrl: true });
    expect(roomCount()).toBe(2);
  });

  it("turns the chosen room a quarter with R and a degree with ] from outside the board", () => {
    renderStudio();
    const button = addRoomButton();
    fireEvent.click(button);
    expect(rotation("Room 1")).not.toMatch(/rotate\(90/);
    press(button, "r");
    expect(rotation("Room 1")).toMatch(/rotate\(90/);
    press(button, "]");
    expect(rotation("Room 1")).toMatch(/rotate\(91/);
    press(button, "R", { shift: true });
    expect(rotation("Room 1")).toMatch(/rotate\(1[ ,)]/);
  });

  it("leaves typing alone: arrows in the room's name field do not move it", () => {
    renderStudio();
    fireEvent.click(addRoomButton());
    const startLeft = left();
    const name = field(/^Left \(/);
    press(name, "ArrowRight");
    press(name, "Delete");
    expect(left()).toBe(startLeft);
    expect(roomCount()).toBe(1);
  });

  it("does nothing when nothing on the board is chosen", () => {
    renderStudio();
    const button = addRoomButton();
    fireEvent.click(button);
    fireEvent.click(roomOnDrawing("Room 1"));
    press(roomOnDrawing("Room 1"), "Escape");
    expect(screen.queryByLabelText(/^Left \(/)).toBeNull();
    press(button, "Delete");
    expect(roomCount()).toBe(1);
  });
});

describe("Escape in the full-screen workspace", () => {
  it("first lets go of the chosen room, then leaves the workspace", () => {
    matching = [DESKTOP];
    renderStudio();
    expect(studioWindow().getAttribute("data-workspace")).toBe("true");
    const button = within(studioWindow()).getByRole("button", {
      name: /^Add room$/,
    });
    fireEvent.click(button);
    expect(screen.getByLabelText(/^Left \(/)).toBeTruthy();
    press(button, "Escape");
    // The room is let go; the drawing is still full screen.
    expect(screen.queryByLabelText(/^Left \(/)).toBeNull();
    expect(studioWindow().getAttribute("data-workspace")).toBe("true");
    press(button, "Escape");
    expect(studioWindow().getAttribute("data-workspace")).toBeNull();
  });

  it("moves the chosen room with arrows pressed on the page body", () => {
    matching = [DESKTOP];
    renderStudio();
    fireEvent.click(
      within(studioWindow()).getByRole("button", { name: /^Add room$/ }),
    );
    const startLeft = left();
    press(document.body, "ArrowRight");
    expect(left()).toBeCloseTo(startLeft + 0.05);
  });
});

describe("routesKeyToBoard", () => {
  const setup = () => {
    const studio = document.createElement("div");
    const board = document.createElement("div");
    const button = document.createElement("button");
    const slider = document.createElement("div");
    slider.setAttribute("role", "slider");
    const input = document.createElement("input");
    studio.append(board, button, slider, input);
    document.body.append(studio);
    return { studio, board, button, slider, input };
  };
  const key = (target: Element, k: string, extra: Partial<KeyboardEvent> = {}) =>
    ({ key: k, ctrlKey: false, metaKey: false, altKey: false, target, ...extra }) as KeyboardEvent;

  it("routes board keys from a studio button only when something is chosen", () => {
    const { studio, board, button } = setup();
    const ctx = { board, studio, workspace: false, hasSelection: true };
    expect(routesKeyToBoard(key(button, "ArrowLeft"), ctx)).toBe(true);
    expect(routesKeyToBoard(key(button, "d", { ctrlKey: true }), ctx)).toBe(true);
    expect(
      routesKeyToBoard(key(button, "ArrowLeft"), { ...ctx, hasSelection: false }),
    ).toBe(false);
    studio.remove();
  });

  it("leaves keys to the board itself, text boxes, sliders and other keys", () => {
    const { studio, board, button, slider, input } = setup();
    const ctx = { board, studio, workspace: true, hasSelection: true };
    expect(routesKeyToBoard(key(board, "ArrowLeft"), ctx)).toBe(false);
    expect(routesKeyToBoard(key(input, "ArrowLeft"), ctx)).toBe(false);
    expect(routesKeyToBoard(key(slider, "ArrowLeft"), ctx)).toBe(false);
    expect(routesKeyToBoard(key(button, "a"), ctx)).toBe(false);
    expect(routesKeyToBoard(key(button, "z", { ctrlKey: true }), ctx)).toBe(false);
    expect(routesKeyToBoard(key(button, "r", { altKey: true }), ctx)).toBe(false);
    studio.remove();
  });

  it("hears the page body only while the workspace has the screen", () => {
    const { studio, board } = setup();
    const ctx = { board, studio, workspace: false, hasSelection: true };
    expect(routesKeyToBoard(key(document.body, "ArrowUp"), ctx)).toBe(false);
    expect(
      routesKeyToBoard(key(document.body, "ArrowUp"), { ...ctx, workspace: true }),
    ).toBe(true);
    studio.remove();
  });

  it("stands aside for another dialog over the studio", () => {
    const { studio, board } = setup();
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    const inside = document.createElement("button");
    dialog.append(inside);
    document.body.append(dialog);
    const ctx = { board, studio, workspace: true, hasSelection: true };
    expect(routesKeyToBoard(key(inside, "Delete"), ctx)).toBe(false);
    dialog.remove();
    studio.remove();
  });
});

describe("M picks the chosen room up, from anywhere in the studio", () => {
  it("shows the moving hint, and Escape puts the room back without leaving the workspace", () => {
    matching = [DESKTOP];
    renderStudio();
    const button = within(studioWindow()).getByRole("button", {
      name: /^Add room$/,
    });
    fireEvent.click(button);
    const startLeft = left();
    press(button, "m");
    expect(
      document.querySelector('svg[role="group"]')?.getAttribute("data-carrying"),
    ).toBeTruthy();
    expect(document.querySelector("[data-carry-hint]")?.textContent).toMatch(
      /Moving Room 1/,
    );
    press(button, "Escape");
    expect(document.querySelector("[data-carry-hint]")).toBeNull();
    expect(left()).toBe(startLeft);
    // Escape was spent on the carried room: still chosen, still full screen.
    expect(studioWindow().getAttribute("data-workspace")).toBe("true");
    expect(screen.getByLabelText(/^Left \(/)).toBeTruthy();
  });
});

