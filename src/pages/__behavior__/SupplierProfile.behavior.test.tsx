import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

// Site-wide batch S13: the public supplier profile `/suppliers/:slug` as a
// buyer uses it — open a profile, read the catalogue and how each price sits
// against the Material Price Index, save the supplier, report a problem. The
// page, @/lib/suppliers/queries and the index bridge are real; only Supabase,
// auth, SEO and the ad slot are mocked, and the table mock applies
// eq / ilike / not like the database so the tests see every write.

const seo = vi.hoisted(() => ({ calls: [] as unknown[] }));
vi.mock("@/lib/seo", () => ({
  useSeo: (meta: unknown) => {
    seo.calls.push(meta);
  },
  SITE_URL: "https://frelux.test",
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth }));

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  readErrors: {} as Record<string, { message: string } | null>,
  writeErrors: {} as Record<string, { message: string } | null>,
  throwOnRead: false,
  inserts: [] as { table: string; row: Row }[],
  deletes: [] as { table: string; filters: [string, unknown][] }[],
  holdWrites: null as Promise<void> | null,
  holdReads: {} as Partial<Record<string, Promise<void>>>,
}));

vi.mock("@/lib/supabase", () => {
  function chain(table: string) {
    const filters: ((r: Row) => boolean)[] = [];
    const eqs: [string, unknown][] = [];
    let mode: "read" | "delete" = "read";
    const q: Record<string, unknown> = {};
    q.select = () => q;
    q.order = () => q;
    q.limit = () => q;
    q.eq = (c: string, v: unknown) => {
      eqs.push([c, v]);
      filters.push((r) => r[c] === v);
      return q;
    };
    q.not = (c: string, op: string, v: unknown) => {
      if (op === "is" && v === null) filters.push((r) => r[c] != null);
      return q;
    };
    // Postgres ILIKE: % and _ are wildcards unless escaped with a backslash.
    q.ilike = (c: string, pattern: string) => {
      let re = "";
      for (let i = 0; i < pattern.length; i += 1) {
        const ch = pattern[i];
        if (ch === "\\")
          re += pattern[++i].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        else if (ch === "%") re += ".*";
        else if (ch === "_") re += ".";
        else re += ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      }
      const rx = new RegExp(`^${re}$`, "i");
      filters.push((r) => rx.test(String(r[c] ?? "")));
      return q;
    };
    q.insert = (row: Row) => {
      const p = (async () => {
        if (db.holdWrites) await db.holdWrites;
        db.inserts.push({ table, row });
        return { data: null, error: db.writeErrors[table] ?? null };
      })();
      return p;
    };
    q.delete = () => ((mode = "delete"), q);
    const resolve = async (single: boolean) => {
      if (mode === "delete") {
        if (db.holdWrites) await db.holdWrites;
        db.deletes.push({ table, filters: eqs });
        return { data: null, error: db.writeErrors[table] ?? null };
      }
      if (db.holdReads[table]) await db.holdReads[table];
      if (db.throwOnRead) throw new Error("Failed to fetch");
      const error = db.readErrors[table] ?? null;
      if (error) return { data: null, error };
      const found = (db.tables[table] ?? []).filter((r) =>
        filters.every((f) => f(r)),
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

import SupplierProfilePage from "@/pages/suppliers/SupplierProfilePage";

const NOW = new Date().toISOString();

function ghanaSupplier(overrides: Row = {}): Row {
  return {
    id: "sup-1",
    user_id: "owner-1",
    company_name: "Kumasi Build Depot",
    contact_name: "Ama",
    country_name: "Ghana",
    market_code: "GH",
    city: "Kumasi",
    neighbourhood: "Adum",
    address: "1 Market Rd",
    phone: "+233 20 000 0000",
    whatsapp: null,
    email: "sales@kbd.test",
    business_reg_no: "CS123",
    tax_id: null,
    description: "Cement, sand and granite for Ashanti sites.",
    product_categories: ["cement"],
    public_slug: "kumasi-build-depot",
    verification_status: "approved",
    verification_level: "documents_reviewed",
    is_verified: true,
    delivery_radius_km: null,
    delivery_notes: null,
    minimum_order_value: 5000,
    delivery_fee_model: "flat",
    total_quotes_served: 4,
    is_featured: false,
    is_active: true,
    created_at: NOW,
    ...overrides,
  };
}

let n = 0;
function listing(overrides: Row = {}): Row {
  n += 1;
  return {
    id: `l${n}`,
    supplier_id: "sup-1",
    market_code: "GH",
    material_category: "cement",
    material_slug: "cement",
    product_name: "Ghacem cement 50 kg",
    brand: "Ghacem",
    specification: "42.5N",
    unit: "bag",
    unit_price: 1250,
    currency: "GHS",
    in_stock: true,
    delivery_available: true,
    delivery_fee: null,
    delivery_fee_currency: null,
    lead_time_days: null,
    is_active: true,
    listing_status: "active",
    price_updated_at: NOW,
    ...overrides,
  };
}

function indexRow(slug: string, price: number): Row {
  return {
    market: "GH",
    material_slug: slug,
    product_name: slug,
    currency: "GHS",
    current_price: price,
    median_price: null,
    avg_price: null,
    verification_status: "verified",
    last_verified_at: NOW,
    last_scanned_at: NOW,
    suppliers_count: 3,
    observations_count: 9,
  };
}

function open(url = "/suppliers/kumasi-build-depot") {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/suppliers/:slug" element={<SupplierProfilePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const lastSeo = () => seo.calls[seo.calls.length - 1] as Row | null;

beforeEach(() => {
  n = 0;
  seo.calls = [];
  auth.user = null;
  db.tables = {
    supplier_profiles: [ghanaSupplier()],
    supplier_inventory_items: [],
    supplier_delivery_zones: [],
    market_material_prices: [],
    marketplace_favorites: [],
  };
  db.readErrors = {};
  db.writeErrors = {};
  db.throwOnRead = false;
  db.inserts = [];
  db.deletes = [];
  db.holdWrites = null;
  db.holdReads = {};
});

describe("Supplier profile (site-wide batch S13)", () => {
  it("compares each price only with the same material in the index and shows money in the supplier's currency", async () => {
    // cement 1,250 vs index cement 1,000 -> (1,250 − 1,000) / 1,000 = 25.0% above
    //   (white-cement at 2,000 is a different material and is ignored).
    // sand 300: the index only has sharp-sand -> no comparison at all.
    // granite 500 vs index granite 500 -> at the index price, not "0.0% below".
    db.tables.supplier_inventory_items = [
      listing(),
      listing({
        material_category: "aggregates",
        material_slug: "sand",
        product_name: "Pit sand",
        unit: "tonne",
        unit_price: 300,
      }),
      listing({
        material_category: "aggregates",
        material_slug: "granite",
        product_name: "Granite chippings",
        unit: "tonne",
        unit_price: 500,
      }),
    ];
    db.tables.market_material_prices = [
      indexRow("white-cement", 2000),
      indexRow("cement", 1000),
      indexRow("sharp-sand", 400),
      indexRow("granite", 500),
    ];
    db.tables.supplier_delivery_zones = [
      {
        id: "z1",
        supplier_id: "sup-1",
        city: "Kumasi",
        neighbourhood: "Adum",
        delivery_fee: 0,
        currency: "GHS",
        eta_days: 1,
        is_active: true,
      },
    ];
    open();

    expect(
      await screen.findByRole("heading", { name: "Kumasi Build Depot" }),
    ).toBeInTheDocument();
    const cement = (await screen.findByText("Ghacem cement 50 kg")).closest(
      "li",
    ) as HTMLElement;
    expect(within(cement).getByText(/1,250/)).toBeInTheDocument();
    await waitFor(() =>
      expect(
        within(cement).getByText(/25\.0% above index/),
      ).toBeInTheDocument(),
    );
    const granite = screen
      .getByText("Granite chippings")
      .closest("li") as HTMLElement;
    expect(within(granite).getByText(/At the index price/)).toBeInTheDocument();
    const sand = screen.getByText("Pit sand").closest("li") as HTMLElement;
    expect(within(sand).queryByText(/index/)).not.toBeInTheDocument();

    // Minimum order is in the supplier's market currency (Ghana: GHS), not ₦.
    const minimum = screen.getByText(/Minimum order/);
    expect(minimum.textContent).toMatch(/5,000/);
    expect(minimum.textContent).not.toMatch(/₦|NGN/);
    expect(minimum.textContent).toMatch(/GH|GHS/);
    expect(screen.getByText("Free")).toBeInTheDocument();
    expect(lastSeo()).toMatchObject({
      canonicalPath: "/suppliers/kumasi-build-depot",
    });
  });

  it("a failed profile read offers a retry instead of saying the supplier was removed", async () => {
    db.readErrors.supplier_profiles = { message: "upstream timeout" };
    open();
    expect(
      await screen.findByRole("heading", {
        name: "This supplier could not be loaded",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Supplier not found")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("upstream timeout");
    expect(lastSeo()).toMatchObject({ noIndex: true });

    db.readErrors = {};
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Kumasi Build Depot" }),
    ).toBeInTheDocument();
  });

  it("a thrown read does not leave the page loading, and an unknown link says not found (noindex)", async () => {
    db.throwOnRead = true;
    const first = open();
    expect(
      await screen.findByRole("heading", {
        name: "This supplier could not be loaded",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Loading supplier/)).not.toBeInTheDocument();
    first.unmount();

    db.throwOnRead = false;
    open("/suppliers/no-such-supplier");
    expect(
      await screen.findByRole("heading", { name: "Supplier not found" }),
    ).toBeInTheDocument();
    expect(lastSeo()).toMatchObject({ noIndex: true });
  });

  it("a failed catalogue or delivery read is stated, not shown as 'no products' / 'no zones'", async () => {
    db.readErrors.supplier_inventory_items = { message: "permission denied" };
    db.readErrors.supplier_delivery_zones = { message: "zones offline" };
    open();
    await screen.findByRole("heading", { name: "Kumasi Build Depot" });
    expect(
      screen.queryByText(/No published products yet/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/No delivery zones published/),
    ).not.toBeInTheDocument();
    const alerts = screen.getAllByRole("alert").map((a) => a.textContent);
    expect(
      alerts.some((t) =>
        /catalogue could not be loaded.*permission denied/i.test(t ?? ""),
      ),
    ).toBe(true);
    expect(
      alerts.some((t) =>
        /Delivery coverage could not be loaded.*zones offline/i.test(t ?? ""),
      ),
    ).toBe(true);

    db.readErrors = {};
    db.tables.supplier_inventory_items = [listing()];
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Ghacem cement 50 kg")).toBeInTheDocument();
  });

  it("Save asks a signed-out visitor to sign in; signed in, a double tap writes once and a failure is named", async () => {
    const first = open();
    await screen.findByRole("heading", { name: "Kumasi Build Depot" });
    fireEvent.click(screen.getByRole("button", { name: /Save supplier/ }));
    expect(
      screen.getByText("Sign in to save this supplier."),
    ).toBeInTheDocument();
    expect(db.inserts).toHaveLength(0);
    first.unmount();

    auth.user = { id: "buyer-1" };
    let release!: () => void;
    db.holdWrites = new Promise<void>((r) => (release = r));
    open();
    await screen.findByRole("heading", { name: "Kumasi Build Depot" });
    const save = screen.getByRole("button", { name: /Save supplier/ });
    fireEvent.click(save);
    fireEvent.click(screen.getByRole("button", { name: /Saved/ }));
    release();
    await waitFor(() => expect(db.inserts).toHaveLength(1));
    expect(db.deletes).toHaveLength(0);
    expect(db.inserts[0]).toEqual({
      table: "marketplace_favorites",
      row: { user_id: "buyer-1", item_type: "supplier", supplier_id: "sup-1" },
    });
    expect(screen.getByRole("button", { name: /Saved/ })).toBeInTheDocument();

    db.holdWrites = null;
    db.writeErrors.marketplace_favorites = { message: "row-level security" };
    fireEvent.click(screen.getByRole("button", { name: /Saved/ }));
    expect(
      await screen.findByText(
        /not removed from your saved list: row-level security/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Saved/ })).toBeInTheDocument();
  });

  it("a Save tapped before the saved-list check returns is not undone by its late answer", async () => {
    auth.user = { id: "buyer-1" };
    let finishRead!: () => void;
    db.holdReads.marketplace_favorites = new Promise<void>(
      (r) => (finishRead = r),
    );
    open();
    await screen.findByRole("heading", { name: "Kumasi Build Depot" });
    fireEvent.click(screen.getByRole("button", { name: /Save supplier/ }));
    await waitFor(() => expect(db.inserts).toHaveLength(1));
    expect(screen.getByRole("button", { name: /Saved/ })).toBeInTheDocument();

    // The check now answers "not saved", from before the tap.
    finishRead();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByRole("button", { name: /Saved/ })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Save supplier/ }),
    ).not.toBeInTheDocument();
  });

  it("an already-saved supplier still opens as Saved when the visitor has not tapped", async () => {
    auth.user = { id: "buyer-1" };
    db.tables.marketplace_favorites = [
      { user_id: "buyer-1", item_type: "supplier", supplier_id: "sup-1" },
    ];
    open();
    expect(await screen.findByRole("button", { name: /Saved/ })).toBeInTheDocument();
  });

  it("a failed report keeps the visitor's words; a sent one is trimmed and sent once", async () => {
    auth.user = { id: "buyer-1" };
    open();
    await screen.findByRole("heading", { name: "Kumasi Build Depot" });
    fireEvent.click(
      screen.getByRole("button", { name: /Report a fake listing/ }),
    );
    const box = screen.getByLabelText("What went wrong?");
    fireEvent.change(box, {
      target: { value: "  Paid GH₵ 12,500 on 3 Dec, nothing delivered.  " },
    });

    db.writeErrors.marketplace_reports = { message: "network down" };
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    expect(
      await screen.findByText("The report was not sent: network down"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("What went wrong?")).toHaveValue(
      "  Paid GH₵ 12,500 on 3 Dec, nothing delivered.  ",
    );
    expect(screen.queryByText(/Report sent to FRELUX/)).not.toBeInTheDocument();

    db.writeErrors = {};
    db.inserts = [];
    const send = screen.getByRole("button", { name: "Send report" });
    fireEvent.click(send);
    fireEvent.click(send);
    expect(
      await screen.findByText("Report sent to FRELUX for review."),
    ).toBeInTheDocument();
    expect(db.inserts).toHaveLength(1);
    expect(db.inserts[0].table).toBe("marketplace_reports");
    expect(db.inserts[0].row).toMatchObject({
      reporter_id: "buyer-1",
      supplier_id: "sup-1",
      report_type: "other",
      description: "Paid GH₵ 12,500 on 3 Dec, nothing delivered.",
      status: "open",
    });
  });
});
