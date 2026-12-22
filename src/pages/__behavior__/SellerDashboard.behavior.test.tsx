import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

/**
 * Site-wide batch S16: the seller's dashboard.
 *
 * The page, its pagination and `formatByCode` are real. Supabase (a small
 * table mock that records writes), the products/inquiries reads, the thread
 * widget and SEO stand in.
 */

const fetchMyProducts = vi.fn();
const fetchInquiriesForSeller = vi.fn();
const updateInquiryStatus = vi.fn();

vi.mock("@/lib/marketplace-products", async () => {
  const actual = await vi.importActual<Record<string, unknown>>(
    "@/lib/marketplace-products",
  );
  return {
    ...actual,
    fetchMyProducts: (...a: unknown[]) => fetchMyProducts(...a),
    fetchInquiriesForSeller: (...a: unknown[]) => fetchInquiriesForSeller(...a),
    updateInquiryStatus: (...a: unknown[]) => updateInquiryStatus(...a),
  };
});

const db = vi.hoisted(() => ({
  profile: null as Record<string, unknown> | null,
  profileError: null as unknown,
  writeError: null as unknown,
  pending: 0,
  active: 0,
  writes: [] as { op: string; payload: unknown }[],
}));

vi.mock("@/lib/supabase", () => {
  function builder(table: string) {
    let op = "select";
    let payload: unknown;
    let head = false;
    const b: Record<string, unknown> = {};
    b.select = (_c?: string, opts?: { head?: boolean }) => {
      head = !!opts?.head;
      return b;
    };
    b.eq = () => b;
    b.update = (p: unknown) => {
      op = "update";
      payload = p;
      db.writes.push({ op, payload });
      return b;
    };
    b.insert = (p: unknown) => {
      op = "insert";
      payload = p;
      db.writes.push({ op, payload });
      return Promise.resolve({ error: db.writeError });
    };
    b.maybeSingle = () =>
      Promise.resolve(
        db.profileError
          ? { data: null, error: db.profileError }
          : { data: db.profile, error: null },
      );
    b.then = (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => {
      let v: unknown = { data: null, error: null };
      if (op === "update") v = { error: db.writeError };
      else if (head)
        v = {
          count:
            table === "marketplace_product_inquiries" ? db.pending : db.active,
        };
      return Promise.resolve(v).then(res, rej);
    };
    return b;
  }
  return {
    supabase: {
      auth: {
        getUser: async () => ({ data: { user: { id: "seller-1" } } }),
      },
      from: (t: string) => builder(t),
    },
    isSupabaseConfigured: true,
  };
});

vi.mock("@/lib/seo", () => ({ useSeo: () => undefined }));
vi.mock("@/components/marketplace/InquiryThread", () => ({
  default: () => <div>thread</div>,
}));

const PROFILE = {
  id: "sp-1",
  user_id: "seller-1",
  seller_type: "business",
  business_name: "Eze Building Materials",
  business_phone: "+234 803 123 4567",
  business_address: "12 Ogba Road, Ikeja",
  default_delivery_available: true,
  default_pickup_available: true,
  verification_status: "verified",
  rating_avg: 4.25,
  rating_count: 8,
  total_sales: 31,
};

function inquiry(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    message: "Can you do 40 bags?",
    status: "pending",
    offered_price: 360,
    created_at: "2026-12-20T10:00:00Z",
    buyer: { id: "b1", full_name: "Ada Obi", avatar_url: null },
    product: { id: "p1", title: "Cement 50 kg", currency: "USD" },
    ...extra,
  };
}

async function renderPage() {
  const { default: Page } = await import("@/pages/marketplace/SellerDashboard");
  render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  db.profile = { ...PROFILE };
  db.profileError = null;
  db.writeError = null;
  db.pending = 2;
  db.active = 1;
  db.writes = [];
  fetchMyProducts.mockReset();
  fetchInquiriesForSeller.mockReset();
  updateInquiryStatus.mockReset();
  fetchMyProducts.mockResolvedValue({ products: [], total: 0 });
  fetchInquiriesForSeller.mockResolvedValue({ inquiries: [], total: 0 });
  updateInquiryStatus.mockResolvedValue(undefined);
});

function stat(label: string) {
  return screen.getByText(label).parentElement!.parentElement!;
}

describe("Seller dashboard (S16)", () => {
  it("shows the saved profile and stats: 4.3 (8) rating, 31 sales, 2 new enquiries", async () => {
    await renderPage();
    expect(await screen.findByRole("heading", { name: "Eze Building Materials" })).toBeInTheDocument();
    expect(stat("Rating")).toHaveTextContent("4.3 (8)");
    expect(stat("Total Sales")).toHaveTextContent("31");
    await waitFor(() => expect(stat("New Inquiries")).toHaveTextContent("2"));
    expect(stat("Active Products")).toHaveTextContent("1");
  });

  it("prints a buyer's offer in the product's currency, not in naira", async () => {
    fetchInquiriesForSeller.mockResolvedValue({ inquiries: [inquiry("i1")], total: 1 });
    await renderPage();
    const offer = await screen.findByText(/Offer:/);
    expect(offer).toHaveTextContent("$360");
    expect(offer).not.toHaveTextContent("₦");
  });

  it("marking an enquiry answered lowers New Inquiries by one; a refused update keeps it and says so", async () => {
    fetchInquiriesForSeller.mockResolvedValue({
      inquiries: [inquiry("i1"), inquiry("i2", { buyer: { id: "b2", full_name: "Tunde", avatar_url: null } })],
      total: 2,
    });
    await renderPage();
    await waitFor(() => expect(stat("New Inquiries")).toHaveTextContent("2"));
    const rows = await screen.findAllByRole("listitem");
    fireEvent.click(within(rows[0]).getByRole("button", { name: "Mark answered" }));
    await waitFor(() => expect(stat("New Inquiries")).toHaveTextContent("1"));
    expect(updateInquiryStatus).toHaveBeenCalledWith("i1", "responded");
    expect(within(rows[0]).getByText("responded")).toBeInTheDocument();

    updateInquiryStatus.mockRejectedValueOnce(new Error("rls"));
    fireEvent.click(within(rows[1]).getByRole("button", { name: "Close" }));
    expect(await screen.findByText("Could not close the enquiry. Try again.")).toBeInTheDocument();
    expect(within(rows[1]).getByText("pending")).toBeInTheDocument();
    expect(stat("New Inquiries")).toHaveTextContent("1");
  });

  it("a shop listing reads 'Shop', not ₦0, beside a priced material", async () => {
    fetchMyProducts.mockResolvedValue({
      products: [
        { id: "p1", title: "Cement 50 kg", status: "active", price: 8000, currency: "NGN", images: [], created_at: "2026-12-20T10:00:00Z", listing_kind: "material" },
        { id: "p2", title: "Eze Building Materials, Ogba", status: "active", price: null, currency: "NGN", images: [], created_at: "2026-12-20T10:00:00Z", listing_kind: "shop" },
      ],
      total: 2,
    });
    await renderPage();
    const shop = (await screen.findByText("Eze Building Materials, Ogba")).closest("a")!;
    expect(shop).toHaveTextContent("Shop");
    expect(shop).not.toHaveTextContent("₦0");
    expect(screen.getByText("Cement 50 kg").closest("a")!).toHaveTextContent("₦8,000");
  });

  it("failed product and enquiry reads say so with Try again, instead of 'No products yet'", async () => {
    fetchMyProducts.mockRejectedValueOnce(new Error("down"));
    fetchInquiriesForSeller.mockRejectedValueOnce(new Error("down"));
    await renderPage();
    expect(await screen.findByText("We could not load your products.")).toBeInTheDocument();
    expect(screen.getByText("We could not load your buyer enquiries.")).toBeInTheDocument();
    expect(screen.queryByText("No products yet")).not.toBeInTheDocument();
    const retries = screen.getAllByRole("button", { name: "Try again" });
    retries.forEach((b) => fireEvent.click(b));
    expect(await screen.findByText("No products yet")).toBeInTheDocument();
    expect(fetchMyProducts).toHaveBeenCalledTimes(2);
    expect(fetchInquiriesForSeller).toHaveBeenCalledTimes(2);
  });

  it("a failed profile read is not shown as a blank 'Individual Seller'", async () => {
    db.profileError = new Error("down");
    await renderPage();
    expect(await screen.findByText("We could not load your seller profile.")).toBeInTheDocument();
    expect(screen.queryByText("Individual Seller")).not.toBeInTheDocument();
    db.profileError = null;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Eze Building Materials" })).toBeInTheDocument();
  });

  it("saves trimmed edits, Cancel restores the saved profile, and a failed save keeps the editor with a message", async () => {
    await renderPage();
    await screen.findByRole("heading", { name: "Eze Building Materials" });

    fireEvent.click(screen.getByRole("button", { name: /edit/i }));
    fireEvent.change(screen.getByLabelText("Business Name"), { target: { value: "Typo Ltd" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("heading", { name: "Eze Building Materials" })).toBeInTheDocument();
    expect(db.writes).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: /edit/i }));
    fireEvent.change(screen.getByLabelText("Business Name"), { target: { value: "  Eze & Sons  " } });
    fireEvent.click(screen.getByLabelText("Delivery available"));
    db.writeError = new Error("refused");
    fireEvent.click(screen.getByRole("button", { name: /save profile/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save your profile");
    expect(screen.getByLabelText("Business Name")).toHaveValue("  Eze & Sons  ");

    db.writeError = null;
    db.writes = [];
    fireEvent.click(screen.getByRole("button", { name: /save profile/i }));
    expect(await screen.findByRole("status")).toHaveTextContent("Profile saved.");
    expect(db.writes[0]).toMatchObject({
      op: "update",
      payload: {
        business_name: "Eze & Sons",
        business_phone: "+234 803 123 4567",
        default_delivery_available: false,
      },
    });
  });
});
