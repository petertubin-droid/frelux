/**
 * Behavioral tests for angled rooms and curved walls in Plan Studio:
 * - One-click Angled room creation (45°), quick angle presets (0°, 15°, 30°, 45°, 60°, -45°), and single-step Undo.
 * - One-click Curved wall draw mode (toolbar & Walls inspector), inline bow depth & Flip bow controls,
 *   live SVG arc preview while dragging, committing true circular arc wall pieces in one Undo step,
 *   and Straighten recovery.
 * - One-click Curve whole wall button on a selected straight wall.
 * - Escape cleanly cancels curved wall mode.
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

describe("Plan Studio angled rooms and curved walls", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("adds an angled room at 45° in one click, supports angle presets, and undoes in one step", () => {
    renderStudio();
    fireEvent.click(screen.getByTestId("add-angled-room"));

    const rotationInput = screen.getByLabelText(
      "Rotation in degrees",
    ) as HTMLInputElement;
    expect(rotationInput.value).toBe("45");
    expect(
      screen.getByRole("button", { name: "Set room angle to 45 degrees" }),
    ).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(
      screen.getByRole("button", { name: "Set room angle to 30 degrees" }),
    );
    expect(rotationInput.value).toBe("30");

    fireEvent.click(
      screen.getByRole("button", { name: "Set room angle to 315 degrees" }),
    );
    expect(rotationInput.value).toBe("315");

    fireEvent.click(
      screen.getByRole("button", { name: "Set room angle to 0 degrees" }),
    );
    expect(rotationInput.value).toBe("0");

    // Consecutive rotation edits coalesce into one Undo step back to 45°;
    // a second Undo removes the added angled room altogether.
    fireEvent.click(screen.getByRole("button", { name: /^Undo$/ }));
    expect(
      (screen.getByLabelText("Rotation in degrees") as HTMLInputElement).value,
    ).toBe("45");
    fireEvent.click(screen.getByRole("button", { name: /^Undo$/ }));
    expect(screen.queryByLabelText("Rotation in degrees")).toBeNull();
  });

  it("activates Curved wall mode with live arc preview, bow controls, and commits curved arc pieces", () => {
    renderStudio();
    const curveBtn = screen.getByTestId("draw-curved-wall");
    fireEvent.click(curveBtn);
    expect(curveBtn).toHaveAttribute("aria-pressed", "true");

    const bar = screen.getByTestId("curve-draw-bar");
    expect(bar).toBeInTheDocument();

    // Pick 900 mm bow and flip it.
    fireEvent.click(within(bar).getByRole("button", { name: /0\.90 m|900/i }));
    fireEvent.click(within(bar).getByRole("button", { name: /Flip bow/i }));

    const { toScreen } = sizeBoard();
    const surface = screen.getByTestId("wall-draw-surface");
    const a = toScreen(1, 1);
    const b = toScreen(5, 3);

    fireEvent.pointerDown(surface, {
      button: 0,
      pointerId: 1,
      ...a,
    });
    fireEvent.pointerMove(surface, {
      pointerId: 1,
      ...b,
    });

    // Live SVG circular arc preview should be rendered while dragging!
    expect(document.querySelector("[data-wall-draft-arc]")).not.toBeNull();

    fireEvent.pointerUp(surface, {
      pointerId: 1,
      ...b,
    });

    // Committed wall should contain real curved arc wall pieces on the board.
    expect(document.querySelectorAll("[data-wall-arc]").length).toBeGreaterThan(
      0,
    );
    expect(curveBtn).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByTestId("curve-draw-bar")).toBeNull();

    // Selected piece can be straightened straight from the Walls inspector.
    expect(
      screen.getByRole("button", { name: "Straighten" }),
    ).toBeInTheDocument();
  });

  it("curves a straight wall in one click via Curve whole wall", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: "Add wall" }));
    const curveWhole = screen.getByTestId("curve-whole-wall");
    fireEvent.click(curveWhole);

    expect(document.querySelectorAll("[data-wall-arc]").length).toBeGreaterThan(
      0,
    );
    expect(
      screen.getByRole("button", { name: "Straighten" }),
    ).toBeInTheDocument();
  });

  it("exits curved wall mode cleanly when pressing Escape or clicking Done", () => {
    renderStudio();
    fireEvent.click(screen.getByTestId("draw-curved-wall"));
    expect(screen.getByTestId("curve-draw-bar")).toBeInTheDocument();

    fireEvent.keyDown(screen.getByTestId("draw-curved-wall"), {
      key: "Escape",
    });
    expect(screen.queryByTestId("curve-draw-bar")).toBeNull();
    expect(screen.getByTestId("draw-curved-wall")).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    // Also works from the Walls inspector toggle + Done button.
    fireEvent.click(screen.getByRole("button", { name: "Draw curve" }));
    expect(screen.getByTestId("curve-draw-bar")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByTestId("curve-draw-bar")).toBeNull();
  });
});
