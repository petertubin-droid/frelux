/**
 * Compulsory Pro Connect profile photo: the file rules, the "has a photo"
 * test that both search-visibility checks share, and the upload that saves
 * the photo's address on the profile.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const upload = vi.fn();
const getPublicUrl = vi.fn();
const eq = vi.fn();
const update = vi.fn(() => ({ eq }));
vi.mock("@/lib/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: {
    storage: { from: vi.fn(() => ({ upload, getPublicUrl })) },
    from: vi.fn(() => ({ update })),
  },
}));

import {
  checkProfilePhoto,
  hasProfilePhoto,
  uploadProProfilePhoto,
  PROFILE_PHOTO_MAX_BYTES,
} from "@/lib/pro-profile-photo";
import { supabase } from "@/lib/supabase";

const file = (type: string, size = 1000) => {
  const f = new File(["x"], "a", { type });
  Object.defineProperty(f, "size", { value: size });
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
  upload.mockResolvedValue({ error: null });
  getPublicUrl.mockReturnValue({
    data: { publicUrl: "https://cdn.example.com/p1/profile-photo.jpg" },
  });
  eq.mockResolvedValue({ error: null });
});

describe("hasProfilePhoto", () => {
  it("only counts a non-empty https address, like the database rule", () => {
    expect(
      hasProfilePhoto({ profile_image_url: "https://cdn.example.com/a.jpg" }),
    ).toBe(true);
    expect(
      hasProfilePhoto({
        profile_image_url: "  https://cdn.example.com/a.jpg ",
      }),
    ).toBe(true);
    for (const v of [
      null,
      undefined,
      "",
      "   ",
      "http://cdn.example.com/a.jpg",
      "javascript:alert(1)",
      "https://",
    ])
      expect(hasProfilePhoto({ profile_image_url: v as string | null })).toBe(
        false,
      );
    expect(hasProfilePhoto(null)).toBe(false);
  });
});

describe("checkProfilePhoto", () => {
  it("requires a file", () => expect(checkProfilePhoto(null)).toBe("missing"));
  it("accepts the storage bucket's image types", () => {
    for (const t of [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
      "image/gif",
    ])
      expect(checkProfilePhoto(file(t))).toBeNull();
  });
  it("refuses other types and files over 10 MB", () => {
    expect(checkProfilePhoto(file("image/svg+xml"))).toBe("type");
    expect(checkProfilePhoto(file("application/pdf"))).toBe("type");
    expect(
      checkProfilePhoto(file("image/png", PROFILE_PHOTO_MAX_BYTES + 1)),
    ).toBe("size");
    expect(
      checkProfilePhoto(file("image/png", PROFILE_PHOTO_MAX_BYTES)),
    ).toBeNull();
  });
});

describe("uploadProProfilePhoto", () => {
  it("uploads into the profile's own folder and saves the public address", async () => {
    const url = await uploadProProfilePhoto("p1", file("image/png"));
    expect(url).toBe("https://cdn.example.com/p1/profile-photo.jpg");
    expect(supabase.storage.from).toHaveBeenCalledWith("pro-portfolio");
    const [path, , opts] = upload.mock.calls[0];
    expect(path).toMatch(/^p1\/profile-photo-\d+-[a-z0-9]+\.png$/);
    expect(opts).toMatchObject({ contentType: "image/png", upsert: false });
    expect(supabase.from).toHaveBeenCalledWith("pro_profiles");
    expect(update).toHaveBeenCalledWith({ profile_image_url: url });
    expect(eq).toHaveBeenCalledWith("id", "p1");
  });

  it("refuses a bad file without touching storage", async () => {
    await expect(
      uploadProProfilePhoto("p1", file("text/plain")),
    ).rejects.toThrow("profile-photo-type");
    expect(upload).not.toHaveBeenCalled();
  });

  it("does not save the profile when the upload fails", async () => {
    upload.mockResolvedValue({ error: { message: "denied" } });
    await expect(
      uploadProProfilePhoto("p1", file("image/jpeg")),
    ).rejects.toThrow("profile-photo-upload");
    expect(update).not.toHaveBeenCalled();
  });

  it("reports a failed profile save", async () => {
    eq.mockResolvedValue({ error: { message: "rls" } });
    await expect(
      uploadProProfilePhoto("p1", file("image/jpeg")),
    ).rejects.toThrow("profile-photo-save");
  });
});
