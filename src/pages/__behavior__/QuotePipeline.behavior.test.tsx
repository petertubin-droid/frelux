import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { DbClientEstimate } from "@/types/database";

// Site-wide batch: the Quotes pipeline as a contractor uses it. Auth and the
// quote read are mocked; the page and every @/lib/estimates rule are real.

const auth = vi.hoisted(() => ({
  current: { user: null as null | { id: string }, loading: false },
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth.current }));
const fetchQuotes = vi.hoisted(() => vi.fn());
vi.mock("@/lib/project-intelligence", () => ({
  fetchMyClientEstimates: fetchQuotes,
}));
vi.mock("@/components/seo/FaqSpotlight", () => ({ default: () => null }));

import QuotePipeline from "@/pages/QuotePipeline";

const NOW = new Date("2026-12-21T12:00:00Z");
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

function quote(over: Partial<DbClientEstimate>): DbClientEstimate {
  return {
    id: "q",
    project_id: "p1",
    user_id: "u1",
    estimate_number: "EST-0",
    title: "Quote",
    description: null,
    materials_cost: 0,
    labour_cost: 0,
    transport_cost: 0,
    misc_cost: 0,
    markup_percentage: 0,
    markup_amount: 0,
    grand_total: 0,
    currency: "NGN",
    materials_summary: [],
    validity_days: 30,
    notes: null,
    terms_conditions: null,
    client_name: null,
    client_email: null,
    client_phone: null,
    status: "draft",
    share_token: null,
    shared_at: null,
    viewed_at: null,
    approved_at: null,
    changes_requested_at: null,
    client_feedback: null,
    price_snapshot: {},
    created_at: daysAgo(1),
    updated_at: daysAgo(1),
    ...over,
  };
}

// Hand-built book: two open NGN quotes (1,000,000 sent 5 days ago untouched;
// 250,000.50 viewed yesterday), one USD open (2,000 sent 4 days ago), one NGN
// approved (3,000,000), one changes requested, one draft.
const BOOK = [
  quote({ id: "a", estimate_number: "EST-001", title: "Bungalow shell", client_name: "Ada Obi", status: "sent", grand_total: 1_000_000, share_token: "tokA", shared_at: daysAgo(5), created_at: daysAgo(6) }),
  quote({ id: "b", estimate_number: "EST-002", title: "Fence wall", client_name: "Bayo", status: "viewed", grand_total: 250_000.5, share_token: "tokB", shared_at: daysAgo(10), viewed_at: daysAgo(1), created_at: daysAgo(10) }),
  quote({ id: "c", estimate_number: "EST-003", title: "Roof repair", client_name: "Chen", status: "sent", grand_total: 2_000, currency: "usd", share_token: "tokC", shared_at: daysAgo(4), created_at: daysAgo(4) }),
  quote({ id: "d", estimate_number: "EST-004", title: "Duplex", client_name: "Dami", status: "approved", grand_total: 3_000_000, share_token: "tokD", shared_at: daysAgo(20), created_at: daysAgo(20) }),
  quote({ id: "e", estimate_number: "EST-005", title: "Kitchen", client_name: "Efe", status: "changes_requested", grand_total: 400_000, share_token: "tokE", shared_at: daysAgo(8), created_at: daysAgo(8) }),
  quote({ id: "f", estimate_number: "EST-006", title: "Garage", status: "draft", grand_total: 90_000 }),
];

function renderPage() {
  return render(
    <MemoryRouter>
      <QuotePipeline />
    </MemoryRouter>,
  );
}
const card = (label: string) =>
  screen.getByText(label, { selector: "span" }).closest("div.rounded-xl") as HTMLElement;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  auth.current = { user: { id: "u1" }, loading: false };
  fetchQuotes.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("Quote pipeline behaviour", () => {
  it("signed out: asks to sign in instead of spinning forever, and reads nothing", () => {
    auth.current = { user: null, loading: false };
    renderPage();
    expect(screen.getByText("Sign in to see your quotes")).toBeInTheDocument();
    expect(screen.queryByText("Loading your quotes")).toBeNull();
    expect(screen.getByRole("link", { name: /sign in/i })).toHaveAttribute("href", "/login?redirect=/quotes");
    expect(fetchQuotes).not.toHaveBeenCalled();
  });

  it("while auth is still resolving it shows loading, not the sign-in prompt", () => {
    auth.current = { user: null, loading: true };
    renderPage();
    expect(screen.getByText("Loading your quotes")).toBeInTheDocument();
    expect(screen.queryByText("Sign in to see your quotes")).toBeNull();
  });

  it("no quotes yet points the contractor at their projects", async () => {
    fetchQuotes.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText("No quotes yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open your projects/i })).toHaveAttribute("href", "/project-workspace");
  });

  it("summary keeps currencies apart and counts answers by hand", async () => {
    fetchQuotes.mockResolvedValue(BOOK);
    renderPage();
    await screen.findByText("EST-001");
    const open = card("Open");
    // NGN open = 1,000,000 + 250,000.50; USD open = 2,000 — never added together.
    expect(open.textContent).toMatch(/1,250,000\.50/);
    expect(open.textContent).toMatch(/2,000\.00/);
    expect(open.textContent).toContain("3 quotes with a client");
    expect(card("Accepted").textContent).toMatch(/3,000,000/);
    expect(card("Accepted").textContent).toContain("1 approved");
    // 1 approved of 2 answered (approved + changes requested) = 50%.
    expect(card("Acceptance rate").textContent).toContain("50%");
    expect(card("Acceptance rate").textContent).toContain("1 of 2 answered");
    // EST-001 untouched 5 days and EST-003 4 days need chasing; EST-002 was viewed yesterday.
    expect(card("Needs chasing").textContent).toContain("2");
  });

  it("rows show worth-a-call only on quiet open quotes, and Edit only where editing is allowed", async () => {
    fetchQuotes.mockResolvedValue(BOOK);
    renderPage();
    const row = (n: string) => screen.getByText(n).closest("li") as HTMLElement;
    await screen.findByText("EST-001");
    expect(within(row("EST-001")).getByText("Worth a call")).toBeInTheDocument();
    expect(within(row("EST-003")).getByText("Worth a call")).toBeInTheDocument();
    expect(within(row("EST-002")).queryByText("Worth a call")).toBeNull();
    expect(within(row("EST-004")).queryByText("Worth a call")).toBeNull();
    expect(within(row("EST-004")).queryByRole("link", { name: /edit quote/i })).toBeNull();
    expect(within(row("EST-006")).getByRole("link", { name: "Edit quote EST-006" })).toHaveAttribute("href", "/project-workspace/p1/client-estimate/f/edit");
    expect(within(row("EST-001")).getByRole("link", { name: "Open quote" })).toHaveAttribute("href", "/estimate/tokA");
    expect(within(row("EST-006")).queryByRole("link", { name: "Open quote" })).toBeNull();
    expect(within(row("EST-006")).getByText(/No client named/)).toBeInTheDocument();
  });

  it("filters by stage and searches number, title and client", async () => {
    fetchQuotes.mockResolvedValue(BOOK);
    renderPage();
    await screen.findByText("EST-001");
    const group = screen.getByRole("group", { name: /filter quotes/i });
    const openBtn = within(group).getByRole("button", { name: /^Open/ });
    expect(openBtn.textContent).toContain("3");
    fireEvent.click(openBtn);
    expect(openBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByText("EST-004")).toBeNull();

    fireEvent.click(within(group).getByRole("button", { name: /^All/ }));
    const search = screen.getByRole("searchbox", { name: /search quotes/i });
    fireEvent.change(search, { target: { value: "  ada " } });
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    fireEvent.change(search, { target: { value: "est-005" } });
    expect(screen.getByText("Kitchen")).toBeInTheDocument();
    fireEvent.change(search, { target: { value: "roof" } });
    expect(screen.getByText("EST-003")).toBeInTheDocument();

    fireEvent.click(within(group).getByRole("button", { name: /^Approved/ }));
    expect(screen.getByText("No quotes match this filter.")).toBeInTheDocument();
  });

  it("a failed read is named with Try again, and Try again recovers", async () => {
    fetchQuotes.mockRejectedValueOnce(new Error("network down")).mockResolvedValueOnce(BOOK);
    renderPage();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent?.length).toBeGreaterThan(0);
    fireEvent.click(within(alert).getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("EST-001")).toBeInTheDocument();
    expect(fetchQuotes).toHaveBeenCalledTimes(2);
  });

  it("signing out while on the page clears the previous account's quotes", async () => {
    fetchQuotes.mockResolvedValue(BOOK);
    const view = renderPage();
    await screen.findByText("EST-001");
    auth.current = { user: null, loading: false };
    view.rerender(
      <MemoryRouter>
        <QuotePipeline />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.queryByText("EST-001")).toBeNull());
    expect(screen.getByText("Sign in to see your quotes")).toBeInTheDocument();
  });
});
