import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

/**
 * Shops and materials are two different listings.
 *
 * A material is goods sold by quantity at a price, and it is bought from its
 * photograph. A shop is a place a customer visits: a name, opening hours, a
 * phone and an address, and no single price. These tests drive the seller's
 * real form and check each kind asks for, and sends, only what belongs to it.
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


function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.search}</output>;
}

async function renderForm(initial = "/marketplace/products/post/") {
  const { default: PostProduct } = await import("@/pages/marketplace/PostProduct");
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <ToastProvider>
        <Routes>
          <Route
            path="/marketplace/products/post/"
            element={
              <>
                <PostProduct />
                <LocationProbe />
              </>
            }
          />
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  createProduct.mockReset();
  createProduct.mockResolvedValue({ id: "shop-new" });
  getUser.mockResolvedValue({ data: { user: { id: "seller-1" } } });
});

describe("PostProduct: shop versus material", () => {
  it("opens straight on the shop form from an Add your shop link", async () => {
    await renderForm("/marketplace/products/post/?kind=shop");
    expect(
      screen.getByRole("radio", { name: /shop or business/i }),
    ).toHaveAttribute("aria-checked", "true");
    expect(screen.getByLabelText("Shop name *")).toBeInTheDocument();
    expect(screen.getByLabelText("Opening hours")).toBeInTheDocument();
    // Material-only fields are not offered for a shop.
    expect(screen.queryByLabelText("Brand")).not.toBeInTheDocument();
    // Price and stock stay mounted (a seller who switches back keeps what they
    // typed) but are hidden from sight and from assistive technology.
    expect(screen.getByPlaceholderText(/e\.g\. 15000/i)).not.toBeVisible();
    expect(screen.getByLabelText("Quantity")).not.toBeVisible();
  });

  it("names the shop headline in shop terms, not as a product title", async () => {
    await renderForm("/marketplace/products/post/?kind=shop");
    expect(screen.getByText("Shop listing headline *")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /publish shop/i }));
    await waitFor(() =>
      expect(
        screen.getByText(/enter the shop's listing headline/i),
      ).toBeInTheDocument(),
    );
    expect(createProduct).not.toHaveBeenCalled();
  });

  it("publishes a shop without a photograph or price, carrying its hours and address", async () => {
    await renderForm("/marketplace/products/post/?kind=shop");
    fireEvent.change(screen.getByLabelText("Listing headline *"), {
      target: { value: "Eze Building Materials, Ogba" },
    });
    fireEvent.change(screen.getByLabelText("Shop name *"), {
      target: { value: "Eze Building Materials" },
    });
    fireEvent.change(screen.getByLabelText("Opening hours"), {
      target: { value: "Mon to Sat, 8am to 6pm" },
    });
    fireEvent.change(screen.getByLabelText("Shop address"), {
      target: { value: "12 Aba Road" },
    });
    fireEvent.click(screen.getByRole("button", { name: /publish shop/i }));

    await waitFor(() => expect(createProduct).toHaveBeenCalledTimes(1));
    const sent = createProduct.mock.calls[0][0];
    expect(sent).toMatchObject({
      listing_kind: "shop",
      business_name: "Eze Building Materials",
      opening_hours: "Mon to Sat, 8am to 6pm",
      address: "12 Aba Road",
      images: [],
    });
    expect(sent.price).toBeUndefined();
    expect(sent.brand).toBeUndefined();
    await waitFor(() =>
      expect(screen.queryByLabelText("Shop name *")).not.toBeInTheDocument(),
    );
  });

  it("still refuses a shop with no name", async () => {
    await renderForm("/marketplace/products/post/?kind=shop");
    fireEvent.change(screen.getByLabelText("Listing headline *"), {
      target: { value: "A shop" },
    });
    fireEvent.click(screen.getByRole("button", { name: /publish shop/i }));
    await waitFor(() =>
      expect(screen.getByText(/enter the shop name/i)).toBeInTheDocument(),
    );
    expect(createProduct).not.toHaveBeenCalled();
  });

  it("keeps a material's photograph required", async () => {
    await renderForm();
    fireEvent.change(screen.getByLabelText(/product title/i), {
      target: { value: "Dangote cement, 50kg" },
    });
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. 15000/i), {
      target: { value: "9500" },
    });
    fireEvent.click(screen.getByRole("button", { name: /post product/i }));
    await waitFor(() =>
      expect(
        screen.getByText(/upload at least one product image/i),
      ).toBeInTheDocument(),
    );
    expect(createProduct).not.toHaveBeenCalled();
  });

  it("sends a material with its price and no shop fields", async () => {
    await renderForm();
    fireEvent.change(screen.getByLabelText(/product title/i), {
      target: { value: "Dangote cement, 50kg" },
    });
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. 15000/i), {
      target: { value: "9500" },
    });
    fireEvent.click(screen.getByRole("button", { name: /add photo/i }));
    fireEvent.click(screen.getByRole("button", { name: /post product/i }));
    await waitFor(() => expect(createProduct).toHaveBeenCalledTimes(1));
    const sent = createProduct.mock.calls[0][0];
    expect(sent).toMatchObject({ listing_kind: "material", price: 9500 });
    expect(sent.business_name).toBeUndefined();
    expect(sent.opening_hours).toBeUndefined();
  });

  it("records the chosen kind in the address so a refresh keeps it", async () => {
    await renderForm();
    expect(screen.getByTestId("location").textContent).toBe("");
    fireEvent.click(screen.getByRole("radio", { name: /shop or business/i }));
    expect(screen.getByTestId("location").textContent).toBe("?kind=shop");
    fireEvent.click(screen.getByRole("radio", { name: /material or product/i }));
    expect(screen.getByTestId("location").textContent).toBe("");
  });
});
