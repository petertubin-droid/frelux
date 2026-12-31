/**
 * The dressed 3D shell, checked without a GPU: the orientation against the
 * drawing, the dollhouse cut, the joinery in each opening and the materials
 * that tell one surface from another.
 */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { emptyPreset, type PresetDocument } from "../preset-document";
import { buildPresetShell, FRAME_M } from "../preset-shell-scene";
import {
  CUT_HEIGHT_M,
  cameraFor,
  cutShell,
  floorFinishFor,
  materialKey,
  materialSpec,
  placeBox,
} from "../shell-style";

type Room = PresetDocument["rooms"][number];
const room = (over: Partial<Room>): Room =>
  ({
    id: "r",
    name: "Room",
    spaceType: "bedroom",
    x: 0,
    y: 0,
    w: 4,
    h: 4,
    ceilingM: 3,
    doors: 0,
    windows: 0,
    floor: 0,
    ...over,
  }) as Room;
const plan = (rooms: Room[]) =>
  ({ ...emptyPreset("Shell", "NG"), rooms }) as PresetDocument;

/** Where a model point lands on screen, -1..1 with +y up. */
function onScreen(
  pose: ReturnType<typeof cameraFor>,
  point: [number, number, number],
) {
  const camera = new THREE.PerspectiveCamera(pose.fov, 1, 0.1, 1000);
  camera.position.set(...pose.position);
  camera.lookAt(...pose.target);
  camera.updateMatrixWorld();
  return new THREE.Vector3(...point).project(camera);
}

describe("the model reads the same way as the drawing", () => {
  it("keeps north at the top and east on the right in the top view", () => {
    // A room in the drawing's north-west and one in its south-east.
    const shell = buildPresetShell(
      plan([room({ id: "nw", x: 0, y: 0 }), room({ id: "se", x: 4, y: 4 })]),
    );
    const slabs = shell.boxes.filter((b) => b.kind === "slab");
    const [nw, se] = slabs.map((s) => placeBox(s).position);
    const pose = cameraFor("top", shell.bounds);
    const a = onScreen(pose, nw);
    const b = onScreen(pose, se);
    expect(a.x).toBeLessThan(b.x); // west is left
    expect(a.y).toBeGreaterThan(b.y); // north is up: not mirrored
  });

  it("turns a rotated room the same way the drawing does", () => {
    // A 4 × 2 room turned 90° clockwise about its centre (2, 1) stands
    // 2 wide and 4 deep: x 1..3, y -1..3 in the drawing.
    const shell = buildPresetShell(
      plan([room({ w: 4, h: 2, rotationDeg: 90 } as Partial<Room>)]),
    );
    const slab = shell.boxes.find((b) => b.kind === "slab")!;
    const placed = placeBox(slab);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(slab.w, slab.h, slab.d));
    mesh.position.set(...placed.position);
    mesh.rotation.y = placed.rotationY;
    mesh.updateMatrixWorld();
    const extent = new THREE.Box3().setFromObject(mesh);
    expect(extent.min.x).toBeCloseTo(1, 3);
    expect(extent.max.x).toBeCloseTo(3, 3);
    expect(extent.min.z).toBeCloseTo(-1, 3);
    expect(extent.max.z).toBeCloseTo(3, 3);
    // And a wall's north-east corner goes where the turn puts it: a point at
    // the room's local north-east (4, 0) turns to (3, 3) in the drawing.
    const corner = new THREE.Vector3(slab.w / 2, 0, -slab.d / 2).applyMatrix4(
      mesh.matrixWorld,
    );
    expect(corner.x).toBeCloseTo(3, 3);
    expect(corner.z).toBeCloseTo(3, 3);
  });

  it("puts the front camera south of the plan and the side camera east", () => {
    const bounds = { widthM: 10, depthM: 8, heightM: 3 };
    expect(cameraFor("front", bounds).position[2]).toBeGreaterThan(8);
    expect(cameraFor("side", bounds).position[0]).toBeGreaterThan(10);
    for (const view of ["aerial", "top", "front", "side"] as const) {
      const pose = cameraFor(view, bounds);
      expect(pose.target[0]).toBe(5);
      expect(pose.target[2]).toBe(4);
    }
  });
});

describe("the dollhouse cut", () => {
  it("trims the top floor's walls at sill height and leaves the slabs", () => {
    const shell = buildPresetShell(plan([room({})]));
    const cut = cutShell(shell);
    const walls = cut.boxes.filter((b) => b.kind !== "slab");
    expect(walls.length).toBeGreaterThan(0);
    for (const wall of walls)
      expect(wall.y + wall.h).toBeLessThanOrEqual(CUT_HEIGHT_M + 0.001);
    expect(cut.boxes.filter((b) => b.kind === "slab")).toEqual(
      shell.boxes.filter((b) => b.kind === "slab"),
    );
    // Lintels sit above the cut, so none are left.
    expect(cut.boxes.some((b) => b.kind === "lintel")).toBe(false);
  });

  it("cuts only the top floor of a duplex", () => {
    const shell = buildPresetShell(
      plan([room({ id: "g" }), room({ id: "u", floor: 1 })]),
    );
    const cut = cutShell(shell);
    // Ground floor walls stand to the 3 m ceiling.
    const ground = cut.boxes.filter((b) => b.kind === "wall" && b.y < 0.01);
    expect(Math.max(...ground.map((b) => b.y + b.h))).toBeCloseTo(3, 3);
    const upper = cut.boxes.filter((b) => b.kind !== "slab" && b.y >= 2.99);
    expect(upper.length).toBeGreaterThan(0);
    for (const box of upper)
      expect(box.y + box.h).toBeLessThanOrEqual(3 + CUT_HEIGHT_M + 0.001);
  });

  it("leaves an empty shell alone", () => {
    const shell = buildPresetShell(plan([]));
    expect(cutShell(shell)).toBe(shell);
  });
});

describe("doors and windows are filled with joinery", () => {
  const withOpenings = () =>
    buildPresetShell(
      plan([
        room({
          openings: [
            {
              id: "w",
              category: "window",
              wall: "north",
              offsetMm: 1000,
              widthMm: 1200,
              heightMm: 1200,
              sillMm: 900,
            },
            {
              id: "d",
              category: "internal_door",
              wall: "south",
              offsetMm: 500,
              widthMm: 900,
              heightMm: 2100,
            },
          ],
        } as Partial<Room>),
      ]),
    );

  it("glazes a window inside a frame that fits the hole", () => {
    const fills = withOpenings().fills.filter((f) => f.category === "window");
    const glass = fills.filter((f) => f.kind === "glass");
    // 1200 mm casement divides at about 600 mm a sash: two sashes, two panes.
    expect(glass).toHaveLength(2);
    // Outer frame: two jambs, a head and a bottom rail, all inside the hole.
    const outer = fills.filter(
      (f) => f.kind === "frame" && (f.w === FRAME_M || f.h === FRAME_M),
    );
    expect(outer.length).toBeGreaterThanOrEqual(4);
    // The sill and the architrave sit on the faces of the wall, round the
    // hole; everything else sits inside it.
    for (const piece of fills.filter(
      (f) => f.kind !== "sill" && f.kind !== "architrave",
    )) {
      expect(piece.x).toBeGreaterThanOrEqual(1 - 1e-6);
      expect(piece.x + piece.w).toBeLessThanOrEqual(2.2 + 1e-6);
      expect(piece.y).toBeGreaterThanOrEqual(0.9 - 1e-6);
      expect(piece.y + piece.h).toBeLessThanOrEqual(2.1 + 1e-6);
    }
    // Glass sits centred in the north wall, which runs along y = 0.
    for (const pane of glass) expect(pane.z + pane.d / 2).toBeCloseTo(0, 3);
    // The light opening less frame, mullion and sash rails is all glass.
    const inner = 1.2 - 2 * FRAME_M;
    const mullion = FRAME_M * 0.8;
    const sash = (inner - mullion) / 2;
    expect(glass[0].w).toBeCloseTo(sash - 2 * FRAME_M * 0.6, 3);
  });

  it("hangs a closed leaf in a door and no glass", () => {
    const fills = withOpenings().fills.filter(
      (f) => f.category === "internal_door",
    );
    expect(fills.filter((f) => f.kind === "glass")).toHaveLength(0);
    const leaf = fills.find((f) => f.kind === "door" && f.d === 0.04)!;
    expect(leaf.y).toBe(0);
    expect(leaf.h).toBeCloseTo(2.1 - FRAME_M, 3);
    expect(leaf.w).toBeCloseTo(0.9 - 2 * FRAME_M, 3);
    expect(fills.filter((f) => f.kind === "frame")).toHaveLength(3);
  });

  it("fills the openings of a turned room too", () => {
    const shell = buildPresetShell(
      plan([
        room({
          rotationDeg: 30,
          openings: [
            {
              id: "w",
              category: "window",
              wall: "east",
              offsetMm: 1000,
              widthMm: 1000,
              heightMm: 1200,
              sillMm: 900,
            },
          ],
        } as Partial<Room>),
      ]),
    );
    const glass = shell.fills.filter((f) => f.kind === "glass");
    // 1000 mm divides into two casement sashes.
    expect(glass).toHaveLength(2);
    expect(shell.fills.every((f) => f.rotY === 30)).toBe(true);
  });

  it("draws nothing for doors and windows only counted, not placed", () => {
    const shell = buildPresetShell(plan([room({ doors: 2, windows: 3 })]));
    expect(shell.fills).toHaveLength(0);
  });
});

describe("surfaces look like what they are", () => {
  it("finishes each floor as the room is used", () => {
    expect(floorFinishFor("bedroom")).toBe("timber");
    expect(floorFinishFor("bathroom")).toBe("tile");
    expect(floorFinishFor("kitchen")).toBe("tile");
    expect(floorFinishFor("garage")).toBe("concrete");
    expect(floorFinishFor("veranda")).toBe("paving");
    expect(floorFinishFor(undefined)).toBe("timber");
    expect(materialSpec("slab", "render", "bathroom").color).not.toBe(
      materialSpec("slab", "render", "bedroom").color,
    );
  });

  it("slabs carry their room's use", () => {
    const shell = buildPresetShell(plan([room({ spaceType: "kitchen" })]));
    expect(shell.boxes.find((b) => b.kind === "slab")!.spaceType).toBe(
      "kitchen",
    );
  });

  it("tells glass, frames and doors apart from walls in the render", () => {
    const wall = materialSpec("wall", "render");
    const glass = materialSpec("glass", "render");
    expect(glass.opacity).toBeLessThan(1);
    expect(glass.transmission).toBeGreaterThan(0);
    expect(glass.edges).toBe(false);
    for (const kind of ["glass", "frame", "door"] as const)
      expect(materialSpec(kind, "render").color).not.toBe(wall.color);
  });

  it("keeps the white model white, glass apart", () => {
    const colours = new Set(
      (["wall", "frame", "door"] as const).map(
        (kind) => materialSpec(kind, "white").color,
      ),
    );
    expect(colours.size).toBe(1);
    expect(materialSpec("glass", "white").opacity).toBeLessThan(1);
    expect(materialSpec("slab", "white", "bathroom").color).toBe(
      materialSpec("slab", "white", "bedroom").color,
    );
  });

  it("shares one material per finish and kind", () => {
    expect(materialKey("slab", "render", "bathroom")).toBe(
      materialKey("slab", "render", "kitchen"),
    );
    expect(materialKey("slab", "render", "bathroom")).not.toBe(
      materialKey("slab", "render", "bedroom"),
    );
    expect(materialKey("slab", "white", "bathroom")).toBe(
      materialKey("slab", "white", "bedroom"),
    );
  });
});
