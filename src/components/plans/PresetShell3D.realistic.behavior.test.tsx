/**
 * Behavioral tests for the upgraded realistic 3D building view:
 * procedural PBR textures, lighting mood presets, foundation grounding,
 * sky dome/fog, Back/Left camera angles, ridge trim, and GPU texture disposal.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import * as THREE from "three";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";
import { ridgeCapsOf, roofUvs } from "@/lib/plans/shell-style";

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

describe("PresetShell3D realistic building view", () => {
  it("adds procedural PBR textures, foundation plinth, apron, sky dome, fog, and contact shadow", () => {
    const view = render(<PresetShell3D document={doc} />);

    expect(byKind("plinth")).toHaveLength(1);
    expect(byKind("apron")).toHaveLength(1);
    expect(byKind("sky")).toHaveLength(1);
    expect(byKind("contact-shadow")).toHaveLength(1);
    expect(byKind("trim").length).toBeGreaterThanOrEqual(1);

    const wallMat = byKind("wall")[0].material as THREE.MeshStandardMaterial;
    const roofMat = byKind("roof")[0].material as THREE.MeshStandardMaterial;
    const doorMat = byKind("door")[0].material as THREE.MeshStandardMaterial;
    const groundMat = byKind("ground")[0].material as THREE.MeshStandardMaterial;
    expect(wallMat.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(wallMat.bumpMap).toBeInstanceOf(THREE.CanvasTexture);
    expect(roofMat.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(doorMat.map).toBeInstanceOf(THREE.CanvasTexture);
    expect(groundMat.map).toBeInstanceOf(THREE.CanvasTexture);

    const activeScene = scenes[scenes.length - 1];
    // Hemisphere + key sun + cool rim fill light in Render mode.
    expect(
      activeScene.children.filter((l) => l instanceof THREE.DirectionalLight)
        .length,
    ).toBe(2);
    expect(
      activeScene.children.filter((l) => l instanceof THREE.HemisphereLight)
        .length,
    ).toBe(1);
    expect(activeScene.fog).toBeInstanceOf(THREE.Fog);

    // Ensure every created CanvasTexture is disposed on unmount.
    const disposeSpy = vi.spyOn(THREE.Texture.prototype, "dispose");
    view.unmount();
    expect(disposeSpy.mock.calls.length).toBeGreaterThanOrEqual(10);
  });

  it("switches lighting moods in Render mode and hides them in White model", () => {
    render(<PresetShell3D document={doc} />);
    const lightingGroup = screen.getByRole("group", { name: "Lighting" });
    expect(lightingGroup).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Morning" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    const morningBg = (scenes[scenes.length - 1]?.background as THREE.Color).getHex();
    fireEvent.click(screen.getByRole("button", { name: "Golden hour" }));
    expect(screen.getByRole("button", { name: "Golden hour" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const goldenBg = (scenes[scenes.length - 1]?.background as THREE.Color).getHex();
    expect(goldenBg).not.toBe(morningBg);

    fireEvent.click(screen.getByRole("button", { name: "Studio" }));
    const studioBg = (scenes[scenes.length - 1]?.background as THREE.Color).getHex();
    expect(studioBg).not.toBe(goldenBg);

    fireEvent.click(screen.getByRole("button", { name: "White model" }));
    expect(screen.queryByRole("group", { name: "Lighting" })).toBeNull();
  });

  it("supports Back (north) and Left (west) elevation camera views", () => {
    render(<PresetShell3D document={doc} />);
    const pos = () =>
      cameras
        .filter((c) => c.fov !== 90)
        .slice(-1)[0]
        .position.clone();

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(pos().z).toBeLessThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Left" }));
    expect(pos().x).toBeLessThan(0);
  });

  it("keeps pure untextured geometry when switching to Lines mode", () => {
    render(<PresetShell3D document={doc} />);
    meshes = [];
    fireEvent.click(screen.getByRole("button", { name: "Lines" }));
    expect(byKind("sky")).toHaveLength(0);
    expect(byKind("contact-shadow")).toHaveLength(0);
    expect(byKind("plinth")).toHaveLength(0);
    const wallMat = byKind("wall")[0].material as THREE.MeshStandardMaterial;
    expect(wallMat.map).toBeNull();
  });
});

describe("roof UV and ridge cap geometry helpers", () => {
  it("generates finite slope-aligned UVs for every triangle vertex", () => {
    const tri = [0, 3, 0, 8, 3, 0, 8, 4.5, 2.5];
    const uvs = roofUvs(tri, 2.2);
    expect(uvs.length).toBe(6);
    for (const v of uvs) expect(Number.isFinite(v)).toBe(true);
    expect(Math.abs(uvs[2] - uvs[0])).toBeGreaterThan(2);
  });

  it("detects the horizontal ridge line of a pitched roof", () => {
    const gable = [
      -0.6, 2.7, -0.6,
      8.6, 2.7, -0.6,
      8.6, 4.4, 2.5,
      -0.6, 2.7, -0.6,
      8.6, 4.4, 2.5,
      -0.6, 4.4, 2.5,
    ];
    const ridges = ridgeCapsOf(gable);
    expect(ridges).toHaveLength(1);
    expect(ridges[0].start[1]).toBeCloseTo(4.4, 2);
    expect(ridges[0].end[0] - ridges[0].start[0]).toBeCloseTo(9.2, 2);
  });
});
