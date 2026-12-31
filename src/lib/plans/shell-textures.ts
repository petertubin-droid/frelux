/**
 * Procedural PBR textures for the Plan Studio 3D building view.
 *
 * Every albedo, bump, roughness, lawn, contact-shadow and sky texture is drawn
 * onto an offscreen HTML5 2D canvas so the studio loads instantly with zero
 * external network assets and zero 404 texture failures. All textures use a
 * deterministic PRNG so surfaces look identical across renders, and callers
 * receive a single `dispose()` method to release GPU memory cleanly.
 *
 * In environments without a 2D canvas context (for example jsdom unit tests),
 * every texture slot gracefully falls back to `null` so geometry, lighting
 * and material contracts still run unchanged.
 */

import * as THREE from "three";

export type LightingMood = "morning" | "noon" | "golden" | "studio";

export interface LightingPreset {
  key: LightingMood;
  label: string;
  exposure: number;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sunGlow: string;
  backdrop: number;
  fogColor: number;
  fogNearFactor: number;
  fogFarFactor: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  hemiFallbackIntensity: number;
  sunColor: number;
  sunIntensity: number;
  /** Offset ratios relative to building span from centre. */
  sunOffset: [number, number, number];
  rimColor: number;
  rimIntensity: number;
  rimOffset: [number, number, number];
  envIntensity: number;
}

export const LIGHTING_MOODS: readonly { key: LightingMood; label: string }[] = [
  { key: "morning", label: "Morning" },
  { key: "noon", label: "Noon" },
  { key: "golden", label: "Golden hour" },
  { key: "studio", label: "Studio" },
];

export const LIGHTING_PRESETS: Record<LightingMood, LightingPreset> = {
  morning: {
    key: "morning",
    label: "Morning",
    exposure: 1.06,
    skyTop: "#5f98d1",
    skyMid: "#a6cae9",
    skyHorizon: "#efeae1",
    sunGlow: "rgba(255, 237, 204, 0.55)",
    backdrop: 0xe6edf4,
    fogColor: 0xe8edf1,
    fogNearFactor: 2.6,
    fogFarFactor: 8.5,
    hemiSky: 0xd8ebff,
    hemiGround: 0xb7aa92,
    hemiIntensity: 0.65,
    hemiFallbackIntensity: 1.15,
    sunColor: 0xffe8c8,
    sunIntensity: 2.55,
    sunOffset: [0.95, 1.05, 0.65],
    rimColor: 0xb8d4f4,
    rimIntensity: 0.55,
    rimOffset: [-0.85, 0.6, -0.7],
    envIntensity: 0.9,
  },
  noon: {
    key: "noon",
    label: "Noon",
    exposure: 1.04,
    skyTop: "#4f8ed1",
    skyMid: "#9ec6ea",
    skyHorizon: "#e9f0f5",
    sunGlow: "rgba(255, 250, 236, 0.45)",
    backdrop: 0xe6eef5,
    fogColor: 0xe6eef4,
    fogNearFactor: 2.8,
    fogFarFactor: 9.0,
    hemiSky: 0xe6f2ff,
    hemiGround: 0xc2b8a3,
    hemiIntensity: 0.62,
    hemiFallbackIntensity: 1.1,
    sunColor: 0xfff8ec,
    sunIntensity: 2.7,
    sunOffset: [0.55, 1.85, 0.55],
    rimColor: 0xc7dcf2,
    rimIntensity: 0.48,
    rimOffset: [-0.8, 0.8, -0.6],
    envIntensity: 0.95,
  },
  golden: {
    key: "golden",
    label: "Golden hour",
    exposure: 1.08,
    skyTop: "#44608c",
    skyMid: "#a6857f",
    skyHorizon: "#f2c69a",
    sunGlow: "rgba(255, 190, 120, 0.72)",
    backdrop: 0xedd3b8,
    fogColor: 0xebd1b7,
    fogNearFactor: 2.4,
    fogFarFactor: 8.0,
    hemiSky: 0xffd7b5,
    hemiGround: 0x7c6855,
    hemiIntensity: 0.58,
    hemiFallbackIntensity: 1.0,
    sunColor: 0xffbe7b,
    sunIntensity: 2.85,
    sunOffset: [1.25, 0.68, 0.52],
    rimColor: 0x8fb0d9,
    rimIntensity: 0.62,
    rimOffset: [-0.9, 0.55, -0.75],
    envIntensity: 0.78,
  },
  studio: {
    key: "studio",
    label: "Studio",
    exposure: 1.04,
    skyTop: "#dde3ea",
    skyMid: "#eceff3",
    skyHorizon: "#f5f6f8",
    sunGlow: "rgba(255, 255, 255, 0.35)",
    backdrop: 0xeef1f4,
    fogColor: 0xeef1f4,
    fogNearFactor: 3.0,
    fogFarFactor: 9.5,
    hemiSky: 0xffffff,
    hemiGround: 0xd0cac0,
    hemiIntensity: 0.65,
    hemiFallbackIntensity: 1.15,
    sunColor: 0xfff6ea,
    sunIntensity: 2.25,
    sunOffset: [0.7, 1.55, 0.5],
    rimColor: 0xdce6f2,
    rimIntensity: 0.45,
    rimOffset: [-0.85, 0.7, -0.6],
    envIntensity: 1.0,
  },
};

export interface SurfaceMaps {
  map: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
}

export interface ArchitecturalTextureSet {
  plaster: SurfaceMaps;
  roofTile: SurfaceMaps;
  roofFlat: SurfaceMaps;
  timber: SurfaceMaps;
  tile: SurfaceMaps;
  concrete: SurfaceMaps;
  paving: SurfaceMaps;
  door: SurfaceMaps;
  lawn: SurfaceMaps;
  /** Facings drawn once per real-size tile; see `TILE_SIZES` in box-uv. */
  brick: SurfaceMaps;
  stone: SurfaceMaps;
  cladding: SurfaceMaps;
  interlock: SurfaceMaps;
  asphalt: SurfaceMaps;
  contactShadow: THREE.CanvasTexture | null;
  sky: THREE.CanvasTexture | null;
  dispose: () => void;
}

/** Deterministic fast PRNG so every render matches identically. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext("2d");
  } catch {
    return null;
  }
  if (!ctx) return null;
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  {
    srgb,
    repeatX = 1,
    repeatY = 1,
    anisotropy = 1,
    clamp = false,
  }: {
    srgb: boolean;
    repeatX?: number;
    repeatY?: number;
    anisotropy?: number;
    clamp?: boolean;
  },
  registry: THREE.Texture[],
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  texture.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  registry.push(texture);
  return texture;
}

function makePlaster(
  anisotropy: number,
  registry: THREE.Texture[],
): SurfaceMaps {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { map: null, bumpMap: null };

  const rand = mulberry32(101);
  albedo.ctx.fillStyle = "#f4f1ec";
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = "#808080";
  bump.ctx.fillRect(0, 0, size, size);

  // Broad trowel mottling for subtle architectural warmth.
  for (let i = 0; i < 60; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 34;
    const shade = rand() > 0.5 ? 248 : 234;
    const grad = albedo.ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${shade},${shade - 3},${shade - 7},0.16)`);
    grad.addColorStop(1, "rgba(244,241,236,0)");
    albedo.ctx.fillStyle = grad;
    albedo.ctx.fillRect(0, 0, size, size);
  }

  // Fine sand aggregate speckle.
  for (let i = 0; i < 1800; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const delta = Math.floor((rand() - 0.5) * 18);
    const c = 240 + delta;
    albedo.ctx.fillStyle = `rgba(${c},${c - 3},${c - 7},0.22)`;
    albedo.ctx.fillRect(x, y, 2, 2);

    const b = 128 + delta * 2;
    bump.ctx.fillStyle = `rgb(${b},${b},${b})`;
    bump.ctx.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeTexture(
      albedo.canvas,
      { srgb: true, repeatX: 2, repeatY: 2, anisotropy },
      registry,
    ),
    bumpMap: finalizeTexture(
      bump.canvas,
      { srgb: false, repeatX: 2, repeatY: 2, anisotropy },
      registry,
    ),
  };
}

function makeRoofTile(
  anisotropy: number,
  registry: THREE.Texture[],
): SurfaceMaps {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { map: null, bumpMap: null };

  const rand = mulberry32(202);
  const cols = 8;
  const rows = 8;
  const cw = size / cols;
  const rh = size / rows;

  albedo.ctx.fillStyle = "#8c422c";
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = "#404040";
  bump.ctx.fillRect(0, 0, size, size);

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset;
      const y = r * rh;
      const tone = (rand() - 0.5) * 20;
      const red = Math.max(0, Math.min(255, Math.round(156 + tone)));
      const green = Math.max(0, Math.min(255, Math.round(74 + tone * 0.6)));
      const blue = Math.max(0, Math.min(255, Math.round(50 + tone * 0.45)));

      const grad = albedo.ctx.createLinearGradient(x, y, x + cw, y);
      grad.addColorStop(0, `rgb(${red - 26},${green - 16},${blue - 12})`);
      grad.addColorStop(0.32, `rgb(${red + 12},${green + 8},${blue + 6})`);
      grad.addColorStop(0.7, `rgb(${red},${green},${blue})`);
      grad.addColorStop(1, `rgb(${red - 30},${green - 18},${blue - 14})`);
      albedo.ctx.fillStyle = grad;
      albedo.ctx.fillRect(x, y, cw - 0.5, rh);

      // Overlap shadow at bottom edge of each tile course.
      albedo.ctx.fillStyle = "rgba(38,16,10,0.45)";
      albedo.ctx.fillRect(x, y + rh - 4, cw, 4);
      albedo.ctx.fillStyle = "rgba(255,212,190,0.16)";
      albedo.ctx.fillRect(x + 2, y + 1, cw - 4, 2);

      // Curved barrel bump profile.
      const bGrad = bump.ctx.createLinearGradient(x, y, x + cw, y);
      bGrad.addColorStop(0, "#303030");
      bGrad.addColorStop(0.45, "#ececec");
      bGrad.addColorStop(1, "#2a2a2a");
      bump.ctx.fillStyle = bGrad;
      bump.ctx.fillRect(x, y, cw, rh - 3);
      bump.ctx.fillStyle = "#181818";
      bump.ctx.fillRect(x, y + rh - 3, cw, 3);
    }
  }

  return {
    map: finalizeTexture(
      albedo.canvas,
      { srgb: true, repeatX: 1, repeatY: 1, anisotropy },
      registry,
    ),
    bumpMap: finalizeTexture(
      bump.canvas,
      { srgb: false, repeatX: 1, repeatY: 1, anisotropy },
      registry,
    ),
  };
}

function makeRoofFlat(
  anisotropy: number,
  registry: THREE.Texture[],
): SurfaceMaps {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { map: null, bumpMap: null };

  const rand = mulberry32(303);
  albedo.ctx.fillStyle = "#7a828c";
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = "#808080";
  bump.ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const d = Math.floor((rand() - 0.5) * 24);
    albedo.ctx.fillStyle = `rgb(${122 + d},${130 + d},${138 + d})`;
    albedo.ctx.fillRect(x, y, 2, 2);
    const b = 128 + d * 2;
    bump.ctx.fillStyle = `rgb(${b},${b},${b})`;
    bump.ctx.fillRect(x, y, 2, 2);
  }

  // Subtle membrane lap seams.
  for (let x = 0; x < size; x += 64) {
    albedo.ctx.fillStyle = "rgba(40,46,54,0.28)";
    albedo.ctx.fillRect(x, 0, 2, size);
    bump.ctx.fillStyle = "#b8b8b8";
    bump.ctx.fillRect(x, 0, 2, size);
  }

  return {
    map: finalizeTexture(
      albedo.canvas,
      { srgb: true, repeatX: 2, repeatY: 2, anisotropy },
      registry,
    ),
    bumpMap: finalizeTexture(
      bump.canvas,
      { srgb: false, repeatX: 2, repeatY: 2, anisotropy },
      registry,
    ),
  };
}

function makeTimber(
  anisotropy: number,
  registry: THREE.Texture[],
): SurfaceMaps {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { map: null, bumpMap: null };

  const rand = mulberry32(404);
  const planks = 6;
  const pw = size / planks;

  albedo.ctx.fillStyle = "#b98e64";
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = "#909090";
  bump.ctx.fillRect(0, 0, size, size);

  for (let p = 0; p < planks; p++) {
    const x = p * pw;
    const tone = (rand() - 0.5) * 24;
    const r = Math.round(196 + tone);
    const g = Math.round(158 + tone * 0.85);
    const b = Math.round(118 + tone * 0.7);
    albedo.ctx.fillStyle = `rgb(${r},${g},${b})`;
    albedo.ctx.fillRect(x, 0, pw, size);

    // Subtle oak grain fibers.
    for (let s = 0; s < 18; s++) {
      const gx = x + rand() * pw;
      const alpha = 0.08 + rand() * 0.1;
      albedo.ctx.fillStyle =
        rand() > 0.45
          ? `rgba(110,72,38,${alpha})`
          : `rgba(235,205,168,${alpha})`;
      albedo.ctx.fillRect(gx, 0, 1 + rand() * 1.5, size);
      bump.ctx.fillStyle = rand() > 0.5 ? "#7a7a7a" : "#9c9c9c";
      bump.ctx.fillRect(gx, 0, 1, size);
    }

    // Horizontal staggered butt joint.
    const jointY = Math.floor(((p * 73 + 31) % size));
    albedo.ctx.fillStyle = "rgba(85,56,30,0.45)";
    albedo.ctx.fillRect(x, jointY, pw, 2);
    bump.ctx.fillStyle = "#2c2c2c";
    bump.ctx.fillRect(x, jointY, pw, 2);

    // Longitudinal plank seam.
    albedo.ctx.fillStyle = "rgba(80,52,28,0.5)";
    albedo.ctx.fillRect(x, 0, 1.5, size);
    bump.ctx.fillStyle = "#242424";
    bump.ctx.fillRect(x, 0, 2, size);
  }

  return {
    map: finalizeTexture(
      albedo.canvas,
      { srgb: true, repeatX: 2, repeatY: 2, anisotropy },
      registry,
    ),
    bumpMap: finalizeTexture(
      bump.canvas,
      { srgb: false, repeatX: 2, repeatY: 2, anisotropy },
      registry,
    ),
  };
}

function makePorcelainTile(
  anisotropy: number,
  registry: THREE.Texture[],
): SurfaceMaps {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { map: null, bumpMap: null };

  const rand = mulberry32(505);
  const grid = 4;
  const cell = size / grid;

  albedo.ctx.fillStyle = "#c8ced4";
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = "#2a2a2a";
  bump.ctx.fillRect(0, 0, size, size);

  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const x = c * cell + 2;
      const y = r * cell + 2;
      const w = cell - 4;
      const v = Math.round(230 + (rand() - 0.5) * 10);
      albedo.ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
      albedo.ctx.fillRect(x, y, w, w);

      // Subtle stone vein.
      albedo.ctx.strokeStyle = "rgba(182,190,198,0.35)";
      albedo.ctx.lineWidth = 1.5;
      albedo.ctx.beginPath();
      albedo.ctx.moveTo(x + rand() * w, y);
      albedo.ctx.quadraticCurveTo(
        x + w * 0.5,
        y + w * (0.25 + rand() * 0.5),
        x + rand() * w,
        y + w,
      );
      albedo.ctx.stroke();

      bump.ctx.fillStyle = "#dadada";
      bump.ctx.fillRect(x, y, w, w);
    }
  }

  return {
    map: finalizeTexture(
      albedo.canvas,
      { srgb: true, repeatX: 2, repeatY: 2, anisotropy },
      registry,
    ),
    bumpMap: finalizeTexture(
      bump.canvas,
      { srgb: false, repeatX: 2, repeatY: 2, anisotropy },
      registry,
    ),
  };
}

function makeConcrete(
  anisotropy: number,
  registry: THREE.Texture[],
): SurfaceMaps {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { map: null, bumpMap: null };

  const rand = mulberry32(606);
  albedo.ctx.fillStyle = "#bdbab4";
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = "#808080";
  bump.ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 45; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 16 + rand() * 40;
    const tone = rand() > 0.5 ? 205 : 165;
    const grad = albedo.ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${tone},${tone - 2},${tone - 5},0.16)`);
    grad.addColorStop(1, "rgba(189,186,180,0)");
    albedo.ctx.fillStyle = grad;
    albedo.ctx.fillRect(0, 0, size, size);
  }

  for (let i = 0; i < 2000; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const d = Math.floor((rand() - 0.5) * 32);
    albedo.ctx.fillStyle = `rgb(${188 + d},${185 + d},${180 + d})`;
    albedo.ctx.fillRect(x, y, 2, 2);
    const b = 128 + d * 2;
    bump.ctx.fillStyle = `rgb(${b},${b},${b})`;
    bump.ctx.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeTexture(
      albedo.canvas,
      { srgb: true, repeatX: 2, repeatY: 2, anisotropy },
      registry,
    ),
    bumpMap: finalizeTexture(
      bump.canvas,
      { srgb: false, repeatX: 2, repeatY: 2, anisotropy },
      registry,
    ),
  };
}

function makePaving(
  anisotropy: number,
  registry: THREE.Texture[],
): SurfaceMaps {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { map: null, bumpMap: null };

  const rand = mulberry32(707);
  const rows = 6;
  const cols = 3;
  const rh = size / rows;
  const cw = size / cols;

  albedo.ctx.fillStyle = "#9d968c";
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = "#2b2b2b";
  bump.ctx.fillRect(0, 0, size, size);

  for (let r = 0; r < rows; r++) {
    const shift = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + shift + 2;
      const y = r * rh + 2;
      const w = cw - 4;
      const h = rh - 4;
      const t = (rand() - 0.5) * 18;
      albedo.ctx.fillStyle = `rgb(${Math.round(202 + t)},${Math.round(148 + t * 0.8)},${Math.round(112 + t * 0.65)})`;
      albedo.ctx.fillRect(x, y, w, h);
      bump.ctx.fillStyle = "#cfcfcf";
      bump.ctx.fillRect(x, y, w, h);
    }
  }

  return {
    map: finalizeTexture(
      albedo.canvas,
      { srgb: true, repeatX: 2, repeatY: 2, anisotropy },
      registry,
    ),
    bumpMap: finalizeTexture(
      bump.canvas,
      { srgb: false, repeatX: 2, repeatY: 2, anisotropy },
      registry,
    ),
  };
}

function makeDoorWood(
  anisotropy: number,
  registry: THREE.Texture[],
): SurfaceMaps {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { map: null, bumpMap: null };

  const rand = mulberry32(808);
  albedo.ctx.fillStyle = "#7b5134";
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = "#808080";
  bump.ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 2) {
    const wave = Math.sin(x * 0.11) * 10 + (rand() - 0.5) * 14;
    const r = Math.max(0, Math.min(255, Math.round(123 + wave)));
    const g = Math.max(0, Math.min(255, Math.round(81 + wave * 0.7)));
    const b = Math.max(0, Math.min(255, Math.round(52 + wave * 0.5)));
    albedo.ctx.fillStyle = `rgb(${r},${g},${b})`;
    albedo.ctx.fillRect(x, 0, 2, size);
    const bv = Math.max(0, Math.min(255, Math.round(128 + wave * 2.2)));
    bump.ctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bump.ctx.fillRect(x, 0, 2, size);
  }

  return {
    map: finalizeTexture(
      albedo.canvas,
      { srgb: true, repeatX: 1, repeatY: 1, anisotropy },
      registry,
    ),
    bumpMap: finalizeTexture(
      bump.canvas,
      { srgb: false, repeatX: 1, repeatY: 1, anisotropy },
      registry,
    ),
  };
}

function makeLawn(
  anisotropy: number,
  registry: THREE.Texture[],
): SurfaceMaps {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { map: null, bumpMap: null };

  const rand = mulberry32(909);
  albedo.ctx.fillStyle = "#8aa574";
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = "#808080";
  bump.ctx.fillRect(0, 0, size, size);

  // Subtle architectural lawn striping.
  for (let x = 0; x < size; x += 32) {
    if ((x / 32) % 2 === 0) {
      albedo.ctx.fillStyle = "rgba(154,182,126,0.22)";
      albedo.ctx.fillRect(x, 0, 32, size);
    }
  }

  // Fine grass blade speckle.
  for (let i = 0; i < 3200; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const d = Math.floor((rand() - 0.5) * 32);
    albedo.ctx.fillStyle = `rgb(${132 + d},${158 + d},${108 + Math.round(d * 0.7)})`;
    albedo.ctx.fillRect(x, y, 2, 2);
    const b = 128 + d * 2;
    bump.ctx.fillStyle = `rgb(${b},${b},${b})`;
    bump.ctx.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeTexture(
      albedo.canvas,
      { srgb: true, repeatX: 20, repeatY: 20, anisotropy },
      registry,
    ),
    bumpMap: finalizeTexture(
      bump.canvas,
      { srgb: false, repeatX: 20, repeatY: 20, anisotropy },
      registry,
    ),
  };
}

const clamp255 = (value: number) => Math.max(0, Math.min(255, Math.round(value)));

/** Pair an albedo and bump canvas as repeat-once textures. */
function tilePair(
  albedo: HTMLCanvasElement,
  bump: HTMLCanvasElement,
  anisotropy: number,
  registry: THREE.Texture[],
): SurfaceMaps {
  return {
    map: finalizeTexture(albedo, { srgb: true, anisotropy }, registry),
    bumpMap: finalizeTexture(bump, { srgb: false, anisotropy }, registry),
  };
}

/**
 * Red facing brick in stretcher bond: four bricks across and eight courses up
 * per tile, mortar joints recessed in the bump map, each brick fired a little
 * differently.
 */
function makeBrick(anisotropy: number, registry: THREE.Texture[]): SurfaceMaps {
  const size = 512;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { map: null, bumpMap: null };
  const rand = mulberry32(1201);
  const cols = 4;
  const rows = 8;
  const bw = size / cols;
  const bh = size / rows;
  const joint = Math.max(3, Math.round(size * 0.012));
  albedo.ctx.fillStyle = "#c9c1b4";
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = "#303030";
  bump.ctx.fillRect(0, 0, size, size);
  for (let r = 0; r < rows; r++) {
    const shift = r % 2 === 0 ? 0 : bw / 2;
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + shift + joint / 2;
      const y = r * bh + joint / 2;
      const w = bw - joint;
      const h = bh - joint;
      const tone = (rand() - 0.5) * 34;
      const burnt = rand() < 0.12 ? -28 : 0;
      albedo.ctx.fillStyle = `rgb(${clamp255(164 + tone + burnt)},${clamp255(74 + tone * 0.55 + burnt * 0.6)},${clamp255(56 + tone * 0.45 + burnt * 0.5)})`;
      albedo.ctx.fillRect(x, y, w, h);
      bump.ctx.fillStyle = "#c8c8c8";
      bump.ctx.fillRect(x, y, w, h);
      // Surface speckle and small chips on the face of each brick.
      for (let i = 0; i < 26; i++) {
        const sx = x + rand() * w;
        const sy = y + rand() * h;
        const d = (rand() - 0.5) * 40;
        albedo.ctx.fillStyle = `rgba(${clamp255(150 + d)},${clamp255(66 + d * 0.5)},${clamp255(48 + d * 0.4)},0.6)`;
        albedo.ctx.fillRect(sx, sy, 2, 2);
        bump.ctx.fillStyle = `rgb(${clamp255(200 + d)},${clamp255(200 + d)},${clamp255(200 + d)})`;
        bump.ctx.fillRect(sx, sy, 2, 2);
      }
    }
  }
  return tilePair(albedo.canvas, bump.canvas, anisotropy, registry);
}

/** Coursed natural stone: rows of different heights, pieces of different lengths. */
function makeStone(anisotropy: number, registry: THREE.Texture[]): SurfaceMaps {
  const size = 512;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { map: null, bumpMap: null };
  const rand = mulberry32(1303);
  albedo.ctx.fillStyle = "#8f877b";
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = "#262626";
  bump.ctx.fillRect(0, 0, size, size);
  // Course heights that add up to the tile exactly so it repeats seamlessly.
  const courses = [0.17, 0.12, 0.2, 0.14, 0.19, 0.18];
  const joint = 5;
  let y = 0;
  for (const share of courses) {
    const h = Math.round(share * size);
    let x = -Math.round(rand() * 60);
    while (x < size) {
      const w = Math.round(size * (0.12 + rand() * 0.16));
      const tone = (rand() - 0.5) * 46;
      const warm = rand() * 18;
      const fill = `rgb(${clamp255(196 + tone + warm)},${clamp255(184 + tone + warm * 0.6)},${clamp255(164 + tone)})`;
      // Draw wrapped across the right edge as well, so the tile repeats.
      for (const ox of [0, size]) {
        albedo.ctx.fillStyle = fill;
        albedo.ctx.fillRect(x - ox + joint / 2, y + joint / 2, w - joint, h - joint);
        bump.ctx.fillStyle = `rgb(${clamp255(180 + tone)},${clamp255(180 + tone)},${clamp255(180 + tone)})`;
        bump.ctx.fillRect(x - ox + joint / 2, y + joint / 2, w - joint, h - joint);
      }
      for (let i = 0; i < 40; i++) {
        const sx = x + joint + rand() * (w - joint * 2);
        const sy = y + joint + rand() * (h - joint * 2);
        const d = (rand() - 0.5) * 50;
        albedo.ctx.fillStyle = `rgba(${clamp255(170 + d)},${clamp255(160 + d)},${clamp255(140 + d)},0.55)`;
        albedo.ctx.fillRect(sx, sy, 3, 3);
        bump.ctx.fillStyle = `rgb(${clamp255(170 + d * 1.5)},${clamp255(170 + d * 1.5)},${clamp255(170 + d * 1.5)})`;
        bump.ctx.fillRect(sx, sy, 3, 3);
      }
      x += w;
    }
    y += h;
  }
  return tilePair(albedo.canvas, bump.canvas, anisotropy, registry);
}

/** Vertical timber board cladding: eight boards, shadow gaps, grain along the board. */
function makeCladding(anisotropy: number, registry: THREE.Texture[]): SurfaceMaps {
  const width = 512;
  const height = 1024;
  const albedo = makeCanvas(width, height);
  const bump = makeCanvas(width, height);
  if (!albedo || !bump) return { map: null, bumpMap: null };
  const rand = mulberry32(1409);
  const boards = 8;
  const bw = width / boards;
  const gap = 4;
  albedo.ctx.fillStyle = "#2a1d14";
  albedo.ctx.fillRect(0, 0, width, height);
  bump.ctx.fillStyle = "#1e1e1e";
  bump.ctx.fillRect(0, 0, width, height);
  for (let b = 0; b < boards; b++) {
    const x0 = b * bw + gap / 2;
    const tone = (rand() - 0.5) * 26;
    for (let x = 0; x < bw - gap; x += 2) {
      const grain = Math.sin((x + b * 13) * 0.35) * 7 + (rand() - 0.5) * 10;
      albedo.ctx.fillStyle = `rgb(${clamp255(150 + tone + grain)},${clamp255(106 + tone * 0.8 + grain * 0.7)},${clamp255(70 + tone * 0.6 + grain * 0.5)})`;
      albedo.ctx.fillRect(x0 + x, 0, 2, height);
      const g = clamp255(176 + grain * 2);
      bump.ctx.fillStyle = `rgb(${g},${g},${g})`;
      bump.ctx.fillRect(x0 + x, 0, 2, height);
    }
    // A few knots up each board.
    for (let k = 0; k < 3; k++) {
      const ky = rand() * height;
      const kx = x0 + 6 + rand() * (bw - gap - 12);
      albedo.ctx.fillStyle = "rgba(70,44,26,0.55)";
      albedo.ctx.fillRect(kx, ky, 6, 9);
    }
  }
  return tilePair(albedo.canvas, bump.canvas, anisotropy, registry);
}

/** Interlocking concrete pavers in herringbone, the common driveway finish. */
function makeInterlock(anisotropy: number, registry: THREE.Texture[]): SurfaceMaps {
  const size = 512;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { map: null, bumpMap: null };
  const rand = mulberry32(1511);
  // Eight units of 64 px: a paver is two units by one, laid in herringbone.
  const unit = size / 8;
  const joint = 3;
  albedo.ctx.fillStyle = "#6f675d";
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = "#2a2a2a";
  bump.ctx.fillRect(0, 0, size, size);
  const paver = (x: number, y: number, w: number, h: number) => {
    const tone = (rand() - 0.5) * 30;
    const red = rand() < 0.3 ? 22 : 0;
    const fill = `rgb(${clamp255(168 + tone + red)},${clamp255(156 + tone)},${clamp255(140 + tone - red * 0.4)})`;
    for (const ox of [0, -size]) {
      for (const oy of [0, -size]) {
        albedo.ctx.fillStyle = fill;
        albedo.ctx.fillRect(x + ox + joint / 2, y + oy + joint / 2, w - joint, h - joint);
        bump.ctx.fillStyle = "#c4c4c4";
        bump.ctx.fillRect(x + ox + joint / 2, y + oy + joint / 2, w - joint, h - joint);
      }
    }
  };
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col += 2) {
      // Alternating horizontal and vertical pairs, stepped one unit per row.
      const x = ((col + row) % 8) * unit;
      const y = row * unit;
      if ((col / 2 + row) % 2 === 0) paver(x, y, unit * 2, unit);
      else {
        paver(x, y, unit, unit);
        paver(x + unit, y, unit, unit);
      }
    }
  }
  return tilePair(albedo.canvas, bump.canvas, anisotropy, registry);
}

/** Road asphalt: dark aggregate speckle. */
function makeAsphalt(anisotropy: number, registry: THREE.Texture[]): SurfaceMaps {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { map: null, bumpMap: null };
  const rand = mulberry32(1613);
  albedo.ctx.fillStyle = "#4a4c4f";
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = "#808080";
  bump.ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 5200; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const d = (rand() - 0.5) * 60;
    albedo.ctx.fillStyle = `rgb(${clamp255(76 + d)},${clamp255(78 + d)},${clamp255(82 + d)})`;
    albedo.ctx.fillRect(x, y, 2, 2);
    bump.ctx.fillStyle = `rgb(${clamp255(128 + d * 2)},${clamp255(128 + d * 2)},${clamp255(128 + d * 2)})`;
    bump.ctx.fillRect(x, y, 2, 2);
  }
  return tilePair(albedo.canvas, bump.canvas, anisotropy, registry);
}

function makeContactShadow(
  registry: THREE.Texture[],
): THREE.CanvasTexture | null {
  const size = 256;
  const surface = makeCanvas(size, size);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.14,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, "rgba(24, 30, 38, 0.36)");
  grad.addColorStop(0.55, "rgba(24, 30, 38, 0.16)");
  grad.addColorStop(1, "rgba(24, 30, 38, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(
    canvas,
    { srgb: true, clamp: true },
    registry,
  );
}

function makeSkyTexture(
  preset: LightingPreset,
  registry: THREE.Texture[],
): THREE.CanvasTexture | null {
  const surface = makeCanvas(1024, 512);
  if (!surface) return null;
  const { canvas, ctx } = surface;
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, preset.skyTop);
  grad.addColorStop(0.38, preset.skyMid);
  grad.addColorStop(0.56, preset.skyHorizon);
  grad.addColorStop(1, preset.skyHorizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle warm sun haze on the horizon.
  const sunGrad = ctx.createRadialGradient(
    canvas.width * 0.72,
    canvas.height * 0.42,
    8,
    canvas.width * 0.72,
    canvas.height * 0.42,
    260,
  );
  sunGrad.addColorStop(0, preset.sunGlow);
  sunGrad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Soft fair-weather clouds in the upper sky, never in studio light.
  if (preset.key !== "studio") {
    const rand = mulberry32(4242);
    for (let i = 0; i < 9; i++) {
      const cx = rand() * canvas.width;
      const cy = canvas.height * (0.12 + rand() * 0.26);
      const r = 18 + rand() * 34;
      for (let puff = 0; puff < 4; puff++) {
        const px = cx + (puff - 1.5) * r * 0.8;
        const py = cy + (rand() - 0.5) * r * 0.3;
        const cloud = ctx.createRadialGradient(px, py, 1, px, py, r);
        cloud.addColorStop(0, "rgba(255,255,255,0.42)");
        cloud.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = cloud;
        ctx.fillRect(px - r, py - r, r * 2, r * 2);
      }
    }
  }

  return finalizeTexture(
    canvas,
    { srgb: true, clamp: true },
    registry,
  );
}

export function createArchitecturalTextures(
  anisotropy = 1,
  lighting: LightingMood = "morning",
): ArchitecturalTextureSet {
  const registry: THREE.Texture[] = [];
  const safeAniso = Math.max(1, Math.min(anisotropy || 1, 16));
  const preset = LIGHTING_PRESETS[lighting];

  const plaster = makePlaster(safeAniso, registry);
  const roofTile = makeRoofTile(safeAniso, registry);
  const roofFlat = makeRoofFlat(safeAniso, registry);
  const timber = makeTimber(safeAniso, registry);
  const tile = makePorcelainTile(safeAniso, registry);
  const concrete = makeConcrete(safeAniso, registry);
  const paving = makePaving(safeAniso, registry);
  const door = makeDoorWood(safeAniso, registry);
  const lawn = makeLawn(safeAniso, registry);
  const brick = makeBrick(safeAniso, registry);
  const stone = makeStone(safeAniso, registry);
  const cladding = makeCladding(safeAniso, registry);
  const interlock = makeInterlock(safeAniso, registry);
  const asphalt = makeAsphalt(safeAniso, registry);
  const contactShadow = makeContactShadow(registry);
  const sky = makeSkyTexture(preset, registry);

  return {
    plaster,
    roofTile,
    roofFlat,
    timber,
    tile,
    concrete,
    paving,
    door,
    lawn,
    brick,
    stone,
    cladding,
    interlock,
    asphalt,
    contactShadow,
    sky,
    dispose: () => {
      for (const tex of registry) {
        tex.dispose();
      }
      registry.length = 0;
    },
  };
}
