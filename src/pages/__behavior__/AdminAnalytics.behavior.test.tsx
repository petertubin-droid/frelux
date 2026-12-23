/**
 * Admin Analytics (/admin/analytics): "How many people used the site in this
 * period, and what did they do?" Figures must belong to the period the admin
 * picked, a failed read must say so without hiding what did load, and a crashed
 * request must not leave the page loading for ever.
 */
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const s = vi.hoisted(() => ({
  traffic: vi.fn(),
  ga4Config: vi.fn(),
  ga4Summary: vi.fn(),
  ga4Status: vi.fn(),
  events: vi.fn(),
  since: [] as string[],
}));

vi.mock("@/lib/traffic-report", () => ({
  fetchTrafficReport: (d: number) => s.traffic(d),
  fetchGa4Configuration: () => s.ga4Config(),
  fetchGa4Summary: (d: number) => s.ga4Summary(d),
  fetchGa4Status: () => s.ga4Status(),
}));
vi.mock("@/components/admin/Ga4BridgeNotice", () => ({
  default: () => <p>GA4 bridge not set up</p>,
}));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        gte: (_c: string, since: string) => {
          s.since.push(since);
          return { order: () => ({ limit: () => s.events() }) };
        },
      }),
    }),
  },
}));

import AdminAnalytics from "@/pages/admin/AdminAnalytics";

const report = (days: number, views: number, extra = {}) => ({
  report: {
    days,
    generated_at: "2026-12-21T10:00:00Z",
    totals: { page_views: views, visitors: Math.round(views / 4), sessions: Math.round(views / 3), events: 0 },
    active_now: 3,
    daily: [
      { date: "2026-12-20", page_views: views / 2, visitors: 10 },
      { date: "2026-12-21", page_views: views / 2, visitors: 12 },
    ],
    pages: [
      { path: "/paint-calculator", views: views * 0.75, visitors: 1 },
      { path: "/cost-estimator", views: views * 0.25, visitors: 1 },
    ],
    sources: [{ source: "google", visits: 40, visitors: 30 }],
    devices: [{ device: "MOBILE", visitors: 25 }],
    ...extra,
  },
  error: null,
});
const ev = (i: number, event: string) => ({
  id: `e${i}`,
  event,
  page_path: i === 1 ? null : "/paint-calculator",
  created_at: "2026-12-21T09:00:00Z",
});
const tile = (label: string) =>
  screen.getByText(label).closest("div")!.parentElement as HTMLElement;

function openPage() {
  return render(
    <MemoryRouter>
      <AdminAnalytics />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  s.since = [];
  s.traffic.mockImplementation(async (d: number) => report(d, d === 7 ? 400 : 1600));
  s.ga4Config.mockResolvedValue({ measurementId: null, enabled: false, source: "none" });
  s.ga4Summary.mockResolvedValue(null);
  s.ga4Status.mockResolvedValue(null);
  s.events.mockResolvedValue({
    data: [ev(1, "ai_recommendation_generated"), ev(2, "ai_request_failed"), ev(3, "whatsapp_clicked"), ev(4, "calculator_completed")],
    count: 4,
    error: null,
  });
});
afterEach(() => vi.useRealTimers());

describe("Admin analytics", () => {
  it("shows the period's traffic, breakdowns and platform events", async () => {
    openPage();
    expect(screen.getByText("Loading analytics")).toBeInTheDocument();
    expect(await screen.findByText("400")).toBeInTheDocument(); // page views
    expect(within(tile("Visitors")).getByText("100")).toBeInTheDocument();
    expect(within(screen.getByText("Top pages").parentElement as HTMLElement).getByText("/paint-calculator")).toBeInTheDocument();
    expect(screen.getByText("300 views")).toBeInTheDocument();
    expect(screen.getByText("Mobile")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /2026-12-20: 200 page views, 10 visitors/ })).toBeInTheDocument();
    expect(within(tile("AI successes")).getByText("1")).toBeInTheDocument();
    expect(within(tile("AI failures")).getByText("1")).toBeInTheDocument();
    expect(within(tile("WhatsApp clicks")).getByText("1")).toBeInTheDocument();
    expect(screen.getByText(/Showing the 4 most recent events. Events in this period: 4\./)).toBeInTheDocument();
    expect(s.traffic).toHaveBeenCalledWith(7);
  });

  it("reads platform events for the selected period only", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-21T12:00:00Z"));
    openPage();
    await screen.findByText("400");
    expect(s.since[0]).toBe("2026-12-14T12:00:00.000Z");
    fireEvent.click(screen.getByRole("button", { name: "28 days" }));
    await screen.findByText("1,600");
    expect(s.since[s.since.length - 1]).toBe("2026-11-23T12:00:00.000Z");
    expect(screen.getByRole("button", { name: "28 days" })).toHaveAttribute("aria-pressed", "true");
  });

  it("gives the true event total when there are more than it reads", async () => {
    s.events.mockResolvedValue({ data: [ev(1, "calculator_completed"), ev(2, "calculator_started")], count: 12840, error: null });
    openPage();
    expect(await within(await screen.findByText("Total events").then((n) => n.closest("div")!.parentElement as HTMLElement)).findByText("12,840")).toBeInTheDocument();
    expect(screen.getByText(/latest 2 of 12,840 events in this period/)).toBeInTheDocument();
  });

  it("never shows an older period's traffic under the newly chosen one", async () => {
    let finishSeven!: (v: unknown) => void;
    s.traffic.mockImplementation((d: number) =>
      d === 7 ? new Promise((r) => (finishSeven = r)) : Promise.resolve(report(28, 1600)),
    );
    openPage();
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: "28 days" }));
    expect(await screen.findByText("1,600")).toBeInTheDocument();
    await act(async () => finishSeven(report(7, 400)));
    const views = tile("Page views");
    expect(within(views).getByText("1,600")).toBeInTheDocument();
    expect(within(views).queryByText("400")).not.toBeInTheDocument();
  });

  it("keeps GA4 and platform events on screen when traffic cannot be read", async () => {
    s.traffic.mockResolvedValue({ report: report(7, 0).report, error: "function frelux_traffic_report does not exist" });
    openPage();
    expect(await screen.findByText("Traffic report unavailable")).toBeInTheDocument();
    expect(screen.queryByText("Active now")).not.toBeInTheDocument();
    expect(screen.getByText("No GA4 measurement ID is configured yet.")).toBeInTheDocument();
    expect(within(tile("AI successes")).getByText("1")).toBeInTheDocument();
  });

  it("finishes loading and says so when the events request crashes", async () => {
    s.events.mockRejectedValue(new Error("Failed to fetch"));
    openPage();
    expect(await screen.findByText("Could not load platform events")).toBeInTheDocument();
    expect(screen.getByText("Failed to fetch")).toBeInTheDocument();
    expect(screen.queryByText("Loading analytics")).not.toBeInTheDocument();
    expect(screen.getByText("400")).toBeInTheDocument();
    expect(screen.queryByText("No events yet")).not.toBeInTheDocument();
  });

  it("names a refused events read rather than showing an empty log", async () => {
    s.events.mockResolvedValue({ data: null, count: null, error: { message: "permission denied for table analytics_events" } });
    openPage();
    expect(await screen.findByText("permission denied for table analytics_events")).toBeInTheDocument();
    expect(screen.queryByText("No events yet")).not.toBeInTheDocument();
  });

  it("shows the GA4 summary when a measurement ID is live", async () => {
    s.ga4Config.mockResolvedValue({ measurementId: "G-ABC123", enabled: true, source: "integration_settings" });
    s.ga4Summary.mockResolvedValue({ activeUsers: 2100, sessions: 3000, pageViews: 9000, periodDays: 7 });
    openPage();
    expect(await screen.findByText("G-ABC123")).toBeInTheDocument();
    expect(screen.getByText("The GA4 tag is live on this site.", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("2,100")).toBeInTheDocument();
    expect(s.ga4Summary).toHaveBeenCalledWith(7);
    expect(s.ga4Status).not.toHaveBeenCalled();
  });

  it("explains the GA4 bridge when the tag is saved but no summary comes back", async () => {
    s.ga4Config.mockResolvedValue({ measurementId: "G-ABC123", enabled: false, source: "site_settings" });
    openPage();
    expect(await screen.findByText("GA4 bridge not set up")).toBeInTheDocument();
    expect(screen.getByText(/tracking is disabled/)).toBeInTheDocument();
    expect(s.ga4Status).toHaveBeenCalled();
  });

  it("says when nothing has been recorded yet", async () => {
    s.traffic.mockResolvedValue({ report: { ...report(7, 0).report, daily: [], pages: [], sources: [], devices: [] }, error: null });
    s.events.mockResolvedValue({ data: [], count: 0, error: null });
    openPage();
    expect(await screen.findByText("No traffic recorded yet")).toBeInTheDocument();
    expect(screen.getAllByText("No data in this period.")).toHaveLength(3);
    expect(screen.getByText("No events yet")).toBeInTheDocument();
  });

  it("switches to 90 days for traffic, platform events and GA4 summary", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-21T12:00:00Z"));
    s.traffic.mockImplementation(async (d: number) =>
      report(d, d === 90 ? 9400 : 400),
    );
    s.ga4Config.mockResolvedValue({
      measurementId: "G-90DAYS",
      enabled: true,
      source: "integration_settings",
    });
    s.ga4Summary.mockImplementation(async (d: number) => ({
      activeUsers: d * 10,
      sessions: d * 20,
      pageViews: d * 50,
      periodDays: d,
    }));

    openPage();
    await screen.findByText("400");
    fireEvent.click(screen.getByRole("button", { name: "90 days" }));
    expect(await screen.findByText("9,400")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "90 days" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(s.traffic).toHaveBeenLastCalledWith(90);
    expect(s.ga4Summary).toHaveBeenLastCalledWith(90);
    const expected90 = new Date(
      Date.parse("2026-12-21T12:00:00.000Z") - 90 * 86_400_000,
    ).toISOString();
    expect(s.since[s.since.length - 1]).toBe(expected90);
  });

  it("caps the daily traffic chart to the most recent 28 days", async () => {
    const daily = Array.from({ length: 35 }, (_, i) => {
      const day = String(i + 1).padStart(2, "0");
      return { date: `2026-11-${day}`, page_views: 100 + i, visitors: 20 };
    });
    s.traffic.mockResolvedValue(report(90, 4200, { daily }));

    openPage();
    const chart = await screen.findByRole("img", { name: /Daily page views./ });
    const label = chart.getAttribute("aria-label") ?? "";
    expect(label).not.toContain("2026-11-01:");
    expect(label).not.toContain("2026-11-07:");
    expect(label).toContain("2026-11-08:");
    expect(label).toContain("2026-11-35:");
  });

  it("polls live traffic every 30 seconds only while the tab is visible and stops on unmount", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const visSpy = vi
      .spyOn(document, "visibilityState", "get")
      .mockReturnValue("visible");

    const { unmount } = openPage();
    await screen.findByText("400");
    expect(s.traffic).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    expect(s.traffic).toHaveBeenCalledTimes(2);

    visSpy.mockReturnValue("hidden");
    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    expect(s.traffic).toHaveBeenCalledTimes(2);

    visSpy.mockReturnValue("visible");
    unmount();
    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    expect(s.traffic).toHaveBeenCalledTimes(2);
    visSpy.mockRestore();
  });

  it("shows the usage limit card only when limit events occurred, rolls up categories, falls back to N/A, and caps recent events at 50 rows", async () => {
    s.events.mockResolvedValue({
      data: [ev(1, "calculator_completed")],
      count: 1,
      error: null,
    });
    const first = openPage();
    await screen.findByText("calculator_completed", { selector: "td" });
    expect(screen.queryByText("Usage limit reached")).not.toBeInTheDocument();
    first.unmount();

    const sixty = Array.from({ length: 60 }, (_, i) =>
      ev(
        i + 1,
        i < 3
          ? "ai_usage_limit_reached"
          : i < 5
            ? "color_gallery_viewed"
            : "color_page_viewed",
      ),
    );
    s.events.mockResolvedValue({ data: sixty, count: 60, error: null });
    openPage();
    expect(await screen.findByText("Usage limit reached")).toBeInTheDocument();
    expect(
      within(tile("Usage limit reached")).getByText("3"),
    ).toBeInTheDocument();
    expect(
      within(tile("Color Gallery")).getByText("57"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("N/A").length).toBeGreaterThanOrEqual(1);
    const bodyRows = screen.getAllByRole("row").slice(1);
    expect(bodyRows).toHaveLength(50);
    expect(
      screen.getByText(
        "Showing the 50 most recent events. Events in this period: 60.",
      ),
    ).toBeInTheDocument();
  });

  it("drops a late platform events response from the previous period", async () => {
    let finishSeven!: (v: unknown) => void;
    let call = 0;
    s.events.mockImplementation(() => {
      call += 1;
      if (call === 1) {
        return new Promise((resolve) => {
          finishSeven = resolve;
        });
      }
      return Promise.resolve({
        data: [ev(1, "whatsapp_clicked")],
        count: 1,
        error: null,
      });
    });

    openPage();
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: "28 days" }));
    await screen.findByText("WhatsApp clicks");
    expect(within(tile("WhatsApp clicks")).getByText("1")).toBeInTheDocument();

    await act(async () => {
      finishSeven({
        data: [ev(1, "ai_request_failed"), ev(2, "ai_request_failed")],
        count: 2,
        error: null,
      });
    });
    expect(within(tile("Total events")).getByText("1")).toBeInTheDocument();
    expect(within(tile("AI failures")).getByText("0")).toBeInTheDocument();
  });

  it("renders all four GA4 metrics and safe external link when live, and links to Integrations when unconfigured", async () => {
    const first = openPage();
    const integrationsLink = await screen.findByRole("link", {
      name: /Open Integrations/i,
    });
    expect(integrationsLink).toHaveAttribute("href", "/admin/integrations");
    first.unmount();

    s.ga4Config.mockResolvedValue({
      measurementId: "G-LIVE99",
      enabled: true,
      source: "integration_settings",
    });
    s.ga4Summary.mockResolvedValue({
      activeUsers: 111,
      sessions: 222,
      pageViews: 333,
      periodDays: 7,
    });
    openPage();
    expect(await screen.findByText("111")).toBeInTheDocument();
    expect(screen.getByText("222")).toBeInTheDocument();
    expect(screen.getByText("333")).toBeInTheDocument();
    const gaLink = screen.getByRole("link", { name: /Open Google Analytics/i });
    expect(gaLink).toHaveAttribute("href", "https://analytics.google.com");
    expect(gaLink).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("shows the GA4 bridge notice even when tracking is enabled if no summary returns", async () => {
    s.ga4Config.mockResolvedValue({
      measurementId: "G-BRIDGE",
      enabled: true,
      source: "integration_settings",
    });
    s.ga4Summary.mockResolvedValue(null);
    s.ga4Status.mockResolvedValue({ ok: false, reason: "missing_credentials" });

    openPage();
    expect(await screen.findByText("The GA4 tag is live on this site.", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("GA4 bridge not set up")).toBeInTheDocument();
    expect(s.ga4Status).toHaveBeenCalledTimes(1);
  });

  it("avoids NaN bar widths when breakdown rows all have zero values", async () => {
    s.traffic.mockResolvedValue(
      report(7, 0, {
        pages: [{ path: "/zero-page", views: 0, visitors: 0 }],
        sources: [{ source: "direct", visits: 0, visitors: 0 }],
        devices: [{ device: "DESKTOP", visitors: 0 }],
      }),
    );

    const { container } = openPage();
    expect(await screen.findByText("/zero-page")).toBeInTheDocument();
    expect(container.innerHTML).not.toContain("NaN%");
    expect(screen.getByText("Desktop")).toBeInTheDocument();
  });

  it("recovers from a rejected traffic report request without hanging on loading", async () => {
    s.traffic.mockRejectedValue(new Error("Traffic RPC dropped"));
    openPage();

    expect(await screen.findByText("Traffic report unavailable")).toBeInTheDocument();
    expect(screen.getByText(/The traffic summary could not be read\./)).toBeInTheDocument();
    expect(screen.queryByText("Loading analytics")).not.toBeInTheDocument();
    expect(within(tile("AI successes")).getByText("1")).toBeInTheDocument();
  });

  it("recovers from a rejected GA4 configuration request without hanging on loading", async () => {
    s.ga4Config.mockRejectedValue(new Error("GA4 settings unreachable"));
    openPage();

    expect(await screen.findByText("400")).toBeInTheDocument();
    expect(screen.queryByText("Loading analytics")).not.toBeInTheDocument();
    expect(within(tile("AI successes")).getByText("1")).toBeInTheDocument();
  });
});
