/** HD and Standard drawing settings for the 3D view. */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  defaultHd,
  isCoarsePointer,
  renderQuality,
  saveImageSize,
} from "@/lib/plans/render-quality";

const base = { hd: true, devicePixelRatio: 3, softwareGl: false, coarsePointer: false };

describe("renderQuality", () => {
  it("keeps Standard as the view always was", () => {
    expect(renderQuality({ ...base, hd: false })).toEqual({
      pixelRatio: 2,
      shadowMapSize: 2048,
      ambientOcclusion: false,
      anisotropyCap: 8,
      samples: 0,
    });
    expect(renderQuality({ ...base, hd: false, devicePixelRatio: 1 }).pixelRatio).toBe(1);
  });

  it("draws HD at full density, a finer shadow and ambient occlusion", () => {
    expect(renderQuality(base)).toEqual({
      pixelRatio: 3,
      shadowMapSize: 4096,
      ambientOcclusion: true,
      anisotropyCap: 16,
      samples: 4,
    });
  });

  it("caps HD at 2x on a touch screen so a phone stays smooth", () => {
    expect(renderQuality({ ...base, coarsePointer: true }).pixelRatio).toBe(2);
    expect(renderQuality({ ...base, coarsePointer: true, devicePixelRatio: 1.5 }).pixelRatio).toBe(1.5);
  });

  it("never runs ambient occlusion on a software renderer", () => {
    const q = renderQuality({ ...base, softwareGl: true });
    expect(q.ambientOcclusion).toBe(false);
    expect(q.samples).toBe(0);
    expect(q.shadowMapSize).toBe(2048);
  });

  it("draws at 1x on a software renderer, in HD and Standard", () => {
    expect(renderQuality({ ...base, softwareGl: true }).pixelRatio).toBe(1);
    expect(renderQuality({ ...base, softwareGl: true, hd: false }).pixelRatio).toBe(1);
    expect(renderQuality({ ...base, softwareGl: true, devicePixelRatio: 0.5 }).pixelRatio).toBe(0.5);
  });

  it("treats a missing or broken pixel ratio as 1", () => {
    for (const devicePixelRatio of [0, -2, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(renderQuality({ ...base, devicePixelRatio }).pixelRatio).toBe(1);
      expect(renderQuality({ ...base, hd: false, devicePixelRatio }).pixelRatio).toBe(1);
    }
  });
});

describe("saveImageSize", () => {
  it("saves HD at 3840 px on the long side, keeping the panel's shape", () => {
    expect(saveImageSize({ width: 960, height: 480 }, true, 2)).toEqual({ width: 3840, height: 1920 });
    expect(saveImageSize({ width: 400, height: 800 }, true, 1)).toEqual({ width: 1920, height: 3840 });
  });

  it("saves Standard at what the panel shows", () => {
    expect(saveImageSize({ width: 960, height: 480 }, false, 2)).toEqual({ width: 1920, height: 960 });
    expect(saveImageSize({ width: 0, height: 0 }, false, 1)).toEqual({ width: 1, height: 1 });
  });
});

describe("HD default", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("opens on for a mouse and off for a touch screen", () => {
    expect(defaultHd(false)).toBe(true);
    expect(defaultHd(true)).toBe(false);
  });

  it("reads the pointer, and treats a missing or failing matchMedia as a mouse", () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q === "(pointer: coarse)" }));
    expect(isCoarsePointer()).toBe(true);
    vi.stubGlobal("matchMedia", () => {
      throw new Error("no media queries");
    });
    expect(isCoarsePointer()).toBe(false);
    vi.stubGlobal("matchMedia", undefined);
    expect(isCoarsePointer()).toBe(false);
  });
});
