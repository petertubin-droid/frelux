import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

/**
 * Site-wide batch S15: a seller posting a product or a shop.
 *
 * The page, the listing rules (`@/lib/marketplace/listing-rules`), the country
 * and region lists and `toE164` are real. Supabase auth, the insert
 * (`createProduct`), the uploader, the location picker and SEO stand in, so
 * every test reads exactly what the page would publish.
 */

const createProduct = vi.fn();
const getUser = vi.fn();
const market = vi.hoisted(() => ({
  current: { marketCode: "NG", currencyCode: "NGN" },
}));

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
  supabase: { auth: { getUser: (...a: unknown[]) => getUser(...a) } },
  isSupabaseConfigured: true,
}));

vi.mock("@/lib/international/market-context", async () => {
  const actual = await vi.importActual<Record<string, unknown>>(
    "@/lib/international/market-context",
  );
  return {
    ...actual,
    useMarket: () => ({
      market: {
        ...(actual.NIGERIA_DEFAULTS as object),
        ...market.current,
      },
      marketCode: market.current.marketCode,
    }),
  };
});

vi.mock("@/lib/seo", () => ({ useSeo: () => undefined }));

vi.mock("@/components/ui/LocationPicker", () => ({
  default: ({
    onLocationChange,
  }: {
    onLocationChange: (l: unknown) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onLocationChange({
          latitude: 5.6,
          longitude: -0.19,
          country: "GH",
          state: "Greater Accra",
          city: "Accra",
        })
      }
    >
      use Accra
    </button>
  ),
}));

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

async function renderForm(path = "/marketplace/products/post") {
  const { default: PostProduct } = await import(
    "@/pages/marketplace/PostProduct"
  );
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/marketplace/products/post" element={<PostProduct />} />
        <Route
          path="/marketplace/products/:id/"
          element={<p>product page</p>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

const type = (label: RegExp | string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function fillMaterial() {
  type(/product title/i, "Dangote Cement 42.5R, 50 kg");
  type(/^Price \(/, "8000");
  fireEvent.click(screen.getByRole("button", { name: /add photo/i }));
}

async function publish() {
  fireEvent.click(screen.getByRole("button", { name: /post product|publish shop/i }));
}

function sent() {
  expect(createProduct).toHaveBeenCalledTimes(1);
  return createProduct.mock.calls[0][0] as Record<string, unknown>;
}

beforeEach(() => {
  market.current = { marketCode: "NG", currencyCode: "NGN" };
  createProduct.mockReset();
  createProduct.mockResolvedValue({ id: "prod-new" });
  getUser.mockResolvedValue({ data: { user: { id: "seller-1" } } });
});

describe("Post a product (S15)", () => {
  it("publishes a Nigerian material exactly as typed: ₦8,000 was ₦10,000, 20 bags, ₦2,500 delivery, tags", async () => {
    await renderForm();
    fillMaterial();
    expect(screen.getByLabelText(/^Price \(₦\)/)).toBeInTheDocument();
    type("Compare-at Price", "10000");
    type("Quantity", "20");
    type("Unit", " bag ");
    type("Brand", "Dangote");
    fireEvent.click(screen.getByLabelText(/delivery available/i));
    type(/delivery fee/i, "2500");
    type("State / Region", "Lagos");
    type("City", "Ikeja");
    const tag = screen.getByLabelText(/add a tag/i);
    fireEvent.change(tag, { target: { value: "Cement" } });
    fireEvent.keyDown(tag, { key: "Enter" });
    fireEvent.change(tag, { target: { value: "bulk" } });
    fireEvent.click(screen.getByRole("button", { name: "Add tag" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove tag bulk" }));
    await publish();
    expect(await screen.findByText("product page")).toBeInTheDocument();
    expect(sent()).toMatchObject({
      seller_id: "seller-1",
      title: "Dangote Cement 42.5R, 50 kg",
      listing_kind: "material",
      price: 8000,
      compare_at_price: 10000,
      currency: "NGN",
      quantity: 20,
      unit: "bag",
      brand: "Dangote",
      delivery_available: true,
      delivery_fee: 2500,
      location_country: "NG",
      location_state: "Lagos",
      location_city: "Ikeja",
      tags: ["cement"],
    });
  });

  it("files a US seller's listing under the United States in dollars, not under Nigeria", async () => {
    market.current = { marketCode: "US", currencyCode: "USD" };
    await renderForm();
    expect(screen.getByLabelText("Country")).toHaveValue("US");
    expect(screen.getByLabelText(/^Price \(\$\)/)).toBeInTheDocument();
    fillMaterial();
    type("State / Region", "Texas");
    await publish();
    await screen.findByText("product page");
    expect(sent()).toMatchObject({
      currency: "USD",
      location_country: "US",
      location_state: "Texas",
    });
  });

  it("clears the region when the country changes, and a picked Accra location moves the listing to Ghana", async () => {
    await renderForm();
    fillMaterial();
    type("Country", "GH");
    type("State / Region", "Greater Accra");
    type("Country", "NG");
    expect(screen.getByLabelText("State / Region")).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "use Accra" }));
    expect(screen.getByLabelText("Country")).toHaveValue("GH");
    expect(screen.getByLabelText("State / Region")).toHaveValue("Greater Accra");
    await publish();
    await screen.findByText("product page");
    expect(sent()).toMatchObject({
      location_country: "GH",
      location_state: "Greater Accra",
      location_city: "Accra",
      latitude: 5.6,
    });
  });

  it("does not check or publish a delivery fee once delivery is unticked", async () => {
    await renderForm();
    fillMaterial();
    fireEvent.click(screen.getByLabelText(/delivery available/i));
    type(/delivery fee/i, "-100");
    await publish();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A delivery fee cannot be negative.",
    );
    fireEvent.click(screen.getByLabelText(/delivery available/i));
    await publish();
    await screen.findByText("product page");
    expect(sent()).toMatchObject({ delivery_available: false, delivery_fee: undefined });
  });

  it("publishes a shop without the hidden material figures typed before switching", async () => {
    await renderForm();
    type(/product title/i, "Old title");
    type(/^Price \(/, "8000");
    type("Compare-at Price", "5000"); // below the price: refused for a material
    type("Quantity", "2.5");
    type("Unit", "bag");
    type("Brand", "Dangote");
    fireEvent.click(screen.getByLabelText(/price negotiable/i));
    fireEvent.click(screen.getByRole("radio", { name: /shop or business/i }));
    type(/listing headline/i, "Eze Building Materials, Ogba");
    type(/shop name/i, "Eze Building Materials");
    type(/phone or whatsapp/i, "0803 123 4567");
    await publish();
    await screen.findByText("product page");
    const row = sent();
    expect(row).toMatchObject({
      listing_kind: "shop",
      business_name: "Eze Building Materials",
      contact_phone: "0803 123 4567",
      price: undefined,
      compare_at_price: undefined,
      quantity: 1,
      unit: undefined,
      brand: undefined,
      negotiable: false,
    });
  });

  it("refuses a shop phone that buyers could not dial, and asks for the country code outside the list", async () => {
    await renderForm("/marketplace/products/post?kind=shop");
    type(/listing headline/i, "Eze Building Materials");
    type(/shop name/i, "Eze Building Materials");
    type(/phone or whatsapp/i, "12345");
    await publish();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We could not read that phone number",
    );
    type("Country", "OTHER");
    type(/phone or whatsapp/i, "024 123 4567");
    await publish();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "with its country code",
    );
    expect(createProduct).not.toHaveBeenCalled();
    type(/phone or whatsapp/i, "+233 24 123 4567");
    await publish();
    await screen.findByText("product page");
    expect(sent()).toMatchObject({ location_country: undefined });
  });

  it("keeps the form when publishing fails, and a second try goes through", async () => {
    createProduct.mockRejectedValueOnce(new Error("insert refused"));
    await renderForm();
    fillMaterial();
    await publish();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText("product page")).not.toBeInTheDocument();
    expect(screen.getByLabelText(/product title/i)).toHaveValue(
      "Dangote Cement 42.5R, 50 kg",
    );
    await publish();
    await waitFor(() => expect(createProduct).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("product page")).toBeInTheDocument();
  });
});
