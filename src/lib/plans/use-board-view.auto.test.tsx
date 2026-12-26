/**
 * The CAD workspace opens on its own on a desktop and on a touch screen held
 * landscape (2026-12-26), and the visitor's choice to leave it is kept.
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WORKSPACE_PREFERENCE_KEY } from "./studio-layout";
import { useBoardView } from "./use-board-view";

function Probe() {
  const view = useBoardView();
  return (
    <div>
      <span data-testid="ws">{view.workspace ? "on" : "off"}</span>
      <button type="button" onClick={view.toggleWorkspace}>
        toggle
      </button>
    </div>
  );
}

let matching: string[] = [];
const original = window.matchMedia;
function mockMedia() {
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
}
const DESKTOP = "(min-width: 1024px) and (min-height: 600px)";
const LANDSCAPE_TOUCH = "(orientation: landscape) and (pointer: coarse)";
const ws = () => screen.getByTestId("ws").textContent;

beforeEach(() => {
  localStorage.clear();
  matching = [];
  mockMedia();
});
afterEach(() => {
  window.matchMedia = original;
  document.body.style.overflow = "";
  document.documentElement.style.overflow = "";
});

describe("automatic CAD workspace", () => {
  it("opens on a desktop browser", () => {
    matching = [DESKTOP];
    render(<Probe />);
    expect(ws()).toBe("on");
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("opens on a tablet or phone held landscape", () => {
    matching = [LANDSCAPE_TOUCH];
    render(<Probe />);
    expect(ws()).toBe("on");
  });

  it("stays on the page for an upright phone or a short desktop window", () => {
    render(<Probe />);
    expect(ws()).toBe("off");
  });

  it("opens when the phone is turned and closes when it is turned back", () => {
    render(<Probe />);
    expect(ws()).toBe("off");
    matching = [LANDSCAPE_TOUCH];
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(ws()).toBe("on");
    matching = [];
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(ws()).toBe("off");
  });

  it("remembers leaving it on this device, and forgets once it is entered again", () => {
    matching = [DESKTOP];
    const first = render(<Probe />);
    fireEvent.click(screen.getByText("toggle"));
    expect(ws()).toBe("off");
    expect(localStorage.getItem(WORKSPACE_PREFERENCE_KEY)).toBe("off");
    first.unmount();

    const second = render(<Probe />);
    expect(ws()).toBe("off");
    fireEvent.click(screen.getByText("toggle"));
    expect(ws()).toBe("on");
    expect(localStorage.getItem(WORKSPACE_PREFERENCE_KEY)).toBeNull();
    second.unmount();
    render(<Probe />);
    expect(ws()).toBe("on");
  });

  it("Escape leaves it and is remembered like the button", () => {
    matching = [DESKTOP];
    render(<Probe />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(ws()).toBe("off");
    expect(localStorage.getItem(WORKSPACE_PREFERENCE_KEY)).toBe("off");
  });

  it("entering it by hand on an upright phone is not remembered", () => {
    render(<Probe />);
    fireEvent.click(screen.getByText("toggle"));
    expect(ws()).toBe("on");
    expect(localStorage.getItem(WORKSPACE_PREFERENCE_KEY)).toBeNull();
  });

  it("keeps the page layout when matchMedia throws", () => {
    window.matchMedia = (() => {
      throw new Error("no media");
    }) as unknown as typeof window.matchMedia;
    render(<Probe />);
    expect(ws()).toBe("off");
  });
});
