/**
 * Behaviour tests for the premium 3D view: real-material building styles
 * (brick, stone, timber boards) drawn at true unit size on the outer walls
 * only, the richer compound (pillars, gate slats, street, planting, a car
 * for scale), and HD drawing with a 4K saved image.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import * as THREE from "three";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";
import { buildPresetShell } from "@/lib/plans/preset-shell-scene";

const { scenes, renderers } = vi.hoisted(() => ({
  scenes: [] as THREE.Scene[],
  renderers: [] as Array<{
    ratios: number[];
    sizes: Array<[number, number]>;
    ratio: number;
  }>,
}));

vi.mock("three", async (importOriginal) => {
  const actual = await importOriginal<typeof import("three")>();
  class FakeRenderer {
    domElement = document.createElement("canvas");
    shadowMap = { enabled: false, type: 0 };
    outputColorSpace = "";
    toneMapping = 0;
    toneMappingExposure = 1;
    capabilities = { getMaxAnisotropy: () => 16 };
    ratios: number[] = [];
    sizes: Array<[number, number]> = [];
    ratio = 1;
    constructor() {
      renderers.push(this);
    }
    setPixelRatio(value: number) {
      this.ratio = value;
      this.ratios.push(value);
    }
    getPixelRatio() {
      return this.ratio;
    }
    setSize(w: number, h: number) {
      this.sizes.push([w, h]);
    }
    render(scene: THREE.Scene) {
      if (!scenes.includes(scene)) scenes.push(scene);
    }
    dispose() {}
  }
  return { ...actual, WebGLRenderer: FakeRenderer };
});

const { default: PresetShell3D } =
  await import("@/components/plans/PresetShell3D");

const opening = (id: string, wall: string, offsetMm: number) => ({
  id,
  category: "window",
  wall,
  offsetMm,
  widthMm: 1200,
  heightMm: 1200,
  sillMm: 900,
});

// Two rooms side by side: outer walls round them and one partition between.
const doc = {
  ...emptyPreset("Brick House", "GB"),
  rooms: [
    {
      id: "r1",
      name: "Living Room",
      spaceType: "living_room",
      x: 0,
      y: 0,
      w: 6,
      h: 5,
      ceilingM: 2.7,
      doors: 0,
      windows: 1,
      floor: 0,
      openings: [opening("w1", "south", 1500)],
    },
    {
      id: "r2",
      name: "Kitchen",
      spaceType: "kitchen",
      x: 6,
      y: 0,
      w: 4,
      h: 5,
      ceilingM: 2.7,
      doors: 0,
      windows: 1,
      floor: 0,
      openings: [opening("w2", "south", 1000)],
    },
  ],
  roof: { style: "gable", pitchDeg: 30 },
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

let pixelRatio = 3;
beforeEach(() => {
  window.localStorage.clear();
  renderers.length = 0;
  scenes.length = 0;
  pixelRatio = 3;
  Object.defineProperty(window, "devicePixelRatio", {
    configurable: true,
    get: () => pixelRatio,
  });
  vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    (type: string) => (type === "2d" ? createStub2DContext() : null),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

const latest = () => {
  const scene = scenes[scenes.length - 1];
  const out: THREE.Mesh[] = [];
  scene?.traverse((o) => {
    if (o instanceof THREE.Mesh) out.push(o);
  });
  return out;
};
const walls = (list: THREE.Mesh[]) => list.filter((m) => m.userData.kind === "wall");
const part = (list: THREE.Mesh[], kind: string) => list.filter((m) => m.userData.part === kind);
const mapOf = (mesh: THREE.Mesh) => (mesh.material as THREE.MeshStandardMaterial).map;
const wallThin = (mesh: THREE.Mesh) => {
  const g = (mesh.geometry as THREE.BoxGeometry).parameters;
  return Math.min(g.width, g.depth);
};
const maxU = (mesh: THREE.Mesh) => {
  const uv = mesh.geometry.getAttribute("uv").array;
  let max = 0;
  for (let i = 0; i < uv.length; i += 2) max = Math.max(max, uv[i]);
  return max;
};

const shell = buildPresetShell(doc, "GB");
const outerM = shell.summary.externalThicknessMm / 1000;
const partitionM = shell.summary.internalThicknessMm / 1000;

describe("real-material building styles", () => {
  it("faces only the outer walls in red brick, at true brick size", () => {
    render(<PresetShell3D document={doc} marketCode="GB" />);
    fireEvent.click(screen.getByRole("button", { name: "Red brick" }));
    const list = walls(latest());
    const clad = list.filter((m) => m.userData.cladding === "brick");
    expect(clad.length).toBeGreaterThan(0);
    for (const wall of clad) {
      expect(mapOf(wall)).not.toBeNull();
      expect(wallThin(wall)).toBeGreaterThanOrEqual(outerM - 0.003);
    }
    // Every texture coordinate is a tile count: a 10 m wall reads about
    // 10 / 0.9 bricks-of-four across, not 0 to 1.
    const longest = clad.reduce((a, b) => (maxU(a) > maxU(b) ? a : b));
    const g = (longest.geometry as THREE.BoxGeometry).parameters;
    expect(maxU(longest)).toBeCloseTo(Math.max(g.width, g.depth) / 0.9, 2);
    if (partitionM < outerM - 0.001) {
      const partitions = list.filter((m) => wallThin(m) < outerM - 0.003);
      expect(partitions.length).toBeGreaterThan(0);
      for (const p of partitions) expect(p.userData.cladding).toBeUndefined();
    }
    expect(screen.getByRole("button", { name: "Red brick" })).toHaveAttribute("aria-pressed", "true");
  });

  it("builds the boundary wall in the style's own material too", () => {
    render(<PresetShell3D document={doc} marketCode="GB" />);
    fireEvent.click(screen.getByRole("button", { name: "Stone villa" }));
    const list = latest();
    const houseStone = mapOf(walls(list).find((m) => m.userData.cladding === "stone")!);
    const fence = part(list, "boundary-wall");
    expect(fence.length).toBeGreaterThan(0);
    for (const f of fence) expect(mapOf(f)).toBe(houseStone);
  });

  it("clads in vertical boards for Nordic timber", () => {
    render(<PresetShell3D document={doc} marketCode="GB" />);
    fireEvent.click(screen.getByRole("button", { name: "Nordic timber" }));
    expect(walls(latest()).some((m) => m.userData.cladding === "cladding")).toBe(true);
  });

  it("keeps plaster styles, the white model and the line drawing unclad", () => {
    render(<PresetShell3D document={doc} marketCode="GB" />);
    expect(walls(latest()).some((m) => m.userData.cladding)).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Red brick" }));
    fireEvent.click(screen.getByRole("button", { name: "White model" }));
    expect(walls(latest()).some((m) => m.userData.cladding)).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Lines" }));
    expect(walls(latest()).some((m) => m.userData.cladding)).toBe(false);
  });

  it("leaves the house's measured walls the same in every style", () => {
    render(<PresetShell3D document={doc} marketCode="GB" />);
    const dims = () =>
      walls(latest())
        .map((m) => {
          const g = (m.geometry as THREE.BoxGeometry).parameters;
          return `${g.width.toFixed(3)}x${g.height.toFixed(3)}x${g.depth.toFixed(3)}`;
        })
        .sort();
    const before = dims();
    for (const name of ["Red brick", "Stone villa", "Nordic timber", "Classic render"]) {
      fireEvent.click(screen.getByRole("button", { name }));
      expect(dims(), name).toEqual(before);
    }
    expect(screen.getByText(/not priced or added to the takeoff/)).toBeInTheDocument();
  });
});

describe("the richer compound", () => {
  it("draws pillars, gate slats, the street, planting and a car for scale", () => {
    render(<PresetShell3D document={doc} marketCode="GB" />);
    const list = latest();
    for (const kind of ["pillar", "pillar-cap", "gate-slat", "road", "kerb", "street-apron", "flower-bed", "shrub", "car-body", "car-glass", "car-wheel"]) {
      expect(part(list, kind).length, kind).toBeGreaterThan(0);
    }
    for (const wheel of part(list, "car-wheel")) {
      expect(wheel.rotation.z).toBeCloseTo(Math.PI / 2, 2);
      expect(wheel.geometry).toBeInstanceOf(THREE.CylinderGeometry);
    }
    for (const street of [...part(list, "road"), ...part(list, "kerb")]) {
      expect(street.userData.street).toBe(true);
    }
    // The car body reflects like paint, under clear coat.
    const body = part(list, "car-body")[0].material as THREE.MeshPhysicalMaterial;
    expect(body.clearcoat).toBe(1);
  });

  it("lays the drive in interlock pavers at paver size for Tropical", () => {
    render(<PresetShell3D document={doc} marketCode="GB" />);
    fireEvent.click(screen.getByRole("button", { name: "Tropical contemporary" }));
    const drive = part(latest(), "driveway")[0];
    expect(mapOf(drive)).not.toBeNull();
    const g = (drive.geometry as THREE.BoxGeometry).parameters;
    // The top face of the drive counts pavers across its width.
    expect(maxU(drive)).toBeGreaterThanOrEqual(g.width / 0.9 - 1e-3);
  });

  it("arches palm fronds for Tropical", () => {
    render(<PresetShell3D document={doc} marketCode="GB" />);
    fireEvent.click(screen.getByRole("button", { name: "Tropical contemporary" }));
    const crowns = part(latest(), "tree-crown");
    expect(crowns.length).toBeGreaterThan(0);
    for (const crown of crowns) {
      // A head of a dozen or more pinnate fronds, arching out and down
      // below the crown, with coconuts under it.
      expect(crown.userData.species).toBe("palm");
      expect(crown.userData.leafUnits as number).toBeGreaterThanOrEqual(12);
      crown.geometry.computeBoundingBox();
      const box = crown.geometry.boundingBox!;
      expect(box.max.x - box.min.x).toBeGreaterThan(3);
    }
    expect(part(latest(), "tree-fruit").length).toBe(crowns.length);
  });

  it("switches all of it off with the compound", () => {
    render(<PresetShell3D document={doc} marketCode="GB" />);
    fireEvent.click(screen.getByRole("button", { name: "Compound" }));
    expect(latest().some((m) => m.userData.kind === "compound")).toBe(false);
  });
});

describe("HD", () => {
  it("opens on with a mouse and draws at the screen's full density", () => {
    render(<PresetShell3D document={doc} marketCode="GB" />);
    expect(screen.getByRole("button", { name: "HD" })).toHaveAttribute("aria-pressed", "true");
    expect(renderers[renderers.length - 1].ratios[0]).toBe(3);
    fireEvent.click(screen.getByRole("button", { name: "HD" }));
    expect(screen.getByRole("button", { name: "HD" })).toHaveAttribute("aria-pressed", "false");
    expect(renderers[renderers.length - 1].ratios[0]).toBe(2);
  });

  it("opens off on a touch screen", () => {
    // Swapped by hand and put back: the setup's matchMedia is itself a mock,
    // and a spy on it would outlive this test.
    const original = window.matchMedia;
    window.matchMedia = ((query: string) =>
      ({
        matches: query === "(pointer: coarse)",
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList) as typeof window.matchMedia;
    try {
      render(<PresetShell3D document={doc} marketCode="GB" />);
      expect(screen.getByRole("button", { name: "HD" })).toHaveAttribute("aria-pressed", "false");
      // A touch screen is held to 2x even in HD.
      expect(renderers[renderers.length - 1].ratios[0]).toBe(2);
      fireEvent.click(screen.getByRole("button", { name: "HD" }));
      expect(renderers[renderers.length - 1].ratios[0]).toBe(2);
    } finally {
      window.matchMedia = original;
    }
  });

  it("saves a 4K picture in HD and puts the panel back after", () => {
    const toDataURL = vi
      .spyOn(HTMLCanvasElement.prototype, "toDataURL")
      .mockReturnValue("data:image/png;base64,AAAA");
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<PresetShell3D document={doc} marketCode="GB" />);
    const r = renderers[renderers.length - 1];
    r.sizes.length = 0;
    fireEvent.click(screen.getByRole("button", { name: "Save image" }));
    // jsdom panels measure 0, so the 640 by 360 fallback panel is used.
    expect(r.sizes[0]).toEqual([3840, 2160]);
    expect(r.sizes[r.sizes.length - 1]).toEqual([640, 360]);
    expect(r.ratio).toBe(3);
    expect(toDataURL).toHaveBeenCalledWith("image/png");
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("saves the panel as shown in Standard, without resizing", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AAAA");
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<PresetShell3D document={doc} marketCode="GB" />);
    fireEvent.click(screen.getByRole("button", { name: "HD" }));
    const r = renderers[renderers.length - 1];
    r.sizes.length = 0;
    fireEvent.click(screen.getByRole("button", { name: "Save image" }));
    expect(r.sizes).toEqual([]);
  });
});
