import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Site-wide batch S11: the supplier workspace as a supplier uses it — add a
// listing, add/remove delivery zones, quote a buyer's request, move an order
// along. The page and every @/lib/suppliers rule are real; only auth and
// Supabase are mocked. The table mock applies eq / in / limit like the
// database, so the tests see the rows a real query would return.

const auth = vi.hoisted(() => ({
  current: { user: null as null | { id: string }, loading: false },
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth.current }));
vi.mock("@/lib/seo", () => ({ useSeo: () => {} }));

type Row = Record<string, unknown>;
type Err = { message: string } | null;
const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  readErrors: {} as Record<string, Err>,
  writeErrors: {} as Record<string, Err>,
  writes: [] as { table: string; op: string; payload?: unknown; filters: unknown[] }[],
  invoke: vi.fn(),
  gate: null as null | Promise<unknown>,
  readCount: 0,
}));

vi.mock("@/lib/supabase", () => {
  function chain(table: string) {
    let op: "read" | "insert" | "update" | "delete" = "read";
    let payload: unknown;
    const filters: [string, string, unknown][] = [];
    let limit = Infinity;
    const q: Record<string, unknown> = {};
    q.select = () => q;
    q.order = () => q;
    q.eq = (c: string, v: unknown) => (filters.push(["eq", c, v]), q);
    q.in = (c: string, v: unknown) => (filters.push(["in", c, v]), q);
    q.limit = (n: number) => ((limit = n), q);
    q.insert = (p: unknown) => ((op = "insert"), (payload = p), q);
    q.update = (p: unknown) => ((op = "update"), (payload = p), q);
    q.delete = () => ((op = "delete"), q);
    const rows = () =>
      (db.tables[table] ?? [])
        .filter((r) =>
          filters.every(([kind, c, v]) =>
            kind === "eq" ? r[c] === v : (v as unknown[]).includes(r[c]),
          ),
        )
        .slice(0, limit);
    const resolve = async (single: boolean) => {
      if (op !== "read") {
        if (op === "insert" && db.gate) await db.gate;
        db.writes.push({ table, op, payload, filters: [...filters] });
        const error = db.writeErrors[table] ?? null;
        return { data: error ? null : { id: `${table}-new`, ...(payload as Row) }, error };
      }
      db.readCount += 1;
      const error = db.readErrors[table] ?? null;
      if (error) return { data: null, error };
      const found = rows();
      return { data: single ? (found[0] ?? null) : found, error: null };
    };
    q.single = () => resolve(true);
    q.maybeSingle = () => resolve(true);
    q.then = (ok: (r: unknown) => unknown, fail?: (e: unknown) => unknown) =>
      resolve(false).then(ok, fail);
    return q;
  }
  return {
    supabase: {
      from: (table: string) => chain(table),
      functions: { invoke: (...a: unknown[]) => db.invoke(...a) },
    },
  };
});

import SupplierWorkspace from "@/pages/suppliers/SupplierWorkspace";

const USER = "sup-user-1";

function profile(over: Row = {}): Row {
  return {
    id: "sup-1",
    user_id: USER,
    company_name: "Accra Building Supplies",
    contact_name: "Ama",
    market_code: "GH",
    city: "Accra",
    neighbourhood: "Spintex",
    address: "12 Spintex Rd",
    phone: "+233200000000",
    email: "ama@example.com",
    business_reg_no: "CS123",
    tax_id: null,
    product_categories: ["cement"],
    public_slug: "accra-building-supplies",
    verification_level: "self_declared",
    delivery_fee_model: "quoted",
    ...over,
  };
}

function seed() {
  db.tables = {
    supplier_profiles: [profile()],
    supplier_inventory_items: [],
    supplier_verification_events: [],
    material_request_quotes: [],
    material_orders: [],
    material_order_events: [],
    supplier_delivery_zones: [
      { id: "z-1", supplier_id: "sup-1", city: "Accra", neighbourhood: "Tema", delivery_fee: 50, currency: "GHS", is_active: true },
    ],
    material_requests: [
      { id: "r-gh", reference: "MR-261221-GH01", market_code: "GH", currency: "GHS", status: "open", title: "Cement and rods for a bungalow", city: "Accra", neighbourhood: "East Legon", needed_by: null, notes: null },
      { id: "r-ng", reference: "MR-261221-NG01", market_code: "NG", currency: "NGN", status: "open", title: "Lagos job", city: "Lagos", neighbourhood: null, needed_by: null, notes: null },
    ],
    // 1,000 lines on other requests come first; the Ghana request's two
    // lines come after them, as they would in a busy table.
    material_request_items: [
      ...Array.from({ length: 1000 }, (_, i) => ({ id: `other-${i}`, request_id: "r-ng", product_name: `Item ${i}`, unit: "bag", quantity: 1 })),
      { id: "l-1", request_id: "r-gh", product_name: "Ghacem 42.5 cement", brand: null, specification: null, unit: "bag", quantity: 50 },
      { id: "l-2", request_id: "r-gh", product_name: "Y12 bar", brand: null, specification: "12 m", unit: "length", quantity: 2 },
    ],
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <SupplierWorkspace />
    </MemoryRouter>,
  );
}

function deferred<T = void>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

const tab = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  auth.current = { user: { id: USER }, loading: false };
  seed();
  db.readErrors = {};
  db.writeErrors = {};
  db.writes = [];
  db.gate = null;
  db.readCount = 0;
  db.invoke.mockReset();
  db.invoke.mockResolvedValue({ data: { ok: true }, error: null });
});

describe("Supplier workspace", () => {
  it("asks a signed-out visitor to sign in and reads nothing", () => {
    auth.current = { user: null, loading: false };
    renderPage();
    expect(screen.getByText(/sign in to manage your supplier profile/i)).toBeInTheDocument();
    expect(db.readCount).toBe(0);
  });

  it("a failed profile read is named with Try again, never 'register a supplier'", async () => {
    db.readErrors.supplier_profiles = { message: "timeout" };
    renderPage();
    expect(await screen.findByText("Your workspace could not be loaded")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /register a supplier/i })).toBeNull();
    db.readErrors.supplier_profiles = null;
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByRole("heading", { name: "Accra Building Supplies" })).toBeInTheDocument();
  });

  it("a user with no profile is invited to register", async () => {
    db.tables.supplier_profiles = [];
    renderPage();
    expect(await screen.findByText("No supplier profile yet")).toBeInTheDocument();
  });

  it("a Ghana supplier's listing is saved in cedis, with '1,250' read as 1250, and the form clears", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Accra Building Supplies" });
    tab(/^Catalogue/);
    expect(screen.getByLabelText("Price (GHS)")).toBeInTheDocument();
    type("Product name", "Ghacem 42.5 cement");
    type("Price (GHS)", "1,250");
    type("Delivery fee per order (GHS)", "50");
    fireEvent.click(screen.getByRole("button", { name: /add listing/i }));
    expect(await screen.findByText(/Listing added/)).toBeInTheDocument();
    const write = db.writes.find((w) => w.table === "supplier_inventory_items");
    expect(write?.payload).toMatchObject({
      supplier_id: "sup-1",
      market_code: "GH",
      product_name: "Ghacem 42.5 cement",
      unit: "bag",
      unit_price: 1250,
      currency: "GHS",
      delivery_fee: 50,
      delivery_fee_currency: "GHS",
      listing_status: "pending",
    });
    expect(screen.getByLabelText("Product name")).toHaveValue("");
  });

  it("an unreadable or zero listing price is refused and nothing is saved", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Accra Building Supplies" });
    tab(/^Catalogue/);
    type("Product name", "Sand");
    type("Price (GHS)", "abc");
    fireEvent.click(screen.getByRole("button", { name: /add listing/i }));
    expect(await screen.findByText("Enter the listing price as a number above 0.")).toBeInTheDocument();
    type("Price (GHS)", "0");
    fireEvent.click(screen.getByRole("button", { name: /add listing/i }));
    expect(screen.getByText("Enter the listing price as a number above 0.")).toBeInTheDocument();
    expect(db.writes).toHaveLength(0);
  });

  it("quotes the request with all its lines in the request's currency, once per tap", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Accra Building Supplies" });
    tab(/^Requests/);
    // Only the supplier's market, and both lines although 1,000 other lines
    // sit before them in the table.
    expect(screen.getByText("Cement and rods for a bungalow")).toBeInTheDocument();
    expect(screen.queryByText("Lagos job")).toBeNull();
    type("MR-261221-GH01 rate for Ghacem 42.5 cement (GHS per bag)", "1,250");
    type("MR-261221-GH01 rate for Y12 bar (GHS per length)", "800");
    type("MR-261221-GH01 delivery fee (GHS)", "100");
    type("MR-261221-GH01 lead time in days", "3");
    // 50 × 1,250 + 2 × 800 = 64,100; + 100 delivery = 64,200
    expect(screen.getByText(/Subtotal GH₵ 64,100 · total GH₵ 64,200/)).toBeInTheDocument();

    const gate = deferred();
    db.gate = gate.promise;
    const send = screen.getByRole("button", { name: "Send quotation for MR-261221-GH01" });
    fireEvent.click(send);
    fireEvent.click(send);
    gate.resolve();
    expect(await screen.findByText("Quotation sent for MR-261221-GH01.")).toBeInTheDocument();
    const quotes = db.writes.filter((w) => w.table === "material_request_quotes");
    expect(quotes).toHaveLength(1);
    expect(quotes[0].payload).toMatchObject({
      request_id: "r-gh",
      supplier_id: "sup-1",
      currency: "GHS",
      subtotal: 64100,
      delivery_fee: 100,
      total: 64200,
      lead_time_days: 3,
      lines: [
        expect.objectContaining({ request_item_id: "l-1", quantity: 50, unit_rate: 1250 }),
        expect.objectContaining({ request_item_id: "l-2", description: "Y12 bar · 12 m", quantity: 2, unit_rate: 800 }),
      ],
    });
  });

  it("an unreadable delivery fee or a fractional lead time is refused, not sent as 0 / NaN", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Accra Building Supplies" });
    tab(/^Requests/);
    type("MR-261221-GH01 rate for Ghacem 42.5 cement (GHS per bag)", "1250");
    type("MR-261221-GH01 rate for Y12 bar (GHS per length)", "800");
    type("MR-261221-GH01 delivery fee (GHS)", "free");
    fireEvent.click(screen.getByRole("button", { name: "Send quotation for MR-261221-GH01" }));
    expect(await screen.findByText(/enter the delivery fee as a number of 0 or more/)).toBeInTheDocument();
    type("MR-261221-GH01 delivery fee (GHS)", "0");
    type("MR-261221-GH01 lead time in days", "2.5");
    fireEvent.click(screen.getByRole("button", { name: "Send quotation for MR-261221-GH01" }));
    expect(await screen.findByText(/enter the lead time as a whole number of days/)).toBeInTheDocument();
    expect(db.writes.filter((w) => w.table === "material_request_quotes")).toHaveLength(0);
  });

  it("moving an order: a refusal is named; a double tap confirms once", async () => {
    db.tables.material_orders = [
      { id: "o-1", supplier_id: "sup-1", reference: "MO-0042", status: "placed", total: 64200, currency: "GHS" },
    ];
    db.invoke.mockResolvedValueOnce({ data: { ok: false, error: "Only the supplier on the order can confirm it." }, error: null });
    renderPage();
    await screen.findByRole("heading", { name: "Accra Building Supplies" });
    tab(/^Orders/);
    expect(screen.getByText(/Placed · GH₵ 64,200/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /confirm order/i }));
    expect(await screen.findByText("Only the supplier on the order can confirm it.")).toBeInTheDocument();

    const pending = deferred<unknown>();
    db.invoke.mockReset();
    db.invoke.mockReturnValueOnce(pending.promise);
    const button = screen.getByRole("button", { name: /confirm order/i });
    fireEvent.click(button);
    fireEvent.click(button);
    pending.resolve({ data: { ok: true }, error: null });
    expect(await screen.findByText("MO-0042: order confirmed.")).toBeInTheDocument();
    expect(db.invoke).toHaveBeenCalledTimes(1);
    expect(db.invoke).toHaveBeenCalledWith("supplier-ops", {
      body: { action: "advance_order", order_id: "o-1", status: "confirmed", note: null },
    });
  });

  it("delivery zones: added in cedis with a whole-day ETA, removal is named and failures shown", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Accra Building Supplies" });
    tab(/^Delivery/);
    expect(screen.getByText(/Tema, Accra · GH₵ 50/)).toBeInTheDocument();
    type("Neighbourhood (optional)", "Madina");
    type("Delivery fee", "80");
    type("Days to deliver", "1.5");
    fireEvent.click(screen.getByRole("button", { name: /add zone/i }));
    expect(await screen.findByText(/days to deliver as a whole number/)).toBeInTheDocument();
    type("Days to deliver", "2");
    fireEvent.click(screen.getByRole("button", { name: /add zone/i }));
    expect(await screen.findByText("Delivery zone added for Accra.")).toBeInTheDocument();
    expect(db.writes.find((w) => w.table === "supplier_delivery_zones" && w.op === "insert")?.payload).toMatchObject({
      city: "Accra",
      neighbourhood: "Madina",
      delivery_fee: 80,
      currency: "GHS",
      eta_days: 2,
    });

    db.writeErrors.supplier_delivery_zones = { message: "permission denied" };
    fireEvent.click(screen.getByRole("button", { name: "Remove delivery zone Tema, Accra" }));
    expect(await screen.findByText("permission denied")).toBeInTheDocument();
  });

  it("a failed read of requests is flagged instead of 'No open requests'", async () => {
    db.readErrors.material_requests = { message: "rls error" };
    renderPage();
    await screen.findByRole("heading", { name: "Accra Building Supplies" });
    const alert = screen.getAllByRole("alert").find((a) => /may\s+be incomplete/.test(a.textContent ?? ""));
    expect(alert).toBeTruthy();
    expect(within(alert!).getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });

  it("Submit price to index outside Nigeria explains that review is Nigeria-only, and sends nothing", async () => {
    db.tables.supplier_inventory_items = [
      { id: "li-1", supplier_id: "sup-1", product_name: "Ghacem 42.5 cement", material_category: "cement", brand: null, unit: "bag", unit_price: 1250, currency: "GHS", listing_status: "active", price_updated_at: "2026-12-20T00:00:00Z" },
    ];
    renderPage();
    await screen.findByRole("heading", { name: "Accra Building Supplies" });
    tab(/^Catalogue/);
    expect(screen.getByText("GH₵ 1,250/bag")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /submit price to index/i }));
    expect(await screen.findByText(/Index price review currently runs for the Nigeria index only/)).toBeInTheDocument();
    expect(db.writes).toHaveLength(0);
    expect(db.invoke).not.toHaveBeenCalled();
  });
});
