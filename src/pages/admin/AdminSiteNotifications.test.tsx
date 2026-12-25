/**
 * Behaviour of Admin › Site Notifications, against an in-memory stand-in for
 * the rules and notices tables. The database side (triggers, the reminder
 * job, row security) is covered by supabase/tests/site_notifications_test.sql.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, within, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";
import type { SiteNotice, SiteNotificationRule } from "@/lib/site-notifications/rules";
import { SITE_NOTICES_CHANGED_EVENT } from "@/lib/site-notifications/delivery";

vi.mock("@/lib/auth", () => ({
  useAuthSafe: () => ({ user: { id: "admin-1" }, loading: false }),
}));

const db = vi.hoisted(() => ({
  rules: [] as SiteNotificationRule[],
  notices: [] as SiteNotice[],
  saved: [] as Array<{ id?: string; row: Record<string, unknown> }>,
  inserted: [] as Array<Record<string, unknown>>,
  forced: [] as string[],
  failSave: null as string | null,
  failLoad: null as string | null,
  seq: 0,
}));

vi.mock("@/lib/site-notifications/client", () => ({
  listRules: vi.fn(async () => ({ data: db.failLoad ? [] : [...db.rules], error: db.failLoad })),
  listNotices: vi.fn(async () => ({ data: [...db.notices], error: null })),
  saveRule: vi.fn(async (id: string | undefined, row: Record<string, unknown>) => {
    db.saved.push({ id, row });
    if (db.failSave) return { data: null, error: db.failSave };
    const existing = db.rules.find((r) => r.id === id);
    const rule = {
      ...(existing ?? { fire_count: 0, last_fired_at: null, last_occurrence: null }),
      ...row,
      id: id ?? `rule-${++db.seq}`,
    } as SiteNotificationRule;
    db.rules = existing ? db.rules.map((r) => (r.id === id ? rule : r)) : [...db.rules, rule];
    return { data: rule, error: null };
  }),
  setRuleEnabled: vi.fn(async (id: string, enabled: boolean) => {
    db.rules = db.rules.map((r) => (r.id === id ? { ...r, enabled } : r));
    return { data: null, error: null };
  }),
  deleteRule: vi.fn(async (id: string) => {
    db.rules = db.rules.filter((r) => r.id !== id);
    return { data: null, error: null };
  }),
  publishReminderNow: vi.fn(async (id: string) => {
    db.forced.push(id);
    return { data: 1, error: null };
  }),
  insertNotice: vi.fn(async (row: Record<string, unknown>) => {
    db.inserted.push(row);
    const notice = { id: `n-${++db.seq}`, notice_key: null, ...row } as SiteNotice;
    db.notices = [notice, ...db.notices];
    return { data: notice, error: null };
  }),
  endNotice: vi.fn(async (id: string) => {
    db.notices = db.notices.map((n) => (n.id === id ? { ...n, is_active: false } : n));
    return { data: null, error: null };
  }),
  deleteNotice: vi.fn(async (id: string) => {
    db.notices = db.notices.filter((n) => n.id !== id);
    return { data: null, error: null };
  }),
}));

import AdminSiteNotifications from "./AdminSiteNotifications";

const hours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();

function rule(overrides: Partial<SiteNotificationRule>): SiteNotificationRule {
  return {
    id: "r-price",
    kind: "price_change",
    name: "Big price moves",
    enabled: true,
    category: "price",
    title_template: "{prices} changed today",
    body_template: "",
    href: "/material-prices",
    audience: "everyone",
    show_banner: false,
    show_in_bell: true,
    lifetime_hours: 24,
    threshold_pct: 5,
    markets: null,
    update_categories: null,
    cadence_days: null,
    starts_at: hours(-48),
    ends_at: null,
    last_fired_at: null,
    last_occurrence: null,
    fire_count: 3,
    ...overrides,
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <AdminSiteNotifications />
      </ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  db.rules = [];
  db.notices = [];
  db.saved = [];
  db.inserted = [];
  db.forced = [];
  db.failSave = null;
  db.failLoad = null;
  db.seq = 0;
});
afterEach(cleanup);

describe("Admin › Site Notifications", () => {
  it("explains that there are no automations and new ones start off", async () => {
    renderPage();
    expect(await screen.findByText("No automations yet")).toBeInTheDocument();
    expect(screen.getByText(/New rules start switched off/)).toBeInTheDocument();
  });

  it("says when rules cannot be loaded and retries", async () => {
    db.failLoad = "permission denied for table site_notification_rules";
    renderPage();
    expect(await screen.findByText("Could not load site notifications")).toBeInTheDocument();
    db.failLoad = null;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No automations yet")).toBeInTheDocument();
  });

  it("creates a price-change rule with a threshold and markets, with a live preview", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: /Add price changes rule/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByTestId("preview-title")).toHaveTextContent("3 prices changed today");

    const threshold = within(dialog).getByLabelText("Threshold (%)");
    await user.clear(threshold);
    await user.type(threshold, "8");
    await user.type(within(dialog).getByLabelText(/Markets/), "Nigeria, Ghana");
    await user.click(within(dialog).getByRole("switch", { name: "Rule switched on" }));
    await user.click(within(dialog).getByRole("button", { name: "Save rule" }));

    await waitFor(() => expect(db.saved).toHaveLength(1));
    expect(db.saved[0].id).toBeUndefined();
    expect(db.saved[0].row).toMatchObject({
      kind: "price_change",
      enabled: true,
      threshold_pct: 8,
      markets: ["Nigeria", "Ghana"],
      cadence_days: null,
      update_categories: null,
    });
    const list = await screen.findByRole("list", { name: "Automation rules" });
    expect(within(list).getByText(/moves 8% or more in Nigeria, Ghana/)).toBeInTheDocument();
  });

  it("refuses to save a rule with problems and says what is wrong", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: /Add new features rule/ }));
    const dialog = await screen.findByRole("dialog");
    const title = within(dialog).getByLabelText(/^Title/);
    await user.clear(title);
    await user.type(within(dialog).getByLabelText(/Link/), "https://evil.example");
    await user.click(within(dialog).getByRole("switch", { name: "Show in the banner" }));
    await user.click(within(dialog).getByRole("switch", { name: "Show in the bell" }));
    await user.click(within(dialog).getByRole("button", { name: "Save rule" }));

    expect(within(dialog).getByText("A notice needs a title.")).toBeInTheDocument();
    expect(within(dialog).getByText("Use a page on this site, starting with /.")).toBeInTheDocument();
    expect(within(dialog).getByText("Show it in the banner, the bell or both.")).toBeInTheDocument();
    expect(db.saved).toHaveLength(0);
  });

  it("flags a placeholder the rule cannot fill", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: /Add new features rule/ }));
    const dialog = await screen.findByRole("dialog");
    const body = within(dialog).getByLabelText(/^Message/);
    await user.clear(body);
    await user.type(body, "{{sumary}");
    await user.click(within(dialog).getByRole("button", { name: "Save rule" }));
    expect(within(dialog).getByText("Unknown placeholder: {sumary}.")).toBeInTheDocument();
    expect(db.saved).toHaveLength(0);
  });

  it("keeps the editor open with the reason when saving fails", async () => {
    db.failSave = 'new row violates check constraint "site_notification_rules_kind_fields"';
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: /Add reminder rule/ }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Save rule" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/kind_fields/);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("edits an existing rule in place", async () => {
    db.rules = [rule({})];
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit Big price moves" }));
    const dialog = await screen.findByRole("dialog");
    const name = within(dialog).getByLabelText(/Rule name/);
    await user.clear(name);
    await user.type(name, "Cement watch");
    await user.click(within(dialog).getByRole("button", { name: "Save rule" }));
    await waitFor(() => expect(db.saved[0]?.id).toBe("r-price"));
    expect(await screen.findByText("Cement watch")).toBeInTheDocument();
    expect(screen.queryByText("Big price moves")).not.toBeInTheDocument();
  });

  it("switches a rule off from its card", async () => {
    db.rules = [rule({})];
    const user = userEvent.setup();
    renderPage();
    const toggle = await screen.findByRole("switch", { name: "Big price moves switched on" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    await user.click(toggle);
    await waitFor(() => expect(db.rules[0].enabled).toBe(false));
    expect(toggle).toHaveAttribute("aria-checked", "false");
  });

  it("sends an admins-only test with sample values and tells the site", async () => {
    db.rules = [rule({})];
    const changed = vi.fn();
    window.addEventListener(SITE_NOTICES_CHANGED_EVENT, changed);
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Send a test of Big price moves" }));
    await waitFor(() => expect(db.inserted).toHaveLength(1));
    expect(db.inserted[0]).toMatchObject({
      title: "[Test] 3 prices changed today",
      audience: "admins",
      source: "test",
      rule_id: "r-price",
      created_by: "admin-1",
    });
    await waitFor(() => expect(changed).toHaveBeenCalled());
    window.removeEventListener(SITE_NOTICES_CHANGED_EVENT, changed);
  });

  it("publishes a reminder now and shows when the next one goes out", async () => {
    db.rules = [
      rule({
        id: "r-rem",
        kind: "reminder",
        name: "Weekly tip",
        category: "reminder",
        threshold_pct: null,
        cadence_days: 7,
        starts_at: hours(24),
      }),
    ];
    const user = userEvent.setup();
    renderPage();
    const list = await screen.findByRole("list", { name: "Automation rules" });
    expect(within(list).getByText(/next /)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Publish Weekly tip now" }));
    await waitFor(() => expect(db.forced).toEqual(["r-rem"]));
    expect(await screen.findByText("Reminder published")).toBeInTheDocument();
  });

  it("asks before deleting a rule", async () => {
    db.rules = [rule({})];
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Delete Big price moves" }));
    await user.click(await screen.findByRole("button", { name: "Keep it" }));
    expect(db.rules).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Delete Big price moves" }));
    await user.click(await screen.findByRole("button", { name: "Delete rule" }));
    await waitFor(() => expect(db.rules).toHaveLength(0));
    expect(await screen.findByText("No automations yet")).toBeInTheDocument();
  });

  it("writes and publishes a one-off notice", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Write a notice" }));
    await user.type(screen.getByLabelText(/^Title/), "Maintenance tonight");
    await user.type(screen.getByLabelText(/^Message/), "Back by 2am.");
    await user.type(screen.getByLabelText(/Link/), "/status");
    expect(screen.getByTestId("preview-title")).toHaveTextContent("Maintenance tonight");
    await user.click(screen.getByRole("button", { name: "Publish notice" }));

    await waitFor(() => expect(db.inserted).toHaveLength(1));
    const row = db.inserted[0];
    expect(row).toMatchObject({
      title: "Maintenance tonight",
      body: "Back by 2am.",
      href: "/status",
      source: "manual",
      audience: "everyone",
      created_by: "admin-1",
    });
    expect(Date.parse(String(row.expires_at)) - Date.parse(String(row.published_at))).toBe(24 * 3_600_000);
    const list = await screen.findByRole("list", { name: "Published notices" });
    expect(within(list).getByText("Maintenance tonight")).toBeInTheDocument();
  });

  it("will not publish a notice without a title or with an off-site link", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Write a notice" }));
    await user.type(screen.getByLabelText(/Link/), "//evil.example");
    await user.click(screen.getByRole("button", { name: "Publish notice" }));
    expect(screen.getByText("A notice needs a title.")).toBeInTheDocument();
    expect(screen.getByText("Use a page on this site, starting with /.")).toBeInTheDocument();
    expect(db.inserted).toHaveLength(0);
  });

  it("lists notices by status and ends or deletes them", async () => {
    db.notices = [
      { id: "a", notice_key: null, title: "Live one", body: "", category: "announcement", source: "manual", audience: "everyone", is_active: true, published_at: hours(-1), expires_at: hours(5) },
      { id: "b", notice_key: null, title: "Tomorrow", body: "", category: "update", source: "manual", audience: "signed_in", is_active: true, published_at: hours(20), expires_at: hours(40) },
      { id: "c", notice_key: "price:x", title: "Old prices", body: "", category: "price", source: "price_change", audience: "everyone", is_active: true, published_at: hours(-30), expires_at: hours(-6) },
    ];
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Published" }));
    const list = await screen.findByRole("list", { name: "Published notices" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(within(list).getByText(/Expired · Price automation/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Scheduled" }));
    expect(screen.getByText("Tomorrow")).toBeInTheDocument();
    expect(screen.queryByText("Live one")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "All" }));
    await user.click(screen.getByRole("button", { name: "End Live one" }));
    await waitFor(() => expect(db.notices.find((n) => n.id === "a")?.is_active).toBe(false));
    expect(await screen.findByText(/^Ended · Manual/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "End Old prices" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete notice Old prices" }));
    await waitFor(() => expect(db.notices.map((n) => n.id)).toEqual(["a", "b"]));
  });
});
