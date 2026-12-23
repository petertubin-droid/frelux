import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, Link } from "react-router-dom";

/**
 * Site-wide batch S29: a seller pays to promote one product at
 * `/marketplace/products/:id/promote`. The page, price formatting and package
 * filtering are real; sign-in, the three table reads, the checkout call, SEO,
 * the language layer and the page header stand in.
 */

type Row = Record<string, unknown>;
type Res = { data: unknown; error: unknown };
const db = vi.hoisted(() => ({
  user: { id: "seller-1" } as { id: string } | null,
  session: { access_token: "tok" } as { access_token: string } | null,
  product: {} as Record<string, Res | (() => Promise<Res>)>,
  packages: { data: [], error: null } as Res,
  live: { data: [], error: null } as Res,
  calls: [] as { table: string; filters: unknown[][] }[],
}));
const lang = vi.hoisted(() => ({ dictionary: {} as Record<string, string> }));
const seo = vi.hoisted(() => ({ calls: [] as Row[] }));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getUser: async () => ({ data: { user: db.user } }),
      getSession: async () => ({ data: { session: db.session } }),
    },
    from: (table: string) => {
      const entry = { table, filters: [] as unknown[][] };
      db.calls.push(entry);
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "gt", "order", "limit"])
        q[m] = (...a: unknown[]) => (entry.filters.push([m, ...a]), q);
      const answer = (): Promise<Res> => {
        if (table === "marketplace_products") {
          const id = entry.filters.find((f) => f[0] === "eq")?.[2] as string;
          const r = db.product[id] ?? { data: null, error: null };
          return typeof r === "function" ? r() : Promise.resolve(r);
        }
        if (table === "marketplace_promotion_packages")
          return Promise.resolve(db.packages);
        return Promise.resolve(db.live);
      };
      q.maybeSingle = answer;
      q.then = (ok: (v: Res) => unknown, bad?: (e: unknown) => unknown) =>
        answer().then(ok, bad);
      return q;
    },
  },
}));
vi.mock("@/lib/seo", () => ({ useSeo: (m: Row) => seo.calls.push(m) }));
vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({
    t: (v: string) => lang.dictionary[v] ?? v,
    language: "en",
  }),
}));
vi.mock("@/components/ui/PageHeader", () => ({
  default: ({
    title,
    subtitle,
    breadcrumbs,
  }: {
    title?: string;
    subtitle?: string;
    breadcrumbs?: { label: string; path?: string }[];
  }) => (
    <header>
      <nav>
        {breadcrumbs?.map((b) =>
          b.path ? (
            <a key={b.label} href={b.path}>
              {b.label}
            </a>
          ) : (
            <span key={b.label}>{b.label}</span>
          ),
        )}
      </nav>
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </header>
  ),
}));

import PromoteProduct from "@/pages/marketplace/PromoteProduct";

const mine = (extra: Row = {}): Res => ({
  data: {
    id: "p1",
    title: "Cement 50kg",
    currency: "NGN",
    seller_id: "seller-1",
    status: "active",
    admin_removed: false,
    ...extra,
  },
  error: null,
});
const pack = (n: number, extra: Row = {}) => ({
  id: `pk${n}`,
  slug: `pack-${n}`,
  name: `Boost ${n}`,
  description: null,
  days: 7,
  placements: ["marketplace_native"],
  price_ngn_minor: 500000,
  price_usd_minor: 600,
  ...extra,
});

function Where() {
  const l = useLocation();
  return <p data-testid="where">{l.pathname + l.search}</p>;
}
function renderAt(path = "/marketplace/products/p1/promote") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Link to="/marketplace/products/p2/promote">other product</Link>
      <Routes>
        <Route
          path="/marketplace/products/:id/promote"
          element={<PromoteProduct />}
        />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

const fetchSpy = vi.fn();
const assign = vi.fn();
beforeEach(() => {
  db.user = { id: "seller-1" };
  db.session = { access_token: "tok" };
  db.product = { p1: mine() };
  db.packages = { data: [pack(1)], error: null };
  db.live = { data: [], error: null };
  db.calls = [];
  lang.dictionary = {};
  seo.calls = [];
  fetchSpy.mockReset();
  assign.mockReset();
  vi.stubGlobal("fetch", fetchSpy);
  vi.stubEnv("VITE_SUPABASE_URL", "https://x.supabase.co");
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...window.location, assign },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Promote Product (behaviour, batch S29)", () => {
  it("quotes the naira price, opens one checkout for two fast clicks and follows the payment link", async () => {
    let reply: (v: unknown) => void = () => {};
    fetchSpy.mockImplementationOnce(
      () => new Promise((r) => (reply = r)),
    );
    renderAt();
    expect(await screen.findByText("₦5,000")).toBeInTheDocument();
    expect(screen.getByText("7 days")).toBeInTheDocument();
    const buy = screen.getByRole("button", { name: /pay and promote: boost 1/i });
    fireEvent.click(buy);
    fireEvent.click(buy);
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    expect(JSON.parse(fetchSpy.mock.calls[0][1].body)).toEqual({
      product_id: "p1",
      package_id: "pk1",
    });
    reply({
      ok: true,
      status: 200,
      json: async () => ({ authorization_url: "https://checkout.paystack.com/abc" }),
    });
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith("https://checkout.paystack.com/abc"),
    );
  });

  it("a failed product read offers Try again instead of 'could not find that product'", async () => {
    db.product = { p1: { data: null, error: { message: "network down" } } };
    renderAt();
    const alert = await screen.findByRole("alert");
    expect(alert).not.toHaveTextContent(/could not find/i);
    expect(screen.queryByText(/no promotion packages/i)).toBeNull();
    db.product = { p1: mine() };
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("₦5,000")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("someone else's product, or a missing one, says so and shows no packages to buy", async () => {
    db.product = { p1: mine({ seller_id: "other" }) };
    renderAt();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /only promote your own products/i,
    );
    expect(screen.queryByText(/no promotion packages/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /pay and promote/i })).toBeNull();
  });

  it.each([
    ["paused", { status: "paused" }, /paused/i],
    ["sold", { status: "sold" }, /marked sold/i],
    ["taken down", { admin_removed: true }, /moderators/i],
  ])("a %s product cannot be promoted", async (_n, extra, text) => {
    db.product = { p1: mine(extra) };
    renderAt();
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(screen.queryByRole("button", { name: /pay and promote/i })).toBeNull();
    expect(db.calls.some((c) => c.table === "marketplace_promotion_packages")).toBe(false);
  });

  it("a product already promoted says until when and does not sell a second overlapping promotion", async () => {
    db.live = { data: [{ id: "pr1", ends_at: "2027-01-05T10:00:00Z" }], error: null };
    renderAt();
    expect(
      await screen.findByText(/already promoted until january 5, 2027/i),
    ).toHaveAttribute("role", "status");
    expect(screen.getByRole("button", { name: /pay and promote/i })).toBeDisabled();
  });

  it("packages with no price in the seller's currency are not offered at ₦0, and a dollar seller sees dollars", async () => {
    db.product = { p1: mine({ currency: "GHS" }) };
    db.packages = {
      data: [pack(1), pack(2, { price_usd_minor: 0 }), pack(3, { price_usd_minor: null })],
      error: null,
    };
    renderAt();
    expect(await screen.findByText(/\$\s?6(\.00)?$/)).toBeInTheDocument();
    expect(screen.queryByText(/₦/)).toBeNull();
    expect(screen.queryByText("Boost 2")).toBeNull();
    expect(screen.queryByText("Boost 3")).toBeNull();
  });

  it("an expired session sends the seller to sign in and back, instead of 'Unauthorized'", async () => {
    db.session = null;
    renderAt();
    fireEvent.click(await screen.findByRole("button", { name: /pay and promote/i }));
    expect(await screen.findByTestId("where")).toHaveTextContent(
      "/login?next=%2Fmarketplace%2Fproducts%2Fp1%2Fpromote",
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("a refused checkout shows the reason and lets the seller try again; a non-https link is never followed", async () => {
    fetchSpy.mockResolvedValueOnce({
      ok: false,
      status: 409,
      json: async () => ({ error: "Only products that buyers can see can be promoted." }),
    });
    renderAt();
    fireEvent.click(await screen.findByRole("button", { name: /pay and promote/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/buyers can see/i);
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ authorization_url: "javascript:alert(1)" }),
    });
    fireEvent.click(screen.getByRole("button", { name: /pay and promote/i }));
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /pay and promote/i })).not.toBeDisabled(),
    );
    expect(assign).not.toHaveBeenCalled();
  });

  it("opening another product's page drops the last product's details", async () => {
    let release: (v: Res) => void = () => {};
    db.product.p2 = () => new Promise<Res>((r) => (release = r));
    renderAt();
    expect(await screen.findByText(/cement 50kg/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "other product" }));
    await waitFor(() => expect(screen.queryByText(/cement 50kg/i)).toBeNull());
    expect(screen.queryByText("₦5,000")).toBeNull();
    release(mine({ id: "p2", title: "Tiles" }));
    expect(await screen.findByText(/tiles/i)).toBeInTheDocument();
  });

  it("breadcrumbs, placements, day counts and the search title go through translation and point at My Products", async () => {
    lang.dictionary = {
      "My Products": "Mes produits",
      "Marketplace grid": "Grille de la marketplace",
      days: "jours",
      "Promote a product, FRELUX Marketplace": "Promouvoir un produit, FRELUX Marketplace",
    };
    renderAt();
    expect(await screen.findByText("Grille de la marketplace")).toBeInTheDocument();
    expect(screen.getByText("7 jours")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mes produits" })).toHaveAttribute(
      "href",
      "/marketplace/products/my",
    );
    expect(seo.calls[seo.calls.length - 1].title).toBe(
      "Promouvoir un produit, FRELUX Marketplace",
    );
    expect(seo.calls[seo.calls.length - 1].noIndex).toBe(true);
  });
});
