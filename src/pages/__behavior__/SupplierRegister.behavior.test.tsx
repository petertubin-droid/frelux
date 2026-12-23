import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

// Site-wide batch S24: supplier registration (/suppliers/register) as a
// supplier uses it — open on their market, fill the form, create the
// profile once. The page, `@/lib/suppliers/queries`, the country list and
// the verification levels are real; only auth, the visitor's market, SEO and
// Supabase stand in. The table mock applies `eq` and records every write.

const auth = vi.hoisted(() => ({
  current: {
    user: null as null | { id: string; email: string },
    loading: false,
  },
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth.current }));
const visitor = vi.hoisted(() => ({ code: "GH" }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({ marketCode: visitor.code }),
}));
vi.mock("@/lib/seo", () => ({ useSeo: () => undefined }));

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  readErrors: [] as ({ message: string } | null)[],
  writeError: null as { message: string; code?: string } | null,
  writes: [] as { table: string; payload: Row }[],
  reads: 0,
  gate: null as null | Promise<unknown>,
}));

const client = vi.hoisted(() => {
  let nextId = 1;
  function chain(table: string) {
    let op: "read" | "insert" = "read";
    let payload: Row = {};
    const filters: [string, unknown][] = [];
    const q: Record<string, unknown> = {};
    q.select = () => q;
    q.order = () => q;
    q.eq = (c: string, v: unknown) => (filters.push([c, v]), q);
    q.insert = (p: Row) => ((op = "insert"), (payload = p), q);
    const run = async () => {
      if (op === "read") {
        db.reads += 1;
        const error = db.readErrors.shift() ?? null;
        if (error) return { data: null, error };
        const rows = (db.tables[table] ?? []).filter((r) =>
          filters.every(([c, v]) => r[c] === v),
        );
        return { data: rows[0] ?? null, error: null };
      }
      if (db.gate) await db.gate;
      db.writes.push({ table, payload });
      if (db.writeError) return { data: null, error: db.writeError };
      const row = { id: `sp-${nextId++}`, ...payload };
      (db.tables[table] ??= []).push(row);
      return { data: row, error: null };
    };
    let limited = false;
    q.limit = () => ((limited = true), q);
    q.single = run;
    // Like PostgREST: maybeSingle over several rows is an error.
    q.maybeSingle = async () => {
      if (op === "read" && !limited) {
        const n = (db.tables[table] ?? []).filter((r) =>
          filters.every(([c, v]) => r[c] === v),
        ).length;
        if (n > 1) {
          db.reads += 1;
          return { data: null, error: { message: "multiple rows" } };
        }
      }
      return run();
    };
    return q;
  }
  return { from: (t: string) => chain(t) };
});
vi.mock("@/lib/supabase", () => ({ supabase: client }));

import SupplierRegister from "@/pages/suppliers/SupplierRegister";

const USER = { id: "u-1", email: "ama@example.com" };

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/suppliers/register"]}>
      <Routes>
        <Route path="/suppliers/register" element={<SupplierRegister />} />
        <Route path="/suppliers/workspace" element={<p>Workspace opened</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const field = (label: string) => screen.getByLabelText(label);
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const createButton = () =>
  screen.getByRole("button", { name: /Create supplier profile/ });

async function ready() {
  await act(async () => {});
  await act(async () => {});
}

function fillValid() {
  type("Business name", "  Accra Blocks Ltd ");
  type("Contact name", " Ama Mensah ");
  type("City", " Accra ");
  type("Market location / neighbourhood", " Kaneshie ");
  type("Business address", " 12 Ring Road ");
  type("Phone", " 024 123 4567 ");
  type("Business email", " Sales@AccraBlocks.com ");
  type("Minimum order value (optional)", "2,500");
  fireEvent.click(screen.getByLabelText("Cement"));
}

beforeEach(() => {
  auth.current = { user: USER, loading: false };
  visitor.code = "GH";
  db.tables = { supplier_profiles: [] };
  db.readErrors = [];
  db.writeError = null;
  db.writes = [];
  db.reads = 0;
  db.gate = null;
});

describe("Supplier registration (behaviour, batch S24)", () => {
  it("opens on the visitor's market and files one trimmed, unverified Ghana profile", async () => {
    renderPage();
    await ready();
    expect((field("Market") as HTMLSelectElement).value).toBe("GH");
    expect(field("Minimum order value (optional)")).toHaveAttribute(
      "placeholder",
      "In GHS",
    );
    fillValid();
    await act(async () => {
      fireEvent.click(createButton());
    });
    await ready();
    expect(db.writes).toHaveLength(1);
    const p = db.writes[0].payload;
    expect(p).toMatchObject({
      user_id: "u-1",
      company_name: "Accra Blocks Ltd",
      contact_name: "Ama Mensah",
      market_code: "GH",
      country_name: "Ghana",
      city: "Accra",
      neighbourhood: "Kaneshie",
      address: "12 Ring Road",
      phone: "024 123 4567",
      email: "sales@accrablocks.com",
      product_categories: ["cement"],
      minimum_order_value: 2500,
      verification_level: "unverified",
      is_verified: false,
    });
    expect(String(p.public_slug)).toMatch(/^accra-blocks-ltd-accra-gh-/);
    expect(screen.getByText("Workspace opened")).toBeInTheDocument();
  });

  it("follows a late-resolving market until the supplier picks one", async () => {
    visitor.code = "NG";
    const view = renderPage();
    await ready();
    expect((field("Market") as HTMLSelectElement).value).toBe("NG");
    visitor.code = "KE";
    view.rerender(
      <MemoryRouter initialEntries={["/suppliers/register"]}>
        <Routes>
          <Route path="/suppliers/register" element={<SupplierRegister />} />
        </Routes>
      </MemoryRouter>,
    );
    expect((field("Market") as HTMLSelectElement).value).toBe("KE");
    fireEvent.change(field("Market"), { target: { value: "GB" } });
    visitor.code = "GH";
    view.rerender(
      <MemoryRouter initialEntries={["/suppliers/register"]}>
        <Routes>
          <Route path="/suppliers/register" element={<SupplierRegister />} />
        </Routes>
      </MemoryRouter>,
    );
    expect((field("Market") as HTMLSelectElement).value).toBe("GB");
  });

  it("signed out: reads nothing and Sign in returns to this page", async () => {
    auth.current = { user: null, loading: false };
    renderPage();
    await ready();
    expect(db.reads).toBe(0);
    expect(
      screen.getByRole("link", { name: /Sign in to continue/ }),
    ).toHaveAttribute("href", "/login?redirect=%2Fsuppliers%2Fregister");
  });

  it("a failed profile check pauses registration until Try again succeeds", async () => {
    db.readErrors = [{ message: "timeout" }];
    renderPage();
    await ready();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "We could not check whether this account already has a supplier profile",
    );
    expect(createButton()).toBeDisabled();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    });
    await ready();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(createButton()).toBeEnabled();
  });

  it("an existing profile is shown read-only and cannot be duplicated", async () => {
    db.tables.supplier_profiles = [
      {
        id: "sp-9",
        user_id: "u-1",
        company_name: "Kumasi Steel",
        market_code: "GH",
        city: "Kumasi",
        delivery_fee_model: "free",
        minimum_order_value: 0,
        product_categories: ["steel"],
      },
    ];
    renderPage();
    await ready();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Your supplier profile",
    );
    expect(
      screen.getByText(/This account already has a supplier profile/),
    ).toBeInTheDocument();
    expect((field("Business name") as HTMLInputElement).value).toBe(
      "Kumasi Steel",
    );
    expect(field("Business name")).toBeDisabled();
    expect(field("Minimum order value (optional)")).toHaveValue("0");
    expect(screen.getByLabelText("Iron rods & steel")).toBeChecked();
    expect(createButton()).toBeDisabled();
    expect(db.writes).toHaveLength(0);
  });

  it("an account with Supplier Portal profiles in two markets is not locked out", async () => {
    db.tables.supplier_profiles = [
      {
        id: "sp-a",
        user_id: "u-1",
        company_name: "Accra Blocks",
        market_code: "GH",
        delivery_fee_model: "quoted",
        product_categories: [],
      },
      {
        id: "sp-b",
        user_id: "u-1",
        company_name: "Lagos Blocks",
        market_code: "NG",
        delivery_fee_model: "quoted",
        product_categories: [],
      },
    ];
    renderPage();
    await ready();
    expect(screen.queryByText(/We could not check/)).not.toBeInTheDocument();
    expect((field("Business name") as HTMLInputElement).value).toBe(
      "Accra Blocks",
    );
    expect(createButton()).toBeDisabled();
  });

  it("refuses a malformed email, a short phone and a bad minimum order without writing", async () => {
    renderPage();
    await ready();
    fillValid();
    type("Business email", "sales@accrablocks");
    fireEvent.click(createButton());
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter a business email address",
    );
    type("Business email", "sales@accrablocks.com");
    type("Phone", "1234");
    fireEvent.click(createButton());
    expect(screen.getByRole("alert")).toHaveTextContent("at least 7 digits");
    type("Phone", "0241234567");
    for (const bad of ["-5", "abc", "1.2.3"]) {
      type("Minimum order value (optional)", bad);
      fireEvent.click(createButton());
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Minimum order value must be a number of 0 or more",
      );
    }
    await ready();
    expect(db.writes).toHaveLength(0);
  });

  it("a double tap creates one profile", async () => {
    let release: () => void = () => {};
    db.gate = new Promise<void>((r) => (release = r));
    renderPage();
    await ready();
    fillValid();
    await act(async () => {
      fireEvent.click(createButton());
      fireEvent.click(createButton());
    });
    await act(async () => release());
    await ready();
    expect(db.writes).toHaveLength(1);
  });

  it("a refused save is named and keeps the form; a profile made in another tab is not duplicated", async () => {
    db.writeError = { message: "permission denied" };
    renderPage();
    await ready();
    fillValid();
    await act(async () => {
      fireEvent.click(createButton());
    });
    await ready();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Registration could not be saved: permission denied",
    );
    expect((field("Business name") as HTMLInputElement).value).toBe(
      "  Accra Blocks Ltd ",
    );
    expect(createButton()).toBeEnabled();

    db.writeError = null;
    db.writes = [];
    db.tables.supplier_profiles = [
      {
        id: "sp-7",
        user_id: "u-1",
        company_name: "Other tab",
        market_code: "GH",
      },
    ];
    await act(async () => {
      fireEvent.click(createButton());
    });
    await ready();
    expect(db.writes).toHaveLength(0);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "a second one was not created",
    );
    expect(createButton()).toBeDisabled();
  });

  it("a duplicate refused by the database rule is explained in plain words (batch S24c)", async () => {
    // The pre-insert check passed, but another tab won the race and the
    // one-profile-per-account-per-market index refused the insert.
    db.writeError = {
      code: "23505",
      message:
        'duplicate key value violates unique constraint "supplier_profiles_user_market_key"',
    };
    renderPage();
    await ready();
    fillValid();
    await act(async () => {
      fireEvent.click(createButton());
    });
    await ready();
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(
      "already has a supplier profile in this market",
    );
    expect(alert).not.toHaveTextContent("duplicate key");
    expect(db.writes).toHaveLength(1);
  });
});
