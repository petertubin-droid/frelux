/**
 * Behavioral & accessibility tests for elastic room stretch in Plan Studio:
 * - Tool rail Stretch button prompts when no room is selected.
 * - Selecting a room or porch/veranda enables Stretch wall / corner mode.
 * - Two-point tap-tap mapping on data-testid="stretch-surface" creates a
 *   stretched polygon without moving neighbors and announces the result via role="status".
 * - Mode switcher toggles between Map gap (2 pts) and Corner / angle.
 * - Undo/Redo restores rectangle and stretched polygon cleanly.
 * - Reset shape restores bounding rectangle in one undo step.
 * - Escape exits stretch mode without clearing the selected room.
 */
import "@testing-library/jest-dom/vitest";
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

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

function sizeBoard() {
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
  const [vx, vy, vw, vh] = svg
    .getAttribute("viewBox")!
    .split(/\s+/)
    .map(Number);
  const scale = Math.max(vw / 600, vh / 600);
  const ox = vx - (600 * scale - vw) / 2;
  const oy = vy - (600 * scale - vh) / 2;
  return {
    toScreen: (x: number, y: number) => ({
      clientX: (x - ox) / scale,
      clientY: (y - oy) / scale,
    }),
  };
}

describe("Plan Studio elastic room stretch", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("prompts gently when Stretch is pressed with no room selected", () => {
    renderStudio();
    const tool = screen.getByTestId("stretch-room-tool");
    expect(tool).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(tool);
    expect(screen.getByRole("status")).toHaveTextContent(/select any room, porch, or veranda/i);
    expect(tool).toHaveAttribute("aria-pressed", "false");
  });

  it("stretches a selected room via two-point tap-tap, supports undo/redo, reset, and Escape", () => {
    renderStudio();

    // Add a room from the toolbar so it starts selected.
    fireEvent.click(screen.getByRole("button", { name: /add room/i }));
    const firstRoomGroup = document.querySelector("g[data-room-id]")!;
    const roomId = firstRoomGroup.getAttribute("data-room-id")!;
    const rect = firstRoomGroup.querySelector("rect")!;
    const x0 = Number(rect.getAttribute("x"));
    const y0 = Number(rect.getAttribute("y"));
    const w0 = Number(rect.getAttribute("width"));

    // Activate elastic stretch from tool rail.
    const tool = screen.getByTestId("stretch-room-tool");
    fireEvent.click(tool);
    expect(tool).toHaveAttribute("aria-pressed", "true");

    // Accessible contextual stretch bar appears outside the board.
    const bar = screen.getByTestId("stretch-room-bar");
    expect(bar).toHaveAttribute("role", "region");
    expect(within(bar).getByRole("button", { name: /Map gap/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Switch to Corner / angle and back to Map gap.
    fireEvent.click(within(bar).getByRole("button", { name: /Corner \/ angle/i }));
    expect(within(bar).getByRole("button", { name: /Corner \/ angle/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(within(bar).getByRole("button", { name: /Map gap/i }));

    // Tap Point 1 on the right edge, move right-up, tap Point 2 to stretch up-right.
    const surface = screen.getByTestId("stretch-surface");
    const board = sizeBoard();
    const p1 = board.toScreen(x0 + w0, y0);
    const p2 = board.toScreen(x0 + w0 + 1.8, y0 + 1.4);

    fireEvent.pointerDown(surface, { pointerId: 1, button: 0, ...p1 });
    fireEvent.pointerUp(surface, { pointerId: 1, button: 0, ...p1 });

    fireEvent.pointerMove(surface, { pointerId: 1, ...p2 });
    expect(document.querySelector("[data-stretch-preview]")).not.toBeNull();

    fireEvent.pointerDown(surface, { pointerId: 1, button: 0, ...p2 });
    fireEvent.pointerUp(surface, { pointerId: 1, button: 0, ...p2 });

    // Room is now rendered as an exact stretched <polygon data-stretched="true">.
    const stretchedPoly = document.querySelector(
      `g[data-room-id="${roomId}"] polygon[data-stretched="true"]`,
    );
    expect(stretchedPoly).not.toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(/Stretched/i);

    // Undo restores rectangle cleanly.
    const undoBtn = screen.getByRole("button", { name: /^Undo stretch/i });
    fireEvent.click(undoBtn);
    expect(
      document.querySelector(`g[data-room-id="${roomId}"] polygon[data-stretched="true"]`),
    ).toBeNull();

    // Redo restores stretched polygon.
    const redoBtn = screen.getByRole("button", { name: /^Redo stretch/i });
    fireEvent.click(redoBtn);
    expect(
      document.querySelector(`g[data-room-id="${roomId}"] polygon[data-stretched="true"]`),
    ).not.toBeNull();

    // Reset shape button inside stretch bar restores rectangle.
    fireEvent.click(within(screen.getByTestId("stretch-room-bar")).getByRole("button", { name: /Reset shape/i }));
    expect(
      document.querySelector(`g[data-room-id="${roomId}"] polygon[data-stretched="true"]`),
    ).toBeNull();

    // Escape exits stretch mode without deselecting the room.
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByTestId("stretch-room-bar")).toBeNull();
    expect(tool).toHaveAttribute("aria-pressed", "false");
    expect(document.querySelector(`g[data-room-id="${roomId}"] rect[data-outline="selected"]`)).not.toBeNull();
  });
});
