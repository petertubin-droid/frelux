/**
 * Behavioural tests for the Dashboard (/dashboard): a person signs in, picks
 * up their latest calculation, scans their construction workspaces, colours,
 * sealed documents and Bitcoin invoices, and returns from a crypto checkout.
 * The data layer, payments and toasts are mocked; each test checks what the
 * person sees, what is called and where links send them.
 */
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

const refreshProfile = vi.fn(async () => {});
const auth: {
  user: { id: string } | null;
  refreshProfile: typeof refreshProfile;
} = {
  user: { id: "u1" },
  refreshProfile,
};
const toast = vi.fn();
const q = {
  fetchUserProjects: vi.fn(),
  fetchFavoriteColors: vi.fn(),
  fetchRecentlyViewedColors: vi.fn(),
};
const contractorQuery = vi.fn();
const fetchUserCryptoInvoices = vi.fn();
const fetchUserVerifiedDocuments = vi.fn();
const verifyNowPaymentsInvoice = vi.fn();

vi.mock("@/lib/auth", () => ({ useAuth: () => auth }));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ toast }) }));
vi.mock("@/lib/seo", () => ({ useSeo: vi.fn() }));
vi.mock("@/lib/queries", () => ({
  fetchUserProjects: (...a: unknown[]) => q.fetchUserProjects(...a),
  fetchFavoriteColors: (...a: unknown[]) => q.fetchFavoriteColors(...a),
  fetchRecentlyViewedColors: (...a: unknown[]) =>
    q.fetchRecentlyViewedColors(...a),
}));
vi.mock("@/lib/supabase", () => ({
  isSupabaseConfigured: false,
  supabase: {
    from: (table: string) => ({
      select: () => ({
        order: () => ({ limit: () => contractorQuery(table) }),
      }),
    }),
  },
}));
vi.mock("@/lib/payments/btcpay", () => ({
  fetchUserCryptoInvoices: (...a: unknown[]) => fetchUserCryptoInvoices(...a),
  formatBtc: (n: number) => n.toFixed(8),
}));
vi.mock("@/lib/blockchain/opentimestamps", () => ({
  fetchUserVerifiedDocuments: (...a: unknown[]) =>
    fetchUserVerifiedDocuments(...a),
}));
vi.mock("@/lib/payments/nowpayments", () => ({
  verifyNowPaymentsInvoice: (...a: unknown[]) => verifyNowPaymentsInvoice(...a),
}));

import Dashboard from "@/pages/Dashboard";

const calc = (id: string, name: string, project_type = "tile", extra = {}) => ({
  id,
  name,
  project_type,
  project_data: { area: 12 },
  description: "",
  updated_at: "2026-12-01T00:00:00Z",
  ...extra,
});
const colour = (id: string, name: string, hex: string) => ({
  id,
  name,
  slug: name.toLowerCase().replace(/\s+/g, "-"),
  hex_code: hex,
});
const workspace = (id: string, name: string, status: string, extra = {}) => ({
  id,
  name,
  status,
  progress_percentage: 40,
  total_project_cost: 2500000,
  currency_symbol: "₦",
  updated_at: "2026-12-01T00:00:00Z",
  ...extra,
});

function Where() {
  const l = useLocation();
  return (
    <div data-testid="where" data-state={JSON.stringify(l.state ?? null)}>
      {l.pathname + l.search}
    </div>
  );
}
function Search() {
  return <div data-testid="search">{useLocation().search}</div>;
}
function open(entry = "/dashboard") {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route
          path="/dashboard"
          element={
            <>
              <Dashboard />
              <Search />
            </>
          }
        />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}
const ready = () => screen.findByText("Project Workspace");

describe("Dashboard: what a person sees", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.user = { id: "u1" };
    q.fetchUserProjects.mockResolvedValue({ data: [], error: null });
    q.fetchFavoriteColors.mockResolvedValue({ data: [], error: null });
    q.fetchRecentlyViewedColors.mockResolvedValue({ data: [], error: null });
    contractorQuery.mockResolvedValue({ data: [], error: null });
    fetchUserCryptoInvoices.mockResolvedValue([]);
    fetchUserVerifiedDocuments.mockResolvedValue([]);
  });

  it("asks a guest to sign in and loads nothing", async () => {
    auth.user = null;
    open();
    expect(
      screen.getByText("Sign in to view your dashboard"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: /sign in/i }));
    expect(screen.getByTestId("where")).toHaveTextContent(
      "/login?redirect=/dashboard",
    );
    expect(q.fetchUserProjects).not.toHaveBeenCalled();
    expect(contractorQuery).not.toHaveBeenCalled();
  });

  it("shows an empty state for every section when nothing is saved", async () => {
    open();
    await ready();
    expect(
      screen.queryByText("Continue where you left off"),
    ).not.toBeInTheDocument();
    for (const text of [
      "No construction projects yet",
      "No saved calculations yet",
      "No favorites yet",
      "No recently viewed colors",
      "No blockchain-anchored documents yet",
      "No Bitcoin invoices yet",
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(fetchUserCryptoInvoices).toHaveBeenCalledWith("u1");
    expect(fetchUserVerifiedDocuments).toHaveBeenCalledWith("u1");
    expect(q.fetchRecentlyViewedColors).toHaveBeenCalledWith(8);
  });

  it("offers to continue the latest calculation and opens it with its saved data", async () => {
    q.fetchUserProjects.mockResolvedValue({
      data: [
        calc("p1", "Kitchen tiles", "tile", {
          description: "Floor and splashback",
        }),
        calc("p2", "Bedroom paint", "paint_calc"),
      ],
      error: null,
    });
    open();
    const resume = (
      await screen.findByText("Continue where you left off")
    ).closest("section")!;
    expect(within(resume).getByText("Kitchen tiles")).toBeInTheDocument();
    expect(
      within(resume).getByText("Floor and splashback"),
    ).toBeInTheDocument();
    fireEvent.click(
      within(resume).getByRole("link", { name: /open project/i }),
    );
    const where = screen.getByTestId("where");
    expect(where).toHaveTextContent("/tile-calculator");
    expect(JSON.parse(where.dataset.state!)).toEqual({
      projectData: { area: 12 },
      projectId: "p1",
      projectName: "Kitchen tiles",
    });
  });

  it("lists at most six recent calculations, each opening its own calculator", async () => {
    const types = [
      "screeding",
      "wall_finishing",
      "pop_ceiling",
      "tile_estimate",
      "cost_estimate",
      "mystery",
      "tile",
    ];
    q.fetchUserProjects.mockResolvedValue({
      data: types.map((t, i) => calc(`p${i}`, `Calc ${i}`, t)),
      error: null,
    });
    open();
    const section = (await screen.findByText(/Recent\s+Calculations/)).closest(
      "section",
    )!;
    const links = within(section)
      .getAllByRole("link")
      .filter((a) => /Calc \d/.test(a.textContent ?? ""));
    expect(links).toHaveLength(6);
    expect(within(section).queryByText("Calc 6")).not.toBeInTheDocument();
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "/screeding-calculator",
      "/wall-finish-estimator",
      "/pop-ceiling-calculator",
      "/tile-calculator?mode=cost",
      "/paint-calculator?mode=cost",
      "/paint-calculator",
    ]);
  });

  it("summarises construction workspaces by status and links to each one", async () => {
    contractorQuery.mockResolvedValue({
      data: [
        workspace("w1", "Lekki duplex", "in_progress"),
        workspace("w2", "Ikeja shop", "in_progress", {
          progress_percentage: 75,
        }),
        workspace("w3", "Abuja villa", "draft"),
        workspace("w4", "Yaba flat", "completed"),
        workspace("w5", "Ajah annex", "on_hold"),
      ],
      error: null,
    });
    open();
    await screen.findByText("Lekki duplex");
    expect(contractorQuery).toHaveBeenCalledWith("contractor_projects");
    const stats = screen
      .getAllByTestId("workspace-stat")
      .map((s) => s.textContent);
    expect(stats).toEqual(["2In progress", "1Planning", "1Completed"]);
    // Only the first four cards are shown.
    expect(screen.queryByText("Ajah annex")).not.toBeInTheDocument();
    const card = screen.getByText("Ikeja shop").closest("a")!;
    expect(card).toHaveTextContent(
      `₦${(2500000).toLocaleString()} · 75% complete`,
    );
    expect(card).toHaveTextContent("In Progress");
    fireEvent.click(card);
    expect(screen.getByTestId("where")).toHaveTextContent(
      "/project-workspace/w2",
    );
  });

  it("keeps the dashboard usable when the workspace query fails", async () => {
    contractorQuery.mockResolvedValue({
      data: null,
      error: { message: "denied" },
    });
    q.fetchUserProjects.mockResolvedValue({
      data: [calc("p1", "Kitchen tiles")],
      error: null,
    });
    open();
    expect(
      await screen.findByText("No construction projects yet"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Kitchen tiles").length).toBeGreaterThan(0);
  });

  it("shows favourite and recently viewed colours linking to their colour pages", async () => {
    q.fetchFavoriteColors.mockResolvedValue({
      data: [colour("c1", "Sea Mist", "#A1B2C3")],
      error: null,
    });
    q.fetchRecentlyViewedColors.mockResolvedValue({
      data: [colour("c2", "Night Sky", "#112233")],
      error: null,
    });
    open();
    const fav = (await screen.findByText("Sea Mist")).closest("a")!;
    expect(fav).toHaveTextContent("#A1B2C3");
    expect(fav).toHaveAttribute("href", "/colors/paint/sea-mist/");
    expect(screen.getByText("Night Sky").closest("a")).toHaveAttribute(
      "href",
      "/colors/paint/night-sky/",
    );
    expect(screen.queryByText("No favorites yet")).not.toBeInTheDocument();
  });

  it("lists sealed documents and Bitcoin invoices", async () => {
    fetchUserVerifiedDocuments.mockResolvedValue([
      {
        id: "d1",
        verification_id: "FRX-001",
        status: "Blockchain Verified",
        document_title: "Duplex BOQ",
        document_hash: "abcdef0123456789abcdef",
        created_at: "2026-12-01T00:00:00Z",
      },
    ]);
    fetchUserCryptoInvoices.mockResolvedValue([
      {
        id: "i1",
        invoice_id: "INV-9",
        plan_id: "pro",
        purpose: "subscription",
        amount_btc: 0.0012,
        status: "Confirmed",
        created_at: "2026-12-01T00:00:00Z",
      },
    ]);
    open();
    expect(await screen.findByText("Duplex BOQ")).toBeInTheDocument();
    expect(screen.getByText("FRX-001")).toBeInTheDocument();
    expect(screen.getByText("SHA: abcdef0123456789...")).toBeInTheDocument();
    const row = screen.getByText("INV-9").closest("tr")!;
    expect(row).toHaveTextContent("pro");
    expect(row).toHaveTextContent("₿ 0.00120000");
    expect(row).toHaveTextContent("Confirmed");
  });

  it("still shows the dashboard when a section fails to load", async () => {
    fetchUserVerifiedDocuments.mockRejectedValue(new Error("network down"));
    q.fetchUserProjects.mockResolvedValue({
      data: [calc("p1", "Kitchen tiles")],
      error: null,
    });
    open();
    expect(
      await screen.findByText("Continue where you left off"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No blockchain-anchored documents yet"),
    ).toBeInTheDocument();
  });
});

describe("Dashboard: returning from a crypto checkout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.user = { id: "u1" };
    q.fetchUserProjects.mockResolvedValue({ data: [], error: null });
    q.fetchFavoriteColors.mockResolvedValue({ data: [], error: null });
    q.fetchRecentlyViewedColors.mockResolvedValue({ data: [], error: null });
    contractorQuery.mockResolvedValue({ data: [], error: null });
    fetchUserCryptoInvoices.mockResolvedValue([]);
    fetchUserVerifiedDocuments.mockResolvedValue([]);
  });

  it("confirms a paid order, refreshes the account and tidies the address", async () => {
    verifyNowPaymentsInvoice.mockResolvedValue({
      status: "Confirmed",
      activated: true,
    });
    open("/dashboard?payment=nowpayments_success&orderId=ord-7&tab=x");
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Crypto payment confirmed!",
          type: "success",
        }),
      ),
    );
    expect(verifyNowPaymentsInvoice).toHaveBeenCalledWith("ord-7");
    expect(refreshProfile).toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByTestId("search")).toHaveTextContent("?tab=x"),
    );
  });

  it("uses the invoice id from the address when there is no order id", async () => {
    verifyNowPaymentsInvoice.mockResolvedValue({
      status: "Processing",
      activated: false,
    });
    open("/dashboard?nowpayments_invoice=inv-3");
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Crypto payment status: Processing",
          type: "info",
        }),
      ),
    );
    expect(verifyNowPaymentsInvoice).toHaveBeenCalledWith("inv-3");
    expect(refreshProfile).not.toHaveBeenCalled();
  });

  it("explains when the payment cannot be verified", async () => {
    verifyNowPaymentsInvoice.mockRejectedValue(new Error("Gateway timeout"));
    open("/dashboard?invoice_id=inv-4");
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Verification issue",
          message: "Gateway timeout",
          type: "error",
        }),
      ),
    );
  });

  it("does nothing without a payment reference", async () => {
    open("/dashboard?payment=nowpayments_success");
    await ready();
    expect(verifyNowPaymentsInvoice).not.toHaveBeenCalled();
  });
});
