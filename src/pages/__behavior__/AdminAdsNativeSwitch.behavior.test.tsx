/**
 * Behaviour (batch ADS-3): the Adsterra "Show Native Banner on every page"
 * switch in Admin -> Ads.
 *
 * The real AdminAds page and provider form; only the database client is
 * faked, recording what Save writes. The site-wide banner used to be reachable
 * only by editing settings.native_banner_sitewide in the database by hand.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));

type Row = Record<string, unknown>;
const h = vi.hoisted(() => ({
  providers: [] as Row[],
  updates: [] as { table: string; payload: Row }[],
}));

function chain(table: string) {
  const c: Record<string, unknown> = {};
  const rows = () =>
    table === "ad_providers"
      ? h.providers
      : table === "site_settings"
        ? [{ id: "s1", ad_provider_mode: "auto", ad_provider_slug: null }]
        : [];
  c.select = () => c;
  c.order = () => c;
  c.eq = () => c;
  c.limit = () => c;
  c.not = () => c;
  c.maybeSingle = () => Promise.resolve({ data: rows()[0] ?? null, error: null });
  c.then = (res: (v: unknown) => unknown) => res({ data: rows(), error: null });
  c.update = (payload: Row) => {
    h.updates.push({ table, payload });
    return { eq: () => Promise.resolve({ error: null }) };
  };
  c.delete = () => ({ eq: () => Promise.resolve({ error: null }) });
  c.insert = () => Promise.resolve({ error: null });
  c.upsert = () => Promise.resolve({ error: null });
  return c;
}

vi.mock("@/lib/supabase", () => ({
  supabase: { from: (t: string) => chain(t) },
}));
vi.mock("@/lib/ad-config", () => ({
  clearAdConfigCache: vi.fn(),
  fetchAdConfig: vi.fn(() => Promise.resolve({ providers: [], placements: [] })),
}));

const KEY = "0123456789abcdef0123456789abcdef";
function adsterra(settings: Row) {
  return {
    id: "prov-adsterra",
    name: "Adsterra",
    slug: "adsterra",
    provider_type: "display",
    is_active: true,
    priority: 1,
    credentials: { key: "zone123", native_banner_key: KEY },
    settings,
    is_system: true,
    created_at: "",
    updated_at: "",
  };
}

async function openAdsterraForm() {
  const user = userEvent.setup();
  const Page = (await import("@/pages/admin/AdminAds")).default;
  render(
    <MemoryRouter>
      <ToastProvider>
        <Page />
      </ToastProvider>
    </MemoryRouter>,
  );
  await user.click(await screen.findByRole("button", { name: "Edit Adsterra" }));
  const dialog = await screen.findByRole("dialog");
  return { user, dialog };
}

const SWITCH = "Show Native Banner on every page";
const savedSettings = () => {
  const saves = h.updates.filter((u) => u.table === "ad_providers" && "credentials" in u.payload);
  return saves[saves.length - 1]?.payload.settings as Row | undefined;
};

beforeEach(() => {
  h.updates = [];
});

describe("Adsterra site-wide Native Banner switch (ADS-3)", () => {
  it("is offered, explained, and off for a provider that never set it", async () => {
    h.providers = [adsterra({ format: "banner" })];
    const { dialog } = await openAdsterraForm();
    const sw = within(dialog).getByRole("switch", { name: SWITCH });
    expect(sw).toHaveAttribute("aria-checked", "false");
    expect(within(dialog).getByText(/Off by default/)).toBeInTheDocument();
  });

  it("turning it on saves native_banner_sitewide: true and keeps the other settings", async () => {
    h.providers = [adsterra({ format: "banner" })];
    const { user, dialog } = await openAdsterraForm();
    await user.click(within(dialog).getByRole("switch", { name: SWITCH }));
    await user.click(within(dialog).getByRole("button", { name: /^Save$/ }));
    await waitFor(() => expect(savedSettings()).toBeDefined());
    expect(savedSettings()).toEqual({ format: "banner", native_banner_sitewide: true });
  });

  it("shows a saved 'on' and turning it off saves false", async () => {
    h.providers = [adsterra({ format: "banner", native_banner_sitewide: true })];
    const { user, dialog } = await openAdsterraForm();
    const sw = within(dialog).getByRole("switch", { name: SWITCH });
    expect(sw).toHaveAttribute("aria-checked", "true");
    await user.click(sw);
    await user.click(within(dialog).getByRole("button", { name: /^Save$/ }));
    await waitFor(() => expect(savedSettings()).toBeDefined());
    expect(savedSettings()!.native_banner_sitewide).toBe(false);
  });

  it("saving without touching it writes nothing that would switch the banner on", async () => {
    h.providers = [adsterra({ format: "banner" })];
    const { user, dialog } = await openAdsterraForm();
    await user.click(within(dialog).getByRole("button", { name: /^Save$/ }));
    await waitFor(() => expect(savedSettings()).toBeDefined());
    expect(savedSettings()!.native_banner_sitewide).not.toBe(true);
  });
});
