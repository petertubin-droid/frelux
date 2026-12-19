import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

/**
 * Behavioural tests (batch 49): a customer pastes a WhatsApp message, presses
 * "Get my estimate" and the page must read the sizes the way people actually
 * type them, quote in the market's own containers and units, and list every
 * value it had to assume instead of defaulting it silently.
 *
 * Hand checks (coverage 10 m²/L, screeded, no waste, door 0.9 × 2.1 m,
 * windows 1.2 × 1.2 m, ceiling included):
 *  - 4 × 3 m, 3 m high: 14 × 3 + 12 − 1.89 − 2.88 = 49.23 m² → 9.85 L → 1 × 20 L
 *  - 4 × 3 × 2.7 m:     14 × 2.7 + 12 − 4.77      = 45.03 m² → 9.01 L
 *  - fence 30 × 2 m:    30 × 2 × 2 faces          = 120 m²   → 24 L → 2 × 20 L
 *  - US 12 × 10 ft, 10 ft high: 13.4112 × 3.048 + 11.148 − 4.77 = 47.26 m²
 *    = 508.7 sq ft → 9.45 L → 1 × 5 gal drum (no 20 L bucket)
 */

const market = { code: "NG", name: "Nigeria", areaUnit: "sqm" as "sqm" | "sqft" };

vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => {
      const base = actual.useMarket();
      return {
        ...base,
        marketCode: market.code,
        isNigeria: market.code === "NG",
        market: { ...base.market, countryName: market.name },
        preferredAreaUnit: market.areaUnit,
      };
    },
  };
});
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(() => null),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
// Capture the shared/PDF quote the page builds.
vi.mock("@/components/calculators/QuoteShareButton", () => ({
  QuoteShareButton: ({ build }: { build: () => unknown }) => (
    <button
      type="button"
      onClick={(e) => {
        (e.currentTarget as HTMLElement).dataset.quote = JSON.stringify(build());
      }}
    >
      Capture quote
    </button>
  ),
}));
vi.mock("@/lib/estimation/queries", () => ({
  fetchConversationalPacks: vi.fn().mockResolvedValue({ data: [], error: null }),
  insertConversationalParseLog: vi.fn().mockResolvedValue({ error: null }),
  fetchPackSizeById: vi
    .fn()
    .mockResolvedValue({ data: { pack_size: 20 }, error: null }),
}));
vi.mock("@/lib/queries", () => ({
  // A configured 4 L size must not leak into a metric quote (20 L only).
  fetchPaintTypes: vi.fn().mockResolvedValue({
    data: [{ id: "pt1", coverage_rate: 10, container_sizes: [4, 20] }],
    error: null,
  }),
}));
vi.mock("@/lib/estimation/market-materials", () => ({
  evidenceSentence: () => "Verified supplier price.",
  resolveMaterialPriceByRole: vi.fn().mockResolvedValue({
    role: "interior-paint",
    resolved_market: "NG",
    material: { id: "m1" },
    price: { id: "p1", pack_size_id: "pack-20", currency: "NGN" },
  }),
}));

import ConversationalEstimator from "../ConversationalEstimator";
import { insertConversationalParseLog } from "@/lib/estimation/queries";

function renderPage() {
  return render(
    <MemoryRouter>
      <ConversationalEstimator />
    </MemoryRouter>,
  );
}

async function ask(text: string) {
  fireEvent.change(screen.getByLabelText(/transcript/i), {
    target: { value: text },
  });
  // Let the market paint configuration (async effects) settle first.
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
  fireEvent.click(screen.getByRole("button", { name: /get my estimate/i }));
}

function assumptions(): string[] {
  const list = screen.queryByRole("list", { name: /assumptions/i });
  return list ? within(list).getAllByRole("listitem").map((li) => li.textContent ?? "") : [];
}

function captureQuote() {
  const btn = screen.getByRole("button", { name: /capture quote/i });
  fireEvent.click(btn);
  return JSON.parse(btn.dataset.quote ?? "null");
}

beforeEach(() => {
  vi.clearAllMocks();
  market.code = "NG";
  market.name = "Nigeria";
  market.areaUnit = "sqm";
});

describe("ConversationalEstimator behaviour", () => {
  it("reads '4m by 3m' and quotes one 20 L bucket, listing only what was not said", async () => {
    renderPage();
    await ask("Hi, please I want to paint my room 4m by 3m, 2 coats, in Lagos");
    expect(await screen.findByText(/49\.23 m²/)).toBeInTheDocument();
    expect(screen.getByText(/9\.85 litres/)).toBeInTheDocument();
    expect(screen.getByText(/1 × 20 L/)).toBeInTheDocument();
    expect(screen.queryByText(/× 4 L/)).not.toBeInTheDocument();
    const a = assumptions();
    expect(a.some((x) => /wall height not stated: 3 m/i.test(x))).toBe(true);
    expect(a.some((x) => /1 standard door/i.test(x))).toBe(true);
    expect(a.some((x) => /2 standard windows/i.test(x))).toBe(true);
    expect(a.some((x) => /ceiling included/i.test(x))).toBe(true);
    // Coats and the unit were stated, so they are not "assumed".
    expect(a.some((x) => /coats not stated/i.test(x))).toBe(false);
    expect(a.some((x) => /unit not stated/i.test(x))).toBe(false);
  });

  it("estimates '4 metres x 3 metres' instead of asking for a size it was given", async () => {
    renderPage();
    await ask("Good morning, painting for my shop 4 metres x 3 metres");
    expect(await screen.findByText(/49\.23 m²/)).toBeInTheDocument();
    expect(screen.queryByText(/please send the room size/i)).not.toBeInTheDocument();
    expect(assumptions().some((x) => /coats not stated: 2 coats/i.test(x))).toBe(true);
  });

  it("uses a stated wall height: 4 by 3 by 2.7 m → 45.03 m², 9.01 L", async () => {
    renderPage();
    await ask("paint my bedroom 4 by 3 by 2.7 m, two coats");
    expect(await screen.findByText(/45\.03 m²/)).toBeInTheDocument();
    expect(screen.getByText(/9\.01 litres/)).toBeInTheDocument();
    expect(screen.getByText(/wall height:/i)).toBeInTheDocument();
    expect(assumptions().some((x) => /wall height not stated/i.test(x))).toBe(false);
  });

  it("reads 'fence 30 by 2 meters' as 30 long by 2 high, both faces, no openings", async () => {
    renderPage();
    await ask("I want to paint my fence 30 by 2 meters");
    expect(await screen.findByText(/120 m²/)).toBeInTheDocument();
    expect(screen.getByText(/24\.00 litres/)).toBeInTheDocument();
    expect(screen.getByText(/2 × 20 L/)).toBeInTheDocument();
    const a = assumptions();
    expect(a.some((x) => /30 m long by 2 m high/i.test(x))).toBe(true);
    expect(a.some((x) => /none deducted from the fence/i.test(x))).toBe(true);
  });

  it("US visitor: unitless sizes read as feet with a 10 ft wall, quoted in sq ft and gallon packs", async () => {
    market.code = "US";
    market.name = "United States";
    market.areaUnit = "sqft";
    renderPage();
    await ask("Hello, I need to paint my room 12 by 10");
    expect(await screen.findByText(/508\.7\d? sq ft/)).toBeInTheDocument();
    expect(screen.getByText(/9\.45 litres/)).toBeInTheDocument();
    expect(screen.getByText(/1 × 5 gal/)).toBeInTheDocument();
    expect(screen.queryByText(/20 L/)).not.toBeInTheDocument();
    const a = assumptions();
    expect(a.some((x) => /unit not stated: sizes read as feet/i.test(x))).toBe(true);
    expect(a.some((x) => /10 ft assumed/i.test(x))).toBe(true);
    // A US visitor's Lagos-free thread carries the US market to telemetry.
    await waitFor(() => expect(insertConversationalParseLog).toHaveBeenCalled());
    const call = vi.mocked(insertConversationalParseLog).mock.calls.slice(-1)[0][0] as {
      extracted_params: Record<string, string>;
    };
    expect(call.extracted_params.market).toBe("US");
  });

  it("recognises a Kenyan visitor's region rather than only Nigerian cities", async () => {
    market.code = "KE";
    market.name = "Kenya";
    renderPage();
    await ask("paint my room 4 by 3 meters in Nairobi");
    expect(await screen.findByText(/49\.23 m²/)).toBeInTheDocument();
    expect(screen.getByText(/^Area:/)).toBeInTheDocument();
    expect(screen.getByText(/nairobi/i, { selector: "li" })).toBeInTheDocument();
  });

  it("the shared quote states the area in the market unit, not 'sq ft' on square metres", async () => {
    renderPage();
    await ask("paint my room 4 by 3 meters, 2 coats");
    await screen.findByText(/49\.23 m²/);
    const quote = captureQuote();
    const totals = Object.fromEntries(
      quote.totals.map((t: { label: string; value: string }) => [t.label, t.value]),
    );
    expect(totals["Paintable area"]).toMatch(/49\.23 m²/);
    expect(totals["Paintable area"]).not.toMatch(/sq ft/);
    expect(totals["Litres required"]).toBe("9.85 L");
    expect(quote.lines).toEqual([
      { label: "20 L container", quantity: "1", unit: "container(s)" },
    ]);
    expect(quote.warnings.some((w: string) => /wall height not stated/i.test(w))).toBe(true);
  });

  it("asks for the size first, then estimates when the reply is pasted back", async () => {
    renderPage();
    await ask("Good afternoon, how much paint for my parlour?");
    expect(await screen.findByText(/please send the room size/i)).toBeInTheDocument();
    expect(screen.queryByText(/litres/)).not.toBeInTheDocument();
    await ask("Good afternoon, how much paint for my parlour? It is 5 by 4 metres");
    // 18 × 3 + 20 − 4.77 = 69.23 m²
    expect(await screen.findByText(/69\.23 m²/)).toBeInTheDocument();
    expect(screen.queryByText(/please send the room size/i)).not.toBeInTheDocument();
  });

  it("an unrelated message asks what to estimate and invents nothing", async () => {
    renderPage();
    await ask("hello, are you open on Saturday?");
    expect(await screen.findByText(/what you want to estimate/i)).toBeInTheDocument();
    expect(screen.getByText(/did not guess it/i)).toBeInTheDocument();
    expect(screen.queryByText(/litres/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /open the right calculator/i })).not.toBeInTheDocument();
  });

  it("Start over clears the message and the reply", async () => {
    renderPage();
    await ask("paint my room 4 by 3 meters");
    await screen.findByText(/49\.23 m²/);
    fireEvent.click(screen.getByRole("button", { name: /start over|reset/i }));
    await waitFor(() => expect(screen.queryByText(/49\.23 m²/)).not.toBeInTheDocument());
    expect(screen.getByLabelText(/transcript/i)).toHaveValue("");
    expect(screen.getByRole("button", { name: /get my estimate/i })).toBeDisabled();
  });
});
