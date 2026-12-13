/**
 * The board's viewport hook, with a browser that is not there.
 *
 * Two behaviours matter and both are failure paths in the real world: a phone
 * rotated (the board must take the height), and a browser without the Fullscreen
 * API (iOS Safari), where the button must still take the screen rather than do
 * nothing.
 */
import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useBoardView } from "./use-board-view";

function Probe() {
  const view = useBoardView();
  return (
    <div>
      <div
        ref={view.frameRef}
        data-testid="frame"
        data-landscape={view.landscape ? "true" : "false"}
        data-fullscreen={view.fullscreen ? "true" : "false"}
        data-css={view.cssFullscreen ? "true" : "false"}
      />
      <span data-testid="size">{`${view.viewport.width}x${view.viewport.height}`}</span>
      <button type="button" onClick={() => void view.toggleFullscreen()}>
        full
      </button>
      <button type="button" onClick={view.toggleLandscape}>
        landscape
      </button>
    </div>
  );
}

const setViewport = (width: number, height: number) => {
  Object.defineProperty(window, "innerWidth", { value: width, configurable: true, writable: true });
  Object.defineProperty(window, "innerHeight", { value: height, configurable: true, writable: true });
};

describe("useBoardView", () => {
  beforeEach(() => {
    setViewport(390, 844);
    delete (document as unknown as { fullscreenEnabled?: boolean }).fullscreenEnabled;
    delete (document as unknown as { fullscreenElement?: unknown }).fullscreenElement;
    delete (document as unknown as { exitFullscreen?: unknown }).exitFullscreen;
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
      value: undefined,
      configurable: true,
      writable: true,
    });
  });

  it("reports a rotated phone as landscape", () => {
    setViewport(844, 390);
    render(<Probe />);
    expect(screen.getByTestId("frame").dataset.landscape).toBe("true");
  });

  it("follows a rotation", () => {
    render(<Probe />);
    expect(screen.getByTestId("frame").dataset.landscape).toBe("false");
    act(() => {
      setViewport(844, 390);
      window.dispatchEvent(new Event("orientationchange"));
    });
    expect(screen.getByTestId("frame").dataset.landscape).toBe("true");
    expect(screen.getByTestId("size").textContent).toBe("844x390");
  });

  it("lets a phone ask for landscape without turning the phone", () => {
    render(<Probe />);
    act(() => {
      screen.getByRole("button", { name: "landscape" }).click();
    });
    expect(screen.getByTestId("frame").dataset.landscape).toBe("true");
    act(() => {
      screen.getByRole("button", { name: "landscape" }).click();
    });
    expect(screen.getByTestId("frame").dataset.landscape).toBe("false");
  });

  it("asks the browser for the screen when the API exists", async () => {
    const request = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(document, "fullscreenEnabled", { value: true, configurable: true });
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
      value: request,
      configurable: true,
      writable: true,
    });
    render(<Probe />);
    await act(async () => {
      screen.getByRole("button", { name: "full" }).click();
    });
    expect(request).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("frame").dataset.fullscreen).toBe("true");
    expect(screen.getByTestId("frame").dataset.css).toBe("false");
  });

  it("takes the screen with CSS when the browser has no Fullscreen API", async () => {
    render(<Probe />);
    await act(async () => {
      screen.getByRole("button", { name: "full" }).click();
    });
    expect(screen.getByTestId("frame").dataset.fullscreen).toBe("true");
    expect(screen.getByTestId("frame").dataset.css).toBe("true");
    await act(async () => {
      screen.getByRole("button", { name: "full" }).click();
    });
    expect(screen.getByTestId("frame").dataset.fullscreen).toBe("false");
  });

  it("gives the screen back when the browser leaves fullscreen by itself", async () => {
    const request = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(document, "fullscreenEnabled", { value: true, configurable: true });
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
      value: request,
      configurable: true,
      writable: true,
    });
    render(<Probe />);
    await act(async () => {
      screen.getByRole("button", { name: "full" }).click();
    });
    expect(screen.getByTestId("frame").dataset.fullscreen).toBe("true");
    act(() => {
      Object.defineProperty(document, "fullscreenElement", { value: null, configurable: true });
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    expect(screen.getByTestId("frame").dataset.fullscreen).toBe("false");
  });
});
