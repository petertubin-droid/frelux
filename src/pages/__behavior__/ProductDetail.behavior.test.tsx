import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

// Site-wide batch S14: a marketplace product `/marketplace/products/:id` as a
// buyer uses it: look through the photos, read the price and saving, call or
// WhatsApp the seller, send an inquiry, share, and move on to a similar
// product. The page and the real @/lib/marketplace-products and
// @/lib/marketplace-inquiry-thread run against a small table mock; only
// Supabase, SEO, the ad slot and the thread widget are replaced.

vi.mock("@/lib/seo", () => ({ useSeo: () => {} }));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/marketplace/InquiryThread", () => ({
  default: ({ inquiryId }: { inquiryId: string }) => (
    <div data-testid="thread">thread {inquiryId}</div>
  ),
}));

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  user: null as { id: string } | null,
  failProductRead: 0,
  failInsert: false,
  inserts: [] as { table: string; row: Row }[],
}));

vi.mock("@/lib/supabase", () => {
  function chain(table: string) {
    const filters: ((r: Row) => boolean)[] = [];
    let insertRow: Row | null = null;
    const q: Record<string, unknown> = {};
    const rows = () =>
      (db.tables[table] ?? []).filter((r) => filters.every((f) => f(r)));
    q.select = () => q;
    q.order = () => q;
    q.limit = () => q;
    q.eq = (c: string, v: unknown) => (filters.push((r) => r[c] === v), q);
    q.neq = (c: string, v: unknown) => (filters.push((r) => r[c] !== v), q);
    q.insert = (row: Row) => ((insertRow = row), q);
    q.single = async () => {
      if (insertRow) {
        if (db.failInsert) return { data: null, error: { message: "rls" } };
        const saved = { id: "inq-new", ...insertRow };
        db.inserts.push({ table, row: insertRow });
        db.tables[table] = [...(db.tables[table] ?? []), saved];
        return { data: saved, error: null };
      }
      if (table === "marketplace_products" && db.failProductRead > 0) {
        db.failProductRead -= 1;
        return { data: null, error: { code: "500", message: "down" } };
      }
      const r = rows()[0];
      return r
        ? { data: r, error: null }
        : { data: null, error: { code: "PGRST116", message: "none" } };
    };
    q.maybeSingle = async () => ({ data: rows()[0] ?? null, error: null });
    q.then = (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
      Promise.resolve({ data: rows(), error: null }).then(res, rej);
    return q;
  }
  return {
    supabase: {
      from: (t: string) => chain(t),
      rpc: async () => ({ data: null, error: null }),
      auth: { getUser: async () => ({ data: { user: db.user } }) },
    },
  };
});

function product(over: Row = {}): Row {
  return {
    id: "p1",
    seller_id: "s1",
    title: "Dangote cement 50kg",
    description: "Fresh stock",
    category_id: "cat-cement",
    listing_kind: "material",
    business_name: null,
    opening_hours: null,
    contact_phone: null,
    address: null,
    price: 9500,
    compare_at_price: null,
    currency: "NGN",
    negotiable: false,
    condition: "new",
    quantity: 40,
    unit: "bags",
    images: ["a.jpg", "b.jpg", "c.jpg"],
    primary_image_idx: 1,
    location_state: "Lagos",
    location_country: "NG",
    location_city: "Ikeja",
    location_area: null,
    delivery_available: false,
    delivery_fee: null,
    pickup_available: true,
    specs: {},
    tags: [],
    brand: null,
    status: "active",
    admin_removed: false,
    view_count: 3,
    created_at: "2026-12-01T00:00:00Z",
    ...over,
  };
}

async function open(id = "p1") {
  const Page = (await import("@/pages/marketplace/ProductDetail")).default;
  render(
    <MemoryRouter initialEntries={[`/marketplace/products/${id}`]}>
      <Routes>
        <Route path="/marketplace/products/:id" element={<Page />} />
        <Route path="/login" element={<p>login page</p>} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findAllByText(/Dangote cement|Roofing sheets|Builders' yard/);
}

const mainPhoto = () =>
  screen
    .getAllByRole("img")
    .find((i) => i.getAttribute("alt") === "Dangote cement 50kg")!;

beforeEach(() => {
  db.tables = {
    marketplace_products: [product()],
    marketplace_product_categories: [
      { id: "cat-cement", name: "Cement", slug: "cement", is_active: true },
    ],
    marketplace_product_inquiries: [],
  };
  db.user = null;
  db.failProductRead = 0;
  db.failInsert = false;
  db.inserts = [];
});

describe("Product detail, as a buyer uses it", () => {
  it("opens on the cover photo and a thumbnail click changes the photo", async () => {
    await open();
    expect(mainPhoto()).toHaveAttribute("src", "b.jpg");
    expect(
      screen.getByRole("button", { name: "Show photo 2 of 3" }),
    ).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Show photo 3 of 3" }));
    expect(mainPhoto()).toHaveAttribute("src", "c.jpg");
    fireEvent.click(screen.getByRole("button", { name: "Show photo 1 of 3" }));
    expect(mainPhoto()).toHaveAttribute("src", "a.jpg");
  });

  it("₦8,000 against ₦10,000 is 20% off, with ₦10,000 struck through", async () => {
    db.tables.marketplace_products = [
      product({ price: 8000, compare_at_price: 10000 }),
    ];
    await open();
    expect(screen.getByText("20% OFF")).toBeInTheDocument();
    expect(screen.getByText("₦10,000")).toHaveClass("line-through");
  });

  it("a tiny saving (₦10,000 vs ₦10,040 = 0.4%) prints no badge and no bare 0", async () => {
    db.tables.marketplace_products = [
      product({ price: 10000, compare_at_price: 10040 }),
    ];
    await open();
    expect(screen.queryByText(/% OFF/)).toBeNull();
    expect(screen.queryByText(/^0$/)).toBeNull();
  });

  it("a Nigerian seller's 0803 123 4567 becomes +234 803 123 4567 for Call and WhatsApp", async () => {
    db.tables.marketplace_products = [
      product({
        specs: { contact_phone: "0803 123 4567", supplier_name: "Ade Blocks" },
      }),
    ];
    await open();
    expect(screen.getByRole("link", { name: /Call Supplier/ })).toHaveAttribute(
      "href",
      "tel:+2348031234567",
    );
    const wa = screen.getByRole("link", { name: /WhatsApp Quote/ });
    expect(wa.getAttribute("href")).toMatch(
      /^https:\/\/wa\.me\/2348031234567\?text=/,
    );
    expect(decodeURIComponent(wa.getAttribute("href")!)).toContain(
      'Hello Ade Blocks, I am contacting you from FRELUX Marketplace regarding "Dangote cement 50kg" (₦9,500)',
    );
  });

  it("a number that cannot be read as international gets no WhatsApp link", async () => {
    db.tables.marketplace_products = [
      product({
        location_country: null,
        specs: { contact_phone: "0803 123 4567" },
      }),
    ];
    await open();
    expect(
      screen.getByRole("link", { name: /Call Supplier/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /WhatsApp Quote/ })).toBeNull();
  });

  it("with no area and no state the location reads 'Ikeja', not 'Ikeja, '", async () => {
    db.tables.marketplace_products = [product({ location_state: null })];
    await open();
    const lines = screen.getAllByText(/Ikeja/).map((e) => e.textContent);
    expect(lines).toContain("Ikeja");
    for (const l of lines) expect(l).not.toMatch(/,\s*$/);
  });

  it("signed out, Send Inquiry goes to login and nothing is written", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: /Contact Seller/ }));
    fireEvent.change(screen.getByPlaceholderText(/Is it still available/), {
      target: { value: "Is this still available?" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Inquiry/ }));
    expect(await screen.findByText("login page")).toBeInTheDocument();
    expect(db.inserts).toEqual([]);
  });

  it("signed in: short message and negative offer are refused; a valid one is sent once with trimmed fields", async () => {
    db.user = { id: "buyer-1" };
    await open();
    fireEvent.click(screen.getByRole("button", { name: /Contact Seller/ }));
    const msg = screen.getByPlaceholderText(/Is it still available/);
    fireEvent.change(msg, { target: { value: "  hi  " } });
    fireEvent.click(screen.getByRole("button", { name: /Send Inquiry/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /at least 10 characters/,
    );

    fireEvent.change(msg, {
      target: { value: "  Can you deliver 40 bags to Yaba?  " },
    });
    fireEvent.change(screen.getByPlaceholderText("Offer price (₦)"), {
      target: { value: "-5" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Inquiry/ }));
    // The short-message alert is still on screen until the click is handled,
    // so wait for the alert's wording to change rather than for any alert.
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/valid offer price/),
    );
    expect(db.inserts).toEqual([]);

    fireEvent.change(screen.getByPlaceholderText("Offer price (₦)"), {
      target: { value: "360000" },
    });
    fireEvent.change(screen.getByPlaceholderText("Phone (optional)"), {
      target: { value: " 08031234567 " },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Inquiry/ }));
    expect(
      await screen.findByText(/Your inquiry has been sent/),
    ).toBeInTheDocument();
    expect(db.inserts).toEqual([
      {
        table: "marketplace_product_inquiries",
        row: {
          product_id: "p1",
          buyer_id: "buyer-1",
          message: "Can you deliver 40 bags to Yaba?",
          offered_price: 360000,
          contact_phone: "08031234567",
          status: "pending",
        },
      },
    ]);
    expect(screen.getByTestId("thread")).toHaveTextContent("thread inq-new");
  });

  it("a refused inquiry says so instead of looking sent", async () => {
    db.user = { id: "buyer-1" };
    db.failInsert = true;
    await open();
    fireEvent.click(screen.getByRole("button", { name: /Contact Seller/ }));
    fireEvent.change(screen.getByPlaceholderText(/Is it still available/), {
      target: { value: "Is this still available?" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Inquiry/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not be sent/,
    );
    expect(screen.queryByText(/Your inquiry has been sent/)).toBeNull();
  });

  it("moving to a similar product clears the last product's sent inquiry and thread", async () => {
    db.user = { id: "buyer-1" };
    db.tables.marketplace_products = [
      product(),
      product({
        id: "p2",
        title: "Roofing sheets",
        images: ["r.jpg"],
        primary_image_idx: 0,
        price: 7000,
      }),
    ];
    await open();
    fireEvent.click(screen.getByRole("button", { name: /Contact Seller/ }));
    fireEvent.change(screen.getByPlaceholderText(/Is it still available/), {
      target: { value: "Is this still available?" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Inquiry/ }));
    await screen.findByText(/Your inquiry has been sent/);

    fireEvent.click(
      await screen.findByRole("link", { name: /Roofing sheets/ }),
    );
    expect(
      await screen.findByRole("heading", { name: "Roofing sheets" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText(/Your inquiry has been sent/)).toBeNull(),
    );
    expect(screen.queryByTestId("thread")).toBeNull();
    expect(
      screen.getByRole("button", { name: /Contact Seller/ }),
    ).toBeInTheDocument();
  });

  it("a failed read says so with Try again, and Try again loads the product", async () => {
    db.failProductRead = 1;
    const Page = (await import("@/pages/marketplace/ProductDetail")).default;
    render(
      <MemoryRouter initialEntries={["/marketplace/products/p1"]}>
        <Routes>
          <Route path="/marketplace/products/:id" element={<Page />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(
      await screen.findByText("We could not load this product"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Product not found")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Dangote cement 50kg" }),
    ).toBeInTheDocument();
  });

  it("a shop with quantity 0 is not 'out of stock'; it still says Contact Seller", async () => {
    db.tables.marketplace_products = [
      product({
        listing_kind: "shop",
        business_name: "Builders' yard",
        price: null,
        quantity: 0,
      }),
    ];
    await open();
    expect(screen.queryByText(/nothing left in stock/)).toBeNull();
    expect(
      screen.getByRole("button", { name: /Contact Seller/ }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Price on request").length).toBeGreaterThan(0);
  });

  it("a material with quantity 0 offers 'Ask about restock'", async () => {
    db.tables.marketplace_products = [product({ quantity: 0 })];
    await open();
    expect(screen.getByText(/nothing left in stock/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Ask about restock/ }),
    ).toBeInTheDocument();
  });

  it("Share without a share sheet copies the link and says so; a refused copy says that too", async () => {
    Object.defineProperty(navigator, "share", {
      value: undefined,
      configurable: true,
    });
    const writeText = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("no"));
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    await open();
    fireEvent.click(screen.getByRole("button", { name: /Share/ }));
    expect(await screen.findByRole("status")).toHaveTextContent("Link copied");
    fireEvent.click(screen.getByRole("button", { name: /Share/ }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      /Could not copy the link\./,
    );
    expect(writeText).toHaveBeenCalledTimes(2);
  });
});
