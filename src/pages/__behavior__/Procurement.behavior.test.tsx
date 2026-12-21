import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

// Site-wide batch S10: procurement as a buyer uses it — post a material
// request (/procurement/new), follow requests and orders (/procurement), and
// compare and accept quotations (/procurement/:id). The pages and every
// @/lib/suppliers/procurement rule are real; only auth, the visitor's market
// and Supabase (tables + the supplier-ops function) are mocked, so the tests
// see exactly what is written and which server action is called.

const auth = vi.hoisted(() => ({
  current: { user: null as null | { id: string }, loading: false },
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth.current }));

const market = vi.hoisted(() => ({ code: "NG" }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({ marketCode: market.code }),
}));
vi.mock("@/lib/seo", () => ({ useSeo: () => {} }));

type Result = { data: unknown; error: { message: string } | null };
const db = vi.hoisted(() => ({
  // table -> rows returned by a read (or an error)
  reads: {} as Record<string, Result>,
  inserts: [] as { table: string; payload: unknown }[],
  deletes: [] as string[],
  insertResult: {} as Record<string, Result>,
  invoke: vi.fn(),
  readCount: 0,
  insertGate: null as null | Promise<unknown>,
}));

vi.mock("@/lib/supabase", () => {
  function chain(table: string) {
    let mode: "read" | "insert" | "delete" = "read";
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "order", "limit", "in", "is"])
      q[m] = () => q;
    q.insert = (payload: unknown) => {
      mode = "insert";
      db.inserts.push({ table, payload });
      return q;
    };
    q.delete = () => {
      mode = "delete";
      db.deletes.push(table);
      return q;
    };
    const resolve = (): Result => {
      if (mode === "insert")
        return db.insertResult[table] ?? { data: null, error: null };
      if (mode === "delete") return { data: null, error: null };
      db.readCount += 1;
      return db.reads[table] ?? { data: [], error: null };
    };
    q.single = async () => {
      if (mode === "insert" && db.insertGate) await db.insertGate;
      return resolve();
    };
    q.maybeSingle = async () => resolve();
    q.then = (ok: (r: Result) => unknown, fail?: (e: unknown) => unknown) =>
      Promise.resolve(resolve()).then(ok, fail);
    return q;
  }
  return {
    supabase: {
      from: (table: string) => chain(table),
      functions: { invoke: (...args: unknown[]) => db.invoke(...args) },
    },
  };
});

import ProcurementNew from "@/pages/procurement/ProcurementNew";
import ProcurementHome from "@/pages/procurement/ProcurementHome";
import ProcurementRequestDetail from "@/pages/procurement/ProcurementRequestDetail";

const BUYER = "buyer-1";

function tree(path: string) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/procurement" element={<ProcurementHome />} />
        <Route path="/procurement/new" element={<ProcurementNew />} />
        <Route path="/procurement/:id" element={<ProcurementRequestDetail />} />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

function renderAt(path: string) {
  return render(tree(path));
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

function request(over: Record<string, unknown> = {}) {
  return {
    id: "req-1",
    buyer_id: BUYER,
    reference: "MR-261221-AB12",
    market_code: "NG",
    currency: "NGN",
    city: "Lekki",
    neighbourhood: "Chevron",
    title: "Blockwork materials for a duplex",
    notes: null,
    needed_by: null,
    visibility: "public",
    status: "quoted",
    expires_at: "2027-01-04T00:00:00Z",
    created_at: "2026-12-21T08:00:00Z",
    ...over,
  };
}

function quote(over: Record<string, unknown> = {}) {
  return {
    id: "q-1",
    request_id: "req-1",
    supplier_id: "s-1",
    supplier_user_id: "su-1",
    currency: "NGN",
    // 50 bags × 13,000 = 650,000 + 20,000 delivery = 670,000
    lines: [{ description: "Dangote 42.5R cement", unit: "bag", quantity: 50, unit_rate: 13000 }],
    subtotal: 650000,
    delivery_fee: 20000,
    total: 670000,
    lead_time_days: 2,
    valid_until: null,
    notes: null,
    status: "submitted",
    supplier_profiles: { company_name: "Lekki Building Depot", city: "Lekki", verification_level: "address_checked" },
    ...over,
  };
}

function seedDetail(over: { request?: Record<string, unknown> | null; quotes?: unknown[]; orders?: unknown[] } = {}) {
  db.reads.material_requests = {
    data: over.request === undefined ? request() : over.request,
    error: null,
  };
  db.reads.material_request_items = {
    data: [{ id: "i-1", request_id: "req-1", product_name: "Dangote 42.5R cement", specification: null, unit: "bag", quantity: 50, target_price: 13000 }],
    error: null,
  };
  db.reads.material_request_quotes = {
    data: over.quotes ?? [
      quote(),
      quote({
        id: "q-2",
        supplier_id: "s-2",
        total: 640000,
        subtotal: 625000,
        delivery_fee: 15000,
        lines: [{ description: "Dangote 42.5R cement", unit: "bag", quantity: 50, unit_rate: 12500 }],
        supplier_profiles: { company_name: "Ajah Cement Hub", city: "Ajah", verification_level: "documents_reviewed" },
      }),
    ],
    error: null,
  };
  db.reads.material_orders = { data: over.orders ?? [], error: null };
  db.reads.material_order_events = { data: [], error: null };
}

beforeEach(() => {
  auth.current = { user: { id: BUYER }, loading: false };
  market.code = "NG";
  db.reads = {};
  db.inserts = [];
  db.deletes = [];
  db.insertResult = {};
  db.readCount = 0;
  db.insertGate = null;
  db.invoke.mockReset();
  db.invoke.mockResolvedValue({ data: { ok: true }, error: null });
});

// ---------------------------------------------------------------------------
describe("Post a material request (/procurement/new)", () => {
  function fill(label: string, value: string) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }

  it("asks a signed-out visitor to sign in and writes nothing", () => {
    auth.current = { user: null, loading: false };
    renderAt("/procurement/new");
    expect(screen.getByText(/sign in so suppliers know who is asking/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /publish request/i })).toBeNull();
    expect(db.inserts).toHaveLength(0);
  });

  it("publishes two lines in the visitor's own market and currency and opens the request", async () => {
    market.code = "GH";
    db.insertResult.material_requests = { data: { id: "req-9" }, error: null };
    renderAt("/procurement/new");

    // A Ghana visitor opens on Ghana, not Nigeria.
    expect((screen.getByLabelText("Market") as HTMLSelectElement).value).toBe("GH");
    fill("Request title", "Blockwork for a 4-bed duplex");
    fill("City", "Accra");
    fill("Line 1 product", "Ghacem 42.5 cement");
    fill("Line 1 quantity", "50");
    fill("Line 1 target price (optional)", "1,250");
    fireEvent.click(screen.getByRole("button", { name: /add material/i }));
    fireEvent.change(screen.getByLabelText("Line 2 category"), { target: { value: "steel" } });
    expect((screen.getByLabelText("Line 2 unit") as HTMLInputElement).value).toBe("tonne");
    fill("Line 2 product", "Y12 high-yield bar");
    fill("Line 2 quantity", "1.5");

    seedDetail({ request: request({ id: "req-9", title: "Blockwork for a 4-bed duplex", market_code: "GH", currency: "GHS" }) });
    fireEvent.click(screen.getByRole("button", { name: /publish request/i }));

    // The buyer lands on the new request.
    expect(await screen.findByText("Quotations (2)")).toBeInTheDocument();
    expect(db.inserts).toHaveLength(2);
    const [req, lines] = db.inserts;
    expect(req.table).toBe("material_requests");
    expect(req.payload).toMatchObject({
      buyer_id: BUYER,
      market_code: "GH",
      currency: "GHS",
      city: "Accra",
      title: "Blockwork for a 4-bed duplex",
      status: "open",
    });
    expect(lines.table).toBe("material_request_items");
    expect(lines.payload).toEqual([
      expect.objectContaining({ request_id: "req-9", product_name: "Ghacem 42.5 cement", unit: "bag", quantity: 50, target_price: 1250 }),
      expect.objectContaining({ request_id: "req-9", material_category: "steel", product_name: "Y12 high-yield bar", unit: "tonne", quantity: 1.5, target_price: null }),
    ]);
  });

  it("names every problem at once and writes nothing (blank title, product, quantity; bad target price; past date)", async () => {
    renderAt("/procurement/new");
    fill("Line 1 quantity", "");
    fill("Line 1 target price (optional)", "-5");
    fill("Needed by", "2020-01-01");
    fireEvent.click(screen.getByRole("button", { name: /publish request/i }));

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("Give the request a title.")).toBeInTheDocument();
    expect(within(alert).getByText("Line 1: add a product name.")).toBeInTheDocument();
    expect(within(alert).getByText("Line 1: quantity must be greater than zero.")).toBeInTheDocument();
    expect(within(alert).getByText(/Line 1: the target price must be a number of 0 or more/)).toBeInTheDocument();
    expect(within(alert).getByText("The needed-by date is in the past.")).toBeInTheDocument();
    // The cleared quantity box stays empty for retyping, not "0".
    expect((screen.getByLabelText("Line 1 quantity") as HTMLInputElement).value).toBe("");
    expect(db.inserts).toHaveLength(0);
  });

  it("an unreadable quantity is refused rather than sent as NaN", async () => {
    renderAt("/procurement/new");
    fill("Request title", "Sand");
    fill("Line 1 product", "Sharp sand");
    fill("Line 1 quantity", "ten");
    fireEvent.click(screen.getByRole("button", { name: /publish request/i }));
    expect(await screen.findByText("Line 1: quantity must be greater than zero.")).toBeInTheDocument();
    expect(db.inserts).toHaveLength(0);
  });

  it("two taps on Publish write one request", async () => {
    const gate = deferred<void>();
    db.insertGate = gate.promise;
    db.insertResult.material_requests = { data: { id: "req-1" }, error: null };
    seedDetail();
    renderAt("/procurement/new");
    fill("Request title", "Cement");
    fill("Line 1 product", "Cement 42.5");
    const button = screen.getByRole("button", { name: /publish request/i });
    fireEvent.click(button);
    fireEvent.click(button);
    gate.resolve();
    expect(await screen.findByText("Quotations (2)")).toBeInTheDocument();
    expect(db.inserts.filter((i) => i.table === "material_requests")).toHaveLength(1);
  });

  it("a failed write is named and the buyer stays on the form", async () => {
    db.insertResult.material_requests = { data: null, error: { message: "permission denied for table material_requests" } };
    renderAt("/procurement/new");
    fill("Request title", "Cement");
    fill("Line 1 product", "Cement 42.5");
    fireEvent.click(screen.getByRole("button", { name: /publish request/i }));
    expect(await screen.findByText(/permission denied/)).toBeInTheDocument();
    expect(screen.getByLabelText("Request title")).toHaveValue("Cement");
  });

  it("Remove names its line and removes that line only", () => {
    renderAt("/procurement/new");
    fill("Line 1 product", "Cement");
    fireEvent.click(screen.getByRole("button", { name: /add material/i }));
    fill("Line 2 product", "Granite");
    fireEvent.click(screen.getByRole("button", { name: "Remove line 1 (Cement)" }));
    expect(screen.getByLabelText("Line 1 product")).toHaveValue("Granite");
    expect(screen.queryByLabelText("Line 2 product")).toBeNull();
  });

  it("follows a market that settles after the page opens, until the buyer picks one", () => {
    const view = renderAt("/procurement/new");
    const picker = () => screen.getByLabelText("Market") as HTMLSelectElement;
    expect(picker().value).toBe("NG");
    market.code = "KE";
    view.rerender(tree("/procurement/new"));
    expect(picker().value).toBe("KE");
    fireEvent.change(picker(), { target: { value: "GH" } });
    market.code = "ZA";
    view.rerender(tree("/procurement/new"));
    expect(picker().value).toBe("GH");
  });
});

// ---------------------------------------------------------------------------
describe("Requests and orders (/procurement)", () => {
  it("asks a signed-out visitor to sign in and reads nothing", () => {
    auth.current = { user: null, loading: false };
    renderAt("/procurement");
    expect(screen.getByText(/sign in to post a request/i)).toBeInTheDocument();
    expect(db.readCount).toBe(0);
  });

  it("lists the buyer's requests and orders, with the order total in its own currency", async () => {
    db.reads.material_requests = { data: [request()], error: null };
    db.reads.material_orders = {
      data: [{ id: "o-1", reference: "MO-0007", request_id: "req-1", status: "dispatched", total: 670000, currency: "NGN", delivery_fee: 20000, payment_status: "unpaid", delivered_at: null }],
      error: null,
    };
    renderAt("/procurement");
    expect(await screen.findByRole("link", { name: "Blockwork materials for a duplex" })).toHaveAttribute("href", "/procurement/req-1");
    expect(screen.getByText(/MR-261221-AB12 · Chevron, Lekki · date flexible/)).toBeInTheDocument();
    expect(screen.getByText("Quotes received")).toBeInTheDocument();
    expect(screen.getByText(/Dispatched · ₦670,000 · payment unpaid/)).toBeInTheDocument();
  });

  it("empty account shows both empty states", async () => {
    renderAt("/procurement");
    expect(await screen.findByText(/No requests yet/)).toBeInTheDocument();
    expect(screen.getByText(/No orders yet/)).toBeInTheDocument();
  });

  it("a failed read is named, not shown as 'No requests yet', and Try again recovers", async () => {
    db.reads.material_requests = { data: null, error: { message: "network down" } };
    renderAt("/procurement");
    expect(await screen.findByText(/could not be loaded, so this list may be incomplete/)).toBeInTheDocument();
    expect(screen.queryByText(/No requests yet/)).toBeNull();
    db.reads.material_requests = { data: [request()], error: null };
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByRole("link", { name: "Blockwork materials for a duplex" })).toBeInTheDocument();
    expect(screen.queryByText(/could not be loaded/)).toBeNull();
  });

  it("two taps on Confirm delivery send one confirmation for that order", async () => {
    db.reads.material_orders = {
      data: [{ id: "o-1", reference: "MO-0007", request_id: "req-1", status: "delivered", total: 670000, currency: "NGN", delivery_fee: 20000, payment_status: "unpaid", delivered_at: "2026-12-20T10:00:00Z" }],
      error: null,
    };
    const pending = deferred<{ data: unknown; error: null }>();
    db.invoke.mockReturnValueOnce(pending.promise);
    renderAt("/procurement");
    const button = await screen.findByRole("button", { name: /confirm delivery/i });
    fireEvent.click(button);
    fireEvent.click(button);
    pending.resolve({ data: { ok: true }, error: null });
    expect(await screen.findByText(/Delivery confirmed. The order is now complete./)).toBeInTheDocument();
    expect(db.invoke).toHaveBeenCalledTimes(1);
    expect(db.invoke).toHaveBeenCalledWith("supplier-ops", {
      body: { action: "confirm_delivery", order_id: "o-1", note: null },
    });
  });
});

// ---------------------------------------------------------------------------
describe("Compare and accept quotations (/procurement/:id)", () => {
  it("asks a signed-out visitor to sign in instead of spinning forever", async () => {
    auth.current = { user: null, loading: false };
    seedDetail();
    renderAt("/procurement/req-1");
    expect(await screen.findByText(/sign in to see this request/i)).toBeInTheDocument();
    expect(screen.queryByText(/loading request/i)).toBeNull();
    expect(db.readCount).toBe(0);
  });

  it("shows the lines and both quotations worked line by line", async () => {
    seedDetail();
    renderAt("/procurement/req-1");
    expect(await screen.findByText("Quotations (2)")).toBeInTheDocument();
    // Requested line: 50 bag · target ₦13,000
    expect(screen.getByText(/50 bag · target ₦13,000/)).toBeInTheDocument();
    const depot = screen.getByText("Lekki Building Depot").closest("li")!;
    // 50 × 13,000 = 650,000; + 20,000 delivery = 670,000
    expect(within(depot).getByText("₦670,000")).toBeInTheDocument();
    expect(within(depot).getByText(/₦650,000 \+ ₦20,000/)).toBeInTheDocument();
    expect(within(depot).getAllByText("₦650,000").length).toBeGreaterThan(0);
    expect(within(depot).getByText(/2 day lead time/)).toBeInTheDocument();
    const hub = screen.getByText("Ajah Cement Hub").closest("li")!;
    // 50 × 12,500 = 625,000; + 15,000 = 640,000
    expect(within(hub).getByText("₦640,000")).toBeInTheDocument();
  });

  it("one tap accepts one quotation, even with a second tap on another supplier", async () => {
    seedDetail();
    const pending = deferred<{ data: unknown; error: null }>();
    db.invoke.mockReturnValueOnce(pending.promise);
    renderAt("/procurement/req-1");
    const accept = await screen.findByRole("button", { name: "Accept quotation from Ajah Cement Hub" });
    fireEvent.click(accept);
    fireEvent.click(accept);
    fireEvent.click(screen.getByRole("button", { name: "Accept quotation from Lekki Building Depot" }));
    pending.resolve({ data: { ok: true, order: { id: "o-1" } }, error: null });
    expect(await screen.findByText(/Quotation accepted/)).toBeInTheDocument();
    expect(db.invoke).toHaveBeenCalledTimes(1);
    expect(db.invoke).toHaveBeenCalledWith("supplier-ops", {
      body: { action: "award_quote", request_id: "req-1", quote_id: "q-2" },
    });
  });

  it("a refused award is named and no success is claimed", async () => {
    seedDetail();
    db.invoke.mockResolvedValueOnce({ data: { ok: false, error: "This quotation has expired." }, error: null });
    renderAt("/procurement/req-1");
    fireEvent.click(await screen.findByRole("button", { name: "Accept quotation from Ajah Cement Hub" }));
    expect(await screen.findByText("This quotation has expired.")).toBeInTheDocument();
    expect(screen.queryByText(/Quotation accepted/)).toBeNull();
  });

  it("a closed or cancelled request offers no Accept button", async () => {
    seedDetail({ request: request({ status: "closed" }) });
    renderAt("/procurement/req-1");
    expect(await screen.findByText("Quotations (2)")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /accept quotation/i })).toBeNull();
  });

  it("another buyer's visitor sees the quotations but cannot accept", async () => {
    auth.current = { user: { id: "someone-else" }, loading: false };
    seedDetail();
    renderAt("/procurement/req-1");
    expect(await screen.findByText("Quotations (2)")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /accept quotation/i })).toBeNull();
  });

  it("a failed read says so and offers Try again, instead of 'Request not found'", async () => {
    seedDetail();
    db.reads.material_requests = { data: null, error: { message: "timeout" } };
    renderAt("/procurement/req-1");
    expect(await screen.findByText("The request could not be loaded")).toBeInTheDocument();
    expect(screen.queryByText("Request not found")).toBeNull();
    seedDetail();
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("Quotations (2)")).toBeInTheDocument();
  });

  it("failed quotation read is flagged, not shown as 'No quotations yet' without warning", async () => {
    seedDetail();
    db.reads.material_request_quotes = { data: null, error: { message: "quotes read failed" } };
    renderAt("/procurement/req-1");
    expect(await screen.findByText(/may be incomplete/)).toBeInTheDocument();
  });

  it("a missing request reads 'Request not found'", async () => {
    seedDetail({ request: null });
    renderAt("/procurement/req-1");
    expect(await screen.findByText("Request not found")).toBeInTheDocument();
  });

  it("records a problem on the order with the trimmed description, once", async () => {
    seedDetail({
      request: request({ status: "awarded" }),
      orders: [{ id: "o-1", reference: "MO-0007", request_id: "req-1", status: "dispatched", total: 640000, currency: "NGN", delivery_fee: 15000, payment_status: "unpaid" }],
    });
    renderAt("/procurement/req-1");
    expect(await screen.findByText(/Order MO-0007/)).toBeInTheDocument();
    expect(screen.getByText(/Dispatched · ₦640,000 \(including ₦15,000 delivery\)/)).toBeInTheDocument();
    const box = screen.getByLabelText("Describe the problem with this order");
    const record = screen.getByRole("button", { name: /record a problem/i });
    fireEvent.change(box, { target: { value: "  short " } });
    expect(record).toBeDisabled();
    fireEvent.change(box, { target: { value: "  12 bags arrived torn and wet  " } });
    fireEvent.click(record);
    fireEvent.click(record);
    expect(await screen.findByText(/Dispute recorded/)).toBeInTheDocument();
    expect(db.invoke).toHaveBeenCalledTimes(1);
    expect(db.invoke).toHaveBeenCalledWith("supplier-ops", {
      body: { action: "open_dispute", order_id: "o-1", note: "12 bags arrived torn and wet" },
    });
  });
});
