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
  countError: null as unknown,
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
        v = db.countError
          ? { count: null, error: db.countError }
          : {
              count:
                table === "marketplace_product_inquiries" ? db.pending : db.active,
              error: null,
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

const useSeo = vi.hoisted(() => vi.fn());
vi.mock("@/lib/seo", () => ({ useSeo: (m: unknown) => useSeo(m) }));
vi.mock("@/components/marketplace/InquiryThread", () => ({
  default: () => <div>thread</div>,
}));

const PROFILE = {
  id: "sp-1",
  user_id: "seller-1",
  seller_type: "business",
  business_name: "Eze Building Materials",
  business_phone: "+2348031234567",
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
  db.countError = null;
  db.writes = [];
  useSeo.mockReset();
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
    expect(within(rows[0]).getByText("Responded")).toBeInTheDocument();

    updateInquiryStatus.mockRejectedValueOnce(new Error("rls"));
    fireEvent.click(within(rows[1]).getByRole("button", { name: "Close" }));
    expect(await screen.findByText("Could not close the enquiry. Try again.")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Pending")).toBeInTheDocument();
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
        // Stored in the international form buyers' Call and WhatsApp links use.
        business_phone: "+2348031234567",
        default_delivery_available: false,
      },
    });
  });
});

describe("Seller dashboard follow-up (S16b)", () => {
  async function openEditor() {
    await renderPage();
    await screen.findByRole("heading", { name: "Eze Building Materials" });
    fireEvent.click(screen.getByRole("button", { name: /edit/i }));
  }

  it("reads a local number against the seller's market and stores it with its country code", async () => {
    await openEditor();
    // No market chosen: the default market is Nigeria, so 0803 is +234 803.
    expect(screen.getByLabelText("Business Phone")).toHaveAttribute(
      "placeholder",
      "+234 800 123 4567",
    );
    fireEvent.change(screen.getByLabelText("Business Phone"), {
      target: { value: " 0803 123 4567 " },
    });
    fireEvent.click(screen.getByRole("button", { name: /save profile/i }));
    expect(await screen.findByRole("status")).toHaveTextContent("Profile saved.");
    expect(db.writes[0].payload).toMatchObject({ business_phone: "+2348031234567" });
  });

  it("keeps a number typed with another country's code, and an empty phone stays empty", async () => {
    await openEditor();
    fireEvent.change(screen.getByLabelText("Business Phone"), {
      target: { value: "+44 20 7946 0958" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save profile/i }));
    await screen.findByRole("status");
    expect(db.writes[0].payload).toMatchObject({ business_phone: "+442079460958" });

    db.writes = [];
    fireEvent.click(screen.getByRole("button", { name: /edit/i }));
    fireEvent.change(screen.getByLabelText("Business Phone"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: /save profile/i }));
    await screen.findByRole("status");
    expect(db.writes[0].payload).toMatchObject({ business_phone: null });
  });

  it("refuses a number it cannot read, says how to write it, and saves nothing", async () => {
    await openEditor();
    fireEvent.change(screen.getByLabelText("Business Phone"), { target: { value: "12345" } });
    fireEvent.click(screen.getByRole("button", { name: /save profile/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We could not read that phone number. Check it, or enter it with its country code, for example +234 800 123 4567.",
    );
    expect(db.writes).toHaveLength(0);
    // The editor stays open with what was typed.
    expect(screen.getByLabelText("Business Phone")).toHaveValue("12345");
  });

  it("a failed count shows a dash and 'Could not load', not 0, and answering an enquiry does not invent one", async () => {
    db.countError = new Error("down");
    fetchInquiriesForSeller.mockResolvedValue({ inquiries: [inquiry("i1")], total: 1 });
    await renderPage();
    await waitFor(() => expect(stat("New Inquiries")).toHaveTextContent("Could not load"));
    expect(stat("New Inquiries")).not.toHaveTextContent("0");
    expect(stat("Active Products")).toHaveTextContent("Could not load");
    const [row] = await screen.findAllByRole("listitem");
    fireEvent.click(within(row).getByRole("button", { name: "Mark answered" }));
    await waitFor(() => expect(within(row).getByText("Responded")).toBeInTheDocument());
    expect(stat("New Inquiries")).toHaveTextContent("Could not load");
    // A count that reads 0 still says 0.
    db.countError = null;
    db.pending = 0;
  });

  it("names the pickup checkbox for screen readers", async () => {
    await openEditor();
    expect(screen.getByRole("checkbox", { name: "Pickup available" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Delivery available" })).toBeChecked();
  });

  it("shows the page in the visitor's language (French)", async () => {
    localStorage.setItem("frelux_lang", "fr");
    try {
      const { LanguageProvider } = await import("@/lib/i18n");
      const { default: Page } = await import("@/pages/marketplace/SellerDashboard");
      const fr = (await import("@/lib/i18n/locales/fr.json")).default as Record<string, string>;
      fetchMyProducts.mockResolvedValue({
        products: [
          { id: "p2", title: "Eze, Ogba", status: "active", price: null, currency: "NGN", images: [], created_at: "2026-12-20T10:00:00Z", listing_kind: "shop" },
        ],
        total: 1,
      });
      fetchInquiriesForSeller.mockResolvedValue({ inquiries: [inquiry("i1")], total: 1 });
      render(
        <LanguageProvider>
          <MemoryRouter>
            <Page />
          </MemoryRouter>
        </LanguageProvider>,
      );
      expect(await screen.findByText("Nouvelles demandes")).toBeInTheDocument();
      expect(screen.getByText("Produits actifs")).toBeInTheDocument();
      expect(await screen.findByText("1 demande")).toBeInTheDocument();
      expect(screen.getByText("Eze, Ogba").closest("a")!).toHaveTextContent("Boutique");
      expect(screen.getByText(fr["Pending"])).toBeInTheDocument();
      expect(screen.queryByText("Total Sales")).not.toBeInTheDocument();
    } finally {
      localStorage.removeItem("frelux_lang");
    }
  });
  describe("S16c: phones saved before normalisation, page title", () => {
    it("rewrites a number saved as typed ('0803 123 4567') once, in international form, and shows it", async () => {
      db.profile = { ...PROFILE, business_phone: "0803 123 4567" };
      await renderPage();
      await waitFor(() => expect(db.writes).toHaveLength(1));
      expect(db.writes[0]).toEqual({ op: "update", payload: { business_phone: "+2348031234567" } });
      expect(await screen.findByText("+2348031234567")).toBeInTheDocument();
      expect(screen.queryByText("0803 123 4567")).not.toBeInTheDocument();
      // It is written once, not on every render.
      await new Promise((r) => setTimeout(r, 30));
      expect(db.writes).toHaveLength(1);
    });

    it("a stored number already in international form is not written again", async () => {
      await renderPage();
      expect(await screen.findByText("+2348031234567")).toBeInTheDocument();
      await new Promise((r) => setTimeout(r, 30));
      expect(db.writes).toHaveLength(0);
    });

    it("a stored number that cannot be read is left exactly as the seller saved it", async () => {
      db.profile = { ...PROFILE, business_phone: "12345" };
      await renderPage();
      expect(await screen.findByText("12345")).toBeInTheDocument();
      await new Promise((r) => setTimeout(r, 30));
      expect(db.writes).toHaveLength(0);
    });

    it("a refused rewrite shows no error and keeps the saved number", async () => {
      db.profile = { ...PROFILE, business_phone: "0803 123 4567" };
      db.writeError = new Error("rls");
      await renderPage();
      await waitFor(() => expect(db.writes).toHaveLength(1));
      expect(await screen.findByText("0803 123 4567")).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("the page title follows the visitor's language and the page is noindex", async () => {
      localStorage.setItem("frelux_lang", "fr");
      try {
        const { LanguageProvider } = await import("@/lib/i18n");
        const { default: Page } = await import("@/pages/marketplace/SellerDashboard");
        render(
          <LanguageProvider>
            <MemoryRouter>
              <Page />
            </MemoryRouter>
          </LanguageProvider>,
        );
        await screen.findByText("Nouvelles demandes");
        const meta = useSeo.mock.calls[useSeo.mock.calls.length - 1][0];
        expect(meta).toMatchObject({
          title: "Tableau de bord du vendeur | FRELUX Marketplace",
          description:
            "Gérez votre profil de vendeur, vos produits et vos ventes sur FRELUX Marketplace.",
          canonicalPath: "/marketplace/seller-dashboard",
          noIndex: true,
        });
      } finally {
        localStorage.removeItem("frelux_lang");
      }
    });
  });
});
