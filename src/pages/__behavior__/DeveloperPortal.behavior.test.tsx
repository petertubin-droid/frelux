import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

// Site-wide batch S7: the Developer Portal as a signed-in subscriber uses it.
// Only Supabase, auth and analytics are mocked; the real portal client runs,
// so these tests see exactly which table reads and function calls the page
// makes. Subscribers have no INSERT/UPDATE policy on frelux_api_keys, so a
// direct table write from the browser is a bug, not a shortcut.

type Res = { data: unknown; error: { message: string } | null };
const db = vi.hoisted(() => ({
  tables: {} as Record<string, Res>,
  writes: [] as Array<{ table: string; op: string; row?: unknown }>,
  invoke: vi.fn(),
}));
const auth = vi.hoisted(() => ({
  user: { id: "u-1", email: "dev@example.com" } as null | {
    id: string;
    email: string;
  },
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: auth.user, loading: false }),
}));
vi.mock("@/lib/analytics", () => ({
  track: vi.fn(),
  logAnalyticsEvent: vi.fn(),
}));
vi.mock("@/lib/supabase", () => {
  const table = (name: string) => {
    const res = () => db.tables[name] ?? { data: [], error: null };
    const q: Record<string, unknown> = {};
    for (const m of [
      "select",
      "eq",
      "gte",
      "lte",
      "order",
      "limit",
      "in",
      "neq",
    ]) {
      q[m] = () => q;
    }
    q.insert = (row: unknown) => {
      db.writes.push({ table: name, op: "insert", row });
      return q;
    };
    q.update = (row: unknown) => {
      db.writes.push({ table: name, op: "update", row });
      return q;
    };
    q.delete = () => {
      db.writes.push({ table: name, op: "delete" });
      return q;
    };
    const one = () => {
      const r = res();
      return Promise.resolve({
        data: Array.isArray(r.data) ? (r.data[0] ?? null) : r.data,
        error: r.error,
      });
    };
    q.maybeSingle = one;
    q.single = one;
    q.then = (ok: (v: Res) => unknown, bad?: (e: unknown) => unknown) =>
      Promise.resolve(res()).then(ok, bad);
    return q;
  };
  return {
    supabase: {
      from: (name: string) => table(name),
      rpc: () => Promise.resolve({ data: [], error: null }),
      functions: { invoke: (...a: unknown[]) => db.invoke(...a) },
      auth: {
        getUser: () => Promise.resolve({ data: { user: auth.user } }),
        getSession: () =>
          Promise.resolve({
            data: { session: auth.user ? { user: auth.user } : null },
          }),
      },
    },
  };
});

import DeveloperPortal from "@/pages/DeveloperPortal";

const plan = (
  key: string,
  name: string,
  config: Record<string, unknown>,
  sort = 0,
) => ({
  key,
  name,
  config,
  active: true,
  sort_order: sort,
});
const PLANS = [
  plan("free", "Free", {
    rateLimitPerMinute: 10,
    dailyQuota: 50,
    monthlyQuota: 1000,
    priceMonthly: 0,
  }),
  plan(
    "developer",
    "Developer",
    {
      rateLimitPerMinute: 60,
      dailyQuota: 1000,
      monthlyQuota: 1000,
      priceMonthly: 19,
      gracePercent: 10,
    },
    1,
  ),
  plan(
    "pro",
    "Pro",
    {
      rateLimitPerMinute: 120,
      monthlyQuota: 100000,
      priceMonthly: 15000,
      currency: "NGN",
    },
    2,
  ),
];
const key = (over: Record<string, unknown> = {}) => ({
  id: "11111111-1111-4111-8111-111111111111",
  name: "Production",
  key_prefix: "FLX-Aaaa",
  status: "active",
  permissions: ["calculators"],
  plan_key: "developer",
  rate_limit_per_minute: 60,
  daily_quota: 1000,
  monthly_quota: 1000,
  expires_at: null,
  last_used_at: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  ...over,
});
const usageRows = (n: number) =>
  Array.from({ length: n }, () => ({
    api_key_id: "11111111-1111-4111-8111-111111111111",
    status_code: 200,
    created_at: new Date().toISOString(),
  }));

function renderAt(path = "/developers") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <DeveloperPortal />
      </ToastProvider>
    </MemoryRouter>,
  );
}
const card = (label: RegExp) =>
  screen.getByText(label).closest("div.rounded-2xl") as HTMLElement;

beforeEach(() => {
  auth.user = { id: "u-1", email: "dev@example.com" };
  db.writes = [];
  db.invoke.mockReset();
  db.tables = {
    frelux_api_plans: { data: PLANS, error: null },
    frelux_api_keys: { data: [], error: null },
    frelux_api_usage: { data: [], error: null },
    frelux_api_entitlements: { data: null, error: null },
    frelux_api_wallets: { data: null, error: null },
  };
});

describe("Developer Portal, subscriber journeys", () => {
  it("an active Developer plan drives the quota card: 250 of 1,000 = 25%, 60/min, 10% grace from the plan", async () => {
    db.tables.frelux_api_entitlements = {
      data: {
        id: "e1",
        plan_key: "developer",
        status: "ACTIVE",
        paid_until: "2999-01-01T00:00:00Z",
      },
      error: null,
    };
    db.tables.frelux_api_usage = { data: usageRows(250), error: null };
    renderAt();
    const quota = await waitFor(() => {
      const c = card(/Monthly Request Quota/i);
      expect(c.textContent).toContain("25%");
      return c;
    });
    expect(quota.textContent).toMatch(/250\s*\/ 1,000/);
    expect(quota.textContent).toContain("Includes 10% zero-debt grace band.");
    expect(card(/Throughput & Limits/i).textContent).toMatch(/60\s*req\/min/);
    expect(card(/Active Subscription Tier/i).textContent).toContain(
      "Developer",
    );
  });

  it("an entitlement whose paid window has passed is not shown as the plan in force", async () => {
    db.tables.frelux_api_entitlements = {
      data: {
        id: "e1",
        plan_key: "developer",
        status: "ACTIVE",
        paid_until: "2020-01-01T00:00:00Z",
      },
      error: null,
    };
    renderAt();
    await waitFor(() =>
      expect(card(/Active Subscription Tier/i).textContent).toContain("Free"),
    );
    expect(card(/Active Subscription Tier/i).textContent).not.toContain(
      "Developer",
    );
    // The tier can read Free before the plan list arrives; the Free limits
    // follow with the plans (on a slow CI runner the card still read "-").
    await waitFor(() =>
      expect(card(/Throughput & Limits/i).textContent).toMatch(/10\s*req\/min/),
    );
  });

  it("with no plan data the limits read '-' instead of invented 1,000 / 10 / 250 figures", async () => {
    db.tables.frelux_api_plans = { data: [], error: null };
    renderAt();
    await waitFor(() =>
      expect(card(/Monthly Request Quota/i).textContent).toMatch(/0\s*\/ -/),
    );
    expect(card(/Monthly Request Quota/i).textContent).not.toContain("1,000");
    expect(card(/Throughput & Limits/i).textContent).not.toMatch(
      /\b(10|250)\b/,
    );
  });

  it("creating a key asks the key service with the name only, never writes the table, and shows the key once", async () => {
    db.invoke.mockResolvedValue({
      data: {
        ...key({ name: "CI" }),
        key: "FLX-Zzz1234AbCdEfGhIjKlMnOpQrStUv",
      },
      error: null,
    });
    renderAt();
    // The plan is the subscription's; the page no longer offers a plan picker
    // whose choice was either ignored or refused.
    expect(screen.queryByLabelText(/API plan/i)).not.toBeInTheDocument();
    fireEvent.change(await screen.findByLabelText(/New API key name/i), {
      target: { value: "  CI  " },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create key/i }));
    await screen.findByText("FLX-Zzz1234AbCdEfGhIjKlMnOpQrStUv");
    expect(db.invoke).toHaveBeenCalledWith("frelix-api/v1/keys", {
      method: "POST",
      body: { name: "CI" },
    });
    expect(db.writes.filter((w) => w.table === "frelux_api_keys")).toEqual([]);
  });

  it("a refused key request shows the service's own reason", async () => {
    db.invoke.mockResolvedValue({
      data: null,
      error: Object.assign(
        new Error("Edge Function returned a non-2xx status code"),
        {
          context: new Response(
            JSON.stringify({
              error: {
                code: "key_creation_failed",
                message:
                  "No active plan is configured. Contact the FRELUX owner.",
              },
            }),
            { status: 503 },
          ),
        },
      ),
    });
    renderAt();
    fireEvent.change(await screen.findByLabelText(/New API key name/i), {
      target: { value: "CI" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create key/i }));
    expect(
      await screen.findByText(
        /No active plan is configured\. Contact the FRELUX owner\./,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Copy this key now/i)).not.toBeInTheDocument();
  });

  it("a failed keys read says so with Retry, instead of claiming there are no keys", async () => {
    db.tables.frelux_api_keys = { data: null, error: { message: "network" } };
    renderAt();
    const alert = await screen.findByText(/Your API keys could not be loaded/i);
    expect(screen.queryByText(/No API keys yet/i)).not.toBeInTheDocument();
    db.tables.frelux_api_keys = { data: [key()], error: null };
    fireEvent.click(
      within(alert.closest("[role=alert]") as HTMLElement).getByRole("button", {
        name: /Retry/i,
      }),
    );
    expect(await screen.findByText("Production")).toBeInTheDocument();
    expect(screen.queryByText(/could not be loaded/i)).not.toBeInTheDocument();
  });

  it("revoking takes a second click, then sends DELETE for that key only", async () => {
    db.tables.frelux_api_keys = { data: [key()], error: null };
    db.invoke.mockResolvedValue({
      data: { id: key().id, status: "revoked" },
      error: null,
    });
    renderAt();
    const revoke = await screen.findByRole("button", { name: /^Revoke$/ });
    await waitFor(() => expect(revoke).toBeEnabled());
    fireEvent.click(revoke);
    expect(db.invoke).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Confirm revoke/i }));
    await waitFor(() =>
      expect(db.invoke).toHaveBeenCalledWith(`frelix-api/v1/keys/${key().id}`, {
        method: "DELETE",
      }),
    );
    expect(db.writes).toEqual([]);
  });

  it("a key FRELUX disabled cannot be rotated back to life from the portal", async () => {
    db.tables.frelux_api_keys = {
      data: [key({ status: "disabled" })],
      error: null,
    };
    renderAt();
    await screen.findByText("Production");
    // Once loading ends Revoke is live, so a disabled Rotate is the rule,
    // not the loading state.
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /^Revoke$/ })).toBeEnabled(),
    );
    expect(screen.getByRole("button", { name: /Rotate/i })).toBeDisabled();
  });

  it("plan cards price in the plan's own currency: Pro reads NGN 15,000/mo, Developer $19/mo", async () => {
    renderAt();
    const cards = await screen.findAllByTestId("api-plan-card");
    const pro = cards.find((c) => c.textContent?.includes("Pro"))!;
    const dev = cards.find((c) => c.textContent?.includes("Developer"))!;
    expect(pro.textContent).toMatch(/NGN\s15,000\/mo/);
    expect(pro.textContent).not.toContain("$15000");
    expect(dev.textContent).toContain("$19/mo");
  });

  it("a payment return is verified once with the server and reported in its words", async () => {
    db.invoke.mockResolvedValue({
      data: { status: true, message: "Developer plan active until 21 Jan" },
      error: null,
    });
    renderAt("/developers?plan_purchase=verify&plan=developer&reference=REF-1");
    expect(
      await screen.findByText("Developer plan active until 21 Jan"),
    ).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 50));
    const verifies = db.invoke.mock.calls.filter(
      (c) => c[0] === "paystack-verify",
    );
    expect(verifies).toHaveLength(1);
    expect(verifies[0][1]).toEqual({
      body: { reference: "REF-1", plan: "developer", purpose: "api_plan" },
    });
  });
});
