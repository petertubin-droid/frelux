import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

// Site-wide batch S19: the supplier directory as a buyer uses it — open
// /suppliers, pick a market, search a place, filter by verification, stock and
// delivery, save and compare suppliers. The page, @/lib/suppliers/queries and
// the ranking are real; only Supabase, auth, the visitor's market, SEO, the
// map and the ad slot stand in. The table mock applies eq / in / ilike /
// contains / not and PostgREST `or` filters like the database, and records
// every write.

vi.mock("@/lib/seo", () => ({
  useSeo: () => {},
  SITE_URL: "https://frelux.test",
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/map/MapPanel", () => ({ MapPanel: () => null }));

const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth }));

const visitor = vi.hoisted(() => ({ code: "NG" }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({ marketCode: visitor.code }),
}));

// The real i18n layer reads a dictionary for the active language; this stands
// in for it so a test can switch the page to French.
const lang = vi.hoisted(() => ({ dict: {} as Record<string, string> }));
vi.mock("@/lib/i18n", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/i18n")>();
  return {
    ...actual,
    useLanguage: () => ({
      language: "en",
      setLanguage: () => {},
      loadedLanguage: "en",
      t: (key: string) => lang.dict[key] ?? key,
    }),
  };
});

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  readErrors: {} as Record<string, { message: string } | null>,
  writeErrors: {} as Record<string, { message: string } | null>,
  inserts: [] as { table: string; row: Row }[],
  deletes: [] as { table: string; eqs: [string, unknown][] }[],
  /** Per-call delay (ms) for supplier_profiles reads, consumed in order. */
  profileDelays: [] as number[],
  hold: null as null | Promise<void>,
  profileReads: 0,
}));

/** SQL LIKE (case-insensitive) with backslash escapes. */
function like(value: unknown, pattern: string): boolean {
  if (value == null) return false;
  let re = "";
  for (let i = 0; i < pattern.length; i += 1) {
    const c = pattern[i];
    if (c === "\\") {
      i += 1;
      re += pattern[i].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    } else if (c === "%") re += ".*";
    else if (c === "_") re += ".";
    else re += c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`, "is").test(String(value));
}

/** Splits a PostgREST or=(...) list on top-level commas. */
function splitOr(expr: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quoted = false;
  let cur = "";
  for (let i = 0; i < expr.length; i += 1) {
    const c = expr[i];
    if (quoted && c === "\\") {
      cur += c + expr[i + 1];
      i += 1;
      continue;
    }
    if (c === '"') quoted = !quoted;
    if (!quoted && c === "(") depth += 1;
    if (!quoted && c === ")") depth -= 1;
    if (!quoted && depth === 0 && c === ",") {
      parts.push(cur);
      cur = "";
    } else cur += c;
  }
  parts.push(cur);
  return parts;
}

function orClause(clause: string): (r: Row) => boolean {
  const [col, op, ...rest] = clause.split(".");
  const raw = rest.join(".");
  if (op === "in") {
    const ids = raw.replace(/^\(|\)$/g, "").split(",");
    return (r) => ids.includes(String(r[col]));
  }
  if (op === "ilike") {
    let value = raw;
    if (value.startsWith('"')) {
      value = value.slice(1, -1).replace(/\\(.)/g, "$1");
    }
    // PostgREST reads * as % in an or= like pattern.
    const pattern = value.replace(/(^|[^\\])\*/g, "$1%");
    return (r) => like(r[col], pattern);
  }
  throw new Error(`unsupported or clause ${clause}`);
}

vi.mock("@/lib/supabase", () => {
  function chain(table: string) {
    const filters: ((r: Row) => boolean)[] = [];
    const eqs: [string, unknown][] = [];
    let mode: "read" | "delete" = "read";
    const q: Record<string, unknown> = {};
    q.select = () => q;
    q.order = () => q;
    q.limit = () => q;
    let range: [number, number] | null = null;
    q.range = (from: number, to: number) => ((range = [from, to]), q);
    db.profileReads += table === "supplier_profiles" ? 1 : 0;
    q.eq = (c: string, v: unknown) => {
      eqs.push([c, v]);
      filters.push((r) => r[c] === v);
      return q;
    };
    q.in = (c: string, vs: unknown[]) => (
      filters.push((r) => vs.includes(r[c])),
      q
    );
    q.ilike = (c: string, p: string) => (filters.push((r) => like(r[c], p)), q);
    q.contains = (c: string, vs: unknown[]) => (
      filters.push((r) =>
        vs.every((v) => ((r[c] as unknown[]) ?? []).includes(v)),
      ),
      q
    );
    q.not = (c: string, _op: string, _v: unknown) => (
      filters.push((r) => r[c] != null),
      q
    );
    q.or = (expr: string) => {
      const clauses = splitOr(expr).map(orClause);
      filters.push((r) => clauses.some((f) => f(r)));
      return q;
    };
    q.insert = async (row: Row) => {
      const error = db.writeErrors[table] ?? null;
      if (!error) db.inserts.push({ table, row });
      return { error };
    };
    q.delete = () => ((mode = "delete"), q);
    const resolve = async () => {
      if (mode === "delete") {
        const error = db.writeErrors[table] ?? null;
        if (!error) db.deletes.push({ table, eqs: [...eqs] });
        return { error };
      }
      if (table === "supplier_profiles") {
        const delay = db.profileDelays.shift();
        if (delay) await new Promise((r) => setTimeout(r, delay));
      }
      const error = db.readErrors[table] ?? null;
      if (error) return { data: null, error };
      const found = (db.tables[table] ?? []).filter((r) =>
        filters.every((f) => f(r)),
      );
      return {
        data: range ? found.slice(range[0], range[1] + 1) : found,
        error: null,
      };
    };
    q.then = (ok: (r: unknown) => unknown, fail?: (e: unknown) => unknown) =>
      resolve().then(ok, fail);
    return q;
  }
  return { supabase: { from: (table: string) => chain(table) } };
});

import SupplierDirectory from "@/pages/suppliers/SupplierDirectory";

const NOW = new Date().toISOString();

function supplier(id: string, name: string, overrides: Row = {}): Row {
  return {
    id,
    company_name: name,
    market_code: "NG",
    city: "Lagos",
    neighbourhood: "Ikeja",
    is_active: true,
    verification_level: "documents_reviewed",
    public_slug: id,
    product_categories: ["cement"],
    rating: null,
    description: `${name} supplies building materials.`,
    ...overrides,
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
    product_name: "Dangote cement",
    specification: "42.5R",
    unit: "bag",
    unit_price: 9000,
    currency: "NGN",
    in_stock: true,
    delivery_available: false,
    is_active: true,
    listing_status: "active",
    price_updated_at: NOW,
    ...overrides,
  };
}

function zone(
  supplierId: string,
  city: string,
  neighbourhood: string | null = null,
): Row {
  return {
    id: `z-${supplierId}-${city}`,
    supplier_id: supplierId,
    city,
    neighbourhood,
    is_active: true,
  };
}

let lastSearch = "";
function Where() {
  const location = useLocation();
  lastSearch = location.search;
  return <span data-testid="where">{location.pathname}</span>;
}

function renderAt(path = "/suppliers") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/suppliers"
          element={
            <>
              <SupplierDirectory />
              <Where />
            </>
          }
        />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

/** Supplier names listed on the page, in order. */
function listedNames(): string[] {
  return screen
    .queryAllByRole("article")
    .map((card) => within(card).getAllByRole("link")[0].textContent ?? "");
}

async function settle() {
  // 250 ms debounce before each search, then the reads.
  await act(async () => {
    await new Promise((r) => setTimeout(r, 320));
  });
  await waitFor(() =>
    expect(screen.queryByText(/Searching/)).not.toBeInTheDocument(),
  );
}

beforeEach(() => {
  n = 0;
  auth.user = null;
  visitor.code = "NG";
  db.tables = {};
  db.readErrors = {};
  db.writeErrors = {};
  db.inserts = [];
  db.deletes = [];
  db.profileDelays = [];
  db.profileReads = 0;
  lang.dict = {};
  lastSearch = "";
});

describe("Supplier directory — site-wide batch S19", () => {
  it("opens on the visitor's market, prices in its currency; a link's market (any case) wins", async () => {
    visitor.code = "GH";
    db.tables.supplier_profiles = [
      supplier("ng1", "Eko Cement Depot"),
      supplier("gh1", "Accra Block Works", {
        market_code: "GH",
        city: "Accra",
        neighbourhood: "Osu",
      }),
      supplier("gh2", "Tema New Store", {
        market_code: "GH",
        city: "Tema",
        neighbourhood: null,
      }),
    ];
    db.tables.supplier_inventory_items = [
      listing("ng1"),
      listing("gh1", { market_code: "GH", unit_price: 120, currency: "GHS" }),
    ];
    const view = renderAt();
    await settle();
    expect(screen.getByLabelText("Market")).toHaveValue("GH");
    expect(listedNames()).toEqual(
      expect.arrayContaining(["Accra Block Works", "Tema New Store"]),
    );
    expect(listedNames()).not.toContain("Eko Cement Depot");
    expect(screen.getByText("2 suppliers")).toBeInTheDocument();
    // A supplier with no priced listing is not shown in naira.
    const tema = screen
      .getAllByRole("article")
      .find((a) => a.textContent?.includes("Tema New Store"))!;
    expect(tema.textContent).not.toMatch(/₦|NGN/);
    const accra = screen
      .getAllByRole("article")
      .find((a) => a.textContent?.includes("Accra Block Works"))!;
    expect(accra.textContent).toMatch(/prices in GHS/);
    expect(lastSearch).toContain("market=GH");
    view.unmount();

    renderAt("/suppliers?market=ng");
    await settle();
    expect(screen.getByLabelText("Market")).toHaveValue("NG");
    expect(listedNames()).toEqual(["Eko Cement Depot"]);
  });

  it("a place matches the supplier's city, its neighbourhood, or where it delivers; wildcards and commas are read literally", async () => {
    db.tables.supplier_profiles = [
      supplier("a", "Ikeja Cement Hub", {
        city: "Lagos",
        neighbourhood: "Ikeja GRA",
      }),
      supplier("b", "Lekki Blocks", {
        city: "Lagos",
        neighbourhood: "Lekki Phase 1",
      }),
      supplier("c", "Abuja Supply", { city: "Abuja", neighbourhood: "Wuse" }),
      supplier("d", "Ibadan Steel", { city: "Ibadan", neighbourhood: null }),
    ];
    db.tables.supplier_delivery_zones = [zone("c", "Lagos", "Lekki")];
    renderAt();
    await settle();
    expect(listedNames()).toHaveLength(4);

    fireEvent.change(screen.getByLabelText("City or neighbourhood"), {
      target: { value: "  lekki " },
    });
    await settle();
    // b trades in Lekki Phase 1; c delivers to Lekki. Before: nobody (city only).
    expect(listedNames().sort()).toEqual(["Abuja Supply", "Lekki Blocks"]);
    const abuja = screen
      .getAllByRole("article")
      .find((a) => a.textContent?.includes("Abuja Supply"))!;
    expect(abuja.textContent).toMatch(/Delivers to Lagos/);
    expect(lastSearch).toContain("city=lekki");

    fireEvent.change(screen.getByLabelText("City or neighbourhood"), {
      target: { value: "ibadan" },
    });
    await settle();
    expect(listedNames()).toEqual(["Ibadan Steel"]);

    // "%" is not a wildcard and a comma does not break the filter.
    fireEvent.change(screen.getByLabelText("City or neighbourhood"), {
      target: { value: "%" },
    });
    await settle();
    expect(
      screen.getByText("No supplier matches these filters yet."),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("City or neighbourhood"), {
      target: { value: "Lekki Phase 1, Lagos" },
    });
    await settle();
    expect(screen.queryByText(/could not load/)).not.toBeInTheDocument();

    // Spaces only is no filter (it used to match nobody).
    fireEvent.change(screen.getByLabelText("City or neighbourhood"), {
      target: { value: "   " },
    });
    await settle();
    expect(listedNames()).toHaveLength(4);
  });

  it("'Address checked or higher' includes platform-verified suppliers; In stock only drops suppliers with nothing in stock", async () => {
    db.tables.supplier_profiles = [
      supplier("p", "Platform Verified Ltd", {
        verification_level: "platform_verified",
      }),
      supplier("a", "Address Checked Ltd", {
        verification_level: "address_checked",
      }),
      supplier("d", "Documents Ltd", {
        verification_level: "documents_reviewed",
      }),
      supplier("u", "Unverified Ltd", { verification_level: "unverified" }),
    ];
    db.tables.supplier_inventory_items = [
      listing("p", { in_stock: true }),
      listing("a", { in_stock: false }),
      listing("d", { in_stock: true }),
    ];
    renderAt();
    await settle();
    fireEvent.change(screen.getByLabelText("Verification level"), {
      target: { value: "address_checked" },
    });
    await settle();
    expect(listedNames().sort()).toEqual([
      "Address Checked Ltd",
      "Platform Verified Ltd",
    ]);
    fireEvent.change(screen.getByLabelText("Verification level"), {
      target: { value: "any" },
    });
    fireEvent.click(screen.getByLabelText("In stock only"));
    await settle();
    expect(listedNames().sort()).toEqual([
      "Documents Ltd",
      "Platform Verified Ltd",
    ]);
    expect(lastSearch).toContain("stock=1");
  });

  it("only the newest search fills the page when an older answer arrives late", async () => {
    db.tables.supplier_profiles = [
      supplier("a", "Alpha Cement"),
      supplier("b", "Beta Blocks"),
    ];
    // First search (no text) is slow; the search for "beta" answers first.
    db.profileDelays = [0, 600, 0];
    renderAt();
    await settle();
    fireEvent.change(screen.getByLabelText("Search suppliers and products"), {
      target: { value: "alpha" },
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 300));
    });
    fireEvent.change(screen.getByLabelText("Search suppliers and products"), {
      target: { value: "beta" },
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 900));
    });
    await waitFor(() => expect(listedNames()).toEqual(["Beta Blocks"]));
  });

  it("a failed read is named with Try again that recovers; a failed delivery-area read never claims Pickup only", async () => {
    db.tables.supplier_profiles = [supplier("a", "Alpha Cement")];
    db.readErrors.supplier_profiles = { message: "permission denied" };
    renderAt();
    await settle();
    expect(
      screen.getByText(
        /The directory could not load right now. permission denied/,
      ),
    ).toBeInTheDocument();
    db.readErrors.supplier_profiles = null;
    db.readErrors.supplier_delivery_zones = { message: "timeout" };
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await settle();
    expect(listedNames()).toEqual(["Alpha Cement"]);
    expect(
      screen.getByText(/Delivery areas could not be loaded/),
    ).toBeInTheDocument();
    expect(screen.queryByText("Pickup only")).not.toBeInTheDocument();
    expect(screen.getByText("Delivery areas not loaded")).toBeInTheDocument();
  });

  it("signed out, Save asks to sign in and writes nothing; signed in, one tap saves once, a refusal is named and reverted", async () => {
    db.tables.supplier_profiles = [supplier("a", "Alpha Cement")];
    const view = renderAt();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Save Alpha Cement" }));
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      expect.stringContaining("/login?redirect=%2Fsuppliers"),
    );
    expect(db.inserts).toHaveLength(0);
    view.unmount();

    auth.user = { id: "u1" };
    db.tables.marketplace_favorites = [];
    renderAt();
    await settle();
    const save = screen.getByRole("button", { name: "Save Alpha Cement" });
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() =>
      expect(screen.getByText("Alpha Cement saved.")).toBeInTheDocument(),
    );
    expect(db.inserts).toEqual([
      {
        table: "marketplace_favorites",
        row: { user_id: "u1", item_type: "supplier", supplier_id: "a" },
      },
    ]);
    const remove = screen.getByRole("button", {
      name: "Remove Alpha Cement from saved suppliers",
    });
    expect(remove).toHaveAttribute("aria-pressed", "true");
    db.writeErrors.marketplace_favorites = { message: "network down" };
    fireEvent.click(remove);
    await waitFor(() =>
      expect(
        screen.getByText(
          /Could not remove Alpha Cement from your saved suppliers. network down/,
        ),
      ).toBeInTheDocument(),
    );
    expect(
      screen.getByRole("button", {
        name: "Remove Alpha Cement from saved suppliers",
      }),
    ).toBeInTheDocument();
    expect(db.deletes).toHaveLength(0);
  });

  it("a failed saved-suppliers read is stated", async () => {
    auth.user = { id: "u1" };
    db.tables.supplier_profiles = [supplier("a", "Alpha Cement")];
    db.readErrors.marketplace_favorites = { message: "jwt expired" };
    renderAt();
    await settle();
    expect(
      screen.getByText(/Your saved suppliers could not be loaded.*jwt expired/),
    ).toBeInTheDocument();
  });

  it("compare needs two suppliers, refuses a fifth by name, and links to the comparison with the picked ids", async () => {
    db.tables.supplier_profiles = ["a", "b", "c", "d", "e"].map((id) =>
      supplier(id, `Supplier ${id.toUpperCase()}`),
    );
    renderAt();
    await settle();
    fireEvent.click(
      screen.getByRole("button", { name: "Add Supplier A to comparison" }),
    );
    expect(
      screen.getByText(/Pick at least one more supplier to compare/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Compare/ }),
    ).not.toBeInTheDocument();
    for (const id of ["B", "C", "D"])
      fireEvent.click(
        screen.getByRole("button", {
          name: `Add Supplier ${id} to comparison`,
        }),
      );
    fireEvent.click(
      screen.getByRole("button", { name: "Add Supplier E to comparison" }),
    );
    expect(
      screen.getByText(
        "You can compare up to 4 suppliers. Remove one before adding Supplier E.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add Supplier E to comparison" }),
    ).toHaveAttribute("aria-pressed", "false");
    const link = screen.getByRole("link", { name: /Compare 4 selected/ });
    expect(link).toHaveAttribute("href", "/suppliers/compare?ids=a,b,c,d");
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Supplier A from comparison" }),
    );
    expect(screen.queryByText(/compare up to 4/)).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Compare 3 selected/ }),
    ).toBeInTheDocument();
  });

  it("featured suppliers are labelled and not counted in the organic list; a supplier without a slug links to its profile", async () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    db.tables.supplier_profiles = [
      supplier("f", "Featured Depot", {
        is_featured: true,
        featured_until: future,
      }),
      supplier("o", "Organic Stores", { public_slug: null }),
    ];
    db.tables.supplier_inventory_items = [listing("o")];
    renderAt();
    await settle();
    expect(listedNames()).toEqual(["Featured Depot", "Organic Stores"]);
    expect(screen.getByText("Paid placement")).toBeInTheDocument();
    // Before: "2 suppliers" above a list of one.
    expect(screen.getByText("1 supplier")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Organic Stores" }),
    ).toHaveAttribute("href", "/suppliers/profile?supplier=o");
    expect(screen.getByText(/1 listed product$/)).toBeInTheDocument();
    expect(screen.queryByText(/1 listed products/)).not.toBeInTheDocument();
  });
});

describe("Supplier directory — what S19 left unchanged", () => {
  it("in another language the directory text, counts and button names are translated", async () => {
    lang.dict = {
      "Construction material suppliers": "Fournisseurs de matériaux de construction",
      "Search suppliers": "Rechercher des fournisseurs",
      "{count} suppliers": "{count} fournisseurs",
      "Save {name}": "Enregistrer {name}",
      "Add {name} to comparison": "Ajouter {name} à la comparaison",
      "Pickup only": "Retrait uniquement",
      "What the badges mean": "Signification des badges",
      "{count} listed product": "{count} produit publié",
      "From {price} · prices in {currency}": "À partir de {price} · prix en {currency}",
    };
    db.tables.supplier_profiles = [
      supplier("a", "Eko Cement Depot"),
      supplier("b", "Ikeja Blocks"),
    ];
    db.tables.supplier_inventory_items = [listing("a")];
    renderAt();
    await settle();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      /Fournisseurs\s*de\s*matériaux\s*de\s*construction/,
    );
    expect(screen.getByText("2 fournisseurs")).toBeInTheDocument();
    expect(screen.getByText("Signification des badges")).toBeInTheDocument();
    expect(screen.getAllByText("Retrait uniquement").length).toBe(2);
    expect(screen.getByText(/1 produit publié/)).toBeInTheDocument();
    expect(screen.getByText(/À partir de .* · prix en NGN/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Enregistrer Eko Cement Depot" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Ajouter Ikeja Blocks à la comparaison",
      }),
    ).toBeInTheDocument();
    // No English left where a translation exists.
    expect(screen.queryByText("2 suppliers")).not.toBeInTheDocument();
    expect(screen.queryByText("Pickup only")).not.toBeInTheDocument();
  });

  it("a search reaches suppliers beyond the first 200 profiles", async () => {
    db.tables.supplier_profiles = Array.from({ length: 1205 }, (_, i) =>
      supplier(`s${i}`, `Supplier ${String(i).padStart(4, "0")}`, {
        public_slug: `s${i}`,
      }),
    );
    db.tables.supplier_profiles.push(
      supplier("zulu", "Zulu Roofing Works", { product_categories: ["roofing"] }),
    );
    db.tables.supplier_inventory_items = [
      listing("zulu", {
        product_name: "Stone-coated roofing sheet",
        material_category: "roofing",
      }),
    ];
    renderAt("/suppliers?q=stone-coated");
    await settle();
    expect(listedNames()).toEqual(["Zulu Roofing Works"]);
    // Two pages of 1,000 were read, not one capped read.
    expect(db.profileReads).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/looked at the first/)).not.toBeInTheDocument();
  });

  it("when a market has more suppliers than one search scans, the page says so", async () => {
    db.tables.supplier_profiles = Array.from({ length: 10001 }, (_, i) =>
      supplier(`s${i}`, `Supplier ${i}`),
    );
    renderAt("/suppliers?q=nothing-matches-this");
    await settle();
    expect(
      screen.getByText(
        /More than 10,000 suppliers trade in this market, so this search looked at the first 10,000/,
      ),
    ).toBeInTheDocument();
  }, 20000);

  it("changing market clears the comparison picks and says why", async () => {
    db.tables.supplier_profiles = [
      supplier("a", "Supplier A"),
      supplier("b", "Supplier B"),
      supplier("g", "Accra Supplier", { market_code: "GH", city: "Accra" }),
    ];
    renderAt();
    await settle();
    fireEvent.click(
      screen.getByRole("button", { name: "Add Supplier A to comparison" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Add Supplier B to comparison" }),
    );
    expect(
      screen.getByRole("link", { name: /Compare 2 selected/ }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Market" }), {
      target: { value: "GH" },
    });
    await settle();
    expect(listedNames()).toEqual(["Accra Supplier"]);
    expect(
      screen.queryByRole("link", { name: /Compare/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Comparison cleared because the market changed/),
    ).toBeInTheDocument();
  });
});
