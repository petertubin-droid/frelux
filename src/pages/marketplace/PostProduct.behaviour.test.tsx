import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

/**
 * What a seller's form does with a bad price, and with a double click.
 *
 * A marketplace that stores "-500" as a price is advertising something that
 * does not exist, and a form that publishes twice on a fast double click leaves
 * the seller with a duplicate listing they never meant to create. Both are
 * checked here through the form the seller actually uses.
 */

const createProduct = vi.fn();
const getUser = vi.fn();

vi.mock("@/lib/marketplace-products", async () => {
  const actual = await vi.importActual<Record<string, unknown>>(
    "@/lib/marketplace-products",
  );
  return {
    ...actual,
    createProduct: (...args: unknown[]) => createProduct(...args),
    fetchProductCategories: vi.fn(async () => []),
  };
});

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: { getUser: (...args: unknown[]) => getUser(...args) },
    from: vi.fn(() => ({ select: vi.fn(() => ({ data: [], error: null })) })),
  },
  isSupabaseConfigured: true,
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: { id: "seller-1" }, loading: false }),
}));

vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn(async () => null),
  getActivityStreak: vi.fn(async () => null),
  recordActivity: vi.fn(async () => true),
  REWARD_EVENTS: {},
}));

vi.mock("@/lib/seo", () => ({ useSeo: () => undefined }));

// The uploader is not what this file is about: it stands in as a control that
// hands the form one photograph, which is all the submit path needs.
vi.mock("@/components/marketplace/ImageUploadField", () => ({
  default: ({ onChange }: { onChange: (next: string[]) => void }) => (
    <button
      type="button"
      onClick={() => onChange(["https://example.com/cement.jpg"])}
    >
      add photo
    </button>
  ),
}));

async function renderForm() {
  const { default: PostProduct } = await import("./PostProduct");
  return render(
    <MemoryRouter>
      <ToastProvider>
        <PostProduct />
      </ToastProvider>
    </MemoryRouter>,
  );
}

function fillTitle(value: string) {
  fireEvent.change(screen.getByLabelText(/product title/i), {
    target: { value },
  });
}

function fillPrice(value: string) {
  fireEvent.change(screen.getByPlaceholderText(/e\.g\. 15000/i), {
    target: { value },
  });
}

/** Give the listing a photograph without touching the filesystem. */
function attachImage() {
  fireEvent.click(screen.getByRole("button", { name: /add photo/i }));
}

beforeEach(() => {
  createProduct.mockReset();
  createProduct.mockResolvedValue({ id: "prod-new" });
  getUser.mockResolvedValue({ data: { user: { id: "seller-1" } } });
});

describe("PostProduct price and submit guards", () => {
  it("refuses a negative price instead of publishing it", async () => {
    await renderForm();
    fillTitle("Dangote cement, 50kg");
    fillPrice("-500");
    attachImage();

    fireEvent.click(screen.getByRole("button", { name: /post product/i }));

    await waitFor(() =>
      expect(screen.getByText(/more than zero/i)).toBeInTheDocument(),
    );
    expect(createProduct).not.toHaveBeenCalled();
  });

  it("refuses a compare-at price that is not a discount", async () => {
    await renderForm();
    fillTitle("Dangote cement, 50kg");
    fillPrice("12500");
    fireEvent.change(screen.getByLabelText(/compare-at price/i), {
      target: { value: "9000" },
    });
    attachImage();

    fireEvent.click(screen.getByRole("button", { name: /post product/i }));

    await waitFor(() =>
      expect(screen.getByText(/higher than the price/i)).toBeInTheDocument(),
    );
    expect(createProduct).not.toHaveBeenCalled();
  });

  it("publishes once when the seller double-clicks the button", async () => {
    let release: (value: { id: string }) => void = () => {};
    createProduct.mockImplementation(
      () => new Promise<{ id: string }>((resolve) => (release = resolve)),
    );

    await renderForm();
    fillTitle("Dangote cement, 50kg");
    fillPrice("12500");
    attachImage();

    const publish = screen.getByRole("button", { name: /post product/i });
    fireEvent.click(publish);
    fireEvent.click(publish);

    await waitFor(() => expect(createProduct).toHaveBeenCalledTimes(1));
    release({ id: "prod-new" });
    await waitFor(() => expect(createProduct).toHaveBeenCalledTimes(1));
  });
});
