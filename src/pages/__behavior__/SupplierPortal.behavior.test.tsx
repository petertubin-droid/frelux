import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Site-wide batch S18: the marketplace Supplier Portal (/marketplace/supplier-portal)
// as a supplier uses it — open on their market, create a profile, add a
// quote, change a live price. The page and supplier-inventory-engine are
// real; only auth, the visitor's market and Supabase stand in. The table
// mock applies eq like the database.

const auth = vi.hoisted(() => ({
  current: { user: null as null | { id: string; email: string }, loading: false },
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth.current }));
const visitor = vi.hoisted(() => ({ code: "GH" }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({ marketCode: visitor.code }),
}));

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  readErrors: {} as Record<string, { message: string } | null>,
  writeErrors: {} as Record<string, { message: string } | null>,
  writes: [] as { table: string; op: string; payload: Row }[],
  gate: null as null | Promise<unknown>,
  reads: [] as { table: string; filters: [string, unknown][] }[],
}));

const client = vi.hoisted(() => {
  let nextId = 1;
  function chain(table: string) {
    let op: "read" | "insert" | "update" = "read";
    let payload: Row = {};
    const filters: [string, unknown][] = [];
    const q: Record<string, unknown> = {};
    q.select = () => q;
    q.order = () => q;
    q.eq = (c: string, v: unknown) => (filters.push([c, v]), q);
    q.insert = (p: Row) => ((op = "insert"), (payload = p), q);
    q.update = (p: Row) => ((op = "update"), (payload = p), q);
    const match = () =>
      (db.tables[table] ?? []).filter((r) => filters.every(([c, v]) => r[c] === v));
    const run = async (single: boolean) => {
      if (op === "read") {
        db.reads.push({ table, filters: [...filters] });
        const error = db.readErrors[table] ?? null;
        if (error) return { data: null, error };
        const rows = match();
        return { data: single ? (rows[0] ?? null) : rows, error: null };
      }
      if (db.gate) await db.gate;
      db.writes.push({ table, op, payload });
      const error = db.writeErrors[table] ?? null;
      if (error) return { data: null, error };
      if (op === "insert") {
        const row = { id: `${table}-${nextId++}`, ...payload };
        (db.tables[table] ??= []).push(row);
        return { data: row, error: null };
      }
      const rows = match();
      rows.forEach((r) => Object.assign(r, payload));
      return { data: rows[0] ?? null, error: null };
    };
    q.single = () => run(true);
    q.maybeSingle = () => run(true);
    q.then = (ok: (r: unknown) => unknown, fail?: (e: unknown) => unknown) =>
      run(false).then(ok, fail);
    return q;
  }
  return { from: (t: string) => chain(t) };
});
vi.mock("@/lib/supabase", () => ({ supabase: client }));
vi.mock("@/lib/supabase-lazy", () => ({ getSupabase: async () => client }));

import SupplierPortal from "@/pages/marketplace/SupplierPortal";

const USER = { id: "u-1", email: "ama@example.com" };

function cement(over: Row = {}): Row {
  return {
    id: "inv-1",
    supplier_id: "sp-gh",
    market_code: "GH",
    material_category: "cement",
    category: "cement",
    material_slug: "ghacem-42-5r",
    product_name: "Ghacem 42.5R",
    unit: "50kg bag",
    unit_price: 95,
    currency: "GHS",
    in_stock: true,
    stock_status: "in_stock",
    ...over,
  };
}

function seed() {
  db.tables = {
    supplier_profiles: [
      { id: "sp-gh", user_id: USER.id, company_name: "Accra Blocks Ltd", market_code: "GH", country_name: "Ghana", city: "Accra", address: null, phone: null, is_active: true, rating: 0 },
    ],
    supplier_inventory_items: [cement()],
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <SupplierPortal />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  auth.current = { user: USER, loading: false };
  visitor.code = "GH";
  seed();
  db.readErrors = {};
  db.writeErrors = {};
  db.writes = [];
  db.reads = [];
  db.gate = null;
});

const market = () => screen.getByRole("combobox", { name: "Regional Market" });

describe("Supplier Portal", () => {
  it("opens on the visitor's market (not Kenya) and reads only their own profile", async () => {
    renderPage();
    expect(market()).toHaveValue("GH");
    expect(await screen.findByRole("heading", { name: "Accra Blocks Ltd" }, { timeout: 4000 })).toBeInTheDocument();
    const profileRead = db.reads.find((r) => r.table === "supplier_profiles");
    expect(profileRead?.filters).toEqual([
      ["user_id", USER.id],
      ["market_code", "GH"],
    ]);
    // No address: no stray "•" separators or "Accra, , ".
    expect(screen.getByText("Accra, Ghana")).toBeInTheDocument();
  });

  it("a visitor outside the portal's markets opens on Kenya", async () => {
    visitor.code = "ZZ";
    renderPage();
    expect(market()).toHaveValue("KE");
    expect(await screen.findByText("Create your supplier profile", undefined, { timeout: 4000 })).toBeInTheDocument();
  });

  it("a failed profile read is stated with Try again, never 'Create your supplier profile'", async () => {
    db.readErrors.supplier_profiles = { message: "network down" };
    renderPage();
    expect(await screen.findByText(/could not be loaded \(network down\)/)).toBeInTheDocument();
    expect(screen.queryByText("Create your supplier profile")).toBeNull();
    db.readErrors.supplier_profiles = null;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Accra Blocks Ltd" }, { timeout: 4000 })).toBeInTheDocument();
  });

  it("creates a profile in the chosen market once, however many taps", async () => {
    db.tables.supplier_profiles = [];
    renderPage();
    await screen.findByText("Create your supplier profile", undefined, { timeout: 4000 });
    fireEvent.change(screen.getByLabelText("Company name"), { target: { value: " Tema Steel " } });
    fireEvent.change(screen.getByLabelText("City"), { target: { value: "Tema" } });
    let release!: () => void;
    db.gate = new Promise<void>((r) => (release = r));
    const create = screen.getByRole("button", { name: "Create profile" });
    fireEvent.click(create);
    fireEvent.click(create);
    await act(async () => release());
    expect(await screen.findByText("Supplier profile created for Ghana.", undefined, { timeout: 4000 })).toBeInTheDocument();
    const inserts = db.writes.filter((w) => w.table === "supplier_profiles");
    expect(inserts).toHaveLength(1);
    expect(inserts[0].payload).toMatchObject({ company_name: "Tema Steel", market_code: "GH", country_name: "Ghana", city: "Tema" });
  });

  it("adding a quote: problems are named instead of a silent no-op; '1,250' is saved in cedis", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Accra Blocks Ltd" }, { timeout: 4000 });
    fireEvent.click(screen.getByRole("button", { name: /add material quote/i }));
    expect(screen.getByLabelText("Price (GHS)")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Price (GHS)"), { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Save supplier quote" }));
    expect(screen.getByText(/Enter the product name\. .*Enter the price in GHS as a number above 0\./)).toBeInTheDocument();
    expect(db.writes).toHaveLength(0);

    fireEvent.change(screen.getByLabelText("Product Name"), { target: { value: "Y12 Rebar, 12m" } });
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "steel" } });
    fireEvent.change(screen.getByLabelText("Unit"), { target: { value: "12m length" } });
    fireEvent.change(screen.getByLabelText("Price (GHS)"), { target: { value: "1,250" } });
    fireEvent.click(screen.getByRole("button", { name: "Save supplier quote" }));
    expect(await screen.findByText("Y12 Rebar, 12m saved.", undefined, { timeout: 4000 })).toBeInTheDocument();
    const insert = db.writes.find((w) => w.table === "supplier_inventory_items" && w.op === "insert");
    expect(insert?.payload).toMatchObject({
      supplier_id: "sp-gh",
      market_code: "GH",
      material_category: "steel",
      material_slug: "y12-rebar-12m",
      unit_price: 1250,
      currency: "GHS",
    });
    expect(screen.getByLabelText("Price for Y12 Rebar, 12m (GHS)")).toHaveValue(1250);
  });

  it("re-adding a product already listed updates that row instead of showing it twice", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Accra Blocks Ltd" }, { timeout: 4000 });
    fireEvent.click(screen.getByRole("button", { name: /add material quote/i }));
    fireEvent.change(screen.getByLabelText("Product Name"), { target: { value: "Ghacem 42.5R" } });
    fireEvent.change(screen.getByLabelText("Price (GHS)"), { target: { value: "99" } });
    fireEvent.click(screen.getByRole("button", { name: "Save supplier quote" }));
    expect(await screen.findByText("Ghacem 42.5R was already listed; its price was updated.", undefined, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getAllByLabelText("Price for Ghacem 42.5R (GHS)")).toHaveLength(1);
    expect(screen.getByLabelText("Price for Ghacem 42.5R (GHS)")).toHaveValue(99);
  });

  it("a live price edit is flagged unsaved until Update, then saved once", async () => {
    renderPage();
    const box = await screen.findByLabelText("Price for Ghacem 42.5R (GHS)", undefined, { timeout: 4000 });
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "102" } });
    fireEvent.click(screen.getByRole("button", { name: "Ghacem 42.5R: In Stock" }));
    expect(screen.getByText("Not saved — press Update")).toBeInTheDocument();
    let release!: () => void;
    db.gate = new Promise<void>((r) => (release = r));
    const update = screen.getByRole("button", { name: "Update Ghacem 42.5R" });
    fireEvent.click(update);
    fireEvent.click(update);
    await act(async () => release());
    expect(await screen.findByText("Ghacem 42.5R updated.", undefined, { timeout: 4000 })).toBeInTheDocument();
    const updates = db.writes.filter((w) => w.table === "supplier_inventory_items");
    expect(updates).toHaveLength(1);
    expect(updates[0].payload).toMatchObject({ unit_price: 102, in_stock: false, stock_status: "out_of_stock" });
    expect(screen.queryByText("Not saved — press Update")).toBeNull();
  });

  it("a zero or negative live price is refused, not published", async () => {
    renderPage();
    const box = await screen.findByLabelText("Price for Ghacem 42.5R (GHS)", undefined, { timeout: 4000 });
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "-5" } });
    fireEvent.click(screen.getByRole("button", { name: "Update Ghacem 42.5R" }));
    expect(screen.getByText("Enter a price above 0 for Ghacem 42.5R before updating.")).toBeInTheDocument();
    expect(db.writes).toHaveLength(0);
  });

  it("a refused update names the product and keeps the edit flagged", async () => {
    db.writeErrors.supplier_inventory_items = { message: "permission denied" };
    renderPage();
    const box = await screen.findByLabelText("Price for Ghacem 42.5R (GHS)", undefined, { timeout: 4000 });
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "110" } });
    fireEvent.click(screen.getByRole("button", { name: "Update Ghacem 42.5R" }));
    expect(await screen.findByText("Ghacem 42.5R: permission denied", undefined, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByText("Not saved — press Update")).toBeInTheDocument();
  });

  it("switching market clears the other market's messages and reads that market", async () => {
    db.writeErrors.supplier_inventory_items = { message: "permission denied" };
    renderPage();
    const box = await screen.findByLabelText("Price for Ghacem 42.5R (GHS)", undefined, { timeout: 4000 });
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "110" } });
    fireEvent.click(screen.getByRole("button", { name: "Update Ghacem 42.5R" }));
    await screen.findByText("Ghacem 42.5R: permission denied", undefined, { timeout: 4000 });
    fireEvent.change(market(), { target: { value: "NG" } });
    expect(await screen.findByText("Create your supplier profile", undefined, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByText("Ghacem 42.5R: permission denied")).toBeNull();
    expect(market()).toHaveValue("NG");
  });
});
