import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock supabase
vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getUser: vi.fn(),
    },
    storage: {
      from: vi.fn(),
    },
  },
}));

import {
  uploadProductImage,
  isImageUrl,
  listMarketplaceImages,
} from "./storage";
import { supabase } from "@/lib/supabase";

/**
 * A listing photograph either gets a public URL or the seller is told why not.
 *
 * The earlier version of this module answered a missing bucket by writing a
 * base64 data URL into the listing, which is how a listing could save and still
 * show a broken image. That fallback is gone and these tests hold the line.
 */
describe("storage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("asks a visitor to sign in before uploading", async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: null },
    } as unknown as never);

    await expect(uploadProductImage(new File([], "test.jpg"))).rejects.toThrow(
      /sign in/i,
    );
  });

  it("uploads file and returns public URL", async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: "user-123" } },
    } as unknown as never);

    const mockUpload = vi.fn().mockResolvedValue({ error: null });
    const mockGetPublicUrl = vi.fn().mockReturnValue({
      data: { publicUrl: "https://cdn.example.com/image.jpg" },
    });

    vi.mocked(supabase.storage.from).mockReturnValue({
      upload: mockUpload,
      getPublicUrl: mockGetPublicUrl,
    } as unknown as never);

    const file = new File(["content"], "photo.png", { type: "image/png" });
    const url = await uploadProductImage(file);
    expect(url).toBe("https://cdn.example.com/image.jpg");
    expect(mockUpload).toHaveBeenCalledOnce();
  });

  it("stores under the seller's folder, and inside a kind folder", async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: "user-123" } },
    } as unknown as never);

    const mockUpload = vi.fn().mockResolvedValue({ error: null });
    vi.mocked(supabase.storage.from).mockReturnValue({
      upload: mockUpload,
      getPublicUrl: vi
        .fn()
        .mockReturnValue({ data: { publicUrl: "https://cdn.test/x.jpg" } }),
    } as unknown as never);

    await uploadProductImage(
      new File(["c"], "a.jpg", { type: "image/jpeg" }),
      "shops",
    );

    const [path] = mockUpload.mock.calls[0];
    expect(path.startsWith("user-123/shops/")).toBe(true);
  });

  it("refuses a file that is not an image", async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: "user-123" } },
    } as unknown as never);

    await expect(
      uploadProductImage(
        new File(["c"], "notes.pdf", { type: "application/pdf" }),
      ),
    ).rejects.toThrow(/image/i);
  });

  it("explains a policy refusal instead of returning a data URL", async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: "user-456" } },
    } as unknown as never);

    const mockUpload = vi.fn().mockResolvedValue({
      error: { message: "new row violates row-level security policy" },
    });
    vi.mocked(supabase.storage.from).mockReturnValue({
      upload: mockUpload,
      getPublicUrl: vi.fn(),
    } as unknown as never);

    await expect(
      uploadProductImage(new File(["test"], "img.jpg", { type: "image/jpeg" })),
    ).rejects.toThrow(/storage policy/i);
  });

  it("explains any other upload failure too", async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: "user-456" } },
    } as unknown as never);

    vi.mocked(supabase.storage.from).mockReturnValue({
      upload: vi.fn().mockResolvedValue({ error: { message: "network down" } }),
      getPublicUrl: vi.fn(),
    } as unknown as never);

    await expect(
      uploadProductImage(new File(["test"], "img.jpg", { type: "image/jpeg" })),
    ).rejects.toThrow(/network down/i);
  });

  it("lists the gallery as public URLs and skips folders", async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: "user-9" } },
    } as unknown as never);

    // The seller's own folder holds files; the bucket root holds folders.
    const list = vi.fn((folder: string) =>
      Promise.resolve({
        data:
          folder === "user-9"
            ? [
                { name: "one.jpg", id: "1" },
                { name: "two.webp", id: "2" },
              ]
            : [
                { name: "another-seller", id: null },
                { name: "notes.txt", id: "3" },
              ],
        error: null,
      }),
    );

    vi.mocked(supabase.storage.from).mockReturnValue({
      list,
      getPublicUrl: vi.fn((path: string) => ({
        data: { publicUrl: `https://cdn.test/${path}` },
      })),
    } as unknown as never);

    const urls = await listMarketplaceImages();
    expect(urls).toHaveLength(2);
    expect(urls[0]).toContain("one.jpg");
  });

  it("recognises an image address and rejects a page address", () => {
    expect(isImageUrl("https://cdn.test/a.jpg")).toBe(true);
    expect(isImageUrl("https://cdn.test/a.png?v=2")).toBe(true);
    expect(isImageUrl("https://example.com/about")).toBe(false);
    expect(isImageUrl("not a link")).toBe(false);
  });
});
