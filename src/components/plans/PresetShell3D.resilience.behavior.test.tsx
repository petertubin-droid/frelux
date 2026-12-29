import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";

let shouldThrowWebgl = false;
const createdRenderers: {
  domElement: HTMLCanvasElement;
  dispose: ReturnType<typeof vi.fn>;
  removeListenerSpy: ReturnType<typeof vi.spyOn>;
}[] = [];

vi.mock("three", async (importOriginal) => {
  const actual = await importOriginal<typeof import("three")>();
  class FakeRenderer {
    domElement: HTMLCanvasElement;
    dispose = vi.fn();
    removeListenerSpy: ReturnType<typeof vi.spyOn>;
    constructor() {
      if (shouldThrowWebgl) {
        throw new Error("WebGL unsupported");
      }
      this.domElement = document.createElement("canvas");
      this.removeListenerSpy = vi.spyOn(
        this.domElement,
        "removeEventListener",
      );
      createdRenderers.push({
        domElement: this.domElement,
        dispose: this.dispose,
        removeListenerSpy: this.removeListenerSpy,
      });
    }
    setPixelRatio() {}
    setSize() {}
    render() {}
  }
  return { ...actual, WebGLRenderer: FakeRenderer };
});

const { default: PresetShell3D } =
  await import("@/components/plans/PresetShell3D");

const sampleDoc = (): PresetDocument =>
  ({
    ...emptyPreset("Resilience test", "GB"),
    rooms: [
      {
        id: "r1",
        name: "Living room",
        spaceType: "living_room",
        x: 0,
        y: 0,
        w: 5,
        h: 4,
        ceilingM: 2.7,
        doors: 1,
        windows: 1,
        floor: 0,
      },
    ],
  }) as PresetDocument;

beforeEach(() => {
  shouldThrowWebgl = false;
  createdRenderers.length = 0;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("PresetShell3D WebGL resilience and accessibility", () => {
  it("exposes an accessible alert without wrapping it in role=img when WebGL is unavailable", () => {
    shouldThrowWebgl = true;
    render(<PresetShell3D document={sampleDoc()} />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(
      "This browser cannot show the 3D shell. The drawing and its measurements are unchanged.",
    );
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("handles webglcontextlost, shows a reload alert, recovers on restore or click, and cleans up listeners", () => {
    const view = render(<PresetShell3D document={sampleDoc()} />);
    expect(createdRenderers.length).toBe(1);
    expect(screen.getByRole("img")).toBeInTheDocument();

    const first = createdRenderers[0];
    act(() => {
      const event = new Event("webglcontextlost", { cancelable: true });
      first.domElement.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    });

    // Screen readers must see the alert and button directly, not trapped in role="img".
    const alert = screen.getByTestId("webgl-context-lost");
    expect(alert).toHaveAttribute("role", "alert");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    const reloadButton = screen.getByRole("button", { name: "Reload 3D view" });

    // Clicking Reload 3D view disposes the old renderer and builds a fresh one.
    fireEvent.click(reloadButton);
    expect(first.dispose).toHaveBeenCalledTimes(1);
    expect(first.removeListenerSpy).toHaveBeenCalledWith(
      "webglcontextlost",
      expect.any(Function),
    );
    expect(first.removeListenerSpy).toHaveBeenCalledWith(
      "webglcontextrestored",
      expect.any(Function),
    );
    expect(createdRenderers.length).toBe(2);
    expect(screen.queryByTestId("webgl-context-lost")).not.toBeInTheDocument();
    expect(screen.getByRole("img")).toBeInTheDocument();

    // Context loss followed by browser-initiated webglcontextrestored recovers automatically.
    const second = createdRenderers[1];
    act(() => {
      second.domElement.dispatchEvent(
        new Event("webglcontextlost", { cancelable: true }),
      );
    });
    expect(screen.getByTestId("webgl-context-lost")).toBeInTheDocument();
    act(() => {
      second.domElement.dispatchEvent(new Event("webglcontextrestored"));
    });
    expect(createdRenderers.length).toBe(3);
    expect(screen.queryByTestId("webgl-context-lost")).not.toBeInTheDocument();
    expect(screen.getByRole("img")).toBeInTheDocument();

    const third = createdRenderers[2];
    view.unmount();
    expect(third.removeListenerSpy).toHaveBeenCalledWith(
      "webglcontextlost",
      expect.any(Function),
    );
    expect(third.removeListenerSpy).toHaveBeenCalledWith(
      "webglcontextrestored",
      expect.any(Function),
    );
  });
});
