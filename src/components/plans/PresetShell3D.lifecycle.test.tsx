import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import * as THREE from "three";

import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";

/**
 * jsdom has no WebGL, so the real renderer throws and the model never builds.
 * A stand-in renderer lets the build, resize and cleanup paths run for real.
 */
const setSize = vi.fn();
vi.mock("three", async (importOriginal) => {
  const actual = await importOriginal<typeof import("three")>();
  class FakeRenderer {
    domElement = document.createElement("canvas");
    setPixelRatio() {}
    setSize(...args: unknown[]) {
      setSize(...args);
    }
    render() {}
    dispose() {}
  }
  return { ...actual, WebGLRenderer: FakeRenderer };
});

const { default: PresetShell3D } =
  await import("@/components/plans/PresetShell3D");

const room = (id: string, x: number) => ({
  id,
  name: id,
  spaceType: "living_room",
  x,
  y: 0,
  w: 4,
  h: 4,
  ceilingM: 3,
  doors: 0,
  windows: 0,
  floor: 0,
});
const plan = (rooms: ReturnType<typeof room>[]) =>
  ({ ...emptyPreset("Shell", "GB"), rooms }) as PresetDocument;

let observers: { cb: ResizeObserverCallback; disconnected: boolean }[] = [];
beforeEach(() => {
  observers = [];
  setSize.mockClear();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      entry: { cb: ResizeObserverCallback; disconnected: boolean };
      constructor(cb: ResizeObserverCallback) {
        this.entry = { cb, disconnected: false };
        observers.push(this.entry);
      }
      observe() {}
      disconnect() {
        this.entry.disconnected = true;
      }
    },
  );
  vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the 3D view's lifecycle (audit items 30, 31, 34)", () => {
  it("releases every edge material when the model rebuilds", () => {
    const created: THREE.LineBasicMaterial[] = [];
    const disposed = new Set<THREE.Material>();
    const origDispose = THREE.Material.prototype.dispose;
    vi.spyOn(THREE.Material.prototype, "dispose").mockImplementation(function (
      this: THREE.Material,
    ) {
      disposed.add(this);
      return origDispose.call(this);
    });
    const origAdd = THREE.Scene.prototype.add;
    vi.spyOn(THREE.Scene.prototype, "add").mockImplementation(function (
      this: THREE.Scene,
      ...objects: THREE.Object3D[]
    ) {
      for (const o of objects)
        if (o instanceof THREE.LineSegments)
          created.push(o.material as THREE.LineBasicMaterial);
      return origAdd.apply(this, objects);
    });

    const view = render(
      <PresetShell3D document={plan([room("a", 0), room("b", 4)])} />,
    );
    view.rerender(<PresetShell3D document={plan([room("a", 0)])} />);
    view.unmount();

    expect(created.length).toBeGreaterThan(0);
    for (const m of created) expect(disposed.has(m)).toBe(true);
  });

  it("resizes the picture when its panel changes size", () => {
    const view = render(<PresetShell3D document={plan([room("a", 0)])} />);
    const mount = screen.getByRole("img");
    Object.defineProperty(mount, "clientWidth", { value: 900 });
    Object.defineProperty(mount, "clientHeight", { value: 300 });
    setSize.mockClear();
    observers[0].cb([], {} as ResizeObserver);
    expect(setSize).toHaveBeenCalledWith(900, 300, false);
    view.unmount();
    expect(observers[0].disconnected).toBe(true);
  });

  it("says what to do when the plan has no rooms", () => {
    render(<PresetShell3D document={plan([])} />);
    expect(screen.getByText("Add a room to see it in 3D.")).toBeInTheDocument();
  });
});
