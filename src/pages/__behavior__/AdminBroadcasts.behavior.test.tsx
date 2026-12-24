/**
 * Subscriber broadcasts admin: composing, scheduling, sending and cleaning up
 * email campaigns, and browsing/exporting the subscriber list. The broadcast
 * client is replaced by an in-memory store so each test can make a read or a
 * send fail, hold a request open, or answer out of order.
 */
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";
import type {
  NewsletterCampaign,
  NewsletterSubscriber,
} from "@/lib/broadcasts/broadcast-client";

const store = vi.hoisted(() => ({
  campaigns: [] as NewsletterCampaign[],
  stats: { total: 3, active: 2, unsubscribed: 1 },
  statsError: null as null | string,
  listError: null as null | string,
  subscribers: [] as NewsletterSubscriber[],
  subscribersError: null as null | string,
  subscriberDelays: {} as Record<string, number>,
  sendResult: { ok: true, total: 2, successful: 2, failed: 0 } as {
    ok: boolean;
    total: number;
    successful: number;
    failed: number;
  },
  sendError: null as null | string,
  sendHold: null as null | Promise<void>,
  created: [] as Record<string, unknown>[],
  updated: [] as { id: string; patch: Record<string, unknown> }[],
  sent: [] as string[],
  deleted: [] as string[],
  subscriberCalls: [] as { page: number; size: number; q?: string }[],
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: { email: "admin@frelux.test" }, loading: false }),
}));

vi.mock("@/lib/broadcasts/broadcast-client", () => {
  const base = (over: Partial<NewsletterCampaign>): NewsletterCampaign => ({
    id: "x",
    title: "t",
    subject: "s",
    preview_text: null,
    campaign_type: "custom",
    target_audience: "all_active",
    content_html: "body",
    content_text: "body",
    cta_label: null,
    cta_url: null,
    include_price_snapshot: false,
    include_recent_updates: false,
    status: "draft",
    scheduled_for: null,
    sent_at: null,
    total_recipients: 0,
    successful_sends: 0,
    failed_sends: 0,
    error_log: null,
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
    ...over,
  });
  return {
    fetchCampaigns: vi.fn(async () => {
      if (store.listError) throw new Error(store.listError);
      return store.campaigns.map((c) => ({ ...c }));
    }),
    fetchSubscriberStats: vi.fn(async () => {
      if (store.statsError) throw new Error(store.statsError);
      return { ...store.stats };
    }),
    fetchDynamicPreviewData: vi.fn(async () => ({
      stats: store.stats,
      material_prices: [],
      product_updates: [],
    })),
    fetchSubscribers: vi.fn(
      async (page: number, size: number, _s?: string, q?: string) => {
        store.subscriberCalls.push({ page, size, q });
        const delay = store.subscriberDelays[q ?? ""] ?? 0;
        if (delay) await new Promise((r) => setTimeout(r, delay));
        if (store.subscribersError) throw new Error(store.subscribersError);
        const rows = store.subscribers.filter((s) => !q || s.email.includes(q));
        return {
          subscribers: rows.slice(page * size, (page + 1) * size),
          count: rows.length,
        };
      },
    ),
    createCampaign: vi.fn(async (input: Record<string, unknown>) => {
      store.created.push(input);
      const c = base({
        ...(input as Partial<NewsletterCampaign>),
        id: `new-${store.created.length}`,
        status: input.scheduled_for ? "scheduled" : "draft",
      });
      store.campaigns = [c, ...store.campaigns];
      return c;
    }),
    updateCampaign: vi.fn(
      async (id: string, patch: Record<string, unknown>) => {
        store.updated.push({ id, patch });
        store.campaigns = store.campaigns.map((c) =>
          c.id === id ? ({ ...c, ...patch } as NewsletterCampaign) : c,
        );
        return store.campaigns.find((c) => c.id === id)!;
      },
    ),
    deleteCampaign: vi.fn(async (id: string) => {
      store.deleted.push(id);
      store.campaigns = store.campaigns.filter((c) => c.id !== id);
    }),
    sendTestEmail: vi.fn(async () => ({ ok: true })),
    sendCampaignNow: vi.fn(async (id: string) => {
      store.sent.push(id);
      if (store.sendHold) await store.sendHold;
      if (store.sendError) throw new Error(store.sendError);
      store.campaigns = store.campaigns.map((c) =>
        c.id === id ? { ...c, status: "sent" } : c,
      );
      return store.sendResult;
    }),
    __base: base,
  };
});

import * as client from "@/lib/broadcasts/broadcast-client";
import AdminBroadcasts from "@/pages/admin/AdminBroadcasts";

const make = (over: Partial<NewsletterCampaign>) =>
  (
    client as unknown as {
      __base: (o: Partial<NewsletterCampaign>) => NewsletterCampaign;
    }
  ).__base(over);

const sub = (
  i: number,
  email = `user${i}@site.test`,
): NewsletterSubscriber => ({
  id: `s${i}`,
  email,
  status: "active",
  source: "footer",
  created_at: "2026-11-01T08:00:00Z",
});

function renderPage() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <AdminBroadcasts />
      </ToastProvider>
    </MemoryRouter>,
  );
}

async function openComposer() {
  renderPage();
  fireEvent.click(
    await screen.findByRole("button", { name: /new broadcast/i }),
  );
  return screen.findByRole("dialog");
}

let confirmSpy: ReturnType<typeof vi.fn>;
const realConfirm = window.confirm;

beforeEach(() => {
  store.campaigns = [];
  store.stats = { total: 3, active: 2, unsubscribed: 1 };
  store.statsError = null;
  store.listError = null;
  store.subscribers = [];
  store.subscribersError = null;
  store.subscriberDelays = {};
  store.sendResult = { ok: true, total: 2, successful: 2, failed: 0 };
  store.sendError = null;
  store.sendHold = null;
  store.created = [];
  store.updated = [];
  store.sent = [];
  store.deleted = [];
  store.subscriberCalls = [];
  confirmSpy = vi.fn(() => true);
  window.confirm = confirmSpy as unknown as typeof window.confirm;
});

afterEach(() => {
  window.confirm = realConfirm;
  vi.clearAllMocks();
});

describe("AdminBroadcasts — loading", () => {
  it("says the history could not be loaded, instead of 'No Broadcasts Yet', and recovers on retry", async () => {
    store.listError = "permission denied for table newsletter_campaigns";
    renderPage();
    expect(
      await screen.findByText(/couldn.t load broadcasts/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/no broadcasts yet/i)).not.toBeInTheDocument();

    store.listError = null;
    store.campaigns = [make({ id: "c1", subject: "December prices" })];
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("December prices")).toBeInTheDocument();
  });

  it("still shows the campaigns when the subscriber count fails, and marks the count as unavailable", async () => {
    store.statsError = "stats read failed";
    store.campaigns = [make({ id: "c1", subject: "December prices" })];
    renderPage();
    expect(await screen.findByText("December prices")).toBeInTheDocument();
    expect(
      screen.getByText(/subscriber count unavailable/i),
    ).toBeInTheDocument();
  });
});

describe("AdminBroadcasts — composing", () => {
  it("shows missing-field errors inside the composer", async () => {
    const dialog = await openComposer();
    fireEvent.change(within(dialog).getByLabelText(/email subject line/i), {
      target: { value: "" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: /save & broadcast/i }),
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /title, subject line, and message/i,
    );
    expect(store.created).toHaveLength(0);
  });

  it("refuses a call-to-action link that isn't a web address", async () => {
    const dialog = await openComposer();
    fireEvent.change(within(dialog).getByLabelText(/call to action url/i), {
      target: { value: "javascript:alert(1)" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: /save & broadcast/i }),
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/http/i);
    expect(store.created).toHaveLength(0);
  });

  it("requires a button label and link together", async () => {
    const dialog = await openComposer();
    fireEvent.change(within(dialog).getByLabelText(/call to action url/i), {
      target: { value: "" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: /save & broadcast/i }),
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /label and.*link|both/i,
    );
    expect(store.created).toHaveLength(0);
  });

  it("does not create a second campaign when sending fails and the admin tries again", async () => {
    store.sendError =
      "Resend API key is not configured. Add it in Provider Keys.";
    const dialog = await openComposer();
    fireEvent.click(
      within(dialog).getByRole("button", { name: /save & broadcast/i }),
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /resend api key/i,
    );
    expect(store.created).toHaveLength(1);

    store.sendError = null;
    fireEvent.click(
      within(dialog).getByRole("button", { name: /save & broadcast/i }),
    );
    await waitFor(() => expect(store.sent).toEqual(["new-1", "new-1"]));
    expect(store.created).toHaveLength(1);
    expect(store.updated.map((u) => u.id)).toEqual(["new-1"]);
  });

  it("saves a draft without sending when there are no active subscribers", async () => {
    store.stats = { total: 1, active: 0, unsubscribed: 1 };
    const dialog = await openComposer();
    fireEvent.click(
      within(dialog).getByRole("button", { name: /save & broadcast/i }),
    );
    expect(
      await screen.findByText(/no active subscribers.*nothing was sent/i),
    ).toBeInTheDocument();
    expect(store.created).toHaveLength(1);
    expect(store.sent).toHaveLength(0);
  });

  it("reports failed deliveries instead of claiming everyone got it", async () => {
    store.sendResult = { ok: true, total: 10, successful: 7, failed: 3 };
    const dialog = await openComposer();
    fireEvent.click(
      within(dialog).getByRole("button", { name: /save & broadcast/i }),
    );
    expect(await screen.findByText(/7 of 10.*3 failed/i)).toBeInTheDocument();
  });
});

describe("AdminBroadcasts — history actions", () => {
  it("sends only once when Send is clicked twice quickly", async () => {
    let release!: () => void;
    store.sendHold = new Promise((r) => (release = r));
    store.campaigns = [make({ id: "d1", subject: "Draft one" })];
    renderPage();
    const send = await screen.findByRole("button", {
      name: /send "draft one" now/i,
    });
    fireEvent.click(send);
    fireEvent.click(send);
    release();
    await waitFor(() => expect(store.sent).toEqual(["d1"]));
    await screen.findByText(/delivered to 2/i);
    expect(store.sent).toEqual(["d1"]);
  });

  it("offers no edit or send for a campaign that is already sending", async () => {
    store.campaigns = [
      make({ id: "g1", subject: "In flight", status: "sending" }),
    ];
    renderPage();
    await screen.findByText("In flight");
    expect(
      screen.queryByRole("button", { name: /send "in flight" now/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /edit "in flight"/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /preview "in flight"/i }),
    ).toBeInTheDocument();
  });

  it("asks before cancelling a schedule and leaves it alone when declined", async () => {
    store.campaigns = [
      make({
        id: "sc1",
        subject: "Friday digest",
        status: "scheduled",
        scheduled_for: new Date(Date.now() + 86_400_000).toISOString(),
      }),
    ];
    confirmSpy.mockReturnValue(false);
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: /cancel schedule/i }),
    );
    expect(confirmSpy).toHaveBeenCalled();
    expect(store.updated).toHaveLength(0);
  });

  it("does not render a script link in the preview of an old campaign", async () => {
    store.campaigns = [
      make({
        id: "p1",
        subject: "Legacy",
        status: "sent",
        cta_label: "Open",
        cta_url: "javascript:alert(1)",
      }),
    ];
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: /preview "legacy"/i }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).queryByRole("link", { name: /open/i }),
    ).not.toBeInTheDocument();
  });
});

describe("AdminBroadcasts — subscribers", () => {
  it("shows a read failure as an error, not as 'no subscribers found'", async () => {
    store.subscribersError = "permission denied";
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: /subscribers directory/i }),
    );
    expect(
      await screen.findByText(/couldn.t load subscribers/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/no subscribers found/i)).not.toBeInTheDocument();
  });

  it("keeps the newest search result when an older search answers late", async () => {
    store.subscribers = [sub(1, "old@a.test"), sub(2, "builder@b.test")];
    store.subscriberDelays = { b: 150 };
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: /subscribers directory/i }),
    );
    const search = await screen.findByLabelText(/search subscriber email/i);
    fireEvent.change(search, { target: { value: "b" } });
    fireEvent.change(search, { target: { value: "old" } });
    expect(await screen.findByText("old@a.test")).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 250));
    expect(screen.getByText("old@a.test")).toBeInTheDocument();
    expect(screen.queryByText("builder@b.test")).not.toBeInTheDocument();
  });

  it("exports every matching subscriber, not just the first page, with safe CSV cells", async () => {
    store.subscribers = Array.from({ length: 230 }, (_, i) => sub(i));
    store.subscribers[0] = sub(0, '=cmd"x@site.test');
    let blob: Blob | null = null;
    const createURL = vi.fn((b: Blob) => {
      blob = b;
      return "blob:csv";
    });
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: createURL, revokeObjectURL: revoke });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: /subscribers directory/i }),
    );
    await screen.findByText("user1@site.test");
    fireEvent.click(screen.getByRole("button", { name: /export csv/i }));
    await waitFor(() => expect(blob).not.toBeNull());
    const text = await (blob as unknown as Blob).text();
    const lines = text.trim().split("\n");
    expect(lines).toHaveLength(231);
    expect(lines[1]).toContain(`"'=cmd""x@site.test"`);
    expect(
      await screen.findByText(/exported 230 subscribers/i),
    ).toBeInTheDocument();
    clickSpy.mockRestore();
  });
});
