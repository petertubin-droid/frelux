/**
 * How sharp the 3D view draws (2026-12-31).
 *
 * Standard is the view as it was: screen density up to 2x and a 2048 px sun
 * shadow. HD draws at the screen's full density (up to 3x on a desktop, 2x on
 * a phone so it stays smooth), a 4096 px shadow, sharper textures at grazing
 * angles and ambient occlusion: the soft darkening where walls meet the
 * ground, the eaves and each other, that makes a model read as built. A
 * software renderer never gets ambient occlusion, and draws at 1x: it would
 * crawl.
 */
export interface RenderQualityInput {
  hd: boolean;
  devicePixelRatio: number;
  /** True on a software WebGL renderer (SwiftShader, llvmpipe). */
  softwareGl: boolean;
  /** True on a touch-first screen. */
  coarsePointer: boolean;
}

export interface RenderQuality {
  pixelRatio: number;
  shadowMapSize: number;
  ambientOcclusion: boolean;
  anisotropyCap: number;
  /** Multisample count for the post-processing target. */
  samples: number;
}

const finiteRatio = (value: number) =>
  Number.isFinite(value) && value > 0 ? value : 1;

export function renderQuality(input: RenderQualityInput): RenderQuality {
  const dpr = finiteRatio(input.devicePixelRatio);
  // A software renderer draws every pixel on the CPU: at 2x on a phone-sized
  // panel one frame took seconds. It draws at the panel's own size instead.
  const softwareCap = input.softwareGl ? 1 : Infinity;
  if (!input.hd) {
    return {
      pixelRatio: Math.min(dpr, 2, softwareCap),
      shadowMapSize: 2048,
      ambientOcclusion: false,
      anisotropyCap: 8,
      samples: 0,
    };
  }
  return {
    pixelRatio: Math.min(dpr, input.coarsePointer ? 2 : 3, softwareCap),
    shadowMapSize: input.softwareGl ? 2048 : 4096,
    ambientOcclusion: !input.softwareGl,
    anisotropyCap: 16,
    samples: input.softwareGl ? 0 : 4,
  };
}

/** HD opens on for a desktop pointer and off on a touch screen. */
export function defaultHd(coarsePointer: boolean): boolean {
  return !coarsePointer;
}

/**
 * The pixel size "Save image" draws at. HD saves a 4K picture (3840 px on the
 * long side) whatever the panel's size, keeping the panel's shape; standard
 * saves what the panel shows at its own density.
 */
export function saveImageSize(
  panel: { width: number; height: number },
  hd: boolean,
  pixelRatio: number,
): { width: number; height: number } {
  const w = Math.max(1, Math.round(panel.width));
  const h = Math.max(1, Math.round(panel.height));
  if (!hd) {
    const ratio = finiteRatio(pixelRatio);
    return { width: Math.round(w * ratio), height: Math.round(h * ratio) };
  }
  const longEdge = 3840;
  const scale = longEdge / Math.max(w, h);
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}

/** True when the device's primary pointer is coarse; false when unknown. */
export function isCoarsePointer(): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(pointer: coarse)").matches === true
    );
  } catch {
    return false;
  }
}
