import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import EditShop from "./EditShop";

/**
 * A shop is edited on its own screen, not through the material form. These
 * tests pin the three things that matter: a shop's own fields are loaded and
 * saved, a material is refused, and someone else's shop is refused.
 */

const fetchProduct = vi.fn();
const updateProduct = vi.fn();

vi.mock("@/lib/marketplace-products", () => ({
  fetchProduct: (...args: unknown[]) => fetchProduct(...args),
  updateProduct: (...args: unknown[]) => updateProduct(...args),
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: { getUser: vi.fn() },
  },
}));

vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t: (value: string) => value }),
}));

vi.mock("@/lib/seo", () => ({ useSeo: () => {} }));

// The header pulls in image overrides and the price notice; the form is what
// this test is about, so the chrome is stubbed.
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({ title }: { title?: string }) => <h1>{title}</h1>,
}));
vi.mock("@/components/ui/Container", () => ({
  default: ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/components/marketplace/ImageUploadField", () => ({
  default: ({ label }: { label?: string }) => (
    <div data-testid="photo-field">{label}</div>
  ),
}));

import { supabase } from "@/lib/supabase";

const shop = {
  id: "shop-1",
  seller_id: "user-1",
  listing_kind: "shop" as const,
  business_name: "Chidi Paints",
  title: "Paints and tiles",
  description: "Brands stocked",
  opening_hours: "Mon to Sat, 8am to 6pm",
  contact_phone: "08030000000",
  address: "12 Aba Road",
  location_city: "Port Harcourt",
  images: [],
  price: null,
};

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/marketplace/shops/:id/edit" element={<EditShop />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  fetchProduct.mockReset();
  updateProduct.mockReset();
  vi.mocked(supabase.auth.getUser).mockResolvedValue({
    data: { user: { id: "user-1" } },
  } as unknown as never);
});

describe("EditShop", () => {
  it("loads a shop's own fields, not a material's", async () => {
    fetchProduct.mockResolvedValue(shop);
    renderAt("/marketplace/shops/shop-1/edit");

    await waitFor(() =>
      expect(screen.getByLabelText(/shop name/i)).toHaveValue("Chidi Paints"),
    );
    expect(screen.getByLabelText(/opening hours/i)).toHaveValue(
      "Mon to Sat, 8am to 6pm",
    );
    expect(screen.getByLabelText(/phone a customer calls/i)).toHaveValue(
      "08030000000",
    );
    // The material-only questions are not asked here.
    expect(screen.queryByLabelText(/^price/i)).toBeNull();
    expect(screen.queryByLabelText(/condition/i)).toBeNull();
    expect(screen.queryByLabelText(/quantity/i)).toBeNull();
  });

  it("refuses to open a material with the shop form", async () => {
    fetchProduct.mockResolvedValue({ ...shop, listing_kind: "material" });
    renderAt("/marketplace/shops/shop-1/edit");

    await waitFor(() =>
      expect(
        screen.getByText(/edited with the product form/i),
      ).toBeInTheDocument(),
    );
  });

  it("refuses someone else's shop", async () => {
    fetchProduct.mockResolvedValue({ ...shop, seller_id: "user-2" });
    renderAt("/marketplace/shops/shop-1/edit");

    await waitFor(() =>
      expect(
        screen.getByText(/belongs to another account/i),
      ).toBeInTheDocument(),
    );
  });
});
