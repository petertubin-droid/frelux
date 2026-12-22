import { beforeEach, describe, expect, it } from "vitest";
import { vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Site-wide batch S12: the supplier comparison as a buyer uses it — open a
// compare link from the directory, change the quantity, read which offer is
// the lowest landed price. The page, @/lib/suppliers/queries and the
// comparison engine are real; only Supabase is mocked, and its table mock
// applies eq like the database.

vi.mock("@/lib/seo", () => ({ useSeo: () => {} }));

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  readErrors: {} as Record<string, { message: string } | null>,
  throwOnRead: false,
  reads: 0,
}));

vi.mock("@/lib/supabase", () => {
  function chain(table: string) {
    const filters: [string, unknown][] = [];
    const q: Record<string, unknown> = {};
    q.select = () => q;
    q.order = () => q;
    q.limit = () => q;
    q.eq = (c: string, v: unknown) => (filters.push([c, v]), q);
    const resolve = async (single: boolean) => {
      db.reads += 1;
      if (db.throwOnRead) throw new Error("Failed to fetch");
      const error = db.readErrors[table] ?? null;
      if (error) return { data: null, error };
      const found = (db.tables[table] ?? []).filter((r) =>
        filters.every(([c, v]) => r[c] === v),
      );
      return { data: single ? (found[0] ?? null) : found, error: null };
    };
    q.maybeSingle = () => resolve(true);
    q.single = () => resolve(true);
    q.then = (ok: (r: unknown) => unknown, fail?: (e: unknown) => unknown) =>
      resolve(false).then(ok, fail);
    return q;
  }
  return { supabase: { from: (table: string) => chain(table) } };
});

import SupplierCompare from "@/pages/suppliers/SupplierCompare";

const NOW = new Date().toISOString();

function supplier(id: string, name: string, city = "Lagos"): Row {
  return {
    id,
    company_name: name,
    city,
    neighbourhood: null,
    verification_level: "documents_reviewed",
    public_slug: id,
  };
}

let n = 0;
function listing(supplierId: string, overrides: Row = {}): Row {
  n += 1;
  return {
    id: `l${n}`,
    supplier_id: supplierId,
    market_code: "NG",
    material_category: "cement",
    category: "cement",
    material_slug: "cement-dangote-42-5r",
    product_name: "Dangote cement",
    brand_name: "Dangote",
    brand: "Dangote",
    specification: "42.5R",
    unit: "50kg bag",
    unit_price: 9000,
    currency: "NGN",
    in_stock: true,
    delivery_available: true,
    delivery_fee: 0,
    delivery_fee_currency: "NGN",
    is_active: true,
    listing_status: "active",
    price_updated_at: NOW,
    last_updated_at: NOW,
    ...overrides,
  };
}

function open(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <SupplierCompare />
    </MemoryRouter>,
  );
}

/** The comparison row for a supplier name. */
function rowOf(name: string) {
  return screen.getByRole("link", { name }).closest("li") as HTMLElement;
}

beforeEach(() => {
  n = 0;
  db.tables = {
    supplier_profiles: [],
    supplier_inventory_items: [],
    supplier_delivery_zones: [],
  };
  db.readErrors = {};
  db.throwOnRead = false;
  db.reads = 0;
});

describe("Supplier comparison (site-wide batch S12)", () => {
  it("with no suppliers picked, points to the directory and reads nothing", () => {
    open("/suppliers/compare");
    expect(
      screen.getByText(/Pick suppliers from the directory/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Browse suppliers" }),
    ).toBeInTheDocument();
    expect(db.reads).toBe(0);
  });

  it("spreads delivery over the quantity and moves the lowest price as it changes", async () => {
    // A: 9,000 + 20,000 delivery. B: 9,500, free delivery.
    // 10 bags: A 9,000 + 2,000 = 11,000; B 9,500 -> B lowest.
    // 100 bags: A 9,000 + 200 = 9,200; B 9,500 -> A lowest.
    db.tables.supplier_profiles = [
      supplier("a", "Alpha Blocks"),
      supplier("b", "Beta Cement"),
    ];
    db.tables.supplier_inventory_items = [
      listing("a", { unit_price: 9000, delivery_fee: 20000 }),
      listing("b", { unit_price: 9500, delivery_fee: 0 }),
    ];
    open("/suppliers/compare?ids=a,b&qty=10");
    await screen.findByRole("link", { name: "Alpha Blocks" });
    expect(screen.getByText("Like for like")).toBeInTheDocument();
    expect(
      within(rowOf("Alpha Blocks")).getByText(/landed .*11,000/),
    ).toBeInTheDocument();
    expect(
      within(rowOf("Beta Cement")).getByText(/landed .*9,500/),
    ).toBeInTheDocument();
    expect(
      within(rowOf("Beta Cement")).getByText("Lowest landed price"),
    ).toBeInTheDocument();
    expect(
      within(rowOf("Alpha Blocks")).queryByText("Lowest landed price"),
    ).toBeNull();

    fireEvent.change(screen.getByLabelText("Quantity"), {
      target: { value: "100" },
    });
    expect(
      within(rowOf("Alpha Blocks")).getByText(/landed .*9,200/),
    ).toBeInTheDocument();
    expect(
      within(rowOf("Alpha Blocks")).getByText("Lowest landed price"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Lowest landed price")).toHaveLength(1);
  });

  it("lets the quantity box be cleared and refuses fractions without changing the prices", async () => {
    db.tables.supplier_profiles = [
      supplier("a", "Alpha Blocks"),
      supplier("b", "Beta Cement"),
    ];
    db.tables.supplier_inventory_items = [
      listing("a", { unit_price: 9000, delivery_fee: 20000 }),
      listing("b", { unit_price: 9500 }),
    ];
    open("/suppliers/compare?ids=a,b&qty=10");
    await screen.findByRole("link", { name: "Alpha Blocks" });
    const box = screen.getByLabelText("Quantity") as HTMLInputElement;

    // Previously a cleared box snapped straight back to 1.
    fireEvent.change(box, { target: { value: "" } });
    expect(box.value).toBe("");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter a whole number of 1 or more. Prices below are for 10.",
    );
    expect(
      within(rowOf("Alpha Blocks")).getByText(/landed .*11,000/),
    ).toBeInTheDocument();

    fireEvent.change(box, { target: { value: "2.5" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a whole number");

    // 4 bags: 9,000 + 20,000 / 4 = 14,000.
    fireEvent.change(box, { target: { value: "4" } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      within(rowOf("Alpha Blocks")).getByText(/landed .*14,000/),
    ).toBeInTheDocument();
  });

  it("never ranks a cedi price against a naira price, or an out-of-stock offer as lowest", async () => {
    db.tables.supplier_profiles = [
      supplier("a", "Alpha Blocks"),
      supplier("b", "Beta Cement"),
      supplier("c", "Cheap Yard"),
      supplier("g", "Accra Depot", "Accra"),
    ];
    db.tables.supplier_inventory_items = [
      listing("a", { unit_price: 9000 }),
      listing("b", { unit_price: 9500 }),
      // Cheapest, but out of stock.
      listing("c", { unit_price: 8000, in_stock: false }),
      // 120 is a smaller number, not a cheaper bag.
      listing("g", {
        unit_price: 120,
        currency: "GHS",
        delivery_fee: 0,
        delivery_fee_currency: "GHS",
      }),
    ];
    open("/suppliers/compare?ids=a,b,c,g&qty=1");
    await screen.findByRole("link", { name: "Accra Depot" });

    expect(screen.getByText("Not like for like")).toBeInTheDocument();
    expect(
      within(rowOf("Accra Depot")).queryByText("Lowest landed price"),
    ).toBeNull();
    expect(screen.getByText("prices in GHS")).toBeInTheDocument();
    expect(screen.getByText("prices in NGN")).toBeInTheDocument();

    expect(
      within(rowOf("Cheap Yard")).getByText(/Out of stock/),
    ).toBeInTheDocument();
    expect(
      within(rowOf("Cheap Yard")).queryByText("Lowest landed price"),
    ).toBeNull();
    expect(
      within(rowOf("Alpha Blocks")).getByText("Lowest landed price"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Lowest landed price")).toHaveLength(1);
  });

  it("lists a supplier once when the link repeats it, and gives one lowest badge per group", async () => {
    db.tables.supplier_profiles = [
      supplier("a", "Alpha Blocks"),
      supplier("b", "Beta Cement"),
    ];
    db.tables.supplier_inventory_items = [
      // Alpha lists the same bag twice (two price points).
      listing("a", { unit_price: 9000 }),
      listing("a", { unit_price: 9100 }),
      listing("b", { unit_price: 9500 }),
    ];
    open("/suppliers/compare?ids=a,a,b");
    await screen.findAllByRole("link", { name: "Alpha Blocks" });
    expect(screen.getAllByRole("link", { name: "Alpha Blocks" })).toHaveLength(
      2,
    );
    expect(screen.getAllByRole("link", { name: "Beta Cement" })).toHaveLength(
      1,
    );
    expect(screen.getAllByText("Lowest landed price")).toHaveLength(1);
  });

  it("does not add a delivery fee charged in another currency", async () => {
    db.tables.supplier_profiles = [
      supplier("a", "Alpha Blocks"),
      supplier("b", "Beta Cement"),
    ];
    db.tables.supplier_inventory_items = [
      listing("a", {
        unit_price: 9000,
        delivery_fee: 15,
        delivery_fee_currency: "USD",
      }),
      listing("b", { unit_price: 9500 }),
    ];
    open("/suppliers/compare?ids=a,b&qty=10");
    await screen.findByRole("link", { name: "Alpha Blocks" });
    expect(
      within(rowOf("Alpha Blocks")).getByText(
        "delivery charged in USD: landed price unknown",
      ),
    ).toBeInTheDocument();
    // Only one priced offer left, so no lowest claim at all.
    expect(screen.queryByText("Lowest landed price")).toBeNull();
  });

  it("a failed products read is named, not shown as 'no products', and Try again recovers", async () => {
    db.tables.supplier_profiles = [supplier("a", "Alpha Blocks")];
    db.tables.supplier_inventory_items = [listing("a")];
    db.readErrors.supplier_inventory_items = { message: "permission denied" };
    open("/suppliers/compare?ids=a");
    expect(
      await screen.findByText("The suppliers could not be loaded. Try again."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/no published products/)).toBeNull();

    db.readErrors = {};
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("link", { name: "Alpha Blocks" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a network failure ends the loading state; a removed supplier is named", async () => {
    db.throwOnRead = true;
    const { unmount } = open("/suppliers/compare?ids=a");
    expect(
      await screen.findByText(/The comparison could not be loaded/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Building the comparison/)).toBeNull();
    unmount();

    db.throwOnRead = false;
    db.tables.supplier_profiles = [supplier("a", "Alpha Blocks")];
    db.tables.supplier_inventory_items = [listing("a")];
    open("/suppliers/compare?ids=a,gone");
    await screen.findByRole("link", { name: "Alpha Blocks" });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "1 of 2 suppliers in this link no longer exist.",
    );
  });
});
