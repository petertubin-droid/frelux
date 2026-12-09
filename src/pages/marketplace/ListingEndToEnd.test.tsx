import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import PostProduct from "./PostProduct";
import type { DbMarketplaceProduct } from "@/types/marketplace-products";

/**
 * The end to end a seller actually walks: open the listing form, choose goods
 * or a shop, fill what the database needs, press the button, and be sent to the
 * new listing. A user reported being unable to list a shop or goods at all, so
 * these tests start from the form and end at the saved row.
 */

const createProduct = vi.fn();
const fetchProductCategories = vi.fn();
const getUser = vi.fn();
const navigate = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual =
    await vi.importActual<typeof import("react-router-dom")>(
      "react-router-dom",
    );
  return { ...actual, useNavigate: () => navigate };
});

vi.mock("@/lib/marketplace-products", () => ({
  createProduct: (...args: unknown[]) => createProduct(...args),
  fetchProductCategories: (...args: unknown[]) =>
    fetchProductCategories(...args),
  listingPriceText: () => "Price on request",
}));

vi.mock("@/lib/supabase", () => ({
  supabase: { auth: { getUser: () => getUser() } },
}));

vi.mock("@/lib/seo", () => ({ useSeo: () => {} }));

vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t: (value: string) => value }),
}));

vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({ market: { currencyCode: "NGN" } }),
}));

vi.mock("@/lib/location", () => ({
  useLocation: () => ({ location: null }),
}));

vi.mock("@/components/ui/PageHeader", () => ({
  default: ({ title }: { title?: string }) => <h1>{title}</h1>,
}));

vi.mock("@/components/ui/Container", () => ({
  default: ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/components/ui/LocationPicker", () => ({
  default: () => <div data-testid="location-picker" />,
}));

// The photograph field is covered by its own tests; here it only has to hand
// back a URL the way a real upload would.
vi.mock("@/components/marketplace/ImageUploadField", () => ({
  default: ({
    value,
    onChange,
  }: {
    value: string[];
    onChange: (v: string[]) => void;
  }) => (
    <button
      type="button"
      onClick={() => onChange([...value, "https://cdn.example.com/photo.jpg"])}
    >
      Add a photograph
    </button>
  ),
}));

function savedProduct(overrides: Partial<DbMarketplaceProduct>) {
  return {
    id: "product-1",
    seller_id: "user-1",
    title: "Probe",
    description: null,
    category_id: null,
    listing_kind: "material",
    business_name: null,
    opening_hours: null,
    contact_phone: null,
    address: null,
    price: 4500,
    compare_at_price: null,
    currency: "NGN",
    negotiable: false,
    condition: "new",
    quantity: 1,
    unit: null,
    images: [],
    primary_image_idx: 0,
    location_state: null,
    location_country: "NG",
    location_city: null,
    location_area: null,
    latitude: null,
    longitude: null,
    delivery_available: false,
    delivery_fee: null,
    pickup_available: true,
    specs: {},
    tags: [],
    brand: null,
    status: "active",
    is_featured: false,
    admin_removed: false,
    admin_notes: null,
    seo_title: null,
    seo_description: null,
    seo_indexable: true,
    view_count: 0,
    inquiry_count: 0,
    created_at: "2026-12-09T00:00:00Z",
    updated_at: "2026-12-09T00:00:00Z",
    ...overrides,
  } as DbMarketplaceProduct;
}

function renderForm(url = "/marketplace/products/post/") {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/marketplace/products/post/" element={<PostProduct />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  createProduct.mockReset();
  fetchProductCategories.mockReset();
  fetchProductCategories.mockResolvedValue([
    { id: "cat-1", name: "Cement", slug: "cement", is_active: true },
  ]);
  getUser.mockReset();
  getUser.mockResolvedValue({ data: { user: { id: "user-1" } } });
  navigate.mockReset();
});

describe("listing a material", () => {
  it("saves a material with its price and opens the new listing", async () => {
    createProduct.mockResolvedValue(savedProduct({}));
    renderForm();

    fireEvent.change(screen.getByLabelText("Product Title *"), {
      target: { value: "Dulux Vinyl Matt, 4 litres" },
    });
    fireEvent.change(screen.getByPlaceholderText("e.g. 15000"), {
      target: { value: "4500" },
    });
    fireEvent.click(screen.getByRole("button", { name: /add a photograph/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /publish shop|post product/i }),
    );

    await waitFor(() => expect(createProduct).toHaveBeenCalledTimes(1));
    const payload = createProduct.mock.calls[0][0];
    expect(payload.listing_kind).toBe("material");
    expect(payload.price).toBe(4500);
    expect(payload.seller_id).toBe("user-1");
    expect(payload.images).toHaveLength(1);
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith("/marketplace/products/product-1/"),
    );
  });

  it("refuses to save a material with no price, and says why", async () => {
    renderForm();

    fireEvent.change(screen.getByLabelText("Product Title *"), {
      target: { value: "Cement" },
    });
    fireEvent.click(screen.getByRole("button", { name: /add a photograph/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /publish shop|post product/i }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(/price/i);
    expect(createProduct).not.toHaveBeenCalled();
  });
});

describe("listing a shop", () => {
  it("opens as a shop from a link and saves without a price", async () => {
    createProduct.mockResolvedValue(
      savedProduct({
        listing_kind: "shop",
        price: null,
        business_name: "Probe Supplies",
      }),
    );
    renderForm("/marketplace/products/post/?kind=shop");

    expect(
      screen.getByRole("radio", { name: /shop or business/i }),
    ).toHaveAttribute("aria-checked", "true");

    fireEvent.change(screen.getByLabelText(/shop name/i), {
      target: { value: "Probe Supplies" },
    });
    fireEvent.change(screen.getByLabelText(/opening hours/i), {
      target: { value: "Mon to Sat, 8am to 6pm" },
    });
    fireEvent.change(screen.getByLabelText(/phone or whatsapp/i), {
      target: { value: "+2348000000000" },
    });
    fireEvent.change(screen.getByLabelText("Listing headline *"), {
      target: { value: "Probe Supplies, Ikeja" },
    });
    fireEvent.click(screen.getByRole("button", { name: /add a photograph/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /publish shop|post product/i }),
    );

    await waitFor(() => expect(createProduct).toHaveBeenCalledTimes(1));
    const payload = createProduct.mock.calls[0][0];
    expect(payload.listing_kind).toBe("shop");
    expect(payload.business_name).toBe("Probe Supplies");
    expect(payload.opening_hours).toBe("Mon to Sat, 8am to 6pm");
    expect(payload.contact_phone).toBe("+2348000000000");
    expect(payload.price).toBeUndefined();
  });

  it("refuses a shop with no name, because a shop is its name", async () => {
    renderForm("/marketplace/products/post/?kind=shop");

    fireEvent.change(screen.getByLabelText("Listing headline *"), {
      target: { value: "A shop" },
    });
    fireEvent.click(screen.getByRole("button", { name: /add a photograph/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /publish shop|post product/i }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(/shop name/i);
    expect(createProduct).not.toHaveBeenCalled();
  });
});

describe("the form's own path", () => {
  it("sends a signed out visitor to sign in instead of failing silently", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    renderForm();

    fireEvent.click(
      screen.getByRole("button", { name: /publish shop|post product/i }),
    );

    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/login"));
    expect(createProduct).not.toHaveBeenCalled();
  });
});
