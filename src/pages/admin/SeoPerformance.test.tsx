import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SeoPerformance, {
  SEO_AUTO_REFRESH_MS,
} from "@/pages/admin/SeoPerformance";
import { useAuth } from "@/lib/auth";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("@/config/seo-tracker.json", () => ({
  default: {
    note: "Listing updates manually verified on Google SERP.",
    entries: [
      {
        path: "/paint-calculator",
        pageType: "tool",
        oldTitle: "Paint Calculator",
        newTitle: "Paint Calculator Nigeria | Material & Cost Estimator",
        oldDescription: "Calculate paint needed.",
        newDescription:
          "Accurate paint and primer estimator with live Nigerian market prices.",
        status: "implemented",
        implementedAt: "2026-10-01",
      },
      {
        path: "/articles/stucco-finishing",
        pageType: "article",
        oldTitle: "Stucco",
        newTitle: "Complete Guide to Stucco Application in West Africa",
        oldDescription: "Stucco tips.",
        newDescription:
          "Detailed mixture ratios and curing methods for humid climates.",
        status: "implemented",
        implementedAt: "2026-10-15",
      },
    ],
  },
}));

const mockInvoke = vi.fn();
const mockGetSession = vi.fn();
vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: (...args: any[]) => mockGetSession(...args),
    },
    functions: {
      invoke: (...args: any[]) => mockInvoke(...args),
    },
  },
}));

describe("SeoPerformance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      data: { session: { access_token: "admin-session-token" } },
    });
    (useAuth as any).mockReturnValue({
      user: { id: "admin-1", email: "admin@frelux.test" },
      isAdmin: true,
      loading: false,
    });
  });

  it("renders access check loading indicator", () => {
    (useAuth as any).mockReturnValue({
      user: null,
      isAdmin: false,
      loading: true,
    });

    render(
      <MemoryRouter>
        <SeoPerformance />
      </MemoryRouter>,
    );

    expect(screen.getByText("Checking access…")).toBeInTheDocument();
  });

  it("blocks non-administrator users", () => {
    (useAuth as any).mockReturnValue({
      user: { id: "user-1", email: "visitor@frelux.test" },
      isAdmin: false,
      loading: false,
    });

    render(
      <MemoryRouter>
        <SeoPerformance />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: /Administrators\s+only/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Sign in with an administrator account to view search performance/i,
      ),
    ).toBeInTheDocument();
  });

  it("renders admin console header, idle state, and listing changes", async () => {
    render(
      <MemoryRouter>
        <SeoPerformance />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /SEO\s+performance/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          "Not read yet. This calls Google directly; nothing is cached or filled in.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Connect and read" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Listing changes (2 pages)")).toBeInTheDocument();
      expect(screen.getByText("/paint-calculator")).toBeInTheDocument();
      expect(
        screen.getByText("/articles/stucco-finishing"),
      ).toBeInTheDocument();
    });
  });

  it("connects and loads live Google Search Console data and query breakdown", async () => {
    mockInvoke.mockResolvedValueOnce({
      data: {
        connected: true,
        property: "sc-domain:freluxtools.com",
        startDate: "2026-10-01",
        endDate: "2026-10-28",
        totals: {
          clicks: 14200,
          impressions: 285000,
          ctr: 0.0498,
          position: 8.4,
        },
        rows: [
          {
            key: "paint calculator nigeria",
            clicks: 3400,
            impressions: 42000,
            ctr: 0.081,
            position: 3.2,
          },
        ],
      },
      error: null,
    });

    render(
      <MemoryRouter>
        <SeoPerformance />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Connect and read" }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Connect and read" }));

    await waitFor(() => {
      expect(mockInvoke).toHaveBeenCalledWith("seo-search-console", {
        body: { action: "performance", range: "24h", breakdown: "4h" },
      });
      expect(screen.getByText("285,000")).toBeInTheDocument();
      expect(screen.getByText("14,200")).toBeInTheDocument();
      expect(screen.getByText("4.98%")).toBeInTheDocument();
      expect(screen.getByText("8.4")).toBeInTheDocument();
      expect(screen.getByText("paint calculator nigeria")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Refresh" }),
      ).toBeInTheDocument();
    });
  });

  it("surfaces disconnected Google Search Console explanation and fallback baseline", async () => {
    mockInvoke.mockResolvedValueOnce({
      data: {
        connected: false,
        reason: "property_not_in_account",
        setup:
          "Configure domain DNS TXT verification in Google Search Console.",
      },
      error: null,
    });

    render(
      <MemoryRouter>
        <SeoPerformance />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Connect and read" }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Connect and read" }));

    await waitFor(() => {
      expect(
        screen.getByText("Search Console is not returning data"),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          /The connected Google account cannot see this property/i,
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Configure domain DNS TXT verification/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          /Baseline supplied by the owner for the previous 28 days/i,
        ),
      ).toBeInTheDocument();
    });
  });

  it("handles edge function network invocation error", async () => {
    mockInvoke.mockResolvedValueOnce({
      data: null,
      error: { message: "Edge Function timeout connecting to Google" },
    });

    render(
      <MemoryRouter>
        <SeoPerformance />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Connect and read" }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Connect and read" }));

    await waitFor(() => {
      expect(
        screen.getByText(
          /Google rejected the request \(Edge Function timeout connecting to Google\)/i,
        ),
      ).toBeInTheDocument();
    });
  });

  it("filters listing changes by page type category", async () => {
    render(
      <MemoryRouter>
        <SeoPerformance />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("/paint-calculator")).toBeInTheDocument();
      expect(
        screen.getByText("/articles/stucco-finishing"),
      ).toBeInTheDocument();
    });

    // Filter to "tool" only
    fireEvent.click(screen.getByRole("button", { name: "tool" }));

    expect(screen.getByText("/paint-calculator")).toBeInTheDocument();
    expect(
      screen.queryByText("/articles/stucco-finishing"),
    ).not.toBeInTheDocument();

    // Filter to "colour" (which has no matches)
    fireEvent.click(screen.getByRole("button", { name: "colour" }));
    expect(
      screen.getByText("No changes recorded for this filter."),
    ).toBeInTheDocument();

    // Reset to "All"
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(screen.getByText("/paint-calculator")).toBeInTheDocument();
    expect(screen.getByText("/articles/stucco-finishing")).toBeInTheDocument();
  });

  it("falls back directly to Supabase Edge Function when the Worker reports no_credential", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "public-anon-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          connected: true,
          property: "sc-domain:freluxtools.com",
          startDate: "2026-12-01",
          endDate: "2026-12-28",
          totals: {
            clicks: 18,
            impressions: 4200,
            ctr: 18 / 4200,
            position: 21.4,
          },
          rows: [
            {
              key: "concrete calculator",
              clicks: 6,
              impressions: 800,
              ctr: 0.0075,
              position: 14.2,
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    mockInvoke.mockResolvedValueOnce({
      data: {
        connected: false,
        reason: "no_credential",
        setup: "Set GOOGLE_SERVICE_ACCOUNT_JSON ... then redeploy the Worker.",
      },
      error: null,
    });

    try {
      render(
        <MemoryRouter>
          <SeoPerformance />
        </MemoryRouter>,
      );
      fireEvent.click(screen.getByRole("button", { name: "Connect and read" }));
      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith(
          "https://example.supabase.co/functions/v1/seo-search-console",
          expect.objectContaining({
            method: "POST",
            headers: expect.objectContaining({
              Authorization: "Bearer admin-session-token",
              apikey: "public-anon-key",
            }),
          }),
        );
        expect(screen.getByText("4,200")).toBeInTheDocument();
        expect(screen.getByText("concrete calculator")).toBeInTheDocument();
      });
    } finally {
      fetchSpy.mockRestore();
      vi.unstubAllEnvs();
    }
  });

  it("shows safe diagnostic fields when Search Console returns auth_error or visible_properties", async () => {
    mockInvoke.mockResolvedValueOnce({
      data: {
        connected: false,
        reason: "property_not_in_account",
        auth_error: "invalid_grant",
        visible_properties: ["sc-domain:freluxtools.com"],
        setup: "Verify property access.",
      },
      error: null,
    });
    render(
      <MemoryRouter>
        <SeoPerformance />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Connect and read" }));
    await waitFor(() => {
      expect(
        screen.getByText(/Authentication detail: invalid_grant/),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Visible properties: sc-domain:freluxtools.com/),
      ).toBeInTheDocument();
    });
  });
  describe("periods and breakdowns, like Search Console", () => {
    const bucket = (
      start: string,
      label: string,
      impressions: number,
      clicks: number,
    ) => ({
      key: start,
      start,
      label,
      impressions,
      clicks,
      ctr: clicks / impressions,
      position: 9.5,
    });
    const reply = (over: Record<string, unknown> = {}) => ({
      data: {
        connected: true,
        property: "https://freluxtools.com/",
        range: "24h",
        breakdown: "4h",
        timezone: "America/Los_Angeles",
        startDate: "2026-12-30",
        endDate: "2026-12-31",
        fetchedAt: "2026-12-31T14:05:00Z",
        totals: { clicks: 7, impressions: 640, ctr: 7 / 640, position: 11.2 },
        trend: [
          bucket("2026-12-30T08:00", "2026-12-30 08:00–12:00", 400, 5),
          bucket("2026-12-31T04:00", "2026-12-31 04:00–08:00", 240, 2),
        ],
        rows: [
          {
            key: "block calculator",
            clicks: 3,
            impressions: 90,
            ctr: 0.033,
            position: 4,
          },
        ],
        incompleteFrom: "2026-12-31T03:00:00-08:00",
        ...over,
      },
      error: null,
    });
    const view = () =>
      render(
        <MemoryRouter>
          <SeoPerformance />
        </MemoryRouter>,
      );

    it("first read is the last 24 hours in 4-hour blocks, newest block first", async () => {
      mockInvoke.mockResolvedValueOnce(reply());
      view();
      fireEvent.click(screen.getByRole("button", { name: "Connect and read" }));
      const table = await screen.findByRole("table", {
        name: "Performance over time",
      });
      const rows = table.querySelectorAll("tbody tr");
      expect(rows).toHaveLength(2);
      expect(rows[0]).toHaveTextContent("2026-12-31 04:00–08:00");
      expect(rows[0]).toHaveTextContent("240");
      expect(rows[1]).toHaveTextContent("2026-12-30 08:00–12:00");
      expect(screen.getByText("640")).toBeInTheDocument();
      expect(
        screen.getByText(/Pacific Time, as Search Console reports it/),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          /still processing data from 2026-12-31T03:00:00-08:00/,
        ),
      ).toBeInTheDocument();
      expect(screen.getByTestId("gsc-read-at")).toHaveTextContent(
        /every 4 hours/,
      );
      expect(screen.getByRole("button", { name: "24 hours" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      expect(
        screen.getByRole("button", { name: "Every 4 hours" }),
      ).toHaveAttribute("aria-pressed", "true");
    });

    it("switching to Daily and then 7 days reads Google again for each", async () => {
      mockInvoke.mockResolvedValue(reply());
      view();
      fireEvent.click(screen.getByRole("button", { name: "Connect and read" }));
      await screen.findByRole("table", { name: "Performance over time" });

      fireEvent.click(screen.getByRole("button", { name: "Daily" }));
      await waitFor(() =>
        expect(mockInvoke).toHaveBeenLastCalledWith("seo-search-console", {
          body: { action: "performance", range: "24h", breakdown: "daily" },
        }),
      );
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "7 days" })).toBeEnabled(),
      );
      fireEvent.click(screen.getByRole("button", { name: "7 days" }));
      await waitFor(() =>
        expect(mockInvoke).toHaveBeenLastCalledWith("seo-search-console", {
          body: { action: "performance", range: "7d", breakdown: "daily" },
        }),
      );
      expect(mockInvoke).toHaveBeenCalledTimes(3);
    });

    it("28 days and 3 months are daily only: 4-hour blocks are turned off with the reason", async () => {
      mockInvoke.mockResolvedValue(
        reply({ range: "28d", breakdown: "daily", trend: [] }),
      );
      view();
      fireEvent.click(screen.getByRole("button", { name: "Connect and read" }));
      await screen.findByRole("table", { name: "Performance over time" });

      fireEvent.click(screen.getByRole("button", { name: "28 days" }));
      await waitFor(() =>
        expect(mockInvoke).toHaveBeenLastCalledWith("seo-search-console", {
          body: { action: "performance", range: "28d", breakdown: "daily" },
        }),
      );
      expect(
        screen.getByRole("button", { name: "Every 4 hours" }),
      ).toBeDisabled();
      expect(screen.getByRole("button", { name: "Daily" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      expect(
        screen.getAllByText(/hourly data for about 10 days/).length,
      ).toBeGreaterThan(0);
      expect(
        await screen.findByText("Google has no data for this period yet."),
      ).toBeInTheDocument();
      // One read for the click and one for the period change, no duplicate.
      expect(mockInvoke).toHaveBeenCalledTimes(2);
    });

    it("reads again by itself every 4 hours while the page is open, and stops when closed", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        mockInvoke.mockResolvedValue(reply());
        const { unmount } = view();
        fireEvent.click(
          screen.getByRole("button", { name: "Connect and read" }),
        );
        await screen.findByRole("table", { name: "Performance over time" });
        expect(mockInvoke).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(SEO_AUTO_REFRESH_MS - 60_000);
        expect(mockInvoke).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(60_000);
        await waitFor(() => expect(mockInvoke).toHaveBeenCalledTimes(2));
        expect(mockInvoke).toHaveBeenLastCalledWith("seo-search-console", {
          body: { action: "performance", range: "24h", breakdown: "4h" },
        });

        unmount();
        await vi.advanceTimersByTimeAsync(SEO_AUTO_REFRESH_MS * 2);
        expect(mockInvoke).toHaveBeenCalledTimes(2);
      } finally {
        vi.useRealTimers();
      }
    });

    it("does not read on its own when Search Console is not connected", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        mockInvoke.mockResolvedValue({
          data: { connected: false, reason: "property_not_in_account" },
          error: null,
        });
        view();
        fireEvent.click(
          screen.getByRole("button", { name: "Connect and read" }),
        );
        await screen.findByText("Search Console is not returning data");
        await vi.advanceTimersByTimeAsync(SEO_AUTO_REFRESH_MS * 2);
        expect(mockInvoke).toHaveBeenCalledTimes(1);
      } finally {
        vi.useRealTimers();
      }
    });
  });
});
