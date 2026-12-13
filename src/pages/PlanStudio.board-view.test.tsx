/**
 * The board as the reader meets it: borderless on a phone, the whole screen when
 * asked, landscape without turning the phone, and the tiny note that says where
 * the work is easier.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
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
  Object.defineProperty(window, "innerWidth", { value: width, configurable: true, writable: true });
  Object.defineProperty(window, "innerHeight", { value: height, configurable: true, writable: true });
};

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const board = () => document.querySelector("[data-board-size]") as HTMLElement;

describe("Plan Studio board framing", () => {
  beforeEach(() => {
    setViewport(390, 844);
  });

  it("gives a phone a board with no border", () => {
    renderStudio();
    expect(board()).toBeTruthy();
    expect(board().className).toContain("border-0");
    expect(board().className).not.toContain("border-border");
  });

  it("keeps the border on a desktop", () => {
    setViewport(1440, 900);
    renderStudio();
    expect(board().className).toContain("border border-border");
  });

  it("tells a phone where the work is easier", () => {
    renderStudio();
    expect(screen.getByText(/easier to draw and edit on a desktop/i)).toBeTruthy();
  });

  it("does not tell a desktop reader that", () => {
    setViewport(1440, 900);
    renderStudio();
    expect(screen.queryByText(/easier to draw and edit on a desktop/i)).toBeNull();
  });

  it("takes the whole height when the phone is rotated", () => {
    renderStudio();
    act(() => {
      setViewport(844, 390);
      window.dispatchEvent(new Event("orientationchange"));
    });
    expect(board().dataset.boardLandscape).toBe("true");
    expect(board().className).toContain("h-[100svh]");
  });

  it("has a landscape control on a phone, and gives the height back", () => {
    renderStudio();
    const toggle = screen.getByRole("button", { name: /Landscape board/i });
    fireEvent.click(toggle);
    expect(board().dataset.boardLandscape).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /Leave landscape board/i }));
    expect(board().dataset.boardLandscape).toBeUndefined();
  });

  it("takes the screen with CSS when the browser has no Fullscreen API", () => {
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    delete (document as unknown as { fullscreenEnabled?: boolean }).fullscreenEnabled;
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Full screen board/i }));
    expect(board().dataset.boardFullscreen).toBe("true");
    expect(board().className).toContain("fixed inset-0");
    fireEvent.click(screen.getByRole("button", { name: /Leave full screen/i }));
    expect(board().dataset.boardFullscreen).toBeUndefined();
  });

  it("asks the browser for the screen when the API exists", () => {
    const request = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(document, "fullscreenEnabled", { value: true, configurable: true });
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
      value: request,
      configurable: true,
      writable: true,
    });
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Full screen board/i }));
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("keeps the board's own size control working beside the new framing", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Tall board/i }));
    expect(board().dataset.boardSize).toBe("tall");
    expect(board().className).toContain("78svh");
  });
});
