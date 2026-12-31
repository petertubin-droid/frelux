/**
 * The 3D view drawn with detailed architectural models (2026-12-31): the roof
 * finished with caps, fascia, gutters, soffit, barge boards and downpipes;
 * every door and window cased in architraves; modelled garden trees.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import * as THREE from "three";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";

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

const byKind = (kind: string) => meshes.filter((m) => m.userData.kind === kind);
const byPart = (part: string) => meshes.filter((m) => m.userData.part === part);
const lastScene = () => {
  const latest = new Set<THREE.Mesh>();
  scenes[scenes.length - 1]?.traverse((o) => {
    if (o instanceof THREE.Mesh) latest.add(o);
  });
  return meshes.filter((m) => latest.has(m));
};


describe("detailed architectural models in 3D", () => {
  it("finishes a gable roof with ridge caps, fascia, gutters, soffit, barge boards and downpipes", () => {
    render(<PresetShell3D document={doc} />);
    const parts = new Set(lastScene().map((m) => m.userData.part));
    for (const part of ["ridge-cap", "fascia", "gutter", "soffit", "barge-board", "downpipe"]) {
      expect(parts.has(part), part).toBe(true);
    }
    // A gable has two eaves and four verges; a gutter on each eave.
    const scene = lastScene();
    expect(scene.filter((m) => m.userData.part === "gutter").length).toBeGreaterThanOrEqual(2);
    expect(scene.filter((m) => m.userData.part === "barge-board").length).toBeGreaterThanOrEqual(4);
    // Downpipes stand from under the gutter to the ground, each with a swan
    // neck back from the gutter outlet and a shoe at the foot.
    const pipes = scene.filter((m) => m.userData.part === "downpipe");
    const grounded = pipes.filter((pipe) => {
      pipe.geometry.computeBoundingBox();
      return pipe.geometry.boundingBox!.min.y < 0;
    });
    expect(grounded.length).toBeGreaterThanOrEqual(4);
    expect(pipes.length).toBeGreaterThan(grounded.length);
  });

  it("swaps barge boards for hip caps on a hip roof", () => {
    render(<PresetShell3D document={{ ...doc, roof: { style: "hip", pitchDeg: 25 } } as PresetDocument} />);
    const scene = lastScene();
    expect(scene.filter((m) => m.userData.part === "barge-board")).toHaveLength(0);
    // The ridge and four hips.
    expect(scene.filter((m) => m.userData.part === "ridge-cap").length).toBeGreaterThanOrEqual(5);
    expect(scene.filter((m) => m.userData.part === "gutter").length).toBeGreaterThanOrEqual(4);
  });

  it("puts a coping on a flat roof's parapets and keeps the roof itself at five pieces", () => {
    render(<PresetShell3D document={{ ...doc, roof: { style: "flat", pitchDeg: 2 } } as PresetDocument} />);
    const scene = lastScene();
    expect(scene.filter((m) => m.userData.kind === "roof")).toHaveLength(5);
    const copings = scene.filter(
      (m) => m.userData.kind === "roof-detail" && m.userData.part === "coping",
    );
    expect(copings).toHaveLength(4);
    expect(scene.filter((m) => m.userData.part === "gutter")).toHaveLength(0);
  });

  it("cases the door and the window in architraves on both faces of the wall", () => {
    render(<PresetShell3D document={doc} />);
    const casings = lastScene().filter((m) => m.userData.kind === "architrave");
    // Jambs and head, inside and out: six a window, six a door.
    expect(casings.length).toBeGreaterThanOrEqual(12);
  });

  it("leaves the roof details and trees out of the line drawing", () => {
    render(<PresetShell3D document={doc} />);
    fireEvent.click(screen.getByRole("button", { name: "Lines" }));
    const scene = lastScene();
    expect(scene.some((m) => m.userData.kind === "roof-detail")).toBe(false);
    expect(scene.some((m) => m.userData.part === "tree-crown")).toBe(false);
  });

  it("plants modelled trees, not spheres", () => {
    render(<PresetShell3D document={doc} />);
    const crowns = lastScene().filter((m) => m.userData.part === "tree-crown");
    expect(crowns.length).toBeGreaterThan(0);
    for (const crown of crowns) {
      expect(crown.geometry).not.toBeInstanceOf(THREE.SphereGeometry);
      expect(crown.geometry.getAttribute("color")).toBeTruthy();
    }
    expect(byPart("tree-trunk").length).toBeGreaterThan(0);
  });
});
