import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";
import type { DbSiteSettings } from "@/types/database";
import { NOTICE_WORD_LIMIT } from "@/config/site-notices";

/**
 * The admin notice editor: the voice selector, the 5000 word ceiling, the
 * presets that carry their own kind, and the automatic price-notice switch.
 *
 * The page writes the kind and the headline with the message, so a red
 * maintenance warning, a green update, a blue price line, a plain notice, a
 * holiday greeting and the Christmas message are all one publish away.
 */

type Reply = { data: unknown; error: unknown };
let replyForSelect: (columns: string) => Reply = () => ({
  data: null,
  error: null,
});
const updates: Record<string, unknown>[] = [];

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

vi.mock("@/lib/supabase", () => {
  const makeChain = (columns: string): Record<string, unknown> => {
    const chain: Record<string, unknown> = {};
    const self = () => chain;
    chain.select = (next: string) => makeChain(next);
    for (const method of [
      "eq",
      "neq",
      "gt",
      "gte",
      "lt",
      "lte",
      "like",
      "ilike",
      "in",
      "is",
      "not",
      "or",
      "and",
      "order",
      "range",
      "limit",
      "count",
      "head",
    ]) {
      chain[method] = self;
    }
    chain.update = (patch: Record<string, unknown>) => {
      updates.push(patch);
      return makeChain(columns);
    };
    chain.insert = self;
    chain.delete = self;
    chain.upsert = self;
    chain.maybeSingle = async () => replyForSelect(columns);
    chain.single = async () => replyForSelect(columns);
    return chain;
  };

  return {
    supabase: {
      from: vi.fn(() => makeChain("")),
      channel: vi.fn(() => ({ on: vi.fn(() => ({ subscribe: vi.fn() })) })),
      removeChannel: vi.fn(),
      auth: {
        getSession: vi
          .fn()
          .mockResolvedValue({ data: { session: null }, error: null }),
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: null }, error: null }),
      },
      storage: {
        from: vi.fn(() => ({
          list: vi.fn().mockResolvedValue({ data: [], error: null }),
          upload: vi.fn().mockResolvedValue({ data: {}, error: null }),
          remove: vi.fn().mockResolvedValue({ data: {}, error: null }),
          getPublicUrl: vi.fn(() => ({
            data: { publicUrl: "https://example.com/test.png" },
          })),
        })),
      },
    },
  };
});

const BASE_ROW = {
  id: "settings-1",
  site_name: "FRELUX",
  short_name: "FRELUX",
  tagline: "Estimating that holds up on site",
  description: "FRELUX description",
  contact_email: "hello@frelux.com",
  whatsapp_number: "+2348000000000",
  default_currency: "NGN",
  default_currency_symbol: "₦",
  default_unit: "m",
  maintenance_mode: false,
  maintenance_banner_enabled: true,
  maintenance_banner_message: "Scheduled maintenance tonight, 11 pm to 1 am.",
  maintenance_banner_kind: "maintenance",
  maintenance_banner_title: null,
  price_notice_enabled: true,
  price_notice_message: null,
  price_notice_at: null,
  seo_title: "FRELUX",
  seo_description: "FRELUX SEO",
  manual_paint_bucket_sizes: ["20", "4"],
  loader_config: null,
  display_currencies: [],
  ad_slots: [],
  payment_gateway: null,
} as unknown as DbSiteSettings;

beforeEach(() => {
  vi.clearAllMocks();
  updates.length = 0;
  replyForSelect = () => ({ data: { ...BASE_ROW }, error: null });
});

/**
 * "Site Settings" is the page header, which renders before the settings row
 * arrives. Wait for the notice switch too, so the editor is really on screen;
 * on a loaded CI runner the row can take longer than the default second.
 */
async function waitForEditor(): Promise<void> {
  await screen.findByText("Site Settings");
  await screen.findByRole("switch", { name: "Site notice" }, { timeout: 5000 });
}

/** The voice swatches are the only buttons that carry aria-pressed. */
function kindButton(name: RegExp): HTMLElement {
  const found = screen
    .getAllByRole("button")
    .filter((button) => button.hasAttribute("aria-pressed"))
    .find((button) => name.test(button.textContent ?? ""));
  if (!found) throw new Error(`no kind button matches ${name}`);
  return found;
}

async function renderPage() {
  const Comp = (await import("@/pages/admin/AdminSettings")).default;
  return render(
    <MemoryRouter>
      <ToastProvider>
        <Comp />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe("the notice editor", () => {
  it("offers every voice with its own colour, maintenance selected by default", async () => {
    await renderPage();
    await waitForEditor();

    for (const label of [
      "Maintenance",
      "Update",
      "Price alert",
      "Information",
      "Holiday",
      "Christmas",
    ]) {
      expect(kindButton(new RegExp(label, "i")), label).toBeTruthy();
    }

    expect(kindButton(/^Maintenance/i).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  it("switches the strip's voice when another kind is chosen", async () => {
    await renderPage();
    await waitForEditor();

    fireEvent.click(kindButton(/Christmas/i));

    expect(kindButton(/Christmas/i).getAttribute("aria-pressed")).toBe("true");
    expect(kindButton(/^Maintenance/i).getAttribute("aria-pressed")).toBe(
      "false",
    );
  });

  it("publishes the message with its kind and headline", async () => {
    await renderPage();
    await waitForEditor();

    fireEvent.click(kindButton(/Christmas/i));
    fireEvent.change(screen.getByLabelText(/Headline \(optional\)/i), {
      target: { value: "Merry Christmas" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Publish notice/i }));

    const published = updates.find(
      (patch) => "maintenance_banner_kind" in patch,
    );
    expect(published, "no notice publish reached the database").toBeTruthy();
    expect(published!.maintenance_banner_kind).toBe("christmas");
    expect(published!.maintenance_banner_title).toBe("Merry Christmas");
    expect(published!.maintenance_banner_enabled).toBe(true);
  });

  it("counts words against the five thousand word ceiling", async () => {
    await renderPage();
    await waitForEditor();

    const textarea = screen.getByLabelText(/Notice message/i);
    fireEvent.change(textarea, {
      target: { value: "one two three four five" },
    });

    expect(
      screen.getByText(
        new RegExp(`5/${NOTICE_WORD_LIMIT.toLocaleString()} words`),
      ),
    ).toBeTruthy();
  });

  it("refuses to publish past the ceiling instead of saving a truncated notice", async () => {
    await renderPage();
    await waitForEditor();

    const tooLong = Array.from(
      { length: NOTICE_WORD_LIMIT + 5 },
      () => "word",
    ).join(" ");
    fireEvent.change(screen.getByLabelText(/Notice message/i), {
      target: { value: tooLong },
    });
    fireEvent.click(screen.getByRole("button", { name: /Publish notice/i }));

    expect(updates.some((patch) => "maintenance_banner_message" in patch)).toBe(
      false,
    );
    expect(
      await screen.findByText(/Shorten it before publishing/i),
    ).toBeTruthy();
  });

  it("carries the Christmas preset's own kind and headline", async () => {
    await renderPage();
    await waitForEditor();

    const preset = screen
      .getAllByRole("button")
      .find((button) => (button.textContent ?? "").trim() === "🎄 Christmas");
    expect(preset, "no Christmas preset button").toBeTruthy();
    fireEvent.click(preset!);

    const textarea = screen.getByLabelText(
      /Notice message/i,
    ) as HTMLTextAreaElement;
    expect(textarea.value).toContain("Merry Christmas");
    expect(textarea.value).toContain("🎄");
    expect(
      (screen.getByLabelText(/Headline \(optional\)/i) as HTMLInputElement)
        .value,
    ).toBe("Merry Christmas");
    expect(kindButton(/Christmas/i).getAttribute("aria-pressed")).toBe("true");
  });

  it("explains the automatic price notice and lets it be switched off", async () => {
    await renderPage();
    await waitForEditor();

    expect(
      screen.getByText(/Announce price scans automatically/i),
    ).toBeTruthy();
    expect(screen.getByText(/No automatic price notice yet/i)).toBeTruthy();

    const toggle = screen.getByRole("switch", {
      name: "Announce price scans automatically",
    });
    fireEvent.click(toggle);

    const saved = updates.find((patch) => "price_notice_enabled" in patch);
    expect(saved, "the price notice switch did not save").toBeTruthy();
    expect(saved!.price_notice_enabled).toBe(false);
  });
});
