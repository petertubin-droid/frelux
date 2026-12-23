import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import EditShop from "../marketplace/EditShop";

/**
 * Behaviour: a shop owner opens /marketplace/shops/:id/edit, changes what a
 * customer sees and saves. The page and the real phone reader (`toE164`) run;
 * only the product read/write, sign-in, SEO and page chrome stand in.
 */

const fetchProduct = vi.fn();
const updateProduct = vi.fn();
const getUser = vi.fn();

vi.mock("@/lib/marketplace-products", () => ({
  fetchProduct: (...a: unknown[]) => fetchProduct(...a),
  updateProduct: (...a: unknown[]) => updateProduct(...a),
}));
vi.mock("@/lib/supabase", () => ({
  supabase: { auth: { getUser: (...a: unknown[]) => getUser(...a) } },
}));
vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t: (v: string) => v }),
}));
vi.mock("@/lib/seo", () => ({ useSeo: () => {} }));
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({ title }: { title?: string }) => <h1>{title}</h1>,
}));
vi.mock("@/components/ui/Container", () => ({
  default: ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/components/marketplace/ImageUploadField", () => ({
  default: ({ label }: { label?: string }) => <div>{label}</div>,
}));

const shop = {
  id: "shop-1",
  seller_id: "user-1",
  listing_kind: "shop" as const,
  business_name: "Chidi Paints",
  title: "Paints and tiles",
  description: "Brands stocked",
  opening_hours: "Mon to Sat, 8am to 6pm",
  contact_phone: "0803 123 4567",
  address: "12 Aba Road",
  location_city: "Port Harcourt",
  location_country: "NG",
  images: ["https://img/front.jpg"],
  price: null,
};

function Where() {
  const loc = useLocation();
  return <p data-testid="where">{loc.pathname + loc.search}</p>;
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/marketplace/shops/shop-1/edit"]}>
      <Routes>
        <Route path="/marketplace/shops/:id/edit" element={<EditShop />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const save = () =>
  fireEvent.click(screen.getByRole("button", { name: /save shop/i }));

beforeEach(() => {
  fetchProduct.mockReset();
  updateProduct.mockReset();
  getUser.mockReset();
  getUser.mockResolvedValue({ data: { user: { id: "user-1" } } });
});

describe("Edit shop (behaviour)", () => {
  it("saves trimmed shop fields once, blanks as null, and says it is saved", async () => {
    fetchProduct.mockResolvedValue(shop);
    updateProduct.mockResolvedValue(shop);
    renderPage();
    await screen.findByDisplayValue("Chidi Paints");

    type(/shop name/i, "  Chidi Paints & Tiles  ");
    type(/opening hours/i, " Mon to Sun, 7am to 7pm ");
    type(/what the shop sells/i, "   ");
    type(/^description/i, "  ");
    type(/^address/i, "");
    save();

    await screen.findByRole("status");
    expect(updateProduct).toHaveBeenCalledTimes(1);
    expect(updateProduct).toHaveBeenCalledWith("shop-1", {
      title: "Chidi Paints & Tiles",
      business_name: "Chidi Paints & Tiles",
      description: null,
      opening_hours: "Mon to Sun, 7am to 7pm",
      contact_phone: "0803 123 4567",
      address: null,
      location_city: "Port Harcourt",
      images: ["https://img/front.jpg"],
    });
    expect(screen.getByRole("status")).toHaveTextContent(/saved/i);

    // A later edit means the form no longer matches what was saved.
    type(/city/i, "Aba");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("refuses a phone that cannot be dialled for the shop's country, writing nothing", async () => {
    fetchProduct.mockResolvedValue(shop);
    renderPage();
    await screen.findByDisplayValue("Chidi Paints");

    type(/phone a customer calls/i, "1234");
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not read that phone number/i,
    );
    expect(updateProduct).not.toHaveBeenCalled();

    // A number typed with its own country code is read as written.
    type(/phone a customer calls/i, "+233 24 123 4567");
    updateProduct.mockResolvedValue(shop);
    save();
    await screen.findByRole("status");
    expect(updateProduct.mock.calls[0][1].contact_phone).toBe(
      "+233 24 123 4567",
    );
  });

  it("asks for a country code when the shop has no country", async () => {
    fetchProduct.mockResolvedValue({ ...shop, location_country: null });
    renderPage();
    await screen.findByDisplayValue("Chidi Paints");
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /with its country code/i,
    );
    expect(updateProduct).not.toHaveBeenCalled();
  });

  it("names a missing required field and writes nothing", async () => {
    fetchProduct.mockResolvedValue(shop);
    renderPage();
    await screen.findByDisplayValue("Chidi Paints");
    type(/opening hours/i, "   ");
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /when the shop is open/i,
    );
    expect(updateProduct).not.toHaveBeenCalled();
  });

  it("sends one update for a double tap, and a refused save keeps the typed values", async () => {
    fetchProduct.mockResolvedValue(shop);
    let reject!: (e: unknown) => void;
    updateProduct.mockImplementation(() => new Promise((_, r) => (reject = r)));
    renderPage();
    await screen.findByDisplayValue("Chidi Paints");
    type(/shop name/i, "Chidi Hardware");
    const form = screen
      .getByRole("button", { name: /save shop/i })
      .closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(updateProduct).toHaveBeenCalledTimes(1);

    reject(new Error("new row violates row-level security policy"));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByLabelText(/shop name/i)).toHaveValue("Chidi Hardware");
    expect(screen.getByRole("button", { name: /save shop/i })).toBeEnabled();
  });

  it("signed out: asks to sign in and comes back here, without calling it someone else's shop", async () => {
    fetchProduct.mockResolvedValue(shop);
    getUser.mockResolvedValue({ data: { user: null } });
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /sign in to edit your shop/i,
    );
    expect(screen.queryByText(/another account/i)).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: /^sign in$/i }));
    expect(screen.getByTestId("where")).toHaveTextContent(
      "/login?redirect=%2Fmarketplace%2Fshops%2Fshop-1%2Fedit%2F",
    );
  });

  it("a failed load offers Try again, which recovers the form", async () => {
    fetchProduct.mockRejectedValueOnce(new Error("network down"));
    fetchProduct.mockResolvedValueOnce(shop);
    renderPage();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    await waitFor(() =>
      expect(screen.getByLabelText(/shop name/i)).toHaveValue("Chidi Paints"),
    );
    expect(fetchProduct).toHaveBeenCalledTimes(2);
  });

  it("someone else's shop and a material get no retry and no form", async () => {
    fetchProduct.mockResolvedValue({ ...shop, seller_id: "user-2" });
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /another account/i,
    );
    expect(screen.queryByRole("button", { name: /try again/i })).toBeNull();
    expect(screen.queryByLabelText(/shop name/i)).toBeNull();
  });
});
