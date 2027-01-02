/**
 * Dashboard profile-photo card: tells a professional without a photo that
 * they are hidden from search, uploads a new photo, and recovers from a
 * refused file or a failed upload.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t: (k: string) => k, language: "en" }),
}));
const uploadProProfilePhoto = vi.fn();
vi.mock("@/lib/pro-profile-photo", async (orig) => ({
  ...(await orig<typeof import("@/lib/pro-profile-photo")>()),
  uploadProProfilePhoto: (id: string, f: File) => uploadProProfilePhoto(id, f),
}));

import { ProfilePhotoCard } from "./ProfilePhoto";

const img = (type = "image/jpeg", size = 500) => {
  const f = new File(["x"], "me.jpg", { type });
  Object.defineProperty(f, "size", { value: size });
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
  uploadProProfilePhoto.mockResolvedValue("https://cdn.example.com/p1/new.jpg");
});

describe("ProfilePhotoCard", () => {
  it("warns a professional without a photo that they are hidden from search", () => {
    render(
      <ProfilePhotoCard profileId="p1" photoUrl={null} onUploaded={() => {}} />,
    );
    const card = document.getElementById("profile-photo")!;
    expect(card).toBeTruthy();
    expect(card.textContent).toMatch(/A photo is required/);
    expect(card.textContent).toMatch(/hidden from Google and AI search/);
    expect(screen.getByRole("button", { name: /Upload photo/ })).toBeTruthy();
  });

  it("shows the photo and offers to change it when one is on file", () => {
    render(
      <ProfilePhotoCard
        profileId="p1"
        photoUrl="https://cdn.example.com/p1/me.jpg"
        onUploaded={() => {}}
      />,
    );
    expect(screen.getByAltText("Your profile photo").getAttribute("src")).toBe(
      "https://cdn.example.com/p1/me.jpg",
    );
    expect(screen.getByRole("button", { name: /Change photo/ })).toBeTruthy();
    expect(screen.queryByText(/hidden from Google/)).toBeNull();
  });

  it("uploads a chosen photo and reports it saved", async () => {
    const onUploaded = vi.fn();
    render(
      <ProfilePhotoCard
        profileId="p1"
        photoUrl={null}
        onUploaded={onUploaded}
      />,
    );
    const f = img();
    fireEvent.change(screen.getByTestId("profile-photo-input"), {
      target: { files: [f] },
    });
    await waitFor(() =>
      expect(onUploaded).toHaveBeenCalledWith(
        "https://cdn.example.com/p1/new.jpg",
      ),
    );
    expect(uploadProProfilePhoto).toHaveBeenCalledWith("p1", f);
    expect((await screen.findByRole("status")).textContent).toMatch(
      /Profile photo saved/,
    );
  });

  it("refuses a non-image without uploading", async () => {
    render(
      <ProfilePhotoCard profileId="p1" photoUrl={null} onUploaded={() => {}} />,
    );
    fireEvent.change(screen.getByTestId("profile-photo-input"), {
      target: { files: [img("application/pdf")] },
    });
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /JPG, PNG, WebP, AVIF or GIF/,
    );
    expect(uploadProProfilePhoto).not.toHaveBeenCalled();
  });

  it("says so when the upload fails and lets them try again", async () => {
    uploadProProfilePhoto.mockRejectedValueOnce(
      new Error("profile-photo-upload"),
    );
    const onUploaded = vi.fn();
    render(
      <ProfilePhotoCard
        profileId="p1"
        photoUrl={null}
        onUploaded={onUploaded}
      />,
    );
    fireEvent.change(screen.getByTestId("profile-photo-input"), {
      target: { files: [img()] },
    });
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /could not be uploaded/,
    );
    expect(onUploaded).not.toHaveBeenCalled();
    const btn = screen.getByRole("button", {
      name: /Upload photo/,
    }) as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
    fireEvent.change(screen.getByTestId("profile-photo-input"), {
      target: { files: [img()] },
    });
    await waitFor(() => expect(onUploaded).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
