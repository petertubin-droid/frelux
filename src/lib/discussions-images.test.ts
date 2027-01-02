import { describe, expect, it, vi } from "vitest";
import {
  DISCUSSION_IMAGE_MAX_EDGE,
  fitWithin,
  isSupportedDiscussionImage,
} from "@/lib/discussions-images";

describe("photo sizing", () => {
  it("shrinks a phone photo to the readable edge, keeping the shape", () => {
    expect(fitWithin(4032, 3024)).toEqual({
      width: DISCUSSION_IMAGE_MAX_EDGE,
      height: Math.round((3024 / 4032) * DISCUSSION_IMAGE_MAX_EDGE),
    });
  });

  it("leaves a photo that is already small alone", () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it("handles a portrait photo and a zero-size image", () => {
    expect(fitWithin(1200, 4800)).toEqual({ width: 400, height: 1600 });
    expect(fitWithin(0, 0)).toEqual({ width: 0, height: 0 });
  });
});

describe("photo acceptance", () => {
  it("takes the three formats the bucket allows", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) {
      expect(isSupportedDiscussionImage({ type, size: 1000 }).ok).toBe(true);
    }
  });

  it("refuses a file that is not an image, and a huge one", () => {
    expect(
      isSupportedDiscussionImage({ type: "application/pdf", size: 10 }).error,
    ).toBe("Use a JPG, PNG or webp photo.");
    expect(
      isSupportedDiscussionImage({ type: "image/jpeg", size: 30 * 1024 * 1024 })
        .error,
    ).toMatch(/over 25 MB/);
  });
});

describe("compression falls back instead of refusing the photo", () => {
  it("returns the original blob when the platform has no decoder", async () => {
    const originalBitmap = globalThis.createImageBitmap;
    // @ts-expect-error deliberately removing the platform decoder
    delete globalThis.createImageBitmap;
    const { compressDiscussionImage } =
      await import("@/lib/discussions-images");
    const file = new Blob(["jpeg-bytes"], { type: "image/jpeg" });
    const result = await compressDiscussionImage(file);
    expect(result.blob).toBe(file);
    expect(result.error).toBeNull();
    globalThis.createImageBitmap = originalBitmap;
  });

  it("refuses an unsupported type before doing any work", async () => {
    const { compressDiscussionImage } =
      await import("@/lib/discussions-images");
    const file = new Blob(["pdf"], { type: "application/pdf" });
    const result = await compressDiscussionImage(file);
    expect(result.blob).toBeNull();
    expect(result.error).toBe("Use a JPG, PNG or webp photo.");
  });

  it("draws to a canvas and re-encodes as webp when a decoder exists", async () => {
    const drawImage = vi.fn();
    const toBlob = vi.fn((cb: (b: Blob | null) => void) =>
      cb(new Blob([new Uint8Array(1000)], { type: "image/webp" })),
    );
    const originalCreate = globalThis.createImageBitmap;
    globalThis.createImageBitmap = (async () => ({
      width: 4000,
      height: 3000,
      close: vi.fn(),
    })) as unknown as typeof createImageBitmap;
    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      if (tag !== "canvas") return originalCreateElement(tag);
      return {
        width: 0,
        height: 0,
        getContext: () => ({ drawImage }),
        toBlob,
      } as unknown as HTMLCanvasElement;
    });

    const { compressDiscussionImage } =
      await import("@/lib/discussions-images");
    const file = new Blob([new Uint8Array(5000)], { type: "image/jpeg" });
    const result = await compressDiscussionImage(file);

    expect(drawImage).toHaveBeenCalledOnce();
    expect(result.width).toBe(1600);
    expect(result.height).toBe(1200);
    expect(result.blob?.type).toBe("image/webp");
    expect(result.error).toBeNull();

    globalThis.createImageBitmap = originalCreate;
    vi.restoreAllMocks();
  });
});
