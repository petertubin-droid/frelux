/**
 * Behaviour tests for the house-in-compound 3D view: design styles tint the
 * building, the compound (wall, gate, drive, garden, lights, pool) is drawn
 * round it, it can be switched off, and it is disclosed as unpriced.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import * as THREE from "three";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";
import { designStyleOf } from "@/lib/plans/compound-scene";

const { scenes, renderers } = vi.hoisted(() => ({
  scenes: [] as THREE.Scene[],
  renderers: [] as unknown[],
}));

vi.mock("three", async (importOriginal) => {
  const actual = await importOriginal<typeof import("three")>();
  class FakeRenderer {
    domElement = document.createElement("canvas");
    shadowMap = { enabled: false, type: 0 };
    outputColorSpace = "";
    toneMapping = 0;
    toneMappingExposure = 1;
    capabilities = { getMaxAnisotropy: () => 4 };
    options: Record<string, unknown>;
    constructor(options: Record<string, unknown> = {}) {
      this.options = options;
      renderers.push(this);
    }
    setPixelRatio() {}
    setSize() {}
    render(scene: THREE.Scene) {
      if (!scenes.includes(scene)) scenes.push(scene);
    }
    dispose() {}
  }
  return { ...actual, WebGLRenderer: FakeRenderer };
});

const { default: PresetShell3D } =
  await import("@/components/plans/PresetShell3D");

const doc = {
  ...emptyPreset("Villa Azure", "US"),
  rooms: [
    {
      id: "r1",
      name: "Living Room",
      spaceType: "living_room",
      x: 0,
      y: 0,
      w: 8,
      h: 5,
      ceilingM: 3,
      doors: 1,
      windows: 1,
      floor: 0,
      openings: [
        {
          id: "w1",
          category: "window",
          wall: "south",
          offsetMm: 1000,
          widthMm: 1800,
          heightMm: 1400,
          sillMm: 800,
        },
        {
          id: "d1",
          category: "entrance_door",
          wall: "south",
          offsetMm: 4500,
          widthMm: 1100,
          heightMm: 2100,
        },
      ],
    },
  ],
  roof: { style: "gable", pitchDeg: 28 },
} as unknown as PresetDocument;

function createStub2DContext(): CanvasRenderingContext2D {
  const grad = { addColorStop: vi.fn() };
  return {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    fillRect: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    stroke: vi.fn(),
    createLinearGradient: vi.fn(() => grad),
    createRadialGradient: vi.fn(() => grad),
  } as unknown as CanvasRenderingContext2D;
}

let meshes: THREE.Mesh[] = [];
let cameras: THREE.PerspectiveCamera[] = [];
let lights: THREE.Light[] = [];

beforeEach(() => {
  renderers.length = 0;
  scenes.length = 0;
  meshes = [];
  cameras = [];
  lights = [];
  vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    (type: string) =>
      type === "2d" ? createStub2DContext() : null,
  );
  const origAdd = THREE.Scene.prototype.add;
  vi.spyOn(THREE.Scene.prototype, "add").mockImplementation(function (
    this: THREE.Scene,
    ...objects: THREE.Object3D[]
  ) {
    for (const o of objects) {
      if (o instanceof THREE.Mesh) meshes.push(o);
      if (o instanceof THREE.Light) lights.push(o);
    }
    return origAdd.apply(this, objects);
  });
  const origProj = THREE.PerspectiveCamera.prototype.updateProjectionMatrix;
  vi.spyOn(
    THREE.PerspectiveCamera.prototype,
    "updateProjectionMatrix",
  ).mockImplementation(function (this: THREE.PerspectiveCamera) {
    if (!cameras.includes(this)) cameras.push(this);
    return origProj.call(this);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

const latest = () => {
  // Meshes from the most recent scene only: each change rebuilds the scene.
  const scene = scenes[scenes.length - 1];
  const out: THREE.Mesh[] = [];
  scene?.traverse((o) => {
    if (o instanceof THREE.Mesh) out.push(o);
  });
  return out;
};
const parts = (list: THREE.Mesh[]) =>
  list.filter((m) => m.userData.kind === "compound").map((m) => m.userData.part as string);
const colourOf = (list: THREE.Mesh[], kind: string) =>
  (list.find((m) => m.userData.kind === kind)!.material as THREE.MeshStandardMaterial).color.getHex();

describe("house in its compound", () => {
  it("draws the house in a modern compound by default", () => {
    render(<PresetShell3D document={doc} marketCode="US" />);
    const found = parts(latest());
    for (const kind of ["boundary-wall", "gate", "pier", "driveway", "walkway", "lawn", "hedge", "tree-crown", "lamp-head"]) {
      expect(found, kind).toContain(kind);
    }
    expect(screen.getByRole("button", { name: "Modern minimal" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Compound" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/sample yard/)).toBeInTheDocument();
    expect(screen.getByText(/not priced or added to the takeoff/)).toBeInTheDocument();
  });

  it("switches the compound off and leaves the house alone", () => {
    render(<PresetShell3D document={doc} marketCode="US" />);
    const wallsBefore = latest().filter((m) => m.userData.kind === "wall").length;
    fireEvent.click(screen.getByRole("button", { name: "Compound" }));
    const after = latest();
    expect(parts(after)).toHaveLength(0);
    expect(after.filter((m) => m.userData.kind === "wall").length).toBe(wallsBefore);
    expect(screen.queryByText(/not priced or added to the takeoff/)).not.toBeInTheDocument();
  });

  it("tints walls, doors and roof with the chosen design style", () => {
    render(<PresetShell3D document={doc} marketCode="US" />);
    fireEvent.click(screen.getByRole("button", { name: "Dark luxe" }));
    const luxe = designStyleOf("dark-luxe");
    const list = latest();
    expect(colourOf(list, "wall")).toBe(luxe.wall);
    expect(colourOf(list, "door")).toBe(luxe.door);
    expect(colourOf(list, "roof")).toBe(luxe.roof);
    expect(screen.getByRole("button", { name: "Dark luxe" })).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps the original render on Classic", () => {
    render(<PresetShell3D document={doc} marketCode="US" />);
    fireEvent.click(screen.getByRole("button", { name: "Classic render" }));
    const classic = latest();
    fireEvent.click(screen.getByRole("button", { name: "Compound" }));
    // Classic wall colour is the finish's own, not a style tint.
    expect(colourOf(classic, "wall")).toBe(colourOf(latest(), "wall"));
    expect(colourOf(classic, "wall")).not.toBe(designStyleOf("modern-minimal").wall);
  });

  it("plants palms for tropical and cypress for Mediterranean", () => {
    render(<PresetShell3D document={doc} marketCode="US" />);
    fireEvent.click(screen.getByRole("button", { name: "Mediterranean modern" }));
    const crowns = latest().filter((m) => m.userData.part === "tree-crown");
    expect(crowns.length).toBeGreaterThan(0);
    // Modelled cypresses: a dense column of leaf clusters, not a cone.
    expect(crowns.every((m) => m.userData.species === "cypress")).toBe(true);
    expect(crowns.some((m) => m.geometry instanceof THREE.ConeGeometry)).toBe(false);
    expect(crowns.every((m) => (m.userData.leafUnits as number) >= 20)).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Tropical contemporary" }));
    const palms = latest().filter((m) => m.userData.part === "tree-crown");
    expect(palms.length).toBeGreaterThan(0);
    expect(palms.every((m) => m.userData.species === "palm")).toBe(true);
  });

  it("draws the compound on the drawing's plot and says so", () => {
    const withPlot = {
      ...doc,
      plot: { widthM: 20, depthM: 30, frontSetbackM: 6, sideSetbackM: 3, rearSetbackM: 9 },
    } as unknown as PresetDocument;
    render(<PresetShell3D document={withPlot} marketCode="US" />);
    expect(parts(latest())).toContain("pool-water");
    expect(screen.getByText(/drawn on your plot/)).toBeInTheDocument();
  });

  it("leaves the compound out of the line drawing", () => {
    render(<PresetShell3D document={doc} marketCode="US" />);
    fireEvent.click(screen.getByRole("button", { name: "Lines" }));
    expect(parts(latest())).toHaveLength(0);
  });
});
