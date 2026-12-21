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

import { displayScaleFactor, useBoardView } from "./use-board-view";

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

describe("the page's display scale is taken back out of the viewport", () => {
  it("reads the meta tag the phone display scale writes", () => {
    expect(displayScaleFactor("width=device-width, initial-scale=1.0, viewport-fit=cover")).toBe(1);
    expect(displayScaleFactor("width=1055, initial-scale=0.8, minimum-scale=0.4, viewport-fit=cover")).toBe(0.8);
    expect(displayScaleFactor(null)).toBe(1);
    expect(displayScaleFactor("width=500, initial-scale=nonsense")).toBe(1);
    // A zoomed-in scale is not a widened layout, so it is not divided out.
    expect(displayScaleFactor("width=300, initial-scale=1.25")).toBe(1);
  });

  it("a rotated phone at 80% display scale is still a rotated phone", () => {
    // 844 x 390 screen, laid out at 1055 x 488 by the display scale.
    const meta = document.createElement("meta");
    meta.name = "viewport";
    meta.content = "width=1055, initial-scale=0.8, minimum-scale=0.4, viewport-fit=cover";
    document.head.appendChild(meta);
    try {
      setViewport(1055, 488);
      render(<Probe />);
      expect(screen.getByTestId("size").textContent).toBe("844x390");
      expect(screen.getByTestId("frame").dataset.landscape).toBe("true");
    } finally {
      meta.remove();
    }
  });
});

function WorkspaceProbe() {
  const view = useBoardView();
  return (
    <div>
      <div
        ref={view.frameRef}
        data-testid="ws-frame"
        data-landscape={view.landscape ? "true" : "false"}
        data-workspace={view.workspace ? "true" : "false"}
      />
      <input aria-label="field" />
      <button type="button" onClick={view.toggleWorkspace}>
        workspace
      </button>
      <button type="button" onClick={view.toggleLandscape}>
        board landscape
      </button>
    </div>
  );
}

describe("useBoardView landscape workspace", () => {
  beforeEach(() => {
    setViewport(1440, 900);
    document.body.style.overflow = "";
    document.documentElement.style.overflow = "";
  });

  const frame = () => screen.getByTestId("ws-frame");

  it("opens and closes from its button", () => {
    render(<WorkspaceProbe />);
    expect(frame().dataset.workspace).toBe("false");
    act(() => screen.getByText("workspace").click());
    expect(frame().dataset.workspace).toBe("true");
    act(() => screen.getByText("workspace").click());
    expect(frame().dataset.workspace).toBe("false");
  });

  it("locks the page scroll while open and gives it back after", () => {
    document.body.style.overflow = "auto";
    render(<WorkspaceProbe />);
    act(() => screen.getByText("workspace").click());
    expect(document.body.style.overflow).toBe("hidden");
    expect(document.documentElement.style.overflow).toBe("hidden");
    act(() => screen.getByText("workspace").click());
    expect(document.body.style.overflow).toBe("auto");
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("closes on Escape, but not when Escape belongs to a text field", () => {
    render(<WorkspaceProbe />);
    act(() => screen.getByText("workspace").click());
    act(() => {
      screen
        .getByLabelText("field")
        .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(frame().dataset.workspace).toBe("true");
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(frame().dataset.workspace).toBe("false");
  });

  // Regression: the workspace window is a dialog itself, and Escape pressed on
  // a button inside it was taken for Escape inside some other dialog.
  it("closes on Escape pressed inside the workspace window", () => {
    render(
      <div role="dialog" data-studio-window>
        <WorkspaceProbe />
      </div>,
    );
    act(() => screen.getByText("workspace").click());
    act(() => {
      screen
        .getByText("workspace")
        .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(frame().dataset.workspace).toBe("false");
  });

  // Regression guard: the board-only landscape layer is fixed over the page;
  // left on inside the workspace it would cover the drawer.
  it("turns the board-only landscape off while the workspace is open", () => {
    setViewport(844, 390);
    render(<WorkspaceProbe />);
    expect(frame().dataset.landscape).toBe("true");
    act(() => screen.getByText("workspace").click());
    expect(frame().dataset.landscape).toBe("false");
    act(() => screen.getByText("workspace").click());
    expect(frame().dataset.landscape).toBe("true");
  });
});
