import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

/**
 * Site-wide batch S17: a job listing on the marketplace (`/marketplace/:id`),
 * where pros bid and the client accepts or declines.
 *
 * The page, `formatByCode` and the i18n layer are real. The listing/bid reads
 * and writes, auth, the pro-profile lookup, SEO (recorded) and ad slots stand in.
 */

const m = vi.hoisted(() => ({
  fetchListing: vi.fn(),
  fetchBidsForListing: vi.fn(),
  createBid: vi.fn(),
  updateBidStatus: vi.fn(),
  incrementListingView: vi.fn(),
  auth: { user: null as null | { id: string }, profile: null as unknown },
  pro: { data: { id: "pro-9" } as unknown, error: null as unknown },
  seo: [] as Record<string, unknown>[],
}));

vi.mock("@/lib/marketplace", () => ({
  fetchListing: (...a: unknown[]) => m.fetchListing(...a),
  fetchBidsForListing: (...a: unknown[]) => m.fetchBidsForListing(...a),
  createBid: (...a: unknown[]) => m.createBid(...a),
  updateBidStatus: (...a: unknown[]) => m.updateBidStatus(...a),
  incrementListingView: (...a: unknown[]) => m.incrementListingView(...a),
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => m.auth }));
vi.mock("@/lib/supabase", () => {
  const b: Record<string, unknown> = {};
  b.select = () => b;
  b.eq = () => b;
  b.maybeSingle = () => Promise.resolve(m.pro);
  return { supabase: { from: () => b }, isSupabaseConfigured: true };
});
vi.mock("@/lib/seo", () => ({
  useSeo: (o: Record<string, unknown>) => {
    m.seo.push(o);
  },
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));

function listing(extra: Record<string, unknown> = {}) {
  return {
    id: "job-1",
    user_id: "client-1",
    title: "Paint a 3-bedroom bungalow",
    description: "Interior walls, two coats.",
    project_type: "painting",
    scope_summary: {},
    budget_min: 250000,
    budget_max: 400000,
    currency: "NGN",
    location_state: "Lagos",
    location_city: "Ikeja",
    location_country: "NG",
    status: "open",
    urgency: "standard",
    is_active: true,
    admin_removed: false,
    seo_indexable: true,
    seo_title: null,
    seo_description: null,
    view_count: 12,
    bid_count: 2,
    created_at: "2026-12-20T10:00:00Z",
    client: { full_name: "Ada Obi", avatar_url: "", marketplace_id: "" },
    ...extra,
  };
}

function bid(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    listing_id: "job-1",
    pro_profile_id: `pro-${id}`,
    proposed_price: 300000,
    proposed_timeline_days: 3,
    cover_message: "Two painters, start Monday.",
    status: "pending",
    created_at: "2026-12-20T12:00:00Z",
    pro_profile: {
      id: `pro-${id}`,
      display_name: `Pro ${id}`,
      business_name: `Brush Works ${id}`,
      slug: `brush-${id}`,
      profile_image_url: null,
      verification_status: "verified",
      rating_avg: 4.5,
      rating_count: 6,
      project_count: 9,
    },
    ...extra,
  };
}

async function renderAt(path = "/marketplace/job-1") {
  const Page = (await import("@/pages/marketplace/ListingDetail")).default;
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/marketplace/:id" element={<Page />} />
        <Route path="/marketplace" element={<p>marketplace home</p>} />
        <Route path="/pro-connect/register" element={<p>register page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const lastSeo = () => m.seo[m.seo.length - 1];

beforeEach(() => {
  vi.clearAllMocks();
  m.seo.length = 0;
  m.auth = { user: null, profile: null };
  m.pro = { data: { id: "pro-9" }, error: null };
  m.fetchListing.mockResolvedValue(listing());
  m.fetchBidsForListing.mockResolvedValue([
    bid("a"),
    bid("b", { proposed_price: 280000, proposed_timeline_days: 1 }),
  ]);
  m.incrementListingView.mockResolvedValue(undefined);
});

describe("ListingDetail (job listing) behaviour", () => {
  it("shows the job in its currency, counts the view once and sends signed-out visitors back here after sign-in", async () => {
    await renderAt();
    await screen.findByRole("heading", { name: "Paint a 3-bedroom bungalow", level: 1 });
    expect(screen.getByText("₦250,000 – ₦400,000")).toBeInTheDocument();
    expect(screen.getByText("Ikeja, Lagos")).toBeInTheDocument();
    expect(screen.getByText("₦300,000")).toBeInTheDocument();
    expect(screen.getByText("₦280,000")).toBeInTheDocument();
    expect(screen.getByText(/^\s*3 days$/)).toBeInTheDocument();
    expect(screen.getByText(/^\s*1 day$/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in to bid" })).toHaveAttribute(
      "href",
      "/login?redirect=%2Fmarketplace%2Fjob-1",
    );
    // Previously the view flag re-created `load`, so the job was read twice.
    await new Promise((r) => setTimeout(r, 20));
    expect(m.fetchListing).toHaveBeenCalledTimes(1);
    expect(m.incrementListingView).toHaveBeenCalledTimes(1);
    expect(lastSeo().noIndex).toBe(false);
    const ld = lastSeo().structuredData as { jobLocation: { address: Record<string, string> } };
    expect(ld.jobLocation.address.addressCountry).toBe("NG");
  });

  it("uses the listing's own country, shows a city with no state, and keeps closed or hidden jobs out of search", async () => {
    m.fetchListing.mockResolvedValue(
      listing({ currency: "GHS", location_country: "GH", location_state: null, location_city: "Accra", budget_min: 5000, budget_max: null }),
    );
    m.fetchBidsForListing.mockResolvedValue([]);
    const { unmount } = await renderAt();
    await screen.findByText("Accra");
    expect(screen.getByText(/From GH₵\s?5,000/)).toBeInTheDocument();
    const ld = lastSeo().structuredData as { jobLocation: { address: Record<string, string> } };
    expect(ld.jobLocation.address.addressCountry).toBe("GH");
    unmount();

    m.fetchListing.mockResolvedValue(listing({ status: "awarded" }));
    const r2 = await renderAt();
    await screen.findByRole("heading", { level: 1, name: /Paint a 3-bedroom/ });
    expect(lastSeo().structuredData).toBeUndefined();
    expect(screen.queryByRole("link", { name: "Sign in to bid" })).toBeNull();
    r2.unmount();

    m.fetchListing.mockResolvedValue(listing({ seo_indexable: false }));
    await renderAt();
    await screen.findByRole("heading", { level: 1, name: /Paint a 3-bedroom/ });
    expect(lastSeo().noIndex).toBe(true);
  });

  it("says a missing job is gone and a failed read failed, with Try again, instead of bouncing to the marketplace", async () => {
    m.fetchListing.mockRejectedValueOnce({ code: "PGRST116", message: "0 rows" });
    const { unmount } = await renderAt();
    await screen.findByRole("heading", { name: "This job is no longer available" });
    expect(screen.queryByText("marketplace home")).toBeNull();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(lastSeo().noIndex).toBe(true);
    unmount();

    m.fetchListing.mockRejectedValueOnce(new Error("network down"));
    await renderAt();
    await screen.findByRole("heading", { name: "We could not load this job" });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByRole("heading", { level: 1, name: /Paint a 3-bedroom/ });
  });

  it("shows the job when only the bids fail to load, and Try again brings the bids back", async () => {
    m.fetchBidsForListing.mockRejectedValueOnce(new Error("timeout"));
    await renderAt();
    await screen.findByText("We could not load the bids for this job.");
    expect(screen.queryByText(/No bids yet/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("₦300,000");
    expect(m.incrementListingView).toHaveBeenCalledTimes(1);
  });

  it("refuses a negative price or a part-day timeline and sends a valid, trimmed bid once", async () => {
    m.auth = { user: { id: "pro-user" }, profile: { id: "pro-user" } };
    let finish: (v: unknown) => void = () => {};
    m.createBid.mockImplementation(() => new Promise((r) => (finish = r)));
    await renderAt();
    fireEvent.click(await screen.findByRole("button", { name: /Place a Bid/ }));
    const price = screen.getByLabelText(/Your Price \(₦\)/);
    const days = screen.getByLabelText(/Timeline \(days\)/);
    const msg = screen.getByLabelText(/Cover Message/);
    const submit = screen.getByRole("button", { name: /Submit Bid/ });

    fireEvent.change(price, { target: { value: "300000" } });
    fireEvent.change(msg, { target: { value: "   " } });
    expect(submit).toBeDisabled();

    fireEvent.change(msg, { target: { value: "  Two painters, start Monday.  " } });
    fireEvent.change(price, { target: { value: "-5" } });
    fireEvent.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a price above 0.");

    fireEvent.change(price, { target: { value: "300000" } });
    fireEvent.change(days, { target: { value: "2.5" } });
    fireEvent.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent("whole number of days");
    expect(m.createBid).not.toHaveBeenCalled();

    fireEvent.change(days, { target: { value: "7" } });
    fireEvent.click(submit);
    fireEvent.click(submit);
    await waitFor(() => expect(m.createBid).toHaveBeenCalledTimes(1));
    expect(m.createBid).toHaveBeenCalledWith({
      listing_id: "job-1",
      pro_profile_id: "pro-9",
      proposed_price: 300000,
      proposed_timeline_days: 7,
      cover_message: "Two painters, start Monday.",
    });
    finish({ id: "new" });
    await screen.findByText("Your bid has been sent to the client.");
    expect(screen.queryByLabelText(/Cover Message/)).toBeNull();
  });

  it("explains a second bid on the same job and keeps what the pro typed", async () => {
    m.auth = { user: { id: "pro-user" }, profile: { id: "pro-user" } };
    m.createBid.mockRejectedValue({ code: "23505", message: "duplicate key value violates unique constraint" });
    await renderAt();
    fireEvent.click(await screen.findByRole("button", { name: /Place a Bid/ }));
    fireEvent.change(screen.getByLabelText(/Your Price/), { target: { value: "310000" } });
    fireEvent.change(screen.getByLabelText(/Cover Message/), { target: { value: "Ready this week." } });
    fireEvent.click(screen.getByRole("button", { name: /Submit Bid/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("You have already placed a bid on this job.");
    expect(screen.getByLabelText(/Cover Message/)).toHaveValue("Ready this week.");
  });

  it("sends a signed-in user without a pro profile to registration, but a failed lookup is named", async () => {
    m.auth = { user: { id: "u" }, profile: { id: "u" } };
    m.pro = { data: null, error: { message: "boom" } };
    const { unmount } = await renderAt();
    fireEvent.click(await screen.findByRole("button", { name: /Place a Bid/ }));
    fireEvent.change(screen.getByLabelText(/Your Price/), { target: { value: "1000" } });
    fireEvent.change(screen.getByLabelText(/Cover Message/), { target: { value: "Hello" } });
    fireEvent.click(screen.getByRole("button", { name: /Submit Bid/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("could not check your pro profile");
    unmount();

    m.pro = { data: null, error: null };
    await renderAt();
    fireEvent.click(await screen.findByRole("button", { name: /Place a Bid/ }));
    fireEvent.change(screen.getByLabelText(/Your Price/), { target: { value: "1000" } });
    fireEvent.change(screen.getByLabelText(/Cover Message/), { target: { value: "Hello" } });
    fireEvent.click(screen.getByRole("button", { name: /Submit Bid/ }));
    await screen.findByText("register page");
    expect(m.createBid).not.toHaveBeenCalled();
  });

  it("asks the client to confirm before accepting, then shows the job as awarded", async () => {
    m.auth = { user: { id: "client-1" }, profile: { id: "client-1" } };
    m.updateBidStatus.mockResolvedValue({});
    await renderAt();
    expect(screen.queryByRole("button", { name: /Place a Bid/ })).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Accept bid from Brush Works b" }));
    expect(m.updateBidStatus).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Keep reviewing" }));
    expect(screen.queryByRole("button", { name: /Confirm accept/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Accept bid from Brush Works b" }));
    m.fetchListing.mockResolvedValue(listing({ status: "awarded" }));
    m.fetchBidsForListing.mockResolvedValue([
      bid("a", { status: "rejected" }),
      bid("b", { status: "accepted", proposed_price: 280000 }),
    ]);
    const confirm = screen.getByRole("button", { name: /Confirm accept/ });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await screen.findByText(/Bid accepted\. An order has been created/);
    expect(m.updateBidStatus).toHaveBeenCalledTimes(1);
    expect(m.updateBidStatus).toHaveBeenCalledWith("b", "accepted");
    expect(screen.queryByRole("button", { name: /^Accept bid/ })).toBeNull();
    expect(screen.getByText("Accepted")).toBeInTheDocument();
  });

  it("tells the client when accepting or declining fails (the error used to sit inside a form they never see)", async () => {
    m.auth = { user: { id: "client-1" }, profile: { id: "client-1" } };
    m.updateBidStatus.mockRejectedValue(new Error("rls"));
    await renderAt();
    fireEvent.click(await screen.findByRole("button", { name: "Decline bid from Brush Works a" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not decline the bid.");
    expect(m.updateBidStatus).toHaveBeenCalledWith("a", "rejected", "Declined by client");

    fireEvent.click(screen.getByRole("button", { name: "Accept bid from Brush Works a" }));
    fireEvent.click(screen.getByRole("button", { name: /Confirm accept/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not accept the bid.");
    expect(screen.getAllByText(/^\s*Pending/)).toHaveLength(2);
  });

  it("recognises a pro who has already bid and counts the bids it shows", async () => {
    m.auth = { user: { id: "pro-user" }, profile: { id: "pro-user" } };
    m.pro = { data: { id: "pro-a" }, error: null };
    m.fetchListing.mockResolvedValue(listing({ bid_count: 5 }));
    await renderAt();
    expect(await screen.findByText(/You have already bid on this job\./)).toHaveTextContent(
      "You have already bid on this job. ₦300,000 · Pending",
    );
    expect(screen.queryByRole("button", { name: /Place a Bid/ })).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "Bids (2)" })).toBeInTheDocument();
  });

  it("shows its messages in the visitor's language (French)", async () => {
    localStorage.setItem("frelux_lang", "fr");
    try {
      const { LanguageProvider } = await import("@/lib/i18n");
      const Page = (await import("@/pages/marketplace/ListingDetail")).default;
      m.fetchListing.mockRejectedValueOnce({ code: "PGRST116" });
      render(
        <LanguageProvider>
          <MemoryRouter initialEntries={["/marketplace/job-1"]}>
            <Routes>
              <Route path="/marketplace/:id" element={<Page />} />
            </Routes>
          </MemoryRouter>
        </LanguageProvider>,
      );
      const fr = (await import("@/lib/i18n/locales/fr.json")).default as Record<string, string>;
      expect(
        await screen.findByRole("heading", { name: fr["This job is no longer available"] }),
      ).toBeInTheDocument();
      expect(fr["This job is no longer available"]).not.toBe("This job is no longer available");
    } finally {
      localStorage.removeItem("frelux_lang");
    }
  });
});
