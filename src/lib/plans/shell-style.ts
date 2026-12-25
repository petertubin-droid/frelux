/**
 * How the 3D shell is dressed, worked out headless so it can be tested.
 *
 * The look follows architectural presentation models rather than a game: a
 * "dollhouse" cut through the walls at sill height so every room reads from
 * above, physically based materials (matte plaster walls, a floor finished as
 * the room is used, clear glass in the windows, timber door leaves), soft
 * daylight from an environment with one sun for shadows, and filmic tone
 * mapping. Three finishes switch between that render, a white study model, and
 * a line drawing, which is how architects present the same model.
 */

import type { SpaceType } from "@/lib/measurement/types";
import type {
  PresetShell,
  ShellBox,
  ShellBoxKind,
  ShellFill,
  ShellFillKind,
} from "./preset-shell-scene";

export type ShellFinish = "render" | "white" | "lines";
export type ShellView = "aerial" | "top" | "front" | "side";

export const SHELL_FINISHES: readonly { key: ShellFinish; label: string }[] = [
  { key: "render", label: "Render" },
  { key: "white", label: "White model" },
  { key: "lines", label: "Lines" },
];

export const SHELL_VIEWS: readonly { key: ShellView; label: string }[] = [
  { key: "aerial", label: "3D" },
  { key: "top", label: "Top" },
  { key: "front", label: "Front" },
  { key: "side", label: "Side" },
];

/** Where the dollhouse cut runs, above each floor: just over a window sill
 *  and below the heads, so walls, doorways and window openings all read. */
export const CUT_HEIGHT_M = 1.35;

export type FloorFinish = "timber" | "tile" | "concrete" | "paving";

/** The floor a room is usually finished in. */
export function floorFinishFor(spaceType: SpaceType | undefined): FloorFinish {
  switch (spaceType) {
    case "bathroom":
    case "toilet":
    case "kitchen":
      return "tile";
    case "garage":
    case "store":
      return "concrete";
    case "balcony":
    case "veranda":
    case "sitout":
    case "terrace":
    case "porch":
      return "paving";
    default:
      return "timber";
  }
}

export interface MaterialSpec {
  /** sRGB hex. */
  color: number;
  roughness: number;
  metalness: number;
  /** Below 1 the surface is see-through. */
  opacity: number;
  /** Glass transmits light rather than fading out. */
  transmission: number;
  /** Whether the surface takes an outline. */
  edges: boolean;
}

const FLOOR_COLOURS: Record<FloorFinish, { color: number; roughness: number }> =
  {
    // Light oak, glazed porcelain, sealed screed, terracotta paving.
    timber: { color: 0xc8a27a, roughness: 0.62 },
    tile: { color: 0xe6e9ec, roughness: 0.28 },
    concrete: { color: 0xb5b3ae, roughness: 0.85 },
    paving: { color: 0xc98f6b, roughness: 0.8 },
  };

/**
 * One surface's material. Slabs take the room's floor finish in the render;
 * the white model is all plaster with only glass told apart; the line drawing
 * is white paper with every edge drawn.
 */
export function materialSpec(
  kind: ShellBoxKind | ShellFillKind,
  finish: ShellFinish,
  spaceType?: SpaceType,
): MaterialSpec {
  const base: MaterialSpec = {
    color: 0xf4f1ec,
    roughness: 0.9,
    metalness: 0,
    opacity: 1,
    transmission: 0,
    edges: true,
  };
  if (kind === "glass") {
    return {
      ...base,
      color: finish === "render" ? 0xbfdcef : 0xdbe7ef,
      roughness: 0.05,
      opacity: finish === "lines" ? 0.15 : 0.32,
      transmission: finish === "render" ? 0.9 : 0,
      edges: false,
    };
  }
  if (finish === "lines") return { ...base, color: 0xffffff, roughness: 1 };
  if (finish === "white") {
    return {
      ...base,
      color:
        kind === "slab" ? 0xe9e7e3 : kind === "lintel" ? 0xf0eeea : 0xf7f6f3,
      roughness: 0.95,
    };
  }
  switch (kind) {
    case "slab": {
      const floor = FLOOR_COLOURS[floorFinishFor(spaceType)];
      return { ...base, ...floor };
    }
    case "lintel":
      return { ...base, color: 0xebe6de, roughness: 0.9 };
    case "frame":
      // Powder-coated charcoal aluminium.
      return { ...base, color: 0x3b4048, roughness: 0.45, metalness: 0.35 };
    case "door":
      // Walnut veneer.
      return { ...base, color: 0x7a5236, roughness: 0.55 };
    case "handle":
      // Brushed stainless steel.
      return {
        ...base,
        color: 0xc9ccd1,
        roughness: 0.3,
        metalness: 0.9,
        edges: false,
      };
    case "sill":
      // Precast concrete sill.
      return { ...base, color: 0xd9d4cb, roughness: 0.8 };
    case "column":
      // Rendered and painted pier, a shade off the walls.
      return { ...base, color: 0xefebe4, roughness: 0.85 };
    case "rail":
      // Painted mild-steel balustrade.
      return { ...base, color: 0x2f343b, roughness: 0.5, metalness: 0.4 };
    case "step":
      // Terrazzo tread.
      return { ...base, color: 0xbdb7ad, roughness: 0.75 };
    default:
      // Warm white plaster.
      return base;
  }
}

/** A stable key for sharing one material across every surface that uses it. */
export const materialKey = (
  kind: ShellBoxKind | ShellFillKind,
  finish: ShellFinish,
  spaceType?: SpaceType,
) =>
  kind === "slab" && finish === "render"
    ? `slab:${floorFinishFor(spaceType)}:${finish}`
    : `${kind}:${finish}`;

/** Outline colour and strength for each finish. */
export function edgeStyle(finish: ShellFinish): {
  color: number;
  opacity: number;
} {
  if (finish === "lines") return { color: 0x1f2937, opacity: 1 };
  if (finish === "white") return { color: 0x6b7280, opacity: 0.35 };
  return { color: 0x475569, opacity: 0.18 };
}

/**
 * The shell cut like a dollhouse: every box on the top floor is trimmed at
 * the cut height above that floor, so the rooms read from above, while the
 * floors below stand whole. A box wholly above the cut is left out; one the
 * cut runs through stops at it. Slabs are never cut.
 */
export function cutShell(
  shell: PresetShell,
  heightM = CUT_HEIGHT_M,
): PresetShell {
  const slabs = shell.boxes.filter((box) => box.kind === "slab");
  if (slabs.length === 0) return shell;
  const topFloorBase = Math.max(...slabs.map((slab) => slab.y + slab.h));
  const cutY = topFloorBase + heightM;
  const trim = <T extends ShellBox | ShellFill>(box: T): T | null => {
    if (box.kind === "slab" || box.y < topFloorBase - 0.001) return box;
    if (box.y >= cutY - 0.001) return null;
    if (box.y + box.h <= cutY + 0.001) return box;
    return { ...box, h: Math.round((cutY - box.y) * 1000) / 1000 };
  };
  return {
    ...shell,
    boxes: shell.boxes.map(trim).filter((b): b is ShellBox => b !== null),
    fills: shell.fills.map(trim).filter((b): b is ShellFill => b !== null),
  };
}

/**
 * Where a box stands in model space, and how it is turned.
 *
 * Model space is three.js's: x across, y up, z toward the viewer. Looking down
 * with north at the top of the screen, the screen's up is -z, so the drawing's
 * y (down the page, to the south) is the model's +z. Mapping it to -z, as the
 * first version did, drew the plan mirrored north to south. A plan angle turns
 * clockwise on the page; about y-up that is a negative turn.
 */
export function placeBox(box: ShellBox | ShellFill): {
  position: [number, number, number];
  rotationY: number;
} {
  return {
    position: [box.x + box.w / 2, box.y + box.h / 2, box.z + box.d / 2],
    rotationY: box.rotY ? -(box.rotY * Math.PI) / 180 : 0,
  };
}

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  /** Field of view; the plan view uses a long lens so it reads as a plan. */
  fov: number;
}

/**
 * Where the camera stands for each view. Distances follow the plan's size so
 * a bungalow and a mansion both fill the panel. Front looks at the south face
 * (the bottom of the drawing), side at the east face.
 */
export function cameraFor(
  view: ShellView,
  bounds: PresetShell["bounds"],
): CameraPose {
  const w = Math.max(bounds.widthM, 1);
  const d = Math.max(bounds.depthM, 1);
  const h = Math.max(bounds.heightM, 2.4);
  const span = Math.max(w, d, 3);
  const cx = w / 2;
  const cz = d / 2;
  switch (view) {
    case "top":
      // From high above, a hair to the south so north stays at the top.
      return {
        position: [cx, span * 3.4, cz + 0.001],
        target: [cx, 0, cz],
        fov: 20,
      };
    case "front":
      return {
        position: [cx, h * 0.6, d + span * 1.6],
        target: [cx, h * 0.35, cz],
        fov: 35,
      };
    case "side":
      return {
        position: [w + span * 1.6, h * 0.6, cz],
        target: [cx, h * 0.35, cz],
        fov: 35,
      };
    default:
      // A three-quarter bird's-eye from the south-east, the usual
      // presentation angle.
      return {
        position: [cx + span * 0.95, span * 1.05, cz + span * 0.95],
        target: [cx, Math.min(h, 3) / 3, cz],
        fov: 35,
      };
  }
}
