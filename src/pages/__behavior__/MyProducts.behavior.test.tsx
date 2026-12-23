import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

/**
 * Site-wide batch S25: a seller's own product list `/marketplace/products/my`.
 *
 * The page, the legacy `/marketplace/my-products/` redirect, the price text,
 * status labels, pagination and the language layer are real. Sign-in, the
 * product reads/writes and the promotion-verify call stand in.
 */

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({
  user: { id: "seller-1" } as { id: string } | null,
  fetch: vi.fn(),
  del: vi.fn(),
  updates: [] as { id: unknown; status: unknown }[],
  updateRows: null as null | Row[],
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getUser: async () => ({ data: { user: state.user } }),
      getSession: async () => ({ data: { session: { access_token: "t" } } }),
    },
    from: () => {
      let patch: Row = {};
      const q: Record<string, unknown> = {};
      q.update = (p: Row) => ((patch = p), q);
      q.eq = (_c: string, id: unknown) => (
        state.updates.push({ id, status: patch.status }),
        q
      );
      q.select = async () => ({
        data: state.updateRows ?? [{ id: "x" }],
        error: null,
      });
      return q;
    },
  },
}));
vi.mock("@/lib/marketplace-products", async () => {
  const actual = await vi.importActual<Record<string, unknown>>(
    "@/lib/marketplace-products",
  );
  return {
    ...actual,
    fetchMyProducts: (...a: unknown[]) => state.fetch(...a),
    deleteProduct: (...a: unknown[]) => state.del(...a),
  };
});
vi.mock("@/lib/seo", () => ({ useSeo: () => undefined }));

import MyProducts from "@/pages/marketplace/MyProducts";
import MyProductsLegacyRedirect from "@/pages/marketplace/MyProductsLegacyRedirect";

function product(id: string, status: string, title = `Product ${id}`): Row {
  return {
    id,
    title,
    status,
    listing_kind: "product",
    condition: "new",
    images: [],
    primary_image_idx: 0,
    price: 5000,
    currency: "NGN",
    view_count: 3,
    inquiry_count: 1,
  };
}

function Where() {
  const l = useLocation();
  return <p data-testid="where">{l.pathname + l.search}</p>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/marketplace/products/my"
          element={
            <>
              <MyProducts />
              <Where />
            </>
          }
        />
        <Route
          path="/marketplace/my-products"
          element={<MyProductsLegacyRedirect />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

async function settle() {
  for (let i = 0; i < 4; i++) await act(async () => {});
}

const fetchSpy = vi.fn();
beforeEach(() => {
  state.user = { id: "seller-1" };
  state.fetch.mockReset();
  state.del.mockReset();
  state.updates = [];
  state.updateRows = null;
  fetchSpy.mockReset();
  vi.stubGlobal("fetch", fetchSpy);
  vi.stubGlobal("confirm", () => true);
});
afterEach(() => vi.unstubAllGlobals());

describe("My Products (behaviour, batch S25)", () => {
  it("returning from payment via the old address keeps the reference, checks it and says the promotion is live", async () => {
    state.fetch.mockResolvedValue({
      products: [product("p1", "active")],
      total: 1,
    });
    fetchSpy.mockResolvedValue({ json: async () => ({ status: "active" }) });
    renderAt("/marketplace/my-products?promotion=PRM-42");
    await settle();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toMatch(/functions\/v1\/promotion-verify$/);
    expect(JSON.parse(init.body)).toEqual({ reference: "PRM-42" });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Payment confirmed. Your promotion is live.",
    );
    expect(screen.getByTestId("where")).toHaveTextContent(
      /^\/marketplace\/products\/my$/,
    );
  });

  it("an unconfirmed payment is reported, and the reference is kept for a later check", async () => {
    state.fetch.mockResolvedValue({ products: [], total: 0 });
    fetchSpy.mockResolvedValue({ json: async () => ({ status: "pending" }) });
    renderAt("/marketplace/products/my?promotion=PRM-7");
    await settle();
    expect(screen.getByRole("status")).toHaveTextContent(
      "has not been confirmed yet",
    );
    expect(screen.getByTestId("where")).toHaveTextContent("?promotion=PRM-7");
  });

  it("a failed read says so with Try again instead of 'No products yet'", async () => {
    state.fetch.mockRejectedValueOnce(new Error("timeout"));
    renderAt("/marketplace/products/my");
    await settle();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "We could not load your products",
    );
    expect(screen.queryByText("No products yet")).not.toBeInTheDocument();
    state.fetch.mockResolvedValue({
      products: [product("p1", "active")],
      total: 1,
    });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await settle();
    expect(screen.getByText("Product p1")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("signed out: asks to sign in and returns here, reading no products", async () => {
    state.user = null;
    renderAt("/marketplace/products/my");
    await settle();
    expect(state.fetch).not.toHaveBeenCalled();
    expect(screen.queryByText("No products yet")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login?redirect=%2Fmarketplace%2Fproducts%2Fmy",
    );
  });

  it("tab counts use the query total, not this page; an empty tab names itself", async () => {
    state.fetch.mockResolvedValue({
      products: Array.from({ length: 10 }, (_, i) =>
        product(`p${i}`, "active"),
      ),
      total: 23,
    });
    renderAt("/marketplace/products/my");
    await settle();
    expect(
      screen.getByRole("button", { name: "all (23)" }),
    ).toBeInTheDocument();
    // Other tabs' totals are unknown; they used to read "paused (0)".
    expect(screen.getByRole("button", { name: "paused" })).toBeInTheDocument();
    state.fetch.mockResolvedValue({ products: [], total: 0 });
    fireEvent.click(screen.getByRole("button", { name: "paused" }));
    await settle();
    expect(state.fetch).toHaveBeenLastCalledWith("seller-1", {
      status: "paused",
      limit: 10,
      offset: 0,
    });
    expect(screen.getByText("No paused products.")).toBeInTheDocument();
    expect(screen.queryByText("No products yet")).not.toBeInTheDocument();
  });

  it("a slower answer for an earlier tab does not replace the tab now open", async () => {
    let resolveActive: (v: unknown) => void = () => {};
    state.fetch
      .mockResolvedValueOnce({
        products: [product("a0", "active", "First")],
        total: 1,
      })
      .mockReturnValueOnce(new Promise((r) => (resolveActive = r)))
      .mockResolvedValueOnce({
        products: [product("s1", "sold", "Sold mixer")],
        total: 1,
      });
    renderAt("/marketplace/products/my");
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "active" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "sold" }));
    await settle();
    await act(async () => {
      resolveActive({
        products: [product("a1", "active", "Old list")],
        total: 9,
      });
    });
    await settle();
    expect(screen.getByText("Sold mixer")).toBeInTheDocument();
    expect(screen.queryByText("Old list")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "sold (1)" }),
    ).toBeInTheDocument();
  });

  it("pausing on the Active tab removes it from that tab; a refused write is reported, not shown as paused", async () => {
    state.fetch.mockResolvedValue({
      products: [
        product("p1", "active", "Cement bags"),
        product("p2", "active", "Rods"),
      ],
      total: 2,
    });
    renderAt("/marketplace/products/my");
    await settle();
    fireEvent.click(screen.getByRole("button", { name: /^active/ }));
    await settle();

    state.updateRows = [];
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Pause Cement bags" }),
      );
    });
    await settle();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This product could not be updated.",
    );
    expect(
      screen.getByRole("button", { name: "Pause Cement bags" }),
    ).toBeInTheDocument();

    state.updateRows = null;
    state.fetch.mockResolvedValue({
      products: [product("p2", "active", "Rods")],
      total: 1,
    });
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Pause Cement bags" }),
      );
    });
    await settle();
    expect(state.updates[state.updates.length - 1]).toEqual({
      id: "p1",
      status: "paused",
    });
    expect(screen.queryByText("Cement bags")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "active (1)" }),
    ).toBeInTheDocument();
  });

  it("a double tap on Delete deletes once", async () => {
    state.fetch.mockResolvedValue({
      products: [product("p1", "active", "Tiles")],
      total: 1,
    });
    let finish: () => void = () => {};
    state.del.mockReturnValue(new Promise<void>((r) => (finish = r)));
    renderAt("/marketplace/products/my");
    await settle();
    const del = screen.getByRole("button", { name: "Delete Tiles" });
    fireEvent.click(del);
    fireEvent.click(del);
    await act(async () => finish());
    await settle();
    expect(state.del).toHaveBeenCalledTimes(1);
  });
});
