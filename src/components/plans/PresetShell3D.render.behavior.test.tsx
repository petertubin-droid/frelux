/**
 * The 3D panel as a person uses it: finishes, views, the cutaway and saving
 * the picture. jsdom has no WebGL, so a stand-in renderer records how it was
 * set up and the scene is read back through Scene.add.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import * as THREE from "three";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";

const renderers: Record<string, unknown>[] = [];
vi.mock("three", async (importOriginal) => {
  const actual = await importOriginal<typeof import("three")>();
  class FakeRenderer {
    domElement = document.createElement("canvas");
    shadowMap = { enabled: false, type: 0 };
    outputColorSpace = "";
    toneMapping = 0;
    toneMappingExposure = 1;
    constructor(options: Record<string, unknown>) {
      renderers.push(Object.assign(this, { options }) as never);
    }
    setPixelRatio() {}
    setSize() {}
    render() {}
    dispose() {}
  }
  return { ...actual, WebGLRenderer: FakeRenderer };
});

const { default: PresetShell3D } =
  await import("@/components/plans/PresetShell3D");

const doc = {
  ...emptyPreset("My House", "NG"),
  rooms: [
    {
      id: "a",
      name: "Lounge",
      spaceType: "living_room",
      x: 0,
      y: 0,
      w: 5,
      h: 4,
      ceilingM: 3,
      doors: 0,
      windows: 0,
      floor: 0,
      openings: [
        {
          id: "w",
          category: "window",
          wall: "north",
          offsetMm: 1000,
          widthMm: 1500,
          heightMm: 1200,
          sillMm: 900,
        },
        {
          id: "d",
          category: "entrance_door",
          wall: "south",
          offsetMm: 1000,
          widthMm: 1000,
          heightMm: 2100,
        },
      ],
    },
  ],
  // These cases look at the shell itself; the roof has its own below.
  roof: { style: "none", pitchDeg: 25 },
} as unknown as PresetDocument;

let meshes: THREE.Mesh[] = [];
let lines: THREE.LineSegments[] = [];
let cameras: THREE.PerspectiveCamera[] = [];
beforeEach(() => {
  renderers.length = 0;
  vi.spyOn(window, "requestAnimationFrame").mockReturnValue(1);
  const add = THREE.Scene.prototype.add;
  vi.spyOn(THREE.Scene.prototype, "add").mockImplementation(function (
    this: THREE.Scene,
    ...objects: THREE.Object3D[]
  ) {
    for (const o of objects) {
      if (o instanceof THREE.LineSegments) lines.push(o);
      else if (o instanceof THREE.Mesh) meshes.push(o);
    }
    return add.apply(this, objects);
  });
  const lookAt = THREE.PerspectiveCamera.prototype.updateProjectionMatrix;
  vi.spyOn(
    THREE.PerspectiveCamera.prototype,
    "updateProjectionMatrix",
  ).mockImplementation(function (this: THREE.PerspectiveCamera) {
    if (!cameras.includes(this)) cameras.push(this);
    return lookAt.call(this);
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});
const fresh = () => {
  meshes = [];
  lines = [];
  cameras = [];
};
const byKind = (kind: string) => meshes.filter((m) => m.userData.kind === kind);
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const pressed = (name: string) =>
  screen.getByRole("button", { name }).getAttribute("aria-pressed");

describe("the 3D view renders like a presentation model", () => {
  it("sets the renderer up for a filmic, shadowed, HD picture", () => {
    fresh();
    render(<PresetShell3D document={doc} />);
    const r = renderers[renderers.length - 1] as unknown as {
      toneMapping: number;
      outputColorSpace: string;
      shadowMap: { enabled: boolean; type: number };
      options: { antialias: boolean; preserveDrawingBuffer: boolean };
    };
    expect(r.toneMapping).toBe(THREE.ACESFilmicToneMapping);
    expect(r.outputColorSpace).toBe(THREE.SRGBColorSpace);
    expect(r.shadowMap.enabled).toBe(true);
    expect(r.shadowMap.type).toBe(THREE.PCFSoftShadowMap);
    expect(r.options.antialias).toBe(true);
    expect(r.options.preserveDrawingBuffer).toBe(true);
  });

  it("glazes the window, hangs the door and finishes the floor", () => {
    fresh();
    render(<PresetShell3D document={doc} />);
    const glass = byKind("glass");
    expect(glass.length).toBeGreaterThanOrEqual(1);
    expect(
      glass.every((g) => g.material instanceof THREE.MeshPhysicalMaterial),
    ).toBe(true);
    expect(glass.every((g) => g.castShadow === false)).toBe(true);
    // The leaf and its two raised panels, and a lever on the latch side.
    expect(byKind("door").length).toBeGreaterThanOrEqual(2);
    expect(byKind("handle").length).toBeGreaterThanOrEqual(1);
    expect(byKind("frame").length).toBeGreaterThanOrEqual(5);
    const wall = byKind("wall")[0].material as THREE.MeshStandardMaterial;
    const door = byKind("door")[0].material as THREE.MeshStandardMaterial;
    const slab = byKind("slab")[0].material as THREE.MeshStandardMaterial;
    expect(door.color.getHex()).not.toBe(wall.color.getHex());
    expect(slab.color.getHex()).not.toBe(wall.color.getHex());
    expect(byKind("wall").every((m) => m.castShadow && m.receiveShadow)).toBe(
      true,
    );
    // A ground plane for the shadow to fall on.
    expect(meshes.some((m) => m.geometry instanceof THREE.PlaneGeometry)).toBe(
      true,
    );
  });

  it("opens cut away at sill height, and closes to full height on request", () => {
    fresh();
    render(<PresetShell3D document={doc} />);
    expect(pressed("Cutaway")).toBe("true");
    expect(screen.getByText(/cut at sill height/)).toBeInTheDocument();
    const top = (list: THREE.Mesh[]) =>
      Math.max(
        ...list.map(
          (m) =>
            m.position.y +
            (m.geometry as THREE.BoxGeometry).parameters.height / 2,
        ),
      );
    expect(top(byKind("wall"))).toBeLessThanOrEqual(1.351);
    expect(byKind("lintel")).toHaveLength(0);

    fresh();
    press("Cutaway");
    expect(pressed("Cutaway")).toBe("false");
    expect(top(byKind("wall"))).toBeCloseTo(3, 3);
    expect(byKind("lintel").length).toBeGreaterThan(0);
    expect(screen.queryByText(/cut at sill height/)).toBeNull();
  });

  it("switches to a white model and to a line drawing", () => {
    fresh();
    render(<PresetShell3D document={doc} />);
    expect(pressed("Render")).toBe("true");

    fresh();
    press("White model");
    expect(pressed("White model")).toBe("true");
    expect(pressed("Render")).toBe("false");
    const colours = new Set(
      [...byKind("wall"), ...byKind("door"), ...byKind("frame")].map((m) =>
        (m.material as THREE.MeshStandardMaterial).color.getHex(),
      ),
    );
    expect(colours.size).toBe(1);

    fresh();
    press("Lines");
    const edge = lines[0].material as THREE.LineBasicMaterial;
    expect(edge.opacity).toBe(1);
    const r = renderers[renderers.length - 1] as unknown as {
      shadowMap: { enabled: boolean };
    };
    expect(r.shadowMap.enabled).toBe(false);
  });

  it("moves the camera for each view and back again on reset", () => {
    fresh();
    render(<PresetShell3D document={doc} />);
    // The environment's cube cameras are 90° lenses; the view's is not.
    const position = () =>
      cameras
        .filter((c) => c.fov !== 90)
        .slice(-1)[0]
        .position.clone();
    const aerial = position();

    fresh();
    press("Top");
    expect(pressed("Top")).toBe("true");
    const top = position();
    // Straight over the middle of the 5 × 4 m plan.
    expect(top.x).toBeCloseTo(2.5, 3);
    expect(top.y).toBeGreaterThan(aerial.y);

    fresh();
    press("Front");
    expect(position().z).toBeGreaterThan(4);

    fresh();
    press("3D");
    expect(position().toArray()).toEqual(aerial.toArray());
    fresh();
    press("Reset view");
    expect(position().toArray()).toEqual(aerial.toArray());
  });

  it("saves the picture as a PNG named after the plan", () => {
    fresh();
    render(<PresetShell3D document={doc} />);
    const toDataURL = vi
      .spyOn(HTMLCanvasElement.prototype, "toDataURL")
      .mockReturnValue("data:image/png;base64,AAAA");
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    press("Save image");
    expect(toDataURL).toHaveBeenCalledWith("image/png");
    const link = click.mock.contexts[0] as HTMLAnchorElement;
    expect(link.download).toBe("My-House-3d.png");
    expect(link.href).toBe("data:image/png;base64,AAAA");
  });

  it("shows no controls when there is nothing to draw", () => {
    render(<PresetShell3D document={{ ...doc, rooms: [] }} />);
    expect(screen.queryByRole("button", { name: "Cutaway" })).toBeNull();
    expect(screen.getByText("Add a room to see it in 3D.")).toBeInTheDocument();
  });
});

describe("the 3D view's roof", () => {
  const roofed = { ...doc, roof: undefined } as PresetDocument;
  it("opens whole with the default hip roof on, and the cutaway lifts it off", () => {
    fresh();
    render(<PresetShell3D document={roofed} />);
    expect(pressed("Hip")).toBe("true");
    expect(pressed("Cutaway")).toBe("false");
    expect(byKind("roof").length).toBeGreaterThan(0);

    fresh();
    press("Cutaway");
    expect(byKind("roof")).toHaveLength(0);
    expect(screen.getByText(/Shell from the drawing:/)).toHaveTextContent(
      "lifted off by the cutaway",
    );

    // Picking a roof again is asking to see it.
    fresh();
    press("Hip");
    expect(pressed("Cutaway")).toBe("false");
    expect(byKind("roof").length).toBeGreaterThan(0);
  });

  it("draws a flat roof as a deck and four parapets, and none at all", () => {
    fresh();
    render(<PresetShell3D document={roofed} />);
    fresh();
    press("Flat");
    expect(byKind("roof")).toHaveLength(5);
    fresh();
    press("No roof");
    expect(byKind("roof")).toHaveLength(0);
  });
});
