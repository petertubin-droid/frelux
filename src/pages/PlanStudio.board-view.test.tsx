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
    // The whole screen, above the site's fixed top bar, not 100svh in the page.
    expect(board().className).toContain("fixed inset-0 z-50");
  });

  it("gives a rotated phone a way back to the page, and the board again", () => {
    renderStudio();
    act(() => {
      setViewport(844, 390);
      window.dispatchEvent(new Event("orientationchange"));
    });
    // The board covers the page, so it carries its own way back, top left,
    // clear of its toolbar.
    const back = screen.getByRole("button", { name: /Leave landscape board/i });
    expect(back.className).toContain("left-2");
    fireEvent.click(back);
    expect(board().dataset.boardLandscape).toBeUndefined();
    expect(board().className).not.toContain("fixed");
    // A rotated phone is wider than sm; the control must still be there.
    fireEvent.click(screen.getByRole("button", { name: /^Landscape board$/i }));
    expect(board().dataset.boardLandscape).toBe("true");
  });

  it("takes the screen again after the phone is turned upright and back", () => {
    renderStudio();
    act(() => {
      setViewport(844, 390);
      window.dispatchEvent(new Event("orientationchange"));
    });
    fireEvent.click(screen.getByRole("button", { name: /Leave landscape board/i }));
    expect(board().dataset.boardLandscape).toBeUndefined();
    act(() => {
      setViewport(390, 844);
      window.dispatchEvent(new Event("orientationchange"));
    });
    act(() => {
      setViewport(844, 390);
      window.dispatchEvent(new Event("orientationchange"));
    });
    expect(board().dataset.boardLandscape).toBe("true");
  });

  it("keeps the full screen exit clear of the board's toolbar", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Full screen board/i }));
    const exit = screen.getByRole("button", { name: /Exit full screen board/i });
    // It sat at right-2 top-2, over the zoom level and zoom-in on a phone.
    expect(exit.className).toContain("left-2");
    expect(exit.className).not.toContain("right-2");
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
    // The shipped Tall height on a phone (BOARD_HEIGHTS.tall.phone).
    expect(board().className).toContain("h-[480px]");
  });
});
