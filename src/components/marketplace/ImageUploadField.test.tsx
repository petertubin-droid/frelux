import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ImageUploadField from "./ImageUploadField";

/**
 * The photograph field offers three sources. The point of these tests is that
 * the file input and the gallery both produce a URL the listing can store, and
 * that a failure says so instead of leaving the seller with a broken image.
 */

const uploadProductImage = vi.fn();
const listMarketplaceImages = vi.fn();

vi.mock("@/lib/storage", () => ({
  uploadProductImage: (...args: unknown[]) => uploadProductImage(...args),
  listMarketplaceImages: (...args: unknown[]) => listMarketplaceImages(...args),
  isImageUrl: (value: string) =>
    /^https?:\/\/.+\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(value),
}));

beforeEach(() => {
  uploadProductImage.mockReset();
  listMarketplaceImages.mockReset();
  listMarketplaceImages.mockResolvedValue([]);
});

describe("ImageUploadField", () => {
  it("uploads a file from this device and hands back its URL", async () => {
    uploadProductImage.mockResolvedValue("https://cdn.test/a.jpg");
    const onChange = vi.fn();
    render(<ImageUploadField value={[]} onChange={onChange} />);

    const input = screen.getByLabelText(/photographs/i);
    const file = new File(["x"], "depot.jpg", { type: "image/jpeg" });
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith(["https://cdn.test/a.jpg"]),
    );
    expect(uploadProductImage).toHaveBeenCalledWith(file, undefined);
  });

  it("adds a photograph picked from the gallery", async () => {
    listMarketplaceImages.mockResolvedValue(["https://cdn.test/old.png"]);
    const onChange = vi.fn();
    render(<ImageUploadField value={[]} onChange={onChange} />);

    fireEvent.click(screen.getByRole("tab", { name: /gallery/i }));

    const thumb = await screen.findByRole("button", {
      name: /add this photograph/i,
    });
    fireEvent.click(thumb);

    expect(onChange).toHaveBeenCalledWith(["https://cdn.test/old.png"]);
  });

  it("says why an upload failed instead of adding a broken image", async () => {
    uploadProductImage.mockRejectedValue(
      new Error(
        "Storage refused the upload. The marketplace photo policy has not been applied to the database yet.",
      ),
    );
    const onChange = vi.fn();
    render(<ImageUploadField value={[]} onChange={onChange} />);

    const input = screen.getByLabelText(/photographs/i);
    fireEvent.change(input, {
      target: { files: [new File(["x"], "depot.jpg", { type: "image/jpeg" })] },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /storage refused the upload/i,
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it("takes a pasted link, and refuses one that is not an image address", () => {
    const onChange = vi.fn();
    render(<ImageUploadField value={[]} onChange={onChange} />);

    fireEvent.click(screen.getByRole("tab", { name: /link/i }));
    const field = screen.getByLabelText(/image address/i);

    fireEvent.change(field, { target: { value: "not a link" } });
    fireEvent.click(screen.getByRole("button", { name: /^add$/i }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toBeTruthy();

    fireEvent.change(field, {
      target: { value: "https://cdn.test/cement.jpg" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^add$/i }));
    expect(onChange).toHaveBeenCalledWith(["https://cdn.test/cement.jpg"]);
  });

  it("removes a photograph and reports the new list", () => {
    const onChange = vi.fn();
    render(
      <ImageUploadField
        value={["https://cdn.test/a.jpg", "https://cdn.test/b.jpg"]}
        onChange={onChange}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /remove photograph 1/i }),
    );
    expect(onChange).toHaveBeenCalledWith(["https://cdn.test/b.jpg"]);
  });

  it("stops at the maximum number of photographs", () => {
    render(
      <ImageUploadField
        value={Array.from({ length: 2 }, (_, i) => `https://cdn.test/${i}.jpg`)}
        onChange={vi.fn()}
        max={2}
      />,
    );
    expect(screen.getByLabelText(/photographs/i)).toBeDisabled();
  });
});
